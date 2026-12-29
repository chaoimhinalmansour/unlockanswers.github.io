"use strict";

function createCallMotion(canvas, stage, audio) {
  const context = canvas.getContext("2d");
  const panel = stage.closest("#chat-panel");
  const base = new Image();
  const actions = new Image();
  const sheet = new Image();
  let caller = null;
  const sheetPoses = ["greeting", "speaking", "resting", "listening", "wave", "emphasis", "blink", "acknowledge"];
  const poses = {
    greeting: [base, 0, 0], speaking: [base, 1, 0], resting: [base, 0, 1], listening: [base, 1, 1],
    wave: [actions, 0, 0], emphasis: [actions, 1, 0], blink: [actions, 0, 1], acknowledge: [actions, 1, 1]
  };
  const closures = {};
  const profiles = new Map();
  const samplesPerSecond = 50;
  let profile;
  let mode = "listening";
  let entrance = 0;
  let frameId = 0;
  let voice = 0;
  let mouth = 1;
  let mouthUpdated = 0;
  let paintedPose = "";
  let paintedMouth = 0;

  function spriteCell(pose) {
    const index = sheetPoses.indexOf(pose);
    const [source, column, row] = caller?.sheet ? [sheet, index % 4, Math.floor(index / 4)] : poses[pose];
    const width = source.naturalWidth / (caller?.sheet ? 4 : 2);
    const height = source.naturalHeight / 2;
    return { source, x: column * width, y: row * height, width, height };
  }

  function feather(context, width, height) {
    context.globalCompositeOperation = "destination-in";
    context.save();
    context.translate(width / 2, height / 2);
    context.scale(width / 2, height / 2);
    const blend = context.createRadialGradient(0, 0, .64, 0, 0, 1);
    blend.addColorStop(0, "#fff");
    blend.addColorStop(1, "transparent");
    context.fillStyle = blend;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }

  function buildClosure(pose, region) {
    const { x: left, y: top, width, height } = region;
    const patch = document.createElement("canvas");
    patch.width = width;
    patch.height = height;
    const output = patch.getContext("2d");
    if (pose === "speaking") {
      const cell = spriteCell("resting");
      const [closedLeft, closedTop] = caller?.closedOrigin || [left, top];
      output.drawImage(cell.source, cell.x + closedLeft, cell.y + closedTop, width, height, 0, 0, width, height);
    } else {
      const cell = spriteCell(pose);
      const topOfMouth = 13;
      const bottomOfMouth = 34;
      const closedTop = 21;
      const closedBottom = 26;
      const bands = [
        [0, topOfMouth, 0, closedTop],
        [topOfMouth, bottomOfMouth, closedTop, closedBottom],
        [bottomOfMouth, height, closedBottom, height]
      ];
      for (const [from, to, start, end] of bands) {
        output.drawImage(cell.source, cell.x + left, cell.y + top + from, width, to - from, 0, start, width, end - start);
      }
    }
    feather(output, width, height);
    closures[pose] = { patch, ...region };
  }

  base.addEventListener("load", () => {
    if (caller?.sheet) return;
    buildClosure("speaking", { x: 293, y: 181, width: 65, height: 44 });
    paint(mode);
  });
  actions.addEventListener("load", () => {
    if (caller?.sheet) return;
    buildClosure("emphasis", { x: 289, y: 176, width: 66, height: 46 });
  });
  sheet.addEventListener("load", () => {
    if (!caller?.sheet) return;
    for (const [pose, [x, y, width, height]] of Object.entries(caller.mouths)) {
      buildClosure(pose, { x, y, width, height });
    }
    paint(idlePose(0));
  });


  function paint(pose, closure = 0) {
    if (!context || !(caller?.sheet ? sheet.naturalWidth : base.naturalWidth)) return;
    if (!spriteCell(pose).width) {
      pose = pose === "emphasis" ? "speaking" : pose === "wave" ? "greeting" : "listening";
    }
    const patch = closures[pose];
    if (!patch) closure = 0;
    if (paintedPose === pose && paintedMouth === closure) return;
    const cell = spriteCell(pose);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(cell.source, cell.x, cell.y, cell.width, cell.height, 0, 0, canvas.width, canvas.height);
    if (patch && closure) {
      const sx = canvas.width / cell.width;
      const sy = canvas.height / cell.height;
      context.globalAlpha = closure;
      context.drawImage(patch.patch, patch.x * sx, patch.y * sy, patch.width * sx, patch.height * sy);
      context.globalAlpha = 1;
    }
    paintedPose = pose;
    paintedMouth = closure;
    canvas.dataset.pose = pose;
    canvas.dataset.mouth = patch ? closure === 1 ? "closed" : closure === 0 ? "open" : "soft" : "rest";
  }

  function chooseEmphasis(energy, peak) {
    const length = energy.length / samplesPerSecond;
    if (length < 2.65) return Infinity;
    const aim = length * .57;
    const from = Math.ceil(Math.max(1.1, length * .34) * samplesPerSecond);
    const to = Math.floor(Math.min(length - .87, length * .75) * samplesPerSecond);
    const low = peak * .12;
    let chosen = -1;
    let bestScore = 0;
    for (let i = from; i < to; i++) {
      if (energy[i] < peak * .23) continue;
      let pause = 0;
      for (let j = i - 1; j >= Math.max(0, i - 26) && energy[j] < low; j--) pause++;
      if (pause < 4) continue;
      const score = pause / samplesPerSecond - Math.abs(i / samplesPerSecond - aim) * .21;
      if (score > bestScore) {
        chosen = i;
        bestScore = score;
      }
    }
    return chosen >= 0 ? chosen / samplesPerSecond : Math.min(length - .87, aim);
  }

  async function decode(source) {
    if (!window.OfflineAudioContext) return null;
    const response = await fetch(source);
    if (!response.ok) return null;
    const decoder = new OfflineAudioContext(1, 1, 24000);
    const waveform = await decoder.decodeAudioData(await response.arrayBuffer());
    const samples = waveform.getChannelData(0);
    const width = Math.round(waveform.sampleRate / samplesPerSecond);
    const energy = [];
    for (let start = 0; start < samples.length; start += width) {
      const end = Math.min(start + width, samples.length);
      let total = 0;
      for (let i = start; i < end; i++) total += samples[i] * samples[i];
      energy.push(Math.sqrt(total / (end - start)));
    }
    const peak = Math.max(.045, ...energy);
    return {
      emphasisAt: chooseEmphasis(energy, peak),
      energy: energy.map(value => Math.min(1, Math.max(0, (value / peak - .075) * 1.35)))
    };
  }

  function idlePose(elapsed) {
    if (mode === "greeting") return elapsed < 1.18 ? "wave" : "greeting";
    if (mode === "acknowledge" && elapsed < .83) return "acknowledge";
    if (mode === "resting") return "resting";
    const cycle = (elapsed + 1.2) % 5.1;
    return cycle < .15 ? "blink" : "listening";
  }

  function animate(now) {
    frameId = 0;
    if (panel.hidden) return;
    const elapsed = (now - entrance) / 1000;
    const talking = mode === "speaking" && !audio.paused && !audio.ended;
    const time = audio.currentTime;
    const strength = talking ? profile?.energy[Math.floor(time * samplesPerSecond)] ?? 0 : 0;
    voice += (strength - voice) * .16;
    if (talking && now - mouthUpdated >= 67) {
      mouth = voice < .12 ? 1 : voice < .33 ? .45 : 0;
      mouthUpdated = now;
    }

    const pose = talking
      ? (time >= (profile?.emphasisAt ?? Infinity) ? "emphasis" : "speaking")
      : idlePose(elapsed);
    paint(pose, talking ? mouth : 0);

    const breath = Math.sin(elapsed * 1.66) * .8;
    const sway = talking ? Math.sin(time * 2.7) * .65 * (.45 + voice)
      : (pose === "wave" ? Math.sin(elapsed * 7) * 1.45 : Math.sin(elapsed * 1.12) * .46);
    stage.style.setProperty("--voice", (Math.round(voice * 20) / 20).toFixed(2));
    stage.style.setProperty("--caller-rise", (breath - voice * 1.3).toFixed(2) + "px");
    stage.style.setProperty("--caller-sway", sway.toFixed(2) + "deg");
    frameId = requestAnimationFrame(animate);
  }

  function queue() {
    if (!frameId) frameId = requestAnimationFrame(animate);
  }

  return {
    setCaller(profile) {
      if (!profile.sheet) {
        if (!base.hasAttribute("src")) {
          base.src = "speaking/edition-20261216/characters/mia.png";
          actions.src = "speaking/edition-20261216/characters/actions.png";
        }
        return;
      }
      if(caller===profile && sheet.getAttribute("src")===profile.sheet) return;
      caller = profile;
      paintedPose = "";
      context.clearRect(0, 0, canvas.width, canvas.height);
      sheet.src = profile.sheet;
    },
    start(source, restart) {
      if (!profiles.has(source)) profiles.set(source, { data: null, result: decode(source).catch(() => null) });
      const entry = profiles.get(source);
      profile = entry.data;
      mode = "speaking";
      if (restart) {
        entrance = performance.now();
        voice = 0;
        mouth = 1;
        mouthUpdated = 0;
      }
      void entry.result.then(data => {
        entry.data = data;
        if (audio.getAttribute("src") === source) profile = data;
      });
      queue();
    },
    show(pose) {
      mode = pose;
      entrance = performance.now();
      voice = 0;
      stage.style.setProperty("--voice", "0");
      paint(idlePose(0));
      queue();
    }
  };
}

