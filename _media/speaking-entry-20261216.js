(() => {
  "use strict";

  const script = document.currentScript;
  const status = document.getElementById("media-startup-status");
  const retry = document.getElementById("media-startup-retry");
  const base = new URL("../", script.src);
  const release = script.dataset.release;
  const router = new URL("media-router.js", base);
  router.searchParams.set("release", release);

  function waitForControl() {
    return new Promise((resolve, reject) => {
      const worker = navigator.serviceWorker;
      const timer = setTimeout(() => finish(new Error("Media router timed out")), 15000);
      function finish(error) {
        clearTimeout(timer);
        worker.removeEventListener("controllerchange", check);
        if (error) reject(error);
        else resolve();
      }
      function check() {
        if (worker.controller?.scriptURL === router.href) finish();
      }
      worker.addEventListener("controllerchange", check);
      check();
      worker.register(router, { scope: base.pathname, updateViaCache: "none" }).catch(finish);
    });
  }

  async function start() {
    try {
      if (!navigator.serviceWorker) throw new Error("Media routing unavailable");
      await waitForControl();
      const query = new URLSearchParams(location.search);
      const stage = query.get("stage");
      const isPrep = ["vocabulary", "podcast"].includes(stage);
      const oldLink = query.get("edition") === "previous";
      const hashStage = location.hash.slice(1);
      const prepBookmark = !stage && ["vocabulary", "podcast"].includes(hashStage);
      if (prepBookmark && !oldLink) {
        const url = new URL(location.href);
        url.searchParams.set("stage", hashStage);
        history.replaceState(history.state, "", url);
      }
      const previous = oldLink || isPrep || prepBookmark;
      const selected = previous ? script.dataset.page : "practice/speaking-video-edition-20261216.html";
      const page = new URL("pages/" + release + "/" + selected, script.src);
      const cache = script.dataset.page.startsWith("courseware/units/") ||
        script.dataset.page.startsWith("practice/speaking") ? "no-cache" : "force-cache";
      const response = await fetch(page, { cache, redirect: "error", credentials: "omit" });
      if (!response.ok) throw new Error("Page unavailable");
      const markup = await response.text();
      document.open();
      document.write(markup);
      document.close();
    } catch {
      status.textContent = "页面加载失败。请重试。";
      retry.hidden = false;
    }
  }

  retry.addEventListener("click", () => location.reload());
  void start();
})();
