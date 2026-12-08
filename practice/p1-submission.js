const root = new URL("../", import.meta.url);

function script(path) {
  return new Promise((resolve, reject) => {
    const element = document.createElement("script");
    element.src = new URL(path, root);
    element.onload = resolve;
    element.onerror = () => reject(new Error("作答单组件未能载入，请重试。"));
    document.head.append(element);
  });
}

let loader;
export function loadDownload() {
  loader ??= (async () => {
    const signedIn = window.UnlockSession.current()?.role === "student";
    await Promise.all([
      signedIn && !window.UNLOCK_STUDENTS ? script("practice/students.js?v=darren-20261203") : null,
      window.fflate || script("assets/vendor/fflate-0.8.2.min.js"),
      window.UnlockReport || script("practice/report-vocabulary-patch-20261126.js?v=20261206-review1")
    ]);
    if (!window.UnlockWorkPackage) await script("assets/work-package.js?v=20261206-review1");
  })().catch(error => {
    loader = null;
    throw error;
  });
  return loader;
}

const text = node => node?.textContent.trim() ?? "";
const choices = fieldset => Array.from(fieldset.querySelectorAll("label.option"), label =>
  [label.querySelector("input").value, text(label.querySelector("span"))]);

function exportStudent(learner) {
  if (learner?.name === "Developer Preview" && /^preview-[a-f0-9-]{36}$/i.test(learner.studentId)) {
    return { ...learner, id: learner.studentId };
  }
  const active = window.UnlockSession?.current();
  const registered = window.UnlockSession?.student(active);
  if (active?.role === "student") {
    const studentId = typeof registered?.studentId === "string" ? registered.studentId.trim() : "";
    if (!studentId) throw new Error("当前学生缺少固定学员编号，无法导出作答单。");
    if (learner?.studentId && learner.studentId !== studentId) {
      throw new Error("当前登录学生与作答单学生不一致，无法导出。");
    }
    return { ...learner, id: studentId, studentId, name: registered.name,
      level: registered.level, adminClass: registered.adminClass };
  }
  throw new Error("预览导出需要明确的固定学员编号，无法导出作答单。");
}

export async function prepare({ learner, lesson, state, correctOptions, pairFields, pairKeys, vocabulary }, signal) {
  const student = exportStudent(learner);
  const first = { answers: {}, results: {} };
  const second = { time: state.completedAt ?? null, answers: {}, results: {}, recordings: {} };
  const vocabularyResult = await window.UnlockPreclassVocabulary.completedAnswers(vocabulary, signal);
  if (vocabularyResult) {
    Object.assign(first.answers, vocabularyResult.first.answers);
    Object.assign(first.results, vocabularyResult.first.results);
    Object.assign(second.answers, vocabularyResult.second.answers);
    Object.assign(second.results, vocabularyResult.second.results);
  }

  const prefix = lesson.id + "/";
  const make = (part, number, kind, type) => {
    const pane = document.querySelector('[data-p1-question="' + part + '"]');
    return {
      id: prefix + part, number, kind, type, prompt: text(pane.querySelector(".q-prompt")),
      instruction: text(pane.querySelector(".question-instruction")),
      notes: [...pane.querySelectorAll(".p1-recipient, .p1-explanation")].map(text)
    };
  };
  const choice = (part, number, kind) => {
    const question = make(part, number, kind, "choice");
    const pane = document.querySelector('[data-p1-question="' + part + '"]');
    const optionKey = value => String.fromCharCode(65 + Number(value));
    question.options = choices(pane.querySelector("fieldset")).map(([id, label]) => [optionKey(id), label]);
    question.keys = [optionKey(correctOptions[part])];
    const answers = state.answers[part] || [];
    const completed = answers.length > 1 || answers[0] === correctOptions[part];
    for (const [attempt, answer] of [[first, answers[0]], [second, completed ? answers.at(-1) : undefined]]) {
      if (answer === undefined) continue;
      attempt.answers[question.id] = optionKey(answer);
      attempt.results[question.id] = answer === correctOptions[part] ? "correct" : "incorrect";
    }
    return question;
  };

  const match = make("reading-pair", 2, "信息匹配", "match");
  match.singleSubmission = true;
  const groups = Object.entries(pairFields);
  const labels = new Map(groups.map(([group, field]) => {
    const item = text(field.querySelector("legend"));
    return [group, new Map(choices(field).map(([id, value]) => [id, item + " " + value]))];
  }));
  const response = answers => groups.map(([group]) => labels.get(group).get(answers[group])).filter(Boolean);
  match.options = [...labels.values()].flatMap(options => [...options.values()].map(label => [label, label]));
  match.keys = [response(pairKeys)];
  if (state.pairs.checked) {
    second.answers[match.id] = response(state.pairs.checked);
    second.results[match.id] = groups.every(([group]) => state.pairs.checked[group] === pairKeys[group])
      ? "correct" : "incorrect";
  }

  const speaking = { ...make("speaking", 1, "口头表达", "open"), singleSubmission: true };
  const writing = { ...make("writing", 1, "写作", "open"), singleSubmission: true };
  second.recordings[speaking.id] = state.clip;
  second.results[speaking.id] = second.results[writing.id] = "ungraded";
  second.answers[writing.id] = state.writing;
  const articles = {
    video: {
      passageTitle: text(document.getElementById("p1-media-title")) + " 视频字幕",
      passages: (window.P1WatchCaptions || []).map(cue => ({ text: cue.text.replace(/\n/g, " ") }))
    },
    comic: {
      passageTitle: text(document.querySelector("#p1-reading-pane .passage-title")),
      passages: Array.from(document.querySelectorAll("#p1-reading-pane .passage-text"), paragraph => ({
        label: text(paragraph.parentElement.querySelector(":scope > b")), text: text(paragraph)
      }))
    }
  };
  const section = (name, article, questions) => ({
    name, articles, questions: questions.map(question => ({ ...question, article }))
  });
  const sections = [
    section("听力", "video", [choice("listening-main", 1, "主旨选择"), choice("listening-detail", 2, "细节选择")]),
    section("口语", "video", [speaking]),
    section("阅读", "comic", [choice("reading-detail", 1, "信息定位"), match]),
    section("写作", "comic", [writing]),
    ...(vocabularyResult?.sections ?? [])
  ];
  const revision = await window.UnlockWorkPackage.materialRevision({
    lessonId: lesson.id, sections: sections.slice(0, 4), vocabularyId: vocabulary?.id ?? null
  });
  return window.UnlockReport.prepare({
    student, title: lesson.context + " Unit Preview P1",
    worksheet: {
      id: lesson.id, book: lesson.book, unit: lesson.unit, code: "CLASSROOM_P1", revision,
      scope: { surface: "unit-preview", activity: "P1", lessonId: lesson.id }
    },
    sections, attempt: { first, second, completedAt: state.completedAt ?? null }, showTotals: false
  });
}
