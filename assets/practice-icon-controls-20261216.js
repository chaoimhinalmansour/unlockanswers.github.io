"use strict";

(() => {
  if (!window.UnlockIcons) return;
  const {svg} = window.UnlockIcons;
  const previewSurface = document.querySelector("#practice-surface");
  const states = new WeakMap();
  const captionSelector = '.study-icon-caption, .unlock-dock-label';
  const registrations = [
    ['#practice-operations button[data-step="-1"]', "arrow-left", "Previous", false, true],
    ['#practice-operations button[data-step="1"]', "arrow-right", "Next", false, true],
    ['#practice-operations button[data-action="submit-first"]', "send", "Submit", false, true],
    ['.speaking-practice #practice-operations .step-actions > button[data-go]:first-child, button[data-hw-action="previous"], #p1-vocab-prev', "arrow-left", "Previous"],
    ['.speaking-practice #practice-operations .step-actions > button[data-go]:last-child, button[data-hw-action="next"], #p1-vocab-next', "arrow-right", "Next"],
    ['.speaking-practice button[data-act="submit-speaking"]', "send", "Submit"],
    ['button[data-listen-play], button[data-dictation-start], #dictation-play, button[data-dictation-replay]', "speaker", "Play audio", true],
    ['button[data-listen-back]', "rewind", "Back 5 seconds"],
    ['.speaking-practice button[data-play]', "speaker", "Play audio", true],
    ['button.study-card-audio[data-study-play], button[data-pcv-play-role], button[data-study-play]:has(> svg)', "speaker", "Play pronunciation"],
    ['button[data-wd-play], button[data-vocabulary-play], button[data-study-retry]', "speaker", "Play pronunciation"],
    ['button.hw-media-icon[data-icon="speaker"]', "speaker", "Play pronunciation"],
    ['button.hw-media-icon[data-icon="microphone"], .speaking-practice button[data-act="record"], button[data-record-start]', "microphone", "Start recording"],
    ['button.hw-media-icon[data-icon="stop"], .speaking-practice button[data-act="stop"], button[data-record-stop]', "stop", "Stop recording"],
    ['button.student-guide-trigger', "help", "Question help"],
    ['button#student-guide-close, button[data-close-listen-study]', "close", "Close"]
  ];
  const controlSelectors = registrations.map(([selector]) => selector).join(", ");
  let scheduled = false;
  let guideSource = null;

  function labelFor(button, fallback) {
    const preferred = button.querySelector(".ui-en")?.textContent?.trim();
    const existing = button.getAttribute("aria-label");
    const owned = states.get(button);
    const text = [...button.childNodes].filter(node => node.nodeName.toLowerCase() !== "svg").map(node => node.textContent).join(" ").trim();
    if (existing && existing !== owned?.label) return existing;
    return preferred || text || button.dataset.label || owned?.label || fallback;
  }

  function ensureGraphic(button, glyph) {
    const current = button.querySelector(":scope > svg");
    if (current?.dataset.unlockIcon === glyph && current.classList.contains("unlock-icon")) return;
    const template = document.createElement("template");
    template.innerHTML = svg(glyph);
    const replacement = template.content.firstElementChild;
    if (current) current.replaceWith(replacement);
    else button.prepend(replacement);
  }

  function hideCaptionVisually(button) {
    const free = Array.from(button.childNodes).filter(node => {
      if (node.nodeType === Node.TEXT_NODE) return Boolean(node.textContent.trim());
      return node.nodeType === Node.ELEMENT_NODE && !node.matches("svg, " + captionSelector);
    });
    if (!free.length) return;
    const caption = button.querySelector(":scope > .study-icon-caption") ?? document.createElement("span");
    caption.className = "study-icon-caption";
    for (const node of free) caption.append(node);
    if (!caption.isConnected) button.append(caption);
  }

  function customize(button, asset, fallback, canPause, alreadyIcon) {
    if (button.matches(".reading-narration-button, .reading-narration-speaker, .reading-glossary-toggle, .reading-glossary-close") ||
        button.closest(".reading-mark-tools, .reading-mark-menu")) return;
    if (alreadyIcon && !button.querySelector(":scope > svg.unlock-icon")) return;
    if (button.dataset.hwAction === "next" && button.querySelector(".ui-en")?.textContent !== "Next") return;
    const name = labelFor(button, fallback);
    const labelShowsPause = /^(?:pause\b|暂停)/i.test(name) ||
      /^(?:pause\b|暂停)/i.test(button.querySelector(".ui-en")?.textContent?.trim() ?? "");
    const active = button.getAttribute("aria-pressed") === "true" || labelShowsPause || button.classList.contains("apple-playing");
    const graphic = canPause && active ? "pause" : asset;
    ensureGraphic(button, graphic);
    hideCaptionVisually(button);
    if (!button.classList.contains("study-icon-control")) button.classList.add("study-icon-control", "unlock-icon-indicator");
    if (alreadyIcon || button.closest("#practice-operations")) button.classList.add("study-icon-dock");
    const state = states.get(button) ?? {};
    if (!button.hasAttribute("aria-label") || button.getAttribute("aria-label") === state.label) {
      if (button.getAttribute("aria-label") !== name) button.setAttribute("aria-label", name);
      state.label = name;
    }
    if (!button.title || button.title === state.title) {
      if (button.title !== name) button.title = name;
      state.title = name;
    }
    states.set(button, state);
    const recording = asset === "stop" && !button.disabled && !button.hidden;
    const helpOpen = asset === "help" && button === guideSource && !!document.querySelector("#student-guide-dialog[open]");
    const oneShotPlaying = button.hasAttribute("data-wd-play") && button.getAttribute("aria-disabled") === "true";
    button.classList.toggle("is-playing", asset === "speaker" && active);
    button.classList.toggle("study-icon-running", recording || helpOpen || oneShotPlaying);
  }

  function scan() {
    scheduled = false;
    if (previewSurface?.classList.contains("reading-icon-chrome")) return;
    if (previewSurface && !previewSurface.classList.contains("study-icon-chrome")) previewSurface.classList.add("study-icon-chrome");
    for (const [selector,icon,name,pauseable=false,fromMarkup=false] of registrations) {
      for (const button of document.querySelectorAll(selector)) customize(button,icon,name,pauseable,fromMarkup);
    }
  }

  function queue() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(scan);
  }

  document.addEventListener("click", event => {
    const help = event.target.closest?.(".student-guide-trigger");
    if (help) guideSource = help;
    queue();
  }, true);
  for (const event of ["play","pause","ended","close","error"]) document.addEventListener(event, queue, true);
  function affectsControl(record) {
    if (record.type === "attributes") {
      return record.oldValue !== record.target.getAttribute(record.attributeName) &&
        (record.target.matches(controlSelectors) || record.target.id === "student-guide-dialog");
    }
    const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
    if (target?.closest(controlSelectors)) return true;
    return Array.from(record.addedNodes).some(node => node.nodeType === Node.ELEMENT_NODE &&
      (node.matches(controlSelectors) || node.querySelector(controlSelectors)));
  }

  new MutationObserver(records => {
    if (records.some(affectsControl)) queue();
  }).observe(document.body, {
    childList:true,subtree:true,characterData:true,attributes:true,attributeOldValue:true,
    attributeFilter:["aria-pressed","aria-expanded","aria-disabled","aria-label","open","data-icon","data-audio-mode","hidden","disabled"]
  });
  scan();
})();