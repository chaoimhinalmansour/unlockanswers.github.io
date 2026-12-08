"use strict";

(() => {
  const learner = window.UnlockMorningLearner;
  if (!learner) return;
  const { accounts, banks, wordsPerTask } = window.UnlockMorningSpellingCatalog;
  const { label } = window.UnlockStudentUI;
  const component = window.UnlockVocabularySpelling;
  const cues = window.UnlockVocabularyPatch;
  const byId = id => document.getElementById(id);
  const status = byId("spelling-status");
  const schedule = byId("spelling-schedule");
  const counter = byId("spelling-count");
  const previous = byId("previous-word");
  const next = byId("next-word");
  const answerSheet = window.UnlockWorkPackage.downloadControl("button");
  const listen = byId("word-play");
  const navigation = byId("spelling-navigation");
  const host = byId("spelling-answer");
  const scroll = host.closest(".hw-vocab-scroll");
  const audio = byId("spelling-word-audio");
  const legacyLearnerId = learner.student.storageName ?? learner.student.name;
  const learnerId = learner.student.studentId ?? legacyLearnerId;
  const assigned = Object.hasOwn(accounts, learnerId) ? accounts[learnerId] :
    (Object.hasOwn(accounts, legacyLearnerId) ? accounts[legacyLearnerId] : null);
  const fallback = Object.keys(banks)[0];
  const loaded = new Map();
  const memory = new Map();
  const previewScope = () => window.UnlockPracticeDeveloper.isActive() ?
    window.UnlockMorningPodcastPreview?.scope || "" : "";
  const scope = () => previewScope() || learner.scope;
  const legacyScope = () => previewScope() || learner.legacyScope;
  let active, progress, shown, unmount, restorePosition, previewChoice;
  let generation = 0;

  function bankAllowed(code) {
    return Boolean(code && Object.hasOwn(banks, code) && (previewScope() || code === assigned));
  }

  function requestedBank() {
    return previewScope() ? previewChoice?.code ?? assigned ?? fallback : assigned;
  }

  function place(cursor, count) {
    const offset = cursor % count;
    const group = Math.floor(offset / wordsPerTask);
    const position = offset % wordsPerTask;
    const length = Math.min(wordsPerTask, count - group * wordsPerTask);
    return {
      round: Math.floor(cursor / count) + 1, group: group + 1, position: position + 1, length,
      start: cursor - position, groups: Math.ceil(count / wordsPerTask)
    };
  }

  function readProgress() {
    const key = active.key;
    let raw;
    try { raw = localStorage.getItem(key) ?? (active.legacyKey && localStorage.getItem(active.legacyKey)); }
    catch { raw = memory.get(key); }
    try {
      const value = JSON.parse(raw || "null");
      if (value && Number.isSafeInteger(value.cursor) && value.cursor >= 0 &&
          value.items && typeof value.items === "object" && !Array.isArray(value.items)) return value;
    } catch {}
    return { cursor: 0, items: {} };
  }

  function writeProgress() {
    const raw = JSON.stringify(progress);
    memory.set(active.key, raw);
    try { localStorage.setItem(active.key, raw); } catch {}
  }

  function recordAt(state, cursor) {
    const item = state.items[cursor];
    return {
      attempts: Array.isArray(item?.attempts) ? item.attempts.slice(0, 2) : [],
      draft: typeof item?.draft === "string" ? item.draft.slice(0, 160) : "",
      hintUntil: Number.isFinite(item?.hintUntil) ? item.hintUntil : 0
    };
  }

  const graded = attempts => attempts.length === 2 || attempts[0]?.correct === true;
  const available = () => Boolean(active && !navigation.hidden && active.scope === scope());
  const wordAt = cursor => active.words[cursor % active.words.length];

  function samePlace(a, b) {
    return a.cursor === b.cursor &&
      recordAt(a, a.cursor).attempts.length === recordAt(b, b.cursor).attempts.length;
  }

  function commit(updated) {
    if (!available()) return false;
    const saved = readProgress();
    if (!samePlace(saved, progress)) {
      progress = saved;
      shown = saved.cursor;
      render();
      return false;
    }
    progress = updated;
    writeProgress();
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

  function clearWord() {
    answerSheet.clear();
    unmount?.();
    unmount = undefined;
    host.replaceChildren();
    stopPlayback();
    byId("spelling-correction").hidden = true;
    byId("spelling-correct-word").textContent = "";
    byId("spelling-audio-status").textContent = "";
    status.classList.remove("vocab-a11y");
    schedule.textContent = "";
    counter.textContent = "";
    listen.disabled = previous.disabled = next.disabled = true;
  }

  function updateAnswerSheet(point) {
    const items = Array.from({ length: point.length }, (_, index) => recordAt(progress, point.start + index).attempts);
    if (!items.every(graded)) { answerSheet.clear(); return; }
    const worksheet = { id: active.code, revision: banks[active.code].revision, code: "MORNING_SPELLING",
      round: point.round, group: point.group };
    const title = "早读拼写 " + active.name + " 第 " + point.round + " 轮 第 " + point.group + " 组";
    const student = previewScope() ? { ...learner.student, name: "Developer Preview" } : learner.student;
    const words = items.map((_, index) => wordAt(point.start + index).word);
    answerSheet.show(byId("spelling-answer-sheet"), active.key + "/" + point.start, () => {
      const first = { answers: {}, results: {} };
      const completedAt = items.at(-1).at(-1).time;
      const second = { time: completedAt, answers: {}, results: {} };
      const questions = items.map((attempts, index) => {
        const number = index + 1;
        const id = active.code + "/" + (point.start + index + 1);
        for (const [round, answer] of [[first, attempts[0]], [second, attempts.at(-1)]]) {
          round.answers[id] = answer.value;
          round.results[id] = answer.correct ? "correct" : "incorrect";
        }
        return { id, number, kind: "听音拼写", type: "text", prompt: words[index], keys: [words[index]] };
      });
      return window.UnlockReport.prepare({ student, title, worksheet, sections: [{ name: "单词拼写", questions }],
        attempt: { first, second, completedAt } });
    });
  }

  function render(focus = false) {
    if (!available()) return;
    unmount?.();
    const card = wordAt(shown);
    const point = place(shown, active.words.length);
    const record = recordAt(progress, shown);
    const response = record.attempts.at(-1);
    const done = shown < progress.cursor || graded(record.attempts);
    const lastWord = point.position === point.length;
    const lastGroup = point.group === point.groups;
    byId("header-book").textContent = active.name;
    schedule.textContent = "第 " + point.round + " 轮，第 " + point.group + " / " + point.groups + " 组";
    counter.textContent = point.position + " / " + point.length;
    byId("spelling-correction").hidden = !done || response?.correct !== false;
    byId("spelling-correct-word").textContent = done && response?.correct === false ? card.word : "";
    listen.disabled = false;
    previous.disabled = point.position === 1;
    next.disabled = !done;

    let message = done && !response ? "该词已练习。" : "";
    if (done && lastWord) message = lastGroup ? "本轮练习已完成。" : "本组 " + point.length + " 个词已练完。";
    status.textContent = message;
    updateAnswerSheet(point);
    status.classList.toggle("vocab-a11y", done && !lastWord);
    next.innerHTML = !done || !lastWord ? label("Next Word", "下一词") :
      lastGroup ? label("Start Next Round", "开始下一轮") : label("Next Task", "下一组");

    const url = new URL("../" + card.audio, document.baseURI).href;
    if (audio.src !== url) {
      pauseWord();
      audio.src = url;
    }
    const target = { spoken: card.word };
    const current = active;
    const position = shown;
    const stillHere = () => active === current && shown === position && available();
    unmount = component.mount(host, {
      card: target,
      formId: "morning-spelling-form",
      inputId: "morning-spelling-input",
      value: done ? (response?.value ?? card.word) : record.draft,
      done,
      hintUntil: record.attempts.length === 1 ? record.hintUntil : 0,
      saveDraft: value => stillHere() && saveRecord({ ...record, draft: value }),
      submit: value => { if (stillHere()) handleAnswer(target, value); }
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
      attempts: [...record.attempts, { value, correct, time: new Date().toISOString() }], draft: "",
      hintUntil: retry ? component.hintDeadline() : 0
    });
    if (!accepted) return;
    stopPlayback();
    cues.feedback(correct);
    render(true);
  }

  function loadBank(code) {
    const entry = banks[code];
    if (!loaded.has(code)) {
      const loading = fetch(new URL(entry.file, document.baseURI)).then(async response => {
        if (!response.ok) throw new Error("Spelling bank unavailable");
        const data = await response.json();
        if (data.id !== code || !Array.isArray(data.words) || data.words.length !== entry.count) {
          throw new Error("Spelling bank did not match its entry");
        }
        return data.words;
      }).catch(error => {
        loaded.delete(code);
        throw error;
      });
      loaded.set(code, loading);
    }
    return loaded.get(code);
  }

  function applyRestore(saved) {
    if (!available() || !saved || saved.code !== active.code) return;
    const start = place(progress.cursor, active.words.length).start;
    if (saved.shown >= start && saved.shown <= progress.cursor) shown = saved.shown;
  }

  async function showStage(stage) {
    const ticket = ++generation;
    navigation.hidden = stage !== "spelling";
    clearWord();
    active = undefined;
    if (navigation.hidden) return;
    const code = requestedBank();
    if (!bankAllowed(code)) {
      byId("header-book").textContent = "";
      status.textContent = "当前账号尚未分配拼写词库。";
      return;
    }
    const entry = banks[code];
    const owner = scope();
    byId("header-book").textContent = entry.name;
    status.textContent = "正在加载拼写词库。";
    try {
      const words = await loadBank(code);
      if (ticket !== generation || owner !== scope() || !bankAllowed(code)) return;
      const legacyOwner = legacyScope();
      active = { code, words, name: entry.name, scope: owner,
        key: owner + "/unlock-morning-spelling/" + entry.revision + "/" + code,
        legacyKey: legacyOwner && legacyOwner !== owner ? legacyOwner + "/unlock-morning-spelling/" + entry.revision + "/" + code : null };
      progress = readProgress();
      if (previewScope() && previewChoice?.code === code && Number.isInteger(previewChoice.cursor)) {
        const cursor = previewChoice.cursor;
        progress = { cursor, items: place(progress.cursor, words.length).start === place(cursor, words.length).start ?
          progress.items : {} };
        writeProgress();
        previewChoice = { code };
      }
      shown = progress.cursor;
      applyRestore(restorePosition);
      restorePosition = undefined;
      render(true);
    } catch {
      if (ticket === generation) status.textContent = "暂时无法加载拼写词库，请返回任务选择后重试。";
    }
  }

  listen.onclick = () => {
    if (!available()) return;
    stopPlayback();
    byId("spelling-audio-status").textContent = "";
    const source = audio.src;
    if (audio.error) audio.load();
    audio.currentTime = 0;
    listen.setAttribute("aria-pressed", "true");
    void audio.play().catch(error => {
      if (source !== audio.src || !available() || error.name === "AbortError") return;
      pauseWord();
      byId("spelling-audio-status").textContent = "音频暂时无法播放，请重试。";
    });
  };
  audio.addEventListener("ended", pauseWord);

  previous.onclick = () => {
    if (!available() || shown <= place(progress.cursor, active.words.length).start) return;
    stopPlayback();
    shown -= 1;
    render(true);
  };

  next.onclick = () => {
    if (!available()) return;
    if (shown < progress.cursor) {
      stopPlayback();
      shown += 1;
      render(true);
      return;
    }
    if (!graded(recordAt(progress, shown).attempts)) return;
    const cursor = progress.cursor + 1;
    const items = place(cursor, active.words.length).start === place(progress.cursor, active.words.length).start ?
      progress.items : {};
    if (!commit({ cursor, items })) return;
    stopPlayback();
    shown = cursor;
    render(true);
  };

  window.addEventListener("morning-section", event => { void showStage(event.detail); });
  window.addEventListener("storage", event => {
    if (!available() || event.key !== active.key) return;
    const saved = readProgress();
    if (!samePlace(progress, saved)) {
      progress = saved;
      shown = progress.cursor;
      render();
    }
  });

  if (window.UnlockMorningPodcastPreview) {
    window.UnlockMorningSpellingPreview = {
      target() {
        const code = active?.code ?? requestedBank() ?? fallback;
        const cursor = active ? shown : 0;
        const point = place(cursor, banks[code].count);
        return { code, shown: cursor, group: point.group, word: point.position };
      },
      open(code, group, word) {
        if (!previewScope() || !Object.hasOwn(banks, code) || !Number.isInteger(group) || group < 1 ||
            !Number.isInteger(word) || word < 1 || word > wordsPerTask) return false;
        const cursor = (group - 1) * wordsPerTask + word - 1;
        if (cursor >= banks[code].count) return false;
        previewChoice = { code, cursor };
        if (!navigation.hidden) void showStage("spelling");
        return true;
      },
      restore(saved) {
        previewChoice = undefined;
        if (navigation.hidden) return;
        if (!available()) restorePosition = saved;
        else {
          applyRestore(saved);
          render(true);
        }
      }
    };
  }

  void showStage(byId("spelling").hidden ? null : "spelling");
})();

