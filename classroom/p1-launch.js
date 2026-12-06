"use strict";

(() => {
  const book = document.getElementById("book-select");
  const units = document.getElementById("unit-options");
  const entry = document.getElementById("p1-classroom-entry");
  const link = entry.querySelector("a");
  const ready = new Set(["b03-u02"]);
  const classroom = "?from=classroom";

  function update() {
    const selection = units.querySelector('input[name="unit"]:checked');
    if (!selection) {
      entry.hidden = true;
      return;
    }
    const bookNumber = String(book.value).padStart(2, "0");
    const unitNumber = selection.value.padStart(2, "0");
    const key = "b" + bookNumber + "-u" + unitNumber;
    entry.hidden = !ready.has(key);
    if (entry.hidden) return;
    link.href = key === "b03-u02"
      ? "../practice/preview-p1.html" + classroom
      : "../practice/pe/" + key + "/index.html" + classroom;
  }

  book.addEventListener("change", update);
  units.addEventListener("change", update);
  new MutationObserver(update).observe(units, {childList:true});
  update();

  fetch("p1-available.json")
    .then(response => response.ok ? response.json() : [])
    .then(available => {
      for (const key of available) {
        if (/^b0[1-5]-u(?:0[1-9]|10)$/.test(key)) ready.add(key);
      }
      update();
    })
    .catch(() => {});
})();
