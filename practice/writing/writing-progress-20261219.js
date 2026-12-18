"use strict";

(function () {
  const $ = id => document.getElementById(id);
  const catalog = window.UnlockWritingAssignments;
  const { lessons, reviewGuides } = window.UnlockWritingLessons;
  const figures = window.UnlockWritingFigures;
  const chrome = window.UnlockPracticeChrome;
  const access = window.UnlockPracticeDeveloper;
  const { escapeHTML: escape } = window.UnlockRules;
  const stageNames = ["Draft", "Review", "Revise"];
  const typeStatus = ["Write your first ", "Review your first draft", "Revise your "];
  const sandbox = document.body.hasAttribute("data-writing-preview");
  const previewIdentity = {
    studentId: "preview-29e0d93d-b89e-41d2-86d5-4926f724d13b", name: "Developer Preview",
    level: "L2", adminClass: ""
  };
  const practiceIdentity = { ...previewIdentity, studentId: "preview-d003e718-c792-476f-8aa2-79407c7e54ae" };
  const original = sandbox ? previewIdentity : access?.requireLearner();
  if (!original) return;
  let student = original;
  let developer = sandbox || Boolean(access?.isActive());
  let assignment = catalog.fromUrl(location.search) ??
    (sandbox ? catalog.forWorksheet({ book: 3, unit: 7 }, "W_H2") : null);
  if (!assignment || !lessons[assignment.key]) {
    notice("Choose a writing assignment from Unit Practice.");
    return;
  }

  const download = window.UnlockWorkPackage.downloadControl("button");
  let shelf;
  let work;
  let lesson;
  let canSave;
  let stale = false;

  function element(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  }

  function icon(name) {
    const parsed = document.createElement("template");
    parsed.innerHTML = window.UnlockIcons.svg(name);
    return parsed.content.firstElementChild;
  }

  function button(label, action, options = {}) {
    const node = element("button", { type: "button", ...options }, label);
    node.addEventListener("click", action);
    return node;
  }

  function labelControl(control, label) {
    control.title = label;
    control.setAttribute("aria-label", label);
  }

  function notice(text) {
    const status = $("writing-status");
    status.textContent = text;
    status.hidden = !text;
  }

  function load() {
    download.clear();
    lesson = lessons[assignment.key];
    stale = false;
    canSave = true;
    try {
      shelf = catalog.read(student, assignment);
    } catch {
      shelf = { sequence: 0, attempts: [catalog.freshWork()] };
      canSave = false;
    }
    work = shelf.attempts.at(-1);
    draw();
  }

  function persist() {
    if (!canSave || stale) return;
    try {
      const next = catalog.write(student, assignment, shelf);
      if (next) shelf = next;
      else stale = true;
    } catch {
      canSave = false;
    }
  }

  function task() { return work.tasks[work.task - 1]; }
  function isReport() { return work.task === 1; }
  function currentMaterial() { return isReport() ? lesson.report : lesson.essay; }
  function wordCount(value) { return (value?.match(/\p{L}+(?:['’-]\p{L}+)*|\d+/gu) ?? []).length; }

  function sources(current) {
    const tabs = $("writing-source-tabs");
    const target = $("writing-source");
    const showDraft = current === "draft";
    tabs.hidden = task().step === 1;
    if (!tabs.hidden) {
      tabs.replaceChildren(...[
        ["draft", "Your first draft"], ["task", isReport() ? "Task and diagram" : "Task"]
      ].map(([key, label]) => button(label, () => sources(key), { "aria-pressed": String(key === current) })));
    }
    if (showDraft) {
      target.replaceChildren(element("h3", {}, "Your first draft"),
        element("p", { class: "writing-original" }, task().first || "Write a first draft in Draft to see it here."));
    } else {
      const material = currentMaterial();
      const prompt = element("section", { class: "writing-prompt", "aria-label": "Writing prompt" },
        element("p", {}, material.stem));
      if (!isReport()) prompt.append(element("p", {}, material.instruction));
      const visual = element("div", { class: "writing-visual" });
      if (isReport()) {
        const open = button("", () => enlarge(material, open), {
          class: "writing-enlarge", "aria-haspopup": "dialog", "aria-label": "Enlarge figure", title: "Enlarge figure"
        });
        open.append(element("span", { class: "writing-lens", "aria-hidden": "true" }));
        visual.append(figures.draw(material), open);
      } else {
        visual.classList.add("writing-essay-visual");
        visual.style.setProperty("--art-left", material.palette[0]);
        visual.style.setProperty("--art-right", material.palette[1]);
        visual.append(element("img", { src: "../assets/reading-illustrations/" + material.image, alt: material.alt }));
      }
      target.replaceChildren(element("div", { class: "writing-material" }, prompt, visual));
    }
    $("writing-source-scroll").scrollTop = 0;
  }

  function enlarge(report, opener) {
    const dialog = element("dialog", { class: "writing-dialog", "aria-label": report.title });
    const close = button("", () => dialog.close(), { class: "writing-icon unlock-icon-indicator", "aria-label": "Close enlarged figure", autofocus: "" });
    close.append(icon("close"));
    dialog.append(figures.draw(report), close);
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      opener.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  function editor(answer, revising) {
    const part = task();
    const key = revising ? "revision" : "first";
    const input = element("textarea", { class: "writing-editor", id: "writing-editor", rows: "7",
      "aria-labelledby": "writing-title", "aria-describedby": "writing-minimum writing-word-count" });
    input.value = part[key] ?? "";
    input.readOnly = Boolean(work.submittedAt || (!revising && part.draftSaved));
    input.addEventListener("input", () => {
      part[key] = input.value;
      if (revising) part.finished = false;
      if (!work.startedAt && input.value.trim()) work.startedAt = new Date().toISOString();
      persist();
      refresh();
    });
    answer.append(element("div", { class: "writing-count" },
      element("span", { id: "writing-minimum" }, "Minimum " + currentMaterial().minimum + " words"),
      element("output", { id: "writing-word-count", for: input.id, "aria-live": "off" })), input);
  }

  function review(answer) {
    const guide = reviewGuides.find(guide => guide.types.includes(currentMaterial().type));
    answer.append(element("p", {}, "Use these points to check your first draft. Then revise it in your own words."));
    for (const section of guide.sections) {
      const list = element("dl", {},
        ...section.points.map(([name, detail]) => element("div", {}, element("dt", {}, name), element("dd", {}, detail))));
      answer.append(element("section", { class: "writing-review-card" }, element("h3", {}, section.title), list));
    }
  }

  function jumpSelector() {
    const jump = element("select", { id: "writing-jump", "aria-label": "Jump to step" });
    for (let n = 1; n <= 2; n++) {
      jump.append(element("optgroup", { label: "Task " + n }, ...stageNames.map((stage, i) =>
        element("option", { value: n + ":" + (i + 1) }, stage))));
    }
    jump.value = work.task + ":" + task().step;
    jump.addEventListener("change", () => {
      if (!developer) return;
      const [n, step] = jump.value.split(":").map(Number);
      if ([1, 2].includes(n) && [1, 2, 3].includes(step)) go(n, step);
    });
    return element("div", { class: "writing-jump" }, element("label", { for: jump.id }, "Jump to"), jump);
  }

  function heading() {
    const back = '<a class="ui-nav ui-back" href="' + escape(sandbox ? "writing-preview.html" : assignment.back) +
      '">' + window.UnlockStudentUI.label("Back", "返回") + "</a>";
    const stages = chrome.stageTabs([1, 2].map(n =>
      chrome.stageTab("Task " + n, "任务 " + n, ' data-writing-task="' + n + '"', work.task === n)).join(""));
    $("writing-header").innerHTML = chrome.assignmentHeader({
      title: assignment.title, context: escape(assignment.context), back, stages,
      phase: '<div id="writing-jump-slot" class="writing-jump-slot"></div>',
      meter: "",
      actions: '<div id="writing-heading-actions"></div>'
    });
    for (const tab of $("writing-header").querySelectorAll("[data-writing-task]")) {
      const number = Number(tab.dataset.writingTask);
      tab.disabled = number === 2 && !developer && !work.tasks[0].finished;
      tab.addEventListener("click", () => {
        if (number !== work.task) go(number, work.tasks[number - 1].step);
      });
    }
    if (developer) $("writing-jump-slot").append(jumpSelector());
    const reset = button("", () => resetExercise(reset), { class: "exercise-reset-trigger unlock-icon-indicator", "aria-label": "Reset Exercise", title: "Reset Exercise" });
    reset.append(icon("reset"));
    $("writing-heading-actions").append(reset);
  }

  function refresh() {
    const part = task();
    const final = !isReport() && part.step === 3;
    const previous = $("writing-previous"), next = $("writing-next"), submit = $("writing-submit");
    previous.disabled = isReport() && part.step === 1;
    next.hidden = final;
    next.disabled = stale || final || (part.step === 1 && !part.first.trim()) || (part.step === 3 && !part.revision?.trim());
    labelControl(next, ["Review draft", "Revise draft", "Start Task 2"][part.step - 1]);
    submit.hidden = !final;
    submit.disabled = stale || !final || !part.revision?.trim() || !work.tasks[0].finished || Boolean(work.submittedAt);
    labelControl(submit, work.submittedAt ? "Submitted" : "Submit both revisions");
    const progress = $("work-progress");
    const answered = work.tasks.filter(task => task.first.trim() || task.revision?.trim()).length;
    if (progress.querySelector(".work-meter")?.getAttribute("aria-valuenow") !== String(answered)) {
      progress.innerHTML = chrome.progress({ english: "Answered", name: "已作答", now: answered, max: work.tasks.length });
    }
    const counter = $("writing-word-count");
    if (counter) {
      const n = wordCount(part.step === 3 ? part.revision : part.first);
      counter.textContent = n + (n === 1 ? " word" : " words");
    }
    const status = stale ? "This writing task changed in another tab. Copy any new text before reloading." :
      work.submittedAt ? "Both revisions are ready to download." :
      canSave ? "" : "This browser cannot save your draft. Keep this page open and download your finished work.";
    notice(status);
  }

  function draw() {
    const part = task();
    const stage = part.step;
    const noun = isReport() ? "report" : "essay";
    $("practice-docks").hidden = false;
    $("writing-workspace").hidden = false;
    $("writing-workspace").dataset.step = String(stage);
    const reviewStep = stage === 2;
    $("writing-phase").hidden = !reviewStep;
    $("writing-answer-scroll").tabIndex = reviewStep ? 0 : -1;
    $("writing-phase").replaceChildren(element("strong", {}, "Review"), element("span", {}, "Step 2 of 3"));
    $("writing-title").textContent = typeStatus[stage - 1] + (stage === 2 ? "" : noun);
    const answer = $("writing-answer");
    answer.replaceChildren();
    if (stage === 2) review(answer);
    else editor(answer, stage === 3);
    sources(stage === 1 ? "task" : "draft");
    if (!sandbox) $("practice-account").innerHTML = chrome.identity(student);
    heading();
    $("writing-answer-scroll").scrollTop = 0;
    if (work.submittedAt) download.show($("writing-download"), work.submittedAt, prepare);
    else download.clear();
    refresh();
  }

  function go(number, step) {
    work.task = number;
    const part = task();
    if (step > 1 && part.first.trim()) part.draftSaved = true;
    if (step === 3 && part.draftSaved && part.revision === null) part.revision = part.first;
    part.step = step;
    if (!stale) persist();
    draw();
    $("writing-card").focus({ preventScroll: true });
  }

  function resetExercise(trigger) {
    if (stale || !canSave) return;
    const before = shelf;
    window.UnlockExerciseReset.request({
      scope: assignment.context + " " + assignment.title,
      trigger,
      commit() {
        try {
          const saved = catalog.reset(student, assignment, before);
          if (!saved) return false;
          shelf = saved;
          work = shelf.attempts.at(-1);
          return true;
        } catch { return false; }
      },
      afterReset() {
        draw();
        $("writing-card").focus({ preventScroll: true });
      }
    });
  }

  async function prepare(signal) {
    signal.throwIfAborted();
    const finalAt = work.submittedAt;
    if (!finalAt || !work.tasks.every(part => part.revision?.trim())) throw new Error("Submit both revisions before downloading.");
    const submitted = work;
    const current = lesson;
    const submittedFor = assignment;
    const learner = student;
    const chart = await figures.imageBlob(current.report);
    signal.throwIfAborted();
    const material = {
      id: "writing-task-1-figure", kind: "image", number: 1, label: current.report.title,
      path: "资料/Task 1.png", size: chart.size
    };
    const sections = submitted.tasks.map((part, index) => {
      const n = index + 1;
      const label = "Task " + n;
      const question = index === 0 ? current.report : current.essay;
      return {
        name: label, questions: [{
          id: submittedFor.id + "/" + n, number: n, kind: "写作 " + label, type: "open",
          prompt: question.stem, instruction: question.instruction, singleSubmission: true,
          materialIds: index === 0 ? [material.id] : [], textRole: "answer",
          first: null, answerKey: null, selfCheck: null,
          final: { value: part.revision, text: part.revision, result: "ungraded", recording: null }
        }]
      };
    });
    return {
      files: [{ path: material.path, label: material.label, size: chart.size, blob: chart }],
      data: {
        schemaVersion: 1,
        worksheet: { id: submittedFor.id, code: submittedFor.code, book: submittedFor.book, unit: submittedFor.unit,
          title: submittedFor.context + " " + submittedFor.title, revision: current.revision },
        student: { studentId: learner.studentId, name: learner.name, level: learner.level, adminClass: learner.adminClass },
        submission: { firstAt: null, finalAt, completedAt: finalAt, selfCheckedAt: null },
        sections, materials: [material], homeworkVocabulary: null, totals: null, dictationSummary: null
      }
    };
  }

  function localControls() {
    const form = $("writing-preview-controls");
    form.hidden = false;
    const selection = opts => element("select", {}, ...opts.map(([value, text]) => element("option", { value }, text)));
    const books = selection([1, 2, 3, 4, 5].map(n => [n, String(n)]));
    const units = selection([]);
    const tiers = selection([1, 2, 3].map(n => [n, "H" + n]));
    const refill = () => {
      const count = catalog.counts[Number(books.value)];
      units.replaceChildren(...Array.from({ length: count }, (_, i) => element("option", { value: i + 1 }, String(i + 1))));
    };
    const switcher = button(developer ? "Student View" : "Developer Preview", () => {
      developer = !developer;
      student = developer ? previewIdentity : practiceIdentity;
      switcher.textContent = developer ? "Student View" : "Developer Preview";
      load();
    }, { class: "ui-nav" });
    for (const [label, field] of [["Book", books], ["Unit", units], ["Assignment", tiers]]) {
      form.append(element("label", {}, label, field));
    }
    form.append(switcher);
    books.value = assignment.book;
    refill();
    units.value = assignment.unit;
    tiers.value = assignment.tier;
    form.addEventListener("submit", event => event.preventDefault());
    form.addEventListener("change", event => {
      if (event.target === books) refill();
      assignment = catalog.forWorksheet({ book: Number(books.value), unit: Number(units.value) }, "W_H" + tiers.value);
      load();
    });
  }

  function keyboardLayout() {
    const viewport = window.visualViewport;
    const active = document.activeElement;
    const open = active?.id === "writing-editor" && viewport && viewport.scale === 1 && innerHeight - viewport.height > 100;
    const changed = Boolean(open) !== document.body.hasAttribute("data-writing-keyboard");
    document.body.toggleAttribute("data-writing-keyboard", Boolean(open));
    if (open) {
      document.body.style.setProperty("--writing-viewport", Math.round(viewport.height) + "px");
      document.body.style.setProperty("--writing-viewport-top", Math.round(viewport.offsetTop) + "px");
      if (changed) requestAnimationFrame(() => active.scrollIntoView({ block: "nearest" }));
    }
  }

  $("writing-previous").append(icon("arrow-left"));
  $("writing-next").append(icon("arrow-right"));
  $("writing-submit").append(icon("send"));
  $("writing-previous").addEventListener("click", () => {
    if (task().step > 1) go(work.task, task().step - 1);
    else if (!isReport()) go(1, work.tasks[0].step);
  });
  $("writing-next").addEventListener("click", () => {
    if ($("writing-next").disabled) return;
    const part = task();
    if (part.step === 1) go(work.task, 2);
    else if (part.step === 2) {
      part.reviewed = true;
      go(work.task, 3);
    } else {
      part.finished = true;
      go(2, work.tasks[1].step);
    }
  });
  $("writing-submit").addEventListener("click", () => {
    if ($("writing-submit").disabled) return;
    task().finished = true;
    work.submittedAt = new Date().toISOString();
    persist();
    if (stale) {
      work.submittedAt = null;
      task().finished = false;
      refresh();
      return;
    }
    draw();
    $("writing-download").querySelector("[data-package-download]")?.focus();
  });
  window.addEventListener("storage", event => {
    if (event.key !== catalog.key(student, assignment)) return;
    if (document.activeElement?.id === "writing-editor") {
      stale = true;
      refresh();
    } else load();
  });
  window.visualViewport?.addEventListener("resize", keyboardLayout);
  window.visualViewport?.addEventListener("scroll", keyboardLayout);
  document.addEventListener("focusout", () => requestAnimationFrame(keyboardLayout));
  if (sandbox) localControls();
  else {
    document.querySelector('[data-action="identity"]')?.addEventListener("click", () =>
      window.UnlockSession.signOut("student", location.href));
    access.mount({
      student: original, learnerPage: true,
      targets: () => [1, 2].flatMap(n => stageNames.map((name, i) => ({
        value: n + ":" + (i + 1), text: "Task " + n + " " + name
      }))),
      enter(preview) { student = preview; developer = true; load(); },
      open(value) {
        const [n, stage] = value.split(":").map(Number);
        if ([1, 2].includes(n) && [1, 2, 3].includes(stage)) go(n, stage);
      },
      leave() { student = original; developer = false; load(); }
    });
  }
  load();
})();