"use strict";

(() => {
  const { escapeHTML: esc } = window.UnlockRules;
  const icons = window.UnlockIcons;
  const feedback = window.UnlockVocabularyPatch;
  const rootURL = new URL(".", document.currentScript.src);
  const gap = "______";
  const title = { id: "cards", en: "Word Cards", zh: "词卡学习" };
  const partsOfSpeech = new Map([
    ["n", ["名词", "n."]], ["v", ["动词", "v."]], ["adj", ["形容词", "adj."]],
    ["adv", ["副词", "adv."]], ["prep", ["介词", "prep."]], ["n pl", ["复数名词", "n. pl."]],
    ["n phr", ["名词短语", "n. phr."]], ["adj phr", ["形容词短语", "adj. phr."]],
    ["adv phr", ["副词短语", "adv. phr."]], ["phr v", ["短语动词", "phr. v."]],
    ["phr", ["短语", "phr."]], ["idiom", ["习语", "idm."]],
  ]);
  const labels = new Map(partsOfSpeech.values());

  function formatOption(option, defaultRole, data) {
    return option.split("\n").map(line => {
      const suffix = /^(.+)（([^（）]+)）$/u.exec(line);
      if (suffix) {
        const roles = suffix[2].split("、").map(role => labels.get(role));
        if (roles.every(Boolean)) return roles.join(" / ") + " " + suffix[1];
      }
      if (/^(?:n\.|v\.|adj\.|adv\.|prep\.|phr\.|idm\.)\s/u.test(line)) return line;
      const role = defaultRole || data.roles[line];
      if (!role) throw new Error("The Chinese meaning has no part of speech.");
      return role + " " + line;
    }).join("\n");
  }

  async function localize(bank, signal) {
    if (!/^B0[1-5]-(?:LS|RW)-U\d\d$/u.test(bank.id)) throw new Error("Unexpected vocabulary list.");
    const url = new URL("study-zh-20261130/" + bank.id + ".json", rootURL);
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("Cannot load the Chinese vocabulary material.");
    const data = await response.json();
    if (data.id !== bank.id) throw new Error("The Chinese vocabulary material does not match this unit.");
    const cards = bank.cards.map(card => {
      const definitionZh = data.definitions[card.definition];
      const definitionEn = data.englishDefinitions?.[card.definition] || card.definition;
      const matchZh = card.match.options.map(text => data.sentences[text]);
      const meaningOptions = card.meaning.options.map((text, index) => formatOption(text,
        index === card.meaning.correct ? data.roleForPos[card.pos] : "", data));
      if (typeof definitionZh !== "string" || matchZh.some(text => typeof text !== "string" || !text.includes(gap)) ||
          matchZh.length !== 4 || new Set(matchZh).size !== 4 || meaningOptions.length !== 4) {
        throw new Error("Incomplete Chinese vocabulary material for " + card.id);
      }
      return { ...card, study: { definitionEn, definitionZh, meaningOptions, matchZh } };
    });
    return { ...bank, cards };
  }

  function graded(card, record) {
    const answers = record.answers || [];
    return answers.length >= 2 || answers.includes(card.meaning.correct);
  }

  function finished(card, record) {
    return Boolean(record.legacyComplete || (graded(card, record) && record.word && record.example));
  }

  function button(action, en, zh, main = false) {
    const content = main ? esc(en) : icons.svg("speaker");
    return '<button type="button" class="ui-action' + (main ? " study-card-combined" : " study-card-audio study-card-replay") +
      '" data-study-play="' + action + '" aria-label="' + esc(en + " " + zh) +
      '" title="' + esc(en) + '" aria-pressed="false">' + content + '</button>';
  }

  function exampleHTML(card) {
    const [lead, word, end] = card.exampleParts;
    return esc(lead) + "<strong>" + esc(word) + "</strong>" + esc(end);
  }

  function mount(root, { card, media, nextAudio = [], read, save, readonly = false, autoPlay = false }) {
    const listeners = new AbortController();
    const { signal } = listeners;
    const [roleZh, roleEn] = partsOfSpeech.get(card.pos) ?? ["", card.pos || ""];
    root.innerHTML = '<div class="study-card study-card-clean"><div class="study-card-content">' +
      '<div class="study-card-head"><div class="study-card-name"><h4 lang="en-GB" class="study-card-word">' +
      esc(card.word) + '</h4><span class="study-card-pos"><span lang="en-GB">' + esc(roleEn) +
      '</span> <span lang="zh-CN">' + esc(roleZh) + '</span></span></div>' +
      '<div class="study-card-listen">' + button("both", "Play both", "连听单词和例句", true) +
      button("word", "Replay Word", "重听单词") + '</div></div>' +
      '<p class="study-card-definition" lang="en-GB">' + esc(card.study.definitionEn) + '</p>' +
      '<p class="study-card-hint" data-study-definition hidden><strong>释义提示</strong> ' +
      esc(card.study.definitionZh) + '</p><div class="study-card-example"><div class="study-card-line">' +
      '<p lang="en-GB">' + exampleHTML(card) + "</p>" + button("example", "Replay Example", "重听例句") + "</div></div>" +
      '<div class="study-card-choices" role="group" aria-label="选择中文词义">' +
      card.study.meaningOptions.map((text, index) => '<button type="button" lang="zh-CN" data-study-answer="' +
        index + '">' + esc(text) + '</button>').join("") + '</div>' +
      '<div class="study-card-answer" data-study-reveal hidden><p><strong>词义</strong> ' +
      esc(card.translation) + '</p><p><strong>例句译文</strong> ' + esc(card.exampleTranslation) + "</p></div>" +
      '<p class="study-card-audio-status" role="status"></p>' +
      '</div><figure class="study-card-picture"><img src="' + esc(media(card.picture)) +
      '" alt="词汇例句配图" decoding="async"></figure><audio preload="none" hidden></audio></div>';

    const find = query => root.querySelector(query);
    const audio = find("audio");
    const controls = Array.from(root.querySelectorAll("[data-study-answer]"));
    let playback;

    function paint() {
      const record = read();
      const answers = record.answers || [];
      const done = graded(card, record);
      const firstWrong = answers.length > 0 && answers[0] !== card.meaning.correct;
      const lastCorrect = answers.at(-1) === card.meaning.correct;
      const failed = firstWrong && done && !lastCorrect;
      find("[data-study-definition]").hidden = !firstWrong;
      find("[data-study-reveal]").hidden = !failed;
      for (const [index, control] of controls.entries()) {
        const isCorrect = done && index === card.meaning.correct;
        const isWrong = answers.includes(index) && index !== card.meaning.correct;
        control.disabled = readonly || record.legacyComplete || done || isWrong;
        control.dataset.result = isCorrect ? "correct" : isWrong ? "wrong" : "";
        control.setAttribute("aria-label", card.study.meaningOptions[index] +
          (isCorrect ? "，正确" : isWrong ? "，答错" : ""));
      }
    }

    function stop() {
      if (!playback) return;
      const { control, delay } = playback;
      playback = undefined;
      clearTimeout(delay);
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      control.setAttribute("aria-pressed", "false");
    }

    function play(control, automatic = false) {
      stop();
      feedback.stopFeedback();
      const parts = control.dataset.studyPlay === "both" ? ["word", "example"] : [control.dataset.studyPlay];
      const current = { control };
      const status = find(".study-card-audio-status");
      playback = current;
      control.setAttribute("aria-pressed", "true");
      status.textContent = "";

      function failed(error) {
        if (signal.aborted || playback !== current) return;
        stop();
        status.textContent = automatic && error?.name === "NotAllowedError" ? "点按按钮开始播放。" : "音频暂时无法播放，请重试。";
      }

      function start(index) {
        if (signal.aborted || playback !== current) return;
        const part = parts[index];
        const address = media(part === "word" ? card.wordAudio : card.exampleAudio);
        audio.src = feedback.audioSource?.(address) ?? address;
        audio.onerror = failed;
        audio.onended = () => {
          if (signal.aborted || playback !== current || !audio.ended) return;
          const record = read();
          if (!readonly && !record[part] && !save({ ...record, [part]: true })) {
            stop();
            return;
          }
          if (index + 1 === parts.length) stop();
          else current.delay = setTimeout(() => start(index + 1), 280);
        };
        audio.play().catch(failed);
      }

      start(0);
    }

    root.addEventListener("click", event => {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      if (control.dataset.studyPlay) {
        play(control);
        return;
      }
      if (readonly || control.dataset.studyAnswer === undefined) return;
      const record = read();
      const index = Number(control.dataset.studyAnswer);
      if (graded(card, record) || record.answers?.includes(index)) return;
      const next = { ...record, answers: [...(record.answers || []), index] };
      if (!save(next)) return;
      paint();
      if (!playback) feedback.feedback(index === card.meaning.correct);
      root.querySelector("[data-study-answer]:not(:disabled)")?.focus({ preventScroll: true });
      if (index !== card.meaning.correct) {
        find(next.answers.length === 1 ? "[data-study-definition]" : "[data-study-reveal]")
          .scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }, { signal });

    paint();
    if (autoPlay) play(find('[data-study-play="both"]'), true);
    if (!readonly) feedback.warmCard?.([media(card.exampleAudio), ...nextAudio], signal);
    return { paint, dispose() { listeners.abort(); stop(); feedback.stopFeedback(); } };
  }

  window.UnlockStudyWordCard = { title, localize, graded, finished, mount, exampleHTML };
})();
