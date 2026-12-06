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
      const viewed = continuousCoverage();
      const edge = complete || preview ? video.duration : viewed;
      const position = Math.min(video.currentTime, edge);
      if (!Number.isFinite(position)) return;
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

    function restorePosition() {
      const duration = video.duration;
      through = Math.min(through, duration);
      const position = Math.min(nonnegative(saved?.position), complete || preview ? duration : through);
      if (position > 0) video.currentTime = position;
    }
    if (video.readyState >= 1) restorePosition();
    else video.addEventListener("loadedmetadata", restorePosition, {once:true});

    video.addEventListener("seeking", () => {
      if (!preview && !complete && video.currentTime > continuousCoverage() + gap) {
        rewindTo = through;
        resumeAfterRewind ||= !video.paused;
        video.pause();
        status.textContent = "请从当前进度继续看完第一遍。";
      }
    });
    video.addEventListener("seeked", () => {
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
      if (!video.paused && !video.seeking) status.textContent = "";
    });
    video.addEventListener("pause", () => remember(true));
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
    video.addEventListener("error", () => {
      status.textContent = "视频暂时无法播放，请重新打开后重试。";
    });
    window.addEventListener("pagehide", () => remember(true));
    return {
      selectPreviewCaptions(value) {
        if (!preview || !["english", "bilingual"].includes(value)) return;
        previewCaptions = value;
        renderCaptions();
      }
    };
  }

  window.mountP1Watch = mountWatch;
})();
