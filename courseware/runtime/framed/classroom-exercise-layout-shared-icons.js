"use strict";

(() => {
  const data = document.getElementById("classroom-exercise-layout");
  if (!data) return;
  const layout = JSON.parse(data.textContent);
  const singlePage = new Set(layout.singlePage);
  const prepared = Symbol("classroom exercise pages");
  const work = new Map();
  const build = buildClassroomModel;
  const pageBlocks = coursePageBlocks;
  const renderBlock = courseBlockHTML;
  const hasAnswer = courseHasPlacement;
  const connect = classroomStage.connect;

  buildClassroomModel = function (definition) {
    const model = build(definition);
    for (const exercise of model.cases) {
      const checklist = layout.checklists[exercise.id];
      if (!checklist && (!singlePage.has(exercise.id) || exercise.coursePages?.length < 2)) continue;
      const pages = checklist?.pages ??
        [exercise.coursePages.flatMap((_, page) => pageBlocks(exercise, page))];
      const brochure = layout.brochures?.[exercise.id];
      if (brochure) pages[0] = brochurePage(pages[0], brochure, exercise.sourceImages[0]);
      if (checklist?.instruction) exercise.instruction = checklist.instruction;
      exercise[prepared] = pages;
      exercise.coursePages = pages;
      exercise.courseMaterials ??= [];
      exercise.courseMedia ??= [];
      exercise.courseVisuals ??= [];
    }
    return model;
  };

  coursePageBlocks = (exercise, part) => exercise[prepared]?.[part] ?? pageBlocks(exercise, part);

  function brochurePage(blocks, panels, src) {
    const starts = blocks.flatMap((block, index) =>
      block.kind === "text" && block.text.startsWith("## ") ? [index] : []);
    if (!src || starts[0] !== 0 || starts.length !== panels.length) return blocks;
    const cards = panels.map((panel, index) => ({
      ...panel,
      photo: {...panel.photo, src},
      title: blocks[starts[index]].text.slice(3),
      lines: blocks.slice(starts[index] + 1, starts[index + 1])
    }));
    return [{kind:"classroom-brochure", cards}];
  }

  function markControl(mark) {
    const attributes = ' data-mark-control data-mark-key="' + esc(mark.key) +
      '" data-mark-label="' + esc(mark.label) + '" aria-label="' + esc(mark.label) + '"' +
      (mark.correct == null ? "" : ' data-mark-correct="' + mark.correct + '"') +
      (mark.group ? ' data-mark-group="' + esc(mark.group) + '" data-mark-limit="' + mark.limit + '"' : "") +
      (mark.example ? " data-mark-example disabled" : "") +
      (mark.readonly ? " data-mark-readonly disabled" : "");
    if (mark.cross) {
      return '<button type="button" class="classroom-mark-button" data-mark-cross' + attributes + '></button>';
    }
    return '<input type="checkbox" class="classroom-mark-box"' + attributes +
      (mark.example && mark.correct === 1 ? " checked" : "") + '>';
  }

  function writingField(field) {
    const input = '<input type="text" class="classroom-mark-write" data-mark-write="' + esc(field.key) +
      '" aria-label="' + esc(field.label) + '" autocomplete="off"' + (field.readonly ? " readonly" : "") + '>';
    if (!field.solution) return input;
    return '<span class="classroom-mark-writing-slot">' + input +
      '<span class="classroom-mark-solution" hidden>' + courseText(field.solution) + '</span></span>';
  }

  function checklistRow(block) {
    const separated = block.position === "after-number";
    const ordinal = separated ? '<span class="num">' + esc(block.item.label) + '</span>' : "";
    const content = courseItemHTML(separated ? {...block.item, showLabel:false} : block.item);
    return '<div class="classroom-mark-row" data-mark-position="' + (block.position ?? "before") + '"' +
      (block.feedbackLabel ? ' data-inline-item="' + esc(block.feedbackLabel) + '"' : "") + '>' +
      ordinal + markControl(block.mark) + '<div class="classroom-mark-row-copy">' + content +
      (block.editor ? writingField(block.editor) : "") + '</div></div>';
  }

  function checklistList(block) {
    const entries = block.entries.map(({text, mark}) =>
      '<li><label class="classroom-mark-option">' +
      (block.trailing ? '<span>' + courseText(text) + '</span>' + markControl(mark) :
        markControl(mark) + '<span>' + courseText(text) + '</span>') + '</label></li>').join("");
    return (block.item ? courseItemHTML(block.item) : "") +
      '<ul class="classroom-mark-list' + (block.item ? ' classroom-mark-choices' : '') +
      '" style="--mark-columns:' + (block.columns ?? 1) + '">' + entries + '</ul>';
  }

  function checklistTable(block) {
    const rows = block.rows.map((row, index) => '<tr>' + row.map(cell => {
      const header = index === 0;
      const tag = header ? "th" : "td";
      const span = cell.rowspan ? ' rowspan="' + cell.rowspan + '"' : "";
      const plain = courseText(cell.text ?? "");
      const content = (cell.mark ? markControl(cell.mark) : "") + (cell.editor ? writingField(cell.editor) : plain);
      return '<' + tag + span + (header ? ' scope="col"' : "") +
        (cell.mark ? ' class="classroom-mark-cell"' : "") + '>' + content + '</' + tag + '>';
    }).join("") + '</tr>').join("");
    const columns = block.widths?.map(width => '<col style="width:' + width + '%">').join("");
    return '<div class="course-table-frame classroom-mark-table-frame"><table class="course-table classroom-mark-table"' +
      (block.compact ? " data-mark-compact" : "") + ">" +
      (columns ? '<colgroup>' + columns + '</colgroup>' : "") + '<tbody>' + rows + '</tbody></table></div>';
  }

  const brochureStyles = [
    ".classroom-brochure{display:grid;gap:12px}",
    ".classroom-brochure-card{display:grid;grid-template-columns:144px 170px minmax(0,1fr);min-height:148px;border:2px solid var(--brochure-color);background:var(--brochure-paper)}",
    ".classroom-brochure-card>.native-view{width:100%;aspect-ratio:1;align-self:center}",
    ".classroom-brochure-card .native-crop{border-radius:0}",
    ".classroom-brochure-name{display:grid;place-items:center;padding:10px 13px;background:var(--brochure-color);color:#fff;text-align:center;font-size:21px;font-weight:700;line-height:1.23}",
    ".classroom-brochure-copy{padding:9px 15px;align-self:center;min-width:0;color:#171717;font-size:21px;line-height:1.31}",
    ".classroom-brochure-copy .course-copy{margin:0;white-space:normal}",
    ".classroom-brochure-copy strong{color:var(--brochure-color)}",
    ".classroom-brochure-copy .course-gap{border-color:var(--brochure-color);min-width:3.85em}",
    ".classroom-brochure-slot{white-space:nowrap}",
  ].join("\n");

  function brochureHTML(block) {
    const cards = block.cards.map(card => {
      const copy = card.lines.map(line => renderBlock({...line,
        text:line.text.replace(/^(Place|Months?|Activities):/, "**$&**")})).join("");
      return '<section class="classroom-brochure-card" style="--brochure-color:' + esc(card.color) +
        ';--brochure-paper:' + esc(card.paper) + '">' + cropHTML(card.photo) +
        '<h2 class="classroom-brochure-name">' + courseText(card.title) + '</h2>' +
        '<div class="classroom-brochure-copy">' + copy + '</div></section>';
    }).join("");
    return '<style>' + brochureStyles + '</style><div class="classroom-brochure">' + cards + '</div>';
  }

  courseBlockHTML = function (block) {
    if (block.kind === "classroom-brochure") return brochureHTML(block);
    if (block.kind === "classroom-mark-row") return checklistRow(block);
    if (block.kind === "classroom-mark-list") return checklistList(block);
    if (block.kind === "classroom-mark-table") return checklistTable(block);
    if (block.kind === "classroom-mark-columns") {
      const columns = block.columns.map(rows => "<div>" + rows.map(courseBlockHTML).join("") + "</div>");
      return '<div class="classroom-mark-columns">' + columns.join("") + '</div>';
    }
    return renderBlock(block);
  };

  function marksIn(block) {
    if (block.kind === "classroom-mark-columns") return block.columns.flatMap(column => column.flatMap(marksIn));
    if (block.kind === "classroom-mark-row") return [block.mark];
    if (block.kind === "classroom-mark-list") return block.entries.map(entry => entry.mark);
    if (block.kind === "classroom-mark-table") return block.rows.flatMap(row => row.map(cell => cell.mark).filter(Boolean));
    return [];
  }

  courseHasPlacement = block => {
    if (block.kind === "classroom-brochure") return block.cards.some(card => card.lines.some(hasAnswer));
    return !block.feedbackLabel && (marksIn(block).some(mark => mark.correct != null && !mark.example) ||
      Boolean(block.editor?.solution) || hasAnswer(block.item ?? block));
  };

  const styles = [
    ".classroom-mark-box,.classroom-mark-button{width:20px;height:20px;flex:none;margin:0;vertical-align:-2px;accent-color:#3a56aa}",
    ".classroom-mark-box:not(:disabled),.classroom-mark-button:not(:disabled){cursor:pointer}",
    ".classroom-mark-box:disabled,.classroom-mark-button:disabled{opacity:1}",
    ".classroom-mark-box{appearance:none;display:inline-grid;place-items:center;box-sizing:border-box;border:1.5px solid #414141;border-radius:1px;background:#fff}",
    ".classroom-mark-box:checked::before{content:\"✓\";font:700 18px/1 sans-serif;color:#3a56aa}",
    ".classroom-mark-box[data-mark-example]:checked::before{color:#151515}",
    ".classroom-mark-button{display:inline-grid;place-items:center;padding:0;border:1px solid #555;border-radius:2px;background:#fff;color:#3a56aa;font:700 18px/1 sans-serif}",
    ".classroom-mark-button:focus-visible,.classroom-mark-box:focus-visible,.classroom-mark-write:focus-visible{outline:2px solid #3a56aa;outline-offset:2px}",
    ".classroom-mark-row{display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:12px;margin:0 0 10px}",
    ".classroom-mark-row>.classroom-mark-box,.classroom-mark-row>.classroom-mark-button{margin-top:4px}",
    ".classroom-mark-row[data-mark-position=after-number]{grid-template-columns:30px 20px minmax(0,1fr)}",
    ".classroom-mark-row[data-mark-position=end]{display:block}",
    ".classroom-mark-row[data-mark-position=end] .classroom-mark-box{margin-inline-start:12px}",
    ".classroom-mark-row-copy>.course-item{margin:0}",
    ".classroom-mark-list{display:grid;grid-template-columns:repeat(var(--mark-columns),minmax(0,1fr));column-gap:24px;row-gap:7px;list-style:none;margin:0 0 13px;padding:0}",
    ".classroom-mark-choices{margin-inline-start:42px}",
    ".classroom-mark-columns .classroom-mark-choices{margin-inline-start:30px}",
    ".classroom-mark-option{display:flex;align-items:baseline;gap:11px;cursor:pointer}",
    ".classroom-mark-option .classroom-mark-box{align-self:flex-start;margin-top:4px}",
    ".classroom-mark-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}",
    ".classroom-mark-table{table-layout:auto}",
    ".slide-area .classroom-mark-table-frame{--course-table-border:#83388b}",
    ".slide-area .classroom-mark-table th{background:var(--course-table-border);color:#fff;font-weight:700;text-align:center;vertical-align:middle}",
    ".slide-area .classroom-mark-table th+th{border-inline-start-color:#fff}",
    ".slide-area .classroom-mark-table th:not(:last-child){border-inline-end-color:#fff}",
    ".classroom-mark-table[data-mark-compact] :is(td,th){padding-block:2px}",
    ".classroom-mark-table :is(td,th){padding:4px 10px;line-height:1.34}",
    ".classroom-mark-table td.classroom-mark-cell{text-align:center;vertical-align:middle}",
    ".classroom-mark-table .classroom-mark-cell>.classroom-mark-write{display:inline-block;width:calc(100% - 33px);vertical-align:middle;margin-inline-start:9px}",
    ".classroom-mark-write{font:inherit;color:inherit;box-sizing:border-box;width:min(100%,550px);height:1.35em;padding:0 3px;border:0;border-bottom:1px solid #777;border-radius:0;background:#fff}",
    ".classroom-mark-row-copy .classroom-mark-write{display:block;margin-inline-start:42px;width:min(calc(100% - 42px),545px)}",
    ".classroom-mark-row[data-mark-position=after-number] .classroom-mark-write{margin-inline-start:0}",
    ".slide-area .content:has(.classroom-mark-table[data-mark-compact] td>.classroom-mark-write)>.instruction{max-width:none}",
    ".classroom-mark-table-frame:has(>.classroom-mark-table[data-mark-compact] td>.classroom-mark-write){margin-block:0}",
    ".classroom-mark-table[data-mark-compact] td:has(>.classroom-mark-write){padding-block:0;line-height:1;vertical-align:middle}",
    ".classroom-mark-table[data-mark-compact] td>.classroom-mark-write{height:22px;line-height:1.05;border-bottom:0;vertical-align:middle}",
    ".classroom-mark-table[data-mark-compact] td:not(.classroom-mark-cell)>.classroom-mark-write{width:100%}",
    ".classroom-mark-table[data-mark-compact] td:has(>.classroom-mark-write)>.classroom-mark-box{vertical-align:middle}",
    ".classroom-mark-table[data-mark-compact] td :is(.classroom-mark-write,.classroom-mark-box):focus-visible{outline-offset:-1px}",
    ".classroom-mark-writing-slot [hidden]{display:none!important}",
    ".classroom-mark-solution{display:block;margin-inline-start:42px;color:#3a56aa}",
    ".classroom-mark-row[data-mark-position=after-number] .classroom-mark-solution{margin-inline-start:0}"
  ].join("\n");

  function restoreField(control, state) {
    const value = Number(state) || 0;
    if (control.hasAttribute("data-mark-cross")) {
      control.dataset.markState = String(value);
      control.innerHTML = ["", "check", "close"][value] ? window.UnlockIcons.svg(value === 1 ? "check" : "close") : "";
      control.setAttribute("aria-label", control.dataset.markLabel + "，" +
        ["空白", "已打勾", "已打叉"][value] + "。点击切换");
    } else {
      control.checked = value === 1;
    }
  }

  function connectChecklist(doc, exercise, layout) {
    const area = doc.querySelector(".slide-area > .content");
    if (!area) return;
    const controls = [...area.querySelectorAll("[data-mark-control]")];
    const fields = [...area.querySelectorAll("[data-mark-write]")];
    if (!controls.length && !fields.length) return;
    if (!doc.getElementById("classroom-mark-styles")) {
      const stylesheet = doc.createElement("style");
      stylesheet.id = "classroom-mark-styles";
      stylesheet.textContent = styles;
      doc.head.append(stylesheet);
    }
    for (const row of area.querySelectorAll('.classroom-mark-row[data-mark-position="end"]')) {
      row.querySelector(".course-item p")?.append(row.querySelector("[data-mark-control]"));
    }
    const storeKey = layout?.workKey ?? exercise.id;
    if (!work.has(storeKey)) work.set(storeKey, new Map());
    const responses = work.get(storeKey);
    const grouped = new Map();
    for (const control of controls) {
      const group = control.dataset.markGroup;
      if (!group) continue;
      if (!grouped.has(group)) grouped.set(group, []);
      grouped.get(group).push(control);
    }
    const sync = () => {
      const review = doc.body.hasAttribute("data-course-revealed");
      for (const control of controls) {
        const {markKey, markCorrect} = control.dataset;
        const example = control.hasAttribute("data-mark-example");
        const locked = example || control.hasAttribute("data-mark-readonly");
        const checkedRow = control.closest("[data-inline-item][data-inline-shown]");
        const showAnswer = (review || checkedRow) && markCorrect != null;
        control.disabled = locked || showAnswer;
        restoreField(control, example || showAnswer ? markCorrect : responses.get(markKey));
      }
      for (const field of fields) {
        const value = responses.get(field.dataset.markWrite);
        if (field.value !== (value ?? "")) field.value = value ?? "";
        const solution = field.nextElementSibling;
        if (solution?.classList.contains("classroom-mark-solution")) {
          solution.hidden = !review;
          field.hidden = review;
        }
      }
    };
    for (const control of controls) {
      const key = control.dataset.markKey;
      if (control.hasAttribute("data-mark-cross")) {
        control.addEventListener("click", () => {
          responses.set(key, (Number(responses.get(key) ?? 0) + 1) % 3);
          sync();
        });
      } else {
        control.addEventListener("change", () => {
          const group = grouped.get(control.dataset.markGroup) ?? [];
          const limit = Number(control.dataset.markLimit);
          const selected = group.filter(el => responses.get(el.dataset.markKey) === 1 && el !== control);
          if (control.checked && limit === 1) {
            for (const previous of selected) responses.set(previous.dataset.markKey, 0);
          }
          if (!control.checked || !limit || limit === 1 || selected.length < limit) {
            responses.set(key, control.checked ? 1 : 0);
          }
          sync();
        });
      }
    }
    for (const field of fields) {
      field.addEventListener("input", () => responses.set(field.dataset.markWrite, field.value));
    }
    doc.querySelector("[data-course-reveal],[data-inline-check]")?.addEventListener("click", sync);
    sync();
  }

  function keepBrochureSlotsTogether(doc) {
    for (const gap of doc.querySelectorAll(".classroom-brochure .course-copy > .course-gap")) {
      const label = gap.previousElementSibling;
      if (!label?.classList.contains("course-inner-ordinal")) continue;
      const space = gap.previousSibling;
      const slot = doc.createElement("span");
      slot.className = "classroom-brochure-slot";
      label.before(slot);
      slot.append(label, space, gap);
    }
  }

  classroomStage.connect = function (doc, exercise = cases[current]) {
    connect(doc, exercise);
    if (layout.brochures?.[exercise?.id]) keepBrochureSlotsTogether(doc);
    const checklist = layout.checklists[exercise?.id];
    if (checklist) connectChecklist(doc, exercise, checklist);
  };
})();
