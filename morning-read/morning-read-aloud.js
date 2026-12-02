"use strict";

window.UnlockMorningReadAloud = (() => {
  const words = /[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?(?:[A-Za-z]+|%)?|[A-Za-z]+(?:[’'][A-Za-z]+)*(?:\.[A-Za-z]+)*/g;
  const transition = /(?:welcome to|find out more|visit our website|this is (?:six|6) minute|i(?:'|’)m (?:neil|rob|beth|sam|georgie|georgina|phil|bb)|second listen|join us again|six minutes are up|bye for now|let(?:'|’)s listen again|time for (?:a|our|the) (?:quiz|question)|today(?:'|’)s question|the (?:answer|question) (?:to|is)|your guess|the correct answer|before we (?:reveal|go))/i;
  const opener = /^(?:and |but |so |right[, ]+|well[, ]+|ok(?:ay)?[, ]+|oh[, ]+|yes[, ]+|no[, ]+|now[, ]+|actually[, ]+)+/i;
  const bridge = /^(?:which|and which|and that(?:'|’)s|well that(?:'|’)s|right that(?:'|’)s|they(?:[ ,.])|this means|whereas|although|of course)[ ,.]/i;
  const reducedTitle = new Set(["with","have","from","what","this","that","would","which","could","where","about","they","more","your","when","will","were","does","some","these","their","there","thing","you","why","because","many","been","into","made","like","most","there’s","here","other"]);

  function tokens(text) {
    return Array.from(text.matchAll(words));
  }

  function passage(cues, title, original) {
    const text = original?.text ?? cues.map(cue => cue.en).join(" ");
    return {
      title,
      text,
      translation: cues.map(cue => cue.zh).join(""),
      start: original?.start ?? cues[0].start,
      end: original?.end ?? cues.at(-1).end,
      words: cues.flatMap(cue => cue.words)
    };
  }

  function legacyPassage(episode, index) {
    const item = episode.readings[index];
    const cues = episode.cues.filter(cue => cue.start >= item.start - .003 && cue.end <= item.end + .003);
    return passage(cues, item.title, item);
  }

  function topics(title) {
    return new Set(tokens(title.toLowerCase()).map(word => word[0]).filter(word => word.length > 3 && !reducedTitle.has(word)));
  }

  function heading(text, index) {
    const idea = text.replace(opener, "");
    const definition = /\b(?:called|known as) ["“‘\x27]([^"”’\x27]{4,40})["”’\x27]/i.exec(idea);
    const subject = /^((?:the|an?|some|many|most) [A-Za-z][a-zA-Z -]{4,54}?)\s+(?:is|are|was|were|can|has|have|will|depends?)\b/i.exec(idea);
    const phrase = (definition?.[1] ?? subject?.[1] ?? "").trim();
    if (!phrase || phrase.split(/\s+/).length > 8) return "Passage " + (index + 1);
    return phrase[0].toUpperCase() + phrase.slice(1);
  }

  function candidates(episode, allowDialogue = false) {
    const cues = episode.cues;
    const limit = episode.seconds - 12;
    const titleTerms = topics(episode.title);
    const unique = new Map();
    for (let first = 0; first < cues.length; first++) {
      const opening = cues[first];
      if (opening.start < 17 || opening.end > limit || opening.speaker === "BBC Learning English") continue;
      let wordCount = 0;
      let timedCount = 0;
      let hasTransition = false;
      let titleScore = 0;
      for (let last = first; last < Math.min(cues.length, first + 5); last++) {
        const line = cues[last];
        const previous = cues[last - 1];
        const length = line.end - opening.start;
        if (line.end > limit || length > 24) break;
        if (last > first && (line.start - previous.end > 1.8 || (!allowDialogue && line.speaker !== opening.speaker))) break;
        const lineWords = tokens(line.en);
        wordCount += lineWords.length;
        if (wordCount > 64) break;
        timedCount += lineWords.length === line.words.length ? line.words.length : 0;
        titleScore += lineWords.filter(word => titleTerms.has(word[0].toLowerCase())).length;
        hasTransition ||= transition.test(line.en);
        if (wordCount < 15 || length < 3.5 || timedCount !== wordCount || hasTransition ||
            !/[.!?]["'”’)]?$/.test(line.en) || /^\([^(]+\)$/.test(opening.en)) continue;
        const standalone = opening.en.replace(opener, "");
        const quality = Math.abs(36 - wordCount) * .66 +
          (bridge.test(standalone) ? 6 : 0) + (opening.en.endsWith("?") ? 4 : 0) +
          (line.en.endsWith("?") ? 6 : 0) - Math.min(4, titleScore * 1.25);
        const signature = cues.slice(first, last + 1).map(cue => cue.en.toLowerCase()).join(' ');
        const old = unique.get(signature);
        if (!old || quality < old.quality) unique.set(signature, { first, last, start: opening.start, end: line.end, quality, wordCount, titleScore });
      }
    }
    return [...unique.values()].sort((a, b) => a.end - b.end || a.start - b.start);
  }

  function chooseParagraphs(episode, candidates) {
    if (!candidates.length) return [];
    const goals = episode.readings.map(item => (item.start + item.end) / 2);
    function loss(item, goal) {
      return Math.abs((item.start + item.end) / 2 - goal) * .56 + item.quality;
    }
    let options = candidates.map((item, at) => ({ loss: loss(item, goals[0]), path: [at] }));
    for (const goal of goals.slice(1)) {
      const best = [];
      for (let i = 0; i < options.length; i++) {
        const preceding = best[i - 1];
        const current = options[i];
        best[i] = !preceding || current && current.loss < preceding.loss ? current : preceding;
      }
      options = candidates.map((item, at) => {
        let left = 0;
        let right = at;
        while (left < right) {
          const mid = (left + right) >>> 1;
          if (candidates[mid].end <= item.start - 1.5) left = mid + 1;
          else right = mid;
        }
        const previous = best[left - 1];
        return previous ? { loss: previous.loss + loss(item, goal), path: [...previous.path, at] } : null;
      });
    }
    const picked = options.filter(Boolean).reduce((best, item) => !best || item.loss < best.loss ? item : best, null);
    return picked?.path.map(at => candidates[at]) ?? [];
  }

  const yawning = {
    bounds: [[34, 37], [42, 45], [48, 49], [61, 62], [72, 73]],
    titles: ["Contagious yawning", "Describing behaviour", "What happens in the mind", "Why closeness matters", "Why do we yawn?"],
    setting: "Georgina yawns while talking to Rob. A moment later, Rob yawns too.",
    focus: "Researcher John Drury discusses how one person’s yawn can trigger another. The hosts ask whether we are more likely to yawn when someone we know does, and whether dogs can catch a yawn from their owners.",
    reference: [6, 14]
  };

  function make(episode) {
    const cues = episode.cues;
    if (episode.id === "bbc-200102") {
      const readings = yawning.bounds.map(([first, last], index) => passage(cues.slice(first, last + 1), yawning.titles[index]));
      return {
        readings, setting: yawning.setting, focus: yawning.focus,
        reference: { start: cues[yawning.reference[0]].start, end: cues[yawning.reference[1]].end }
      };
    }
    const possible = candidates(episode);
    const paragraphs = chooseParagraphs(episode, possible);
    const chosen = paragraphs.length === episode.readings.length ? paragraphs : chooseParagraphs(episode, candidates(episode, true));
    const readings = chosen.length === episode.readings.length ? chosen.map(({ first, last }, index) => {
      const lines = cues.slice(first, last + 1);
      return passage(lines, heading(lines[0].en, index));
    }) : episode.readings.map((_, index) => legacyPassage(episode, index));
    const contextual = (fraction, excluded) => {
      const window = episode.seconds * fraction;
      const short = possible.filter(item => item.wordCount <= 42 && item.start < episode.seconds * .63 && !excluded.some(range =>
        item.start < range.end + .5 && item.end > range.start - .5));
      return short.reduce((best, item) => {
        const score = Math.abs(item.start - window) * .38 + item.quality - Math.min(item.titleScore, 3) * 4;
        return !best || score < best.score ? { ...item, score } : best;
      }, null);
    };
    const opening = contextual(.11, readings) ?? contextual(.11, []);
    const detail = contextual(.35, [...readings, ...(opening ? [opening] : [])]) ?? contextual(.35, opening ? [opening] : []);
    const convert = item => item ? cues.slice(item.first, item.last + 1).map(line => line.en).join(" ") : "";
    return {
      readings,
      setting: convert(opening),
      focus: convert(detail),
      reference: opening ? { start: opening.start, end: opening.end } : readings[0]
    };
  }

  return { make, legacyPassage, tokens };
})();
