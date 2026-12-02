"use strict";

(() => {
  const { escapeHTML: esc, judge } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  const directions = "听单词音频并输入完整拼写。输完后自动检查。";

  function question(card) {
    return { type: "text", keys: [card.spoken] };
  }

  function correct(card, value) {
    return judge(question(card), value) === "correct";
  }

  function hintDeadline() {
    return Date.now() + 2000;
  }

  function letterCount(value) {
    return Array.from(value.normalize("NFC")).filter(letter => /[\p{L}\p{N}]/u.test(letter)).length;
  }

  function mount(root, { card, formId, inputId, value, done, hintUntil = 0, saveDraft, submit }) {
    root.innerHTML = '<form id="' + formId + '" class="vocab-spelling"><label for="' + inputId + '">' +
      label("Full Spelling", "完整拼写") + '</label><div class="pcv-letter-field">' +
      '<div class="pcv-letter-mirror" aria-hidden="true"></div><input id="' + inputId +
      '" class="vocab-spelling-input" type="text" lang="en-GB" autocomplete="off" autocapitalize="off"' +
      ' spellcheck="false" maxlength="160"' + (done ? " disabled" : "") + '></div></form>';
    const form = root.querySelector("form");
    const input = form.querySelector("input");
    const mirror = form.querySelector(".pcv-letter-mirror");
    const target = Array.from(card.spoken.normalize("NFC"));
    const threshold = letterCount(card.spoken);
    const remaining = !done ? Math.max(0, hintUntil - Date.now()) : 0;
    let showGrey = remaining > 0;
    let checkTimer, hintTimer;
    input.value = value ?? "";

    function drawLetters() {
      const letterKey = letter => letter?.toLowerCase().replace(/[‘’]/g, "'");
      const entered = Array.from(input.value.normalize("NFC"));
      const typed = entered.map((character, index) =>
        '<span class="' + (letterKey(character) === letterKey(target[index]) ? "is-correct" : "is-incorrect") +
        '">' + esc(character) + "</span>").join("");
      const cueLetters = showGrey ? target.slice(entered.length).map(character => esc(character)).join("") : "";
      const cueLength = showGrey ? Math.max(0, target.length - entered.length) : 0;
      input.parentElement.style.setProperty("--pcv-letter-count", Math.max(target.length, entered.length, 1));
      input.style.setProperty("--pcv-cue-width", cueLength + "ch");
      mirror.innerHTML = typed + (cueLetters ? '<span class="pcv-letter-hint">' + cueLetters + "</span>" : "");
      mirror.scrollLeft = input.scrollLeft;
    }

    function acceptInput() {
      clearTimeout(checkTimer);
      if (done || !input.isConnected || !saveDraft(input.value)) return;
      drawLetters();
      if (correct(card, input.value)) {
        submit(input.value);
        return;
      }
      if (letterCount(input.value) < threshold) return;
      const draft = input.value;
      checkTimer = setTimeout(() => {
        if (input.isConnected && input.value === draft) submit(draft);
      }, 400);
    }

    drawLetters();
    if (showGrey) hintTimer = setTimeout(() => {
      showGrey = false;
      if (input.isConnected) drawLetters();
    }, remaining);
    input.addEventListener("scroll", () => { mirror.scrollLeft = input.scrollLeft; });
    input.addEventListener("input", event => { if (!event.isComposing) acceptInput(); });
    input.addEventListener("compositionend", acceptInput);
    form.addEventListener("submit", event => {
      event.preventDefault();
      clearTimeout(checkTimer);
      if (!done && input.value.trim()) submit(input.value);
    });

    return () => {
      clearTimeout(checkTimer);
      clearTimeout(hintTimer);
    };
  }

  window.UnlockVocabularySpelling = { directions, question, correct, hintDeadline, mount };
})();
