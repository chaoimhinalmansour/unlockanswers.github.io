"use strict";

(() => {
  const learner = window.UnlockMorningLearner;
  if (!learner) return;
  const { episodes, sounds, loadEpisode = async entry => entry } = window.UnlockMorningContent;
  const readAloud = window.UnlockMorningReadAloud;
  const passageVersion = "h1-read-aloud";
  const byId = id => document.getElementById(id);
  const transcript = byId("transcript");
  const lines = byId("episode-lines");
  const tabs = Array.from(document.querySelectorAll("[data-section]"));
  const programme = byId("programme");
  const model = byId("model");
  const check = byId("episode-checkpoint");
  const episodeDock = byId("listening-dock");
  const playButton = episodeDock.querySelector("[data-listen-play]");
  const speed = episodeDock.querySelector("[data-listen-speed]");
  const range = episodeDock.querySelector("[data-listen-range]");
  const { escapeHTML: esc } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  playButton.id = "play";
  speed.id = "episode-speed";
  range.setAttribute("aria-label", "Podcast playback position 播客播放进度");
  episodeDock.querySelector("[data-listen-label]").textContent = "BBC";
  const recordButton = byId("record");
  const recordedAudio = byId("recorded");
  const feedbackTone = new Audio();
  const wordPattern = /[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?(?:[a-zA-Z]+|%)?|[A-Za-z]+(?:[-’'][A-Za-z]+)*(?:\.[A-Za-z]+)*/g;
  const voiceClips = new Map();
  const answerSheet = window.UnlockWorkPackage.downloadControl("button");
  const viewKey = "unlock-morning-real-podcast-view-v1";
  const phases = ["first", "ready", "second", "done"];
  let episodeRequest = null;
  let episode, state, capture, clipUrl, playbackClip, modelPart;
  let opening = { start: 0, cues: [] };
  let material, modelRange;
  let readingWords = [];
  let activeReadingWord = -1;
  let readBriefSeen = false;
  let savingReading = false;
  let round = 1;
  let modelFrame = 0;
  let stage = null;
  let previewScope = "";
  let studentPodcast;
  let restorePosition = null;
  let checkResume;
  let referenceOpen = false;
  let question = 0;
  let activeCue = -1;
  let activeWord = -1;
  let frame = 0;
  let savedSecond = -1;
  let cueNodes = [];
  let wordNodes = [];

  const create = (tag, text, options = {}) => Object.assign(document.createElement(tag), {
    textContent: text, ...options
  });
  const button = text => create("button", text, { type: "button" });
  const scopePrefix = () => {
    const scope = previewScope || learner.scope;
    return scope ? scope + "/" : "";
  };
  const legacyScopePrefix = () => {
    const scope = previewScope || learner.legacyScope;
    return scope ? scope + "/" : "";
  };
  const assignmentKey = () => scopePrefix() + viewKey;
  const episodeRun = () => scopePrefix() + "round-" + round + "/" + episode.id;
  const legacyEpisodeRun = () => legacyScopePrefix() + "round-" + round + "/" + episode.id;
  const clipKey = (index = question) => "morning-podcast/" + episodeRun() + "/q" + (index + 1);
  const draftKey = index => clipKey(index) + "/draft";
  const progressKey = () => "unlock-morning-real-listening-v1/" + episodeRun();
  const legacyProgressKey = () => "unlock-morning-real-listening-v1/" + legacyEpisodeRun();
  const readingBusy = () => Boolean(capture || savingReading);
  const recorded = index => voiceClips.has(clipKey(index));
  const episodeIndex = (entry = episode) => episodes.findIndex(item => item.id === entry?.id);
  const lastEpisode = () => episode?.id === episodes.at(-1).id;
  const listening = () => state?.phase === "first" || state?.phase === "second";
  const { clock } = window.UnlockPracticePlayback;
  const playerVisible = () => !episodeRequest && (stage === "podcast" || (stage === "reading" && referenceOpen));
  const playback = window.UnlockPracticePlayback.bind(episodeDock, programme, {
    startAt: () => opening.start,
    policy: () => ({
      locked: !state || episode.pending || !playerVisible() || readingBusy() || state.phase === "ready" || check.open,
      rewindDisabled: programme.currentTime - opening.start < .25,
      seekLimit: state && listening() ? state.position : undefined,
      replayAtEnd: state?.phase === "done"
    }),
    beforePlay: () => { stopModel(); recordedAudio.pause(); },
    rememberRetry: () => {
      const position = programme.currentTime;
      if (state && Number.isFinite(position)) restorePosition = listening() ? Math.min(position,state.position) : position;
    },
    onSpeed: rate => {
      if (state) { state.speed = rate; saveProgress(); }
    }
  });

  function readSaved(key, legacyKey) {
    for (const storage of ["localStorage", "sessionStorage"]) {
      try {
        const value = JSON.parse(window[storage].getItem(key) ?? (legacyKey && window[storage].getItem(legacyKey)));
        if (value && typeof value === "object" && !Array.isArray(value)) return value;
      } catch {}
    }
    return null;
  }

  function writeSaved(key, value) {
    const raw = JSON.stringify(value);
    try { localStorage.setItem(key, raw); return; } catch {}
    try { sessionStorage.setItem(key, raw); } catch {}
  }

  function readProgress() {
    const start = { phase: "first", position: opening.start, answered: 0, speed: 1 };
    const value = readSaved(progressKey(), legacyProgressKey());
    if (!value || !phases.includes(value.phase)) return start;
    if (!Number.isFinite(value.position) || value.position < 0 || value.position > episode.seconds + 1) return start;
    if (!Number.isInteger(value.answered) || value.answered < 0 || value.answered > episode.checks.length) return start;
    return { ...value, position: Math.max(opening.start, value.position),
      speed: [.75, 1, 1.25].includes(value.speed) ? value.speed : 1 };
  }

  function saveProgress() {
    savedSecond = Math.floor(state.position);
    const saved = readProgress();
    if (phases.indexOf(saved.phase) > phases.indexOf(state.phase)) return;
    if (saved.phase === state.phase && saved.answered > state.answered) return;
    writeSaved(progressKey(), state);
  }

  function savePlayhead() {
    if (!episode || !listening() || programme.seeking || !Number.isFinite(programme.duration)) return;
    const nextCheck = state.phase === "second" ? episode.checks[state.answered] : null;
    const limit = nextCheck?.at ?? Math.min(episode.seconds, programme.duration);
    const ranges = programme.played;
    for (let index = 0; index < ranges.length; index++) {
      if (ranges.start(index) > state.position + .18) break;
      state.position = Math.max(state.position, Math.min(limit, ranges.end(index)));
    }
    saveProgress();
  }

  function buildTranscript() {
    lines.replaceChildren();
    cueNodes = [];
    wordNodes = [];
    let bubble;
    const speakers = new Map();
    opening.cues.forEach((cue, index) => {
      if (!index || cue.turn !== opening.cues[index - 1].turn) {
        const turn = create("section", "", { className: "episode-turn" });
        if (!speakers.has(cue.speaker)) speakers.set(cue.speaker, speakers.size);
        turn.dataset.bubbleTone = speakers.get(cue.speaker) % 2 ? "pink" : "blue";
        const speaker = create("div", "", { className: "episode-speaker" });
        const person = cue.speaker.toLowerCase().trim();
        const bareName = person.replace(/^(?:prof(?:essor)?\.?|dr\.?|dame)\s+/, "").trim();
        const aliases = { "caroline steele": "caroline steel", "william kramer": "william kremer", "dr lovatt": "peter lovatt" };
        const identity = aliases[person] ?? aliases[bareName] ?? bareName;
        const episodesOnly = /^(?:insert(?: \d+)?|man|woman|speaker \d+|clip(?: \d+)?|both|voice ?over|newsreader|reporter|narrator|child|reader|interviewer|listener chris|ai call agent)$/i;
        const key = episodesOnly.test(identity) ? episode.id.replace(/^bbc-/, "") + ":" + identity : identity;
        const portrait = window.UnlockMorningPodcastPortraits[key];
        const initials = cue.speaker.match(/\p{L}+/gu)?.slice(0,2).map(name => name[0].toUpperCase()).join("") ?? "";
        const avatar = portrait ? create("img", "", { className: "episode-avatar", src: portrait, alt: "", decoding: "async" }) :
          create("span", initials, { className: "episode-avatar episode-initials" });
        if (!portrait) {
          avatar.setAttribute("aria-hidden", "true");
          const ring = [...key].reduce((hash, letter) => (Math.imul(hash, 31) + letter.codePointAt(0)) >>> 0, 0);
          avatar.style.setProperty("--speaker-avatar-hue", String(ring % 360));
        }
        speaker.append(avatar, create("span", cue.speaker));
        bubble = create("div", "", { className: "speaker-bubble" });
        turn.append(speaker, bubble);
        lines.append(turn);
      }
      const node = create("div", "", { className: "episode-sentence" });
      const english = create("p", "", { lang: "en" });
      const words = [];
      let end = 0;
      for (const match of cue.en.matchAll(wordPattern)) {
        english.append(cue.en.slice(end, match.index));
        const word = create("span", match[0], { className: "episode-word" });
        words.push(word);
        english.append(word);
        end = match.index + match[0].length;
      }
      english.append(cue.en.slice(end));
      node.append(english, create("p", cue.zh, { className: "episode-translation", lang: "zh-CN" }));
      bubble.append(node);
      cueNodes.push(node);
      wordNodes.push(words);
    });
    activeCue = -1;
    activeWord = -1;
    transcript.scrollTop = 0;
  }

  function indexAt(values, time, start) {
    let startIndex = 0;
    let endIndex = values.length;
    while (startIndex < endIndex) {
      const mid = Math.floor((startIndex + endIndex) / 2);
      if (start(values[mid]) <= time) startIndex = mid + 1;
      else endIndex = mid;
    }
    return startIndex - 1;
  }

  function paintTranscript(time) {
    let cueIndex = indexAt(opening.cues, time, cue => cue.start);
    const cue = opening.cues[cueIndex];
    if (!cue || cue.end <= time) cueIndex = -1;
    let wordIndex = cueIndex < 0 ? -1 : indexAt(cue.words, time, word => word[0]);
    if (wordIndex >= 0 && cue.words[wordIndex][1] <= time) wordIndex = -1;
    if (activeCue === cueIndex && activeWord === wordIndex) return;
    cueNodes[activeCue]?.classList.remove("active");
    wordNodes[activeCue]?.[activeWord]?.classList.remove("current-word");
    activeCue = cueIndex;
    activeWord = wordIndex;
    if (cueIndex < 0) return;
    const current = cueNodes[cueIndex];
    const word = wordNodes[cueIndex][wordIndex];
    current.classList.add("active");
    word?.classList.add("current-word");
    const box = transcript.getBoundingClientRect();
    const line = (word ?? current).getBoundingClientRect();
    if (line.bottom > box.top + box.height * .8 || line.top < box.top + 4) {
      transcript.scrollTop += line.top - box.top - box.height * .26;
    }
  }

  function controlLabel(node, english, chinese) {
    if (node.querySelector(".ui-en")?.textContent !== english) node.innerHTML = label(english, chinese);
  }

  function setAssignment(english, chinese, value, max) {
    const meter = byId("assignment-meter");
    meter.setAttribute("aria-valuemax", max);
    meter.setAttribute("aria-valuenow", value);
    meter.firstElementChild.style.width = Math.round(value / max * 100) + "%";
    byId("assignment-value").textContent = value + " / " + max;
    controlLabel(byId("assignment-label"), english, chinese);
  }

  function paintPlayer() {
    if (episodeRequest || !state) return;
    const pass = state.phase;
    byId("pass").textContent = pass === "done" ? "Listens complete" : pass === "first" ? "First listen" : "Second listen";
    byId("podcast-instruction").textContent = episode.pending ? "正在准备本集的同步字幕和练习。" :
      pass === "first" ? "Follow the English as you listen." :
      pass === "done" ? "You can now open the read-aloud questions." :
      "Follow the English and Chinese. Answer the quick checks as you listen.";
    transcript.classList.toggle("bilingual", pass === "second" || pass === "done");
    const next = byId("start-reading");
    next.disabled = Boolean(episode.pending) || (pass !== "ready" && pass !== "done");
    const name = pass === "ready" ? "Second listen" : "Start Q1";
    if (next.querySelector(".ui-en")?.textContent !== name) {
      next.innerHTML = label(name, pass === "ready" ? "开始第二遍" : "开始朗读");
    }
    tabs.find(tab => tab.dataset.section === "reading").disabled = Boolean(episode.pending) || pass !== "done" || readingBusy();
    if (stage === "podcast") setAssignment("Full Listens", "完整收听", pass === "first" ? 0 : pass === "done" ? 2 : 1, 2);
    byId("practice-media").hidden = !playerVisible();
    byId("show-podcast").setAttribute("aria-expanded", String(referenceOpen));
    playback.render();
  }

  function renderCheckpoint(point) {
    const number = (state.answered + 1) + " / " + episode.checks.length;
    const options = point.options.map((value, index) =>
      '<button type="button" class="checkpoint-option" data-episode-choice="'+index+'">' +
      '<span class="checkpoint-letter" aria-hidden="true">'+String.fromCharCode(65+index)+'</span>' +
      '<span class="checkpoint-option-text"><span lang="en">'+esc(value)+'</span>' +
      '<span class="checkpoint-option-zh" lang="zh-Hans">'+esc(point.optionsZh[index])+'</span></span></button>'
    ).join("");
    check.innerHTML = '<div class="checkpoint-heading"><p class="checkpoint-count">Quick check <span lang="zh-Hans">随听检查</span> '+number+'</p>' +
      '</div><h2 id="episode-checkpoint-title" tabindex="-1"><span lang="en">'+esc(point.prompt)+'</span>' +
      '<span class="checkpoint-question-zh" lang="zh-Hans">'+esc(point.promptZh)+'</span></h2>' +
      '<p id="episode-checkpoint-help"><span lang="en">Choose the correct answer to keep listening.</span>' +
      '<span lang="zh-Hans">选对后继续播放。</span></p>' +
      '<div class="checkpoint-options">'+options+'</div>' +
      '<div id="episode-checkpoint-feedback" class="vocab-a11y" role="status" aria-live="polite"></div>';
    check.showModal();
    byId("episode-checkpoint-title").focus();
  }

  function checkAtPlayhead() {
    if (episodeRequest || stage !== "podcast" || state?.phase !== "second" || check.open || programme.seeking) return false;
    const point = episode.checks[state.answered];
    if (!point || programme.currentTime < point.at) return false;
    savePlayhead();
    programme.pause();
    programme.currentTime = point.at;
    state.position = point.at;
    saveProgress();
    paintTranscript(Math.max(0, point.at - .025));
    renderCheckpoint(point);
    paintPlayer();
    return true;
  }

  function tick() {
    if (programme.paused || !playerVisible()) return;
    if (checkAtPlayhead()) return;
    paintTranscript(programme.currentTime);
    if (listening() && Math.floor(programme.currentTime) > savedSecond) savePlayhead();
    frame = requestAnimationFrame(tick);
  }

  function clearEpisodeMedia() {
    restorePosition = null;
    stopModel();
    modelPart = null;
    material = null;
    readBriefSeen = false;
    voiceClips.clear();
    if (clipUrl) URL.revokeObjectURL(clipUrl);
    clipUrl = null;
    playbackClip = null;
    if (recordedAudio.hasAttribute("src")) {
      recordedAudio.removeAttribute("src");
      recordedAudio.load();
    }
  }

  function paintEpisodeLoad() {
    const message = byId("episode-load-message");
    const panel = byId("episode-load");
    if (!panel) return;
    panel.hidden = !episodeRequest;
    transcript.hidden = Boolean(episodeRequest);
    byId("podcast-dock").hidden = stage !== "podcast" || Boolean(episodeRequest);
    byId("assignment-status").hidden = (stage !== "podcast" && stage !== "reading") || Boolean(episodeRequest);
    if (!episodeRequest) return;
    const { entry, nextRound, failed } = episodeRequest;
    byId("episode-position").textContent = "第 " + nextRound + " 轮，第 " + (episodeIndex(entry) + 1) + " 集，共 " + episodes.length + " 集";
    byId("pass").textContent = "";
    byId("podcast-instruction").textContent = entry.title;
    message.textContent = failed ? "本集暂时载入失败。" : "正在载入本集……";
    byId("episode-retry").hidden = !failed;
    tabs.find(tab => tab.dataset.section === "reading").disabled = true;
    byId("practice-media").hidden = true;
    playback.render();
  }

  function cancelEpisodeRequest() {
    if (!episodeRequest) return;
    episodeRequest.controller.abort();
    episodeRequest = null;
    paintEpisodeLoad();
  }

  async function selectEpisode(entry, nextRound, onReady) {
    if (readingBusy() || !entry) return;
    cancelEpisodeRequest();
    if (episode) savePlayhead();
    programme.pause();
    const controller = new AbortController();
    const request = { entry, nextRound, onReady, controller, failed: false };
    episodeRequest = request;
    selectStage("podcast");
    paintEpisodeLoad();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let result;
    try {
      result = episode?.id === entry.id ? episode : await loadEpisode(entry, controller.signal);
    } catch {
      if (episodeRequest === request) {
        request.failed = true;
        paintEpisodeLoad();
      }
      return;
    } finally {
      clearTimeout(timeout);
    }
    if (episodeRequest !== request) return;
    episodeRequest = null;
    paintEpisodeLoad();
    applyEpisode(result, nextRound);
    onReady?.();
    prepareProgramme();
    rememberView();
  }

  byId("episode-retry")?.addEventListener("click", () => {
    if (!episodeRequest?.failed) return;
    const { entry, nextRound, onReady } = episodeRequest;
    void selectEpisode(entry, nextRound, onReady);
  });


  function applyEpisode(next, nextRound) {
    if (readingBusy() || !next || (next === episode && nextRound === round)) return;
    if (episode) savePlayhead();
    programme.pause();
    recordedAudio.pause();
    clearEpisodeMedia();
    episode = next;
    opening = window.UnlockPodcastOpenings.forEpisode(episode.id, episode.cues);
    round = nextRound;
    state = readProgress();
    if (episode.pending) state = { phase:"first", position:0, answered:0, speed:1 };
    question = 0;
    savedSecond = Math.floor(state.position);
    playback.clearError();
    if (programme.hasAttribute("src")) {
      programme.removeAttribute("src");
      programme.load();
    }
    byId("episode-title").textContent = episode.title;
    byId("episode-translation").textContent = episode.titleZh;
    byId("episode-attribution").textContent = "BBC Learning English, 6 Minute English" + (episode.date ? ", " + new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(episode.date+"T12:00:00Z")) : "") + ".";
    byId("reading-episode").textContent = episode.title;
    const index = episodeIndex();
    byId("episode-position").textContent = "第 " + round + " 轮，第 " + (index + 1) + " 集，共 " + episodes.length + " 集";
    paintListeningStatus();
    buildTranscript();
    paintPlayer();
    renderQuestion();
    if (state.phase === "done") void loadEpisodeRecordings();
  }

  function advanceEpisode() {
    const mostRecent = readAssignment();
    const index = episodeIndex();
    const nextIndex = (index + 1) % episodes.length;
    const nextRound = nextIndex === 0 ? round + 1 : round;
    const chosen = isAfter(mostRecent, round, index) ? mostRecent : { round: nextRound, index: nextIndex };
    void selectEpisode(episodes[chosen.index], chosen.round, () => playButton.focus({ preventScroll: true }));
  }

  function prepareProgramme() {
    if (!episode || episode.pending || !playerVisible() || programme.getAttribute("src") === episode.audio) return;
    programme.src = episode.audio;
  }

  programme.addEventListener("loadedmetadata", () => {
    if (!episode || programme.getAttribute("src") !== episode.audio) return;
    playback.setSpeed(state.speed);
    const position = Math.max(opening.start, restorePosition ?? (listening() ? state.position : opening.start));
    restorePosition = null;
    if (position > 0) programme.currentTime = Math.min(position, programme.duration);
    paintPlayer();
    paintTranscript(programme.currentTime);
  });
  programme.addEventListener("seeking", () => {
    if (episode && programme.currentTime < opening.start) programme.currentTime = opening.start;
    else if (listening() && programme.currentTime > state.position + .18) programme.currentTime = state.position;
  });
  programme.addEventListener("seeked", () => paintTranscript(programme.currentTime));
  programme.addEventListener("play", () => {
    if (!playerVisible() || check.open || readingBusy()) { programme.pause(); return; }
    cancelAnimationFrame(frame);
    tick();
  });
  programme.addEventListener("pause", () => {
    if (!episode) return;
    cancelAnimationFrame(frame);
    savePlayhead();
    paintPlayer();
    paintTranscript(programme.currentTime);
  });
  programme.addEventListener("timeupdate", () => {
    if (episode && !programme.paused) checkAtPlayhead();
  });
  programme.addEventListener("ended", () => {
    if (!listening() || stage !== "podcast" || checkAtPlayhead()) return;
    savePlayhead();
    if (state.position < programme.duration - .28) {
      programme.currentTime = state.position;
      playback.reportError("Resume playback to finish this listen.");
      return;
    }
    if (state.phase === "first") state = { phase: "ready", position: opening.start, answered: 0, speed: state.speed };
    else if (state.answered === episode.checks.length) state.phase = "done";
    saveProgress();
    paintPlayer();
    paintListeningStatus();
    renderQuestion();
    byId("start-reading").focus();
  });
  function paintListeningStatus() {
    byId("player-status").textContent = episode.pending ? "本集材料准备好后会在这里继续。" :
      state.phase === "done" ? "Two listens and five quick checks complete." :
      state.phase === "ready" ? "First listen complete. Start the second listen with Chinese." :
      state.phase === "second" ? "Quick checks " + state.answered + " / " + episode.checks.length :
      "Listen twice to open the read-aloud questions.";
  }

  check.addEventListener("cancel", event => event.preventDefault());
  check.addEventListener("click", event => {
    const choice = event.target.closest("[data-episode-choice]");
    if (!choice || !check.open || choice.disabled) return;
    const correct = Number(choice.dataset.episodeChoice) === episode.checks[state.answered].answer;
    const result = correct ? "correct" : "incorrect";
    for (const item of check.querySelectorAll("[data-episode-choice]")) {
      item.removeAttribute("data-result");
      item.disabled = correct;
    }
    choice.dataset.result = result;
    const feedback = byId("episode-checkpoint-feedback");
    feedback.innerHTML = correct ? '<span lang="en">Correct.</span><span lang="zh-Hans">答对了，继续播放。</span>' :
      '<span lang="en">Try again.</span><span lang="zh-Hans">再试一次。</span>';
    feedbackTone.pause();
    feedbackTone.src = sounds[result];
    void feedbackTone.play().catch(() => {});
    if (!correct) return;
    state.answered += 1;
    saveProgress();
    paintListeningStatus();
    checkResume = window.setTimeout(() => {
      check.close();
      if (stage === "podcast") playback.play();
    }, 525);
  });

  function openRecordings() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("Unavailable"));
        return;
      }
      const request = indexedDB.open("unlock-morning-recordings-v1", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("clips", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  const database = openRecordings().catch(() => null);

  async function loadEpisodeRecordings() {
    const scope = episodeRun();
    const prefix = "morning-podcast/" + scope + "/q";
    const legacyScope = legacyEpisodeRun();
    const legacyPrefix = "morning-podcast/" + legacyScope + "/q";
    const db = await database;
    if (!db || !episode || episodeRun() !== scope) return;
    try {
      const store = db.transaction("clips", "readonly").objectStore("clips");
      for (const source of new Set([prefix, legacyPrefix])) {
        const request = store.getAll(IDBKeyRange.bound(source, source + "\uffff"));
        request.onsuccess = () => {
          if (!episode || episodeRun() !== scope) return;
          for (const item of request.result) {
            const id = source === legacyPrefix && legacyPrefix !== prefix ? item.id.replace(legacyPrefix, prefix) : item.id;
            if (!voiceClips.has(id)) voiceClips.set(id, { ...item, id });
          }
          if (!readingBusy()) renderQuestion();
        };
      }
    } catch {}
  }

  async function keepRecording(item) {
    voiceClips.set(item.id, item);
    const db = await database;
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const tx = db.transaction("clips", "readwrite");
        tx.objectStore("clips").put(item);
        tx.oncomplete = () => resolve(true);
        tx.onabort = tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function pendingDraft(index = question) {
    const draft = voiceClips.get(draftKey(index));
    return draft && draft.draftToken !== voiceClips.get(clipKey(index))?.draftToken ? draft : null;
  }

  function firstUnfinished() {
    return episode.readings.findIndex((_, index) => !recorded(index) || pendingDraft(index));
  }

  function readingMaterial() {
    if (!material) material = readAloud.make(episode);
    return material;
  }

  function readingPassage(index) {
    const clip = pendingDraft(index) || voiceClips.get(clipKey(index));
    if (clip && clip.passageVersion !== passageVersion) {
      if (!readingMaterial().legacy) readingMaterial().legacy = episode.readings.map((_, i) => readAloud.legacyPassage(episode, i));
      return readingMaterial().legacy[index];
    }
    return readingMaterial().readings[index];
  }

  function updateAnswerSheet() {
    const saved = episode.readings.map((_, index) => voiceClips.get(clipKey(index)));
    const ready = readBriefSeen && !readingBusy() && saved.length &&
      saved.every((clip, index) => clip?.blob?.size && !pendingDraft(index));
    if (!ready) { answerSheet.clear(); return; }

    const worksheet = { id: episode.id, code: "MORNING_READ_ALOUD", round, scope: { round } };
    const title = "早读朗读 " + episode.title + " 第 " + round + " 轮";
    const student = previewScope ? { ...learner.student, name: "Developer Preview" } : learner.student;
    const completedAt = saved.map(clip => clip.savedAt).filter(Boolean).sort().at(-1);
    const prefix = worksheet.id + "/" + round + "/Q";
    answerSheet.show(byId("reading-answer-sheet"), JSON.stringify([episodeRun(), saved.map(clip => clip.draftToken)]), async () => {
      const recordings = {};
      const questions = saved.map((clip, index) => {
        const number = index + 1;
        const id = prefix + number;
        const passage = readingPassage(index);
        recordings[id] = { id: clip.id, mime: clip.blob.type, durationMs: Math.round(clip.seconds * 1000),
          size: clip.blob.size, blob: clip.blob };
        return { id, number, type: "open", kind: "朗读", prompt: passage.text,
          instruction: passage.title, singleSubmission: true };
      });
      const revision = await window.UnlockWorkPackage.materialRevision(questions.map(({ prompt, instruction }) => [prompt, instruction]));
      return window.UnlockReport.prepare({ student, title, worksheet: { ...worksheet, revision }, sections: [{ name: "朗读", questions }],
        attempt: { completedAt, second: { time: completedAt, answers: {}, results: {}, recordings } } });
    });
  }

  function paintReadingNavigation() {
    const isBrief = !readBriefSeen;
    byId("reading").dataset.panel = isBrief ? "briefing" : "questions";
    byId("reading-brief").hidden = !isBrief;
    byId("reading-side").hidden = isBrief;
    byId("reading-meta").hidden = isBrief;
    byId("reading-content").hidden = isBrief;
    byId("reading-brief-dock").hidden = !isBrief;
    byId("reading-dock").hidden = isBrief;
    const done = episode.readings.filter((_, index) => recorded(index)).length;
    updateAnswerSheet();
    setAssignment("Answered", "已作答", done, episode.readings.length);
    byId("questions").replaceChildren(...episode.readings.map((_, index) => {
      const item = button(String(index + 1));
      item.className = "question-chip";
      item.dataset.question = index;
      item.setAttribute("aria-label", "Question " + (index + 1) + " 第 " + (index + 1) + " 题");
      if (index === question) item.setAttribute("aria-current", "step");
      item.classList.toggle("done", recorded(index));
      item.disabled = readingBusy();
      return item;
    }));
    controlLabel(byId("start-reading-q1"), "Start Q" + (question + 1), "进入第 " + (question + 1) + " 题");
  }

  function paintReadingComposer() {
    const saved = voiceClips.get(clipKey());
    const draft = pendingDraft();
    const busy = readingBusy();
    const atLast = question === episode.readings.length - 1;
    const allDone = firstUnfinished() === -1;
    const previous = byId("previous-reading");
    const next = byId("next-reading");
    previous.disabled = busy || question === 0;
    next.disabled = busy || (atLast && (!saved || Boolean(draft)));
    if (atLast && allDone) {
      if (lastEpisode()) controlLabel(next, "Start next round", "开始下一轮");
      else controlLabel(next, "Next episode", "下一集");
    } else if (atLast && saved && !draft) {
      controlLabel(next, "Continue reading", "继续朗读");
    } else {
      controlLabel(next, "Next", "下一题");
    }

    const status = byId("reading-status");
    const requesting = capture?.phase === "request";
    const stopping = capture?.phase === "saving";
    status.textContent = requesting ? "Waiting for microphone access." :
      stopping ? "Saving the voice draft." :
      capture ? "Recording" :
      savingReading ? "Saving your reading." :
      draft ? "Listen before saving." : saved ? "Your reading is saved." : "Read the passage aloud in English.";
    if (capture) controlLabel(recordButton, "Stop recording", "结束录音");
    else if (saved || draft) controlLabel(recordButton, "Record again", "重录");
    else controlLabel(recordButton, "Record reading", "录制朗读");
    recordButton.disabled = Boolean(requesting || stopping || savingReading);
    recordButton.classList.toggle("ui-primary", Boolean(capture) || (!saved && !draft));
    recordButton.classList.toggle("secondary", !capture && Boolean(saved || draft));
    byId("save-reading").hidden = busy || !draft;
    byId("recorded-download").hidden = busy || !saved || Boolean(draft);
    byId("draft-reading-playback").hidden = busy || !draft;
    byId("recorded-bar").hidden = busy || !(draft || saved);
    tabs.forEach(tab => { tab.disabled = busy; });
  }

  function renderReadingText(part) {
    const paragraph = byId("reading-text");
    paragraph.replaceChildren();
    readingWords = [];
    let end = 0;
    for (const [index, match] of readAloud.tokens(part.text).entries()) {
      paragraph.append(part.text.slice(end, match.index));
      const word = button(match[0]);
      word.className = "word";
      word.dataset.word = index;
      word.disabled = !part.words[index];
      word.setAttribute("aria-label", "Hear " + match[0]);
      paragraph.append(word);
      readingWords.push(word);
      end = match.index + match[0].length;
    }
    paragraph.append(part.text.slice(end));
  }

  function renderQuestion() {
    if (stage !== "reading" || state?.phase !== "done") return;
    const source = readingMaterial();
    byId("reading-setting").textContent = source.setting;
    byId("reading-focus").textContent = source.focus;
    byId("reading-brief-setting").textContent = source.setting;
    byId("reading-brief-focus").textContent = source.focus;
    paintReadingNavigation();
    if (!readBriefSeen) return;

    const current = readingPassage(question);
    byId("reading-step").textContent = "Q" + (question + 1) + " of " + episode.readings.length;
    byId("reading-subtitle").textContent = current.title;
    if (modelPart !== current) {
      stopModel();
      modelPart = current;
      const media = new URL(episode.audio, document.baseURI).href;
      if (model.src !== media) model.src = media;
      renderReadingText(current);
      const prior = byId("read-aloud-prior");
      prior.hidden = question === 0;
      prior.open = false;
      byId("read-aloud-prior-content").replaceChildren(...episode.readings.slice(0, question).map((_, index) => {
        const part = readingPassage(index);
        const paragraph = create("p", "");
        paragraph.append(create("strong", part.title), " " + part.text);
        return paragraph;
      }));
    }
    const finished = voiceClips.get(clipKey());
    const draft = pendingDraft();
    const clip = draft || finished;
    const translation = byId("reading-translation");
    translation.textContent = current.translation;
    translation.hidden = !finished || !current.translation;
    const bar = byId("recorded-bar");
    (draft ? byId("draft-reading-playback") : byId("saved-reading-playback")).append(bar);
    if (clip?.blob && playbackClip !== clip) {
      const previousUrl = clipUrl;
      clipUrl = URL.createObjectURL(clip.blob);
      recordedAudio.src = clipUrl;
      playbackClip = clip;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
    }
    const download = byId("recorded-download");
    if (finished && !draft) {
      const type = finished.blob.type;
      const suffix = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      download.href = clipUrl;
      download.download = episode.id + "-round-" + round + "-q" + (question + 1) + "." + suffix;
    } else {
      download.removeAttribute("href");
    }
    paintReadingComposer();
    paintRecording();
  }

  function focusReadingTitle() {
    byId(readBriefSeen ? "reading-title" : "reading-brief-title").focus({ preventScroll: true });
  }

  function selectQuestion(index) {
    if (readingBusy() || index < 0 || index >= episode.readings.length || index === question) return;
    question = index;
    stopModel();
    programme.pause();
    recordedAudio.pause();
    referenceOpen = false;
    renderQuestion();
    paintPlayer();
    rememberView();
    focusReadingTitle();
  }

  byId("questions").onclick = event => {
    const choice = event.target.closest("button[data-question]");
    if (choice) selectQuestion(Number(choice.dataset.question));
  };
  byId("start-reading-q1").onclick = () => {
    if (stage !== "reading" || readBriefSeen) return;
    readBriefSeen = true;
    rememberView();
    renderQuestion();
    focusReadingTitle();
  };
  byId("previous-reading").onclick = () => selectQuestion(question - 1);
  byId("next-reading").onclick = () => {
    if (readingBusy() || stage !== "reading" || !readBriefSeen) return;
    if (question < episode.readings.length - 1) {
      selectQuestion(question + 1);
    } else if (recorded(question) && !pendingDraft()) {
      const unfinished = firstUnfinished();
      if (unfinished < 0) advanceEpisode();
      else selectQuestion(unfinished);
    }
  };

  function paintModel() {
    const button = byId("model-play");
    const paragraphPlaying = modelRange?.kind === "paragraph" && !model.paused;
    controlLabel(button, paragraphPlaying ? "Pause" : "Listen to the paragraph", paragraphPlaying ? "暂停" : "听范读");
    button.setAttribute("aria-pressed", String(paragraphPlaying));
    let active = -1;
    if (modelRange && !model.paused && modelPart) {
      active = modelRange.word ?? indexAt(modelPart.words, model.currentTime, word => word[0]);
    }
    if (active !== activeReadingWord) {
      readingWords[activeReadingWord]?.classList.remove("reading-now");
      readingWords[active]?.classList.add("reading-now");
      activeReadingWord = active;
    }
  }

  function stopModel() {
    modelRange = null;
    cancelAnimationFrame(modelFrame);
    model.pause();
    paintModel();
  }

  function finishModel() {
    const startingAt = modelRange.start;
    stopModel();
    if (model.readyState >= 1) model.currentTime = startingAt;
  }

  function followModel() {
    if (!modelRange || model.paused) return;
    cancelAnimationFrame(modelFrame);
    if (!model.seeking && model.currentTime >= modelRange.end) {
      finishModel();
      return;
    }
    paintModel();
    modelFrame = requestAnimationFrame(followModel);
  }

  function listenToRange(range) {
    if (readingBusy() || stage !== "reading" || !readBriefSeen || !modelPart) return;
    programme.pause();
    recordedAudio.pause();
    if (range.kind === "paragraph" && modelRange?.kind === "paragraph") {
      if (!model.paused) {
        model.pause();
        return;
      }
    } else {
      model.pause();
      modelRange = range;
      model.currentTime = range.start;
    }
    const requested = modelRange;
    void model.play().catch(() => {
      if (modelRange !== requested) return;
      stopModel();
      byId("reading-status").textContent = "Select Play to listen again.";
    });
  }

  byId("model-play").onclick = () => {
    if (modelPart) listenToRange({ kind: "paragraph", start: modelPart.start, end: modelPart.end });
  };
  byId("reading-text").onclick = event => {
    const clicked = event.target.closest("button[data-word]");
    if (!clicked || !modelPart) return;
    const word = Number(clicked.dataset.word);
    const timing = modelPart.words[word];
    if (!timing) return;
    const start = Math.max(modelPart.start, timing[0] - .015);
    const end = Math.min(modelPart.end, Math.max(timing[1] + .025, start + .095));
    listenToRange({ kind: "word", start, end, word });
  };
  model.addEventListener("play", followModel);
  model.addEventListener("pause", paintModel);
  model.addEventListener("timeupdate", () => {
    if (modelRange && !model.seeking && model.currentTime >= modelRange.end) finishModel();
  });
  model.addEventListener("ended", stopModel);
  programme.addEventListener("play", stopModel);

  function paintRecording() {
    const seconds = Number.isFinite(recordedAudio.duration) ? recordedAudio.duration : playbackClip?.seconds || 0;
    const position = recordedAudio.currentTime;
    byId("recorded-meter").value = seconds > 0 ? Math.min(1, position / seconds) : 0;
    byId("recorded-time").textContent = clock(position || seconds);
    const button = byId("recorded-play");
    button.textContent = recordedAudio.paused ? "Play" : "Pause";
    button.setAttribute("aria-pressed", String(!recordedAudio.paused));
  }

  byId("recorded-play").onclick = () => {
    if (readingBusy() || !playbackClip || byId("recorded-bar").hidden) return;
    stopModel();
    programme.pause();
    if (recordedAudio.paused) {
      if (recordedAudio.ended) recordedAudio.currentTime = 0;
      void recordedAudio.play().catch(() => { byId("reading-status").textContent = "Select Play to listen again."; });
    } else recordedAudio.pause();
  };
  ["play","pause","ended","timeupdate","loadedmetadata"].forEach(eventName => {
    recordedAudio.addEventListener(eventName, paintRecording);
  });

  function preventRecordingLoss(event) {
    event.preventDefault();
    event.returnValue = "";
  }

  function updateRecordingControls() {
    paintReadingNavigation();
    paintReadingComposer();
    paintPlayer();
  }

  recordButton.onclick = async () => {
    if (stage !== "reading" || !readBriefSeen || savingReading) return;
    if (capture) {
      if (capture.phase === "active") {
        capture.phase = "saving";
        capture.stopped = performance.now();
        capture.recorder.stop();
        updateRecordingControls();
      }
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== "function") {
      byId("reading-status").textContent = "This page cannot use the microphone.";
      return;
    }
    programme.pause();
    stopModel();
    recordedAudio.pause();
    const job = {
      id: draftKey(question), passageVersion: modelPart === readingMaterial().readings[question] ? passageVersion : "legacy",
      phase: "request", recorder: null, stream: null, chunks: []
    };
    capture = job;
    window.addEventListener("beforeunload", preventRecordingLoss);
    updateRecordingControls();
    try {
      job.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      job.recorder = new MediaRecorder(job.stream);
      job.recorder.ondataavailable = event => {
        if (event.data.size) job.chunks.push(event.data);
      };
      job.recorder.onstop = async () => {
        job.stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(job.chunks, { type: job.recorder.mimeType });
        const seconds = ((job.stopped ?? performance.now()) - job.started) / 1000;
        if (blob.size) await keepRecording({
          id: job.id, blob, seconds, draftToken: crypto.randomUUID(), passageVersion: job.passageVersion
        });
        capture = null;
        window.removeEventListener("beforeunload", preventRecordingLoss);
        renderQuestion();
        paintPlayer();
        if (blob.size) byId("save-reading").focus({ preventScroll: true });
        else byId("reading-status").textContent = "No audio was recorded. Please try again.";
      };
      job.started = performance.now();
      job.phase = "active";
      job.recorder.start();
      updateRecordingControls();
    } catch {
      job.stream?.getTracks().forEach(track => track.stop());
      capture = null;
      window.removeEventListener("beforeunload", preventRecordingLoss);
      renderQuestion();
      paintPlayer();
      byId("reading-status").textContent = "Check microphone access and try again.";
    }
  };

  byId("save-reading").onclick = async () => {
    if (stage !== "reading" || readingBusy()) return;
    const draft = pendingDraft();
    if (!draft) return;
    savingReading = true;
    stopModel();
    recordedAudio.pause();
    updateRecordingControls();
    const persisted = await keepRecording({ ...draft, id: clipKey(), savedAt: new Date().toISOString() });
    savingReading = false;
    renderQuestion();
    paintPlayer();
    if (!persisted) byId("reading-status").textContent = "This reading is saved for the current page only.";
    if (!byId("next-reading").disabled) byId("next-reading").focus({ preventScroll: true });
  };

  function readAssignment() {
    const saved = readSaved(assignmentKey(), legacyScopePrefix() + viewKey);
    const index = episodes.findIndex(item => item.id === saved?.episodeId);
    if (index < 0 || !Number.isSafeInteger(saved.round) || saved.round < 1) return { round: 1, index: 0 };
    return { round: saved.round, index, stage: saved.stage, question: saved.question, readBriefSeen: saved.readBriefSeen };
  }

  function isAfter(assignment, round, index) {
    return assignment.round > round || (assignment.round === round && assignment.index > index);
  }

  function rememberView() {
    if (episodeRequest || !episode || (stage !== "podcast" && stage !== "reading")) return;
    if (!previewScope && isAfter(readAssignment(), round, episodeIndex())) return;
    writeSaved(assignmentKey(), { episodeId: episode.id, round, stage, question, readBriefSeen });
  }

  function selectStage(next) {
    if (next !== "reading") answerSheet.clear();
    if (readingBusy() || next === stage || (next === "reading" && state?.phase !== "done")) return;
    const previous = stage;
    if (next !== "podcast") cancelEpisodeRequest();
    if (previous === "podcast") {
      savePlayhead();
      programme.pause();
      window.clearTimeout(checkResume);
      if (check.open) check.close();
      feedbackTone.pause();
    }
    programme.pause();
    stopModel();
    recordedAudio.pause();
    referenceOpen = false;
    stage = next;
    const inPodcast = stage === "podcast" || stage === "reading";
    document.body.classList.toggle("morning-speaking", inPodcast);
    byId("student-masthead-label").hidden = inPodcast;
    byId("speaking-masthead-label").hidden = !inPodcast;
    byId("speaking-back").hidden = !inPodcast;
    byId("task-back").hidden = inPodcast;
    byId("assignment-context").hidden = inPodcast;
    byId("task-menu").hidden = stage !== null;
    byId("assignment-header").hidden = stage === null;
    byId("header-book").hidden = stage !== "spelling";
    byId("stages").hidden = !inPodcast;
    ["podcast", "reading", "spelling"].forEach(panel => { byId(panel).hidden = panel !== stage; });
    tabs.forEach(tab => {
      if (tab.dataset.section === stage) tab.setAttribute("aria-current", "step");
      else tab.removeAttribute("aria-current");
    });
    byId("episode-position").hidden = !inPodcast;
    byId("questions").hidden = stage !== "reading";
    byId("assignment-status").hidden = !inPodcast;
    byId("dock").hidden = !inPodcast;
    byId("podcast-dock").hidden = stage !== "podcast";
    byId("reading-dock").hidden = stage !== "reading";
    byId("reading-brief-dock").hidden = stage !== "reading";
    if (stage === "reading") renderQuestion();
    if (inPodcast) {
      prepareProgramme();
      paintPlayer();
    }
    else byId("practice-media").hidden = true;
    rememberView();
    window.dispatchEvent(new CustomEvent("morning-section", { detail: stage }));
    if (stage === null) byId("task-menu-title").focus({ preventScroll: true });
    if (inPodcast && (previous === null || previous === "spelling")) {
      byId("assignment-title").focus({ preventScroll: true });
    }
  }

  function showRecordingReminder() {
    byId("reading-status").textContent = "请先停止并保存录音，再返回任务选择。";
  }

  function openSavedPodcast(student = null) {
    if (stage === "podcast" || stage === "reading") return;
    const saved = readAssignment();
    void selectEpisode(episodes[saved.index], saved.round, () => {
      if (Number.isInteger(saved.question) && saved.question >= 0 && saved.question < episode.readings.length) {
        question = saved.question;
      }
      readBriefSeen = saved.readBriefSeen ?? (saved.stage === "reading");
      if (saved.stage === "reading" && state.phase === "done") selectStage("reading");
      if (episode.id === student?.episode?.id && round === student.round) {
        if (programme.readyState >= 1) programme.currentTime = Math.max(opening.start, Math.min(student.position, programme.duration));
        else restorePosition = student.position;
        if (stage === "reading" && student.referenceOpen) {
          referenceOpen = true;
          prepareProgramme();
          paintPlayer();
        }
      }
    });
  }


  function syncTask(student = null) {
    if (previewScope) return;
    if (location.hash === "#task-podcast") {
      openSavedPodcast(student);
      return;
    }
    if (readingBusy()) {
      location.hash = "#task-podcast";
      showRecordingReminder();
      return;
    }
    selectStage(location.hash === "#task-spelling" ? "spelling" : null);
  }

  function changePreviewScope(scope) {
    selectStage(null);
    previewScope = scope;
    episode = null;
    opening = { start: 0, cues: [] };
    state = null;
    clearEpisodeMedia();
    programme.removeAttribute("src");
    programme.load();
  }

  function enterPreview(scope) {
    studentPodcast = { episode, round, position: programme.currentTime, referenceOpen };
    changePreviewScope(scope);
  }

  function leavePreview() {
    const student = studentPodcast;
    studentPodcast = null;
    changePreviewScope("");
    syncTask(student);
  }

  function openPreviewEpisode(index, step) {
    const target = episodes[index];
    if (!previewScope || !target || target.pending) return;
    const quickCheck = /^check([1-5])$/.exec(step);
    const reading = /^q([1-5])$/.exec(step);
    const readingStage = Boolean(reading || step === "brief");
    const checkIndex = quickCheck ? Number(quickCheck[1]) - 1 : -1;
    selectStage(null);
    void selectEpisode(target, 1, () => {
      const point = episode.checks[checkIndex];
      state = {
        phase: readingStage ? "done" : point || step === "second" ? "second" : "first",
        position: point?.at ?? opening.start,
        answered: readingStage ? episode.checks.length : Math.max(0, checkIndex),
        speed: 1
      };
      question = reading ? Number(reading[1]) - 1 : 0;
      readBriefSeen = Boolean(reading);
      savedSecond = Math.floor(state.position);
      writeSaved(progressKey(), state);
      if (programme.readyState >= 1) programme.currentTime = state.position;
      else restorePosition = state.position;
      paintListeningStatus();
      paintPlayer();
      selectStage(readingStage ? "reading" : "podcast");
      if (readingStage) void loadEpisodeRecordings();
      if (point) {
        paintTranscript(Math.max(0, point.at - .025));
        renderCheckpoint(point);
        paintPlayer();
      }
    });
  }

  if (window.UnlockPracticeDeveloper.isAvailable()) {
    window.UnlockMorningPodcastPreview = {
      get scope() { return previewScope; },
      busy: () => readingBusy() || check.open,
      target: () => ({
        stage,
        episode: episodeRequest ? episodeIndex(episodeRequest.entry) : episode ? episodeIndex() : readAssignment().index,
        step: stage === "reading" ? (readBriefSeen ? "q" + (question + 1) : "brief") : state?.phase === "second" ? "second" : "first"
      }),
      enter: enterPreview,
      open: openPreviewEpisode,
      openSpelling: () => selectStage("spelling"),
      leave: leavePreview
    };
  }

  tabs.forEach(tab => { tab.onclick = () => selectStage(tab.dataset.section); });
  byId("start-reading").onclick = () => {
    if (episodeRequest || stage !== "podcast" || !episode || episode.pending) return;
    if (state.phase === "ready") {
      state = { phase: "second", position: opening.start, answered: 0, speed: state.speed };
      programme.load();
      transcript.scrollTop = 0;
      saveProgress();
      paintPlayer();
      paintListeningStatus();
      playback.play();
      return;
    }
    if (state.phase !== "done") return;
    question = 0;
    selectStage("reading");
    focusReadingTitle();
  };
  byId("show-podcast").onclick = () => {
    if (readingBusy()) return;
    referenceOpen = !referenceOpen;
    if (referenceOpen) prepareProgramme();
    else programme.pause();
    paintPlayer();
  };
  byId("replay-podcast-evidence").onclick = () => {
    if (readingBusy() || stage !== "reading") return;
    referenceOpen = true;
    prepareProgramme();
    paintPlayer();
    const reference = readingMaterial().reference;
    if (programme.readyState >= 1) playback.seek(reference.start);
    else restorePosition = reference.start;
    playback.play();
  };
  byId("task-menu").addEventListener("click", event => {
    const link = event.target.closest(".morning-task-link");
    if (!previewScope || !link) return;
    event.preventDefault();
    if (link.hash === "#task-podcast") openSavedPodcast();
    else selectStage("spelling");
  });
  function leaveTask(event) {
    if (readingBusy()) {
      event.preventDefault();
      showRecordingReminder();
    } else if (previewScope) {
      event.preventDefault();
      selectStage(null);
    }
  }
  byId("task-back").onclick = leaveTask;
  byId("speaking-back").onclick = leaveTask;
  byId("morning-workspace").onclick = event => {
    if (!readingBusy()) return;
    event.preventDefault();
    showRecordingReminder();
  };
  window.addEventListener("hashchange", () => syncTask());
  window.addEventListener("pagehide", () => {
    if (stage === "podcast") savePlayhead();
  });
  byId("task-menu").hidden = false;
  syncTask();
})();
