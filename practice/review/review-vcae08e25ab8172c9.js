"use strict";

(async () => {
  const session = window.UnlockSession;
  if (!session.requireSession("teacher")) return;

  const app = document.getElementById("app");
  const shell = document.getElementById("practice-surface");
  const docks = document.getElementById("practice-docks");
  const operations = document.getElementById("practice-operations");
  const noteDialog = document.getElementById("note-editor");
  const imageDialog = document.getElementById("review-source");
  const removalDialog = document.getElementById("submission-removal");
  const { label, setLabel } = window.UnlockStudentUI;
  const packages = window.UnlockReviewPackages;
  const view = window.UnlockReviewView;
  const localRoster = typeof window.UnlockTeacherRoster?.importFile === "function" ? window.UnlockTeacherRoster : null;
  const { esc } = view;
  const chrome = window.UnlockPracticeChrome;
  let library;
  let current;
  let busy = false;
  let receipts = [];
  let rosterStatus = "";
  let selection = null;
  let pendingRemoval = [];
  let removalNotice = null;
  let renderToken = 0;
  let writes = Promise.resolve();
  let urls = new Map();
  let pendingNote;
  let activeEntry;
  let selectedText;
  let part = "final";

  setLabel(document.querySelector(".masthead .section-label"), "Assignment Review", "作业批改");
  document.getElementById("practice-account").textContent = "教师";
  document.querySelector('[data-action="identity"]').onclick = () =>
    session.signOut("teacher", location.href);

  try {
    library = packages.localLibrary(await packages.openStore());
  } catch {
    app.textContent = "当前浏览器无法开启本机作答存储。请在浏览器的常规窗口重新打开。";
    return;
  }

  function reportStatus(message) {
    const node = docks.hidden ? app.querySelector("#summary-status") : operations.querySelector(".footer-status");
    if (node) node.textContent = message;
  }

  function go(target) {
    const hash = "#" + target;
    if (location.hash === hash) void render();
    else location.hash = hash;
  }

  function clearUrls() {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls = new Map();
  }

  function urlFor(path) {
    if (!path || !Object.hasOwn(current.pack.attachments, path)) return "";
    if (!urls.has(path)) urls.set(path, URL.createObjectURL(current.pack.attachments[path]));
    return urls.get(path);
  }

  function save(target, change) {
    const task = writes.catch(() => {}).then(() => library.save(target.pack.key, change)).then(review => {
      target.review = review;
      if (target === current) {
        const progress = app.querySelector("#work-progress");
        if (progress) progress.innerHTML = chrome.progress({
          english: "Reviewed", name: "已批改", now: packages.countReviewed(review), max: target.pack.metadata.total
        });
      }
      return review;
    });
    writes = task;
    task.catch(() => reportStatus("保存失败，请保留当前页面并重试。"));
    return task;
  }

  function saveGrade(target, entry, fields, saved, note) {
    return save(target, review => {
      const key = packages.entryKey(entry.id);
      const previous = review.entries[key] || { score: "", comment: "", notes: [], saved: false };
      const notes = note ? [...previous.notes.filter(item => item.id !== note.id), note] : previous.notes;
      if (!saved && !note && previous.score === fields.score && previous.comment === fields.comment) return review;
      const grade = { ...previous, ...fields, saved, notes };
      return { ...review, completedAt: null, entries: { ...review.entries, [key]: grade } };
    });
  }

  function installRosterImport() {
    const button = app.querySelector("#select-student-roster");
    if (!button) return;
    const input = app.querySelector("#student-roster-file");
    const status = app.querySelector("#student-roster-status");
    const selectPackage = app.querySelector("#select-package");
    status.textContent = rosterStatus;
    button.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      input.value = "";
      if (!file || busy) return;
      busy = true;
      button.disabled = selectPackage.disabled = true;
      try {
        await localRoster.importFile(file);
        rosterStatus = "已在此浏览器保存 " + localRoster.count() + " 名学生的名册。";
      } catch (error) {
        rosterStatus = error.message;
      } finally {
        busy = false;
        await render();
      }
    };
  }

  function installImport() {
    const select = app.querySelector("#select-package");
    const input = app.querySelector("#package-files");
    select.onclick = () => input.click();
    input.onchange = async () => {
      const files = Array.from(input.files);
      input.value = "";
      if (!files.length || busy || selection) return;
      busy = true;
      receipts = [];
      select.disabled = true;
      for (const button of app.querySelectorAll("#select-submissions, #undo-removal, #select-student-roster, [data-remove-submission]")) {
        button.disabled = true;
      }
      const announce = () => {
        const output = app.querySelector("#import-receipts");
        if (output) output.innerHTML = view.receiptList(receipts, busy);
      };
      announce();
      for (const file of files) {
        try {
          const pack = await packages.read(file);
          const outcome = await library.importPackage(pack);
          const message = outcome === "restored" ? "已恢复作答和原有批改。" :
            outcome === "duplicate" ? "已导入。保留原有批改。" :
              pack.metadata.missing.length ? "已导入，有 " + pack.metadata.missing.length + " 个附件无法读取。" : "导入成功。";
          receipts.push({ name: file.name, message });
        } catch (error) {
          receipts.push({ name: file.name, error: true,
            message: error instanceof DOMException ? "无法写入本机存储，请检查浏览器的可用空间。" :
              error.message || "无法导入这份作答 ZIP。" });
        }
        announce();
      }
      busy = false;
      if (!current) void render();
    };
  }

  async function removeSubmissions(targets) {
    const id = crypto.randomUUID();
    const keys = await library.changeRemoval(targets, null, id);
    removalNotice = keys.length ? {
      message: "已删除 " + keys.length + " 份作答。",
      operation: { id, keys }
    } : { message: "所选作答已移出列表。" };
    selection = null;
    if (removalDialog.open) removalDialog.close();
    await render();
    app.querySelector("#undo-removal")?.focus();
  }

  function installRemoval(rows) {
    const directory = new Map(rows.filter(row => !row.removedBy).map(row => [row.key, row]));
    const begin = app.querySelector("#select-submissions");
    const cancel = app.querySelector("#cancel-submission-selection");
    const submit = app.querySelector("#remove-selected");
    const undo = app.querySelector("#undo-removal");

    function confirmRemoval(keys) {
      if (busy || removalDialog.open) return;
      const targets = Array.from(keys, key => directory.get(key)).filter(Boolean);
      if (!targets.length) return;
      pendingRemoval = targets.map(row => row.key);
      const title = removalDialog.querySelector("h2");
      title.textContent = "删除 " + targets.length + " 份作答";
      removalDialog.querySelector(".removal-items").replaceChildren(...targets.map(row => {
        const item = document.createElement("li");
        item.textContent = [row.title, row.student.name, view.date(row.completedAt)].filter(Boolean).join("，");
        return item;
      }));
      removalDialog.showModal();
    }

    if (begin) begin.onclick = async () => {
      selection = new Set();
      await render();
      app.querySelector("[data-select-submission]")?.focus();
    };
    if (cancel) cancel.onclick = async () => {
      selection = null;
      await render();
      app.querySelector("#select-submissions")?.focus();
    };
    if (submit) submit.onclick = async () => {
      if (!selection?.size || submit.disabled) return;
      const inputs = app.querySelectorAll("[data-select-submission]");
      submit.disabled = true;
      cancel.disabled = true;
      for (const input of inputs) input.disabled = true;
      try {
        await removeSubmissions([...selection].filter(key => directory.has(key)));
      } catch {
        const status = app.querySelector("#removal-status");
        status.textContent = "删除失败，请重试。";
        status.parentElement.hidden = false;
        submit.disabled = false;
        cancel.disabled = false;
        for (const input of inputs) input.disabled = false;
      }
    };
    if (undo) undo.onclick = async () => {
      undo.disabled = true;
      const operation = removalNotice.operation;
      try {
        const restored = await library.changeRemoval(operation.keys, operation.id, null);
        removalNotice = { message: restored.length ? "已恢复 " + restored.length + " 份作答。" : "没有可撤销的作答。" };
        navigate();
      } catch {
        undo.disabled = false;
        app.querySelector("#removal-status").textContent = "恢复失败，请重试。";
      }
    };

    const cards = app.querySelector(".submission-list");
    cards.onchange = event => {
      const { checked, dataset } = event.target;
      if (!selection || !dataset.selectSubmission) return;
      const key = dataset.selectSubmission;
      if (checked) selection.add(key);
      else selection = new Set([...selection].filter(item => item !== key));
      setLabel(app.querySelector("#submission-selection-count"), selection.size + " selected", "已选 " + selection.size + " 份");
      submit.disabled = !selection.size;
    };
    cards.onclick = event => {
      const key = event.target.closest("button[data-remove-submission]")?.dataset.removeSubmission;
      if (key) confirmRemoval([key]);
    };
  }

  async function legacyTranscript(pack, groups) {
    const id = pack.data.worksheet.id;
    if (!groups.speaking || !/^B0[1-5]-LS-U(?:0[1-9]|10)-H[1-3]$/.test(id) ||
        pack.data.materials.some(item => item?.id === "speaking-programme-transcript")) return null;
    try {
      const response = await fetch("speaking/data/" + id.toLowerCase() + ".json", { signal: AbortSignal.timeout(4500) });
      if (!response.ok) return null;
      const data = await response.json();
      if (data.assignmentId !== id) return null;
      const opening = window.UnlockPodcastOpenings?.forEpisode(id, data.episodeCues);
      return window.UnlockSpeakingEvidence.transcript(data, opening?.cues, opening?.reference);
    } catch {
      return null;
    }
  }

  function installPlayers(entry) {
    const clipData = new Map(view.clips(entry).map(item => [item.part, item.clip]));
    for (const box of app.querySelectorAll("[data-clip-part]")) {
      const player = box.querySelector("audio");
      const play = box.querySelector(".clip-play");
      const slider = box.querySelector(".clip-progress");
      const time = box.querySelector(".clip-time");
      const paint = () => {
        const duration = Number.isFinite(player.duration) ? player.duration : Number(slider.max);
        slider.max = Math.max(.01, duration);
        slider.value = player.currentTime;
        time.textContent = view.clock(player.currentTime) + " / " + view.clock(duration);
        setLabel(play, player.paused ? "Play" : "Pause", player.paused ? "播放" : "暂停");
      };
      for (const event of ["loadedmetadata", "timeupdate", "play", "pause", "ended"]) {
        player.addEventListener(event, paint);
      }
      player.addEventListener("error", () => {
        time.textContent = "录音无法播放";
        play.disabled = true;
        slider.disabled = true;
      });
      play.onclick = async () => {
        if (!player.paused) { player.pause(); return; }
        for (const other of app.querySelectorAll("audio")) if (other !== player) other.pause();
        try { await player.play(); } catch { time.textContent = "录音无法播放"; }
      };
      slider.oninput = () => { player.currentTime = Number(slider.value); };
      box.querySelector(".time-action").onclick = () => {
        player.pause();
        const clip = clipData.get(box.dataset.clipPart);
        openNote({ type: "audio", part: box.dataset.clipPart, label: box.dataset.clipLabel,
          clipId: clip?.id || null, path: clip?.path || null, seconds: Math.round(player.currentTime * 1000) / 1000 });
      };
    }
  }

  function selectionFor(entry) {
    const text = app.querySelector("#answer-text");
    const selection = window.getSelection();
    if (!text || !selection.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    if (!text.contains(range.startContainer) || !text.contains(range.endContainer)) return null;
    const prefix = document.createRange();
    prefix.selectNodeContents(text);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    const quote = range.toString();
    const end = start + quote.length;
    return quote.trim() && entry[part]?.text?.slice(start, end) === quote ? { type: "text", part, start, end, quote } : null;
  }

  function openNote(note) {
    pendingNote = note;
    noteDialog.querySelector(".note-anchor").textContent = note.type === "text" ?
      view.versionName(note.part) + "  " + note.quote : note.label + "  " + view.clock(note.seconds);
    noteDialog.querySelector("textarea").value = note.text || "";
    noteDialog.showModal();
    noteDialog.querySelector("textarea").focus();
  }

  function presentText(entry) {
    const grade = packages.gradeFor(current.review, entry);
    const answer = app.querySelector("#answer-text");
    if (answer) answer.innerHTML = entry[part]?.text ? view.markedText(entry[part].text, grade?.notes || [], part) : "未作答";
    app.querySelectorAll("[data-version]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.version === part)));
    const button = app.querySelector(".text-note-action");
    if (button) button.hidden = !entry[part]?.text;
  }

  function paintNotes(target, entry) {
    if (target !== current || entry !== activeEntry) return;
    const panel = app.querySelector("#item-notes");
    if (panel) panel.innerHTML = view.noteList(packages.gradeFor(target.review, entry)?.notes);
    if (entry.mode === "text") presentText(entry);
  }

  function fields(form) {
    return { score: form.querySelector("#score")?.value ?? "", comment: form.querySelector("#comment").value };
  }

  function installItem(target, items, index, base) {
    const entry = items[index];
    activeEntry = entry;
    installPlayers(entry);
    selectedText = null;
    const answer = app.querySelector("#answer-text");
    if (answer) {
      const cacheSelection = () => { selectedText = selectionFor(entry); };
      answer.onpointerup = cacheSelection;
      answer.onkeyup = cacheSelection;
    }
    for (const button of app.querySelectorAll("[data-version]")) button.onclick = () => {
      part = button.dataset.version;
      selectedText = null;
      presentText(entry);
    };
    const textButton = app.querySelector(".text-note-action");
    if (textButton) textButton.onclick = () => {
      const anchor = selectionFor(entry) || selectedText;
      if (anchor) openNote(anchor);
      else app.querySelector(".text-selection-help").textContent = "请先选中学生原文中要批注的文字。";
    };
    const form = app.querySelector("#grade-form");
    if (form) {
      form.oninput = () => {
        const values = fields(form);
        reportStatus("正在保存草稿");
        void saveGrade(target, entry, values, false).then(() => {
          if (target === current && activeEntry === entry) reportStatus("草稿已保存");
        }).catch(() => {});
      };
      form.onsubmit = async event => {
        event.preventDefault();
        const button = operations.querySelector(".save-review");
        if (button.disabled || !form.reportValidity()) return;
        button.disabled = true;
        try {
          await saveGrade(target, entry, fields(form), true);
          if (target !== current || entry !== activeEntry) return;
          const next = items.findIndex((item, position) => position > index && item.mode !== "outline");
          if (next >= 0) go(base + "/" + (next + 1));
          else {
            app.querySelector(".question-status").innerHTML = label("Reviewed", "已批改");
            app.querySelector('.question-chips [aria-current="step"]')?.classList.add("done");
            reportStatus("本题已保存");
          }
        } catch {
          reportStatus("保存失败，请重试。");
        } finally {
          button.disabled = false;
        }
      };
    }
    const rail = app.querySelector(".question-chips");
    const chip = rail?.querySelector('[aria-current="step"]');
    if (chip && rail.scrollWidth > rail.clientWidth) {
      const viewport = rail.getBoundingClientRect();
      const selected = chip.getBoundingClientRect();
      if (selected.left < viewport.left) rail.scrollLeft += selected.left - viewport.left - 2;
      if (selected.right > viewport.right) rail.scrollLeft += selected.right - viewport.right + 2;
    }
  }

  function installSummary(target) {
    const form = app.querySelector("#complete-review");
    const general = form.querySelector("#general-comment");
    general.oninput = () => {
      const value = general.value;
      void save(target, review => ({ ...review, general: value })).catch(() => {});
    };
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await save(target, review => packages.countReviewed(review) === target.pack.metadata.total ?
          { ...review, general: general.value, completedAt: new Date().toISOString() } : review);
        if (target === current) void render();
      } catch { button.disabled = false; }
    };
    const download = form.querySelector("#download-feedback");
    download.onclick = async () => {
      download.disabled = true;
      reportStatus("正在准备反馈 ZIP");
      try {
        await writes;
        await window.UnlockReviewFeedback.download(target);
        if (target === current) reportStatus("反馈 ZIP 已准备好，可以发给学生。");
      } catch (error) { reportStatus(error.message || "反馈下载失败，请重试。"); }
      finally { download.disabled = false; }
    };
  }

  function presentSheet(target) {
    app.innerHTML = view.header({ ...target, tab: "sheet" }) +
      '<section class="catalog practice-directory teacher-directory review-sheet"><p class="sheet-context"></p>' +
      '<iframe sandbox="allow-same-origin" title="学生作答单" id="read-only-sheet"></iframe></section>';
    const status = app.querySelector(".sheet-context");
    status.textContent = [
      target.groups.morning ? "早读作答单" : target.pack.metadata.total ? "完整作答单" : "客观题作答单",
      target.pack.metadata.missing.length ? "有 " + target.pack.metadata.missing.length + " 个附件无法读取" : ""
    ].filter(Boolean).join("。");
    try {
      app.querySelector("iframe").srcdoc = window.UnlockReviewFeedback.answerSheet(target.pack.data, urlFor);
    } catch {
      app.querySelector("iframe").hidden = true;
      status.textContent = "作答单的部分数据无法显示，请学生在原练习页重新下载。";
    }
  }

  async function render() {
    const token = ++renderToken;
    const active = session.current();
    if (active?.role !== "teacher") return;
    await writes.catch(() => {});
    const [key, section, rawPosition] = location.hash.slice(1).split("/");
    const bundle = /^[a-f0-9]{64}$/.test(key);
    shell.classList.toggle("in-worksheet", bundle);
    shell.classList.toggle("in-directory", !bundle);
    if (noteDialog.open) noteDialog.close();
    if (imageDialog.open) imageDialog.close();
    activeEntry = null;
    docks.hidden = true;
    if (!bundle) {
      current = undefined;
      clearUrls();
      const rows = await library.list();
      if (token !== renderToken) return;
      rows.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
      app.innerHTML = view.directory(rows, receipts, busy, selection, removalNotice, localRoster);
      installImport();
      installRosterImport();
      installRemoval(rows);
      return;
    }

    if (current?.pack.key !== key) {
      clearUrls();
      app.textContent = "正在打开学生作答";
      const { pack, review } = await library.find(key);
      if (token !== renderToken) return;
      if (!pack) { go("import"); return; }
      const groups = packages.itemGroups(pack.data);
      const legacyEvidence = await legacyTranscript(pack, groups);
      if (token !== renderToken) return;
      current = { pack, review, groups, legacyEvidence };
    }
    if (token !== renderToken) return;

    const target = current;
    if (section === "sheet" || !target.pack.metadata.total) { presentSheet(target); return; }
    if (section === "summary") {
      app.innerHTML = view.summary(target);
      installSummary(target);
      return;
    }
    const group = section === "vocabulary" || !target.groups.open.length ? "vocabulary" : "questions";
    const items = group === "vocabulary" ? target.groups.vocabulary : target.groups.open;
    if (!items.length) { go(key + "/questions/1"); return; }
    const position = Number(rawPosition) || 1;
    const index = Math.max(0, Math.min(items.length - 1, Math.trunc(position) - 1));
    const base = key + "/" + group;
    part = "final";
    app.innerHTML = view.itemPage(target, items, index, base, group + "/" + (index + 1), urlFor, part);
    operations.innerHTML = view.footer(target, items, index, base);
    docks.hidden = false;
    installItem(target, items, index, base);
  }

  function navigate() {
    void render().catch(() => { app.textContent = "读取本机作答失败，请刷新后重试。"; });
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.go) go(button.dataset.go);
    if (button.dataset.image) {
      imageDialog.querySelector("img").src = button.dataset.image;
      imageDialog.showModal();
    }
    const noteKey = button.dataset.editNote || button.dataset.seek;
    if (!noteKey || !activeEntry) return;
    const note = packages.gradeFor(current.review, activeEntry)?.notes.find(item => item.id === noteKey);
    if (!note) return;
    if (button.dataset.editNote) openNote(note);
    else {
      const clip = [...app.querySelectorAll("[data-clip-part]")].find(box => box.dataset.clipPart === note.part);
      if (clip) {
        const audio = clip.querySelector("audio");
        audio.currentTime = note.seconds;
        clip.querySelector(".clip-play").focus();
      }
    }
  });

  noteDialog.querySelector("form").onsubmit = async event => {
    event.preventDefault();
    const body = noteDialog.querySelector("textarea").value.trim();
    if (!body || !pendingNote || !activeEntry) return;
    const target = current;
    const entry = activeEntry;
    const note = { ...pendingNote, id: pendingNote.id || crypto.randomUUID(), text: body };
    const submit = event.submitter;
    submit.disabled = true;
    try {
      await saveGrade(target, entry, fields(app.querySelector("#grade-form")), false, note);
      noteDialog.close();
      window.getSelection()?.removeAllRanges();
      selectedText = null;
      paintNotes(target, entry);
      reportStatus("批注草稿已保存");
    } catch { noteDialog.querySelector(".note-status").textContent = "批注保存失败，请重试。"; }
    finally { submit.disabled = false; }
  };
  noteDialog.querySelector(".cancel-note").onclick = () => noteDialog.close();
  noteDialog.addEventListener("close", () => {
    pendingNote = null;
    noteDialog.querySelector(".note-status").textContent = "";
  });
  imageDialog.querySelector(".close-source").onclick = () => imageDialog.close();
  imageDialog.addEventListener("close", () => imageDialog.querySelector("img").removeAttribute("src"));

  const removalForm = removalDialog.querySelector("form");
  const cancelRemoval = removalForm.querySelector(".cancel-removal");
  const applyRemoval = removalForm.querySelector('[type="submit"]');
  const removalError = removalForm.querySelector(".removal-error");
  cancelRemoval.onclick = () => removalDialog.close();
  removalDialog.addEventListener("cancel", event => {
    if (applyRemoval.disabled) event.preventDefault();
  });
  removalDialog.addEventListener("close", () => {
    pendingRemoval = [];
    removalError.textContent = "";
  });
  removalForm.onsubmit = async event => {
    event.preventDefault();
    if (applyRemoval.disabled || !pendingRemoval.length) return;
    applyRemoval.disabled = true;
    cancelRemoval.disabled = true;
    try {
      await removeSubmissions(pendingRemoval);
    } catch {
      removalError.textContent = "删除失败，请重试。";
    } finally {
      applyRemoval.disabled = false;
      cancelRemoval.disabled = false;
    }
  };

  window.addEventListener("hashchange", navigate);
  navigate();
})();
