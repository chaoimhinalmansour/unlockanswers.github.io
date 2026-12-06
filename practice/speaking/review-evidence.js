"use strict";

window.UnlockSpeakingEvidence = (() => {
  const materialId = "speaking-programme-transcript";
  const clock = seconds => {
    const whole = Math.max(0, Math.floor(Number(seconds) || 0));
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  };

  function transcript(data, cues = data.episodeCues, start = data.lesson?.reference?.start) {
    if (!Array.isArray(cues)) return null;
    const passages = cues.filter(cue => cue && typeof cue.en === "string" && cue.en.trim())
      .map(cue => ({
        label: [clock(cue.start), cue.speaker].filter(Boolean).join(" "),
        text: cue.en,
        ...(Number.isFinite(cue.start) ? { start: cue.start } : {})
      }));
    return passages.length ? {
      id: materialId, number: 1, kind: "passage",
      label: data.episodeData?.title || "Programme transcript",
      passages, ...(Number.isFinite(start) ? { referenceStart: start } : {})
    } : null;
  }

  return { transcript, clock };
})();
