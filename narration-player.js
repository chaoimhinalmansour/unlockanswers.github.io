"use strict";

const voiceTrack = document.getElementById("voice-track");
const listen = document.getElementById("listen");
const playLabel = document.getElementById("play-label");
const playLabelZh = document.getElementById("play-label-zh");
const progress = document.getElementById("progress");
const clock = document.getElementById("clock");
const cueList = JSON.parse(document.getElementById("voice-cues").textContent).cues;
const scriptLines = document.getElementById("script-lines");
const dock = document.querySelector(".audio-dock");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

let active = null;
let activeScript = null;
let lastPanel = null;
let frame = null;
let engaged = false;
let lastProgressUpdate = -1;
let lastClock = "";
let bufferTimer = 0;
let needsRetry = false;
let restoreTime = null;
let lastPlayedTime = 0;

function clearBufferTimer() {
  clearTimeout(bufferTimer);
  bufferTimer = 0;
}

function showRetry() {
  clearBufferTimer();
  needsRetry = true;
  setButton("Try Again", "重试播放");
}

function waitForNarration() {
  if (!engaged || bufferTimer || voiceTrack.ended || (voiceTrack.paused && !voiceTrack.seeking)) return;
  bufferTimer = setTimeout(showRetry,8000);
}


function formatTime(seconds) {
  const total = Math.floor(Number.isFinite(seconds) ? seconds : 0);
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}

function updateControls() {
  const duration = String(Number.isFinite(voiceTrack.duration) ? voiceTrack.duration : 1);
  const time = voiceTrack.currentTime;
  if (progress.max !== duration) progress.max = duration;
  if (Math.abs(time - lastProgressUpdate) >= .08 || voiceTrack.paused) {
    progress.value = time;
    lastProgressUpdate = time;
  }
  const nextClock = formatTime(time) + " / " + formatTime(voiceTrack.duration);
  if (lastClock !== nextClock) {
    clock.textContent = nextClock;
    lastClock = nextClock;
  }
}

function alignScript(line) {
  const viewport = scriptLines.getBoundingClientRect();
  const row = line.getBoundingClientRect();
  const offset = Math.max(0, viewport.height - row.height) * 0.4;
  scriptLines.scrollTop += row.top - viewport.top - offset;
}

function renderHighlight(follow) {
  const time = voiceTrack.currentTime;
  const cue = engaged ? cueList.find(item => time >= item.start && time < item.end) : null;
  const target = cue ? document.getElementById(cue.id) : null;
  if (active !== target) {
    active?.classList.remove("speaking");
    active?.removeAttribute("aria-current");
    active = target;
    if (active) {
      active.classList.add("speaking");
      active.setAttribute("aria-current", "true");
    }
    document.body.dataset.activeCue = cue?.id ?? "";
  }
  const scriptTarget = cue ? document.getElementById("script-" + cue.id) : null;
  if (activeScript !== scriptTarget) {
    activeScript?.classList.remove("active");
    activeScript?.removeAttribute("aria-current");
    activeScript = scriptTarget;
    if (activeScript) {
      activeScript.classList.add("active");
      activeScript.setAttribute("aria-current", "true");
      alignScript(activeScript);
    }
  }
  if (cue && follow && cue.panel !== lastPanel) {
    window.UnlockP1ComicImages?.preparePanel(cue.panel);
    document.getElementById("panel-" + cue.panel).scrollIntoView({
      block: "center",
      behavior: reduceMotion.matches ? "instant" : "smooth"
    });
    lastPanel = cue.panel;
  }
  updateControls();
}

function playbackFrame() {
  renderHighlight(true);
  if (!voiceTrack.paused) frame = requestAnimationFrame(playbackFrame);
}

function setButton(english, chinese) {
  playLabel.textContent = english;
  playLabelZh.textContent = chinese;
}

listen.addEventListener("click", async () => {
  if (!needsRetry && !voiceTrack.paused) {
    voiceTrack.pause();
    return;
  }
  if (needsRetry || voiceTrack.error) {
    restoreTime = voiceTrack.seeking && !voiceTrack.error ? voiceTrack.currentTime : lastPlayedTime;
    needsRetry = false;
    voiceTrack.load();
  } else if (voiceTrack.ended) {
    voiceTrack.currentTime = 0;
    lastPanel = null;
  }
  engaged = true;
  try {
    await voiceTrack.play();
  } catch {
    showRetry();
    listen.focus();
  }
});

progress.addEventListener("input", () => {
  if (!Number.isFinite(voiceTrack.duration)) return;
  engaged = true;
  voiceTrack.currentTime = Number(progress.value);
  renderHighlight(false);
});

voiceTrack.addEventListener("loadedmetadata", () => {
  if (restoreTime !== null) {
    if (restoreTime > 0) voiceTrack.currentTime = Math.min(voiceTrack.duration,restoreTime);
    restoreTime = null;
  }
  updateControls();
});
for (const type of ["waiting", "stalled", "seeking"]) voiceTrack.addEventListener(type,waitForNarration);
voiceTrack.addEventListener("error", showRetry);
voiceTrack.addEventListener("playing", () => {
  clearBufferTimer();
  needsRetry = false;
  setButton("Pause","暂停");
});
voiceTrack.addEventListener("timeupdate", () => {
  if (!voiceTrack.seeking && restoreTime === null && !voiceTrack.error) lastPlayedTime = voiceTrack.currentTime;
  renderHighlight(!voiceTrack.paused);
});
voiceTrack.addEventListener("seeked", () => {
  if (voiceTrack.readyState >= 2) clearBufferTimer();
  renderHighlight(!voiceTrack.paused);
});
voiceTrack.addEventListener("play", () => {
  engaged = true;
  setButton("Pause", "暂停");
  cancelAnimationFrame(frame);
  playbackFrame();
});
voiceTrack.addEventListener("pause", () => {
  cancelAnimationFrame(frame);
  if (!voiceTrack.seeking) clearBufferTimer();
  if (!needsRetry) setButton(voiceTrack.ended ? "Play again" : "Resume", voiceTrack.ended ? "再听一遍" : "继续听漫画");
  renderHighlight(false);
});
voiceTrack.addEventListener("ended", () => {
  engaged = false;
  lastPanel = null;
  setButton("Play again", "再听一遍");
  renderHighlight(false);
});
updateControls();

function updateDockHeight() {
  if (dock.offsetHeight > 0) {
    document.documentElement.style.setProperty("--dock-height", dock.offsetHeight + "px");
  }
}
updateDockHeight();
new ResizeObserver(updateDockHeight).observe(dock);

const spokenPanels = [...document.querySelectorAll(".spoken-frame")];
let pendingSpeechPaint = 0;

function drawSpeechBubbles(panel) {
  const canvas = panel.querySelector(".bubble-outlines");
  const art = panel.querySelector(".art");
  const canvasRect = canvas.getBoundingClientRect();
  const artRect = art.getBoundingClientRect();
  if (canvasRect.width < 1 || canvasRect.height < 1) return;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const pixelWidth = Math.round(canvasRect.width * dpr);
  const pixelHeight = Math.round(canvasRect.height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

  const ctx = canvas.getContext("2d");
  ctx.setTransform(pixelWidth / canvasRect.width, 0, 0, pixelHeight / canvasRect.height, 0, 0);
  ctx.clearRect(0, 0, canvasRect.width, canvasRect.height);
  ctx.lineJoin = "round";

  for (const bubble of panel.querySelectorAll(".speech-deck .bubble")) {
    const box = bubble.getBoundingClientRect();
    const style = getComputedStyle(bubble);
    const border = parseFloat(style.borderBottomWidth);
    const inset = border / 2;
    const left = box.left - canvasRect.left + inset;
    const right = box.right - canvasRect.left - inset;
    const top = box.top - canvasRect.top + inset;
    const bottom = box.bottom - canvasRect.top - inset;
    const radius = Math.min(parseFloat(style.borderBottomLeftRadius) - inset, (right - left) / 2, (bottom - top) / 2);
    const face = {
      x: artRect.left - canvasRect.left + Number(bubble.dataset.mouthX) * artRect.width,
      y: artRect.top - canvasRect.top + Number(bubble.dataset.mouthY) * artRect.height
    };
    const half = Math.min(canvasRect.width < 205 ? 5.5 : 7, (right - left) / 2 - radius);
    const bias = Math.min(9, box.width * 0.065) * (face.x < canvasRect.width / 2 ? 1 : -1);
    const x = Math.max(left + radius + half, Math.min(face.x + bias, right - radius - half));
    const base = { x, y: bottom };
    const dx = face.x - base.x;
    const dy = face.y - base.y;
    const length = Math.hypot(dx, dy);
    const reach = Math.min(canvasRect.width < 205 ? 18 : 23, length * 0.45, length - 18);

    const outline = new Path2D();
    outline.moveTo(left + radius, top);
    outline.arcTo(right, top, right, bottom, radius);
    outline.arcTo(right, bottom, left, bottom, radius);
    // Trace around the tail before continuing the lower edge, leaving its opening clear.
    if (half >= 3 && dy > 0 && reach >= 5) {
      const stepX = dx * reach / length;
      const stepY = dy * reach / length;
      const tip = { x: base.x + stepX, y: base.y + stepY };
      outline.lineTo(base.x + half, bottom);
      outline.quadraticCurveTo(base.x + half * 0.33 + stepX * 0.34, bottom + stepY * 0.44, tip.x, tip.y);
      outline.quadraticCurveTo(base.x - half * 0.45 + stepX * 0.37, bottom + stepY * 0.69, base.x - half, bottom);
      bubble.dataset.pointer = JSON.stringify({ base, tip, face });
    } else {
      bubble.removeAttribute("data-pointer");
    }
    outline.arcTo(left, bottom, left, top, radius);
    outline.arcTo(left, top, right, top, radius);
    outline.closePath();

    ctx.fillStyle = style.getPropertyValue("--bubble-paper").trim();
    ctx.fill(outline);
    if (bubble.classList.contains("speaking")) {
      ctx.save();
      ctx.clip(outline);
      ctx.strokeStyle = "#aa5a21";
      ctx.lineWidth = border + 4;
      ctx.stroke(outline);
      ctx.restore();
    }
    ctx.strokeStyle = "#292620";
    ctx.lineWidth = border;
    ctx.stroke(outline);
  }
}

function scheduleSpeechPaint() {
  if (pendingSpeechPaint) return;
  pendingSpeechPaint = requestAnimationFrame(() => {
    pendingSpeechPaint = 0;
    spokenPanels.forEach(drawSpeechBubbles);
  });
}

const speechGeometry = new ResizeObserver(scheduleSpeechPaint);
spokenPanels.forEach(panel => speechGeometry.observe(panel));
new MutationObserver(scheduleSpeechPaint).observe(document.body, {
  attributes: true, attributeFilter: ["data-active-cue"]
});
document.fonts.ready.then(scheduleSpeechPaint);
scheduleSpeechPaint();
