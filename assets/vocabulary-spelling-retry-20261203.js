"use strict";

(() => {
  const { escapeHTML: esc, judge } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  const directions = "听单词音频并输入完整拼写。输完后自动检查。";

  const pendingHint = "pending";
  const incorrectSound = new URL("vocabulary-feedback-v1/incorrect.wav", document.currentScript.src).href;
  const playbackIdleLimit = 5000;

  function playClip(audio, signal) {
    if (signal.aborted) return Promise.resolve();
    return new Promise(resolve => {
      let timer;
      let settled = false;
      function finish() {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        audio.removeEventListener("ended", finish);
        audio.removeEventListener("error", finish);
        audio.removeEventListener("playing", resetTimer);
        audio.removeEventListener("timeupdate", resetTimer);
        signal.removeEventListener("abort", finish);
        if (!audio.ended) audio.pause();
        resolve();
      }
      function resetTimer() {
        clearTimeout(timer);
        timer = setTimeout(finish, playbackIdleLimit);
      }
      audio.addEventListener("ended", finish);
      audio.addEventListener("error", finish);
      audio.addEventListener("playing", resetTimer);
      audio.addEventListener("timeupdate", resetTimer);
      signal.addEventListener("abort", finish, { once: true });
      resetTimer();
      try {
        audio.currentTime = 0;
        audio.play().catch(finish);
      } catch {
        finish();
      }
    });
  }

  function createRetryPlayer() {
    const audio = new Audio();
    audio.preload = "auto";
    function prepare() {
      if (audio.src !== incorrectSound) audio.src = incorrectSound;
    }
    async function play(wordAudio, signal) {
      prepare();
      await playClip(audio, signal);
      if (signal.aborted) return;
      audio.src = wordAudio;
      await playClip(audio, signal);
    }
    return { prepare, play };
  }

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

  function mount(root, { card, formId, inputId, value, done, hintUntil = 0, saveDraft, submit, retry }) {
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
    const remaining = !done && Number.isFinite(hintUntil) ? Math.max(0, hintUntil - Date.now()) : 0;
    const retryRequest = !done && hintUntil === pendingHint && retry ? new AbortController() : null;
    const playControl = retry?.control;
    const playWasDisabled = playControl?.disabled;
    let waiting = Boolean(retryRequest);
    let showGrey = remaining > 0;
    let checkTimer, hintTimer;
    input.value = value ?? "";
    if (!done) retry?.player.prepare();

    function setWaiting(value) {
      waiting = value;
      input.readOnly = value;
      if (value) form.setAttribute("aria-busy", "true");
      else form.removeAttribute("aria-busy");
      if (playControl) playControl.disabled = value || playWasDisabled;
    }

    if (waiting) setWaiting(true);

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
      input.placeholder = done || waiting || showGrey ? "" : "在这里拼写";
    }

    function hideHintAfter(delay) {
      hintTimer = setTimeout(() => {
        showGrey = false;
        if (input.isConnected) drawLetters();
      }, delay);
    }

    async function revealRetryHint() {
      const { signal } = retryRequest;
      await retry.player.play(retry.wordAudio, signal);
      if (signal.aborted || !input.isConnected) return;
      const until = hintDeadline();
      retry.onHint(until);
      if (signal.aborted || !input.isConnected) return;
      setWaiting(false);
      showGrey = true;
      drawLetters();
      hideHintAfter(Math.max(0, until - Date.now()));
    }

    function acceptInput() {
      clearTimeout(checkTimer);
      if (done || waiting || !input.isConnected || !saveDraft(input.value)) return;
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
    if (showGrey) hideHintAfter(remaining);
    if (retryRequest) void revealRetryHint();
    input.addEventListener("scroll", () => { mirror.scrollLeft = input.scrollLeft; });
    input.addEventListener("input", event => { if (!event.isComposing) acceptInput(); });
    input.addEventListener("compositionend", acceptInput);
    form.addEventListener("submit", event => {
      event.preventDefault();
      clearTimeout(checkTimer);
      if (!done && !waiting && input.value.trim()) submit(input.value);
    });

    return () => {
      retryRequest?.abort();
      if (waiting) setWaiting(false);
      clearTimeout(checkTimer);
      clearTimeout(hintTimer);
    };
  }

  window.UnlockVocabularySpelling = { directions, question, correct, hintDeadline, pendingHint, createRetryPlayer, mount };
})();
