"use strict";

(() => {
  const deferred = [...document.querySelectorAll(".art img[data-src]")];

  function showImage(image) {
    const source = image?.dataset.src;
    if (!source) return;
    observer?.unobserve(image.parentElement);
    image.src = source;
    delete image.dataset.src;
  }

  function preparePanel(number, ahead = 2) {
    for (let index = number; index <= number + ahead; index++) {
      showImage(document.querySelector("#panel-" + index + " .art img[data-src]"));
    }
  }

  const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    for (const item of entries) {
      if (item.isIntersecting) showImage(item.target.querySelector("img[data-src]"));
    }
  }, { rootMargin: "320px 0px" }) : null;
  const prepareAll = () => deferred.forEach(showImage);
  if (observer && !document.body.classList.contains("export")) {
    for (const image of deferred) observer.observe(image.parentElement);
  } else {
    prepareAll();
  }
  window.addEventListener("beforeprint", prepareAll);
  window.UnlockP1ComicImages = { preparePanel };

  window.addEventListener("message", event => {
    if (event.source !== window.parent) return;
    const message = event.data;
    if (message?.type === "p1-comic-pause") document.getElementById("voice-track").pause();
    if (message?.type === "p1-comic-focus" && Number.isInteger(message.panel)) {
      preparePanel(message.panel);
      document.getElementById("panel-" + message.panel)?.scrollIntoView({block:"center"});
    }
  });
  if (window.parent !== window) window.parent.postMessage({type:"p1-comic-ready"},"*");
})();

