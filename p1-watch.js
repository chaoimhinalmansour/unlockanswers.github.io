"use strict";

(() => {
  function mountWatch({ video, mode, status, saved, update, unlock, preview = false }) {
    const gap = .24;
    const nonnegative = number => Number.isFinite(number) ? Math.max(0, number) : 0;
    let through = nonnegative(saved?.through);
    let complete = saved?.complete === true;
    let replay = complete && saved?.replay === true;
    let lastSavedSecond = -1;
    let previewCaptions;
    let rewindTo = null;
    let resumeAfterRewind = false;
    const source = video.querySelector("source");
    let prepared = Boolean(source?.hasAttribute("src"));
    let restoring = nonnegative(saved?.position);
    let lastPosition = restoring;
    let bufferTimer = 0;
    let issue = false;
    const retry = Object.assign(document.createElement("button"), {
      type:"button", className:"ui-action p1-media-retry", textContent:"重试视频", lang:"zh-CN", hidden:true
    });
    status.after(retry);
    const hasEnglishInVideo = video.hasAttribute("data-embedded-english");

    function continuousCoverage() {
      const ranges = video.played;
      for (let index = 0; index < ranges.length; index++) {
        if (ranges.start(index) > through + gap) break;
        through = Math.max(through, ranges.end(index));
      }
      return through;
    }

    function remember(force) {
      if (restoring !== null || video.seeking) return;
      const viewed = continuousCoverage();
      const edge = complete || preview ? video.duration : viewed;
      const position = Math.min(video.currentTime, edge);
      if (!Number.isFinite(position)) return;
      lastPosition = position;
      const second = Math.floor(position);
      if (force || second !== lastSavedSecond) {
        lastSavedSecond = second;
        update({ complete, replay, through, position });
      }
    }

    const track = typeof VTTCue === "function" ? video.addTextTrack("captions", "Subtitles") : null;
    function renderCaptions() {
      const bilingual = previewCaptions ? previewCaptions === "bilingual" : replay;
      const firstComplete = complete && !previewCaptions;
      window.UnlockStudentUI.setLabel(mode,
        bilingual ? "Replay" : firstComplete ? "First Viewing Complete" : "First Viewing",
        bilingual ? "中英双语字幕" : firstComplete ? "再播自动切为中英字幕" : "英文字幕");
      video.dataset.captionMode = bilingual ? "bilingual" : "english";
      if (!track) return;
      track.mode = "showing";
      for (const cue of [...track.cues]) track.removeCue(cue);
      if (hasEnglishInVideo && !bilingual) return;
      for (const cue of window.P1WatchCaptions) {
        const english = cue.text.trim();
        const text = hasEnglishInVideo ? cue.zh : bilingual ? english + "\n" + cue.zh : english;
        const caption = new VTTCue(cue.start, cue.end, text);
        if (hasEnglishInVideo) {
          caption.snapToLines = false;
          caption.line = 66;
        }
        track.addCue(caption);
      }
    }
    renderCaptions();
    if (track) video.textTracks.addEventListener("change", () => {
      if (track.mode !== "showing") track.mode = "showing";
    });

    function prepare() {
      if (prepared) return;
      const address = source?.dataset.src;
      if (!address) return;
      prepared = true;
      if (video.dataset.poster) video.poster = video.dataset.poster;
      video.preload = "metadata";
      source.src = address;
      video.load();
    }

    function clearStall() {
      clearTimeout(bufferTimer);
      bufferTimer = 0;
    }

    function clearRecovery() {
      clearStall();
      retry.hidden = true;
      if (issue) status.textContent = "";
      issue = false;
    }

    function showRecovery(message) {
      clearStall();
      issue = true;
      status.textContent = message;
      retry.hidden = false;
    }

    function waitForVideo() {
      if (!prepared || bufferTimer || video.ended || (video.paused && !video.seeking)) return;
      bufferTimer = setTimeout(() => {
        bufferTimer = 0;
        showRecovery("视频缓冲时间较长，可以从当前位置重试。");
      }, 8000);
    }

    function restorePosition() {
      if (restoring === null || !Number.isFinite(video.duration)) return;
      through = Math.min(through, video.duration);
      const position = Math.min(restoring, complete || preview ? video.duration : through);
      restoring = null;
      lastPosition = position;
      if (position > 0.02) video.currentTime = position;
    }
    video.addEventListener("loadedmetadata", restorePosition);

    retry.addEventListener("click", () => {
      if (retry.hidden || !video.getClientRects().length) return;
      const wanted = rewindTo ?? (video.seeking && !video.error ? video.currentTime : lastPosition);
      restoring = nonnegative(wanted);
      rewindTo = null;
      resumeAfterRewind = false;
      clearRecovery();
      video.load();
      void video.play().catch(error => {
        if (error.name !== "AbortError") showRecovery("视频未能继续播放，请重试。");
      });
      waitForVideo();
    });

    source?.addEventListener("error", () => showRecovery("视频暂时无法播放，请重试。"));
    video.addEventListener("waiting", waitForVideo);
    video.addEventListener("stalled", waitForVideo);
    video.addEventListener("playing", clearRecovery);
    video.addEventListener("emptied", clearStall);


    video.addEventListener("seeking", () => {
      if (!preview && !complete && video.currentTime > continuousCoverage() + gap) {
        rewindTo = through;
        resumeAfterRewind ||= !video.paused;
        video.pause();
        status.textContent = "请从当前进度继续看完第一遍。";
        video.currentTime = rewindTo;
      }
      waitForVideo();
    });
    video.addEventListener("seeked", () => {
      if (video.readyState >= 2) clearRecovery();
      if (rewindTo === null) return;
      if (video.currentTime > rewindTo + gap) {
        video.currentTime = rewindTo;
        return;
      }
      rewindTo = null;
      const shouldResume = resumeAfterRewind && video.getClientRects().length > 0;
      resumeAfterRewind = false;
      if (shouldResume) void video.play().catch(() => {});
    });
    video.addEventListener("timeupdate", () => {
      remember(false);
      if (!issue && !video.paused && !video.seeking) status.textContent = "";
    });
    video.addEventListener("pause", () => {
      if (!video.seeking) clearStall();
      remember(true);
    });
    video.addEventListener("play", () => {
      if (rewindTo !== null) {
        resumeAfterRewind = true;
        video.pause();
        return;
      }
      if (complete && !replay) {
        replay = true;
        renderCaptions();
        remember(true);
      }
    });
    video.addEventListener("ended", () => {
      if (complete) {
        remember(true);
        return;
      }
      if (continuousCoverage() < video.duration - gap) {
        if (!preview) {
          video.currentTime = through;
          status.textContent = "请继续看完第一遍。";
        }
        return;
      }
      through = video.duration;
      complete = true;
      renderCaptions();
      remember(true);
      unlock();
    });
    video.addEventListener("error", () => showRecovery("视频暂时无法播放，请重试。"));
    window.addEventListener("pagehide", () => remember(true));
    return {
      prepare,
      selectPreviewCaptions(value) {
        if (!preview || !["english", "bilingual"].includes(value)) return;
        previewCaptions = value;
        renderCaptions();
      }
    };
  }

  window.mountP1Watch = mountWatch;
})();
