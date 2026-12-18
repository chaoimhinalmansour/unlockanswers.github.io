
"use strict";

window.UnlockSpeakingAssignments = (() => {
  const rounds = ["S_H1", "S_H2", "S_H3"];
  const { units, ready } = window.UNLOCK_SPEAKING_CATALOG;
  const available = new Set(ready);

  function books() {
    return [1, 2, 3, 4, 5];
  }

  function forWorksheet(meta, code) {
    if (!meta || !rounds.includes(code)) return null;
    const { book, unit } = meta;
    const lookup = units[book + ":" + unit];
    if (!lookup) return null;
    const round = Number(code.slice(-1));
    const bankId = "B0" + book + "-LS-U" + String(unit).padStart(2, "0");
    const id = bankId + "-H" + round;
    // Book 3 Unit 02 H1 was the original pilot. Keep its practice storage key.
    const attemptId = id === "B03-LS-U02-H1" ? bankId : id;
    const search = new URLSearchParams({ book, unit, assignment: code });
    return {
      book, unit, code, round, bankId, id, attemptId, ready: available.has(id),
      context: "Book " + book + " Unit " + String(unit).padStart(2, "0"),
      href: "speaking.html?" + search, back: "index.html?book=" + book + "&unit=" + unit,
      data: "speaking/data/" + id.toLowerCase() + ".json"
    };
  }

  function fromUrl(search) {
    const query = new URLSearchParams(search);
    if (!query.has("book") && !query.has("unit") && !query.has("assignment")) {
      return forWorksheet({ book: 3, unit: 2 }, "S_H1");
    }
    const book = Number(query.get("book"));
    const unit = Number(query.get("unit"));
    return forWorksheet({ book, unit }, query.get("assignment"));
  }

  function status(student, assignment) {
    if (!assignment.ready) return { name: "筹备中", english: "In Preparation", style: "" };
    try {
      const attempt = window.UnlockSpeakingAttempt.create(student, assignment.attemptId);
      const video = window.UnlockSpeakingAttempt.create(student, assignment.id + "@video-20261216", {
        assignmentId: assignment.attemptId, runId: attempt.runId
      }).read();
      if (video.completedAt) return { name: "已完成", english: "Completed", style: "finished" };
      if (video.revision) return { name: "作答中", english: "In Progress", style: "in-progress" };
      const work = attempt.read();
      if (work.completedAt) return { name: "已完成", english: "Completed", style: "finished" };
      const heard = attempt.readPodcast();
      if (work.revision || heard?.covered > 0 || heard?.phase && heard.phase !== "first") {
        return { name: "作答中", english: "In Progress", style: "in-progress" };
      }
    } catch {
      // Invalid local preview data must not stop the rest of the directory from opening.
    }
    return { name: "未开始", english: "Not Started", style: "" };
  }

  return { books, forWorksheet, fromUrl, status };
})();