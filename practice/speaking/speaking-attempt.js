"use strict";

window.UnlockSpeakingAttempt = (() => {
  function create(student, lessonId) {
    const legacyIdentity = [student.storageName ?? student.name, student.level, student.adminClass, lessonId];
    const identity = [student.studentId ?? student.storageName ?? student.name, lessonId];
    const entry = "unlock.practice.speaking.v2:" + JSON.stringify(identity);
    const legacyEntry = "unlock.practice.speaking.v1:" + JSON.stringify(legacyIdentity);
    const submitted = entry + ":submitted";
    const podcast = entry + ":podcast";

    function read() {
      const saved = JSON.parse(localStorage.getItem(submitted) ?? localStorage.getItem(entry) ??
        localStorage.getItem(legacyEntry + ":submitted") ?? localStorage.getItem(legacyEntry) ?? "null");
      return saved ?? {
        revision: 0, vocabulary: null, drafts: {}, clips: {}, notes: ["", "", "", ""],
        plays: {}, readBriefSeen: false, chatOpened: false, completedAt: null
      };
    }

    function unchanged(expected) {
      const latest = read();
      if (latest.completedAt || latest.revision !== expected.revision) {
        throw new Error("This attempt changed in another tab. Your saved work has been reloaded.");
      }
    }

    function save(expected, changes) {
      unchanged(expected);
      const next = { ...expected, ...changes, revision: expected.revision + 1 };
      localStorage.setItem(entry, JSON.stringify(next));
      return next;
    }

    async function finish(expected) {
      const write = () => {
        unchanged(expected);
        // The final snapshot is separate so a pending draft write in another tab cannot unlock it.
        const next = { ...expected, drafts: {}, completedAt: new Date().toISOString(), revision: expected.revision + 1 };
        localStorage.setItem(submitted, JSON.stringify(next));
        return next;
      };
      return navigator.locks ? navigator.locks.request(submitted, write) : write();
    }

    function readPodcast() {
      return JSON.parse(localStorage.getItem(podcast) ?? "null");
    }

    function savePodcast(state) {
      const latest = readPodcast();
      const order = ["first", "second-ready", "second", "complete"];
      const currentPass = order.indexOf(state.phase);
      const latestPass = order.indexOf(latest?.phase);
      if (latestPass > currentPass || (latestPass === currentPass && latest.answers.length > state.answers.length)) return;
      if (latestPass === currentPass && latest.covered > state.covered) state = { ...state, covered: latest.covered };
      localStorage.setItem(podcast, JSON.stringify(state));
    }

    function watch(callback) {
      window.addEventListener("storage", event => {
        if (event.key === entry || event.key === submitted || event.key === null) callback(false);
        if (event.key === podcast) callback(true);
      });
      window.addEventListener("pageshow", event => {
        if (event.persisted) callback(false);
      });
    }

    return { read, save, finish, readPodcast, savePodcast, watch };
  }

  function completedHomeworkVocabulary(student, { book, unit, bankId, code }) {
    const meta = window.UNLOCK_CATALOG.find(item => item.book === book && item.unit === unit);
    if (!meta) return null;
    const prefix = "unlock.practice.subject.v2:" +
      [student.studentId ?? student.storageName ?? student.name, meta.id, meta.revision]
        .map(encodeURIComponent).join(":") + ":";
    const legacyPrefix = "unlock.practice.subject.v1:" +
      [student.storageName ?? student.name, student.level, student.adminClass, meta.id, meta.revision]
        .map(encodeURIComponent).join(":") + ":";
    const base = prefix + code;
    const legacyBase = legacyPrefix + code;
    const token = localStorage.getItem("unlock.practice.current-attempt.v1:" + base) ??
      localStorage.getItem("unlock.practice.current-attempt.v1:" + legacyBase);
    const active = token && /^[a-z0-9-]{1,80}$/.test(token) ? base + ":run:" + token : base;
    const legacyActive = token && /^[a-z0-9-]{1,80}$/.test(token) ? legacyBase + ":run:" + token : legacyBase;
    try {
      const progress = JSON.parse(localStorage.getItem(active) ?? localStorage.getItem(legacyActive) ?? "null")?.homeworkVocabulary;
      if (progress?.done === true && progress.bankId === bankId &&
          window.UnlockVocabularyBank.entry(bankId, progress.revision)) return progress;
    } catch {
      // Keep the original homework data intact.
    }
    return null;
  }

  return { create, completedHomeworkVocabulary };
})();
