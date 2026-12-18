
"use strict";

(() => {
  const directory = new URL(".", document.currentScript.src);
  const h3Directory = new URL("/unlock-media-homework/unlock-reading-h3-20261217/", directory);
  const rate = 0.9;
  const speaker = window.UnlockIcons.svg("speaker");
  const pause = window.UnlockIcons.svg("pause");
  const completed = new Set();

  function key(form) {
    return "unlock-reading-first-listen:" + form.id + ":" + form.bodyHash + (form.listenScope ? ":" + form.listenScope : "");
  }

  function isComplete(form) {
    const item = key(form);
    if (completed.has(item)) return true;
    try {
      return sessionStorage.getItem(item) === "complete";
    } catch {
      return false;
    }
  }

  function setComplete(form, value) {
    const item = key(form);
    if (value) completed.add(item);
    else completed.delete(item);
    try {
      if (value) sessionStorage.setItem(item, "complete");
      else sessionStorage.removeItem(item);
    } catch {
      // The in-page state also works with session storage disabled.
    }
  }

  function passageTrack(form) {
    const track = window.UnlockReadingNarrationCues?.[form.id];
    if (!track || track.passage !== form.bodyHash || !track.cues.length) return null;
    const expected = form.paragraphs.map(paragraph => paragraph.label);
    if (form.tier === "H2") expected.unshift("lead");
    if (track.blocks.join("|") !== expected.join("|")) return null;
    return track;
  }

  function create(tag, name, text = "") {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  }

  function highlightNodes(readingPane, form, track) {
    const nodesByCue = track.cues.map(() => []);
    const blockGroups = track.blocks.map(() => []);
    for (const [index, cue] of track.cues.entries()) blockGroups[cue[2]].push(index);

    for (const [block, indexes] of blockGroups.entries()) {
      const blockKey = track.blocks[block];
      const paragraph = blockKey === "lead" ? null : form.paragraphs.find(item => item.label === blockKey);
      const target = paragraph
        ? readingPane.querySelector('[data-paragraph="' + paragraph.label + '"] p')
        : readingPane.querySelector(".passage-lead");
      if (!target || target.textContent !== (paragraph ? paragraph.text : form.lead)) {
        throw new Error("The read-aloud text differs from the rendered passage.");
      }

      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) textNodes.push(node);
      let textOffset = 0;
      let nextCue = 0;
      for (const textNode of textNodes) {
        const source = textNode.data;
        const start = textOffset;
        textOffset += source.length;
        let local = 0;
        const fragment = document.createDocumentFragment();
        while (nextCue < indexes.length) {
          const index = indexes[nextCue];
          const [, , , from, to] = track.cues[index];
          if (from >= textOffset) break;
          const localStart = Math.max(0, from - start);
          const localEnd = Math.min(source.length, to - start);
          if (localEnd > localStart) {
            if (localStart > local) fragment.append(source.slice(local, localStart));
            const highlight = create("span", "reading-narration-sentence", source.slice(localStart, localEnd));
            fragment.append(highlight);
            nodesByCue[index].push(highlight);
            local = localEnd;
          }
          if (to > textOffset) break;
          nextCue++;
        }
        if (fragment.childNodes.length) {
          fragment.append(source.slice(local));
          textNode.replaceWith(fragment);
        }
      }
    }
    if (nodesByCue.some(pieces => !pieces.length)) throw new Error("A read-aloud range could not be rendered.");
    return nodesByCue;
  }

  function currentCue(cues, time) {
    let low = 0;
    let high = cues.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (cues[middle][0] <= time) low = middle + 1;
      else high = middle;
    }
    const index = low - 1;
    return index >= 0 && time < cues[index][1] ? index : -1;
  }

  function heardFullTrack(audio, total) {
    if (!Number.isFinite(total) || total <= 0 || !audio.played.length) return false;
    let through = 0;
    const tolerance = 0.25;
    for (let index = 0; index < audio.played.length; index++) {
      if (audio.played.start(index) > through + tolerance) return false;
      through = Math.max(through, audio.played.end(index));
    }
    return through >= total - tolerance;
  }

  function formatRemaining(seconds) {
    const time = Math.max(0, Math.ceil(seconds));
    return Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
  }

  function mount({ form, readingPane, panel, locked, onComplete }) {
    const track = passageTrack(form);
    const button = create("button", locked ? "reading-narration-button" : "reading-narration-speaker");
    button.classList.add("unlock-icon-indicator");
    button.type = "button";
    const message = create("p", "reading-narration-message");
    message.setAttribute("role", "status");
    message.hidden = true;
    let progress = null;
    let remaining = null;
    let audio;
    let frame = 0;
    let current = -1;
    let disposed = false;
    let pieces;

    if (locked) {
      const intro = create("section", "reading-narration-panel");
      const heading = create("h2", "", "Listen to the passage");
      heading.id = "reading-first-listen-heading";
      intro.setAttribute("aria-labelledby", heading.id);
      progress = create("progress", "reading-narration-progress");
      progress.setAttribute("aria-label", "Listening progress");
      progress.max = 1;
      progress.value = 0;
      remaining = create("span", "reading-narration-remaining");
      remaining.setAttribute("aria-hidden", "true");
      const timeLine = create("div", "reading-narration-timeline");
      timeLine.append(button, progress, remaining);
      intro.append(heading, timeLine, message);
      panel.replaceChildren(intro);
    } else {
      const title = readingPane.querySelector(".passage-title");
      const row = create("div", "reading-narration-title");
      title.before(row);
      row.append(title, button);
      row.after(message);
    }

    function showMessage(text) {
      message.textContent = text;
      message.hidden = !text;
    }

    function updateButton(playing = false) {
      const resuming = locked && audio?.currentTime > 0 && !audio.ended;
      const label = playing ? "Pause passage" : resuming ? "Continue listening" : "Play passage";
      button.setAttribute("aria-label", label);
      button.title = label;
      button.innerHTML = playing ? pause : speaker;
      button.classList.toggle("is-playing", playing);
    }

    function paint(next, follow) {
      if (next === current) return;
      if (current !== -1) {
        for (const node of pieces[current]) node.classList.remove("is-current");
      }
      current = next;
      if (next === -1) return;
      for (const node of pieces[next]) node.classList.add("is-current");
      if (!follow) return;
      const selection = document.getSelection();
      if (selection?.rangeCount && !selection.isCollapsed &&
          readingPane.contains(selection.anchorNode) && readingPane.contains(selection.focusNode)) return;
      const sentence = pieces[next];
      const firstLine = sentence[0].getClientRects()[0];
      const lastRects = sentence[sentence.length - 1].getClientRects();
      const lastLine = lastRects[lastRects.length - 1];
      if (!firstLine || !lastLine) return;

      const pane = readingPane.getBoundingClientRect();
      const margin = Math.min(48, pane.height * 0.22);
      const offset = firstLine.top - pane.top - margin;
      if (firstLine.top < pane.top + 14 || (lastLine.bottom > pane.bottom - 24 && offset > 0)) {
        readingPane.scrollTop += offset;
      }
    }

    function updateHighlight(follow) {
      paint(currentCue(track.cues, audio.currentTime * 1000), follow);
    }

    function animate() {
      updateHighlight(true);
      if (!audio.paused && !audio.ended) frame = requestAnimationFrame(animate);
    }

    function updateTimeline() {
      if (!progress) return;
      const estimated = track.duration / 1000;
      const seconds = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : estimated;
      const position = Math.min(audio.currentTime, seconds);
      progress.value = position / seconds;
      const label = formatRemaining((seconds - position) / rate) + " left";
      if (remaining.textContent !== label) {
        remaining.textContent = label;
        progress.setAttribute("aria-valuetext", label);
      }
    }

    function stopAnimation() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      stopAnimation();
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    }

    updateButton();
    if (!track) {
      button.disabled = true;
      showMessage("The passage recording is unavailable. Check that the full local package is open.");
      return { dispose };
    }

    try {
      pieces = highlightNodes(readingPane, form, track);
    } catch (error) {
      button.disabled = true;
      showMessage("The recording does not match this passage.");
      console.error(error);
      return { dispose };
    }

    audio = document.createElement("audio");
    audio.hidden = true;
    audio.preload = "metadata";
    audio.setAttribute("playsinline", "");
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    audio.src = new URL(form.id.toLowerCase() + ".mp3", form.tier === "H3" ? h3Directory : directory).href;
    button.after(audio);
    updateTimeline();

    button.addEventListener("click", () => {
      if (!audio.paused && !audio.ended) {
        audio.pause();
        return;
      }
      showMessage("");
      if (audio.error) audio.load();
      if (audio.ended) audio.currentTime = 0;
      audio.playbackRate = rate;
      audio.play().catch(error => {
        if (!disposed && error.name !== "AbortError") {
          showMessage("The recording could not play. Try again.");
          updateButton();
        }
      });
    });

    audio.addEventListener("loadedmetadata", updateTimeline);
    audio.addEventListener("play", () => {
      if (disposed) return;
      updateButton(true);
      showMessage("");
    });
    audio.addEventListener("playing", () => {
      if (disposed) return;
      stopAnimation();
      frame = requestAnimationFrame(animate);
    });
    audio.addEventListener("pause", () => {
      if (disposed) return;
      stopAnimation();
      updateButton();
      updateTimeline();
    });
    audio.addEventListener("timeupdate", () => {
      if (disposed) return;
      updateTimeline();
      if (!audio.paused && !audio.ended) updateHighlight(true);
    });
    audio.addEventListener("error", () => {
      if (disposed) return;
      stopAnimation();
      updateButton();
      showMessage("The recording could not load. Try again.");
    });
    audio.addEventListener("ended", () => {
      if (disposed) return;
      stopAnimation();
      paint(-1, false);
      updateButton();
      updateTimeline();
      if (!locked) return;
      if (heardFullTrack(audio, track.duration / 1000)) onComplete();
      else {
        audio.currentTime = 0;
        updateButton();
        updateTimeline();
        showMessage("Listen from the beginning to unlock the questions.");
      }
    });

    return { dispose };
  }

  window.UnlockReadingNarration = { isComplete, setComplete, mount };
})();
