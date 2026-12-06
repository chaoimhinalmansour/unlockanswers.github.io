"use strict";

window.UnlockReviewFeedback = (() => {
  const { esc, date, clock, clips, maxScore, markedText, versionName } = window.UnlockReviewView;
  const { gradeFor } = window.UnlockReviewPackages;

  function answerSheet(data, urlFor) {
    const project = structuredClone(data);
    const rebase = file => {
      const url = file?.path && urlFor(file.path);
      if (file) file.path = url || "";
    };
    for (const material of project.materials) {
      if (material.path) rebase(material);
    }
    for (const group of project.sections) {
      for (const question of group.questions) {
        rebase(question.first?.recording);
        rebase(question.final?.recording);
      }
    }
    for (const word of project.homeworkVocabulary?.items || []) {
      rebase(word.recording);
      rebase(word.recordings?.word);
      rebase(word.recordings?.example);
    }
    return window.UnlockReport.render(project).replace("<head>", '<head>' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; media-src blob:; img-src blob:">' +
      '<style>.tools{display:none}.paper{box-shadow:none;margin-block:0}</style>');
  }

  function annotationHTML(note) {
    if (note.type === "text") return `<li><strong>${versionName(note.part)}</strong>
      <q lang="en">${esc(note.quote)}</q><p>${esc(note.text)}</p></li>`;
    return `<li><strong>${esc(note.label)} ${clock(note.seconds)}</strong><p>${esc(note.text)}</p></li>`;
  }

  function feedbackRecord(entry, grade, attachments) {
    const word = entry.mode === "vocabulary";
    const title = word ? "第 " + entry.number + " 词 " + entry.word : "第 " + entry.number + " 题 " + entry.kind;
    const description = word ? entry.example : entry.prompt;
    const max = maxScore(entry);
    const score = grade?.score === "" || grade?.score == null ? "" :
      `<strong class="item-score">得分 ${esc(grade.score)}${max ? " / " + max : ""}</strong>`;
    const notes = grade?.notes || [];
    const response = ["first", "final"].filter(part => entry[part]?.text).map(part =>
      `<div class="item"><p class="item-title">${versionName(part)}</p>
        <p class="value" lang="en">${markedText(entry[part].text, notes, part)}</p></div>`).join("");
    const recordings = entry.mode === "text" ? "" : clips(entry).filter(({ clip }) => clip).map(({ clip, zh }) => {
      const path = Object.hasOwn(attachments, clip.path) ? esc(clip.path) : "";
      return `<div class="item"><p class="item-title">${esc(zh)}</p>${path ?
        `<audio controls preload="none" src="${path}" aria-label="${esc(zh)}"></audio>` :
        "<p>提交包缺少这段录音。</p>"}</div>`;
    }).join("");
    return `<article class="record open"><header><h3>${esc(title)}</h3>
      <p class="prompt">${esc(description)}</p>${score}</header>
      <div class="answers">${response}${recordings}</div>
      ${grade?.comment ? `<div class="item feedback-note"><p class="item-title">教师评语</p><p class="value">${esc(grade.comment)}</p></div>` : ""}
      ${notes.length ? `<ul class="feedback-annotations">${notes.map(annotationHTML).join("")}</ul>` : ""}</article>`;
  }

  function feedbackHTML({ pack, review, groups }) {
    const { student, metadata } = { student: pack.data.student, metadata: pack.metadata };
    const details = [["姓名", student.name], ["行政班", student.adminClass], ["批改完成时间", date(review.completedAt)]]
      .filter(([, value]) => value).map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("");
    const section = (title, items) => items.length ? `<section class="paper-section"><h2>${title}</h2>
      ${items.map(entry => feedbackRecord(entry, gradeFor(review, entry), pack.attachments)).join("")}</section>` : "";
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1"><title>UNLOCK 作业反馈单</title>
      <style>${window.UnlockReport.stylesheet}
      .feedback-note,.feedback-annotations{margin-block:6px}.feedback-annotations{padding-left:1.3rem}
      .feedback-annotations q{display:block}.feedback-annotations p{white-space:pre-wrap}
      .feedback-annotations li+li{margin-top:6px}.item-score{display:block;margin-top:4px}
      mark{background:#e6f0f8;color:#000;border-bottom:1px solid var(--unlock-blue)}
      a{color:var(--unlock-blue)}@page{@bottom-left{content:'UNLOCK 作业反馈单'}}</style>
      </head><body><main class="paper"><header class="report-head"><h1>UNLOCK 作业反馈单</h1>
      <p>${esc(metadata.title)}</p></header><dl class="meta">${details}</dl>
      <p>已批改 ${metadata.total} 项。<a href="作答单.html">查看原作答单</a></p>
      ${review.general ? `<section class="paper-section"><h2>作业总评</h2><p class="value">${esc(review.general)}</p></section>` : ""}
      ${section("学科题批改", groups.open.filter(item => item.mode !== "outline"))}
      ${section("词汇录音批改", groups.vocabulary)}</main></body></html>`;
  }

  async function download(target) {
    const { pack, review } = target;
    if (!review.completedAt) throw new Error("请先完成批改。");
    const records = {
      schemaVersion: 1, submissionKey: pack.key, worksheet: pack.data.worksheet, student: pack.data.student,
      review, missingAttachments: pack.metadata.missing
    };
    const files = Object.entries(pack.attachments).map(([path, blob]) => ({ path, blob, label: path }));
    const zip = await window.UnlockWorkPackage.zipFiles([
      ["作业反馈单.html", feedbackHTML(target)],
      ["批改记录.json", JSON.stringify(records, null, 2)],
      ["作答单.html", window.UnlockReport.render(pack.data)],
      ["作答数据.json", JSON.stringify(pack.data, null, 2)]
    ], files);
    const url = URL.createObjectURL(zip);
    const link = document.createElement("a");
    link.href = url;
    link.download = (pack.metadata.title + " " + pack.metadata.student.name + " 作业反馈.zip")
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return { answerSheet, download };
})();
