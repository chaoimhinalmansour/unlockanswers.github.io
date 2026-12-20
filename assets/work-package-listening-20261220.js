"use strict";

(function () {
  const { Zip, ZipDeflate, ZipPassThrough, strToU8 } = window.fflate;
  const root = new URL("../", document.currentScript.src);
  const chunkSize = 256 * 1024;

  async function loadFile(file, signal) {
    try {
      let blob;
      if (file.blob instanceof Blob) {
        blob = file.blob;
      } else if (window.UnlockListeningForms?.has(file.source)) {
        blob=await window.UnlockListeningForms.copy(file.source,signal);
      } else if (file.recordingId) {
        blob = await window.UnlockRecordings.read(file.recordingId);
      } else {
        const url = new URL(file.source, root);
        if (!url.href.startsWith(root.href)) throw new Error("Invalid course file");
        const response = await fetch(url, { signal });
        if (!response.ok || response.headers.get("Content-Type")?.startsWith("text/html")) {
          throw new Error("Course file unavailable");
        }
        blob = await response.blob();
      }
      if (!blob.size || (file.size && blob.size !== file.size)) throw new Error("Incomplete file");
      return blob;
    } catch {
      signal.throwIfAborted();
      throw new Error("无法读取" + file.label + "。请在原作答浏览器中重试。");
    }
  }

  async function zipFiles(documents, files, onProgress = () => {}, signal = new AbortController().signal) {
    const chunks = [];
    let zipError = null;
    const zip = new Zip((error, chunk) => {
      if (error) zipError = error;
      else if (chunk.length) chunks.push(chunk);
    });

    for (const [filename, text] of documents) {
      const entry = new ZipDeflate(filename, { level: 6 });
      zip.add(entry);
      entry.push(strToU8(text), true);
    }
    for (let index = 0; index < files.length; index += 4) {
      signal.throwIfAborted();
      onProgress(index, files.length);
      const batch = files.slice(index, index + 4);
      const contents = await Promise.all(batch.map(file => loadFile(file, signal)));
      for (const [position, blob] of contents.entries()) {
        const entry = new ZipPassThrough(batch[position].path);
        zip.add(entry);
        for (let start = 0; start < blob.size; start += chunkSize) {
          signal.throwIfAborted();
          const end = Math.min(start + chunkSize, blob.size);
          const bytes = new Uint8Array(await blob.slice(start, end).arrayBuffer());
          entry.push(bytes, end === blob.size);
        }
      }
    }
    signal.throwIfAborted();
    zip.end();
    if (zipError) throw zipError;
    return new Blob(chunks, { type: "application/zip" });
  }

  const encoder = new TextEncoder();

  function required(value, label) {
    if (typeof value !== "string" || !value.trim()) throw new Error("作答单缺少" + label + "，无法导出。");
    return value.trim();
  }

  function timestamp(value, label) {
    if (typeof value !== "string" || !value.trim()) throw new Error("作答单缺少有效的" + label + "，无法导出。");
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error("作答单缺少有效的" + label + "，无法导出。");
    return date;
  }

  function shanghaiTime(value) {
    const parts = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).formatToParts(timestamp(value, "提交时间"));
    const part = type => parts.find(item => item.type === type)?.value;
    return part("year") + part("month") + part("day") + "-" + part("hour") + part("minute") + part("second");
  }

  async function identifier(prefix, value) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(JSON.stringify(value))));
    return prefix + "-" + Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("").slice(0, 24);
  }

  function resolvedStudent(dataStudent) {
    const session = window.UnlockSession;
    const active = session?.current();
    const registered = session?.student(active);
    const suppliedId = typeof dataStudent?.studentId === "string" ? dataStudent.studentId.trim()
      : typeof dataStudent?.id === "string" ? dataStudent.id.trim() : "";
    if (dataStudent?.name === "Developer Preview" && /^preview-[a-f0-9-]{36}$/i.test(suppliedId)) {
      return { ...dataStudent, id: suppliedId };
    }
    if (active?.role === "student") {
      const studentId = typeof registered?.studentId === "string" ? registered.studentId.trim() : "";
      if (!studentId) throw new Error("当前学生缺少固定学员编号，无法导出作答单。");
      if (suppliedId && suppliedId !== studentId) {
        throw new Error("当前登录学生与作答单学生不一致，无法导出。");
      }
      return { ...dataStudent, id: studentId, name: registered.name,
        level: registered.level, adminClass: registered.adminClass };
    }
    throw new Error("预览导出需要明确的固定学员编号，无法导出作答单。");
  }

  async function archive(plan, onProgress, signal) {
    if (!plan?.data) throw new Error("作答单数据不完整，无法导出。");
    const worksheet = plan.data.worksheet || {};
    const student = resolvedStudent(plan.data.student || {});
    const studentId = required(student.id, "固定学员编号");
    const worksheetId = required(worksheet.id, "任务编号");
    const worksheetCode = required(worksheet.code, "任务代码");
    const revision = required(worksheet.revision, "任务版本");
    const sourceSubmission = plan.data.submission || {};
    const firstAt = sourceSubmission.firstAt || plan.data.attempt?.first?.time || null;
    const finalAt = sourceSubmission.finalAt || plan.data.attempt?.second?.time || null;
    const completedAt = sourceSubmission.completedAt || plan.data.attempt?.completedAt || null;
    const stage = finalAt || completedAt ? "final" : "first";
    const attemptAnchor = firstAt || finalAt || completedAt;
    const submissionAnchor = stage === "final" ? finalAt || completedAt : firstAt;
    timestamp(attemptAnchor, "作答时间");
    timestamp(submissionAnchor, "提交时间");
    const task = { id: worksheetId, code: worksheetCode, revision, scope: worksheet.scope || null };
    const attemptId = await identifier("attempt", { studentId, task, anchor: attemptAnchor });
    const submissionId = await identifier("submission", { attemptId, stage, anchor: submissionAnchor });
    const submission = {
      ...sourceSubmission, firstAt, finalAt, completedAt,
      id: submissionId, attemptId, stage
    };
    const data = { ...plan.data, student, worksheet: { ...worksheet, revision }, submission };
    const bytes = encoder.encode(JSON.stringify(data));
    const checksum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const packageId = Array.from(checksum, byte => byte.toString(16).padStart(2, "0")).join("");
    data.submission = { ...data.submission, packageId };
    const blob = await zipFiles([
      ["作答单.html", window.UnlockReport.render(data)],
      ["作答数据.json", JSON.stringify(data, null, 2)]
    ], plan.files, onProgress, signal);
    return { blob, data };
  }

  function filename(data) {
    const submittedAt = data.submission.stage === "final"
      ? data.submission.finalAt || data.submission.completedAt : data.submission.firstAt;
    const label = (required(data.worksheet.title, "任务名称") + " "
      + required(data.student.name, "学生姓名") + " " + shanghaiTime(submittedAt) + " 作答单")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
    return label + ".zip";
  }

  function downloadControl(className) {
    const ui = window.UnlockStudentUI;
    let current;
    let host;

    function clear() {
      if (current?.url) URL.revokeObjectURL(current.url);
      current?.controller?.abort();
      if (host) host.hidden = true;
      current = null;
      host = null;
    }

    function render() {
      const ready = Boolean(current.url);
      const action = document.createElement(ready ? "a" : "button");
      action.className = className;
      action.dataset.packageDownload = "";
      const chinese = current.error ? "重试下载 ZIP" : "下载作答单 ZIP";
      if (ui) {
        action.classList.add("ui-action", "ui-primary");
        ui.setLabel(action, current.error ? "Retry Download" : "Download ZIP", chinese);
      } else action.textContent = chinese;
      if (ready) {
        action.href = current.url;
        action.download = current.filename;
      } else {
        action.type = "button";
        action.disabled = Boolean(current.controller);
        action.addEventListener("click", start);
      }
      const status = document.createElement("span");
      status.className = "package-status";
      status.dataset.packageStatus = "";
      status.setAttribute("role", "status");
      if (ui) ui.setLabel(status, current.error ? "Could not prepare the ZIP. Try again." : current.english,
        current.error || current.message);
      else status.textContent = current.error || current.message || "";
      status.hidden = !status.textContent;
      host.replaceChildren(action, status);
      host.hidden = false;
      return action;
    }

    async function start() {
      const job = current;
      job.controller = new AbortController();
      job.error = "";
      job.message = "正在准备作答单";
      job.english = "Preparing your work";
      render();
      try {
        const plan = await job.prepare(job.controller.signal);
        const archived = await archive(plan, (count, total) => {
          if (current !== job) return;
          job.message = "正在打包附件 " + count + " / " + total;
          job.english = "Packing attachments " + count + " / " + total;
          const status = host.querySelector("[data-package-status]");
          if (ui) ui.setLabel(status, job.english, job.message);
          else status.textContent = job.message;
        }, job.controller.signal);
        if (current !== job) return;
        job.filename = filename(archived.data);
        job.url = URL.createObjectURL(archived.blob);
        job.message = "请将下载的 ZIP 发给老师。";
        job.english = "Send the downloaded ZIP to your teacher.";
        render().click();
      } catch (error) {
        if (current !== job) return;
        job.controller = null;
        job.error = error.message || "作答单打包失败，请重试。";
        render();
      }
    }

    function show(container, key, prepare) {
      if (current?.key !== key) {
        clear();
        current = { key, prepare };
      } else if (host === container) {
        return;
      }
      host = container;
      render();
    }

    return { show, clear };
  }

  window.UnlockWorkPackage = { downloadControl, zipFiles, materialRevision: content => identifier("material", content) };
})();
