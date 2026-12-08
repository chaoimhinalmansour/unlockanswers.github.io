"use strict";

window.UnlockSpeakingReport = (() => {
  const extensions = {
    "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav",
    "audio/mpeg": "mp3", "audio/aac": "aac"
  };

  function extension(clip) {
    const value = extensions[clip.mime.split(";")[0].toLowerCase()];
    if (!value) throw new Error("无法识别录音格式。");
    return value;
  }

  async function prepare({ student, assignment, lesson, bank, attempt, evidence }) {
    const files = [];
    const materials = evidence ? [evidence] : [];
    function includeClip(clip, label) {
      if (!clip) return null;
      const path = "录音/" + label + "." + extension(clip);
      files.push({ path, label, size: clip.size, recordingId: clip.id });
      return { ...clip, path };
    }

    function makeQuestion(number, kind, prompt, text = "", extra = {}) {
      const clip = attempt.clips[number];
      return {
        id: assignment.id + "/Q" + number,
        number, kind, prompt, type: "open", singleSubmission: true,
        materialIds: evidence && (number === 15 || number >= 6 && number <= 10) ? [evidence.id] : [],
        textRole: number >= 11 && number <= 14 ? "speakingNotes" : "answer",
        first: null, answerKey: null, selfCheck: null,
        final: { value: text || null, text, result: "ungraded", recording: includeClip(clip, "第 " + number + " 题提交录音") },
        ...extra
      };
    }

    const sections = [
      {
        name: "朗读",
        questions: lesson.readings.map((item, index) => makeQuestion(index + 1, "朗读", item.prompt,
          "", { instruction: item.title }))
      },
      {
        name: "语音对话",
        questions: lesson.questions.map((item, index) => makeQuestion(index + 6, "语音回复", item.prompt))
      },
      {
        name: "发言提纲与录音",
        questions: [
          ...lesson.points.map((item, index) => makeQuestion(index + 11, "发言提纲", item.prompt,
            attempt.notes[index], { instruction: item.title })),
          makeQuestion(15, "Part 2 发言", [lesson.task, "You should say", ...lesson.points.map(point => point.prompt)].join("\n"))
        ]
      }
    ];

    const homeworkVocabulary = bank
      ? window.UnlockHomeworkVocabulary.results(bank, attempt.vocabulary,
        (clip, card, position, part) => includeClip(clip, "词汇第 " + position + " 词" + part + "录音"))
      : null;

    const revision = await window.UnlockWorkPackage.materialRevision({ lesson, vocabulary: bank?.revision ?? null });
    return {
      files,
      data: {
        schemaVersion: 1,
        worksheet: { id: assignment.id, book: assignment.book, unit: assignment.unit, code: assignment.code,
          title: assignment.context + " Speaking H" + assignment.round, revision },
        student: { studentId: student.studentId, name: student.name, level: student.level, adminClass: student.adminClass },
        submission: { firstAt: null, finalAt: attempt.completedAt, completedAt: attempt.completedAt, selfCheckedAt: null },
        sections, materials, homeworkVocabulary, totals: null, dictationSummary: null
      }
    };
  }

  return { extension, prepare };
})();
