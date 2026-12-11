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
    if (source?.id === "reading-material" && document.body.classList.contains("student-practice")) return;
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

  const pickerColumns = 5;
  let studentJump;

  function numberedQuestions(choices) {
    const buttons = choices.querySelectorAll("button:not([hidden]):not([data-dictation-nav])");
    return Array.from(buttons).flatMap(button => {
      const text = button.textContent.trim();
      return /^\d+$/.test(text) ? [{ number: Number(text), button }] : [];
    });
  }

  function closePicker(state, restoreFocus = false) {
    if (state.menu.hidden) return;
    state.menu.hidden = true;
    state.toggle.setAttribute("aria-expanded", "false");
    if (restoreFocus && state.toggle.isConnected && !state.toggle.disabled) {
      state.toggle.focus({ preventScroll: true });
    }
  }

  function closeOutsidePicker(event) {
    if (studentJump && !studentJump.menu.contains(event.target) && !studentJump.toggle.contains(event.target)) {
      closePicker(studentJump);
    }
  }

  document.addEventListener("pointerdown", closeOutsidePicker);
  document.addEventListener("focusin", closeOutsidePicker);

  function createStudentJump() {
    const root = document.createElement("div");
    root.className = "student-question-jump";
    root.innerHTML = '<label for="student-question-number">Jump to</label><div class="question-jump-field">' +
      '<input id="student-question-number" type="text" inputmode="numeric" enterkeyhint="go" autocomplete="off" ' +
      'aria-label="Jump to question number"><button class="question-jump-toggle" type="button" aria-label="Choose a question" ' +
      'aria-expanded="false" aria-controls="student-question-picker"></button></div>' +
      '<div class="question-jump-picker" id="student-question-picker" role="group" aria-labelledby="student-question-picker-title" hidden>' +
      '<div class="question-jump-heading"><strong id="student-question-picker-title">Jump to question</strong>' +
      '<span class="question-jump-range"></span></div><div class="question-jump-grid"></div>' +
      '<div class="question-jump-legend"><span data-answered>Answered</span><span>Unanswered</span></div></div>';
    const state = {
      root, items: [], key: "", active: null, options: [],
      input: root.querySelector("input"), toggle: root.querySelector(".question-jump-toggle"),
      menu: root.querySelector(".question-jump-picker"), grid: root.querySelector(".question-jump-grid"),
      range: root.querySelector(".question-jump-range")
    };
    const jump = number => {
      const target = state.items.find(item => item.number === number)?.button;
      if (!target || target.disabled || !target.isConnected) return false;
      state.input.setCustomValidity("");
      closePicker(state, true);
      target.click();
      return true;
    };

    state.input.addEventListener("input", event => {
      if (event.isComposing) return;
      state.input.value = state.input.value.replace(/\D/g, "");
      state.input.setCustomValidity("");
    });
    state.input.addEventListener("focus", () => state.input.select());
    state.input.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        state.input.value = state.active === null ? "" : String(state.active);
        state.input.setCustomValidity("");
      }
      if (event.key !== "Enter") return;
      event.preventDefault();
      if (jump(Number(state.input.value))) return;
      state.input.setCustomValidity("Choose an available question number.");
      state.input.reportValidity();
    });
    state.toggle.addEventListener("click", event => {
      if (!state.menu.hidden) {
        closePicker(state);
        return;
      }
      state.menu.hidden = false;
      state.toggle.setAttribute("aria-expanded", "true");
      const selected = state.options.find(option => option.hasAttribute("aria-current") && !option.disabled);
      const target = selected || state.options.find(option => !option.disabled);
      if (target && target.offsetTop + target.offsetHeight > state.grid.clientHeight) {
        state.grid.scrollTop = target.offsetTop + target.offsetHeight - state.grid.clientHeight;
      }
      if (event.detail === 0) target?.focus({ preventScroll: true });
    });
    state.grid.addEventListener("click", event => {
      const option = event.target.closest("button[data-question]");
      if (option) jump(Number(option.dataset.question));
    });
    state.menu.addEventListener("keydown", event => {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -pickerColumns, ArrowDown: pickerColumns }[event.key];
      if (!delta) return;
      event.preventDefault();
      let index = state.options.indexOf(event.target) + delta;
      while (state.options[index]?.disabled) index += delta;
      state.options[index]?.focus();
    });
    root.addEventListener("keydown", event => {
      if (event.key !== "Escape" || state.menu.hidden) return;
      event.preventDefault();
      closePicker(state, true);
    });
    return state;
  }

  function renderPickerOptions(state) {
    state.options = state.items.map(({ number }) => {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "question-jump-choice";
      option.dataset.question = String(number);
      option.textContent = String(number);
      return option;
    });
    state.grid.replaceChildren(...state.options);
    state.grid.scrollTop = 0;
    const first = state.items[0].number;
    const last = state.items.at(-1).number;
    state.range.textContent = first === last ? "Question " + first : first + " to " + last;
    state.input.maxLength = String(last).length;
  }

  function syncStudentJump(workspace, rail) {
    const status = main?.querySelector(".assignment-header:not(.is-vocabulary) > .assignment-status");
    const choices = rail?.querySelector(".question-chips");
    const items = status && choices && !workspace.hidden && !rail.hidden ? numberedQuestions(choices) : [];
    if (!items.length) {
      rail?.removeAttribute("data-question-jump-replacement");
      if (studentJump) {
        closePicker(studentJump);
        if (!studentJump.root.hidden) studentJump.root.hidden = true;
        studentJump.items = [];
      }
      return;
    }

    const state = studentJump ??= createStudentJump();
    if (state.root.parentElement !== status) {
      closePicker(state);
      status.prepend(state.root);
      const reset = status.nextElementSibling;
      if (reset?.matches('[data-action="reset-exercise"]')) status.append(reset);
    }
    if (state.root.hidden) state.root.hidden = false;

    // The existing buttons still handle navigation, including locks and correction filters.
    const sources = new Set(items.map(({ button }) => button));
    const buttons = Array.from(choices.querySelectorAll("button"));
    for (const button of buttons) button.toggleAttribute("data-question-jump-source", sources.has(button));
    const onlyNumbers = buttons.every(button => button.hidden || sources.has(button));
    choices.toggleAttribute("data-question-jump-numbers-only", onlyNumbers);
    const hasOtherControls = Array.from(rail.children).some(child => child !== choices && !child.hidden);
    const replacement = onlyNumbers && !hasOtherControls ? "all" : "numbers";
    if (rail.getAttribute("data-question-jump-replacement") !== replacement) {
      rail.setAttribute("data-question-jump-replacement", replacement);
    }

    state.items = items;
    const key = items.map(({ number }) => number).join(",");
    if (state.key !== key) {
      closePicker(state);
      state.key = key;
      renderPickerOptions(state);
    }
    const active = items.findIndex(({ button }) => button.getAttribute("aria-current") === "step");
    const number = items[active]?.number ?? null;
    const value = number === null ? "" : String(number);
    if (number !== state.active || document.activeElement !== state.input && state.input.value !== value) {
      state.input.value = value;
      state.input.setCustomValidity("");
    }
    if (number !== state.active) closePicker(state);
    state.active = number;

    const disabled = items.every(({ button }) => button.disabled);
    if (state.toggle.disabled !== disabled) state.toggle.disabled = disabled;
    if (state.input.disabled !== disabled) state.input.disabled = disabled;
    if (disabled) closePicker(state);
    for (const [index, { button, number }] of items.entries()) {
      const option = state.options[index];
      const answered = button.classList.contains("done");
      const needsCorrection = button.classList.contains("needs");
      if (option.disabled !== button.disabled) option.disabled = button.disabled;
      option.toggleAttribute("data-answered", answered);
      option.toggleAttribute("data-needs-correction", needsCorrection);
      if (index === active) {
        if (option.getAttribute("aria-current") !== "step") option.setAttribute("aria-current", "step");
      } else if (option.hasAttribute("aria-current")) {
        option.removeAttribute("aria-current");
      }
      const optionLabel = "Question " + number + (needsCorrection ? ", check again" : answered ? ", answered" : ", unanswered");
      if (option.getAttribute("aria-label") !== optionLabel) option.setAttribute("aria-label", optionLabel);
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
    }
    const rail = workspace?.querySelector(".question-rail");
    if (document.body.classList.contains("student-practice")) syncStudentJump(workspace, rail);
    else if (rail) installQuestionPicker(rail);
    queueFit();
  }

  if (main) new MutationObserver(sync).observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-current", "disabled", "class"] });
  sync();
}
