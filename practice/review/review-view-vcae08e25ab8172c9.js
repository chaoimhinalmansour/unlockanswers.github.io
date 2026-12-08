"use strict";

window.UnlockReviewView = (() => {
  const chrome = window.UnlockPracticeChrome;
  const { label } = window.UnlockStudentUI;
  const { escapeHTML } = window.UnlockRules;
  const { gradeFor, countReviewed } = window.UnlockReviewPackages;
  const esc = value => escapeHTML(String(value ?? ""));
  const list = value => Array.isArray(value) ? value : [];
  const shanghai = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "short"
  });
  const date = value => Number.isFinite(Date.parse(value)) ? shanghai.format(new Date(value)) : "";
  const modeEnglish = {
    "口头表达": "Speaking", "写作": "Writing", "朗读": "Read Aloud", "语音回复": "Voice Reply",
    "发言提纲": "Speaking Notes", "Part 2 发言": "Part 2 Response", "发言": "Spoken Response",
    "参考表达": "Guided Writing", "看图表达": "Picture Description"
  };
  const control = (en, zh, target, css = "ui-nav") =>
    `<button type="button" class="${css}" data-go="${esc(target)}">${label(en, zh)}</button>`;
  const versionName = part => part === "first" ? "初稿" : "最终作答";
  const clock = seconds => window.UnlockSpeakingEvidence.clock(seconds);
  const evidenceType = side => side === "audio" ? "Video Transcript" : "Source Passage";

  function contextOf(metadata) {
    const student = metadata.canonicalStudent || metadata.student;
    return [student.level, student.adminClass, date(metadata.completedAt)]
      .filter(Boolean).join("　");
  }

  function stageRank(row) {
    return row.submissionStage === "first" ? 0 : row.submissionStage === "final" ? 1 : 2;
  }

  function stageName(row) {
    return row.submissionStage === "first" ? "初稿" : row.submissionStage === "final" ? "最终作答" : "";
  }

  function directoryOrder(a, b) {
    const byWork = a.workKey.localeCompare(b.workKey);
    if (byWork) return byWork;
    const byAttempt = String(a.attemptId || "").localeCompare(String(b.attemptId || ""));
    if (byAttempt) return byAttempt;
    const byStage = stageRank(a) - stageRank(b);
    if (byStage) return byStage;
    return (a.completedAt || a.importedAt).localeCompare(b.completedAt || b.importedAt) ||
      a.importedAt.localeCompare(b.importedAt);
  }

  function directory(rows, receipts, busy, selection, removalNotice, roster) {
    const visible = rows.filter(row => !row.removedBy);
    const orderedRows = [...visible].sort(directoryOrder);
    const counts = new Map();
    const attempts = new Map();
    for (const row of orderedRows) {
      const attemptKey = row.workKey + "\u0000" + (row.attemptId || row.key);
      if (!attempts.has(attemptKey)) {
        const version = (counts.get(row.workKey) || 0) + 1;
        counts.set(row.workKey, version);
        attempts.set(attemptKey, version);
      }
    }
    return `<section class="catalog practice-directory teacher-directory">
      <div class="catalog-head"><h1 class="ui-page-title">${label("Student Submissions", "学生作答")}</h1></div>
      <div class="import-toolbar">
        <button id="select-package" type="button" class="button ui-action ui-primary" ${busy || selection ? "disabled" : ""}>
          ${label("Import ZIP", "导入作答 ZIP")}</button>
        <input id="package-files" type="file" accept=".zip,application/zip" multiple hidden>
        ${roster && !selection ? `<button id="select-student-roster" type="button" class="button ui-action" ${busy ? "disabled" : ""}>
          ${label(roster.count() ? "Update Student Roster" : "Import Student Roster", roster.count() ? "更新学生名册" : "导入学生名册")}
        </button><input id="student-roster-file" type="file" accept=".json,application/json" hidden>
        <output id="student-roster-status" class="import-count" aria-live="polite"></output>` : ""}
        ${selection ? `<div class="submission-selection">
          <span id="submission-selection-count" role="status">${selectionCount(selection.size)}</span>
          <button id="cancel-submission-selection" type="button" class="ui-nav">${label("Cancel", "取消")}</button>
          <button id="remove-selected" type="button" class="button ui-action removal-confirm" ${selection.size ? "" : "disabled"}>
            ${label("Delete Selected", "删除所选")}</button>
        </div>` : `<p class="import-count">${label("Choose one or more student ZIP files.", "选择一份或多份学生发来的作答 ZIP。")}</p>
          ${visible.length ? `<button id="select-submissions" type="button" class="button ui-action" ${busy ? "disabled" : ""}>
            ${label("Bulk Delete", "批量删除")}</button>` : ""}`}
      </div>
      <div id="import-receipts" aria-live="polite">${receiptList(receipts,busy)}</div>
      <div class="submission-removal-notice" ${removalNotice?.message ? "" : "hidden"}>
        <span role="status" id="removal-status">${esc(removalNotice?.message)}</span>
        ${removalNotice?.operation && !selection ? `<button id="undo-removal" type="button" class="ui-nav" ${busy ? "disabled" : ""}>
          ${label("Undo", "撤销删除")}</button>` : ""}
      </div>
      <section class="submission-list" aria-label="学生作答列表">
        ${orderedRows.map(row => {
          const stage = stageName(row);
          const attemptKey = row.workKey + "\u0000" + (row.attemptId || row.key);
          const version = [stage, counts.get(row.workKey) > 1 ? "第 " + attempts.get(attemptKey) + " 次" : ""]
            .filter(Boolean).join("　");
          const phase = row.reviewedAt ? label("Complete", "已完成批改") :
            row.total ? label("Reviewed " + row.reviewed + " / " + row.total, "已批改 " + row.reviewed + " / " + row.total) :
              label("Answer Sheet", "作答单查阅");
          const context = `<span class="submission-context"><strong>${esc(row.title)}</strong>
            <small>${esc([row.canonicalStudent?.name || row.student.name, contextOf(row), version].filter(Boolean).join("　"))}</small></span>`;
          const description = [row.title, row.canonicalStudent?.name || row.student.name, date(row.completedAt), version]
            .filter(Boolean).join("，");
          const status = `<span class="mini-status">${phase}</span>`;
          if (selection) return `<label class="submission-row submission-choice">
            <input type="checkbox" data-select-submission="${esc(row.key)}"
              aria-label="${esc(description)}" ${selection.has(row.key) ? "checked" : ""}>
            ${context}${status}</label>`;
          const target = row.key + (row.total ? "" : "/sheet");
          return `<div class="submission-row">
            <button type="button" class="assignment-button submission-open" data-go="${esc(target)}">
              ${context}${status}<span class="open-link">${label("Open", "打开作答")}</span>
            </button>
            <button type="button" class="ui-nav submission-remove" data-remove-submission="${esc(row.key)}"
              aria-label="${esc("删除 " + description)}" ${busy ? "disabled" : ""}>${label("Delete", "删除")}</button>
          </div>`;
        }).join("")}
        ${!visible.length ? '<p class="import-count">列表中暂无作答。</p>' : ""}
      </section></section>`;
  }

  function selectionCount(count) {
    return label(count + " selected", "已选 " + count + " 份");
  }

  function receiptList(receipts, busy) {
    if (!receipts.length && !busy) return "";
    return (busy ? "<p>正在读取作答 ZIP。</p>" : "") + `<ul class="import-receipts">
      ${receipts.map(receipt => `<li class="${receipt.error ? "import-error" : ""}">
        <strong>${esc(receipt.name)}</strong><span>${esc(receipt.message)}</span></li>`).join("")}</ul>`;
  }

  function header({ pack, review, groups, tab }) {
    const { metadata } = pack;
    const id = metadata.key;
    const tabs = [];
    if (metadata.worksheet.code === "CLASSROOM_P1") {
      groups.open.forEach((entry, index) => {
        const type = entry.mode === "audio" ? ["Speaking", "口语"] : ["Writing", "写作"];
        tabs.push(chrome.stageTab(...type, ` data-go="${id}/questions/${index + 1}"`,
          tab === "questions/" + (index + 1)));
      });
    } else if (groups.open.length) {
      tabs.push(chrome.stageTab("Questions", "学科题", ` data-go="${id}/questions/1"`, tab.startsWith("questions/")));
    }
    if (groups.vocabulary.length) {
      tabs.push(chrome.stageTab("Vocabulary", "词汇学练", ` data-go="${id}/vocabulary/1"`, tab.startsWith("vocabulary/")));
    }
    if (metadata.total) {
      tabs.push(chrome.stageTab("Review Summary", "批改汇总", ` data-go="${id}/summary"`, tab === "summary"));
    }
    tabs.push(chrome.stageTab("Answer Sheet", "作答单", ` data-go="${id}/sheet"`, tab === "sheet"));
    return chrome.assignmentHeader({
      title: metadata.title, context: esc(contextOf(metadata)),
      back: control("Back", "返回", "import", "ui-nav ui-back"),
      stages: chrome.stageTabs(tabs.join("")),
      phase: `<span class="state-label review-identity">${label(metadata.canonicalStudent?.name || metadata.student.name,
        metadata.canonicalStudent?.adminClass || metadata.student.adminClass)}</span>`,
      meter: chrome.progress({ english: "Reviewed", name: "已批改", now: countReviewed(review), max: metadata.total })
    });
  }

  function rail(view, items, entry, base) {
    const { groups, pack, review } = view;
    const entries = pack.metadata.worksheet.code === "CLASSROOM_P1" ? [entry] : items;
    return `<nav class="question-rail compact-question-rail" aria-label="题号"><div class="question-chips">
      ${entries.map(item => `<button type="button" class="question-chip${gradeFor(review, item)?.saved ? " done" : ""}"
        data-go="${base}/${items.indexOf(item) + 1}" aria-label="第 ${item.number} ${item.mode === "vocabulary" ? "词" : "题"}"
        ${item === entry ? 'aria-current="step"' : ""}>${item.number}</button>`).join("")}</div>
        ${groups.objective ? `<div class="rail-tools"><span class="objective-count">${label("Objective Items " + groups.objective,
          "客观题 " + groups.objective + " 项")}</span></div>` : ""}</nav>`;
  }

  function evidenceExcerpt(passages, material, entry) {
    if (passages.length <= 5) return passages;
    if (Number.isFinite(material.referenceStart)) {
      const start = passages.findIndex(passage => passage.start >= material.referenceStart - .05);
      if (start >= 0) return passages.slice(start, start + 5);
    }
    const words = new Set(String(entry.instruction || entry.prompt || "").toLowerCase()
      .match(/[a-z]{6,}/g) || []);
    const rank = passage => (String(passage.text).toLowerCase().match(/[a-z]{6,}/g) || [])
      .filter(word => words.has(word)).length;
    let nearest = 0;
    let best = 0;
    passages.forEach((passage, index) => {
      const match = rank(passage);
      if (match > best) { best = match; nearest = index; }
    });
    const start = Math.max(0, Math.min(nearest - 1, passages.length - 5));
    return passages.slice(start, start + 5);
  }

  function material(view, entry, urlFor) {
    const { groups, pack, legacyEvidence } = view;
    const ids = list(entry.materialIds);
    const sources = pack.data.materials.filter(item => item && ids.includes(item.id));
    if (legacyEvidence && groups.speaking && entry.number >= 6 && entry.mode !== "outline" &&
        !sources.some(item => item.kind === "passage")) sources.push(legacyEvidence);
    const blocks = sources.map(source => {
      if (source.kind === "image") {
        const url = urlFor(source.path);
        const shared = groups.open.filter(item => list(item.materialIds).includes(source.id));
        const range = shared.length > 1 ? label("Questions " + shared[0].number + " to " + shared.at(-1).number,
          "第 " + shared[0].number + " 至 " + shared.at(-1).number + " 题共用图片") :
          label("Question Image", "原题配图");
        return `<div class="material-header"><h3 class="material-title">${label("Image", "看图材料")}</h3>
          ${url ? `<button type="button" class="ui-nav review-note-link" data-image="${esc(url)}">
          ${label("Enlarge", "放大图片")}</button>` : ""}</div>
          ${url ? `<figure class="material-image"><img src="${esc(url)}" alt="原题配图"><figcaption>${range}</figcaption></figure>` :
            '<p class="import-error">作答包缺少此题配图。</p>'}`;
      }
      if (source.kind === "passage") {
        const passages = list(source.passages);
        const subset = evidenceExcerpt(passages, source, entry);
        const lines = rows => rows.map(line => `<p lang="en"><strong>${esc(line.label)}</strong> ${esc(line.text)}</p>`).join("");
        const title = groups.speaking ? label("Programme Transcript", "播客原文节选") :
          label(evidenceType(entry.mode), entry.mode === "audio" ? "视频字幕节选" : "阅读原文节选");
        return `<div class="material-header"><h3 class="material-title">${title}</h3></div>
          <div class="material-body"><p class="source-title">${esc(source.label)}</p>${lines(subset)}
          ${passages.length > subset.length ? `<details class="source-full"><summary>查看完整原文</summary>
            <div class="full-passage">${lines(passages)}</div></details>` : ""}</div>`;
      }
      const url = urlFor(source.path);
      return url ? `<div class="material-body"><p>${esc(source.label)}</p>
        <audio controls preload="none" src="${esc(url)}"></audio></div>` : "";
    });
    const models = list(entry.referenceExamples);
    if (models.length) blocks.push(`<div class="material-header"><h3 class="material-title">${label("Model", "参考表达")}</h3></div>
      <div class="material-body">${models.map(model => `<p lang="en">${esc(String(model).replace(/^Model:\s*/i, ""))}</p>`).join("")}</div>`);
    if (!blocks.length) return "";
    return `<aside class="workspace-source">${blocks.filter(Boolean).map(block => `<section class="source-section">${block}</section>`).join("")}</aside>`;
  }

  function clips(entry) {
    if (entry.mode === "vocabulary") return [
      { clip: entry.recordings?.word, en: "Word Recording", zh: "单词录音", part: "word" },
      { clip: entry.recordings?.example, en: "Example Recording", zh: "例句录音", part: "example" },
      { clip: entry.recording, en: "Earlier Combined Recording", zh: "此前单词与例句合录", part: "combined" }
    ].filter(item => item.clip);
    const final = { clip: entry.final?.recording, en: "Student Recording", zh: "学生提交录音", part: "final" };
    const first = entry.first?.recording;
    return first && (!final.clip || first.id !== final.clip.id || !first.id && first.path !== final.clip.path)
      ? [final, { clip: first, en: "First Recording", zh: "首次录音", part: "first" }].filter(item => item.clip)
      : [final];
  }

  function recording({ clip, en, zh, part }, urlFor) {
    const url = urlFor(clip?.path);
    if (!url) return `<section class="student-clip"><p class="clip-label">${label(en, zh)}</p>
      <p class="import-error">${clip ? "作答包缺少这段录音。" : "作答包未附录音。"}</p></section>`;
    const seconds = Math.max(0.01, Number(clip.durationMs || 0) / 1000);
    return `<section class="student-clip" data-clip-part="${part}" data-clip-label="${esc(zh)}">
      <p class="clip-label">${label(en, zh)}</p>
      <audio src="${esc(url)}" preload="metadata"></audio>
      <div class="audio-controls"><button type="button" class="button ui-action clip-play">${label("Play", "播放")}</button>
        <input class="clip-progress" type="range" min="0" max="${seconds}" step="0.01" value="0" aria-label="${esc(zh)}进度">
        <span class="clip-time">0:00 / ${clock(seconds)}</span></div>
      <button type="button" class="ui-nav time-action">${label("Add Time Note", "添加时间批注")}</button>
    </section>`;
  }

  function markedText(value, notes, part) {
    const text = String(value || "");
    const ranges = notes.filter(note => note.type === "text" && note.part === part &&
      text.slice(note.start, note.end) === note.quote);
    if (!ranges.length) return esc(text);
    const edges = [...new Set([0, text.length, ...ranges.flatMap(note => [note.start, note.end])])].sort((a, b) => a - b);
    return edges.slice(1).map((end, index) => {
      const start = edges[index];
      const content = esc(text.slice(start, end));
      return ranges.some(note => note.start <= start && note.end >= end) ? "<mark>" + content + "</mark>" : content;
    }).join("");
  }

  function answer(entry, grade, urlFor, outline, part) {
    const recordings = () => clips(entry).map(clip => recording(clip, urlFor)).join("");
    if (entry.mode === "vocabulary") return `<h2 class="review-word" lang="en">${esc(entry.word)}</h2>
      <p class="review-example" lang="en">${esc(entry.example)}</p><div class="recordings">${recordings()}</div>`;
    const notes = list(entry.notes).filter(note => !list(entry.referenceExamples).includes(note));
    const type = outline.length ? " long-prompt" : entry.kind === "朗读" ? " reading-prompt" : "";
    const prompt = `<h2 class="q-prompt${type} review-question-title" lang="en">${esc(entry.prompt)}</h2>
      ${entry.instruction ? `<p class="question-instruction">${esc(entry.instruction)}</p>` : ""}
      ${notes.map(note => `<p class="extra-note">${esc(note)}</p>`).join("")}`;
    if (entry.mode === "audio") return prompt + `<div class="student-response ${clips(entry).length > 1 ? "recordings" : ""}">
      ${recordings()}</div>${outline.length ? `<div class="outline-box"><h3 class="response-label">
        ${label("Speaking Notes", "发言提纲")}</h3><ul class="outline-list">${outline.map(item =>
          `<li><b>第 ${item.number} 题</b><span lang="en">${esc(item.final?.text || "未作答")}</span></li>`).join("")}</ul></div>` : ""}`;
    const text = entry[part]?.text;
    return prompt + `<div class="student-response">
      <h3 class="response-label">${entry.mode === "outline" ? label("Student Notes", "学生提纲") :
        label("Student Response", "学生作答")}</h3>
      ${entry.first ? `<div class="response-versions">
        <button type="button" class="ui-nav" data-version="final" aria-pressed="${part === "final"}">${label("Final", "最终作答")}</button>
        <button type="button" class="ui-nav" data-version="first" aria-pressed="${part === "first"}">${label("First Draft", "初稿")}</button>
        </div>` : ""}
      <div class="response-text" id="answer-text" lang="en">${text ? markedText(text, grade?.notes || [], part) : "未作答"}</div>
      ${entry.mode === "text" ? `<button ${text ? "" : "hidden"} type="button" class="ui-nav review-note-link text-note-action">
        ${label("Annotate Selection", "标注选中文字")}</button><p class="text-selection-help" role="status"></p>` : ""}
    </div>`;
  }

  function maxScore(entry) {
    return [entry.maxScore, entry.scoreMax, entry.points].find(value => Number.isFinite(value) && value > 0);
  }

  function noteList(notes = []) {
    return notes.length ? `<div class="review-notes"><h3>${label("Annotations", "批注")}</h3>
      <ul>${notes.map(note => `<li class="inline-annotation">${note.type === "text" ?
        `<small>${versionName(note.part)}</small><q lang="en">${esc(note.quote)}</q>` :
        `<button type="button" class="ui-nav review-note-link" data-seek="${esc(note.id)}">${esc(note.label)} ${clock(note.seconds)}</button>`}
        <p>${esc(note.text)}</p><button type="button" class="ui-nav review-note-link" data-edit-note="${esc(note.id)}">
          ${label("Edit", "编辑批注")}</button></li>`).join("")}</ul></div>` : "";
  }

  function grading(entry, grade, related) {
    if (entry.mode === "outline") return `<aside class="review-form-pane"><h3>${label("Speaking Notes", "发言提纲")}</h3>
      <p class="outline-hint">这条提纲随第 15 题发言一起查看。</p>
      ${control("Open Question 15", "查看第 15 题", related, "ui-nav review-note-link")}</aside>`;
    const max = maxScore(entry);
    const scored = entry.mode !== "vocabulary";
    return `<aside class="review-form-pane"><h3>${label("Review", "本题批改")}</h3>
      <form id="grade-form">
        ${scored ? `<label class="field-label">${label("Score", max ? "分数（满分 " + max + "，选填）" : "分数（选填）")}
          <input class="text-input" id="score" type="number" min="0" ${max ? 'max="' + max + '"' : ""} step="any"
            value="${esc(grade?.score)}"></label>` : ""}
        <label class="field-label">${label("Feedback", entry.mode === "vocabulary" ? "本词评语" : "教师评语")}
          <textarea id="comment">${esc(grade?.comment)}</textarea></label>
      </form><div id="item-notes">${noteList(grade?.notes)}</div>
    </aside>`;
  }

  function itemPage(view, items, index, base, tab, urlFor, part) {
    const entry = items[index];
    const grade = gradeFor(view.review, entry);
    const source = material(view, entry, urlFor);
    const word = entry.mode === "vocabulary";
    const spoken = view.groups.speaking && entry.number === 15 && !word;
    const reference = items.findIndex(item => item.number === 15);
    const outline = spoken ? items.filter(item => item.mode === "outline") : [];
    const number = word ? label("Word " + entry.number, "第 " + entry.number + " 词 单词与例句") :
      label("Question " + entry.number + " " + (modeEnglish[entry.kind] || ""), "第 " + entry.number + " 题 " + (entry.kind || ""));
    const state = entry.mode === "outline" ? label("Reference", "随题查看") :
      grade?.saved ? label("Reviewed", "已批改") : label("To Review", "待批改");
    const p1 = view.pack.metadata.worksheet.code === "CLASSROOM_P1";
    return header({ ...view, tab }) + `<div class="workspace review-workspace${source ? " with-material" : ""}${p1 ? " review-p1" : ""}">
      ${rail(view, items, entry, base)}${source}<section class="workspace-question"><div class="question-card review-card">
        <div class="question-meta"><div class="q-number">${number}</div><div class="question-status">${state}</div></div>
        <div class="review-columns"><div class="review-answer">${answer(entry, grade, urlFor, outline, part)}</div>
        ${grading(entry, grade, base + "/" + (reference + 1))}</div>
      </div></section></div>`;
  }

  function footer(view, items, index, base) {
    const entry = items[index];
    const word = entry.mode === "vocabulary";
    const step = (en, zh, position) => chrome.step(label(en, zh), ` data-go="${base}/${position + 1}"`,
      position >= 0 && position < items.length);
    const next = items.slice(index + 1).some(item => item.mode !== "outline");
    return chrome.steps(step(word ? "Previous Word" : "Previous", word ? "上一词" : "上一题", index - 1),
      step(word ? "Next Word" : "Next", word ? "下一词" : "下一题", index + 1)) +
      `<span class="footer-status" role="status">${gradeFor(view.review, entry)?.saved ? "本题已保存" : ""}</span>` +
      (entry.mode !== "outline" ? `<button form="grade-form" type="submit" class="button ui-action ui-primary save-review">
        ${label(next ? "Save & Next" : "Save Review", next ? (word ? "保存并批下一词" : "保存并批下一题") : "保存批改")}
        </button>` : "");
  }

  function summary(view) {
    const { pack, review } = view;
    const ready = countReviewed(review) === pack.metadata.total;
    return header({ ...view, tab: "summary" }) + `<section class="catalog practice-directory teacher-directory review-summary">
      <div class="catalog-head"><h2>${label("Review Summary", "批改汇总")}</h2></div>
      ${pack.metadata.missing.length ? `<details class="missing-attachments"><summary>作答包中有 ${pack.metadata.missing.length} 个附件无法读取</summary>
        <ul>${pack.metadata.missing.map(file => `<li>${esc(file.label)}</li>`).join("")}</ul></details>` : ""}
      <form id="complete-review">
        <label class="field-label">${label("Overall Feedback", "作业总评（选填）")}
          <textarea id="general-comment">${esc(review.general)}</textarea></label>
        <p id="summary-status" role="status">${review.completedAt ? "已完成批改，" + date(review.completedAt) :
          ready ? "已保存全部批改。" : "还有 " + (pack.metadata.total - countReviewed(review)) + " 项待批改。"}</p>
        <div class="summary-actions">
          <button class="button ui-action ui-primary" type="submit" ${ready && !review.completedAt ? "" : "disabled"}>
            ${label("Finish Review", "完成批改")}</button>
          <button class="button ui-action" type="button" id="download-feedback" ${review.completedAt ? "" : "disabled"}>
            ${label("Download Feedback ZIP", "下载反馈 ZIP")}</button>
        </div>
      </form></section>`;
  }

  return { esc, date, clock, clips, maxScore, markedText, versionName, directory, receiptList, header, itemPage, footer, summary, noteList };
})();
