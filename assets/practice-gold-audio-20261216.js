"use strict";

(() => {
  const icons = {
    pause: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4h4v16H7zm6 0h4v16h-4z" fill="currentColor"/></svg>',
    play: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4l12 8-12 8z" fill="currentColor"/></svg>'
  };

  function time(seconds) {
    const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
  }

  function setFraction(track, value) {
    const fraction = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
    track.style.setProperty("--fraction", `${fraction * 100}%`);
  }

  function makeRail(media, onToggle, label, canSeek = () => true) {
    const rail = document.createElement("div");
    rail.className = "gold-audio-rail";
    rail.setAttribute("role", "group");
    rail.setAttribute("aria-label", label);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.dataset.goldTransport = "true";
    const elapsed = document.createElement("time");
    elapsed.dataset.goldTime = "elapsed";
    const track = document.createElement("span");
    track.className = "gold-audio-track";
    const seek = document.createElement("input");
    seek.type = "range";
    seek.min = "0";
    seek.step = "0.01";
    seek.setAttribute("aria-label", "Playback position");
    track.append(seek);
    const duration = document.createElement("time");
    duration.dataset.goldTime = "duration";
    rail.append(toggle, elapsed, track, duration);

    toggle.addEventListener("click", onToggle);
    seek.addEventListener("input", () => {
      if (!canSeek() || !Number.isFinite(media.duration) || media.duration <= 0) return;
      media.currentTime = Number(seek.value);
    });

    function update() {
      const total = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
      const current = Number.isFinite(media.currentTime) ? media.currentTime : 0;
      const isPlaying = !media.paused && !media.ended;
      const action = isPlaying ? "Pause" : "Play";
      toggle.innerHTML = icons[isPlaying ? "pause" : "play"];
      toggle.setAttribute("aria-label", `${action} ${label.toLowerCase()}`);
      toggle.title = toggle.getAttribute("aria-label");
      elapsed.textContent = time(current);
      duration.textContent = time(total);
      seek.max = String(total || 1);
      seek.value = String(Math.min(current, total || 0));
      seek.disabled = !canSeek() || !total;
      setFraction(track, total ? current / total : 0);
    }

    ["loadedmetadata", "durationchange", "timeupdate", "seeked", "play", "pause", "ended", "emptied"].forEach(event => media.addEventListener(event, update));
    update();
    return { rail, update };
  }

  function dressDock() {
    const dock = document.getElementById("listening-dock");
    const host = dock?.querySelector(".listen-range");
    const source = dock?.querySelector("[data-listen-play]");
    const media = document.getElementById("practice-listening-audio") || document.getElementById("programme") || dock?.querySelector("audio");
    if (!host || !source || !(media instanceof HTMLMediaElement) || host.dataset.goldRailMounted) return;

    host.dataset.goldRailMounted = "true";
    source.classList.add("gold-audio-source");
    const { rail, update } = makeRail(media, () => source.click(), media.id === "programme" ? "Podcast" : "Audio");
    const toggle = rail.querySelector("[data-gold-transport]");
    const updateAvailability = () => {
      toggle.disabled = source.disabled || source.getAttribute("aria-disabled") === "true";
      update();
    };
    host.prepend(rail);
    new MutationObserver(updateAvailability).observe(source, { attributes: true, attributeFilter: ["disabled", "hidden", "aria-disabled"] });
    updateAvailability();
  }

  let readingReview;

  function dressReadingFirstListen() {
    const host = document.querySelector(".reading-narration-timeline");
    const source = host?.querySelector(".reading-narration-button");
    const media = host?.querySelector("audio");
    if (!host || !source || !(media instanceof HTMLMediaElement) || host.dataset.goldRailMounted) return;

    host.dataset.goldRailMounted = "true";
    source.classList.add("gold-audio-source");
    // The initial full listen gate must remain sequential. Its rail reports
    // progress and supports pause and resume, while the position remains locked.
    const { rail, update } = makeRail(media, () => source.click(), "Passage", () => false);
    const toggle = rail.querySelector("[data-gold-transport]");
    const updateAvailability = () => {
      toggle.disabled = source.disabled || source.getAttribute("aria-disabled") === "true";
      update();
    };
    host.prepend(rail);
    new MutationObserver(updateAvailability).observe(source, { attributes: true, attributeFilter: ["disabled", "hidden", "aria-disabled"] });
    updateAvailability();
  }

  function dressReadingReview(useGold) {
    const speaker = document.querySelector(".reading-narration-speaker");
    const media = speaker?.nextElementSibling;
    const content = document.querySelector("#question-screen > .screen-content");
    if (readingReview && (!useGold || readingReview.media !== media || readingReview.content !== content || !readingReview.rail.isConnected)) {
      readingReview.controller.abort();
      readingReview.rail.remove();
      readingReview.speaker.classList.remove("gold-audio-source");
      readingReview = null;
    }
    if (!useGold || !speaker || !(media instanceof HTMLMediaElement) || !content || readingReview) return;

    const controller = new AbortController();
    speaker.classList.add("gold-audio-source");
    const review = makeRail(media, () => speaker.click(), "Passage playback");
    review.rail.classList.add("gold-reading-review");
    content.before(review.rail);
    ["loadedmetadata", "durationchange", "timeupdate", "seeked", "play", "pause", "ended", "emptied"].forEach(event => media.addEventListener(event, review.update, { signal: controller.signal }));
    readingReview = { content, controller, media, rail: review.rail, speaker };
  }

  function refresh() {
    dressDock();
    const useGoldForReading = !document.querySelector("#practice-surface.h3-reading-audio");
    if (useGoldForReading) dressReadingFirstListen();
    dressReadingReview(useGoldForReading);
  }

  const observer = new MutationObserver(refresh);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  refresh();
  window.UnlockGoldAudio = { refresh };
})();
