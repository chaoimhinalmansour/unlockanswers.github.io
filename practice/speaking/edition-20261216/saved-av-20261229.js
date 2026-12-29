"use strict";

window.UnlockNewSpeakingWork = (() => {
  const ATTEMPT_SUFFIX = "@video-20261216";
  const EDITION = "video-20261216";
  const assignmentPattern = /^S_H([123])$/;

  function required(value, label) {
    if (typeof value !== "string" || !value.trim()) {
      throw new Error("The new speaking lesson is missing " + label + ".");
    }
    return value.trim();
  }

  function lessonNumber(value, label, minimum, maximum) {
    if (!Number.isInteger(value) || value < minimum || value > maximum) {
      throw new Error("The new speaking lesson has an invalid " + label + ".");
    }
    return value;
  }

  function assignmentIdFor({ book, unit, assignment }) {
    const round = Number(required(assignment, "assignment").match(assignmentPattern)?.[1]);
    lessonNumber(round, "assignment", 1, 3);
    return "B0" + lessonNumber(book, "book", 1, 5) + "-LS-U" +
      String(lessonNumber(unit, "unit", 1, 12)).padStart(2, "0") + "-H" + round;
  }

  function attemptIdFor(options) {
    return assignmentIdFor(options) + ATTEMPT_SUFFIX;
  }

  function worksheetFor({ book, unit, assignment }) {
    const code = required(assignment, "assignment");
    const round = Number(code.match(assignmentPattern)?.[1]);
    lessonNumber(round, "assignment", 1, 3);
    const context = "Book " + book + " Unit " + String(unit).padStart(2, "0");
    const id = assignmentIdFor({ book, unit, assignment: code });
    const attemptId = id + ATTEMPT_SUFFIX;
    return {
      id,
      attemptId,
      book,
      unit,
      code,
      round,
      context,
      title: context + " Speaking H" + round
    };
  }

  function identityFor(student, worksheet) {
    const studentId = student?.studentId ?? student?.storageName ?? student?.name;
    return JSON.stringify([studentId, worksheet.attemptId]);
  }

  function clipText(clip) {
    return (clip?.lines || []).flatMap(line => line?.words || [])
      .map(word => word?.text || "").filter(Boolean).join(" ").trim();
  }

  function normalizeLesson(lesson, worksheet) {
    if (!lesson || typeof lesson !== "object") throw new Error("The new speaking lesson could not be loaded.");
    if (lesson.book !== worksheet.book || lesson.unit !== worksheet.unit || lesson.assignment !== worksheet.code) {
      throw new Error("The new speaking lesson does not match this assignment.");
    }
    if (!Array.isArray(lesson.clips) || lesson.clips.length !== 5 ||
        !Array.isArray(lesson.questions) || lesson.questions.length !== 5 ||
        !Array.isArray(lesson.task?.points) || lesson.task.points.length !== 4) {
      throw new Error("The new speaking lesson is incomplete.");
    }
    return lesson;
  }

  function clipDescriptor(value) {
    const source = value?.clip ?? value;
    if (!source || typeof source.id !== "string" || !source.id ||
        typeof source.mime !== "string" || !source.mime.startsWith("audio/") ||
        !Number.isFinite(source.durationMs) || source.durationMs <= 0 ||
        !Number.isFinite(source.size) || source.size <= 0) return null;
    return { id: source.id, mime: source.mime, durationMs: source.durationMs, size: source.size };
  }

  function normalizedTakes(takes) {
    const output = {};
    const entries = takes && typeof takes.entries === "function" ? takes.entries() : Object.entries(takes || {});
    for (const [key, value] of entries) {
      const number = Number(key);
      const clip = clipDescriptor(value);
      if (!Number.isInteger(number) || number < 1 || number > 15 || !clip) continue;
      output[number] = {
        ...clip,
        sent: Boolean(value?.sent),
        seconds: Number.isFinite(value?.seconds) ? value.seconds : clip.durationMs / 1000
      };
    }
    return output;
  }

  function normalizedNotes(notes) {
    return Array.from({ length: 4 }, (_, index) => typeof notes?.[index] === "string" ? notes[index] : "");
  }

  function normalizedPrepared(prepared) {
    const values = prepared && typeof prepared.values === "function" ? [...prepared.values()]
      : Array.isArray(prepared) ? prepared : [];
    return values.map(Number).filter(number => Number.isInteger(number) && number >= 11 && number <= 14);
  }

  function snapshotChanges(snapshot) {
    const step = ["watch", "dub", "chat", "task"].includes(snapshot?.step) ? snapshot.step : "watch";
    const question = Number.isInteger(snapshot?.question) ? snapshot.question : snapshot?.q;
    return {
      edition: EDITION,
      clips: normalizedTakes(snapshot?.takes),
      notes: normalizedNotes(snapshot?.notes),
      prepared: normalizedPrepared(snapshot?.prepared),
      watched: Boolean(snapshot?.watched),
      watchReachedEnd: Boolean(snapshot?.watchReachedEnd),
      watchRanges: snapshot.watchRanges || [],
      watchPosition: Number.isFinite(snapshot?.watchPosition) ? Math.max(0, snapshot.watchPosition) : 0,
      step,
      question: Number.isInteger(question) ? Math.min(15, Math.max(1, question)) : 1,
      passed: Boolean(snapshot?.passed)
    };
  }

  function assertComplete(snapshot) {
    const clips = normalizedTakes(snapshot?.takes);
    const missing = [...Array(10)].map((_, index) => index + 1).concat(15)
      .filter(number => !clips[number]);
    const unsent = [6, 7, 8, 9, 10].filter(number => !clips[number]?.sent);
    if (missing.length || unsent.length) {
      throw new Error("Complete every speaking recording before finishing this assignment.");
    }
  }

  function question(number, kind, prompt, clip, text, instruction, materialId) {
    const recording = clip ? {
      id: clip.id,
      mime: clip.mime,
      durationMs: clip.durationMs,
      size: clip.size,
      path: "录音/第 " + number + " 题提交录音." + extension(clip)
    } : null;
    return {
      id: null,
      number,
      kind,
      prompt,
      type: "open",
      singleSubmission: true,
      materialIds: materialId ? [materialId] : [],
      textRole: number >= 11 && number <= 14 ? "speakingNotes" : "answer",
      first: null,
      answerKey: null,
      selfCheck: null,
      final: { value: text || null, text: text || "", result: "ungraded", recording },
      ...(instruction ? { instruction } : {})
    };
  }

  function extension(clip) {
    const mime = clip.mime.split(";")[0].toLowerCase();
    const extensions = {
      "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg",
      "audio/wav": "wav", "audio/mpeg": "mp3", "audio/aac": "aac"
    };
    if (!extensions[mime]) throw new Error("The recording format cannot be exported.");
    return extensions[mime];
  }

  function sourceMaterial(lesson, materialId) {
    const cues = Array.isArray(lesson.captions) ? lesson.captions : [];
    const passages = cues.filter(cue => cue && typeof cue.text === "string" && cue.text.trim())
      .map(cue => ({
        label: Number.isFinite(cue.start) ? window.UnlockSpeakingEvidence?.clock?.(cue.start) || String(cue.start) : "",
        text: cue.text,
        ...(Number.isFinite(cue.start) ? { start: cue.start } : {})
      }));
    const fallback = lesson.clips.map((clip, index) => ({
      label: "Clip " + (index + 1) + (Number.isFinite(clip.start) ? " " +
        (window.UnlockSpeakingEvidence?.clock?.(clip.start) || String(clip.start)) : ""),
      text: [clipText(clip), clip.zh].filter(Boolean).join("\n")
    })).filter(item => item.text);
    return {
      id: materialId,
      number: 1,
      kind: "passage",
      label: lesson.videoTitle || lesson.topic || "Speaking source video",
      passages: passages.length ? passages : fallback,
      description: lesson.videoDescription || "",
      sourceUrl: lesson.sourceUrl || "",
      sourceNote: lesson.sourceNote || ""
    };
  }

  function create(options) {
    const worksheet = worksheetFor(options);
    const lesson = normalizeLesson(options.lesson, worksheet);
    const student = options.student ?? window.UnlockPracticeDeveloper?.requireLearner();
    if (!student?.studentId && !student?.storageName) {
      throw new Error("Open the new speaking assignment from an authorized student session.");
    }
    if (!window.UnlockSpeakingAttempt || !window.UnlockRecordings || !window.UnlockWorkPackage) {
      throw new Error("The speaking save services are unavailable.");
    }
    const assignment = window.UnlockSpeakingAssignments?.forWorksheet(worksheet, worksheet.code);
    const store = window.UnlockSpeakingAttempt.create(student, worksheet.attemptId, {
      assignmentId: assignment?.attemptId ?? worksheet.id, runId: options.runId
    });
    const packageDownload = window.UnlockWorkPackage.downloadControl("button");
    let restoredRevision = null;

    function read() {
      const attempt = store.read();
      if (attempt.edition && attempt.edition !== EDITION) {
        throw new Error("This saved attempt belongs to another speaking edition.");
      }
      return attempt;
    }

    function guard(revision) {
      const current = read();
      if (!Number.isInteger(revision) || current.revision !== revision) {
        throw new Error("This attempt changed in another tab. Reload the saved work before continuing.");
      }
      if (current.completedAt) throw new Error("This speaking assignment has already been completed.");
      return current;
    }

    async function restore() {
      const attempt = read();
      const takes = new Map();
      await Promise.all(Object.entries(attempt.clips || {}).map(async ([key, clip]) => {
        const descriptor = clipDescriptor(clip);
        if (!descriptor) return;
        const url = await window.UnlockRecordings.url(descriptor.id);
        takes.set(Number(key), {
          clip: descriptor,
          url,
          sent: Boolean(clip.sent),
          seconds: Number.isFinite(clip.seconds) ? clip.seconds : descriptor.durationMs / 1000
        });
      }));
      restoredRevision = attempt.revision;
      return {
        revision: attempt.revision,
        takes,
        notes: normalizedNotes(attempt.notes),
        prepared: new Set(normalizedPrepared(attempt.prepared)),
        watched: Boolean(attempt.watched),
        watchReachedEnd: Boolean(attempt.watchReachedEnd),
        watchRanges:Array.isArray(attempt.watchRanges)?attempt.watchRanges.filter(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)):[],
        watchPosition: Number.isFinite(attempt.watchPosition) ? attempt.watchPosition : 0,
        step: ["watch", "dub", "chat", "task"].includes(attempt.step) ? attempt.step : "watch",
        question: Number.isInteger(attempt.question) ? attempt.question : 1,
        q: Number.isInteger(attempt.question) ? attempt.question : 1,
        passed: Boolean(attempt.completedAt || attempt.passed),
        completedAt: attempt.completedAt || null
      };
    }

    function save(revision, snapshot) {
      const current = guard(revision);
      const next = store.save(current, snapshotChanges(snapshot));
      restoredRevision = next.revision;
      return next.revision;
    }

    async function finish(revision, snapshot) {
      assertComplete(snapshot);
      guard(revision);
      const changes = snapshotChanges({ ...snapshot, passed: true });
      await Promise.all(Object.values(changes.clips).map(async clip => {
        const blob = await window.UnlockRecordings.read(clip.id);
        if (!(blob instanceof Blob) || blob.size !== clip.size) {
          throw new Error("A saved recording could not be verified. Record that answer again before finishing.");
        }
      }));
      const plan = await preparePackage({ ...changes, completedAt: new Date().toISOString() });
      const current = guard(revision);
      const prepared = store.save(current, changes);
      const finished = await store.finish(prepared);
      restoredRevision = finished.revision;
      plan.data.submission.finalAt = finished.completedAt;
      plan.data.submission.completedAt = finished.completedAt;
      return { revision: finished.revision, completedAt: finished.completedAt, plan };
    }

    async function take(clip, { sent = false } = {}) {
      const descriptor = clipDescriptor(clip);
      if (!descriptor) throw new Error("The recording could not be saved.");
      return {
        clip: descriptor,
        url: await window.UnlockRecordings.url(descriptor.id),
        sent: Boolean(sent),
        seconds: descriptor.durationMs / 1000
      };
    }

    function markSent(value) {
      const descriptor = clipDescriptor(value);
      if (!descriptor) throw new Error("The voice reply could not be saved.");
      return { ...value, clip: descriptor, sent: true };
    }

    async function preparePackage(source = read()) {
      const clips = normalizedTakes(source.takes ?? source.clips);
      const notes = normalizedNotes(source.notes);
      const materialRevision = await window.UnlockWorkPackage.materialRevision({
        edition: EDITION,
        worksheet: { book: worksheet.book, unit: worksheet.unit, code: worksheet.code },
        lesson: {
          topic: lesson.topic,
          videoTitle: lesson.videoTitle,
          videoDescription: lesson.videoDescription,
          clips: lesson.clips,
          questions: lesson.questions,
          task: lesson.task
        }
      });
      const materialId = "speaking-video-" + materialRevision;
      const material = sourceMaterial(lesson, materialId);
      const files = [];
      function attach(item) {
        const recording = item.final.recording;
        if (recording) files.push({
          path: recording.path,
          label: "第 " + item.number + " 题提交录音",
          size: recording.size,
          recordingId: recording.id
        });
        item.id = worksheet.id + "/Q" + item.number;
        return item;
      }
      const dubbing = lesson.clips.map((clip, index) => attach(question(index + 1, "配音",
        clipText(clip), clips[index + 1], "", "Listen to the original, then record over the same pictures.", materialId)));
      const replies = lesson.questions.map((item, index) => attach(question(index + 6, "语音回复",
        item.en || "", clips[index + 6], "", item.zh || "", materialId)));
      const outline = lesson.task.points.map((point, index) => attach(question(index + 11, "发言提纲",
        point.prompt || "", null, notes[index], point.hint || "", materialId)));
      const finalPrompt = [lesson.task.task, "You should say", ...lesson.task.points.map(point => point.prompt)].join("\n");
      const finalTalk = attach(question(15, "完整发言", finalPrompt, clips[15], "", "Use your notes to give one complete answer.", materialId));
      const completedAt = source.completedAt || null;
      return {
        files,
        data: {
          schemaVersion: 1,
          worksheet: { id: worksheet.id, book: worksheet.book, unit: worksheet.unit,
            code: worksheet.code, title: worksheet.title, revision: materialRevision },
          student: { studentId: student.studentId, name: student.name,
            level: student.level, adminClass: student.adminClass },
          submission: { firstAt: null, finalAt: completedAt, completedAt, selfCheckedAt: null },
          sections: [
            { name: "配音", questions: dubbing },
            { name: "语音对话", questions: replies },
            { name: "发言提纲与录音", questions: [...outline, finalTalk] }
          ],
          materials: [material],
          homeworkVocabulary: null,
          totals: null,
          dictationSummary: null
        }
      };
    }

    function showDownload(container, completedAt = read().completedAt) {
      if (!completedAt) {
        container.hidden = true;
        return;
      }
      packageDownload.show(container, completedAt, () => preparePackage(read()));
    }

    return {
      student,
      worksheet,
      identity: identityFor(student, worksheet),
      read,
      restore,
      guard,
      save,
      finish,
      beginRecording: () => window.UnlockRecordings.begin(),
      take,
      markSent,
      preparePackage,
      downloadControl: className => window.UnlockWorkPackage.downloadControl(className),
      showDownload,
      get revision() { return restoredRevision; }
    };
  }

  return { ATTEMPT_SUFFIX, EDITION, assignmentIdFor, attemptIdFor, worksheetFor, identityFor, create };
})();
