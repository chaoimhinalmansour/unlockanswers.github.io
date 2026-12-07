(() => {
  "use strict";

  const isLetter = character => /^[\p{L}\p{N}]/u.test(character);
  const isSpace = character => /^\s$/u.test(character);
  const characters = text => Array.from(text.matchAll(/[\p{L}\p{N}]\p{M}*|[\s\S]/gu), match => match[0]);
  const comparable = text => text.normalize("NFC").toLowerCase()
    .replace(/[‘’]/g, "'").replace(/[‐‑]/g, "-").replace(/\s+/g, " ");

  function layout(answer, typed) {
    const source = characters(typed);
    let cursor = 0;
    let offset = 0;
    const slots = characters(answer).map(character => {
      const fixed = !isLetter(character);
      const start = offset;
      let entered = "";
      if (cursor < source.length && (!fixed || comparable(character) === comparable(source[cursor]))) {
        entered = source[cursor++];
        offset += entered.length;
      }
      return { character, fixed, entered, start, end: offset };
    });
    while (cursor < source.length) {
      const entered = source[cursor++];
      slots.push({ character: "", fixed: false, entered, start: offset, end: offset + entered.length });
      offset += entered.length;
    }
    let lastEntered = slots.length - 1;
    while (lastEntered >= 0 && !slots[lastEntered].entered) lastEntered--;
    const filled = lastEntered >= 0 && slots.every(slot => slot.fixed || slot.entered);
    const value = slots.slice(0, filled ? slots.length : lastEntered + 1)
      .map(slot => slot.fixed ? slot.character : slot.entered).join("");
    return { slots, value };
  }

  function mount(input, { answer, alternatives = [], accepts, markLetters = false }) {
    const field = input.parentElement;
    const mirror = document.createElement("div");
    const keys = alternatives.filter(key => key !== answer);
    let showHint = false;
    let displayed = [];
    field.classList.add("spelling-slot-field");
    mirror.className = "spelling-slot-rows";
    mirror.setAttribute("aria-hidden", "true");
    input.classList.add("spelling-slot-input");
    input.before(mirror);

    function read() {
      const typed = input.value;
      const key = comparable(typed.trim());
      const explicit = keys.find(alternative => comparable(alternative) === key);
      const result = layout(explicit || answer, typed);
      // Keep the original grader's accepted variants and capitalization feedback.
      if (accepts?.(typed)) result.value = typed;
      return result;
    }

    function draw(hint = showHint) {
      showHint = hint;
      const { slots } = read();
      const focused = document.activeElement === input && !input.disabled && !input.readOnly;
      const from = input.selectionStart ?? 0;
      const to = input.selectionEnd ?? from;
      const caret = focused && from === to
        ? slots.find(slot => !slot.fixed && (!slot.entered || slot.end > from)) : null;
      let row = document.createElement("span");
      row.className = "spelling-slot-word";
      const rows = [row];
      let width = 0;
      let lastLetter;
      displayed = [];
      for (const slot of slots) {
        if (slot.fixed && isSpace(slot.character)) {
          row = document.createElement("span");
          row.className = "spelling-slot-word";
          rows.push(row);
          width += 1;
          continue;
        }
        const cell = document.createElement("span");
        if (slot.fixed) {
          cell.className = "spelling-slot-separator";
          cell.textContent = slot.character;
          width += 0.55;
        } else {
          cell.className = "spelling-slot-letter";
          cell.textContent = slot.entered || (showHint ? slot.character : "");
          if (focused && from < slot.end && to > slot.start) cell.classList.add("is-selected");
          if (slot.entered && markLetters) {
            cell.classList.add(comparable(slot.entered) === comparable(slot.character) ? "is-correct" : "is-incorrect");
          } else if (showHint && !slot.entered) {
            cell.classList.add("pcv-letter-hint");
          }
          if (slot === caret) cell.classList.add("has-caret");
          displayed.push({ cell, slot });
          lastLetter = cell;
          width += 1;
        }
        row.append(cell);
      }
      if (focused && from === to && !caret) lastLetter?.classList.add("has-trailing-caret");
      field.style.setProperty("--spelling-slot-width", String(Math.max(width, 1)));
      mirror.replaceChildren(...rows.filter(word => word.childElementCount));
    }

    function placeCaret(event) {
      if (event.detail !== 1 || input.selectionStart !== input.selectionEnd || input.readOnly) return;
      let closest;
      let distance = Infinity;
      for (const item of displayed) {
        const bounds = item.cell.getBoundingClientRect();
        const deltaY = Math.abs(event.clientY - (bounds.top + bounds.height / 2));
        const deltaX = Math.abs(event.clientX - (bounds.left + bounds.width / 2));
        const score = deltaY ** 2 + deltaX ** 2;
        if (score < distance) {
          distance = score;
          closest = { ...item, bounds };
        }
      }
      if (!closest) return;
      const { slot, bounds } = closest;
      const offset = event.clientX >= bounds.left + bounds.width / 2 ? slot.end : slot.start;
      input.setSelectionRange(offset, offset);
      draw();
    }

    for (const event of ["input", "compositionend", "focus", "blur", "select", "keyup"]) {
      input.addEventListener(event, () => draw());
    }
    input.addEventListener("click", placeCaret);
    draw();
    return { value: () => read().value, showHint: draw };
  }

  window.UnlockSpellingSlots = { mount };
})();
