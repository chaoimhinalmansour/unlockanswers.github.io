const editorModes = [
  ["classroom-spelling", ".student-classroom #pcv-word"],
  ["preview-spelling", "#p1-vocab-pane #pcv-word"],
  ["preview-writing", "#p1-draft"],
  ["morning-spelling", "#morning-spelling-input"],
  ["homework-spelling", "#hw-homework-spelling"],
  ["speaking-notes", ".speaking-practice #keywords"],
  ["subject-answer", "#practice-surface #question-screen :is(textarea[data-answer], input[type=text][data-answer])"],
  ["review-writing", "#grade-form :is(input, textarea)"]
];

export function connect({
  label = (_, chinese) => chinese,
  setLabel = (node, _, chinese) => { node.textContent = chinese; }
} = {}) {
  const root = document.documentElement;
  const main = document.querySelector("main");
  const viewport = window.visualViewport;
  const touchLayout = matchMedia("(min-width: 900px) and (orientation: landscape) and (any-pointer: coarse)");
  let scheduled = 0;
  let lastMode;
  let viewportWidth = 0;
  let fullHeight = 0;

  function fit() {
    scheduled = 0;
    const active = document.activeElement;
    const editor = editorModes.find(([, selector]) => active?.matches(selector));
    const height = Math.floor(viewport?.height ?? innerHeight);
    const top = Math.round(viewport?.offsetTop ?? 0);
    if (viewportWidth !== innerWidth) {
      viewportWidth = innerWidth;
      fullHeight = innerHeight;
    }
    if (!editor) fullHeight = Math.max(fullHeight, innerHeight, height);

    const unobscured = height > 520 && Math.max(fullHeight, innerHeight) - height < 120;
    const canFit = touchLayout.matches && (viewport?.scale ?? 1) === 1 && !unobscured;
    if (canFit && editor) lastMode = editor;
    else if (!canFit || !lastMode || !document.querySelector(lastMode[1])?.getClientRects().length) lastMode = undefined;

    if (!lastMode) {
      delete root.dataset.unlockEditing;
      return;
    }
    root.style.setProperty("--unlock-viewport-height", height + "px");
    root.style.setProperty("--unlock-viewport-top", Math.max(0, top) + "px");
    root.dataset.unlockEditing = lastMode[0];

    const scrollArea = active?.closest("#p1-question-scroll, .review-form-pane, .p1-vocabulary-scroll, .hw-vocab-scroll");
    if (editor && scrollArea) {
      const fieldBox = active.getBoundingClientRect();
      const areaBox = scrollArea.getBoundingClientRect();
      if (fieldBox.bottom > areaBox.bottom - 5) scrollArea.scrollTop += fieldBox.bottom - areaBox.bottom + 5;
      else if (fieldBox.top < areaBox.top + 5) scrollArea.scrollTop -= areaBox.top - fieldBox.top + 5;
    }
  }

  function queueFit() {
    if (!scheduled) scheduled = requestAnimationFrame(fit);
  }

  document.addEventListener("focusin", queueFit);
  document.addEventListener("focusout", queueFit);
  window.addEventListener("resize", queueFit);
  viewport?.addEventListener("resize", queueFit);
  viewport?.addEventListener("scroll", queueFit);
  touchLayout.addEventListener("change", sync);
  window.addEventListener("resize", sync);

  function installReadingControl(workspace) {
    const source = workspace.querySelector("#reading-material, #p1-reading-pane");
    const text = source?.querySelector(".reading-text");
    const heading = source?.querySelector(".rail-head, .p1-source-head");
    if (!heading || !text || heading.querySelector(".expand-reading")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ui-nav expand-reading";
    button.setAttribute("aria-pressed", "false");
    if (text.id) button.setAttribute("aria-controls", text.id);
    setLabel(button, "Expand Passage", "展开原文");
    heading.append(button);

    let previousOffset = 0;
    button.addEventListener("click", () => {
      if (source.hidden) return;
      const expand = !workspace.hasAttribute("data-passage-expanded");
      let anchor;
      let gap = 0;
      if (expand) {
        previousOffset = text.scrollTop;
        const bounds = text.getBoundingClientRect();
        anchor = Array.from(text.querySelectorAll(".passage")).find(paragraph => {
          const rect = paragraph.getBoundingClientRect();
          return rect.bottom > bounds.top && rect.top < bounds.bottom;
        });
        if (anchor) gap = anchor.getBoundingClientRect().top - bounds.top;
      }
      workspace.toggleAttribute("data-passage-expanded", expand);
      button.setAttribute("aria-pressed", String(expand));
      setLabel(button, ...(expand ? ["Back to Question", "返回题目"] : ["Expand Passage", "展开原文"]));
      if (!expand) text.scrollTop = previousOffset;
      else if (anchor) text.scrollTop += anchor.getBoundingClientRect().top - text.getBoundingClientRect().top - gap;
    });
  }

  const groups = new WeakMap();
  const questionLabel = button => button.getAttribute("aria-label")?.split("，")[0] || button.textContent.trim();
  function installQuestionPicker(rail) {
    const choices = rail.querySelector(".question-chips");
    if (!choices) return;
    const buttons = Array.from(choices.querySelectorAll("button")).filter(button => !button.hidden);
    if (buttons.length < 18) return;

    let picker = groups.get(rail);
    if (!picker) {
      const field = document.createElement("label");
      field.className = "rail-jump";
      field.innerHTML = label("Go to", "跳题");
      picker = document.createElement("select");
      picker.setAttribute("aria-label", "Jump to Question 跳转到题目");
      picker.addEventListener("change", () => {
        const target = choices.querySelectorAll("button:not([hidden])")[Number(picker.value)];
        if (target && !target.disabled) target.click();
      });
      field.append(picker);
      rail.append(field);
      groups.set(rail, picker);
    }

    const current = Math.max(0, buttons.findIndex(button => button.hasAttribute("aria-current")));
    if (picker.options.length !== buttons.length) {
      picker.replaceChildren(...buttons.map((button, index) =>
        new Option(questionLabel(button), String(index))));
    }
    picker.value = String(current);
    const perGroup = Math.min(14, Math.max(4, Math.floor((choices.clientWidth - 12) / 48)));
    const first = Math.floor(current / perGroup) * perGroup;
    for (const [index, button] of buttons.entries()) {
      const option = picker.options[index];
      const name = questionLabel(button);
      if (option.disabled !== button.disabled) option.disabled = button.disabled;
      if (option.textContent !== name) option.textContent = name;
      button.toggleAttribute("data-other-question-group", index < first || index >= first + perGroup);
    }
  }


  function sync() {
    const workspace = main?.querySelector(".workspace");
    if (workspace) {
      if (!workspace.classList.contains("reading-workspace")) {
        const button = workspace.querySelector('.expand-reading[aria-pressed="true"]');
        if (button) {
          workspace.removeAttribute("data-passage-expanded");
          button.setAttribute("aria-pressed", "false");
          setLabel(button, "Expand Passage", "展开原文");
        }
      } else installReadingControl(workspace);
      const rail = workspace.querySelector(".question-rail");
      if (rail) installQuestionPicker(rail);
    }
    queueFit();
  }

  if (main) new MutationObserver(sync).observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-current", "disabled"] });
  sync();
}
