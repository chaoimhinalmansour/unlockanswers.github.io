
"use strict";

const lesson = window.UnlockPELesson;
const account = window.UnlockSession;
const developer = window.UnlockPracticeDeveloper;
const openedFromClassroom = new URLSearchParams(location.search).get("from") === "classroom";
const session = account.current();
const offlinePreview = !openedFromClassroom && !session && developer.isLocal();
const previewMode = offlinePreview || developer.isActive();
const student = !previewMode && session?.role === "student" ? session : null;
const learner = student ? account.student(student) : null;
const previewLearner = previewMode ? { name: "Developer Preview", studentId: "preview-" + crypto.randomUUID() } : null;
const studentScope = learner?.studentId ? ":" + encodeURIComponent(learner.studentId) :
  (student ? ":" + encodeURIComponent(student.student) : "");
const legacyStudentScope = learner?.studentId && student ? ":" + encodeURIComponent(student.student) : "";
const stateKey = "unlock.unit-preview." + lesson.key + ".v1" + studentScope;
const legacyStateKey = "unlock.unit-preview." + lesson.key + ".v1" + legacyStudentScope;
let state = { answers:{}, draftOptions:{}, index:{}, pairs:{first:"", second:"", checked:null},
  watch:{complete:false}, writing:"", draft:"", clip:null };
try {
  const saved = previewMode ? null : JSON.parse(localStorage.getItem(stateKey) ?? localStorage.getItem(legacyStateKey));
  if (saved) {
    const writing = typeof saved.writing === "string" ? saved.writing : "";
    state = {...state, ...saved, writing, draft:typeof saved.draft === "string" ? saved.draft : writing};
  }
} catch {}

function save(snapshot = state) {
  if (previewMode) return true;
  try {
    localStorage.setItem(stateKey, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

const byId = id => document.getElementById(id);
const {label, setLabel} = window.UnlockStudentUI;
const chrome = window.UnlockPracticeChrome;
const surfaces = [
  ["vocabulary","Vocabulary","词汇学练"],
  ["listening","Listening","听力"],
  ["speaking","Speaking","口语"],
  ["reading","Reading","阅读"],
  ["writing","Writing","写作"]
];
const questionIds = {listening:["listening-main","listening-detail"], speaking:["speaking"],
  "reading-questions":["reading-detail","reading-pair"], writing:["writing"]};
const questionTransitions = {
  listening:["speaking","To Speaking","进入口语"],
  speaking:["reading","To Reading","进入阅读"],
  "reading-questions":["writing","To Writing","进入写作"]
};
const correctOptions = lesson.answerKeys;
const pairKeys = lesson.matchKeys;
const pairFields = {first:byId("p1-match-first"), second:byId("p1-match-second")};
const mainSite = "https://chaoimhinalmansour.github.io/unlockanswers.github.io/";
const classroomPath = "classroom/index.html?book=" + lesson.book + "&unit=" + lesson.unit;
const classroom = (openedFromClassroom ? "../../../" : mainSite) + classroomPath;

byId("practice-surface").toggleAttribute("data-p1-preview",previewMode);
byId("practice-account").innerHTML = chrome.identity({name:previewLearner?.name ?? learner?.name ?? "", level:"", adminClass:""});
const masthead = document.querySelector("[data-practice-masthead]");
const siteNavigation = masthead.querySelector(".ui-site-nav");
siteNavigation.querySelector("a").href = openedFromClassroom ? "../../../classroom/index.html" : mainSite;
if (previewMode) {
  siteNavigation.insertAdjacentHTML("afterbegin", '<button type="button" id="p1-preview-jump" class="ui-nav" aria-haspopup="dialog">' + label("Jump to","跳转位置") + '</button>');
}
const signOut = masthead.querySelector('[data-action="identity"]');
signOut.hidden = !student;
if (student) signOut.addEventListener("click", () => {
  if (!recordingBusy()) account.signOut("student",location.href);
});
byId("p1-header").outerHTML = chrome.assignmentHeader({
  title:"Unit Preview P1",
  context:lesson.context,
  back:'<a class="ui-nav ui-back" href="' + classroom + '">' + label("Back","返回") + '</a>',
  stages:chrome.stageTabs(surfaces.map(([id,en,zh]) =>
    chrome.stageTab(en,zh,' data-stage="' + id + '"',false)).join("")),
  phase:previewMode ? "" : '<span class="state-label">' + label("First Attempt","首次作答") + '</span>',
  meter:'<div id="p1-question-progress"></div><div id="p1-position" hidden></div>'
});

const assignment = document.querySelector(".assignment-header");
const exitLinks = [assignment.querySelector(".ui-back"), siteNavigation.querySelector("a")];
const previewJump = byId("p1-preview-jump");
const tabs = [...assignment.querySelectorAll("[data-stage]")];
const workspace = byId("p1-workspace");
const video = byId("p1-video");
const comic = byId("p1-comic");
const qScroll = byId("p1-question-scroll");
const questionViews = [...document.querySelectorAll("[data-p1-question]")];
const chips = [...document.querySelectorAll("[data-question-index]")];
const previous = byId("p1-prev");
const next = byId("p1-next");
const submit = byId("p1-submit");
const recordButton = byId("p1-record");
const stopButton = byId("p1-stop");
const writingButton = byId("p1-save-writing");
const finishWriting = byId("p1-finish-writing");
const writingStatus = byId("p1-writing-status");
finishWriting.href = classroom;
const downloadHost = document.createElement("div");
downloadHost.hidden = true;
finishWriting.before(downloadHost);
const submissionModule = new URL("p1-submission.js?v=20261206-review1", document.currentScript.src);
let submissionDownload, submission, loadingDownload;
const recording = byId("p1-recording");
const recordStatus = byId("p1-record-status");
const timer = byId("p1-timer");
const vocabRoot = byId("preclass-panel");
const vocabPrev = byId("p1-vocab-prev");
const vocabNext = byId("p1-vocab-next");
const vocabKey = "unlock.classroom.preclass-vocabulary.v2:P1:" + lesson.key.toUpperCase() + studentScope;
const legacyVocabKey = "unlock.classroom.preclass-vocabulary.v2:P1:" + lesson.key.toUpperCase() + legacyStudentScope;

let route = "";
let currentRequest;
let disposeVocabulary;
let vocabPreviewTarget;
let previewRecordingURL;
let comicReady = false;
let comicPanel = null;
let capture = null;
let waitingForMic = false;
let savingClip = false;
let recordingRequest = 0;
let timerInterval;
let writingSaveError = false;

const isVideoStage = stage => stage === "listening" || stage === "speaking";
const items = () => questionIds[route] || [];
const selectedIndex = () => Math.max(0, Math.min(state.index[route] || 0, items().length - 1));
const currentQuestion = () => items()[selectedIndex()];
const nextSection = () => selectedIndex() + 1 === items().length ? questionTransitions[route] : undefined;
const recordingBusy = () => waitingForMic || capture !== null || savingClip;
const locked = () => !previewMode && route === "listening" && !state.watch.complete;
const canOpenSpeaking = () => previewMode || listeningComplete();
const pairsMatch = object => Object.keys(pairKeys).every(group => object?.[group] === pairKeys[group]);

function settled(id) {
  if (id === "speaking") return Boolean(state.clip);
  if (id === "writing") return Boolean(state.writing.trim()) && state.draft === state.writing;
  if (id === "reading-pair") return pairsMatch(state.pairs.checked);
  const answers = state.answers[id] || [];
  return answers.includes(correctOptions[id]) || answers.length >= 2;
}

function listeningComplete() {
  return state.watch.complete && questionIds.listening.every(settled);
}

function canSubmit(id) {
  if (locked() || !id || settled(id)) return false;
  if (id === "reading-pair") {
    return Object.keys(pairKeys).every(group => state.pairs[group]) &&
      Object.keys(pairKeys).some(group => state.pairs.checked?.[group] !== state.pairs[group]);
  }
  return Object.hasOwn(correctOptions,id) && Number.isInteger(state.draftOptions[id]);
}

function renderDownload(ready) {
  if (!ready) {
    submissionDownload?.clear();
    downloadHost.hidden = true;
    return;
  }
  if (submissionDownload) {
    const snapshot = { ...state };
    const key = JSON.stringify([snapshot.clip.id, snapshot.writing, snapshot.completedAt]);
    submissionDownload.show(downloadHost, key, signal => submission.prepare({
      learner: previewLearner ?? learner, lesson: lesson, state: snapshot, correctOptions, pairFields, pairKeys,
      vocabulary: { id: vocabEntry.id, key: vocabKey }
    }, signal));
    return;
  }
  if (loadingDownload) return;
  loadingDownload = true;
  void import(submissionModule.href).then(async module => {
    await module.loadDownload();
    submission = module;
    submissionDownload = window.UnlockWorkPackage.downloadControl("button");
    renderWriting();
  }).catch(() => {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "button ui-action";
    setLabel(retry, "Retry Download", "重试载入下载按钮");
    retry.onclick = () => renderWriting();
    downloadHost.replaceChildren(retry);
    downloadHost.hidden = route !== "writing" || !settled("writing");
  }).finally(() => { loadingDownload = false; });
}

function renderWriting() {
  const writing = route === "writing";
  const saved = settled("writing");
  writingButton.hidden = !writing || saved;
  writingButton.disabled = !state.draft.trim();
  finishWriting.hidden = !writing || !saved;
  renderDownload(writing && saved && Boolean(state.clip) && !recordingBusy() && Boolean(student || previewMode));
  if (!writing) return;

  let message = "";
  if (writingSaveError) message = "浏览器未能保存作答，请重试。";
  else if (saved) message = previewMode ? "预览作答已保留在当前页面。" : "作答已保存在此浏览器。";
  else if (state.draft !== state.writing) message = "有未保存的修改。";
  if (writingStatus.textContent !== message) writingStatus.textContent = message;
}

function renderActions() {
  const vocabulary = route === "vocabulary";
  const comicStage = route === "reading";
  const speaker = route === "speaking";
  const writing = route === "writing";
  const id = currentQuestion();
  const transition = nextSection();
  const busy = recordingBusy();

  byId("p1-vocab-actions").hidden = !vocabulary;
  vocabPrev.hidden = !vocabulary || !vocabPreviewTarget;
  byId("p1-step-actions").hidden = vocabulary;
  previous.hidden = comicStage;
  previous.disabled = busy || selectedIndex() === 0 || locked();
  next.hidden = writing;
  if (!vocabulary && !writing) {
    const nextLabel = comicStage ? ["Start Q1","开始答题"] : transition?.slice(1) ?? ["Next","下一题"];
    setLabel(next,...nextLabel);
  }
  next.classList.toggle("ui-primary",comicStage);
  next.classList.toggle("secondary",!comicStage);
  next.disabled = busy || locked() || comicStage && !comicReady && !previewMode ||
    transition?.[0] === "speaking" && !canOpenSpeaking();

  const scoreQuestion = Object.hasOwn(correctOptions,id) || id === "reading-pair";
  submit.hidden = !scoreQuestion || locked() || settled(id);
  submit.disabled = !canSubmit(id);
  if (scoreQuestion) setLabel(submit,...(id === "reading-pair" ?
    ["Check","检查配对"] : ["Submit","提交本题"]));
  recordButton.hidden = !speaker || capture !== null || savingClip;
  recordButton.disabled = waitingForMic;
  stopButton.hidden = !speaker || capture === null && !savingClip;
  stopButton.disabled = savingClip;
  timer.hidden = stopButton.hidden;
  renderWriting();
}

function renderProgress() {
  const count = items().length;
  const answered = locked() ? 0 : items().filter(settled).length;
  byId("p1-question-progress").innerHTML = count ?
    chrome.progress({english:"Answered", name:"已作答", now:answered, max:count}) : "";
  byId("p1-question-rail").hidden = count < 2;
  const busy = recordingBusy();
  const speakingLocked = !canOpenSpeaking();
  const hint = "Complete the listening questions to open Speaking. 做完听力题后开放口语。";
  for (const tab of tabs) {
    const prerequisite = tab.dataset.stage === "speaking" && speakingLocked;
    tab.disabled = busy || prerequisite;
    tab.title = prerequisite ? hint : "";
  }
  for (const link of exitLinks) {
    if (busy) {
      link.setAttribute("aria-disabled","true");
      link.tabIndex = -1;
    } else {
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
    }
  }
  signOut.disabled = busy;
  if (previewJump) previewJump.disabled = busy;
  const previewBrand = byId("practice-developer-brand");
  if (previewBrand) previewBrand.disabled = busy;
  chips.forEach((chip,index) => {
    chip.hidden = index >= count;
    chip.disabled = busy || locked();
    chip.classList.toggle("done",!locked() && Boolean(items()[index]) && settled(items()[index]));
    if (index < count && index === selectedIndex()) chip.setAttribute("aria-current","step");
    else chip.removeAttribute("aria-current");
  });
}

function renderOptions(question) {
  const id = question.dataset.p1Question;
  const key = correctOptions[id];
  const history = state.answers[id] || [];
  const done = settled(id);
  for (const control of question.querySelectorAll('input[type="radio"]')) {
    const choice = Number(control.value);
    control.disabled = locked() || done || history.includes(choice);
    control.checked = done ? history.at(-1) === choice : state.draftOptions[id] === choice;
    control.closest(".option").dataset.result = done && choice === key ? "correct" :
      history.includes(choice) ? "incorrect" : "";
  }
}

function renderPairs() {
  const done = settled("reading-pair");
  for (const [group, fieldset] of Object.entries(pairFields)) {
    const selected = state.pairs[group];
    const evaluated = state.pairs.checked?.[group];
    const result = evaluated && evaluated === selected ?
      evaluated === pairKeys[group] ? "correct" : "incorrect" : "";
    fieldset.disabled = done;
    for (const control of fieldset.querySelectorAll('input[type="radio"]')) {
      control.checked = control.value === selected;
      control.closest(".option").dataset.result = control.checked ? result : "";
    }
  }
}

function renderPractice(resetScroll = false) {
  const vocabulary = route === "vocabulary";
  const reading = route === "reading";
  const readingQuestions = route === "reading-questions";
  const videoStage = isVideoStage(route);
  assignment.classList.toggle("is-vocabulary",vocabulary);
  workspace.classList.toggle("p1-full-stage",vocabulary || reading);
  workspace.classList.toggle("with-material",videoStage || readingQuestions || route === "writing");
  workspace.classList.toggle("reading-workspace",readingQuestions);
  byId("p1-media-pane").hidden = !videoStage;
  if (videoStage) watchPlayer.prepare?.();
  byId("p1-reading-pane").hidden = !readingQuestions;
  byId("p1-writing-pane").hidden = route !== "writing";
  if (route === "writing") {
    const reference = byId("p1-writing-pane").querySelector("img[data-src]");
    if (reference) {
      reference.src = reference.dataset.src;
      delete reference.dataset.src;
    }
  }
  byId("p1-vocab-pane").hidden = !vocabulary;
  byId("p1-comic-pane").hidden = !reading;
  byId("p1-questions").hidden = vocabulary || reading;

  const id = currentQuestion();
  byId("p1-watch-lock").hidden = !locked();
  for (const section of questionViews) section.hidden = locked() || section.dataset.p1Question !== id;
  const question = questionViews.find(section => section.dataset.p1Question === id);
  if (Object.hasOwn(correctOptions,id)) renderOptions(question);
  if (id === "reading-pair") renderPairs();
  renderProgress();
  renderActions();
  if (resetScroll) qScroll.scrollTop = 0;
}

const vocabEntry = window.UnlockVocabularyBank.entry(lesson.id);
const previewMatching = {};
const trialReviewSize = 4;
const previewTargets = [
  {value:"cards",text:"词卡选义",stage:"vocabulary",round:0,size:vocabEntry.count},
  {value:"spelling",text:"同卡听写",stage:"vocabulary",round:0,size:vocabEntry.count},
  {value:"matching",text:"错词消消乐示例",stage:"vocabulary",round:1},
  {value:"watch-english",text:"教材视频，英文字幕",stage:"listening",captions:"english"},
  {value:"watch-bilingual",text:"教材视频，中英字幕",stage:"listening",captions:"bilingual"},
  {value:"listening",text:"听力题",stage:"listening",size:questionIds.listening.length},
  {value:"speaking",text:"口语录音",stage:"speaking"},
  {value:"comic",text:"有声漫画",stage:"reading",size:24},
  {value:"reading",text:"阅读题",stage:"reading-questions",size:questionIds["reading-questions"].length},
  {value:"writing",text:"写作",stage:"writing"}
];
const previewById = new Map(previewTargets.map(target => [target.value,target]));

if (previewMode) {
  void window.UnlockVocabularyBank.load(vocabEntry.id).then(bank => {
    previewMatching.boards ??= window.UnlockVocabularyWordMatch.progress(bank.cards.slice(0,trialReviewSize)).boards;
  }).catch(() => {});
}

function previewLimit(target) {
  return target.round === 1 ? previewMatching.boards?.length || 1 : target.size || 1;
}

function previewSelection(hash) {
  if (!previewMode) return null;
  const match = /^review\/([a-z-]+)(?:\/([1-9]\d*))?$/.exec(hash);
  const target = previewById.get(match?.[1]);
  if (!target) return null;
  const requested = Number(match[2]) || 1;
  const limit = target.round === 1 && !previewMatching.boards ? requested : previewLimit(target);
  return {target,index:Math.min(requested,limit)-1};
}

function preparePreview(field) {
  const position = document.createElement("select");
  position.id = "p1-preview-position";
  const caption = document.createElement("label");
  caption.htmlFor = position.id;
  caption.innerHTML = label("Item","位置");
  field.after(caption,position);

  const requested = previewSelection(currentRequest);
  const name = route === "reading" ? "comic" : route === "reading-questions" ? "reading" : route;
  const watchingPreview = requested?.target.captions && route === "listening" && selectedIndex() === 0;
  const current = vocabPreviewTarget ?? (watchingPreview ? requested : {
    target:previewById.get(name) ?? previewById.get("cards"),
    index:route === "reading" ? requested?.index ?? 0 : selectedIndex()
  });
  field.value = current.target.value;
  function update(index = 0) {
    const target = previewById.get(field.value);
    const limit = previewLimit(target);
    const unit = target.round === 1 ? "组" : target.stage === "vocabulary" ? "词" :
      target.stage === "reading" ? "格" : "题";
    position.replaceChildren(...Array.from({length:limit},(_,item) =>
      new Option("第 " + (item+1) + " " + unit,String(item+1))));
    position.value = String(Math.min(index+1,limit));
    position.hidden = caption.hidden = limit === 1;
  }
  update(current.index);
  field.addEventListener("change",() => update());
  return () => field.value + "/" + position.value;
}

function vocabularyFooterControl() {
  return vocabRoot.querySelector(".pcv-footer button");
}

function syncVocabularyDock() {
  if (route !== "vocabulary") return;
  const wordView = vocabRoot.querySelector(".pcv-cards-mode, .pcv-spelling-mode");
  const index = vocabPreviewTarget ? vocabPreviewTarget.index : window.UnlockPreclassVocabulary.read(vocabKey)?.index || 0;
  if (vocabPreviewTarget) {
    const target = vocabPreviewTarget.target;
    const match = target.round === 1;
    const max = previewLimit(target);
    const ready = !!vocabRoot.querySelector(".pcv-cards-mode, .pcv-word-match-mode, .pcv-spelling-mode");
    vocabPrev.hidden = vocabNext.hidden = !ready;
    vocabPrev.disabled = index === 0;
    vocabNext.disabled = index + 1 >= max;
    setLabel(vocabPrev,match ? "Previous Board" : "Previous Word",match ? "上一组" : "上一词");
    setLabel(vocabNext,match ? "Next Board" : "Next Word",match ? "下一组" : "下一词");
  } else {
    const control = vocabularyFooterControl();
    vocabNext.hidden = !control;
    vocabNext.disabled = !control || control.disabled;
    if (control && vocabNext.innerHTML !== control.innerHTML) vocabNext.innerHTML = control.innerHTML;
  }
  setLabel(byId("p1-vocabulary-heading"),wordView ? "Word " + (index+1) + " / " + vocabEntry.count : "",
    wordView ? "第 " + (index+1) + " / " + vocabEntry.count + " 词" : "");
}

function stepPreviewVocabulary(offset) {
  const {target,index} = vocabPreviewTarget;
  const nextIndex = index + offset;
  if (nextIndex >= 0 && nextIndex < previewLimit(target)) {
    location.hash = "review/" + target.value + "/" + (nextIndex+1);
  }
}

const vocabObserver = new MutationObserver(syncVocabularyDock);
vocabPrev.addEventListener("click",() => { if (vocabPreviewTarget) stepPreviewVocabulary(-1); });
vocabNext.addEventListener("click",() => {
  if (vocabPreviewTarget) stepPreviewVocabulary(1);
  else vocabularyFooterControl()?.click();
});

function beginVocabulary() {
  const view = vocabPreviewTarget;
  vocabObserver.observe(vocabRoot,{childList:true, subtree:true, attributes:true, attributeFilter:["disabled"]});
  disposeVocabulary = window.UnlockPreclassVocabulary.mount({
    root:vocabRoot, position:byId("p1-position"), saveStatus:byId("p1-status"),
    student:learner || {name:student?.student || "Developer Preview"}, unit:{book:lesson.book, number:lesson.unit, lesson:1},
    selection:{...vocabEntry, week:1, key:vocabKey, legacyKey:legacyVocabKey}, autoPlay:true, combined:true,
    preview:view ? {
      round:view.target.round, step:view.target.value, index:view.index, matching:previewMatching, reviewSize:trialReviewSize,
      onBoards(count) { view.index = Math.min(view.index,count-1); }
    } : undefined,
    download:{
      clear() {},
      show(footer) {
        const button = document.createElement("button");
        button.type = "button";
        setLabel(button,"Listening","进入听力");
        button.addEventListener("click",() => { location.hash = "listening"; });
        footer.replaceChildren(button);
      }
    }
  });
  syncVocabularyDock();
}

function tellComic(type,panel) {
  comic.contentWindow?.postMessage({type,panel},"*");
}

window.addEventListener("message",event => {
  if (event.source !== comic.contentWindow || event.data?.type !== "p1-comic-ready") return;
  comicReady = true;
  if (route !== "reading") return;
  if (comicPanel) tellComic("p1-comic-focus",comicPanel);
  comicPanel = null;
  renderActions();
});

function navigate(focus = false, reopen = false) {
  let request = location.hash.slice(1);
  if (recordingBusy()) {
    if (request !== currentRequest) history.pushState(history.state,"","#" + currentRequest);
    return;
  }
  const selected = previewSelection(request);
  let target = selected?.target.stage ??
    (surfaces.some(([id]) => id === request) || request === "reading-questions" ? request : "vocabulary");
  if (target === "speaking" && !canOpenSpeaking()) {
    request = target = "listening";
    history.replaceState(history.state,"","#listening");
  }
  if (!reopen && target === route && request === currentRequest) return;
  currentRequest = request;
  if (isVideoStage(route) && !isVideoStage(target)) video.pause();
  if (route === "speaking" && route !== target) recording.pause();
  if (route === "vocabulary") {
    vocabObserver.disconnect();
    disposeVocabulary?.();
  }
  if (route === "reading") tellComic("p1-comic-pause");

  route = target;
  vocabPreviewTarget = previewMode && target === "vocabulary"
    ? selected ?? {target:previewById.get("cards"),index:0} : null;
  if (selected) {
    if (selected.target.captions) watchPlayer.selectPreviewCaptions(selected.target.captions);
    if (selected.target.value === "comic") comicPanel = selected.index+1;
    if (questionIds[route] && selected.target.size) state.index[route] = selected.index;
  }
  const active = route === "reading-questions" ? "reading" : route;
  for (const tab of tabs) {
    if (tab.dataset.stage === active) tab.setAttribute("aria-current","step");
    else tab.removeAttribute("aria-current");
  }
  renderPractice(true);
  if (route === "vocabulary") beginVocabulary();
  if (route === "reading") {
    if (!comic.hasAttribute("src")) comic.src = "comic.html";
    else if (comicPanel && comicReady) {
      tellComic("p1-comic-focus",comicPanel);
      comicPanel = null;
    }
  }
  if (focus && items().length) focusPrompt();
}

function focusPrompt() {
  const heading = qScroll.querySelector("section:not([hidden]) .q-prompt");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
}

function goToIndex(index) {
  if (recordingBusy() || locked() || index < 0 || index >= items().length) return;
  state.index[route] = index;
  save();
  renderPractice(true);
  focusPrompt();
}

for (const link of exitLinks) {
  link.addEventListener("click",event => {
    if (recordingBusy()) event.preventDefault();
  });
}
for (const button of tabs) {
  button.addEventListener("click",() => {
    if (recordingBusy()) return;
    if (button.dataset.stage === "reading" && route === "reading-questions") location.hash = "reading";
    else location.hash = button.dataset.stage;
  });
}
const writingReference = byId("p1-writing-pane").querySelector(".p1-source-head a[data-comic-panel]");
if (writingReference) {
  const compactReference = writingReference.cloneNode(true);
  compactReference.classList.add("p1-writing-reference");
  setLabel(compactReference, "Review the Comic", "回看漫画");
  document.querySelector('[data-p1-question="writing"] .p1-recipient').append(compactReference);
}

for (const link of document.querySelectorAll("[data-comic-panel]")) {
  link.addEventListener("click",() => { comicPanel = Number(link.dataset.comicPanel); });
}
for (const chip of chips) chip.addEventListener("click",() => goToIndex(Number(chip.dataset.questionIndex)));
previous.addEventListener("click",() => goToIndex(selectedIndex()-1));
next.addEventListener("click",() => {
  if (next.disabled) return;
  if (route === "reading") {
    delete state.index["reading-questions"];
    save();
    location.hash = "reading-questions";
    return;
  }
  const transition = nextSection();
  if (transition) location.hash = transition[0];
  else goToIndex(selectedIndex()+1);
});

for (const pane of questionViews) {
  const id = pane.dataset.p1Question;
  if (!Object.hasOwn(correctOptions,id)) continue;
  pane.addEventListener("change", event => {
    if (id !== currentQuestion() || locked() || settled(id) || !event.target.matches('input[type="radio"]')) return;
    state.draftOptions[id] = Number(event.target.value);
    save();
    renderActions();
  });
}
for (const [group, fieldset] of Object.entries(pairFields)) {
  fieldset.addEventListener("change", event => {
    const control = event.target;
    if (currentQuestion() !== "reading-pair" || settled("reading-pair") || !control.matches('input[type="radio"]:checked')) return;
    state.pairs[group] = control.value;
    save();
    renderPairs();
    renderActions();
  });
}

submit.addEventListener("click", () => {
  const id = currentQuestion();
  if (!canSubmit(id)) return;
  let correct;
  if (id === "reading-pair") {
    state.pairs.checked = {first:state.pairs.first, second:state.pairs.second};
    correct = settled(id);
    byId("p1-pair-result").textContent = Object.entries(pairFields).map(([group, fieldset]) => {
      const name = fieldset.querySelector("legend").textContent;
      return state.pairs[group] === pairKeys[group] ? name + " matched." : "Choose another effect for " + name.toLowerCase() + ".";
    }).join(" ");
  } else {
    const answer = state.draftOptions[id];
    state.answers[id] = [...(state.answers[id] || []), answer];
    state.draftOptions[id] = null;
    correct = answer === correctOptions[id];
    const feedback = questionViews.find(section => section.dataset.p1Question === id).querySelector("[data-feedback]");
    feedback.textContent = correct ? "Correct." : settled(id) ? "The correct choice is marked." : "Try another answer.";
  }
  save();
  renderPractice();
  window.UnlockVocabularyPatch.feedback(correct);
  if (id === "reading-pair") {
    const retry = Object.keys(pairFields).find(group => state.pairs[group] !== pairKeys[group]);
    const focus = retry ? pairFields[retry].querySelector("input:checked") : next;
    focus?.focus({preventScroll:true});
  }
});

const form = byId("p1-writing-form");
const draft = byId("p1-draft");
draft.value = state.draft;
draft.addEventListener("input", () => {
  const wasSaved = settled("writing");
  state.draft = draft.value;
  writingSaveError = false;
  save();
  renderWriting();
  if (wasSaved !== settled("writing")) renderProgress();
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (!draft.value.trim()) {
    draft.focus();
    return;
  }
  const answer = draft.value;
  state.draft = answer;
  const completedAt = state.clip ? new Date().toISOString() : null;
  writingSaveError = !save({...state, writing:answer, completedAt});
  if (!writingSaveError) Object.assign(state, { writing:answer, completedAt });
  renderWriting();
  renderProgress();
  if (!finishWriting.hidden) finishWriting.focus({preventScroll:true});
});

async function loadClip(clip) {
  if (!clip) return;
  try {
    const url = clip.blob ? URL.createObjectURL(clip.blob) : await window.UnlockRecordings.url(clip.id);
    if (state.clip?.id !== clip.id) {
      if (clip.blob) URL.revokeObjectURL(url);
      return;
    }
    if (previewRecordingURL) URL.revokeObjectURL(previewRecordingURL);
    previewRecordingURL = clip.blob ? url : null;
    recording.src = url;
    recording.hidden = false;
    setLabel(recordButton,"Record Again","重新录音");
    recordStatus.textContent = previewMode ? "预览录音可在当前页面回听。" : "录音已保存在此浏览器。";
  } catch (error) {
    recordStatus.textContent = error.message;
  }
}

function protectRecording(event) {
  event.preventDefault();
  event.returnValue = true;
}

function cancelCapture() {
  recording.pause();
  if (!capture && !waitingForMic) return;
  recordingRequest++;
  waitingForMic = false;
  const session = capture;
  capture = null;
  session?.cancel();
  clearInterval(timerInterval);
  window.removeEventListener("beforeunload",protectRecording);
  recordStatus.textContent = "";
}

recordButton.addEventListener("click", async () => {
  if (route !== "speaking" || recordingBusy()) return;
  const version = ++recordingRequest;
  waitingForMic = true;
  window.addEventListener("beforeunload",protectRecording);
  video.pause();
  recording.pause();
  recordStatus.textContent = "正在等待麦克风授权。";
  renderProgress();
  renderActions();
  try {
    const session = await window.UnlockRecordings.begin({persist:!previewMode});
    if (version !== recordingRequest) {
      session.result.catch(() => {});
      session.cancel();
      return;
    }
    waitingForMic = false;
    capture = session;
    recordStatus.textContent = "";
    const updateTime = () => { timer.textContent = window.UnlockRecordings.timeText(performance.now()-session.startedAt); };
    updateTime();
    timerInterval = setInterval(updateTime,250);
    renderActions();
    stopButton.focus({preventScroll:true});
    const clip = await session.result;
    if (version !== recordingRequest) return;
    if (clip) {
      state.clip = clip;
      if (settled("writing")) state.completedAt = new Date().toISOString();
      const saved = save();
      await loadClip(clip);
      if (!saved) recordStatus.textContent = "已录音。此浏览器未保存录音入口，可先回听。";
    }
  } catch (error) {
    if (version === recordingRequest) recordStatus.textContent = error.message;
  } finally {
    if (version === recordingRequest) {
      capture = null;
      waitingForMic = false;
      savingClip = false;
      clearInterval(timerInterval);
      window.removeEventListener("beforeunload",protectRecording);
      renderPractice();
    }
  }
});
stopButton.addEventListener("click", () => {
  if (!capture) return;
  const session = capture;
  capture = null;
  savingClip = true;
  recordStatus.textContent = "正在保存录音。";
  clearInterval(timerInterval);
  renderActions();
  session.stop();
});

const watchPlayer = window.mountP1Watch({
  video, mode:byId("p1-caption-mode"), status:byId("p1-media-status"), saved:state.watch, preview:previewMode,
  update(watch) {state.watch = watch; save();},
  unlock() {renderPractice();}
});
window.addEventListener("hashchange", () => navigate(true));
window.addEventListener("pagehide", cancelCapture);
window.addEventListener("pageshow", event => {
  if (event.persisted) renderPractice();
});
navigate();
void loadClip(state.clip);
developer.mount({
  openOffline:offlinePreview,
  learnerPage:true,
  busy:recordingBusy,
  targets:() => previewTargets,
  prepareTarget:preparePreview,
  enter() {},
  open(value) {
    const hash = "#review/" + value;
    if (!previewMode) {
      history.replaceState(null,"",hash);
      location.reload();
    } else if (location.hash === hash) {
      navigate(true,true);
    } else {
      location.hash = hash;
    }
  },
  leave() {
    if (session?.role === "teacher") return;
    history.replaceState(null,"","#vocabulary");
    location.reload();
  }
});
previewJump?.addEventListener("click",() => byId("practice-developer-brand").click());

