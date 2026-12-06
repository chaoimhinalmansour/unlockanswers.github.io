"use strict";

window.addEventListener("message",event => {
  if (event.source !== window.parent) return;
  const message = event.data;
  if (message?.type === "p1-comic-pause") document.getElementById("voice-track").pause();
  if (message?.type === "p1-comic-focus" && Number.isInteger(message.panel)) {
    document.getElementById("panel-" + message.panel)?.scrollIntoView({block:"center"});
  }
});
if (window.parent !== window) window.parent.postMessage({type:"p1-comic-ready"},"*");
