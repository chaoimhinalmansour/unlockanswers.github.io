
"use strict";

(() => {
  const colors = [
    ["blue", "Light blue"],
    ["green", "Light green"],
    ["pink", "Light pink"]
  ];
  const names = colors.map(([color]) => color);
  const storagePrefix = "unlock.reading-marks.v1:";
  const memory = new Map();
  const highlightName = color => "unlock-reading-" + color;

  function textSpans(root, selector) {
    const spans = [];
    let end = 0;
    for (const block of root.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.length && !node.parentElement.closest("[aria-hidden=true],button,[hidden]")
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      while (walker.nextNode()) {
        const node = walker.currentNode;
        spans.push({ node, start: end, end: end + node.length });
        end += node.length;
      }
      end++;
    }
    return spans;
  }

  function signature(spans) {
    let hash = 2166136261;
    for (const { node } of spans) {
      for (let i = 0; i < node.length; i++) hash = Math.imul(hash ^ node.data.charCodeAt(i), 16777619);
    }
    return (hash >>> 0).toString(36) + ":" + (spans.at(-1)?.end ?? 0);
  }

  function change(marks, range, color) {
    const next = [];
    for (const mark of marks) {
      if (mark.end <= range.start || mark.start >= range.end) {
        next.push(mark);
      } else {
        if (mark.start < range.start) next.push({ ...mark, end: range.start });
        if (mark.end > range.end) next.push({ ...mark, start: range.end });
      }
    }
    if (color) next.push({ ...range, color });
    next.sort((a, b) => a.start - b.start);
    const merged = [];
    for (const mark of next) {
      const last = merged.at(-1);
      if (last && last.color === mark.color && last.end === mark.start) last.end = mark.end;
      else merged.push({ ...mark });
    }
    return merged;
  }

  function mount({ root, blocks, dock, key, enabled = true }) {
    if (!root || !dock || !key || !root.querySelector(blocks)) return null;
    const icons = window.UnlockIcons;
    const events = new AbortController();
    const { signal } = events;
    const cssHighlights = typeof Highlight === "function" && globalThis.CSS?.highlights;
    const storedKey = storagePrefix + encodeURIComponent(key);
    const initial = textSpans(root, blocks);
    const revision = signature(initial);
    const limit = initial.at(-1)?.end ?? 0;

    let saved = memory.get(storedKey);
    try { saved = localStorage.getItem(storedKey) ?? saved; } catch {}
    let marks = [];
    try {
      const state = JSON.parse(saved ?? "null");
      if (state?.revision === revision && Array.isArray(state.marks)) {
        let end = 0;
        marks = state.marks.filter(mark => {
          const valid = mark && Number.isInteger(mark.start) && Number.isInteger(mark.end) &&
            mark.start >= end && mark.end > mark.start && mark.end <= limit && names.includes(mark.color);
          if (valid) end = mark.end;
          return valid;
        });
      }
    } catch {}

    const toolbar = document.createElement("div");
    toolbar.className = "reading-mark-tools";
    toolbar.dataset.readingMarkTools = "";
    toolbar.setAttribute("role", "group");
    toolbar.setAttribute("aria-label", "Passage highlighting");
    toolbar.innerHTML = '<div class="reading-mark-palette" role="group" aria-label="Highlight colour">' +
      colors.map(([color, label]) => '<button type="button" data-mark-color="' + color + '" aria-label="' +
        label + '" title="' + label + '" aria-pressed="false">' + icons.svg("swatch") + "</button>").join("") +
      '</div><button type="button" data-mark-apply>' + icons.svg("swatch") + 'Highlight</button>' +
      '<button type="button" class="reading-mark-clear" data-mark-clear aria-label="Clear selected highlighting" ' +
      'title="Clear selected highlighting">' + icons.svg("close") + '</button>' +
      '<span class="reading-mark-status" role="status"></span>';
    const menu = document.createElement("div");
    menu.className = "reading-mark-menu";
    menu.hidden = true;
    menu.innerHTML = '<button type="button" data-mark-menu-apply>' + icons.svg("swatch") +
      'Highlight</button><button type="button" data-mark-menu-clear>Clear highlight</button>';
    document.body.append(menu);
    dock.insertBefore(toolbar, dock.querySelector(":scope > [data-action=submit-first], :scope > [data-action=submit-second], :scope > #p1-submit"));
    const palette = [...toolbar.querySelectorAll("[data-mark-color]")];
    const apply = toolbar.querySelector("[data-mark-apply]");
    const clear = toolbar.querySelector("[data-mark-clear]");
    const menuClear = menu.querySelector("[data-mark-menu-clear]");
    const status = toolbar.querySelector(".reading-mark-status");

    let color = "blue";
    let retained = null;
    let lastPointer = "mouse";

    function nativeRange() {
      if (!enabled) return null;
      const selection = document.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return null;
      const range = selection.getRangeAt(0);
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer) ||
          !range.toString().trim()) return null;
      let first = null;
      let last = null;
      for (const span of textSpans(root, blocks)) {
        if (!range.intersectsNode(span.node)) continue;
        const from = range.startContainer === span.node ? range.startOffset : 0;
        const to = range.endContainer === span.node ? range.endOffset : span.node.length;
        if (to <= from) continue;
        if (first === null) first = span.start + from;
        last = span.start + to;
      }
      return last > first && first !== null ? { start:first, end:last } : null;
    }

    const selection = () => enabled ? nativeRange() || retained : null;

    function sync() {
      const range = selection();
      const overlaps = range && marks.some(mark => mark.start < range.end && mark.end > range.start);
      toolbar.dataset.activeMarkColor = menu.dataset.activeMarkColor = color;
      toolbar.dataset.markingEnabled = String(enabled);
      toolbar.title = enabled ? "" : "Finish listening to enable highlighting.";
      for (const button of palette) {
        button.disabled = !enabled;
        button.setAttribute("aria-pressed", String(button.dataset.markColor === color));
      }
      apply.disabled = !range;
      clear.disabled = menuClear.disabled = !overlaps;
    }

    function forEachSlice(spans, write) {
      let first = 0;
      for (const span of spans) {
        while (first < marks.length && marks[first].end <= span.start) first++;
        const parts = [];
        for (let i = first; i < marks.length && marks[i].start < span.end; i++) {
          const mark = marks[i];
          parts.push({ start:Math.max(mark.start,span.start)-span.start,
            end:Math.min(mark.end,span.end)-span.start, color:mark.color });
        }
        if (parts.length) write(span.node, parts);
      }
    }

    function removePaint() {
      if (cssHighlights) {
        for (const color of names) cssHighlights.delete(highlightName(color));
      } else {
        const parents = new Set();
        for (const wrap of root.querySelectorAll("mark[data-reading-mark]")) {
          parents.add(wrap.parentNode);
          wrap.replaceWith(...wrap.childNodes);
        }
        for (const parent of parents) parent.normalize();
      }
    }

    function paint() {
      removePaint();
      const spans = textSpans(root, blocks);
      if (cssHighlights) {
        const ranges = Object.fromEntries(names.map(color => [color, []]));
        forEachSlice(spans, (node, parts) => {
          for (const part of parts) {
            const range = document.createRange();
            range.setStart(node, part.start);
            range.setEnd(node, part.end);
            ranges[part.color].push(range);
          }
        });
        for (const color of names) {
          if (ranges[color].length) cssHighlights.set(highlightName(color), new Highlight(...ranges[color]));
        }
        return;
      }

      forEachSlice(spans, (node, parts) => {
        const fragment = document.createDocumentFragment();
        let offset = 0;
        for (const part of parts) {
          fragment.append(node.data.slice(offset,part.start));
          const mark = document.createElement("mark");
          mark.dataset.readingMark = part.color;
          mark.textContent = node.data.slice(part.start,part.end);
          fragment.append(mark);
          offset = part.end;
        }
        fragment.append(node.data.slice(offset));
        node.replaceWith(fragment);
      });
    }

    function applySelection(nextColor) {
      const range = selection();
      if (!range) return;
      marks = change(marks, range, nextColor);
      const value = JSON.stringify({ revision, marks });
      memory.set(storedKey,value);
      try { localStorage.setItem(storedKey,value); } catch {}
      retained = null;
      menu.hidden = true;
      document.getSelection()?.removeAllRanges();
      paint();
      sync();
      status.textContent = nextColor ? "Selected text highlighted." : "Selected highlighting cleared.";
    }

    for (const button of palette) {
      button.addEventListener("click", () => {
        color = button.dataset.markColor;
        sync();
      }, { signal });
    }
    apply.addEventListener("click", () => applySelection(color), { signal });
    clear.addEventListener("click", () => applySelection(null), { signal });
    menu.querySelector("[data-mark-menu-apply]").addEventListener("click", () => applySelection(color), { signal });
    menuClear.addEventListener("click", () => applySelection(null), { signal });

    function keep() { retained = nativeRange() || retained; }
    for (const surface of [toolbar,menu]) {
      surface.addEventListener("pointerdown",keep,{ signal });
      surface.addEventListener("focusin",keep,{ signal });
    }
    document.addEventListener("selectionchange",sync,{ signal });
    document.addEventListener("pointerdown",event => {
      if (toolbar.contains(event.target) || menu.contains(event.target)) return;
      lastPointer = event.pointerType || "mouse";
      if (event.button !== 2 || !root.contains(event.target)) {
        retained = null;
        menu.hidden = true;
      }
    },{ signal });
    root.addEventListener("contextmenu",event => {
      if (!enabled || (event.pointerType || lastPointer) !== "mouse") return;
      retained = selection();
      if (!retained) return;
      event.preventDefault();
      menu.hidden = false;
      menu.style.left = Math.max(8,Math.min(event.clientX,innerWidth-menu.offsetWidth-8)) + "px";
      menu.style.top = Math.max(8,Math.min(event.clientY,innerHeight-menu.offsetHeight-8)) + "px";
      sync();
    },{ signal });
    document.addEventListener("keydown",event => {
      if (event.key === "Escape" && !menu.hidden) menu.hidden = true;
    },{ signal });

    paint();
    sync();
    return {
      setEnabled(value) {
        enabled = value;
        if (!enabled) {
          retained = null;
          menu.hidden = true;
        }
        sync();
      },
      refresh: paint,
      destroy() {
        events.abort();
        removePaint();
        toolbar.remove();
        menu.remove();
      }
    };
  }

  window.UnlockReadingMarking = Object.freeze({ mount });
})();
