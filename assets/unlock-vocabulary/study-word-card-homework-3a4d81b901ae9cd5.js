"use strict";

(() => {
  const { escapeHTML: esc } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  const feedback = window.UnlockVocabularyPatch;
  const rootURL = new URL(".", document.currentScript.src);
  const gap = "______";
  const title = { id: "cards", en: "Word Cards", zh: "词卡学习" };
  const partsOfSpeech = new Map([
    ["n", ["名词", "n.", "noun"]], ["v", ["动词", "v.", "verb"]], ["adj", ["形容词", "adj.", "adjective"]],
    ["adv", ["副词", "adv.", "adverb"]], ["prep", ["介词", "prep.", "preposition"]], ["n pl", ["复数名词", "n. pl.", "plural noun"]],
    ["n phr", ["名词短语", "n. phr.", "noun phrase"]], ["adj phr", ["形容词短语", "adj. phr.", "adjective phrase"]],
    ["adv phr", ["副词短语", "adv. phr.", "adverb phrase"]], ["phr v", ["短语动词", "phr. v.", "phrasal verb"]],
    ["phr", ["短语", "phr.", "phrase"]], ["idiom", ["习语", "idm.", "idiom"]],
  ]);
  const labels = new Map(Array.from(partsOfSpeech.values(), ([roleZh, abbreviation]) => [roleZh, abbreviation]));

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

  function audioButton(action, name) {
    return '<button type="button" class="ui-action study-card-replay study-card-audio" data-study-play="' +
      action + '" aria-label="' + name + '" aria-pressed="false">' +
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
      '<path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/>' +
      '<path d="M15 9a4.2 4.2 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg></button>';
  }

  function exampleHTML(card) {
    const [lead, word, end] = card.exampleParts;
    return esc(lead) + "<strong>" + esc(word) + "</strong>" + esc(end);
  }

  function partOfSpeechHTML(card, fullNameOnly = false) {
    const [roleZh, roleEn, fullName] = partsOfSpeech.get(card.pos);
    if (fullNameOnly) return '<span class="study-card-pos" lang="en-GB">' + esc(fullName) + '</span>';
    return '<span class="study-card-pos"><span lang="en-GB">' + esc(roleEn) +
      '</span> <span lang="zh-CN">' + esc(roleZh) + '</span></span>';
  }

  function englishDefinitionHTML(card) {
    return '<dl class="study-card-definition"><dt>' + label("English Definition", "英文释义") +
      '</dt><dd lang="en-GB">' + esc(card.study.definitionEn) + '</dd></dl>';
  }

  function cardRows(card, measuring = false) {
    const audio = measuring ? () => '<span class="study-card-audio-measure"></span>' : audioButton;
    const hint = measuring ? "" : ' data-study-definition aria-hidden="true"';
    const translation = measuring ? "" : ' data-study-reveal aria-hidden="true"';
    return {
      head: '<div class="study-card-head"><div class="study-card-name"><h4 lang="en-GB" class="study-card-word">' +
        esc(card.word) + '</h4>' + partOfSpeechHTML(card, true) + '</div>' + audio("word", "Replay word") + '</div>',
      definition: '<p class="study-card-definition" lang="en-GB">' + esc(card.study.definitionEn) + '</p>',
      hint: '<p class="study-card-hint" lang="zh-CN"' + hint + '>' + esc(card.study.definitionZh) + '</p>',
      example: '<div class="study-card-line"><p lang="en-GB">' + exampleHTML(card) + '</p>' +
        audio("example", "Replay example") + '</div>',
      translation: '<p class="study-card-example-translation" lang="zh-CN"' + translation + '>' +
        esc(card.exampleTranslation) + '</p>'
    };
  }

  function layoutFor(cards) {
    const rows = cards.map(card => cardRows(card, true));
    const measurements = html => '<div class="study-card-measurements" hidden aria-hidden="true" inert>' + html + '</div>';
    const layout = Object.fromEntries(["head", "definition", "hint", "example", "translation"].map(name =>
      [name, measurements([...new Set(rows.map(row => row[name]))].join(""))]));
    const options = new Set(cards.flatMap(card => card.study.meaningOptions));
    layout.choices = measurements(Array.from(options, text =>
      '<button type="button" lang="zh-CN" tabindex="-1">' + esc(text) + '</button>').join(""));
    return layout;
  }

  function mount(root, { card, media, nextAudio = [], read, save, readonly = false, layout = {} }) {
    const listeners = new AbortController();
    const { signal } = listeners;
    const rows = cardRows(card);
    const row = name => '<div class="study-card-row">' + rows[name] + (layout[name] || "") + '</div>';
    root.innerHTML = '<div class="study-card"><div class="study-card-content">' +
      row("head") + row("definition") + row("hint") +
      '<div class="study-card-example">' + row("example") + row("translation") + '</div>' +
      '<div class="study-card-choices" role="group" aria-label="选择中文词义">' +
      card.study.meaningOptions.map((text, index) => '<button type="button" lang="zh-CN" data-study-answer="' +
        index + '">' + esc(text) + '</button>').join("") + (layout.choices || "") + '</div>' +
      '<div class="study-card-instruction"><p data-study-instruction role="status"></p>' +
      '<button class="ui-action study-card-replay" type="button" data-study-retry aria-hidden="true" disabled>重试听音</button></div>' +
      '</div><figure class="study-card-picture"><img src="' + esc(media(card.picture)) +
      '" alt="词汇例句配图" decoding="async"></figure><audio preload="none" hidden></audio></div>';

    const find = query => root.querySelector(query);
    const audio = find("audio");
    const status = find("[data-study-instruction]");
    const retryControl = find("[data-study-retry]");
    const choices = find(".study-card-choices");
    const controls = Array.from(choices.querySelectorAll("[data-study-answer]"));
    const replays = root.querySelectorAll("[data-study-play]");
    const initialParts = ["word", "example"];
    let playback, recovery;

    function needsListening(record) {
      return !readonly && !record.legacyComplete && !(record.word && record.example);
    }

    function paint() {
      const record = read();
      const answers = record.answers || [];
      const done = graded(card, record);
      const firstWrong = answers.length > 0 && answers[0] !== card.meaning.correct;
      const lastCorrect = answers.at(-1) === card.meaning.correct;
      const failed = firstWrong && done && !lastCorrect;
      const pending = needsListening(record);
      find("[data-study-definition]").setAttribute("aria-hidden", String(!firstWrong || lastCorrect));
      find("[data-study-reveal]").setAttribute("aria-hidden", String(!failed));
      const message = recovery?.message || "";
      if (status.textContent !== message) status.textContent = message;
      retryControl.disabled = !recovery;
      retryControl.setAttribute("aria-hidden", String(!recovery));
      choices.dataset.listening = pending ? "pending" : "ready";
      for (const replay of replays) replay.disabled = pending;
      for (const [index, control] of controls.entries()) {
        const isCorrect = done && index === card.meaning.correct;
        const isWrong = answers.includes(index) && index !== card.meaning.correct;
        control.disabled = pending || readonly || record.legacyComplete || done || isWrong;
        control.dataset.result = isCorrect ? "correct" : isWrong ? "wrong" : "";
        control.setAttribute("aria-label", card.study.meaningOptions[index] +
          (isCorrect ? "，正确" : isWrong ? "，答错" : ""));
      }
    }

    function stop() {
      if (!playback) return;
      const { control, pauseTimer, stallTimer } = playback;
      playback = undefined;
      clearTimeout(pauseTimer);
      clearTimeout(stallTimer);
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      audio.ontimeupdate = null;
      audio.pause();
      control?.setAttribute("aria-pressed", "false");
    }

    function play(parts, control) {
      stop();
      feedback.stopFeedback();
      recovery = null;
      const current = { control };
      playback = current;
      control?.setAttribute("aria-pressed", "true");
      paint();

      function start(index) {
        if (signal.aborted || playback !== current) return;
        const part = parts[index];
        function fail(message) {
          if (signal.aborted || playback !== current) return;
          stop();
          recovery = { parts: parts.slice(index), control, message };
          paint();
        }
        function checkProgress() {
          clearTimeout(current.stallTimer);
          current.stallTimer = setTimeout(() => fail("音频暂时无法播放。"), 12000);
        }
        const address = media(part === "word" ? card.wordAudio : card.exampleAudio);
        audio.src = feedback.audioSource?.(address) ?? address;
        audio.onplaying = checkProgress;
        audio.ontimeupdate = checkProgress;
        audio.onerror = () => fail("音频暂时无法播放。");
        audio.onended = () => {
          if (signal.aborted || playback !== current || !audio.ended) return;
          clearTimeout(current.stallTimer);
          audio.ontimeupdate = null;
          const record = read();
          if (!readonly && !record[part] && !save({ ...record, [part]: true })) {
            fail("听音进度暂时无法保存。");
            return;
          }
          if (signal.aborted || playback !== current) return;
          if (index + 1 === parts.length) stop();
          else current.pauseTimer = setTimeout(() => start(index + 1), 280);
          paint();
        };
        checkProgress();
        audio.play().catch(error => fail(error?.name === "NotAllowedError" ?
          "请点按继续播放音频。" : "音频暂时无法播放。"));
      }

      start(0);
    }

    root.addEventListener("click", event => {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      if (control === retryControl && recovery) {
        play(recovery.parts, recovery.control);
        return;
      }
      const record = read();
      if (needsListening(record)) return;
      if (control.dataset.studyPlay) {
        play([control.dataset.studyPlay], control);
        return;
      }
      if (readonly || control.dataset.studyAnswer === undefined) return;
      const index = Number(control.dataset.studyAnswer);
      if (record.legacyComplete || graded(card, record) || record.answers?.includes(index)) return;
      const next = { ...record, answers: [...(record.answers || []), index] };
      if (!save(next)) return;
      paint();
      if (!playback) feedback.feedback(index === card.meaning.correct);
      root.querySelector("[data-study-answer]:not(:disabled)")?.focus({ preventScroll: true });
    }, { signal });

    if (needsListening(read())) play(initialParts);
    else paint();
    if (!readonly) feedback.warmCard?.([media(card.exampleAudio), ...nextAudio], signal);
    return { paint, dispose() { listeners.abort(); stop(); feedback.stopFeedback(); } };
  }

  window.UnlockStudyWordCard = { title, localize, layoutFor, mount, finished, exampleHTML, partOfSpeechHTML, englishDefinitionHTML };
})();
