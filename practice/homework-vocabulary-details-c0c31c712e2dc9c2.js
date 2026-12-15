"use strict";

(function () {
  const { escapeHTML: esc } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  const recordings = window.UnlockRecordings;
  const cues = window.UnlockVocabularyPatch;
  const library = window.UnlockVocabularyBank;
  const studyCards = window.UnlockStudyWordCard;
  const wordMatch = window.UnlockVocabularyWordMatch;
  const spelling = window.UnlockVocabularySpelling;
  const advanceDelay = 1500;
  const wordCardCorrectDelay = 500;
  const wordCardRevealDelay = 3000;
  const mediaRoot = "../assets/homework-vocabulary/";
  const stages = [
    studyCards.title,
    { id: "match", en: "Match the Word to its Example", zh: "词卡匹配例句",
      instruction: "选出最适合填入这个单词中文意思的一句。" },
    { id: "spelling", en: "Spell and Record", zh: "看义拼写并录音" },
    wordMatch.title
  ];
  const earlierStages = [
    { id: "meaning", zh: "听音选义" },
    { id: "syllables", zh: "听音拼音节" }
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
      return studyCards.localize({ ...bank, cards: bank.cards.map(card => ({
        ...card, mediaRoot: "../", picture: library.siteMedia(card.picture),
        wordAudio: library.siteMedia(card.wordAudio), exampleAudio: library.siteMedia(card.exampleAudio),
        pronunciations: card.pronunciations?.map(variant => ({
          ...variant, audio: library.siteMedia(variant.audio)
        }))
      })) }, signal);
    }
    const file = "data/homework-vocabulary/" + id + "-" + revision + ".json";
    const response = await window.UnlockPracticeCatalog.readResource(file, signal);
    const bank = await response.json();
    if (bank.id !== id || bank.book !== meta.book || bank.unit !== meta.unit || !bank.cards?.length) {
      throw new Error("Homework vocabulary does not match this assignment");
    }
    return studyCards.localize({ ...bank, revision }, signal);
  }

  function progress(bank, saved) {
    if (saved?.bankId !== bank.id || saved.revision !== bank.revision) {
      return { flow: 3, bankId: bank.id, revision: bank.revision, step: 0, position: 0, done: false, items: {} };
    }
    if (saved.flow === 3) return saved;
    if (saved.flow === 2) return { ...saved, flow: 3 };
    // The five-step version stored a numeric position. Retain earlier results and move past retired steps.
    const items = { ...saved.items };
    for (const [index, card] of bank.cards.entries()) {
      const item = items[card.id];
      if ((saved.step > 0 || index < saved.position) && item?.cards?.word && item.cards.example) {
        items[card.id] = { ...item, cards: { ...item.cards, legacyComplete: true } };
      }
    }
    const step = saved.step === 0 ? 0 : saved.step === 4 ? 2 : 1;
    const position = saved.step === 1 || saved.step === 2 ? 0 : saved.position;
    return { ...saved, flow: 3, legacy: true, step, position, items };
  }

  function stageRecord(saved, card, kind) {
    return saved.items[card.id]?.[kind] || {};
  }

  function legacySpelling(value) {
    return value.trim().normalize("NFC").replace(/[()]/g, "").replace(/[’‘]/g, "'")
      .replace(/[‐‑]/g, "-").replace(/\s+/g, " ").toLowerCase();
  }

  function correct(kind, card, answer) {
    if (kind === "cards") return answer === card.meaning.correct;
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

  function hasSentenceRecording(record) {
    return Boolean(record.recordings?.example?.id || record.recording?.id);
  }

  function finished(kind, card, record) {
    if (kind === "cards") return studyCards.finished(card, record);
    return graded(kind, card, record) &&
      (kind !== "spelling" || hasSentenceRecording(record));
  }

  function meter(bank, saved) {
    const kind = stages[saved.step].id;
    if (kind === wordMatch.title.id) {
      return { name: "已配对", english: "Matched", max: bank.cards.length, now: wordMatch.count(bank.cards, saved.pairing) };
    }
    return {
      name: "已完成", english: "Completed", max: bank.cards.length,
      now: bank.cards.filter(card => finished(kind, card, stageRecord(saved, card, kind))).length
    };
  }

  function answerText(kind, card, answer, record, index) {
    if (kind === "spelling") return answer;
    if (kind === "cards") return card.study.meaningOptions[answer];
    if (kind === "syllables") return answer.map(index => card.syllables.options[index]).join(" / ");
    if (kind === "match" && index >= (record.localizedFrom ?? Infinity)) return card.study.matchZh[answer];
    return card[kind].options[answer];
  }

  function results(bank, saved, copyRecording) {
    saved = progress(bank, saved);
    const started = id => bank.cards.some(card => stageRecord(saved, card, id).answers?.length);
    const objectiveStages = [
      ...(saved.legacy && !started("cards") ? [] : [stages[0]]),
      ...earlierStages.filter(stage => started(stage.id)),
      ...stages.slice(1).filter(stage => stage.id !== wordMatch.title.id)
    ];
    const items = bank.cards.map((card, index) => {
      const word = saved.items[card.id] || {};
      const responses = Object.fromEntries(objectiveStages.map(({ id }) => [
        id, (word[id]?.answers || []).map((answer, index) => ({
          value: answerText(id, card, answer, word[id], index), correct: responseCorrect(id, card, word[id], index),
          ...(id === "spelling" && typeof word[id].spellingAudioHints?.[index] === "boolean"
            ? { usedAudioHint: word[id].spellingAudioHints[index] } : {})
        }))
      ]));
      const take = word.spelling || {};
      const position = index + 1;
      const legacy = !take.recordings?.example?.id && take.recording?.id
        ? copyRecording(take.recording, card, position, "朗读") : null;
      const recordings = legacy ? {} : {
        word: take.recordings?.word?.id ? copyRecording(take.recordings.word, card, position, "单词") : null,
        example: copyRecording(take.recordings?.example, card, position, "例句")
      };
      return {
        id: card.id, position, word: card.word, example: card.example, responses,
        ...(card.match.term ? { matchTerm: card.match.term } : {}),
        recording: legacy, recordings
      };
    });
    const scores = objectiveStages.map(({ id, zh }) => ({
      id, name: zh, total: id === "cards" ? bank.cards.filter(card => !stageRecord(saved, card, id).legacyComplete).length
        : bank.cards.length,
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

  function matchHTML(card) {
    const blank = '<span class="hw-example-blank" aria-hidden="true">______</span>';
    const options = card.study.matchZh.map((text, index) => {
      const sentence = esc(text).replace(/______([，。？！、；：）”》]*)/g,
        (_, punctuation) => '<span class="hw-example-gap">' + blank + punctuation + '</span>');
      return '<button type="button" class="hw-vocab-option" data-hw-option="' + index + '" lang="zh-CN">' +
        '<span class="hw-example-sentence">' + sentence + '</span>' +
        '<span class="hw-example-mark" aria-hidden="true"></span></button>';
    }).join("");
    return '<div class="hw-example-word-details"><div class="study-card-name">' +
      '<p class="hw-vocab-target" lang="en-GB">' + esc(card.match.term || card.word) + '</p>' +
      studyCards.partOfSpeechHTML(card) + '</div>' + studyCards.englishDefinitionHTML(card) + '</div>' +
      '<div class="hw-vocab-options" data-hw-options="match" role="group" aria-label="选择例句">' +
      options + "</div>";
  }

  function filledMatch(card) {
    const [before, after] = card.study.matchZh[card.match.correct].split("______");
    const example = card.exampleTranslation;
    if (example.startsWith(before) && example.endsWith(after) && example.length > before.length + after.length) {
      return esc(before) + "<strong>" + esc(example.slice(before.length, example.length - after.length)) +
        "</strong>" + esc(after);
    }
    return esc(example);
  }

  function audioPlayer(part, name) {
    return '<audio controls preload="metadata" data-hw-replay="' + part + '" aria-label="回听' + name +
      '" hidden></audio>';
  }

  const mediaGlyphs = {
    speaker: '<path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/>' +
      '<path d="M15 9a4.2 4.2 0 0 1 0 6m3-9a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    microphone: '<rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/>' +
      '<path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-3 0h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'
  };

  function mediaIcon(icon) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
      mediaGlyphs[icon] + "</svg>";
  }

  function mediaButton(action, icon, name, attributes) {
    return '<button type="button" class="hw-media-icon" data-hw-action="' + action + '" data-icon="' + icon +
      '" aria-label="' + esc(name) + '" ' + attributes + '>' + mediaIcon(icon) + '</button>';
  }

  function recordingHTML(card, readonly) {
    const speaker = mediaButton("play-example", "speaker", "播放例句范读", 'aria-pressed="false"');
    return '<section class="hw-vocab-record" data-hw-recording aria-label="朗读录音" hidden>' +
      '<div class="hw-recording-part">' +
      '<div class="hw-sentence-model"><p class="hw-recording-target" lang="en-GB">' + studyCards.exampleHTML(card) +
      '</p>' + speaker + '</div>' +
      '<div class="hw-vocab-record-actions">' + (readonly ? audioPlayer("example", "例句录音") :
        mediaButton("record", "microphone", "开始录音，例句", 'data-hw-part="example"') +
        '<span class="hw-recording-time" data-hw-record-time aria-hidden="true" hidden></span>') + '</div>' +
      '<p class="hw-recording-status vocab-a11y" data-hw-record-status role="status"></p></div>' +
      (readonly ? '<div class="hw-recording-legacy" data-hw-legacy hidden><p>此前的单词与例句合录</p>' +
        audioPlayer("legacy", "此前的合录") + '</div>' : "") + '</section>';
  }

  function recognitionGraded(card, recognition) {
    const answers = recognition?.answers || [];
    return answers.length >= 2 || answers.includes(card.meaning.correct);
  }

  function recognitionHTML(card) {
    const options = card.study.meaningOptions.map((meaning, index) =>
      '<button type="button" lang="zh-CN" data-hw-spelling-choice="' + index + '"' +
      (index === card.meaning.correct ? ' id="hw-spelling-meaning"' : '') +
      ' disabled>' + esc(meaning) + '</button>').join("");
    return '<div class="study-card-choices" data-hw-spelling-choices data-listening="pending" ' +
      'role="group" aria-label="选择中文词义">' + options +
      '</div><p class="vocab-a11y" data-hw-recognition-status role="status"></p>';
  }

  function exerciseHTML(stage, card, readonly, showRecognition, focusWord) {
    if (stage.id === "spelling") {
      const meaning = focusWord ? card.study.meaningOptions : card.meaning.options;
      const clue = showRecognition ? recognitionHTML(card) :
        '<p class="hw-spelling-meaning" id="hw-spelling-meaning" lang="zh-CN">' +
        esc(meaning[card.meaning.correct]) + '</p>';
      return '<div class="hw-word-practice" data-hw-word-practice>' + clue +
        '<div data-hw-spelling-stage hidden></div><p class="vocab-a11y" data-hw-verdict role="status"></p>' +
        recordingHTML(card, readonly) + '</div>';
    }
    return '<div class="hw-vocab-layout"><div><p class="hw-vocab-instruction">' + esc(stage.instruction) +
      "</p>" + matchHTML(card) + '</div><figure class="hw-vocab-picture-frame" data-hw-picture-hint aria-hidden="true">' +
      '<img class="hw-vocab-picture" src="' + esc((card.mediaRoot || mediaRoot) + card.picture) +
      '" alt="词汇例句配图" decoding="async"></figure></div>';
  }

  function submittedAnswers(kind, card, record) {
    const answers = record.answers || [];
    if (!answers.length) return "";
    const lines = answers.map((answer, index) => {
      const name = index === 0 ? ["First Response", "首次作答"] : ["Second Response", "二次作答"];
      const verdict = responseCorrect(kind, card, record, index) ? ["Correct", "答对"] : ["Incorrect", "答错"];
      const usedAudioHint = kind === "spelling" && record.spellingAudioHints?.[index];
      const showAudioHint = kind === "spelling" && typeof usedAudioHint === "boolean";
      const audioEn = showAudioHint ? (usedAudioHint ? ", audio hint used" : ", no audio hint") : "";
      const audioZh = showAudioHint ? (usedAudioHint ? "，已听音提示" : "，未听音提示") : "";
      return '<div class="answer-line"><strong>' +
        label(name[0] + " (" + verdict[0] + audioEn + ")", name[1] + "（" + verdict[1] + audioZh + "）") +
        '</strong><p>' + esc(answerText(kind, card, answer, record, index)) + '</p></div>';
    }).join("");
    return '<div class="answer-comparison">' + lines + '</div>';
  }

  function mount(root, { bank, read, save, onFinish, readonly, operations, completed = false, finishLabel = ["Go to Questions", "进入学科题"] }) {
    const find = selector => root.querySelector(selector);
    const navigation = document.createElement("div");
    navigation.className = "practice-vocabulary-actions";
    operations.replaceChildren(navigation);
    const previousButton = button("previous", "Previous", "上一题");
    const nextButton = button("next", "Next", "下一题", "", true);
    const finishButton = button("next", ...finishLabel, "", true);
    const cuePlayer = document.createElement("audio");
    cuePlayer.dataset.hwCue = "";
    cuePlayer.preload = "none";
    cuePlayer.hidden = true;
    let recognitionAudioFinished = false;
    let disposed = false;
    let recording = null;
    let activeAudio = null;
    let recordingError = "";
    let advanceTimer, spellingFeedbackTimer, recordingClock, recordingReview, disposeSpelling, cardView, pairingView;
    const lifetime = new AbortController();
    const { signal } = lifetime;
    let reviewPosition, cardLayout;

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

    function cancelSpellingFeedback() {
      clearTimeout(spellingFeedbackTimer);
      spellingFeedbackTimer = undefined;
    }

    function queueAdvance(delay = advanceDelay) {
      const { saved, step, position, stage, card, record } = current();
      if (readonly || saved.done || recording || !finished(stage.id, card, record)) return;
      cancelAdvance();
      advanceTimer = setTimeout(() => {
        advanceTimer = undefined;
        if (disposed || !root.isConnected || recording) return;
        const now = current();
        if (now.step === step && now.position === position && !now.saved.done &&
            finished(now.stage.id, now.card, now.record)) {
          move(1);
        } else {
          paint();
        }
      }, delay);
    }

    function saveRecord(context, next, outcome) {
      if (!store(context, next)) return false;
      if (typeof outcome === "boolean") {
        stopPlayback();
        cues.feedback(outcome);
      }
      const { stage, card } = context;
      if (stage.id === "cards" && (next.answers?.length || 0) > (context.record.answers?.length || 0)) {
        queueAdvance(next.answers.at(-1) === card.meaning.correct ? wordCardCorrectDelay : wordCardRevealDelay);
      } else if (stage.id === "spelling" && hasSentenceRecording(next)) {
        queueAdvance(0);
      } else if (stage.id === "match" && graded(stage.id, card, next)) {
        queueAdvance();
      }
      paint();
      return true;
    }

    function paintRecognition(card, recognition) {
      const answers = recognition?.answers || [];
      const gradedNow = recognitionGraded(card, recognition);
      const listening = !recognitionAudioFinished || Boolean(activeAudio);
      const choices = find("[data-hw-spelling-choices]");
      choices.dataset.listening = listening ? "pending" : "ready";
      for (const option of choices.querySelectorAll("[data-hw-spelling-choice]")) {
        const index = Number(option.dataset.hwSpellingChoice);
        const wrong = answers.includes(index) && index !== card.meaning.correct;
        const right = gradedNow && index === card.meaning.correct;
        option.disabled = listening || gradedNow || wrong;
        option.dataset.result = wrong ? "wrong" : right ? "correct" : "";
      }
      const status = find("[data-hw-recognition-status]");
      const message = gradedNow ? (answers.includes(card.meaning.correct) ? "答对了。" : "已标出正确词义。")
        : answers.length ? "请再试一次。" : "";
      if (status.textContent !== message) status.textContent = message;
    }

    function chooseSpellingMeaning(index, focusInput) {
      const context = current();
      const { card, record } = context;
      const recognition = record.spellingRecognition;
      const answers = recognition?.answers || [];
      if (readonly || completed || !recognitionAudioFinished || activeAudio ||
          recognitionGraded(card, recognition) || answers.includes(index)) return;
      const next = { ...recognition, answers: [...answers, index] };
      if (!store(context, { ...record, spellingRecognition: next })) return;
      const right = index === card.meaning.correct;
      stopPlayback();
      cues.feedback(right);
      paint();
      if (focusInput && recognitionGraded(card, next)) {
        find("#hw-homework-spelling:not(:disabled)")?.focus({ preventScroll: true });
      }
    }

    function paintSpellingFeedback(card, record, gradedNow) {
      const status = find("[data-hw-verdict]");
      const hasAnswer = Boolean(record.answers?.length);
      let message = "";
      if (hasAnswer && !completed) {
        const right = responseCorrect("spelling", card, record);
        if (right) message = "答对了。";
        else if (!gradedNow) message = "请再试一次。";
        else message = "正确拼写是 " + card.spoken + "。";
      }
      if (status.textContent !== message) status.textContent = message;
    }

    function recordingControl() {
      return find('[data-hw-action="record"]');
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
          const status = find("[data-hw-record-status]");
          status.classList.remove("vocab-a11y");
          status.textContent = recordingError;
        }
      });
    }

    function paintRecording(record) {
      const clip = record.recordings?.example;
      const control = recordingControl();
      const phase = recording?.phase;
      const recordingNow = phase === "recording";
      const saving = phase === "saving" || advanceTimer !== undefined;
      if (control) {
        const icon = recordingNow || saving ? "stop" : "microphone";
        const name = phase === "request" ? "准备录音" : recordingNow ? "结束录音" :
          saving ? "正在保存录音" : clip?.id ? "重新录音" : "开始录音";
        if (control.dataset.icon !== icon) {
          control.dataset.icon = icon;
          control.innerHTML = mediaIcon(icon);
        }
        control.setAttribute("aria-label", name + "，例句");
        control.disabled = !recordingNow && (Boolean(recording) || saving);
        const time = find("[data-hw-record-time]");
        time.hidden = !recordingNow;
        if (recordingNow && recordingClock === undefined) {
          const startedAt = recording.handle.startedAt;
          const tick = () => { time.textContent = recordings.timeText(performance.now() - startedAt); };
          tick();
          recordingClock = setInterval(tick, 200);
        } else if (!recordingNow) {
          clearInterval(recordingClock);
          recordingClock = undefined;
        }
      }
      find('[data-hw-action="play-example"]').disabled = Boolean(recording) || saving;
      if (readonly) {
        paintReplay(find('[data-hw-replay="example"]'), clip);
        const showLegacy = Boolean(record.recording?.id && !clip?.id);
        find("[data-hw-legacy]").hidden = !showLegacy;
        paintReplay(find('[data-hw-replay="legacy"]'), record.recording, showLegacy);
      }
      const status = find("[data-hw-record-status]");
      status.classList.toggle("vocab-a11y", !recordingError);
      const message = recordingError || (recordingNow ? "正在录音。"
        : !recording && hasSentenceRecording(record) ? "例句录音已保存。" : "");
      if (status.textContent !== message) status.textContent = message;
    }

    function paint() {
      const { saved, step, position, stage: { id: kind }, card, record } = current();
      const focusWord = kind === "spelling" && !readonly && !completed && !saved.done;
      navigation.querySelector("[data-hw-action=previous]").disabled = Boolean(recording) || (step === 0 && position === 0);
      const next = navigation.querySelector("[data-hw-action=next]");
      if (next) {
        const cardFinished = finished(kind, card, record);
        const waitingToAdvance = advanceTimer !== undefined;
        const previewingCards = kind === "cards" && window.UnlockPracticeDeveloper?.isActive();
        const autoCards = kind === "cards" && !previewingCards && !readonly && !completed && !saved.done;
        next.hidden = (autoCards || focusWord) && (!cardFinished || waitingToAdvance);
        next.disabled = Boolean(recording) || (!previewingCards && (waitingToAdvance || (!completed && !cardFinished)));
      }
      if (kind === "cards") {
        cardView?.paint();
        return;
      }
      const gradedNow = graded(kind, card, record);
      const answers = record.answers || [];
      if (kind === "match") {
        const wrong = answers.some(index => !correct(kind, card, index));
        find("[data-hw-picture-hint]").setAttribute("aria-hidden", String(!wrong));
      }
      if (kind === "spelling") {
        const choices = find("[data-hw-spelling-choices]");
        const choosingMeaning = Boolean(choices) && !recognitionGraded(card, record.spellingRecognition);
        if (choices) paintRecognition(card, record.spellingRecognition);
        const entry = find("[data-hw-spelling-stage]");
        const entryClosed = gradedNow || completed;
        const showRecording = entryClosed && spellingFeedbackTimer === undefined;
        entry.hidden = choosingMeaning;
        if (!entry.hidden) {
          const locked = entryClosed || readonly;
          const input = entry.querySelector("input");
          const result = entryClosed && answers.length
            ? (responseCorrect("spelling", card, record) ? "correct" : "wrong") : "";
          if (input && locked && result === "correct") {
            input.disabled = true;
          } else if (!input || input.disabled !== locked) {
            mountSpelling(card, record, locked, focusWord && result === "wrong");
          }
          entry.dataset.result = result;
        }
        paintSpellingFeedback(card, record, gradedNow);
        const play = find('[data-hw-action="play-word"]');
        const audioMode = choosingMeaning ? "word" : entryClosed ? "replay" : "hint";
        if (play.dataset.audioMode !== audioMode) {
          const name = audioMode === "word" ? "播放单词" : audioMode === "replay" ? "回听标准读音" : "听音提示";
          play.setAttribute("aria-label", name);
          play.dataset.audioMode = audioMode;
        }
        play.disabled = Boolean(recording) || (focusWord && entryClosed);
        find("[data-hw-recording]").hidden = !showRecording;
        if (showRecording) paintRecording(record);
        return;
      }
      for (const option of root.querySelectorAll("[data-hw-option]")) {
        const index = Number(option.dataset.hwOption);
        const wrong = answers.includes(index) && index !== card[kind].correct;
        const right = gradedNow && index === card[kind].correct;
        option.disabled = readonly || gradedNow || wrong;
        option.dataset.result = wrong ? "wrong" : right ? "correct" : "";
        const sentence = option.querySelector(".hw-example-sentence");
        if (right && !option.dataset.filled) {
          sentence.innerHTML = filledMatch(card);
          option.dataset.filled = "true";
        }
        option.querySelector(".hw-example-mark").textContent = right ? "正确答案" : "";
        const accessibleSentence = right ? sentence.textContent : card.study.matchZh[index].replaceAll("______", "（空格）");
        const verdict = wrong ? "，答错" : right ? "，正确答案" : "";
        option.setAttribute("aria-label", accessibleSentence + verdict);
      }
    }

    function stopPlayback(keepReplay) {
      cues.stopFeedback();
      for (const replay of root.querySelectorAll("[data-hw-replay]")) {
        if (replay !== keepReplay && !replay.paused) replay.pause();
      }
      if (!activeAudio) return;
      const { player, control } = activeAudio;
      activeAudio = null;
      player.onended = null;
      player.onerror = null;
      player.onplaying = null;
      player.pause();
      control.setAttribute("aria-pressed", "false");
    }

    function playCue(control) {
      if (recording) return;
      stopPlayback();
      cancelAdvance();
      const { card, record } = current();
      const attempt = record.answers?.length || 0;
      const example = control.dataset.hwAction === "play-example";
      const choosingMeaning = !example && Boolean(find("[data-hw-spelling-choices]")) &&
        !recognitionGraded(card, record.spellingRecognition);
      const isHint = !example && !choosingMeaning && !readonly && !completed && !graded("spelling", card, record);
      const player = cuePlayer;
      const request = { player, control };
      const status = find("[data-hw-audio-status]");
      activeAudio = request;
      status.textContent = "";
      status.classList.add("vocab-a11y");
      control.removeAttribute("data-play-needed");
      control.setAttribute("aria-pressed", "true");
      player.src = (card.mediaRoot || mediaRoot) + (example ? card.exampleAudio : card.wordAudio);
      const finishedPlayback = () => {
        if (disposed || activeAudio !== request) return;
        stopPlayback();
        queueAdvance();
        paint();
      };
      const failed = error => {
        if (disposed || activeAudio !== request) return;
        finishedPlayback();
        const needsTap = choosingMeaning && error?.name === "NotAllowedError";
        control.toggleAttribute("data-play-needed", needsTap);
        status.classList.toggle("vocab-a11y", needsTap);
        status.textContent = needsTap ? "点播放单词，听完再选择。" : "音频暂时无法播放，请重试。";
      };
      player.onended = () => {
        if (choosingMeaning && activeAudio === request && player.ended) recognitionAudioFinished = true;
        finishedPlayback();
      };
      if (isHint) {
        player.onplaying = () => {
          if (activeAudio !== request) return;
          const context = current();
          const saved = context.record;
          if (context.card.id !== card.id || context.stage.id !== "spelling" ||
              (saved.answers?.length || 0) !== attempt || saved.spellingAudioHints?.[attempt] === true) return;
          const hints = (saved.answers || []).map((_, index) => saved.spellingAudioHints?.[index] ?? null);
          if (!store(context, { ...saved, spellingAudioHints: [...hints, true] })) finishedPlayback();
        };
      }
      player.onerror = failed;
      if (choosingMeaning) paintRecognition(card, record.spellingRecognition);
      player.play().catch(failed);
    }

    function mountSpelling(card, record, done = readonly, revealAnswer = false) {
      disposeSpelling?.();
      const entry = find("[data-hw-spelling-stage]");
      disposeSpelling = spelling.mount(entry, {
        card, formId: "hw-spelling", inputId: "hw-homework-spelling",
        value: revealAnswer ? card.spoken : done ? record.answers?.at(-1) || "" : record.draft || "", done,
        hintUntil: record.answers?.length === 1 ? record.hintUntil : 0,
        saveDraft: value => {
          const context = current();
          return store(context, { ...context.record, draft: value });
        },
        submit: submitSpelling
      });
      entry.querySelector("input").setAttribute("aria-describedby", "hw-spelling-meaning");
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
        spellingAudioHints: [...answers.map((_, index) => record.spellingAudioHints?.[index] ?? null),
          record.spellingAudioHints?.[answers.length] === true],
        draft: "", hintUntil: retry ? spelling.hintDeadline() : 0
      };
      if (!retry) {
        spellingFeedbackTimer = setTimeout(() => {
          spellingFeedbackTimer = undefined;
          paint();
        }, outcome ? wordCardCorrectDelay : wordCardRevealDelay);
      }
      if (!saveRecord(context, next, outcome)) {
        cancelSpellingFeedback();
        return;
      }
      if (retry) {
        mountSpelling(card, next);
        find("#hw-homework-spelling")?.focus({ preventScroll: true });
      }
    }

    function renderPairing(saved, stage) {
      const locked = readonly || completed || saved.done;
      const summary = label("Matched " + wordMatch.count(bank.cards, saved.pairing) + " / " + bank.cards.length,
        "已配对 " + wordMatch.count(bank.cards, saved.pairing) + " / " + bank.cards.length);
      root.innerHTML = '<div class="hw-vocab-scroll" tabindex="0" role="region" aria-label="词汇学练内容">' +
        '<header class="hw-vocab-heading"><h2 tabindex="-1" data-hw-heading>' + label(stage.en, stage.zh) + '</h2></header>' +
        (locked ? '<p>' + summary + '</p>'
          : '<div class="word-match-stage"><p class="word-match-directions">' + esc(wordMatch.directions) +
            '</p><div data-hw-pairing></div></div>') + '</div>';
      navigation.innerHTML = previousButton + (locked ? finishButton : "");
      if (locked) return;
      pairingView = wordMatch.mount(find("[data-hw-pairing]"), {
        cards: bank.cards, media: card => (card.mediaRoot || mediaRoot) + card.wordAudio, initial: saved.pairing,
        save: pairing => save({ ...read(), pairing }),
        onFinish: () => move(1)
      });
    }

    function render(focusHeading = false) {
      cancelSpellingFeedback();
      recognitionAudioFinished = false;
      const { saved, step, position, stage, card, record } = current();
      pairingView?.dispose();
      pairingView = undefined;
      const last = position === bank.cards.length - 1;
      const finalStep = step === stages.length - 1;
      const counter = (position + 1) + " / " + bank.cards.length;
      const isSpelling = stage.id === "spelling";
      const focusWord = isSpelling && !readonly && !completed && !saved.done;
      const showRecognition = isSpelling && (recognitionGraded(card, record.spellingRecognition) ||
        (!readonly && !completed && !record.answers?.length));
      const choosingMeaning = showRecognition && !recognitionGraded(card, record.spellingRecognition);
      const heading = isSpelling ? ["Word Practice", "单词练习"] : [stage.en, stage.zh];
      disposeSpelling?.();
      disposeSpelling = undefined;
      cardView?.dispose();
      cardView = undefined;
      root.dataset.hwStep = stage.id;
      if (stage.id === wordMatch.title.id) {
        renderPairing(saved, stage);
        if (focusHeading) find("[data-hw-heading]").focus({ preventScroll: true });
        return;
      }
      root.innerHTML = '<div class="hw-vocab-scroll" tabindex="0" role="region" aria-label="词汇学练内容">' +
        '<header class="hw-vocab-heading' + (focusWord ? ' hw-word-heading' : '') +
        '"><div><h2 tabindex="-1" data-hw-heading>' +
        (stage.id === "cards" ? label(stage.en + " " + counter, stage.zh + " " + counter) : label(...heading)) +
        '</h2></div>' + (isSpelling ? '<div class="hw-spelling-audio" data-hw-spelling-audio>' +
          mediaButton("play-word", "speaker", "播放单词", 'aria-pressed="false"') + "</div>" : "") +
        (stage.id === "cards" || isSpelling ? "" :
          '<p class="hw-vocab-counter" aria-label="本环节词汇进度">' + counter + "</p>") + "</header>" +
        (stage.id === "cards" ? '<div data-hw-study-card></div>' : exerciseHTML(stage, card, readonly, showRecognition, focusWord)) +
        (completed && stage.id !== "cards" ? submittedAnswers(stage.id, card, record) : "") +
        '<p class="hw-vocab-audio-status' + (isSpelling ? " vocab-a11y" : "") +
        '" data-hw-audio-status role="status"></p></div>';
      find(".hw-vocab-scroll").append(cuePlayer);
      navigation.innerHTML = previousButton + (last && finalStep ? finishButton : nextButton);
      recordingError = "";
      if (stage.id === "cards") {
        const next = bank.cards[position + 1];
        const nextRoot = next?.mediaRoot || mediaRoot;
        const nextAudio = next ? [nextRoot + next.wordAudio, nextRoot + next.exampleAudio] : [];
        cardLayout ??= studyCards.layoutFor?.(bank.cards);
        cardView = studyCards.mount(find("[data-hw-study-card]"), {
          card, nextAudio, readonly, layout: cardLayout, media: file => (card.mediaRoot || mediaRoot) + file,
          read: () => current().record,
          save: next => saveRecord(current(), next)
        });
      }
      paint();
      if (choosingMeaning) playCue(find('[data-hw-action="play-word"]'));
      if (focusHeading) {
        (find("#hw-homework-spelling:not(:disabled)") || find("[data-hw-heading]")).focus({ preventScroll: true });
      }
    }

    function move(direction) {
      const context = current();
      const { saved } = context;
      let { position, step } = context;
      if (context.stage.id === wordMatch.title.id) {
        if (direction > 0 && !completed && !saved.done && wordMatch.count(bank.cards, saved.pairing) !== bank.cards.length) return;
        step += direction;
        position = direction < 0 ? bank.cards.length - 1 : 0;
      } else {
        position += direction;
        if (position < 0) {
          step -= 1;
          position = bank.cards.length - 1;
        } else if (position === bank.cards.length) {
          step += 1;
          position = 0;
        }
      }
      // Older submitted work has no matching round to review.
      if (direction > 0 && (completed || saved.done) && step === stages.length - 1 && !saved.pairing) step += 1;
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
      else paint();
    }

    function choose(index) {
      const context = current();
      const { card, stage: { id: kind }, record } = context;
      if (readonly || kind !== "match" || graded(kind, card, record)) return;
      const answers = record.answers || [];
      if (answers.includes(index)) return;
      saveRecord(context, { ...record, answers: [...answers, index], localizedFrom: record.localizedFrom ?? answers.length },
        correct(kind, card, index));
    }

    function preventLeaving(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    async function recordSentence() {
      if (readonly) return;
      if (recording) {
        if (recording.phase === "recording") {
          recording.phase = "saving";
          recording.handle.stop();
          paint();
        }
        return;
      }
      const { card, stage, record } = current();
      if (stage.id !== "spelling" || !graded(stage.id, card, record) || spellingFeedbackTimer !== undefined) return;
      cancelAdvance();
      recordingReview = undefined;
      stopPlayback();
      recordingError = "";
      const job = { phase: "request", handle: null };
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
          recordingControl()?.focus({ preventScroll: true });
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
        const next = { ...context.record, recordings: { ...context.record.recordings, example: clip } };
        if (!saveRecord(context, next)) {
          recordingError = "录音未保存，请重录。";
          paint();
        }
      } else paint();
      recordingControl()?.focus({ preventScroll: true });
    }

    function handleClick(event) {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      if ("hwSpellingChoice" in control.dataset) {
        const focusInput = event.detail === 0 || event.pointerType === "mouse";
        chooseSpellingMeaning(Number(control.dataset.hwSpellingChoice), focusInput);
      }
      if ("hwOption" in control.dataset) choose(Number(control.dataset.hwOption));
      const action = control.dataset.hwAction;
      if (action === "play-word" || action === "play-example") playCue(control);
      if (action === "previous") move(-1);
      if (action === "next") move(1);
      if (action === "record") void recordSentence();
    }

    root.addEventListener("click", handleClick, { signal });
    navigation.addEventListener("click", handleClick, { signal });

    root.addEventListener("play", event => {
      if (!event.target.matches?.("[data-hw-replay]")) return;
      if (advanceTimer !== undefined || recordingReview) {
        cancelAdvance();
        recordingReview = event.target;
        paint();
      }
      stopPlayback(event.target);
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
      focusRecording() { recordingControl()?.focus({ preventScroll: true }); },
      dispose() {
        disposed = true;
        lifetime.abort();
        navigation.remove();
        cancelAdvance();
        cancelSpellingFeedback();
        clearInterval(recordingClock);
        disposeSpelling?.();
        cardView?.dispose();
        pairingView?.dispose();
        stopPlayback();
        recording?.handle?.cancel();
        recording = null;
        window.removeEventListener("beforeunload", preventLeaving);
      }
    };
  }

  window.UnlockHomeworkVocabulary = { versionFor, load, progress, meter, results, mount };
})();
