"use strict";

(function () {
  const library = window.UnlockVocabularyBank;
  const { escapeHTML: esc } = window.UnlockRules;
  const { label, setLabel } = window.UnlockStudentUI;
  const studyCards = window.UnlockStudyWordCard;
  const wordMatch = window.UnlockVocabularyWordMatch;
  const spelling = window.UnlockVocabularySpelling;
  const rounds = [
    studyCards.title,
    wordMatch.title,
    { id: "spelling", en: "Listen and Spell", zh: "听音完整拼写", directions: spelling.directions }
  ];
  const combinedRound = { id: "cards", en: "Word Cards and Spelling", zh: "词卡学习与听写" };
  const twoRounds = [combinedRound, wordMatch.title];
  const earlierRounds = [
    { id: "meaning", zh: "听音选义" },
    { id: "syllables", zh: "听音拼音节" },
    rounds[2]
  ];
  const priorStudyRounds = [rounds[0], rounds[2]];
  const keyPrefix = "unlock.classroom.preclass-vocabulary.v2:";
  const legacyPrefix = "unlock.classroom.preclass-vocabulary.v1:";
  const runPrefix = "unlock.classroom.preclass-vocabulary-run.v1:";
  const runMarker = key => runPrefix + key.slice(keyPrefix.length);

  function recordKey(key) {
    try {
      const run = localStorage.getItem(runMarker(key));
      if (/^[a-f0-9-]{36}$/.test(run ?? "")) return key + ":run:" + run;
    } catch {}
    return key;
  }

  function isProgressKey(key) {
    return key === null || [keyPrefix, legacyPrefix, runPrefix].some(prefix => key.startsWith(prefix));
  }

  function reset(key) {
    if (!key.startsWith(keyPrefix) || !read(key)) return false;
    try {
      // The new run has its own storage key. A stale tab can only write its older run.
      localStorage.setItem(runMarker(key), crypto.randomUUID());
      return true;
    } catch {
      return false;
    }
  }

  const lessonSkills = {
    LS: [["Listening", "听力"], ["Speaking", "口语"]],
    RW: [["Reading", "阅读"], ["Writing", "写作"]],
  };

  function lessonLabel(track, week, lesson) {
    const [english, chinese] = lessonSkills[track][lesson - 1];
    return {
      option: english + " " + week + " " + chinese + " " + week,
      english: "Week " + week + ", " + english + " " + week,
      chinese: "第 " + week + " 周，" + chinese + " " + week,
    };
  }

  function bankID(unit) {
    return "B" + String(unit.book).padStart(2, "0") + "-" + unit.track +
      "-U" + String(unit.number).padStart(2, "0");
  }

  function assignment(student, unit, week) {
    const id = bankID(unit);
    const entry = library.entry(id);
    if (!entry || ![1, 2].includes(week)) return null;
    const legacyScope = [student.storageName ?? student.name, student.level, student.adminClass,
      id, "W" + week, "L" + unit.lesson].map(encodeURIComponent).join(":");
    const scope = [student.studentId ?? student.storageName ?? student.name,
      id, "W" + week, "L" + unit.lesson].map(encodeURIComponent).join(":");
    return { id, week, count: entry.count, revision: entry.revision,
      key: keyPrefix + scope, legacyKey: student.studentId ? keyPrefix + legacyScope : null };
  }

  function roundsFor(saved) {
    if (saved?.flow === 4) return twoRounds;
    if (saved?.flow === 3) return rounds;
    return saved?.flow === 2 ? priorStudyRounds : earlierRounds;
  }

  function read(key, activeKey = recordKey(key), legacyKey) {
    try {
      const existing = localStorage.getItem(activeKey);
      const prior = !existing && activeKey === key ? localStorage.getItem(legacyKey ||
        (key.startsWith(keyPrefix) ? legacyPrefix + key.slice(keyPrefix.length) : "")) : null;
      const saved = JSON.parse(existing || prior || "null");
      const savedRounds = roundsFor(saved);
      if (!saved || !/^[a-f0-9]{16}$/.test(saved.revision) || !Number.isSafeInteger(saved.sequence) ||
          saved.sequence <= 0 || !Number.isInteger(saved.round) || !savedRounds[saved.round] ||
          !Number.isInteger(saved.index) || saved.index < 0 || !saved.answers ||
          !["question", "review", "complete"].includes(saved.view)) return null;
      if ([3, 4].includes(saved.flow) || saved.view === "complete" ||
          (saved.view === "review" && saved.round === savedRounds.length - 1)) return saved;
      if (saved.flow === 2) return { ...saved, flow: 3, round: saved.round === 1 ? 2 : 0 };
      if (saved.round === 2) return { ...saved, flow: 3, round: 2, resumedSpelling: true };
      return { ...saved, flow: 3, round: 0, index: 0, view: "question", draft: "", spellingHint: null };
    } catch {}
    return null;
  }

  function button(id, en, zh, primary = false) {
    return '<button type="button" id="' + id + '" class="ui-action' +
      (primary ? " ui-primary" : "") + '">' + label(en, zh) + "</button>";
  }

  function attemptsFor(saved, stage, card) {
    if (stage === "cards") return (saved.cards?.[card.id]?.answers || []).map(value =>
      ({ value, correct: value === card.meaning.correct }));
    return saved.answers[stage]?.[card.id] || [];
  }

  function reviewCards(cards, saved) {
    if (saved.flow !== 4) return cards;
    return cards.filter(card => ["cards", "spelling"].some(stage => attemptsFor(saved, stage, card)[0]?.correct === false));
  }

  function resultRounds(saved) {
    if (saved.flow === 4) return [rounds[0], rounds[2], wordMatch.title];
    return saved.resumedSpelling ? [rounds[2]] : roundsFor(saved);
  }

  function finalAnswer(history) {
    return history.length === 2 || history[0]?.correct === true;
  }

  function statistics(saved, stage, cards) {
    const history = cards.map(card => attemptsFor(saved, stage, card));
    return {
      first: history.filter(row => row[0]?.correct).length,
      retry: history.filter(row => row[1]?.correct).length,
      unresolved: history.filter(row => row[1] && !row[1].correct).length,
      completed: history.filter(finalAnswer).length
    };
  }

  function answerRecords(bank, saved, mediaRoot = null) {
    const first = { time: saved.startedAt, answers: {}, results: {} };
    const second = { time: saved.completedAt, answers: {}, results: {} };
    const tracks = {};
    const sections = resultRounds(saved).filter(stage => stage.id !== wordMatch.title.id).map(({ id, zh }) => ({
      name: zh,
      questions: bank.cards.map((card, index) => {
        const key = id + ":" + card.id;
        const attempts = attemptsFor(saved, id, card);
        const item = { id: key, number: index + 1, kind: zh, prompt: card.spoken };
        if (id === "cards" || id === "meaning") {
          item.type = "choice";
          const options = id === "cards" ? card.study.meaningOptions : card.meaning.options;
          item.options = options.map((option, n) => [String.fromCharCode(65 + n), option]);
          item.keys = [item.options[card.meaning.correct][0]];
        } else if (id === "syllables") {
          item.type = "order";
          item.options = card.syllables.options.map((option, n) => [String(n + 1), option]);
          const available = new Set(item.options.map((_, n) => n));
          item.keys = [card.syllables.parts.map(part => {
            const n = [...available].find(candidate => card.syllables.options[candidate] === part);
            available.delete(n);
            return item.options[n][0];
          })];
          item.canonical = card.syllables.parts.join(" / ");
        } else {
          Object.assign(item, spelling.question(card));
        }
        if (mediaRoot !== null) {
          item.audio = [card.id];
          if (id !== "spelling") item.picture = mediaRoot + card.picture;
          tracks[card.id] = { file: mediaRoot + card.wordAudio, label: card.spoken + " 单词音频" };
        }
        if (id === "cards") item.notes = [card.study.definitionEn, card.example].filter(Boolean);
        const format = value => id === "meaning" || id === "cards" ? item.options[value][0]
          : id === "syllables" ? value.map(n => item.options[n][0]) : value;
        const record = (capture, answer) => {
          capture.answers[key] = format(answer.value);
          capture.results[key] = answer.correct ? "correct" : "incorrect";
        };
        if (attempts.length) {
          record(first, attempts[0]);
          record(second, attempts.at(-1));
        }
        return item;
      })
    }));
    return { sections, tracks, first, second };
  }

  async function completedAnswers(selection, signal) {
    const saved = read(selection.key, recordKey(selection.key), selection.legacyKey);
    if (saved?.view !== "complete" || !library.entry(selection.id, saved.revision)) return null;
    const bank = await library.load(selection.id, signal, saved.revision);
    const answers = answerRecords(bank, saved);
    const review = reviewCards(bank.cards, saved);
    if (review.length && resultRounds(saved).some(stage => stage.id === wordMatch.title.id)) {
      answers.sections.splice(saved.flow === 4 ? 2 : 1, 0, { name: wordMatch.title.zh, questions: [],
        note: "已配对 " + wordMatch.count(review, saved.pairing) + " / " + review.length + " 个单词。" });
    }
    return answers;
  }

  function report(student, unit, selection, bank, saved, mediaRoot) {
    const { sections, tracks, first, second } = answerRecords(bank, saved, mediaRoot);
    const course = lessonLabel(unit.track, selection.week, unit.lesson);
    const title = "Book " + unit.book + " Unit " + String(unit.number).padStart(2, "0") +
      " " + unit.track + " " + course.english + " 课前词汇学练";
    return window.UnlockReport.prepare({
      student, title, sections, tracks,
      worksheet: { id: selection.id + "-W" + selection.week + "-L" + unit.lesson,
        revision: saved.revision, book: unit.book, unit: unit.number, week: selection.week,
        track: unit.track, lesson: unit.lesson, code: "CLASSROOM_PRECLASS_VOCABULARY" },
      attempt: { first, second, completedAt: saved.completedAt }
    });
  }

  function mount({ root, student, unit, selection, position, saveStatus, download, autoPlay = false, preview, combined = false }) {
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const audio = new Audio();
    audio.preload = "none";
    const retryPlayer = spelling.createRetryPlayer();
    let startedPlay = 0;
    let playbackControl;
    let bank, saved, currentQuestion, disposeSpelling, cardView, pairingView;
    const find = query => root.querySelector(query);
    const status = (en, zh) => setLabel(saveStatus, en, zh);
    const bookOne = selection.id.startsWith("B01-");
    const oldMedia = bookOne ? "assets/preclass-vocabulary/" : "assets/homework-vocabulary/";
    const oldData = bookOne ? "data/preclass-vocabulary/" : "../practice/data/homework-vocabulary/";
    let packageMediaRoot, mediaRoot, activeKey;
    let loadVersion = 0;

    function restore() {
      const initial = { flow: combined ? 4 : 3, sequence: 0, revision: selection.revision, round: preview?.round ?? 0,
        index: preview && preview.round !== 1 ? preview.index : 0, view: "question", answers: {}, draft: "" };
      if (preview) return initial;
      activeKey = recordKey(selection.key);
      return read(selection.key, activeKey, selection.legacyKey) || initial;
    }

    function refreshAfterReset() {
      stopSound();
      void load();
      status("Vocabulary practice reset.", "这份词汇学练已重置，从第一题开始。");
    }

    function save(updates) {
      if (preview) {
        saved = { ...saved, ...updates, sequence: saved.sequence + 1 };
        return true;
      }
      if (recordKey(selection.key) !== activeKey) {
        refreshAfterReset();
        return false;
      }
      const latest = read(selection.key, activeKey, selection.legacyKey);
      if (latest && latest.sequence > saved.sequence) {
        if (latest.revision !== saved.revision) {
          load();
          return false;
        }
        saved = latest;
        render();
        status("Progress updated in another window.", "这份学练已在另一个窗口更新。");
        return false;
      }
      saved = { ...saved, startedAt: saved.startedAt || new Date().toISOString(), ...updates,
        sequence: saved.sequence + 1 };
      try {
        localStorage.setItem(activeKey, JSON.stringify(saved));
        saveStatus.textContent = "";
      } catch {
        status("Progress could not be saved. Keep this page open.", "当前浏览器无法保存进度，请留在此页完成。");
      }
      return true;
    }

    function wordPlayButton(id, role = "", attributes = "") {
      const [en, zh] = library.playLabel(role);
      return '<button type="button"' + (id ? ' id="' + id + '"' : "") +
        ' class="ui-action pcv-word-control" aria-pressed="false" data-pcv-play-role="' + esc(role) + '"' +
        attributes + '><span class="pcv-play-label">' + label(en, zh) + '</span>' +
        '<span class="pcv-bars" aria-hidden="true"><i></i><i></i><i></i></span></button>';
    }

    function setPlaybackLabel(control, playing) {
      const [en, zh] = library.playLabel(control.dataset.pcvPlayRole);
      control.setAttribute("aria-pressed", String(playing));
      setLabel(control.querySelector(".pcv-play-label"), playing ? "Playing" : en, playing ? "正在播放" : zh);
    }

    function playbackState(playing) {
      if (playbackControl) setPlaybackLabel(playbackControl, playing);
      if (!playing) playbackControl = undefined;
    }

    function revealPronunciations(card, done) {
      if (!card.pronunciations || card.pronunciations.length < 2) return;
      const group = find(".pcv-word-audio");
      const main = find("#pcv-play");
      group.classList.toggle("is-paired", done);
      main.dataset.pcvPlayRole = done ? card.pos : "";
      setPlaybackLabel(main, playbackControl === main);
      for (const control of group.querySelectorAll("[data-pcv-variant]")) control.hidden = !done;
    }

    function stopSound() {
      startedPlay++;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      playbackState(false);
    }

    function play(automatic = false, variant, control = find("#pcv-play")) {
      if (control.disabled) return;
      window.UnlockVocabularyPatch.stopFeedback();
      const token = ++startedPlay;
      audio.pause();
      playbackState(false);
      playbackControl = control;
      const address = new URL(mediaRoot + (variant?.audio ?? currentQuestion.card.wordAudio), location.href).href;
      const source = saved.flow === 4 ? window.UnlockVocabularyPatch.audioSource?.(address) ?? address : address;
      if (audio.src !== source) audio.src = source;
      audio.currentTime = 0;
      playbackState(true);
      find(".pcv-audio-status").textContent = "";
      audio.play().catch(error => {
        if (token !== startedPlay || signal.aborted) return;
        playbackState(false);
        find(".pcv-audio-status").textContent = automatic === true && error.name === "NotAllowedError"
          ? "点按播放单词以开启音频。" : "音频未能播放，请再试一次。";
      });
    }

    function wordsToMatch() {
      return saved.flow === 4 && preview?.reviewSize
        ? bank.cards.slice(0, preview.reviewSize)
        : reviewCards(bank.cards, saved);
    }

    function updatePosition() {
      const { round, index, view } = saved;
      const numbers = bank.cards.length;
      const activeRounds = roundsFor(saved);
      const total = activeRounds.length;
      const section = (round + 1) + " / " + total;
      position.hidden = false;
      if (view === "question" && activeRounds[round].id === wordMatch.title.id) {
        const review = wordsToMatch();
        const matched = wordMatch.count(review, saved.pairing) + " / " + review.length;
        setLabel(position, "Matched " + matched, "已配对 " + matched);
      } else if (view === "question") {
        setLabel(position, "Round " + section + ", Word " + (index + 1) + " / " + numbers,
          "第 " + section + " 轮，第 " + (index + 1) + " / " + numbers + " 词");
      } else if (view === "review") {
        setLabel(position, "Round " + section, "第 " + section + " 轮");
      } else {
        if (saved.flow === 4) setLabel(position, "Vocabulary Complete", "词汇学练已完成");
        else setLabel(position, total + " / " + total + " Rounds Completed", "已完成 " + total + " 轮");
      }
    }

    function wire(id, type, handler) {
      find("#" + id).addEventListener(type, handler);
    }

    function focus(query) {
      find(query)?.focus({ preventScroll: true });
    }

    function footerHTML() {
      const last = saved.index + 1 === bank.cards.length;
      return '<footer class="pcv-footer">' + button("pcv-next", last ? "Review Round" : "Next Word",
        last ? "查看本轮结果" : "下一个词", true) + "</footer>";
    }

    function cardsRecord(card) {
      return saved.cards?.[card.id] || {};
    }

    function paintCards(card) {
      cardView?.paint();
      find("#pcv-next").disabled = saved.flow === 4 || !studyCards.finished(card, cardsRecord(card));
    }

    function showPairing(stage) {
      stopSound();
      disposeSpelling?.();
      disposeSpelling = undefined;
      cardView?.dispose();
      cardView = undefined;
      currentQuestion = null;
      root.innerHTML = '<div class="word-match-stage pcv-word-match-mode">' +
        '<h3 id="pcv-heading" tabindex="-1">' + label(stage.en, stage.zh) + '</h3>' +
        '<p class="word-match-directions">' + esc(wordMatch.directions) + '</p><div data-pcv-pairing></div></div>';
      const review = wordsToMatch();
      const pairing = preview
        ? wordMatch.progress(review, { boards: preview.matching.boards, matched: saved.pairing?.matched })
        : saved.pairing;
      if (preview) {
        preview.matching.boards = pairing.boards;
        preview.onBoards(pairing.boards.length);
      }
      pairingView = wordMatch.mount(find("[data-pcv-pairing]"), {
        cards: review, media: card => mediaRoot + card.wordAudio, initial: pairing,
        previewBoard: preview?.index,
        save: pairing => {
          if (!save({ pairing })) return false;
          updatePosition();
          return true;
        },
        onFinish: () => { if (save({ view: "review" })) render(); }
      });
      focus("#pcv-heading");
    }

    function showQuestion() {
      const round = roundsFor(saved)[saved.round];
      if (round.id === wordMatch.title.id) {
        showPairing(round);
        return;
      }
      const card = bank.cards[saved.index];
      const combinedCard = saved.flow === 4;
      const record = cardsRecord(card);
      const spellingStep = combinedCard && (preview?.step === "spelling" ||
        (studyCards.finished(card, record) && !studyCards.revealTimeRemaining?.(record)));
      const stage = spellingStep ? rounds[2] : round;
      const same = currentQuestion?.stage === stage.id && currentQuestion?.card.id === card.id;
      currentQuestion = { stage: stage.id, card };
      if (!same) {
        disposeSpelling?.();
        disposeSpelling = undefined;
        stopSound();
        cardView?.dispose();
        cardView = undefined;
        const heading = '<h3 id="pcv-heading" tabindex="-1">' + label(stage.en, stage.zh) + '</h3>';
        if (stage.id === "cards") {
          root.innerHTML = '<div class="pcv-body pcv-cards-mode">' + heading +
            '<div data-pcv-study-card></div></div>' + footerHTML();
          const next = bank.cards[saved.index + 1];
          const nextAudio = next ? [mediaRoot + next.wordAudio, mediaRoot + next.exampleAudio] : [];
          cardView = studyCards.mount(find("[data-pcv-study-card]"), {
            card, nextAudio, autoPlay, preview: Boolean(preview) && !combinedCard, media: file => mediaRoot + file,
            onMeaningComplete: combinedCard ? () => {
              if (signal.aborted || saved.view !== "question" || currentQuestion?.card.id !== card.id ||
                  currentQuestion.stage !== "cards") return;
              showQuestion();
            } : undefined,
            read: () => cardsRecord(card),
            save: next => {
              if (!save({ cards: { ...saved.cards, [card.id]: next } })) return false;
              paintCards(card);
              return true;
            }
          });
        } else {
          root.innerHTML = '<div class="pcv-body pcv-spelling-mode"><div class="pcv-prompt">' + heading +
            '<p class="pcv-directions">' + esc(stage.directions) + '</p></div>' +
            '<div class="pcv-audio"><div class="pcv-word-audio">' + wordPlayButton("pcv-play") +
            (card.pronunciations?.slice(1).map((variant, index) =>
              wordPlayButton("", variant.pos, ' data-pcv-variant="' + (index + 1) + '" hidden')).join("") || "") +
            '</div><span class="pcv-audio-status" role="status"></span></div><div class="pcv-work"><div id="pcv-answer"></div>' +
            '<div id="pcv-feedback" class="pcv-feedback" aria-live="polite" aria-atomic="true"></div></div></div>' + footerHTML();
          wire("pcv-play", "click", () => play());
          for (const control of root.querySelectorAll("[data-pcv-variant]")) {
            control.addEventListener("click", () => play(false, card.pronunciations[Number(control.dataset.pcvVariant)], control));
          }
        }
        wire("pcv-next", "click", advance);
      }
      if (stage.id === "cards") {
        paintCards(card);
        if (!same) focus("#pcv-heading");
      } else {
        updateSpelling();
        if (!same) {
          focus(find("#pcv-word:not(:disabled)") ? "#pcv-word" : "#pcv-play");
          if (autoPlay) play(true);
        }
      }
    }

    function updateSpelling(focusAfter) {
      disposeSpelling?.();
      const { card } = currentQuestion;
      const history = attemptsFor(saved, "spelling", card);
      const done = finalAnswer(history);
      const response = history.at(-1);
      const cue = saved.spellingHint;
      disposeSpelling = spelling.mount(find("#pcv-answer"), {
        card, done, formId: "pcv-spelling", inputId: "pcv-word",
        value: done ? response.value : typeof saved.draft === "string" ? saved.draft : "",
        hintUntil: history.length === 1 && cue?.id === card.id ? cue.until : 0,
        retry: {
          player: retryPlayer, wordAudio: mediaRoot + card.wordAudio, control: find("#pcv-play"),
          onHint: until => save({ spellingHint: { id: card.id, until } })
        },
        saveDraft: value => save({ draft: value }),
        submit
      });
      let hint = "";
      if (done && !response.correct) {
        hint = '<div class="pcv-attempt"><span>正确拼写</span><b class="pcv-chip is-correct" lang="en">' +
          esc(card.spoken) + "</b></div>";
      }
      revealPronunciations(card, done);
      const result = response ? response.correct ? "答对了。" : "答错了。" : "";
      const retry = response && !done ? "再试一次。" : "";
      find("#pcv-feedback").innerHTML = '<p class="vocab-a11y">' + esc([result, retry].filter(Boolean).join(" ")) +
        "</p>" + hint;
      find("#pcv-next").disabled = !done;
      if (focusAfter) focus(focusAfter);
    }

    function submit(value) {
      const { card } = currentQuestion;
      const answers = saved.answers.spelling || {};
      const history = answers[card.id] || [];
      if (finalAnswer(history)) return;
      const correct = spelling.correct(card, value);
      const next = [...history, { value, correct }];
      const spellingHint = !history.length && !correct ? { id: card.id, until: spelling.pendingHint } : null;
      if (!save({ draft: "", spellingHint, answers: { ...saved.answers, spelling: { ...answers, [card.id]: next } } })) return;
      stopSound();
      if (spellingHint) window.UnlockVocabularyPatch.stopFeedback();
      else window.UnlockVocabularyPatch.feedback(correct);
      updateSpelling(finalAnswer(next) ? "#pcv-next" : "#pcv-word");
    }

    function advance() {
      const { stage, card } = currentQuestion;
      const done = stage === "cards" ? studyCards.finished(card, cardsRecord(card))
        : finalAnswer(attemptsFor(saved, stage, card));
      if (!done) return;
      if (saved.index + 1 < bank.cards.length) {
        if (save({ index: saved.index + 1, draft: "" })) render();
      } else if (save({ view: "review", draft: "" })) render();
    }

    function resultCard(stage) {
      if (stage.id === wordMatch.title.id) {
        const review = wordsToMatch();
        return '<section class="pcv-score"><h4>' + esc(stage.zh) + '</h4><dl><div><dt>已配对</dt><dd>' +
          wordMatch.count(review, saved.pairing) + ' / ' + review.length + '</dd></div></dl></section>';
      }
      const stats = statistics(saved, stage.id, bank.cards);
      const name = saved.flow === 4 && stage.id === "cards" ? "选择词义" : stage.zh;
      return '<section class="pcv-score"><h4>' + esc(name) + "</h4><dl><div><dt>首答正确</dt><dd>" +
        stats.first + " / " + bank.cards.length + "</dd></div><div><dt>重试答对</dt><dd>" +
        stats.retry + "</dd></div><div><dt>仍需复习</dt><dd>" + stats.unresolved + "</dd></div></dl></section>";
    }

    function showReview() {
      disposeSpelling?.();
      disposeSpelling = undefined;
      cardView?.dispose();
      cardView = undefined;
      if (currentQuestion) stopSound();
      currentQuestion = null;
      const complete = saved.view === "complete";
      const activeRounds = roundsFor(saved);
      const stage = activeRounds[saved.round];
      const hasReview = saved.flow !== 4 || wordsToMatch().length > 0;
      const next = hasReview ? activeRounds[saved.round + 1] : undefined;
      const sections = complete
        ? resultRounds(saved).filter(item => hasReview || item.id !== wordMatch.title.id)
        : saved.flow === 4 && saved.round === 0 ? [rounds[0], rounds[2]] : [stage];
      root.innerHTML = '<div class="pcv-body pcv-review"><div class="pcv-content"><h3 id="pcv-heading" tabindex="-1">' +
        (complete ? label("Practice Complete", "课前词汇学练已完成") : label("Round Results", "本轮结果")) +
        '</h3><div class="pcv-scores">' + sections.map(resultCard).join("") + '</div></div></div>' +
        '<footer class="pcv-footer"></footer>';
      const footer = find(".pcv-footer");
      if (complete) {
        download.show(footer, activeKey + ":" + saved.sequence,
          () => report(student, unit, selection, bank, saved, packageMediaRoot));
      } else {
        footer.innerHTML = next ? button("pcv-next-round", "Start Next Round", "开始" + next.zh, true)
          : button("pcv-next-round", "Finish Practice", "完成学练", true);
        wire("pcv-next-round", "click", () => {
          const updates = next ? { round: saved.round + 1, index: 0, view: "question" }
            : { view: "complete", completedAt: new Date().toISOString() };
          if (save(updates)) render();
        });
      }
      focus("#pcv-heading");
    }

    function render() {
      pairingView?.dispose();
      pairingView = undefined;
      updatePosition();
      if (saved.view === "question") showQuestion();
      else showReview();
    }

    async function load() {
      disposeSpelling?.();
      disposeSpelling = undefined;
      const version = ++loadVersion;
      bank = undefined;
      pairingView?.dispose();
      pairingView = undefined;
      cardView?.dispose();
      cardView = undefined;
      download.clear();
      root.innerHTML = '<div class="pcv-body pcv-review"><p role="status">' +
        label("Loading Vocabulary", "正在载入词汇") + "</p></div>";
      currentQuestion = null;
      position.hidden = true;
      saved = restore();
      try {
        if (bookOne && saved.flow === 3 && !saved.resumedSpelling && !library.entry(selection.id, saved.revision)) {
          saved = { ...saved, revision: selection.revision };
        }
        let data;
        if (library.entry(selection.id, saved.revision)) {
          packageMediaRoot = "";
          data = await library.load(selection.id, signal, saved.revision);
          data.cards = data.cards.map(card => ({
            ...card, wordAudio: library.siteMedia(card.wordAudio), exampleAudio: library.siteMedia(card.exampleAudio),
            picture: library.siteMedia(card.picture),
            pronunciations: card.pronunciations?.map(variant => ({
              ...variant, audio: library.siteMedia(variant.audio)
            }))
          }));
        } else {
          packageMediaRoot = oldMedia;
          const response = await fetch(oldData + selection.id + "-" + saved.revision + ".json", { signal });
          if (!response.ok) throw new Error("Missing vocabulary bank");
          data = await response.json();
        }
        if (signal.aborted || version !== loadVersion) return;
        mediaRoot = "../" + packageMediaRoot;
        if (data.id !== selection.id || !Array.isArray(data.cards) || !data.cards[saved.index]) {
          throw new Error("Invalid vocabulary bank");
        }
        const loaded = [2, 3, 4].includes(saved.flow) && !saved.resumedSpelling
          ? await studyCards.localize(data, signal) : data;
        if (signal.aborted || version !== loadVersion) return;
        bank = loaded;
        render();
      } catch {
        if (signal.aborted || version !== loadVersion) return;
        root.innerHTML = '<div class="pcv-body pcv-review"><div class="pcv-content"><p role="status">' +
          label("Vocabulary could not be loaded.", "词汇未能载入。") + "</p>" +
          button("pcv-retry", "Try Again", "重试载入") + "</div></div>";
        wire("pcv-retry", "click", load);
        focus("#pcv-retry");
      }
    }

    audio.addEventListener("ended", () => {
      if (audio.ended) playbackState(false);
    }, { signal });
    if (!preview) window.addEventListener("storage", event => {
      if (event.key === runMarker(selection.key) || event.key === null) {
        if (recordKey(selection.key) !== activeKey) refreshAfterReset();
        return;
      }
      if (event.key !== activeKey) return;
      const latest = read(selection.key, activeKey, selection.legacyKey);
      if (!bank || !latest || latest.sequence <= saved.sequence) return;
      if (latest.revision !== saved.revision) {
        stopSound();
        load();
      } else {
        saved = latest;
        render();
        status("Progress updated in another window.", "这份学练已在另一个窗口更新。");
      }
    }, { signal });
    load();
    return () => {
      lifetime.abort();
      pairingView?.dispose();
      disposeSpelling?.();
      disposeSpelling = undefined;
      cardView?.dispose();
      stopSound();
      window.UnlockVocabularyPatch.stopFeedback();
      download.clear();
      root.replaceChildren();
      position.hidden = true;
    };
  }

  window.UnlockPreclassVocabulary = { assignment, lessonLabel, read, reset, isProgressKey, mount, completedAnswers };
})();

