"use strict";
(() => {
  const pane = document.getElementById("p1-reading-pane");
  const dock = document.getElementById("practice-operations");
  const icons = window.UnlockIcons;
  if (!pane || !dock || !icons) return;
  let marking;
  const labels = new WeakMap();
  function iconize(button, glyph, allowed) {
    if (!button) return;
    const svg = button.querySelector('svg[data-unlock-icon]');
    if (button.dataset.readingP1Icon && !svg) {
      delete button.dataset.readingP1Icon;
      button.classList.remove('reading-icon-only', 'unlock-icon-indicator');
      button.removeAttribute('aria-label');
    }
    if (!allowed) {
      if (button.dataset.readingP1Icon && labels.has(button)) {
        button.replaceChildren(...labels.get(button));
        labels.delete(button);
        delete button.dataset.readingP1Icon;
        button.classList.remove('reading-icon-only', 'unlock-icon-indicator');
        button.removeAttribute('aria-label');
      }
      return;
    }
    if (button.dataset.readingP1Icon === glyph && svg) return;
    labels.set(button,[...button.childNodes].map(node => node.cloneNode(true)));
    button.setAttribute('aria-label',button.textContent.trim());
    button.dataset.readingP1Icon = glyph;
    button.classList.add('reading-icon-only', 'unlock-icon-indicator');
    button.innerHTML = icons.svg(glyph);
  }
  function sync() {
    const root = pane.querySelector(".p1-reading-text");
    const active = !pane.hidden && !pane.closest("[hidden]") && root;
    dock.closest("#practice-surface")?.classList.toggle("reading-icon-chrome", Boolean(active));
    if (!active) { marking?.destroy(); marking = null; }
    else if (!marking) {
      const session = window.UnlockSession;
      const activeStudent = session?.current();
      const learner = activeStudent?.role === "student" ? session.student(activeStudent) : null;
      const id = learner?.studentId ?? learner?.storageName ?? learner?.name ?? "preview";
      marking = window.UnlockReadingMarking.mount({ root, blocks: ".passage > p", dock,
        key: id + ":P1:" + location.pathname, enabled: true });
    }
    const next = document.getElementById("p1-next");
    const submit = document.getElementById("p1-submit");
    iconize(document.getElementById("p1-prev"),"arrow-left",active);
    iconize(next,"arrow-right",active && (next?.dataset.readingP1Icon && next.querySelector("svg") || /Next|下一题/i.test(next?.textContent ?? "")));
    iconize(submit,"send",active && (submit?.dataset.readingP1Icon && submit.querySelector("svg") || /Submit|提交/.test(submit?.textContent ?? "")));
  }
  new MutationObserver(sync).observe(pane,{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(sync).observe(dock,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden"]});
  sync();
})();
