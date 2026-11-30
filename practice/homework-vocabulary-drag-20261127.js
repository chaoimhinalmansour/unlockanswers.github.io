"use strict";

(function () {
  const { escapeHTML: esc } = window.UnlockRules;
  const { label, setLabel } = window.UnlockStudentUI;
  const recordings = window.UnlockRecordings;
  const cues = window.UnlockVocabularyPatch;
  const recordingParts = [
    { id: "word", en: "Word", zh: "单词" },
    { id: "example", en: "Example Sentence", zh: "例句" }
  ];
  const library = window.UnlockVocabularyBank;
  const syllableDrag = window.UnlockSyllableDrag;
  const spelling = window.UnlockVocabularySpelling;
  const advanceDelay = 1500;
  const mediaRoot = "../assets/homework-vocabulary/";
  const stages = [
    { id: "cards", en: "Word Cards", zh: "词卡学习" },
    { id: "meaning", en: "Listen and Choose the Meaning", zh: "听音选义",
      instruction: "听单词音频，点选正确的中文词义。" },
    { id: "syllables", en: "Listen and Arrange the Syllables", zh: "听音拼音节",
      instruction: "按顺序点选音节，填满后自动检查。点已填音节可撤回。" },
    { id: "match", en: "Match the Word to its Example", zh: "词卡匹配例句",
      instruction: "把所给单词代入空格，点选句意最通顺的一句。" },
    { id: "spelling", en: "Listen, Spell and Record", zh: "听音完整拼写并录音",
      instruction: spelling.directions }
  ];

  function bankId(meta, code) {
    if (!/^[LSRW]_H[123]$/.test(code) || !Number.isInteger(meta?.unit)) return "";
    const track = /^[LS]/.test(code) ? "LS" : "RW";
    return "B" + String(meta.book).padStart(2, "0") + "-" + track + "-U" + String(meta.unit).padStart(2, "0");
  }

  function versionFor(meta, code, attempt) {
    const id = bankId(meta, code);
    if (!id) return null;
    const saved = attempt.homeworkVocabulary;
    if (saved?.bankId === id && /^[a-f0-9]{16}$/.test(saved.revision)) return saved.revision;
    const isStarted = attempt.sequence || attempt.first || attempt.second || attempt.classroomVocabulary ||
      attempt.classroomVocabularyVersion || Number.isInteger(attempt.homeworkDictationSeed) ||
      [attempt.draft, attempt.draftRecordings, attempt.wordDictation].some(items => Object.keys(items || {}).length);
    return isStarted ? null : library.entry(id)?.revision || null;
  }

  async function load(meta, code, revision, signal) {
    const id = bankId(meta, code);
    if (library.entry(id, revision)) {
      const bank = await library.load(id, signal, revision);
      return { ...bank, cards: bank.cards.map(card => ({
        ...card, mediaRoot: "../", picture: library.siteMedia(card.picture),
        wordAudio: library.siteMedia(card.wordAudio), exampleAudio: library.siteMedia(card.exampleAudio),
        pronunciations: card.pronunciations?.map(variant => ({
          ...variant, audio: library.siteMedia(variant.audio)
        }))
      })) };
    }
    const file = "data/homework-vocabulary/" + id + "-" + revision + ".json";
    const response = await window.UnlockPracticeCatalog.readResource(file, signal);
    const bank = await response.json();
    if (bank.id !== id || bank.book !== meta.book || bank.unit !== meta.unit || !bank.cards?.length) {
      throw new Error("Homework vocabulary does not match this assignment");
    }
    return { ...bank, revision };
  }

  function progress(bank, saved) {
    if (saved?.bankId === bank.id && saved.revision === bank.revision) return saved;
    return { bankId: bank.id, revision: bank.revision, step: 0, position: 0, done: false, items: {} };
  }

  function stageRecord(saved, card, kind) {
    return saved.items[card.id]?.[kind] || {};
  }

  function legacySpelling(value) {
    return value.trim().normalize("NFC").replace(/[()]/g, "").replace(/[’‘]/g, "'")
      .replace(/[‐‑]/g, "-").replace(/\s+/g, " ").toLowerCase();
  }

  function correct(kind, card, answer) {
    if (kind === "syllables") {
      const { parts, options } = card.syllables;
      return answer.length === parts.length && parts.every((piece, index) => options[answer[index]] === piece);
    }
    return answer === card[kind].correct;
  }

  function responseCorrect(kind, card, record, index = record.answers.length - 1) {
    const answer = record.answers[index];
    if (kind !== "spelling") return correct(kind, card, answer);
    const known = record.spellingResults?.[index];
    if (typeof known === "boolean") return known;
    // Existing homework was graded against both spellings and stays readable.
    const key = legacySpelling(answer);
    return key === legacySpelling(card.word) || key === legacySpelling(card.spoken);
  }

  function graded(kind, card, record) {
    const count = record.answers?.length || 0;
    return count === 2 || (count > 0 && responseCorrect(kind, card, record));
  }

  function hasSeparateTakes(record) {
    const word = record.recordings?.word?.id;
    const example = record.recordings?.example?.id;
    return Boolean(word && example && word !== example);
  }

  function finished(kind, card, record) {
    if (kind === "cards") return Boolean(record.word && record.example);
    return graded(kind, card, record) &&
      (kind !== "spelling" || Boolean(record.recording?.id) || hasSeparateTakes(record));
  }

  function meter(bank, saved) {
    const kind = stages[saved.step].id;
    return {
      name: "已完成", english: "Completed", max: bank.cards.length,
      now: bank.cards.filter(card => finished(kind, card, stageRecord(saved, card, kind))).length
    };
  }

  function answerText(kind, card, answer) {
    if (kind === "spelling") return answer;
    if (kind === "syllables") return answer.map(index => card.syllables.options[index]).join(" / ");
    return card[kind].options[answer];
  }

  function results(bank, saved, copyRecording) {
    const objectiveStages = stages.slice(1);
    const items = bank.cards.map((card, index) => {
      const word = saved.items[card.id] || {};
      const responses = Object.fromEntries(objectiveStages.map(({ id }) => [
        id, (word[id]?.answers || []).map((answer, index) => ({
          value: answerText(id, card, answer), correct: responseCorrect(id, card, word[id], index)
        }))
      ]));
      const take = word.spelling || {};
      const position = index + 1;
      const recordings = {};
      const separate = hasSeparateTakes(take);
      const legacy = !separate && take.recording?.id
        ? copyRecording(take.recording, card, position, "朗读") : null;
      if (!legacy) {
        for (const { id, zh } of recordingParts) {
          recordings[id] = copyRecording(take.recordings?.[id], card, position, zh);
        }
      }
      return {
        id: card.id, position, word: card.word, example: card.example, responses,
        ...(card.match.term ? { matchTerm: card.match.term } : {}),
        recording: legacy, recordings
      };
    });
    const scores = objectiveStages.map(({ id, zh }) => ({
      id, name: zh, total: bank.cards.length,
      firstCorrect: items.filter(item => item.responses[id][0]?.correct).length
    }));
    return {
      wordlist: bank.id, revision: bank.revision, scores, items,
      firstCorrect: scores.reduce((sum, stage) => sum + stage.firstCorrect, 0),
      total: scores.reduce((sum, stage) => sum + stage.total, 0)
    };
  }

  function button(action, en, zh, attributes = "", primary = false) {
    return '<button type="button" class="button ui-action' + (primary ? " ui-primary" : "") +
      '" data-hw-action="' + action + '"' + (attributes ? " " + attributes : "") + ">" + label(en, zh) + "</button>";
  }

  function wordAudioButtons(card, showRoles = false) {
    const variants = card.pronunciations || [];
    const primary = showRoles && variants.length > 1 ? card.pos : "";
    const [en, zh] = showRoles && !primary ? ["Replay Word", "重听单词"] : library.playLabel(primary);
    const classes = "hw-word-audio" + (showRoles ? " hw-word-replay" : "");
    return '<div class="' + classes + '" data-hw-word-audio>' + button("play-word", en, zh) +
      variants.slice(1).map((variant, index) =>
        button("play-variant", ...library.playLabel(variant.pos),
          'data-hw-pronunciation="' + (index + 1) + '"' + (showRoles ? "" : " hidden"))).join("") + '</div>';
  }

  function imageHTML(card, hint = false) {
    return '<figure class="hw-vocab-picture-frame"' + (hint ? ' data-hw-picture-hint aria-hidden="true"' : '') +
      '><img class="hw-vocab-picture" src="' + esc((card.mediaRoot || mediaRoot) + card.picture) +
      '" alt="词汇例句配图" decoding="async"></figure>';
  }

  function exampleHTML(card) {
    const [before, term, after] = card.exampleParts;
    return esc(before) + "<strong>" + esc(term) + "</strong>" + esc(after);
  }

  function pictureIsHint(kind) {
    return kind === "meaning" || kind === "match";
  }

  function cardsHTML(card) {
    const variants = card.pronunciations || [];
    const translation = variants.length
      ? variants.map(item => esc(item.pos + ". " + item.meaning)).join("<br>") : esc(card.translation);
    const ipa = variants.length
      ? variants.map(item => esc(item.ipa + " (" + item.pos + ")")).join("　") : esc(card.ipa + " (" + card.pos + ")");
    const wordButtons = wordAudioButtons(card, true);
    return '<div class="hw-vocab-layout"><div><div class="hw-card-listen">' +
      button("play-card", "Play Word and Example", "听单词和例句", 'aria-pressed="false"', true) +
      '</div><div class="hw-word-head"><h3 lang="en-GB">' + esc(card.word) +
      '</h3><strong class="hw-word-translation hw-vocab-reveal" data-hw-translation="word" lang="zh-CN" aria-hidden="true">' +
      translation + '</strong>' + wordButtons +
      '<p class="hw-word-ipa" lang="en-GB">' + ipa + '</p></div>' +
      '<h3 class="hw-vocab-label"><span lang="en">Meaning</span> 释义</h3>' +
      '<p class="hw-word-definition" lang="en-GB">' + esc(card.definition) + '</p><section class="hw-word-example">' +
      '<div class="hw-example-head"><h3 class="hw-vocab-label"><span lang="en">Example Sentence</span> 例句</h3>' +
      button("play-example", "Replay Example", "重听例句") + '</div>' +
      '<p lang="en-GB">' + exampleHTML(card) + '</p>' +
      '<p class="hw-example-translation hw-vocab-reveal" data-hw-translation="example" lang="zh-CN" aria-hidden="true">' +
      esc(card.exampleTranslation) + "</p></section></div>" + imageHTML(card) + "</div>";
  }

  function optionsHTML(kind, card) {
    const locale = kind === "meaning" ? "zh-CN" : "en-GB";
    return '<div class="hw-vocab-options" data-hw-options="' + kind + '">' +
      card[kind].options.map((text, index) =>
        '<button type="button" class="hw-vocab-option" data-hw-option="' + index + '" lang="' + locale + '">' +
        esc(text) + "</button>"
      ).join("") + "</div>";
  }

  function audioPlayer(part, name) {
    return '<audio controls preload="metadata" data-hw-replay="' + part + '" aria-label="回听' + name +
      '" hidden></audio>';
  }

  function recordingHTML(card, readonly) {
    const targets = { word: esc(card.spoken), example: exampleHTML(card) };
    const parts = recordingParts.map(({ id, en, zh }) =>
      '<section class="hw-recording-part" aria-labelledby="hw-record-label-' + id + '">' +
      '<h4 id="hw-record-label-' + id + '">' + label(en, zh) + '</h4>' +
      '<p class="hw-recording-target" lang="en-GB">' + targets[id] + '</p>' +
      '<div class="hw-vocab-record-actions">' + (readonly ? "" :
        button("record", "Start Recording", "开始录音", 'data-hw-part="' + id + '"')) +
      audioPlayer(id, zh + "录音") + '</div></section>'
    ).join("");
    return '<section class="hw-vocab-record" data-hw-recording hidden>' +
      '<h3>' + label("Read and Record", "朗读录音") + '</h3>' +
      '<p>分开录制单词和例句。录好后可以分别回听。</p>' +
      '<div class="hw-recording-parts">' + parts + '</div>' +
      '<div class="hw-recording-legacy" data-hw-legacy hidden><p>此前的单词与例句合录</p>' +
      audioPlayer("legacy", "此前的合录") + '</div>' +
      '<p class="hw-recording-status" data-hw-record-status role="status"></p></section>';
  }

  function exerciseHTML(stage, card, readonly) {
    const kind = stage.id;
    const hasPicture = kind !== "spelling";
    const exercise = hasPicture ? '<p class="hw-vocab-instruction">' + esc(stage.instruction) + '</p>' +
      (kind === "match" ? '<p class="hw-vocab-target" lang="en-GB">' + esc(card.match.term || card.word) + "</p>"
        : kind === "meaning" ? wordAudioButtons(card) : button("play-word", "Play Word", "播放单词")) +
      (kind === "syllables" ? '<div data-hw-syllable-board></div>' : optionsHTML(kind, card))
      : '<div data-hw-spelling-stage></div>';
    const status = '<p class="hw-vocab-verdict" data-hw-verdict role="status"></p>';
    return '<div class="hw-vocab-layout' + (hasPicture ? "" : " hw-vocab-one-column") + '"><div>' +
      exercise + status + (hasPicture ? "" : recordingHTML(card, readonly)) +
      "</div>" + (hasPicture ? imageHTML(card, pictureIsHint(kind)) : "") + "</div>";
  }

  function submittedAnswers(kind, card, record) {
    const answers = record.answers || [];
    if (!answers.length) return "";
    const lines = answers.map((answer, index) => {
      const name = index === 0 ? ["First Response", "首次作答"] : ["Second Response", "二次作答"];
      const verdict = responseCorrect(kind, card, record, index) ? ["Correct", "答对"] : ["Incorrect", "答错"];
      return '<div class="answer-line"><strong>' +
        label(name[0] + " (" + verdict[0] + ")", name[1] + "（" + verdict[1] + "）") +
        '</strong><p>' + esc(answerText(kind, card, answer)) + '</p></div>';
    }).join("");
    return '<div class="answer-comparison">' + lines + '</div>';
  }

  function mount(root, { bank, read, save, onFinish, readonly, completed = false }) {
    const find = selector => root.querySelector(selector);
    let disposed = false;
    let recording = null;
    let activeAudio = null;
    let recordingError = "";
    let advanceTimer, recordingReview, disposeSpelling;
    const lifetime = new AbortController();
    const { signal } = lifetime;
    let reviewPosition;

    function current() {
      const saved = read();
      const { step, position } = reviewPosition ?? saved;
      const stage = stages[step];
      const card = bank.cards[position];
      return { saved, step, position, stage, card, record: stageRecord(saved, card, stage.id) };
    }

    function store(context, next) {
      const { saved, stage, card } = context;
      return save({ ...saved, items: { ...saved.items, [card.id]: { ...saved.items[card.id], [stage.id]: next } } });
    }

    function cancelAdvance() {
      clearTimeout(advanceTimer);
      advanceTimer = undefined;
    }

    function queueAdvance() {
      const { saved, stage, card, record } = current();
      if (readonly || saved.done || recording || !finished(stage.id, card, record)) return;
      cancelAdvance();
      advanceTimer = setTimeout(() => {
        advanceTimer = undefined;
        if (disposed || !root.isConnected || recording) return;
        const now = current();
        if (now.saved.step === saved.step && now.saved.position === saved.position) move(1);
      }, advanceDelay);
    }

    function saveRecord(context, next, outcome) {
      if (!store(context, next)) return false;
      if (typeof outcome === "boolean") {
        stopPlayback();
        cues.feedback(outcome);
      }
      const { stage, card } = context;
      if (stage.id === "spelling" ? hasSeparateTakes(next) : stage.id !== "cards" && graded(stage.id, card, next)) {
        queueAdvance();
      }
      paint();
      return true;
    }

    function paintFeedback(kind, card, record, gradedNow) {
      const status = find("[data-hw-verdict]");
      const hasAnswer = Boolean(record.answers?.length);
      let message = "";
      if (hasAnswer && !completed) {
        const right = responseCorrect(kind, card, record);
        if (right) message = "答对了。";
        else if (!gradedNow) message = kind === "syllables" ? "请补齐待订正的音节。" : "请再试一次。";
        else if (kind === "syllables") message = "正确顺序";
        else if (kind === "spelling") message = "请看正确拼写，再完成录音。";
        else message = "正确答案已标出。";
      }
      if (status.textContent !== message) status.textContent = message;
    }

    function paintSyllables(card, record, gradedNow) {
      syllableDrag.render(find("[data-hw-syllable-board]"), {
        syllables: card.syllables,
        draft: record.order,
        last: record.answers?.at(-1),
        done: gradedNow,
        readonly,
        fillOnTap: true,
        showSolution: gradedNow && !responseCorrect("syllables", card, record),
        onChange: arrangeSyllables
      });
    }

    function recordingControl(part) {
      return find('[data-hw-action=record][data-hw-part="' + part + '"]');
    }

    function paintReplay(player, clip, visible = true) {
      const id = clip?.id || "";
      player.hidden = Boolean(recording) || !id || !visible;
      if (!id || player.dataset.clip === id) return;
      player.pause();
      player.removeAttribute("src");
      player.dataset.clip = id;
      recordings.url(id).then(url => {
        if (!disposed && player.isConnected && player.dataset.clip === id) player.src = url;
      }).catch(error => {
        if (!disposed && player.isConnected && player.dataset.clip === id) {
          delete player.dataset.clip;
          recordingError = error.message;
          find("[data-hw-record-status]").textContent = recordingError;
        }
      });
    }

    function paintRecording(record) {
      for (const { id, zh } of recordingParts) {
        const clip = record.recordings?.[id];
        const control = recordingControl(id);
        const phase = recording?.part === id ? recording.phase : null;
        const words = phase === "request" ? ["Preparing Microphone", "准备录音"]
          : phase === "recording" ? ["Stop Recording", "结束录音"]
            : phase === "saving" ? ["Saving Recording", "正在保存录音"]
              : clip ? ["Record Again", "重新录音"] : ["Start Recording", "开始录音"];
        if (control) {
          if (control.dataset.presentation !== words[0]) {
            control.innerHTML = label(...words);
            control.dataset.presentation = words[0];
          }
          control.setAttribute("aria-label", words[1] + "，" + zh);
          control.disabled = Boolean(recording) && phase !== "recording";
        }
        paintReplay(find('[data-hw-replay="' + id + '"]'), clip);
      }
      const showLegacy = Boolean(record.recording?.id);
      find("[data-hw-legacy]").hidden = !showLegacy;
      paintReplay(find('[data-hw-replay="legacy"]'), record.recording, showLegacy);
      const status = find("[data-hw-record-status]");
      const message = recordingError || (recording?.phase === "recording" ? "正在录音。"
        : !recording && hasSeparateTakes(record) ? "两段录音已保存。" : "");
      if (status.textContent !== message) status.textContent = message;
    }

    function paint() {
      const { step, position, stage: { id: kind }, card, record } = current();
      find("[data-hw-action=previous]").disabled = Boolean(recording) || (step === 0 && position === 0);
      find("[data-hw-action=next]").disabled = Boolean(recording) || advanceTimer !== undefined ||
        (!completed && !finished(kind, card, record));
      if (kind === "cards") {
        for (const part of ["word", "example"]) {
          find('[data-hw-translation="' + part + '"]').setAttribute("aria-hidden", String(!record[part]));
        }
        return;
      }
      const gradedNow = graded(kind, card, record);
      const answers = record.answers || [];
      paintFeedback(kind, card, record, gradedNow);
      if (pictureIsHint(kind)) {
        const wrong = answers.some(index => !correct(kind, card, index));
        find("[data-hw-picture-hint]").setAttribute("aria-hidden", String(!wrong));
      }
      if (kind === "meaning" && card.pronunciations?.length > 1) {
        const controls = find("[data-hw-word-audio]");
        const base = controls.querySelector('[data-hw-action="play-word"]');
        setLabel(base, ...library.playLabel(gradedNow ? card.pos : ""));
        for (const alternate of controls.querySelectorAll("[data-hw-pronunciation]")) alternate.hidden = !gradedNow;
      }
      if (kind === "spelling") {
        const entry = find("[data-hw-spelling-stage]");
        const entryClosed = gradedNow || completed;
        if (entryClosed && !entry.hidden) {
          disposeSpelling?.();
          disposeSpelling = undefined;
          if (entry.contains(document.activeElement)) document.activeElement.blur();
          find(".hw-vocab-scroll").scrollTop = 0;
        }
        entry.hidden = entryClosed;
        find("[data-hw-spelling-instruction]").hidden = entryClosed;
        find("[data-hw-spelling-audio]").hidden = entryClosed;
        find("[data-hw-recording]").hidden = !entryClosed;
        if (entryClosed) paintRecording(record);
        return;
      }
      if (kind === "syllables") {
        paintSyllables(card, record, gradedNow);
        return;
      }
      for (const option of root.querySelectorAll("[data-hw-option]")) {
        const index = Number(option.dataset.hwOption);
        const wrong = answers.includes(index) && index !== card[kind].correct;
        const right = gradedNow && index === card[kind].correct;
        option.disabled = readonly || gradedNow || wrong;
        option.dataset.result = wrong ? "wrong" : right ? "correct" : "";
        if (kind === "match" && right && !option.querySelector("strong")) option.innerHTML = exampleHTML(card);
        const verdict = wrong ? "，答错" : right ? "，正确" : "";
        option.setAttribute("aria-label", option.textContent + verdict);
      }
    }

    function stopPlayback() {
      cues.stopFeedback();
      for (const replay of root.querySelectorAll("[data-hw-replay]")) {
        if (!replay.paused) replay.pause();
      }
      if (!activeAudio) return;
      const { player, control, gap } = activeAudio;
      activeAudio = null;
      clearTimeout(gap);
      player.onended = null;
      player.onerror = null;
      player.pause();
      control.setAttribute("aria-pressed", "false");
    }

    function play(part, control) {
      if (recording) return;
      stopPlayback();
      const { card, stage } = current();
      const player = find("audio[data-hw-cue]");
      const variant = part === "variant" ? card.pronunciations?.[Number(control.dataset.hwPronunciation)] : null;
      if (part === "variant" && !variant) return;
      const clips = part === "card" ? ["word", "example"] : [part];
      const request = { player, control, gap: undefined };
      const audioStatus = find("[data-hw-audio-status]");
      activeAudio = request;
      audioStatus.textContent = "";
      control.setAttribute("aria-pressed", "true");

      function failed() {
        if (disposed || activeAudio !== request) return;
        stopPlayback();
        audioStatus.textContent = "音频暂时无法播放，请重试。";
      }

      function start(index) {
        if (disposed || activeAudio !== request) return;
        const clip = clips[index];
        const file = variant?.audio ?? (clip === "word" ? card.wordAudio : card.exampleAudio);
        player.src = (card.mediaRoot || mediaRoot) + file;
        player.onerror = failed;
        player.onended = () => {
          if (disposed || activeAudio !== request || !player.ended) return;
          const fresh = current();
          const reveal = clip === "variant" ? "word" : clip;
          if (stage.id === "cards" && !readonly && fresh.card.id === card.id && fresh.stage.id === "cards" &&
              !fresh.record[reveal] && !saveRecord(fresh, { ...fresh.record, [reveal]: true })) {
            stopPlayback();
            return;
          }
          if (index + 1 < clips.length) request.gap = setTimeout(() => start(index + 1), 280);
          else stopPlayback();
        };
        player.play().catch(failed);
      }

      start(0);
    }

    function mountSpelling(card, record) {
      disposeSpelling?.();
      disposeSpelling = spelling.mount(find("[data-hw-spelling-stage]"), {
        card, formId: "hw-spelling", inputId: "hw-homework-spelling",
        value: record.draft || "", done: readonly,
        hintUntil: record.answers?.length === 1 ? record.hintUntil : 0,
        saveDraft: value => {
          const context = current();
          return store(context, { ...context.record, draft: value });
        },
        submit: submitSpelling
      });
    }

    function submitSpelling(value) {
      const context = current();
      const { card, record } = context;
      if (readonly || recording || graded("spelling", card, record)) return;
      const answers = record.answers || [];
      const outcome = spelling.correct(card, value);
      const retry = !answers.length && !outcome;
      const previous = answers.map((_, index) => responseCorrect("spelling", card, record, index));
      const next = {
        ...record, answers: [...answers, value], spellingResults: [...previous, outcome],
        draft: "", hintUntil: retry ? spelling.hintDeadline() : 0
      };
      if (!saveRecord(context, next, outcome)) return;
      if (retry) {
        mountSpelling(card, next);
        find("#hw-homework-spelling")?.focus({ preventScroll: true });
      } else recordingControl("word")?.focus({ preventScroll: true });
    }

    function render(focusHeading = false) {
      const { step, position, stage, card, record } = current();
      const first = position === 0;
      const last = position === bank.cards.length - 1;
      const finalStep = step === stages.length - 1;
      const counter = (position + 1) + " / " + bank.cards.length;
      const isSpelling = stage.id === "spelling";
      disposeSpelling?.();
      disposeSpelling = undefined;
      root.dataset.hwStep = stage.id;
      root.innerHTML = '<div class="hw-vocab-scroll" tabindex="0" role="region" aria-label="词汇学练内容">' +
        '<header class="hw-vocab-heading"><div><h2 tabindex="-1" data-hw-heading>' +
        (stage.id === "cards" ? label(stage.en + " " + counter, stage.zh + " " + counter) : label(stage.en, stage.zh)) +
        '</h2>' + (isSpelling ? '<p class="hw-vocab-instruction" data-hw-spelling-instruction>' + esc(stage.instruction) + "</p>" : "") +
        '</div>' + (isSpelling ? '<div class="hw-spelling-audio" data-hw-spelling-audio>' +
          button("play-word", "Play Word", "播放单词") + "</div>" : "") +
        (stage.id === "cards" ? "" : '<p class="hw-vocab-counter" aria-label="本环节词汇进度">' + counter + "</p>") + "</header>" +
        (stage.id === "cards" ? cardsHTML(card) : exerciseHTML(stage, card, readonly)) +
        (completed && stage.id !== "cards" ? submittedAnswers(stage.id, card, record) : "") +
        '<audio data-hw-cue preload="none" hidden></audio><p class="hw-vocab-audio-status" data-hw-audio-status role="status"></p></div>' +
        '<footer class="hw-vocab-footer">' +
        (first ? button("previous", "Previous Step", "上一环节") : button("previous", "Previous Word", "上一词")) +
        (last ? finalStep ? button("next", "Go to Questions", "进入学科题", "", true)
          : button("next", "Next Step", "下一环节", "", true) : button("next", "Next Word", "下一词", "", true)) + "</footer>";
      recordingError = "";
      if (isSpelling && !completed && !graded(stage.id, card, record)) mountSpelling(card, record);
      paint();
      if (focusHeading) {
        (find("#hw-homework-spelling:not(:disabled)") || find("[data-hw-heading]")).focus({ preventScroll: true });
      }
    }

    function move(direction) {
      const context = current();
      const { saved } = context;
      let { position, step } = context;
      position += direction;
      if (position < 0) {
        step -= 1;
        position = bank.cards.length - 1;
      } else if (position === bank.cards.length) {
        step += 1;
        position = 0;
      }
      if (step < 0 || recording) return;
      cancelAdvance();
      recordingReview = undefined;
      stopPlayback();
      if (step === stages.length) {
        if (completed || saved.done || save({ ...saved, done: true })) onFinish();
        return;
      }
      if (completed) {
        reviewPosition = { step, position };
        render(true);
      } else if (save({ ...saved, step, position })) render(true);
    }

    function choose(index) {
      const context = current();
      const { card, stage: { id: kind }, record } = context;
      if (readonly || kind === "syllables" || graded(kind, card, record)) return;
      const answers = record.answers || [];
      if (answers.includes(index)) return;
      saveRecord(context, { answers: [...answers, index] }, correct(kind, card, index));
    }

    function arrangeSyllables(order) {
      const context = current();
      const { card, stage, record } = context;
      if (readonly || stage.id !== "syllables" || graded("syllables", card, record)) return;
      if (order.includes(null)) {
        saveRecord(context, { ...record, order });
        return;
      }
      const answers = [...(record.answers || []), order];
      const outcome = correct("syllables", card, order);
      const retry = answers.length === 1 && !outcome;
      const focused = find("[data-hw-syllable-board]").contains(document.activeElement);
      if (saveRecord(context, { answers, order: retry ? syllableDrag.retain(card.syllables, order) : order }, outcome) && focused) {
        find(retry ? "[data-syllable-option]:not(:disabled)" : "[data-hw-action=next]")?.focus({ preventScroll: true });
      }
    }

    function preventLeaving(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    async function recordPart(part) {
      if (readonly || !recordingParts.some(item => item.id === part)) return;
      if (recording) {
        if (recording.part === part && recording.phase === "recording") {
          recording.phase = "saving";
          recording.handle.stop();
          paint();
        }
        return;
      }
      const { card, stage, record } = current();
      if (stage.id !== "spelling" || !graded(stage.id, card, record)) return;
      cancelAdvance();
      recordingReview = undefined;
      stopPlayback();
      recordingError = "";
      const job = { part, phase: "request", handle: null };
      recording = job;
      window.addEventListener("beforeunload", preventLeaving);
      paint();
      let clip;
      try {
        const handle = await recordings.begin();
        job.handle = handle;
        if (disposed || recording !== job) handle.cancel();
        else {
          job.phase = "recording";
          paint();
          recordingControl(part)?.focus({ preventScroll: true });
        }
        clip = await handle.result;
      } catch (error) {
        recordingError = error.message;
      } finally {
        if (recording === job) {
          recording = null;
          window.removeEventListener("beforeunload", preventLeaving);
        }
      }
      if (disposed) return;
      const context = current();
      if (context.card.id !== card.id || context.stage.id !== "spelling") return;
      if (clip?.id) {
        const next = { ...context.record, recordings: { ...context.record.recordings, [part]: clip } };
        const other = part === "word" ? "example" : "word";
        if (next.recordings[other]?.id === clip.id) {
          recordingError = "请为单词和例句分别录音。";
          paint();
        } else if (!saveRecord(context, next)) paint();
      } else paint();
      recordingControl(part)?.focus({ preventScroll: true });
    }

    root.addEventListener("click", event => {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      if ("hwOption" in control.dataset) choose(Number(control.dataset.hwOption));
      const action = control.dataset.hwAction;
      if (action?.startsWith("play-")) play(action.slice(5), control);
      if (action === "previous") move(-1);
      if (action === "next") move(1);
      if (action === "record") recordPart(control.dataset.hwPart);
    }, { signal });

    root.addEventListener("play", event => {
      if (!event.target.matches?.("[data-hw-replay]")) return;
      if (advanceTimer !== undefined || recordingReview) {
        cancelAdvance();
        recordingReview = event.target;
        paint();
      }
      cues.stopFeedback();
      for (const player of root.querySelectorAll("[data-hw-replay]")) {
        if (player !== event.target && !player.paused) player.pause();
      }
    }, { capture: true, signal });

    root.addEventListener("ended", event => {
      if (event.target !== recordingReview) return;
      recordingReview = undefined;
      queueAdvance();
      paint();
    }, { capture: true, signal });

    render();
    return {
      busy: () => Boolean(recording),
      focusRecording() { recordingControl(recording?.part || "word")?.focus({ preventScroll: true }); },
      dispose() {
        disposed = true;
        lifetime.abort();
        cancelAdvance();
        disposeSpelling?.();
        stopPlayback();
        recording?.handle?.cancel();
        recording = null;
        window.removeEventListener("beforeunload", preventLeaving);
      }
    };
  }

  window.UnlockHomeworkVocabulary = { versionFor, load, progress, meter, results, mount };
})();

