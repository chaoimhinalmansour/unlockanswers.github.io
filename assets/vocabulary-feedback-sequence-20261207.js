"use strict";
(() => {
  const base = new URL("vocabulary-feedback-v1/", document.currentScript.src);
  const prompt = new Audio();
  prompt.preload = "none";
  const maxWarmClips = 6;
  const maxClipSize = 512 * 1024;
  const warmSources = new Map();
  const pending = new Map();
  let inFlight = 0;

  function pumpClips() {
    while (inFlight < 2) {
      const job = [...pending.values()].find(entry => !entry.started);
      if (!job) return;
      job.started = true;
      ++inFlight;
      void loadClip(job).finally(() => {
        if (pending.get(job.url) === job) pending.delete(job.url);
        --inFlight;
        pumpClips();
      });
    }
  }

  async function loadClip(job) {
    const timeout = setTimeout(() => job.controller.abort(), 6000);
    try {
      const response = await fetch(job.url, { signal: job.controller.signal, priority: "low" });
      const type = response.headers.get("content-type") ?? "";
      const size = Number(response.headers.get("content-length"));
      if (!response.ok || size > maxClipSize || !/^audio\//.test(type)) {
        await response.body?.cancel();
        return;
      }
      const blob = await response.blob();
      if (job.controller.signal.aborted || !blob.size || blob.size > maxClipSize) return;
      warmSources.set(job.url, URL.createObjectURL(blob));
      if (warmSources.size > maxWarmClips) {
        const [first, source] = warmSources.entries().next().value;
        warmSources.delete(first);
        URL.revokeObjectURL(source);
      }
    } catch {
      // Native playback still has the original URL.
    } finally {
      clearTimeout(timeout);
    }
  }

  function warmClips(sources, signal) {
    const connection = navigator.connection;
    if (signal.aborted || connection?.saveData || /^(?:slow-)?2g$/.test(connection?.effectiveType ?? "")) return;
    const jobs = [];
    for (const item of sources) {
      if (!item) continue;
      const url = new URL(item, document.baseURI);
      if (url.origin !== location.origin || warmSources.has(url.href) || pending.has(url.href)) continue;
      const job = { url: url.href, controller: new AbortController(), started: false };
      pending.set(url.href, job);
      jobs.push(job);
    }
    if (!jobs.length) return;
    signal.addEventListener("abort", () => {
      for (const job of jobs) {
        if (pending.get(job.url) !== job) continue;
        pending.delete(job.url);
        job.controller.abort();
      }
    }, { once: true });
    pumpClips();
  }

  function audioSource(address) {
    const url = new URL(address, document.baseURI).href;
    const cached = warmSources.get(url);
    if (cached) {
      warmSources.delete(url);
      warmSources.set(url, cached);
      return cached;
    }
    const job = pending.get(url);
    if (job) {
      pending.delete(url);
      job.controller.abort();
    }
    return address;
  }


  function playFeedback(correct) {
    prompt.pause();
    prompt.src = audioSource(new URL(correct ? "correct.wav" : "incorrect.wav", base).href);
    prompt.currentTime = 0;
    return prompt.play();
  }

  function feedback(correct) { void playFeedback(correct).catch(() => {}); }

  function feedbackAndWait(correct, signal) {
    if (signal.aborted) return Promise.resolve();
    return new Promise(resolve => {
      function finish() {
        clearTimeout(timer);
        prompt.removeEventListener("ended", finish);
        prompt.removeEventListener("error", finish);
        signal.removeEventListener("abort", finish);
        resolve();
      }
      const timer = setTimeout(finish, 2400);
      prompt.addEventListener("ended", finish);
      prompt.addEventListener("error", finish);
      signal.addEventListener("abort", finish, { once: true });
      void playFeedback(correct).catch(finish);
    });
  }

  function stopFeedback() { prompt.pause(); }
  function warmCard(sources, signal) {
    warmClips([...sources,new URL("incorrect.wav",base),new URL("correct.wav",base)],signal);
  }
  window.UnlockVocabularyPatch = { feedback, feedbackAndWait, stopFeedback, warmCard, audioSource };
})();
