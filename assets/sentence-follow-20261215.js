"use strict";

window.UnlockSentenceFollow = (() => {
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("en", { granularity: "sentence" })
    : null;
  const title = /(?:\b(?:Mr|Mrs|Ms|Mx|Dr|Prof|St|Gen|Capt|Rev|Jr|Sr)|\b[A-Z])\.\s*$/;

  function ranges(text) {
    if (!text.trim()) return [];
    const boundaries = segmenter
      ? Array.from(segmenter.segment(text), item => item.index).slice(1)
      : Array.from(text.matchAll(/[.!?…]+[”’"')\]]*\s+/g), item => item.index + item[0].length);
    const starts = [0, ...boundaries.filter(offset => offset < text.length && !title.test(text.slice(Math.max(0, offset - 12), offset)))];
    return starts.map((from, index) => ({ from, to: starts[index + 1] ?? text.length }));
  }

  function splitTimes(cue, fragments, tokenize) {
    if (fragments.length === 1) return [cue.start, cue.end];
    const tokens = tokenize(cue.en);
    const estimates = fragments.slice(1).map(fragment => {
      const tokenIndex = tokens.findIndex(token => token.index >= fragment.from);
      const timingIndex = tokenIndex < 0 ? -1 : Math.round(tokenIndex * cue.words.length / tokens.length);
      return cue.words[timingIndex]?.[0];
    });
    const boundaries = [cue.start, ...estimates, cue.end];
    if (boundaries.every((time, index) => Number.isFinite(time) && (index === 0 || time > boundaries[index - 1]))) {
      return boundaries;
    }
    return [
      ...fragments.map(fragment => cue.start + (cue.end - cue.start) * fragment.from / cue.en.length),
      cue.end
    ];
  }

  function transcript(cues, tokenize) {
    const rows = cues.map(() => []);
    const timeline = [];

    for (let first = 0; first < cues.length;) {
      let last = first + 1;
      while (last < cues.length && cues[last].turn === cues[first].turn && cues[last].speaker === cues[first].speaker) last++;
      const sentences = ranges(cues.slice(first, last).map(cue => cue.en).join(" "));
      let offset = 0;
      let nextSentence = 0;

      for (let index = first; index < last; index++) {
        const cue = cues[index];
        const cueEnd = offset + cue.en.length;
        const fragments = rows[index];
        while (sentences[nextSentence]?.to <= offset) nextSentence++;
        for (let part = nextSentence; sentences[part]?.from < cueEnd; part++) {
          const sentence = sentences[part];
          const from = Math.max(offset, sentence.from) - offset;
          const to = Math.min(cueEnd, sentence.to) - offset;
          const text = cue.en.slice(from, to);
          if (!text.trim()) {
            fragments.push({ from, to, text, id: null });
            continue;
          }
          if (sentence.id === undefined) {
            sentence.id = timeline.length;
            timeline.push({ start: null, end: null });
          }
          fragments.push({ from, to, text, id: sentence.id });
        }
        if (fragments.length) {
          const times = splitTimes(cue, fragments, tokenize);
          fragments.forEach((fragment, part) => {
            if (fragment.id === null) return;
            const sentence = timeline[fragment.id];
            sentence.start ??= times[part];
            sentence.end = times[part + 1];
          });
        }
        offset = cueEnd + 1;
      }
      first = last;
    }
    return { rows, timeline };
  }

  function at(timeline, time) {
    let low = 0;
    let high = timeline.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (timeline[middle].start <= time) low = middle + 1;
      else high = middle;
    }
    const index = low - 1;
    return index >= 0 && time < timeline[index].end ? index : -1;
  }

  function highlighter(viewport) {
    let active = [];
    return (nodes, id) => {
      const next = nodes[id] ?? [];
      if (next === active) return;
      for (const node of active) node.classList.remove("is-current");
      for (const node of next) node.classList.add("is-current");
      active = next;
      if (!viewport || !next.length) return;
      const frame = viewport.getBoundingClientRect();
      const line = next[0].getClientRects()[0];
      if (line && (line.top < frame.top + 6 || line.bottom > frame.top + frame.height * .78)) {
        viewport.scrollTop += line.top - frame.top - frame.height * .26;
      }
    };
  }

  return { transcript, at, highlighter };
})();
