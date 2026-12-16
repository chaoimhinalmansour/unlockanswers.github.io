"use strict";

(() => {
  const selector = "#practice-surface.p1-practice #p1-media-pane #p1-video";

  function time(seconds) {
    const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  function label(button, state) {
    const playing = state === "pause";
    button.dataset.state = state;
    button.setAttribute("aria-label", playing ? "Pause video" : "Play video");
    button.title = playing ? "Pause video" : "Play video";
  }

  function mount(video) {
    const pane = video.closest("#p1-media-pane");
    if (!pane || pane.dataset.goldP1Ready) return;
    pane.dataset.goldP1Ready = "true";

    const frame = document.createElement("div");
    frame.className = "gold-p1-frame";
    video.before(frame);
    frame.append(video);

    const controls = document.createElement("div");
    controls.className = "gold-p1-controls";
    controls.setAttribute("aria-label", "Video playback controls");

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "gold-p1-toggle";

    const elapsed = document.createElement("time");
    elapsed.className = "gold-p1-time";
    elapsed.textContent = "0:00";

    const track = document.createElement("div");
    track.className = "gold-p1-track";
    const seek = document.createElement("input");
    seek.className = "gold-p1-seek";
    seek.type = "range";
    seek.min = "0";
    seek.max = "1";
    seek.step = "0.01";
    seek.value = "0";
    seek.disabled = true;
    seek.setAttribute("aria-label", "Video position");
    track.append(seek);

    const duration = document.createElement("time");
    duration.className = "gold-p1-time";
    duration.textContent = "0:00";

    const fullscreen = document.createElement("button");
    fullscreen.type = "button";
    fullscreen.className = "gold-p1-fullscreen";
    fullscreen.setAttribute("aria-label", "Full screen");
    fullscreen.title = "Full screen";

    controls.append(toggle, elapsed, track, duration, fullscreen);
    frame.append(controls);
    video.controls = false;

    function update() {
      const length = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const current = Number.isFinite(video.currentTime) ? Math.min(video.currentTime, length || video.currentTime) : 0;
      const percent = length ? Math.max(0, Math.min(100, current / length * 100)) : 0;
      elapsed.textContent = time(current);
      duration.textContent = time(length);
      seek.disabled = !length;
      seek.max = String(length || 1);
      seek.value = String(current);
      track.style.setProperty("--gold-progress", `${percent}%`);
      label(toggle, video.paused ? "play" : "pause");
      const isFullScreen = document.fullscreenElement === frame;
      fullscreen.setAttribute("aria-label", isFullScreen ? "Exit full screen" : "Full screen");
      fullscreen.title = isFullScreen ? "Exit full screen" : "Full screen";
    }

    toggle.addEventListener("click", () => {
      if (video.paused) void video.play().catch(() => {});
      else video.pause();
    });
    seek.addEventListener("input", () => {
      if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = Number(seek.value);
    });
    fullscreen.addEventListener("click", () => {
      if (document.fullscreenElement === frame) {
        void document.exitFullscreen().catch(() => {});
      } else if (frame.requestFullscreen) {
        void frame.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
      } else {
        video.webkitEnterFullscreen?.();
      }
    });
    for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "seeking", "seeked"]) {
      video.addEventListener(event, update);
    }
    document.addEventListener("fullscreenchange", update);
    update();
  }

  function refresh() {
    document.querySelectorAll(selector).forEach(mount);
  }

  new MutationObserver(refresh).observe(document.documentElement, { childList: true, subtree: true });
  refresh();
  window.UnlockGoldP1 = { refresh };
})();
