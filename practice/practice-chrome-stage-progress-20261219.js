"use strict";

(function () {
  const { escapeHTML: esc } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;


  const scriptDirectory = document.currentScript?.src ? new URL(".", document.currentScript.src) : null;
  const entry = scriptDirectory && location.pathname.startsWith(scriptDirectory.pathname)
    ? location.pathname.slice(scriptDirectory.pathname.length) : null;
  const studentControls = !document.currentScript?.hasAttribute("data-masthead-only") &&
    document.body?.classList.contains("student-practice") &&
    /^(?:index\.html|speaking\.html|preview-p1\.html|pe\/b\d{2}-u\d{2}\/(?:index\.html)?)?$/.test(entry);

  function studentControlStyle(relative, refresh = false) {
    const url = new URL(relative, scriptDirectory);
    const existing = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]'))
      .find(link => new URL(link.href).pathname === url.pathname);
    if (refresh) url.searchParams.set("v", "20261216-practice-controls");
    if (existing) {
      if (refresh && existing.href !== url.href) existing.href = url.href;
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url.href;
    document.head.append(link);
  }

  function mountStudentControls() {
    studentControlStyle("../assets/unlock-icons.css", true);
    if (entry === "speaking.html") studentControlStyle("speaking/speaking-content.css", true);
    studentControlStyle("../assets/practice-icon-controls-20261216.css");
    const controls = document.createElement("script");
    controls.src = new URL("../assets/practice-icon-controls-20261216.js", scriptDirectory).href;
    document.head.append(controls);
    const goldAsset = document.querySelector("#p1-video") ? "practice-gold-p1-20261216" : "practice-gold-audio-20261216";
    studentControlStyle("../assets/" + goldAsset + ".css");
    const goldPlayer = document.createElement("script");
    goldPlayer.src = new URL("../assets/" + goldAsset + ".js", scriptDirectory).href;
    document.head.append(goldPlayer);
  }

  function mountMasthead(header) {
    header.innerHTML = '<div class="masthead-inner">' +
      '<div class="brandline"><span class="ui-brand">UNLOCK</span><span class="section-label">' +
      label("Unit Practice", "单元练习") + '</span></div>' +
      '<div class="header-actions"><div id="practice-account"></div>' +
      '<nav class="site-links ui-site-nav" aria-label="Platform navigation 平台导航">' +
      '<a class="ui-nav" href="../index.html">' + label("Workspace", "返回工作区") + '</a>' +
      '<button type="button" class="ui-nav" data-action="identity">' + label("Sign Out", "退出登录") +
      '</button></nav></div></div>';
  }

  function identity(student) {
    return '<div class="identity-info"><strong>' + esc(student.name) +
      '</strong><span>' + esc(student.level) + '</span><span class="class-label">' +
      esc(student.adminClass) + '</span></div>';
  }

  function assignmentHeader({ title, context, back, stages, phase, meter, actions = "", classes = "" }) {
    return '<div class="quiz-header assignment-header' + (classes ? " " + classes : "") + '">' +
      '<div class="assignment-identity">' + back +
      '<div class="assignment-title"><h1>' + esc(title) + '</h1><p class="page-context">' +
      context + '</p></div></div>' + stages +
      '<div class="assignment-status">' + phase +
      '<div id="work-progress" class="work-progress" aria-live="polite">' + meter + '</div></div>' +
      actions + '</div>';
  }

  function stageTab(english, chinese, attributes, active) {
    return '<button type="button" class="question-chip"' + attributes +
      (active ? ' aria-current="step"' : '') + '>' + label(english, chinese) + '</button>';
  }

  function stageTabs(chips, id = "") {
    return '<nav class="assignment-tabs"' + (id ? ' id="' + esc(id) + '"' : '') +
      ' aria-label="Assignment stages 作业阶段">' + chips + '</nav>';
  }

  function progress({ english, name, now, max, unit }) {
    if (!max) return "";
    const percent = Math.round(now / max * 100);
    const count = '<strong>' + now + ' / ' + max + '</strong>';
    const quantity = max === 1 ? unit?.replace(/s$/, "") : unit;
    const value = quantity ? '<span>' + count + '&nbsp;' + esc(quantity) + '</span>' : count;
    const valueText = quantity ? ' aria-valuetext="' + esc(now + " of " + max + " " + quantity) + '"' : "";
    return '<div class="work-progress-line">' + label(english, name) + value + '</div>' +
      '<div class="work-meter" role="progressbar" aria-label="' + esc(english) +
      '" aria-valuenow="' + now + '" aria-valuemin="0" aria-valuemax="' + max +
      '"' + valueText + '><span style="width:' + percent + '%"></span></div>';
  }

  function stageProgress({ now, max, unit, status }) {
    if (!status) return progress({ english: "Progress", name: "进度", now, max, unit });
    const [english, chinese] = status === "complete" ? ["Complete", "已完成"] : ["Reviewing", "自检中"];
    return '<div class="work-progress-line">' + label("Progress", "进度") +
      '<strong>' + label(english, chinese) + '</strong></div>';
  }

  function step(content, attributes, enabled) {
    return '<button type="button" class="button secondary ui-action"' +
      attributes + (enabled ? '' : ' disabled') + '>' + content + '</button>';
  }

  function steps(previous, next) {
    return '<div class="step-actions">' + previous + next + '</div>';
  }

  function mountPlayer(dock) {
    const audioInPage = dock.hasAttribute("data-external-audio") || document.getElementById("practice-listening-audio");
    dock.innerHTML = (audioInPage ? "" : '<audio preload="metadata"></audio>') +
      '<button type="button" class="button ui-action" data-listen-play>' + label("Play", "播放") + '</button>' +
      '<div class="listen-controls"><p class="recording-name" data-listen-label></p>' +
      '<div class="candidate-tracks" hidden><label for="listen-track">' +
      label("Audio Track", "候选录音") + '</label><select id="listen-track" ' +
      'aria-label="Audio Track 候选录音" data-listen-track></select></div>' +
      '<div class="listen-range"><input type="range" aria-label="Audio progress 听力播放进度" ' +
      'min="0" max="1" step="0.01" value="0" data-listen-range disabled>' +
      '<output data-listen-time aria-live="off">0:00 / 0:00</output></div>' +
      (studentControls ? '<label class="listen-speed-label playback-speed-control unlock-icon-indicator">'
        : '<label class="listen-speed-label">' + label("Speed", "语速")) +
      '<select aria-label="Playback speed 播放速度" data-listen-speed>' +
      '<option value="1">1×</option><option value="0.75">0.75×</option><option value="1.25">1.25×</option>' +
      '</select>' + (studentControls ? (window.UnlockIcons?.svg("chevron-down") || "") : "") +
      '</label></div><button type="button" class="button secondary ui-action" data-listen-back>' +
      label("Back 5s", "后退 5 秒") + '</button><div class="listen-extras"></div>' +
      '<p class="listen-warning" data-listen-warning role="status" hidden>' +
      label("The audio could not play. Try again.", "音频暂时无法播放，请重试。") + '</p>';
  }

  const masthead = document.querySelector("[data-practice-masthead]");
  const dock = document.querySelector("[data-practice-audio-dock]");
  const media = document.getElementById("practice-media");

  function placeMedia(workspace) {
    if (media && workspace && media.parentElement !== workspace) {
      workspace.querySelector(":scope > .question-rail")?.after(media);
    }
  }

  if (masthead) mountMasthead(masthead);
  if (dock) mountPlayer(dock);
  if (studentControls) mountStudentControls();
  window.UnlockPracticeChrome = { identity, assignmentHeader, stageTab, stageTabs, progress, stageProgress, step, steps, placeMedia };
})();
