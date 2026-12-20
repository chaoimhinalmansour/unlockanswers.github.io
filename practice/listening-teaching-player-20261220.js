"use strict";

(function () {
  const { escapeHTML: esc } = window.UnlockRules;
  const ui = window.UnlockStudentUI;

  function clock(timeInSeconds) {
    const seconds = Number.isFinite(timeInSeconds) ? Math.floor(Math.max(0, timeInSeconds)) : 0;
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  }

  function bindPlayback(dock, audio, options = {}) {
    const playButton = dock.querySelector("[data-listen-play]");
    const back = dock.querySelector("[data-listen-back]");
    const range = dock.querySelector("[data-listen-range]");
    const time = dock.querySelector("[data-listen-time]");
    const speed = dock.querySelector("[data-listen-speed]");
    const warning = dock.querySelector("[data-listen-warning]");
    let bufferTimer = 0;
    let needsReload = false;
    const policy = () => options.policy?.() ?? {};
    const initialTime = () => {
      const value = options.startAt?.() ?? 0;
      return Number.isFinite(value) ? Math.max(0, value) : 0;
    };

    function render() {
      const start = initialTime();
      const duration = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - start) : 0;
      const hint = Math.max(0, (options.durationHint ?? 0) - start);
      const elapsed = Math.max(0, audio.currentTime - start);
      const { locked, replayAtEnd, rewindDisabled } = policy();
      range.disabled = Boolean(locked || !duration);
      range.max = String(duration || hint || 1);
      range.value = String(elapsed);
      if (audio.error && !duration) time.textContent = "";
      else if (!duration && audio.hasAttribute("src") && !hint) time.textContent = ui ? "Loading audio" : "正在载入音频";
      else time.textContent = clock(elapsed) + " / " + clock(duration || hint);
      playButton.disabled = Boolean(locked);
      back.disabled = Boolean(locked || rewindDisabled);
      const [english, chinese] = needsReload ? ["Retry Audio", "重试音频"] : !audio.paused ? ["Pause", "暂停"] :
        audio.ended && replayAtEnd ? ["Replay", "重播"] : ["Play", "播放"];
      if (ui) {
        if (playButton.querySelector(".ui-en")?.textContent !== english) ui.setLabel(playButton, english, chinese);
      } else {
        playButton.textContent = chinese;
      }
    }

    function setSpeed(value = Number(speed.value)) {
      speed.value = String(value);
      audio.defaultPlaybackRate = value;
      audio.playbackRate = value;
    }

    function clearError() {
      clearTimeout(bufferTimer);
      bufferTimer = 0;
      needsReload = false;
      warning.hidden = true;
    }

    function reportError(message) {
      warning.hidden = false;
      if (message) {
        if (ui) ui.setLabel(warning, message, "音频暂时无法播放，请重试。");
        else warning.textContent = message;
      }
    }

    function play() {
      const { locked, replayAtEnd } = policy();
      if (locked) return;
      const source = audio.getAttribute("src");
      const reload = Boolean(audio.error) || needsReload;
      clearError();
      if (reload) {
        options.rememberRetry?.();
        audio.load();
        setSpeed();
      }
      options.beforePlay?.();
      const start = initialTime();
      if (audio.currentTime < start || (audio.ended && replayAtEnd)) audio.currentTime = start;
      return audio.play().catch(error => {
        if (error.name !== "AbortError" && audio.getAttribute("src") === source) reportError();
      });
    }

    function seek(seconds) {
      const { locked, seekLimit } = policy();
      if (locked || !Number.isFinite(audio.duration)) return;
      const limit = Math.min(audio.duration, seekLimit ?? audio.duration);
      options.beforeSeek?.();
      audio.currentTime = Math.max(initialTime(), Math.min(limit, seconds));
      render();
    }

    playButton.addEventListener("click", () => {
      if (audio.paused || needsReload) play();
      else audio.pause();
    });
    range.addEventListener("input", () => seek(initialTime() + Number(range.value)));
    back.addEventListener("click", () => seek(audio.currentTime - 5));
    speed.addEventListener("change", () => {
      setSpeed();
      options.onSpeed?.(audio.playbackRate);
    });
    for (const type of ["loadedmetadata", "timeupdate", "seeked", "play", "pause", "ended"]) {
      audio.addEventListener(type, render);
    }
    if (options.rememberRetry) {
      function watchBuffer() {
        if (policy().locked || bufferTimer || audio.ended || (audio.paused && !audio.seeking)) return;
        bufferTimer = setTimeout(() => {
          bufferTimer = 0;
          if (policy().locked) return;
          needsReload = true;
          reportError("Audio is taking longer to load. Retry from this position.");
          render();
        },8000);
      }
      for (const type of ["waiting", "stalled", "seeking"]) audio.addEventListener(type,watchBuffer);
      for (const type of ["playing", "emptied", "ended"]) audio.addEventListener(type,() => {
        clearError();
        render();
      });
      audio.addEventListener("seeked", () => {
        if (audio.readyState >= 2) clearError();
        render();
      });
      audio.addEventListener("pause", () => {
        if (!audio.seeking && !needsReload) clearError();
      });
    }
    audio.addEventListener("error", () => {
      if (!audio.error || !audio.hasAttribute("src")) return;
      reportError();
      render();
    });

    return { render, setSpeed, clearError, reportError, play, seek };
  }

  window.UnlockPracticePlayback = { bind: bindPlayback, clock };

  const dock = document.getElementById("listening-dock");
  if (!dock || dock.hasAttribute("data-external-audio")) return;
  const player = document.getElementById("practice-listening-audio") || dock.querySelector("audio");
  const selector = dock.querySelector("[data-listen-track]");
  const picker = dock.querySelector(".candidate-tracks");
  const label = dock.querySelector("[data-listen-label]");
  const study = window.UnlockListeningStudy;
  const teacher = dock.dataset.listenStudyAccess === "direct";
  let questionId;
  let questionTracks = [];
  let learner = null;
  let unit = null;
  let worksheetKey;
  let tracks = [];
  let selected = "";
  let audioIndex = {};

  const playback = bindPlayback(dock, player, {
    beforePlay: () => study?.restartPassIfEnded(),
    beforeSeek: () => study?.restartPassIfEnded()
  });

  player.addEventListener("play",()=>{player.dataset.listeningPlay="yes"});
  player.addEventListener("pause",()=>{if(!player.error)player.dataset.listeningPlay="no"});
  const recover=()=>{
    const source=audioIndex[selected]?.file;
    if(source && player.error)window.UnlockListeningForms.backup(source,player,playback);
  };
  player.addEventListener("error",recover);
  let slow;
  player.addEventListener("loadstart",()=>{
    clearTimeout(slow);
    const track=audioIndex[selected];
    if(track&&window.UnlockListeningForms.has(track.file)){
      slow=setTimeout(()=>{if(!player.readyState&&track===audioIndex[selected])window.UnlockListeningForms.backup(track.file,player,playback)},9000);
    }
  });
  function selectTrack(id) {
    const track = audioIndex[id];
    if (!track) return;
    label.textContent = track.label;
    selector.value = id;
    if (id !== selected) {
      const source = window.UnlockListeningForms.url(track.file);
      if (!selected || player.getAttribute("src") !== source) {
        player.pause();
        playback.clearError();
        player.dataset.listeningPlay = "no";
        player.src = source;
        playback.setSpeed();
        playback.render();
      }
      selected = id;
    }
    study?.update(learner, unit, track.file);
  }

  function offerTracks(offered, preferred = selected) {
    if (offered.join("|") !== tracks.join("|")) {
      tracks = offered;
      selector.innerHTML = tracks.map(id =>
        '<option value="' + esc(id) + '">' + esc(audioIndex[id].label) + "</option>").join("");
      picker.hidden = tracks.length < 2;
    }
    if (tracks.length) selectTrack(tracks.includes(preferred) ? preferred : tracks[0]);
  }

  function setEvidence(recordings) {
    if (!teacher || !study?.setEvidence) return;
    if (!recordings.length) {
      study.setEvidence([]);
      offerTracks(questionTracks);
      return;
    }
    const available = [...new Set([...questionTracks, ...Object.keys(audioIndex)])];
    const targets = recordings.map(recording => available.find(id => audioIndex[id].file === recording.file))
      .filter(Boolean);
    const preferred = targets.includes(selected) ? selected : targets[0];
    offerTracks([...new Set([...questionTracks, ...targets])], preferred);
    study.setEvidence(recordings);
  }

  function releaseTrack() {
    if (player.hasAttribute("src")) {
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
    selected = "";
    tracks = [];
    playback.clearError();
  }

  function update(worksheet, question, student) {
    if (teacher && questionId !== question?.id) {
      questionId = question?.id;
      study?.setEvidence?.([]);
    }
    learner = student;
    unit = worksheet?.unit;
    questionTracks = worksheet ? question?.audio || [] : [];
    dock.hidden = !questionTracks.length;
    if (worksheetKey !== worksheet?.key || !questionTracks.length) {
      releaseTrack();
      worksheetKey = worksheet?.key;
      study?.update(null);
    }
    if (!questionTracks.length) return;
    audioIndex = worksheet.unit.audio;
    offerTracks(questionTracks);
  }

  window.UnlockListening = { update, setEvidence, player };
})();
