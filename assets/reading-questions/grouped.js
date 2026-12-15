
"use strict";

(() => {
  const { escapeHTML: esc } = window.UnlockRules;
  const icons = window.UnlockIcons;
  const native = window.UnlockWorkbench;
  const originalRender = native.render;
  const config = {
    headings: { title:"List of Headings", targets:"Paragraphs to match" },
    information: { title:"Paragraphs", targets:"Statements to match" }
  };
  const instructions = {
    headings: "Match the listed paragraphs to headings from the list. Use each heading at most once.",
    information: "Select the paragraph that contains each piece of information. A paragraph letter may be used more than once.",
    judgment: "For each statement, decide whether it agrees with the passage.",
    single: "For each question, choose one letter from A to D.",
    double: "For each question, choose <strong>TWO</strong> letters from A to E."
  };
  const judgment = '<dl class="tf-rules"><div><dt>TRUE</dt><dd>The statement agrees with the passage.</dd></div>' +
    '<div><dt>FALSE</dt><dd>The statement contradicts the passage.</dd></div>' +
    '<div><dt>NOT GIVEN</dt><dd>The passage neither confirms nor contradicts the statement.</dd></div></dl>';

  const form = worksheet => worksheet?.sheet?.readingForm;
  const headingBank = (worksheet, group) => group.kind === "headings" ? group.headings
    : form(worksheet).paragraphs.map(({ label }) => [label, "Paragraph " + label]);
  function groupFor(worksheet, number) {
    const groups = worksheet.sheet.readingGroups;
    const index = groups.findIndex(item => item.start <= number && number <= item.end);
    if (index <= 1 && groups[0]?.kind === "summary" && groups[1]?.kind === "summary") {
      return { ...groups[0], end: groups[1].end, sections: groups.slice(0,2) };
    }
    return groups[index];
  }

  function answer(attempt, q) {
    if (attempt.second) return attempt.second.answers[q.id];
    if (attempt.first?.results[q.id] === "correct") return attempt.first.answers[q.id];
    return attempt.draft[q.id] ?? "";
  }

  function result(attempt, q) {
    return attempt.second?.results[q.id] || (attempt.first?.results[q.id] === "correct" ? "correct" : "");
  }

  function checked(value) { return value ? " checked" : ""; }
  function disabled(value) { return value ? " disabled" : ""; }
  function stateAttributes(q, attempt, current) {
    return 'id="item-' + esc(q.id) + '" data-reading-item="' + esc(q.id) + '" data-grade="' +
      result(attempt,q) + '"' + (current?.id === q.id ? ' aria-current="step"' : "");
  }

  function choiceHTML(q, attempt, view, kind) {
    const value = answer(attempt,q);
    const multi = q.type === "multi";
    const selected = multi && Array.isArray(value) ? value : [];
    const label = '<p class="stem" id="reading-stem-' + q.number + '"><span class="stem-number">' +
      q.number + "</span><span>" + esc(q.prompt) + "</span></p>";
    const options = q.options.map(([key, text]) => {
      const on = multi ? selected.includes(key) : key === value;
      const lock = !view.editable(q) || (multi && !on && selected.length >= q.pick);
      return '<label class="choice' + (on ? " is-selected" : "") + (lock ? " is-disabled" : "") + '">' +
        '<input type="' + (multi ? "checkbox" : "radio") + '" name="' + esc(q.id) + '" data-answer="' +
        esc(q.id) + '" data-unlock-choice value="' + esc(key) + '"' + checked(on) + disabled(lock) + ">" +
        icons.choice(multi) + '<span class="choice-text">' +
        (key === text ? esc(text) : '<strong class="choice-letter">' + esc(key) + "</strong>" + esc(text)) +
        "</span></label>";
    }).join("");
    const picks = multi ? '<p class="pick-status" data-reading-picks="' + esc(q.id) + '">' +
      selected.length + " / " + q.pick + " selected</p>" : "";
    return '<article class="item" tabindex="-1" ' + stateAttributes(q,attempt,view.current) + ">" + label + picks +
      '<div class="options' + (kind === "judgment" ? " compact-options" : "") +
      '" role="group" aria-labelledby="reading-stem-' + q.number + '">' + options + "</div></article>";
  }

  function summaryHTML(questions, group, attempt, view) {
    const byNumber = new Map(questions.map(q => [q.number,q]));
    return (group.sections || [group]).map(section => {
      const content = esc(section.passage).replace(/\((\d+)\) _____/g,(match,n) => {
        const q = byNumber.get(Number(n));
        if (!q) return match;
        return '<label class="gap" ' + stateAttributes(q,attempt,view.current) + '><span class="gap-number">' + n +
          '</span><input type="text" data-answer="' + esc(q.id) + '" aria-label="Question ' + n +
          '" value="' + esc(answer(attempt,q)) + '" spellcheck="false"' + disabled(!view.editable(q)) + "></label>";
      });
      return '<section class="summary-section"><h3 class="summary-title">' + esc(section.heading) +
        '</h3><p class="summary-text">' + content + "</p></section>";
    }).join("");
  }

  function matchesHTML(worksheet, questions, group, attempt, view) {
    const bank = headingBank(worksheet,group);
    const active = view.current;
    const fixed = group.kind === "headings";
    const current = String(answer(attempt,active));
    const targets = questions.map(q => '<button type="button" class="match-target" ' +
      stateAttributes(q,attempt,view.current) + ' data-reading-target="' + esc(q.id) + '">' +
      (fixed ? '<span class="match-paragraph">' + esc(q.prompt.split(" ").at(-1)) + "</span>" : "") +
      '<span class="match-number">' + q.number + '</span>' +
      (fixed ? "" : '<span class="match-stem">' + esc(q.prompt) + "</span>") +
      '<span class="match-value">' + esc(String(answer(attempt,q))) + "</span></button>").join("");
    const options = bank.map(([key,sentence]) => {
      const owner = fixed ? questions.find(q => String(answer(attempt,q)) === key) : null;
      const locked = !view.editable(active) || (owner && owner.id !== active.id);
      return '<button type="button" class="match-option" data-reading-option="' + esc(key) +
        '" aria-pressed="' + (key===current) + '"' + disabled(locked) + '>' +
        '<span class="match-code">' + esc(key) + "</span>" + (fixed ? '<span>' + esc(sentence) + '</span>' : "") +
        (owner ? '<span class="match-owner" aria-hidden="true">' + esc(owner.prompt.split(" ").at(-1)) + "</span>" : "") +
        "</button>";
    }).join("");
    const header = '<div class="match-bank-header"><h3>' + config[group.kind].title +
      '</h3><div class="match-current"><button id="clear-match" class="text-button" type="button" data-reading-clear' +
      disabled(!current || !view.editable(active)) + '>Clear</button></div></div>';
    const list = '<div class="match-targets" role="group" aria-label="' + config[group.kind].targets + '">' + targets + "</div>";
    const choices = '<div class="match-options" role="group" aria-label="' + config[group.kind].title + '">' + options + "</div>";
    return '<section class="matching matching-' + group.kind + '">' +
      (fixed ? list + header + choices : '<div class="match-controls">' + header + choices + "</div>" + list) + "</section>";
  }

  function renderGroup(worksheet, attempt, view) {
    const group = groupFor(worksheet, view.current.number);
    if (!group) return null;
    const questions = worksheet.sheet.questions.filter(q => q.number >= group.start && q.number <= group.end);
    let instruction = instructions[group.kind];
    let content;
    if (group.kind === "summary") {
      const number = questions.some(q => q.keys.some(key => /^\d[\d,.]*$/.test(key)));
      instruction = 'Fill each gap in the summary with <strong>' + (number ? "ONE WORD OR ONE NUMBER" : "ONE WORD ONLY") +
        '</strong> from the passage.';
      content = summaryHTML(questions,group,attempt,view);
    } else if (Object.hasOwn(config,group.kind)) {
      content = matchesHTML(worksheet,questions,group,attempt,view);
    } else {
      content = questions.map(q => choiceHTML(q,attempt,view,group.kind)).join("");
    }
    return '<div class="group-instructions"><p class="directions">' + instruction + '</p>' +
      (group.kind === "judgment" ? judgment : "") + "</div>" + content;
  }

  function decorate(pane, reading, unit) {
    const content = pane.querySelector(".screen-content");
    const title = content.querySelector(".passage-title");
    title.insertAdjacentHTML("afterend", '<p class="passage-word-count">' + reading.wordCount + " Words</p>" +
      (reading.lead ? '<p class="passage-lead">' + esc(reading.lead) + "</p>" : ""));
    const body = document.createElement("div");
    body.className = "preview-passage-body";
    body.innerHTML = '<div class="passage-art has-illustration" aria-hidden="true"><img alt="" width="1050" height="1500" decoding="async" src="' +
      esc("../assets/reading-illustrations/" + reading.id.toLowerCase() + ".jpg") + '"></div>';
    for (const [index, paragraph] of Array.from(content.querySelectorAll(".passage")).entries()) {
      paragraph.dataset.paragraph = reading.paragraphs[index].label;
      body.append(paragraph);
    }
    content.append(body);
  }

  native.render = function (worksheet, attempt, view) {
    const html = originalRender(worksheet,attempt,view);
    const reading = form(worksheet);
    if (!reading || !view.current?.passage || view.current.vocabulary || view.teaching) return html;
    const template = document.createElement("template");
    template.innerHTML = html;
    const pane = template.content.querySelector("#reading-screen");
    const questions = template.content.querySelector("#question-screen .screen-content");
    if (!pane || !questions) return html;
    template.content.querySelector(".workspace").classList.add("questions-preview");
    pane.closest(".reading-material")?.querySelector(".rail-head")?.setAttribute("hidden","");
    decorate(pane,reading,worksheet.unit);
    template.content.querySelector(".question-meta")?.remove();
    if (view.readingLocked) {
      questions.replaceChildren();
      template.content.querySelector(".question-rail")?.remove();
    } else {
      const grouped = renderGroup(worksheet,attempt,view);
      if (grouped) {
        questions.innerHTML = grouped;
        questions.classList.add("question-scroll");
      }
    }
    return template.innerHTML;
  };

  window.UnlockReadingQuestions = Object.freeze({ form, answer, groupFor, headingBank, renderGroup });
})();
