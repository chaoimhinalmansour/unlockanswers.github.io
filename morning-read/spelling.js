"use strict";

(() => {
  const component = window.UnlockVocabularySpelling;
  const cues = window.UnlockVocabularyPatch;
  const catalog = window.UnlockMorningWordBanks;
  const { label } = window.UnlockStudentUI;
  const byId = id => document.getElementById(id);
  const status = byId("spelling-status");
  const previous = byId("previous-word");
  const next = byId("next-word");
  const listen = byId("word-play");

  if (!catalog) {
    status.textContent = "暂时无法读取早读单词。";
    listen.disabled = true;
    return;
  }

  const { levels, cadence, version } = catalog;
  const { wordsPerTask, tasksPerRound } = cadence;
  const levelNames = Object.keys(levels);
  const navigation = byId("spelling-navigation");
  const nav = byId("spelling-levels");
  const host = byId("spelling-answer");
  const scroll = host.closest(".hw-vocab-scroll");
  const audio = byId("spelling-word-audio");
  const localKey = "unlock-morning-spelling-level";
  const previewScope = () => window.UnlockMorningPodcastPreview?.scope;
  const scopedKey = key => previewScope() ? previewScope() + "/" + key : key;
  const pendingStorage = new Map();
  let canSave = true;
  let unmount;

  function readLocal(key) {
    if (canSave) {
      try { return localStorage.getItem(key); }
      catch { canSave = false; }
    }
    return pendingStorage.get(key) ?? null;
  }

  function writeLocal(key, value) {
    pendingStorage.set(key, value);
    if (canSave) {
      try { localStorage.setItem(key, value); }
      catch { canSave = false; }
    }
  }

  function readLevel() {
    const saved = readLocal(scopedKey(localKey));
    return levelNames.includes(saved) ? saved : levelNames[0];
  }
  let level = readLevel();
  const progressKey = () => scopedKey("unlock-morning-spelling/" + version + "/" + level);
  const taskStart = cursor => cursor - cursor % wordsPerTask;

  function wordAt(cursor) {
    const cards = levels[level];
    return cards[cursor % cards.length];
  }

  function readProgress() {
    try {
      const saved = JSON.parse(readLocal(progressKey()));
      if (saved && Number.isSafeInteger(saved.cursor) && saved.cursor >= 0) {
        const { cursor, items } = saved;
        if (items && typeof items === "object" && !Array.isArray(items)) return { cursor, items };

        // The previous early-reading preview only persisted the open word.
        const draft = typeof saved.draft === "string" ? saved.draft.slice(0, 160) : "";
        const spoken = wordAt(cursor).word;
        const accepted = component.correct({ spoken }, draft) ? draft : spoken;
        return { cursor, items: { [cursor]: {
          attempts: saved.solved === true ? [{ value: accepted, correct: true }] : [],
          draft: saved.solved === true ? "" : draft,
          hintUntil: 0
        } } };
      }
    } catch {}
    return { cursor: 0, items: {} };
  }

  function recordAt(state, cursor) {
    const item = state.items[cursor];
    return {
      attempts: Array.isArray(item?.attempts) ? item.attempts.slice(0, 2) : [],
      draft: typeof item?.draft === "string" ? item.draft.slice(0, 160) : "",
      hintUntil: Number.isFinite(item?.hintUntil) ? item.hintUntil : 0
    };
  }

  // This is the completion rule shared by the unit's two spelling routes.
  const graded = attempts => attempts.length === 2 || attempts[0]?.correct === true;
  let progress = readProgress();
  let shown = progress.cursor;

  function samePlace(a, b) {
    if (a.cursor !== b.cursor) return false;
    return recordAt(a, a.cursor).attempts.length === recordAt(b, b.cursor).attempts.length;
  }

  function commit(updated) {
    const saved = readProgress();
    if (!samePlace(saved, progress)) {
      progress = saved;
      shown = saved.cursor;
      render();
      return false;
    }
    progress = updated;
    writeLocal(progressKey(), JSON.stringify(progress));
    return true;
  }

  function saveRecord(record) {
    return commit({ ...progress, items: { ...progress.items, [shown]: record } });
  }

  function pauseWord() {
    audio.pause();
    listen.setAttribute("aria-pressed", "false");
  }

  function stopPlayback() {
    cues.stopFeedback();
    pauseWord();
  }

  function render(focus = false) {
    unmount?.();
    unmount = undefined;
    const cards = levels[level];
    const card = wordAt(shown);
    const round = Math.floor(shown / cards.length) + 1;
    const task = Math.floor(shown % cards.length / wordsPerTask) + 1;
    const position = shown % wordsPerTask + 1;
    const record = recordAt(progress, shown);
    const response = record.attempts.at(-1);
    const done = shown < progress.cursor || graded(record.attempts);
    const lastWord = position === wordsPerTask;
    const lastTask = task === tasksPerRound;

    for (const option of nav.children) {
      if (option.dataset.level === level) option.setAttribute("aria-current", "step");
      else option.removeAttribute("aria-current");
    }
    if (!navigation.hidden) byId("header-book").textContent = level;
    byId("spelling-schedule").textContent = "第 " + round + " 轮，第 " + task + " 次";
    byId("spelling-count").textContent = position + " / " + wordsPerTask;

    byId("spelling-correction").hidden = !done || response?.correct !== false;
    byId("spelling-correct-word").textContent = card.word;
    previous.disabled = position === 1;
    next.disabled = !done;

    let message = response ? response.correct ? "答对了。" : done ? "答错了。" : "请再试一次。"
      : done ? "该词已练习。" : "";
    if (done && lastWord) {
      message += lastTask ? " 本轮 " + tasksPerRound + " 次任务已完成。" :
        " 本次 " + wordsPerTask + " 个词已练完。";
    }
    status.textContent = message;
    status.classList.toggle("vocab-a11y", done && !lastWord);
    if (response) status.dataset.result = response.correct ? "correct" : "incorrect";
    else status.removeAttribute("data-result");

    next.innerHTML = !done || !lastWord ? label("Next Word", "下一词") : lastTask ?
      label("Start Next Round", "开始下一轮") : label("Next Task", "下一次任务");

    const path = new URL("spelling-assets/" + card.audio, document.baseURI).href;
    if (audio.src !== path) {
      pauseWord();
      audio.src = path;
    }
    const displayed = { spoken: card.word };
    unmount = component.mount(host, {
      card: displayed,
      formId: "morning-spelling-form",
      inputId: "morning-spelling-input",
      value: done ? (response?.value ?? card.word) : record.draft,
      done,
      hintUntil: record.attempts.length === 1 ? record.hintUntil : 0,
      saveDraft: value => saveRecord({ ...record, draft: value }),
      submit: value => handleAnswer(displayed, value)
    });
    if (focus) {
      scroll.scrollTop = 0;
      (done ? next : host.querySelector("input")).focus({ preventScroll: true });
    }
  }

  function handleAnswer(card, value) {
    const record = recordAt(progress, shown);
    if (shown !== progress.cursor || graded(record.attempts)) return;
    const correct = component.correct(card, value);
    const retry = !record.attempts.length && !correct;
    const accepted = saveRecord({
      attempts: [...record.attempts, { value, correct }],
      draft: "",
      hintUntil: retry ? component.hintDeadline() : 0
    });
    if (!accepted) return;
    stopPlayback();
    cues.feedback(correct);
    render(true);
  }

  function selectLevel(chosen) {
    if (chosen === level) return;
    stopPlayback();
    level = chosen;
    writeLocal(scopedKey(localKey), level);
    progress = readProgress();
    shown = progress.cursor;
    render(true);
  }

  nav.replaceChildren(...levelNames.map(name => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "question-chip";
    button.dataset.level = name;
    button.textContent = name;
    button.onclick = () => selectLevel(name);
    return button;
  }));

  listen.onclick = () => {
    stopPlayback();
    byId("spelling-audio-status").textContent = "";
    const source = audio.src;
    audio.currentTime = 0;
    listen.setAttribute("aria-pressed", "true");
    void audio.play().catch(error => {
      if (source !== audio.src || error.name === "AbortError") return;
      pauseWord();
      byId("spelling-audio-status").textContent = "音频暂时无法播放，请重试。";
    });
  };
  audio.addEventListener("ended", pauseWord);

  previous.onclick = () => {
    if (shown <= taskStart(progress.cursor)) return;
    stopPlayback();
    shown -= 1;
    render(true);
  };

  next.onclick = () => {
    if (shown < progress.cursor) {
      stopPlayback();
      shown += 1;
      render(true);
      return;
    }
    if (!graded(recordAt(progress, shown).attempts)) return;
    const cursor = progress.cursor + 1;
    const items = taskStart(cursor) === taskStart(progress.cursor) ? progress.items : {};
    if (!commit({ cursor, items })) return;
    stopPlayback();
    shown = cursor;
    render(true);
  };

  function showStage(stage) {
    navigation.hidden = stage !== "spelling";
    if (navigation.hidden) {
      if (unmount) {
        unmount();
        unmount = undefined;
        host.replaceChildren();
      }
      stopPlayback();
      return;
    }
    level = readLevel();
    progress = readProgress();
    shown = progress.cursor;
    render(true);
  }

  window.addEventListener("morning-section", event => showStage(event.detail));
  window.addEventListener("storage", event => {
    if (event.key !== progressKey() || navigation.hidden) return;
    const saved = readProgress();
    if (!samePlace(progress, saved)) {
      progress = saved;
      shown = progress.cursor;
      render();
    }
  });
  if (window.UnlockMorningPodcastPreview) {
    window.UnlockMorningSpellingPreview = {
      target: () => ({
        level,
        shown,
        group: Math.floor(shown % levels[level].length / wordsPerTask) + 1,
        word: shown % wordsPerTask + 1
      }),
      open(chosen, group, word) {
        if (!previewScope() || !levelNames.includes(chosen) ||
            !Number.isInteger(group) || group < 1 || group > tasksPerRound ||
            !Number.isInteger(word) || word < 1 || word > wordsPerTask) return false;
        stopPlayback();
        level = chosen;
        writeLocal(scopedKey(localKey), level);
        const cursor = (group - 1) * wordsPerTask + word - 1;
        const saved = readProgress();
        progress = { cursor, items: taskStart(saved.cursor) === taskStart(cursor) ? saved.items : {} };
        writeLocal(progressKey(), JSON.stringify(progress));
        shown = cursor;
        if (!navigation.hidden) render(true);
        return true;
      },
      restore(saved) {
        if (navigation.hidden || !saved || level !== saved.level ||
            saved.shown < taskStart(progress.cursor) || saved.shown > progress.cursor) return;
        shown = saved.shown;
        render(true);
      }
    };
  }
  showStage(byId("spelling").hidden ? null : "spelling");
})();
