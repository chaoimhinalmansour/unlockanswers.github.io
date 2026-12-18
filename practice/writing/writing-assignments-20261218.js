"use strict";

window.UnlockWritingAssignments = (() => {
  const counts = [0, 8, 8, 8, 8, 10];
  const edition = "20261218.writing";
  const limits = ["W_H1", "W_H2", "W_H3"];
  const pad = value => String(value).padStart(2, "0");

  function forWorksheet(meta, code) {
    if (!meta || !limits.includes(code)) return null;
    const { book, unit } = meta;
    if (!Number.isInteger(book) || !Number.isInteger(unit) || !counts[book] || unit < 1 || unit > counts[book]) return null;
    const tier = Number(code.at(-1));
    const id = "B" + book + "U" + pad(unit) + "/" + code;
    const query = new URLSearchParams({ book, unit, assignment: code });
    return {
      id, book, unit, code, tier, edition, key: "b" + book + "u" + pad(unit) + "h" + tier,
      title: "Writing H" + tier, context: "Book " + book + " Unit " + pad(unit),
      href: "writing.html?" + query, back: "index.html?book=" + book + "&unit=" + unit
    };
  }

  function fromUrl(search) {
    const query = new URLSearchParams(search);
    return forWorksheet({ book: Number(query.get("book")), unit: Number(query.get("unit")) }, query.get("assignment"));
  }

  function key(student, assignment) {
    const id = student.studentId ?? student.storageName ?? student.name;
    return "unlock.writing.work.v1:" + encodeURIComponent(id) + ":" + assignment.id;
  }

  function freshWork() {
    const task = () => ({ step: 1, first: "", revision: null, draftSaved: false, reviewed: false, finished: false });
    return { task: 1, tasks: [task(), task()], startedAt: null, submittedAt: null };
  }

  function parseShelf(raw) {
    if (!raw) return { sequence: 0, attempts: [freshWork()] };
    const value = JSON.parse(raw);
    if (!Number.isInteger(value.sequence) || !Array.isArray(value.attempts) || !value.attempts.length ||
        !value.attempts.every(attempt => [1, 2].includes(attempt?.task) && Array.isArray(attempt.tasks) &&
          attempt.tasks.length === 2 && attempt.tasks.every(task => [1, 2, 3].includes(task?.step) &&
            typeof task.first === "string" && (task.revision === null || typeof task.revision === "string")))) {
      throw new Error("Saved writing could not be opened.");
    }
    return value;
  }

  function read(student, assignment) {
    return parseShelf(localStorage.getItem(key(student, assignment)));
  }

  function write(student, assignment, shelf) {
    const current = read(student, assignment);
    if (current.sequence !== shelf.sequence) return null;
    const saved = { sequence: shelf.sequence + 1, attempts: shelf.attempts };
    localStorage.setItem(key(student, assignment), JSON.stringify(saved));
    return saved;
  }

  function reset(student, assignment, saved) {
    return write(student, assignment, { ...saved, attempts: [...saved.attempts, freshWork()] });
  }

  function status(student, assignment) {
    try {
      const work = read(student, assignment).attempts.at(-1);
      if (work.submittedAt) return { name: "已完成", english: "Completed", style: "finished" };
      if (work.tasks.some(task => task.first.trim() || task.revision?.trim())) {
        return { name: "作答中", english: "In Progress", style: "in-progress" };
      }
    } catch {}
    return { name: "未开始", english: "Not Started", style: "" };
  }

  return { counts, forWorksheet, fromUrl, key, freshWork, read, write, reset, status };
})();