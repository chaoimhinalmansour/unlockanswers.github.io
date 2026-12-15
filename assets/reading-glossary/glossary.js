
"use strict";

(() => {
  const icon = window.UnlockIcons.svg("book-open");
  const closeIcon = window.UnlockIcons.svg("close");

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  const viewport = window.visualViewport;

  function viewportBounds() {
    return {
      x: viewport?.offsetLeft || 0,
      y: viewport?.offsetTop || 0,
      width: viewport?.width || document.documentElement.clientWidth,
      height: viewport?.height || document.documentElement.clientHeight
    };
  }

  function createDefinitions() {
    const bubble = make("aside", "reading-glossary-definition");
    bubble.id = "reading-glossary-definition";
    bubble.setAttribute("role", "status");
    bubble.hidden = true;
    const header = make("div", "reading-glossary-definition-header");
    const headword = make("strong", "reading-glossary-definition-word");
    headword.lang = "en";
    const partOfSpeech = make("span", "reading-glossary-definition-pos");
    partOfSpeech.lang = "en";
    const meaning = make("p", "reading-glossary-definition-meaning");
    meaning.lang = "zh-CN";
    header.append(headword, partOfSpeech);
    bubble.append(header, meaning);
    document.body.append(bubble);
    let active = null;
    let anchor = null;

    function position() {
      if (!active) return;
      const { x, y, width, height } = viewportBounds();
      const target = anchor.getBoundingClientRect();
      const scroller = anchor.closest("#reading-screen, #question-screen, .reading-glossary-popover-body");
      const clip = scroller?.getBoundingClientRect();
      if (!anchor.isConnected || target.bottom <= Math.max(y, clip?.top ?? y)
          || target.top >= Math.min(y + height, clip?.bottom ?? y + height)) {
        hide();
        return;
      }

      const margin = 10;
      const gap = 8;
      bubble.style.maxInlineSize = Math.min(260, width - margin * 2) + "px";
      const wide = bubble.offsetWidth;
      const high = bubble.offsetHeight;
      const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
      const minLeft = x + margin;
      const maxLeft = x + width - wide - margin;
      const minTop = y + margin;
      const maxTop = y + height - high - margin;
      const right = target.right + gap;
      const leftOfTerm = target.left - wide - gap;
      let left, top, pointer, placement;
      if (active.control.classList.contains("reading-glossary-table-term")
          && (right <= maxLeft || leftOfTerm >= minLeft)) {
        const center = (target.top + target.bottom) / 2;
        placement = right <= maxLeft ? "right" : "left";
        left = placement === "right" ? right : leftOfTerm;
        top = clamp(center - high / 2, minTop, maxTop);
        pointer = clamp(center - top, 10, high - 10);
      } else {
        const center = (target.left + target.right) / 2;
        const below = target.bottom + gap;
        placement = below <= maxTop ? "below" : "above";
        left = clamp(center - wide / 2, minLeft, maxLeft);
        top = clamp(placement === "below" ? below : target.top - high - gap, minTop, maxTop);
        pointer = clamp(center - left, 10, wide - 10);
      }
      bubble.dataset.placement = placement;
      bubble.style.left = left + "px";
      bubble.style.top = top + "px";
      bubble.style.setProperty("--term-pointer", pointer + "px");
    }

    function outside(event) {
      if (!bubble.contains(event.target) && !active.parts.some(part => part.contains(event.target))) hide();
    }

    function escape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      hide();
    }

    function watch(method) {
      document[method]("pointerdown", outside, true);
      document[method]("keydown", escape, true);
      document[method]("scroll", position, true);
      window[method]("resize", position);
      viewport?.[method]("resize", position);
      viewport?.[method]("scroll", position);
    }

    function hide() {
      if (!active) return;
      active.control.setAttribute("aria-expanded", "false");
      active.control.removeAttribute("aria-describedby");
      active = null;
      anchor = null;
      bubble.hidden = true;
      watch("removeEventListener");
    }

    function toggle(term, clickedPart) {
      const close = active === term;
      hide();
      if (close) return;
      active = term;
      anchor = clickedPart;
      headword.textContent = term.item.base;
      partOfSpeech.textContent = term.item.pos;
      meaning.textContent = term.item.zh;
      term.control.setAttribute("aria-expanded", "true");
      term.control.setAttribute("aria-describedby", bubble.id);
      bubble.hidden = false;
      watch("addEventListener");
      position();
    }

    function bind(control, item, parts = [control]) {
      const term = { control, item, parts };
      control.setAttribute("aria-controls", bubble.id);
      control.setAttribute("aria-expanded", "false");
      for (const part of parts) part.addEventListener("click", () => toggle(term, part));
      if (control.tagName === "BUTTON") return;
      control.setAttribute("role", "button");
      control.setAttribute("aria-label", item.source);
      control.tabIndex = 0;
      control.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) toggle(term, control);
      });
    }

    return {
      bind,
      hide,
      contains(target) { return !bubble.hidden && bubble.contains(target); },
      dispose() { hide(); bubble.remove(); }
    };
  }

  function wordTable(items, definitions) {
    const table = make("table", "reading-glossary-table");
    const header = table.createTHead().insertRow();
    for (const [label, language] of [["Word or phrase", "en"], ["词性", "zh-CN"], ["文中义", "zh-CN"]]) {
      const cell = make("th", "", label);
      cell.scope = "col";
      cell.lang = language;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const item of items) {
      const row = body.insertRow();
      const term = make("button", "reading-glossary-table-term", item.base);
      term.type = "button";
      term.lang = "en";
      definitions.bind(term, item);
      row.insertCell().append(term);
      for (const [word, language] of [[item.pos, "en"], [item.zh, "zh-CN"]]) {
        const cell = row.insertCell();
        cell.lang = language;
        cell.textContent = word;
      }
    }
    return table;
  }

  function markText(readingPane, items, definitions) {
    const blocks = new Map();
    for (const item of items) {
      if (!blocks.has(item.part)) blocks.set(item.part, []);
      blocks.get(item.part).push(item);
    }
    const matches = [];
    for (const [part, words] of blocks) {
      const paragraph = part === "lead" ? readingPane.querySelector(".passage-lead")
        : readingPane.querySelector('[data-paragraph="' + part + '"] p');
      if (!paragraph) return;
      const text = paragraph.textContent;
      words.sort((left, right) => left.start - right.start);
      if (words.some((word, index) => text.slice(word.start, word.end) !== word.source
          || word.start < (words[index - 1]?.end ?? 0))) return;
      const spans = words.map(word => ({ word, parts: [] }));
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      let previous = 0;
      let point = 0;
      for (let node = walker.nextNode(); node && point < spans.length; node = walker.nextNode()) {
        const end = previous + node.length;
        while (point < spans.length && spans[point].word.start < end) {
          const { word, parts } = spans[point];
          const from = Math.max(0, word.start - previous);
          const to = Math.min(node.length, word.end - previous);
          if (from < to) parts.push({ node, from, to });
          if (word.end > end) break;
          point++;
        }
        previous = end;
      }
      if (point !== spans.length || spans.some(span => !span.parts.length)) return;
      matches.push(...spans);
    }

    // Wrap from the end so earlier offsets in the same text node are preserved.
    for (const { word, parts } of matches.reverse()) {
      const triggers = [];
      for (const { node, from, to } of parts.reverse()) {
        if (to < node.length) node.splitText(to);
        const term = from > 0 ? node.splitText(from) : node;
        const trigger = make("span", "reading-glossary-passage-term");
        const label = make("span", "reading-glossary-term-text");
        term.replaceWith(trigger);
        label.append(term);
        trigger.append(label);
        triggers.unshift(trigger);
      }
      const marker = make("sup", "reading-glossary-mark");
      marker.setAttribute("aria-hidden", "true");
      marker.innerHTML = window.UnlockIcons.svg("asterisk");
      triggers[triggers.length - 1].append(marker);
      definitions.bind(triggers[0], word, triggers);
    }
  }

  function addPreview(listenPanel, items, definitions) {
    const preview = make("section", "reading-glossary-preview");
    const heading = make("h3", "", "Word Help");
    heading.id = "reading-glossary-preview-heading";
    preview.setAttribute("aria-labelledby", heading.id);
    preview.append(heading, wordTable(items, definitions));
    listenPanel.append(preview);
  }

  function addPopover(title, readingPane, items, definitions) {
    const button = make("button", "reading-glossary-toggle");
    button.type = "button";
    button.title = "Word help";
    button.setAttribute("aria-label", "Word help");
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "reading-glossary-popover");
    button.innerHTML = icon;
    title.append(button);

    const pane = make("section", "reading-glossary-popover");
    pane.id = "reading-glossary-popover";
    pane.setAttribute("role", "dialog");
    pane.setAttribute("aria-labelledby", "reading-glossary-title");
    const header = make("header", "reading-glossary-popover-header");
    const heading = make("h2", "", "Word Help");
    heading.id = "reading-glossary-title";
    const dismiss = make("button", "reading-glossary-close");
    dismiss.type = "button";
    dismiss.title = "Close word help";
    dismiss.setAttribute("aria-label", "Close word help");
    dismiss.innerHTML = closeIcon;
    header.append(heading, dismiss);
    const content = make("div", "reading-glossary-popover-body");
    content.append(wordTable(items, definitions));
    pane.append(header, content);

    function position() {
      const anchor = button.getBoundingClientRect();
      const { x, y, width: wide, height: high } = viewportBounds();
      const margin = 12;
      const width = Math.min(420, wide - margin * 2);
      const left = Math.max(x + margin, Math.min(anchor.right - width, x + wide - width - margin));
      pane.style.inlineSize = width + "px";
      pane.style.maxBlockSize = Math.min(480, high - margin * 2) + "px";
      const height = pane.offsetHeight;
      const below = anchor.bottom + 6;
      const above = anchor.top - height - 6;
      const top = below + height <= y + high - margin ? below : above;
      pane.style.left = left + "px";
      pane.style.top = Math.max(y + margin, Math.min(top, y + high - height - margin)) + "px";
    }

    function outside(event) {
      if (!pane.contains(event.target) && !button.contains(event.target) && !definitions.contains(event.target)) hide(false);
    }

    function escape(event) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        hide(true);
      }
    }

    function watch(method) {
      document[method]("pointerdown", outside, true);
      document[method]("keydown", escape);
      window[method]("resize", position);
      readingPane[method]("scroll", position);
      viewport?.[method]("resize", position);
      viewport?.[method]("scroll", position);
    }

    function show() {
      definitions.hide();
      document.body.append(pane);
      button.setAttribute("aria-expanded", "true");
      position();
      watch("addEventListener");
      dismiss.focus({ preventScroll: true });
    }

    function hide(restoreFocus) {
      if (!pane.isConnected) return;
      definitions.hide();
      pane.remove();
      button.setAttribute("aria-expanded", "false");
      watch("removeEventListener");
      if (restoreFocus && button.isConnected) button.focus({ preventScroll: true });
    }

    button.addEventListener("click", () => {
      if (pane.isConnected) hide(true);
      else show();
    });
    dismiss.addEventListener("click", () => hide(true));
    return { dispose: () => hide(false) };
  }

  function mount({ form, readingPane, listenPanel }) {
    const entry = window.UnlockReadingGlossaryData?.[form.id];
    if (!entry || entry.passage !== form.bodyHash || entry.items.length !== 10) return;
    const definitions = createDefinitions();
    markText(readingPane, entry.items, definitions);
    let popover;
    if (listenPanel) {
      addPreview(listenPanel, entry.items, definitions);
    } else {
      const title = readingPane.querySelector(".reading-narration-title");
      if (title?.querySelector(".reading-narration-speaker")) {
        popover = addPopover(title, readingPane, entry.items, definitions);
      }
    }
    return {
      dispose() {
        popover?.dispose();
        definitions.dispose();
      }
    };
  }

  window.UnlockReadingGlossary = { mount };
})();
