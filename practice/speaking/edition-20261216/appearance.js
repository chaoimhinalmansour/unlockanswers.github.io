"use strict";

(() => {
  const style = document.createElement("style");
  style.id = "unlock-speaking-edition-20261216";
  style.textContent = `
    .speaking-gold-rail {
      --gold:#d9bf91;--halo:#f5d7a6;--rest:#56616f;--mark:#74808d;--surface:#191e25;--light:#eef2f7;
      align-items:center;background:var(--surface);border:0;border-radius:8px;box-sizing:border-box;color:var(--light);
      display:flex;gap:9px;inline-size:100%;min-block-size:36px;min-inline-size:0;padding:4px 10px;
    }
    .speaking-gold-rail time { color:inherit;font:12px/1 ui-monospace,Consolas,monospace;font-variant-numeric:tabular-nums;white-space:nowrap; }
    .speaking-gold-button { background:transparent;border:0;color:var(--halo);cursor:pointer;display:grid;flex:0 0 22px;inline-size:22px;min-block-size:28px;padding:0;place-items:center; }
    .speaking-gold-button:is(:hover,:focus-visible) { background:#343b45;color:var(--light);outline:0; }
    .speaking-gold-button svg { block-size:16px;inline-size:16px; }
    .speaking-gold-track { --fraction:0%;block-size:22px;flex:1 1 auto;min-inline-size:18px;position:relative; }
    .speaking-gold-track::before { background:linear-gradient(to right,var(--gold) var(--fraction),var(--rest) var(--fraction)) 0 13px/100% 2px no-repeat,repeating-linear-gradient(to right,transparent 0 calc(10% - 1px),var(--mark) calc(10% - 1px) 10%) 0 7px/100% 6px no-repeat;content:"";inset:0 6px;position:absolute; }
    .speaking-gold-track::after { background:var(--halo);block-size:11px;border-radius:50%;content:"";inline-size:11px;inset-block-start:14px;inset-inline-start:var(--fraction);position:absolute;transform:translate(-50%,-50%); }
    .speaking-gold-track input { appearance:none;background:transparent;block-size:22px;cursor:pointer;inline-size:100%;inset:0;margin:0;opacity:0;padding:0;position:absolute; }
    .speaking-gold-track input:disabled { cursor:default; }
    .speaking-gold-track:has(input:focus-visible) { outline:2px solid var(--halo);outline-offset:1px; }
    .speaking-gold-source { block-size:1px!important;clip-path:inset(50%)!important;inline-size:1px!important;overflow:hidden!important;position:absolute!important;white-space:nowrap!important; }
    #exercise[data-step="watch"] #instruction,#exercise[data-step="dub"] #instruction,#exercise[data-step="dub"] #full-video,#exercise[data-step="dub"] #position,#exercise[data-step="chat"] #instruction,#exercise[data-step="chat"] #position,#exercise[data-step="task"]:has(#task-grid[data-phase="record"]) #instruction,#exercise[data-step="task"]:has(#task-grid[data-phase="record"]) #position { display:none!important; }
    #exercise[data-step="task"]:has(#task-grid[data-phase="record"]) #recording-help { display:none; }
    #exercise[data-step="task"]:has(#task-grid[data-phase="record"]):has(#record[data-recording]) #recording-help { align-items:center;display:flex;min-block-size:2.6em; }
    #exercise[data-step="task"]:has(#task-grid[data-phase="record"]) #take > span:first-child { display:none; }
    #exercise[data-step="task"]:has(#task-grid[data-phase="record"]) .task-outline { background:#fbf5e8;border-color:#e1cfae;box-shadow:inset 0 1px 0 rgb(255 255 255 / .78); }
    #exercise[data-step="watch"] .player-frame { position:relative; }
    #exercise[data-step="watch"] .player-frame video { inline-size:100%;max-block-size:100%;object-fit:contain; }
    #exercise[data-step="watch"] #watch-panel > .speaking-gold-rail { margin-block-end:8px; }
    #exercise:not([data-step="watch"]) .speaking-opening-rail { display:none; }
    #exercise[data-step="watch"] .speaking-fullscreen-overlay { background:rgb(17 22 28 / .88);border:1px solid rgb(255 255 255 / .65);border-radius:50%;bottom:12px;color:#fff;position:absolute;right:12px;z-index:2; }
    #exercise[data-step="dub"] .dub-timeline { --gold:#d9bf91;--rest:#56616f;--mark:#74808d;--halo:#f5d7a6;background:var(--surface,#191e25);border-radius:8px;color:#eef2f7;display:grid;gap:9px;grid-template-columns:auto minmax(0,1fr) auto;padding:4px 10px!important; }
    #exercise[data-step="dub"] .dub-timeline-track { background:linear-gradient(to right,var(--gold) var(--playhead),var(--rest) var(--playhead)) 0 13px/100% 2px no-repeat,repeating-linear-gradient(to right,transparent 0 calc(10% - 1px),var(--mark) calc(10% - 1px) 10%) 0 7px/100% 6px no-repeat!important;block-size:22px!important; }
    #exercise[data-step="dub"] .dub-timeline-track::after { background:var(--halo)!important;block-size:11px!important;inset-block-start:14px!important;inline-size:11px!important;transform:translate(-50%,-50%)!important; }
    #exercise[data-step="dub"] #listen { display:none!important; }
    #exercise[data-step="chat"] .call-take-player { align-items:center;background:#191e25;border:0;display:flex;gap:9px;min-inline-size:0;padding:4px 10px!important; }
    #exercise[data-step="chat"] .call-take-player[hidden] { display:none; }
    #exercise[data-step="chat"] #call-take-toggle { background:transparent;border:0;color:#f5d7a6;display:grid;inline-size:22px;min-block-size:28px;padding:0;place-items:center; }
    #exercise[data-step="chat"] #call-take-toggle::before { content:none!important; }
    #exercise[data-step="chat"] #call-take-progress,#exercise[data-step="chat"] #call-take-time { display:none!important; }
    #exercise[data-step="chat"] #full-video:not([hidden]) { color:transparent;font-size:0;inline-size:2.5rem;min-inline-size:2.5rem;padding:0;position:relative; }
    #exercise[data-step="chat"] #full-video:not([hidden])::before { border:.11rem solid #4f6f65;border-radius:.16rem;content:"";inset:50%;inline-size:1.05rem;block-size:.76rem;position:absolute;transform:translate(-50%,-50%); }
    #exercise[data-step="chat"] #full-video:not([hidden])::after { border-block:.2rem solid transparent;border-inline-start:.32rem solid #4f6f65;content:"";inset:50%;margin-inline-start:.1rem;position:absolute;transform:translate(-38%,-50%); }
    #call-video-dialog .speaking-video-frame { display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;min-inline-size:0; }
    #call-video-dialog .speaking-video-frame video { inline-size:100%;max-block-size:calc(90dvh - 110px);object-fit:contain; }
    #call-video-dialog .speaking-video-frame .speaking-gold-rail { grid-column:1; }
    @media (orientation:landscape) and (min-width:900px) { #exercise[data-step="watch"] .pilot-workspace { align-items:stretch;column-gap:16px;grid-template:"media panel" minmax(0,1fr) "status status" auto / minmax(0,2.65fr) minmax(270px,.82fr); } #exercise[data-step="watch"] .pilot-media { display:grid;min-block-size:0; } #exercise[data-step="watch"] .player-frame { aspect-ratio:auto;max-block-size:none;min-block-size:0; } }
  `;
  document.head.append(style);

  const icons = {
    pause: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4h4v16H7zm6 0h4v16h-4z" fill="currentColor"/></svg>',
    play: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4l12 8-12 8z" fill="currentColor"/></svg>'
  };

  function clock(value) { const second = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0; return `${Math.floor(second / 60)}:${String(second % 60).padStart(2,"0")}`; }
  function fraction(track, value) { track.style.setProperty("--fraction", `${Math.max(0,Math.min(1,Number.isFinite(value) ? value : 0))*100}%`); }
  function toggle(media) { if (media.paused) void media.play().catch(() => {}); else media.pause(); }
  function actionButton(label, handler) { const button=document.createElement("button"); button.type="button"; button.className="speaking-gold-button"; button.addEventListener("click",handler); button.setAttribute("aria-label",label); return button; }

  function makeRail(media, label, { seekable, onPlay } = {}) {
    const rail=document.createElement("div"); rail.className="speaking-gold-rail"; rail.setAttribute("role","group"); rail.setAttribute("aria-label",label);
    const button=actionButton(`Play ${label}`,() => onPlay ? onPlay() : toggle(media));
    const elapsed=document.createElement("time"); const track=document.createElement("span"); track.className="speaking-gold-track";
    const input=document.createElement("input"); input.type="range"; input.min="0"; input.step="0.01"; input.setAttribute("aria-label",`${label} position`); track.append(input);
    const total=document.createElement("time"); rail.append(button,elapsed,track,total);
    input.addEventListener("input",()=>{ if (seekable?.() && Number.isFinite(media.duration) && media.duration>0) media.currentTime=Number(input.value); });
    function update() { const duration=Number.isFinite(media.duration)&&media.duration>0?media.duration:0; const current=Number.isFinite(media.currentTime)?media.currentTime:0; const playing=!media.paused&&!media.ended; button.innerHTML=icons[playing?"pause":"play"]; button.setAttribute("aria-label",`${playing?"Pause":"Play"} ${label}`); elapsed.textContent=clock(current); total.textContent=clock(duration); input.max=String(duration||1); input.value=String(Math.min(current,duration||0)); input.disabled=!seekable?.()||!duration; fraction(track,duration?current/duration:0); }
    ["loadedmetadata","durationchange","timeupdate","seeked","play","pause","ended","emptied"].forEach(event=>media.addEventListener(event,update)); update(); return { rail, update, track, elapsed, total };
  }

  function fullScreen(media, frame) { if (document.fullscreenElement===frame) void document.exitFullscreen().catch(()=>{}); else if (frame.requestFullscreen) void frame.requestFullscreen().catch(()=>{}); else if (media.webkitEnterFullscreen) media.webkitEnterFullscreen(); }
  function dressOpening() { const exercise=document.getElementById("exercise"); const media=document.getElementById("video"); const progress=document.getElementById("viewed"); const panel=document.getElementById("watch-panel"); const frame=document.getElementById("player-frame") || media?.parentElement; if (!exercise || exercise.dataset.step!=="watch" || !media || !panel || !frame || frame.dataset.goldOpening) return; frame.dataset.goldOpening="true"; media.controls=false; const wrapper=makeRail(media,"Video",{seekable:()=>false}); wrapper.rail.classList.add("speaking-opening-rail"); panel.prepend(wrapper.rail); const full=actionButton("Full screen",()=>fullScreen(media,frame)); full.classList.add("speaking-fullscreen-overlay"); full.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; frame.append(full); if (progress) { progress.classList.add("speaking-gold-source"); const updateCoverage=()=>{ wrapper.update(); fraction(wrapper.track,Number(progress.value)/Number(progress.max||1)); }; new MutationObserver(updateCoverage).observe(progress,{attributes:true,attributeFilter:["value","max"]}); updateCoverage(); } }
  function dressDub() { const exercise=document.getElementById("exercise"); const timeline=exercise?.querySelector(".dub-timeline"); const source=document.getElementById("listen"); const review=document.getElementById("review-dub"); const video=document.getElementById("video"); if (!timeline || !source || !video || timeline.dataset.goldDub) return; timeline.dataset.goldDub="true"; const button=actionButton("Play original",()=>{ const canReview=review && !review.hidden && review.getClientRects().length; (canReview ? review : source).click(); }); timeline.prepend(button); source.classList.add("speaking-gold-source"); const update=()=>{ const reviewing=review && !review.hidden && review.getClientRects().length; const playing=!video.paused&&!video.ended; button.innerHTML=icons[playing?"pause":"play"]; button.setAttribute("aria-label",playing?(reviewing?"Pause your dub":"Pause original"):(reviewing?"Play your dub":"Play original")); button.disabled=(reviewing?review:source).disabled; }; ["play","pause","ended"].forEach(event=>video.addEventListener(event,update)); new MutationObserver(update).observe(source,{attributes:true,attributeFilter:["disabled","hidden"]}); if (review) new MutationObserver(update).observe(review,{attributes:true,attributeFilter:["disabled","hidden"]}); update(); }
  function dressCallTake() { const host=document.getElementById("call-take-player"); const source=document.getElementById("call-take-toggle"); const answer=document.getElementById("answer"); if (!host || !source || !answer || host.dataset.goldCall) return; host.dataset.goldCall="true"; const rail=makeRail(answer,"Your reply",{seekable:()=>true,onPlay:()=>source.click()}); source.classList.add("speaking-gold-source"); host.prepend(rail.rail); new MutationObserver(rail.update).observe(source,{attributes:true,attributeFilter:["data-playing","disabled","hidden"]}); }
  function dressCallVideo() { const dialog=document.getElementById("call-video-dialog"); const media=document.getElementById("call-video"); if (!dialog || !media || media.dataset.goldCallVideo) return; media.dataset.goldCallVideo="true"; media.controls=false; const frame=document.createElement("div"); frame.className="speaking-video-frame"; media.before(frame); frame.append(media); const rail=makeRail(media,"Video",{seekable:()=>true}); frame.append(rail.rail); const full=actionButton("Full screen",()=>fullScreen(media,frame)); full.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; frame.append(full); }
  function refresh() { dressOpening(); dressDub(); dressCallTake(); dressCallVideo(); }
  const observer=new MutationObserver(refresh); observer.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["data-step","hidden"]});
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",refresh,{once:true}); else refresh();
  window.UnlockSpeakingEdition20261216={refresh};
})();
