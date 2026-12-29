"use strict";

(async () => {
const student = window.UnlockPracticeDeveloper.requireLearner();
if (!student) return;
const startingHash = location.hash;
const address = new URL(location.href);
const requestedStage = address.searchParams.get("stage");
const currentPrep = ["vocabulary", "podcast"].includes(requestedStage);
const panel = document.getElementById("exercise");
panel.addEventListener("load", event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.classList.contains("episode-portrait")) {
    image.hidden = false;
  }
}, true);
const vocabularyRoot = document.getElementById("speaking-vocabulary");
const chrome = window.UnlockPracticeChrome;
const ui = window.UnlockStudentUI;
const notice = document.getElementById("practice-notice");
function showNotice(message) {
  notice.hidden = !message;
  notice.textContent = message;
}
// The preparation template may still be returned by a worker with the old edition switch.
if (!currentPrep && address.pathname.endsWith("/practice/speaking.html")) {
  const bookmark = startingHash.slice(1);
  const stage = !requestedStage && ["vocabulary", "podcast"].includes(bookmark) ? bookmark : "questions";
  address.searchParams.delete("edition");
  address.searchParams.set("stage", stage);
  if (address.href !== location.href) location.replace(address.href);
  else showNotice("This speaking practice could not load. Reload the page to try again.");
  return;
}

const assignments = window.UnlockSpeakingAssignments;
const assignment = assignments.fromUrl(location.search);
const account = document.getElementById("practice-account");
account.innerHTML = chrome.identity(student);
const backHref = assignment?.back ?? "index.html";
const back = '<a href="' + backHref + '" class="ui-nav ui-back">' + ui.label("Back", "返回") + '</a>';
const heading = document.getElementById("speaking-assignment");
const headingTitle = assignment ? "Speaking H" + assignment.round : "Speaking";
const header = parts => chrome.assignmentHeader({ title: headingTitle, context: assignment?.context ?? "", back,
  stages: "", phase: "", meter: "", ...parts });

function showUnavailable(en, zh, reload = false) {
  heading.innerHTML = header({});
  notice.hidden = false;
  notice.innerHTML = ui.label(en, zh) +
    (reload ? ' <a class="ui-nav" href="' + assignment.href + '">' + ui.label("Try again", "重试") + '</a>' : '');
  document.querySelector('[data-action="identity"]').addEventListener("click", () => window.UnlockSession.signOut());
}

if (!assignment || !assignments.books(student).includes(assignment.book)) {
  showUnavailable("This exercise is unavailable.", "这份练习暂未开放。");
  return;
}
if (!assignment.ready) {
  showUnavailable("This speaking practice is in preparation.", "这份新版口语练习正在制作。");
  return;
}

let data;
try {
  const response = await fetch(assignment.data);
  if (!response.ok) throw new Error("Speaking exercise could not load");
  data = await response.json();
  if (data.assignmentId !== assignment.id) throw new Error("Wrong speaking exercise");
} catch {
  showUnavailable("The speaking practice could not load.", "暂时无法加载口语练习。", true);
  return;
}
const { lesson, media, episodeData } = data;
const { start: episodeStart, cues: episodeCues, reference } = window.UnlockPodcastOpenings.forEpisode(assignment.id, data.episodeCues);
const replayStart = reference ?? lesson.reference.start;
document.title = headingTitle + " | UNLOCK";
const sharedRecordings = window.UnlockRecordings;
const vocabulary = window.UnlockHomeworkVocabulary;
const studentAttemptStore = window.UnlockSpeakingAttempt.create(student, assignment.attemptId);
let attemptStore = studentAttemptStore;
let developerState = null;
const packageDownload = window.UnlockWorkPackage.downloadControl("button");
let attempt;
try {
  attempt = attemptStore.read();
  if (attemptStore.runId === null && !attempt.completedAt && !attempt.vocabulary?.done) {
    const previous = window.UnlockSpeakingAttempt.completedHomeworkVocabulary(student, assignment);
    if (previous) attempt = attemptStore.save(attempt, { vocabulary: previous });
  }
} catch {
  showNotice("Saved work is unavailable. Open this exercise in your usual browser with storage enabled.");
  return;
}
let vocabularyBank = null;
let vocabularyRequest = null;
let vocabularyView = null;
let vocabularyLoadFailed = false;
let submitting = false;

function vocabularyDone() {
  return Boolean(attempt.vocabulary?.done);
}
function isLocked() {
  return Boolean(attempt.completedAt);
}
function persist(changes) {
  if (isLocked()) return false;
  try {
    attempt = attemptStore.save(attempt, changes);
    return true;
  } catch (error) {
    showNotice(error instanceof DOMException ? "Your work could not be saved. Check browser storage and try again." : error.message);
    queueMicrotask(syncAttempt);
    return false;
  }
}
const readingPace=referencePace(lesson.readings,media.readings.map(item=>item.seconds));
const messagePace=referencePace(lesson.questions,media.miaSeconds??[]);
const messagePaceAdjustment=readingPace&&messagePace?Math.min(1.12,Math.max(0.88,readingPace/messagePace)):1;
const steps=document.getElementById("steps");
const programme=document.getElementById("programme");

const episodeDock = document.getElementById("listening-dock");
const episodeClip = episodeDock.querySelector("[data-listen-range]");
const { bind: bindPlayback, clock } = window.UnlockPracticePlayback;
let podcastPlayback, podcastDelivery;
let referenceOpen = false;
episodeClip.id = "episode-clip";
episodeClip.setAttribute("aria-label", "Podcast playback position 播客播放进度");
episodeDock.querySelector("[data-listen-play]").dataset.act = "episode-toggle";
episodeDock.querySelector("[data-listen-back]").dataset.act = "episode-back";
episodeDock.querySelector("[data-listen-label]").textContent = "BBC";
const episodeCheckpoints=episodeData.checkpoints;
const episodeDialog=document.getElementById("episode-checkpoint");
const checkpointTone = new Audio();
let episodeResumeAt=null;
const episodeSpeed = episodeDock.querySelector("[data-listen-speed]");
episodeSpeed.id = "episode-speed";

const episodeRates=[0.75,1,1.25];
const podcastWordPattern=/[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?(?:[a-zA-Z]+|%)?|[A-Za-z]+(?:[’'][A-Za-z]+)*(?:\.[A-Za-z]+)*/g;
let listening=readListeningState();
let storedPosition=Math.floor(listening.covered);
let episodeFrame=0;
const sentenceFollow = window.UnlockSentenceFollow;
const transcriptTiming = sentenceFollow.transcript(episodeCues, text => [...text.matchAll(podcastWordPattern)]);
let transcriptNodes = [];
let highlightSentence;
function readListeningState() {
  const fresh = { phase: "first", covered: episodeStart, answers: [], pending: null, speed: 1 };
  try {
    const saved = attemptStore.readPodcast();
    if (!saved || !["first", "second-ready", "second", "complete"].includes(saved.phase) ||
        !Number.isFinite(saved.covered) || saved.covered < 0 || saved.covered > episodeData.duration + 1) return fresh;
    const covered = Math.max(episodeStart, saved.covered);
    const speed = episodeRates.includes(saved.speed) ? saved.speed : 1;
    if (saved.phase === "first" || saved.phase === "second-ready") {
      return { ...fresh, phase: saved.phase, covered: saved.phase === "first" ? covered : episodeStart, speed };
    }
    const answers = Array.isArray(saved.answers) ? saved.answers.slice(0, episodeCheckpoints.length) : [];
    if (answers.some((answer, index) => answer !== episodeCheckpoints[index].answer) ||
        (saved.phase === "complete" && answers.length !== episodeCheckpoints.length)) {
      return { ...fresh, phase: "second-ready", speed };
    }
    const point = episodeCheckpoints[answers.length];
    const pending = saved.phase === "second" && point && saved.pending === answers.length ? answers.length : null;
    return { phase: saved.phase, covered: pending === null ? covered : point.at, answers, pending, speed };
  } catch {
    return fresh;
  }
}
function fullListens(){
  if(listening.phase==="complete")return 2;
  return listening.phase==="first"?0:1;
}
function podcastReady(){return listening.phase==="complete";}
function countingListen(){return listening.phase==="first"||listening.phase==="second";}
function saveListeningState() {
  storedPosition = Math.floor(listening.covered);
  if (isLocked()) return;
  try {
    attemptStore.savePodcast({ ...listening, covered: listening.covered <= episodeStart ? 0 : listening.covered });
  } catch {
    showNotice("Listening progress could not be saved. Check browser storage and try again.");
  }
}
function measureEpisode(){
  if(!countingListen()||programme.seeking)return;
  // A pass only counts when the played ranges cover the entire recording.
  // The saved prefix also accounts for audio heard before reloading this tab.
  const heard=programme.played;
  const limit=listening.pending===null?(Number.isFinite(programme.duration)?programme.duration:episodeData.duration):episodeCheckpoints[listening.pending].at;
  for(let i=0;i<heard.length;i++){
    if(heard.start(i)>listening.covered+0.18)break;
    listening.covered=Math.max(listening.covered,Math.min(limit,heard.end(i)));
  }
  if(Math.floor(listening.covered)>storedPosition)saveListeningState();
}
function paintEpisodeTranscript() {
  if (number !== 0 || !highlightSentence) return;
  highlightSentence(transcriptNodes, sentenceFollow.at(transcriptTiming.timeline, programme.currentTime));
}
function episodeTick(){
  if(checkEpisodeMoment())return;
  paintEpisodeTranscript();
  if(number===0&&!programme.paused)episodeFrame=requestAnimationFrame(episodeTick);
}
function pauseEpisodeFrame(){
  cancelAnimationFrame(episodeFrame);
  episodeFrame=0;
}
function playerVisible() {
  return number === 0 || (number > 0 && referenceOpen);
}

function paintEpisodeControls() {
  episodeDock.hidden = !playerVisible();
  document.querySelector('[data-act="show-podcast"]').setAttribute("aria-expanded", String(referenceOpen));
  podcastPlayback?.render();
  if (number === 0 && listening.phase === "second") {
    sayStatus("Quick checks " + listening.answers.length + " / " + episodeCheckpoints.length);
  }
}

function applyEpisodeSpeed() {
  podcastPlayback.setSpeed(listening.speed);
}

function renderEpisodeCheckpoint(){
  if(listening.pending===null||episodeDialog.open)return;
  const checkpoint=episodeCheckpoints[listening.pending];
  const numberLabel=(listening.pending+1)+" / "+episodeCheckpoints.length;
  const options=checkpoint.options.map((label,index)=>
    '<button type="button" class="checkpoint-option" data-episode-choice="'+index+'">'+
    '<span class="checkpoint-letter" aria-hidden="true">'+String.fromCharCode(65+index)+'</span>'+
    '<span class="checkpoint-option-text"><span lang="en">'+esc(label)+'</span>'+
    '<span class="checkpoint-option-zh" lang="zh-Hans">'+esc(checkpoint.optionsZh[index])+'</span></span></button>').join("");
  episodeDialog.innerHTML='<div class="checkpoint-heading"><p class="checkpoint-count">Quick check <span lang="zh-Hans">随听检查</span> '+numberLabel+'</p>'+
    '</div><h2 id="episode-checkpoint-title" tabindex="-1"><span lang="en">'+esc(checkpoint.prompt)+'</span>'+
    '<span class="checkpoint-question-zh" lang="zh-Hans">'+esc(checkpoint.promptZh)+'</span></h2>'+
    '<p id="episode-checkpoint-help"><span lang="en">Choose the correct answer to keep listening.</span>'+
    '<span lang="zh-Hans">选对后继续播放。</span></p>'+
    '<div class="checkpoint-options">'+options+'</div>'+
    '<div id="episode-checkpoint-feedback" class="vocab-a11y" role="status" aria-live="polite"></div>';
  episodeDialog.showModal();
  document.getElementById("episode-checkpoint-title").focus();
}
function showCheckpointFeedback(choice,result){
  episodeDialog.querySelector("[data-result]")?.removeAttribute("data-result");
  episodeDialog.querySelector('[data-episode-choice="'+choice+'"]').dataset.result=result;
  const status=document.getElementById("episode-checkpoint-feedback");
  status.innerHTML=result==="correct"
    ?'<span lang="en">Correct.</span><span lang="zh-Hans">答对了，继续播放。</span>'
    :'<span lang="en">Try again.</span><span lang="zh-Hans">再试一次。</span>';
  checkpointTone.pause();
  checkpointTone.src=episodeData.checkpointSounds[result];
  checkpointTone.play().catch(()=>{});
}
function openNextCheckpoint(){
  if(number!==0||listening.phase!=="second"||listening.pending!==null)return false;
  const index=listening.answers.length;
  const checkpoint=episodeCheckpoints[index];
  if(!checkpoint||programme.currentTime<checkpoint.at||programme.seeking)return false;
  measureEpisode();
  listening.pending=index;
  listening.covered=Math.min(listening.covered,checkpoint.at);
  saveListeningState();
  programme.pause();
  programme.currentTime=checkpoint.at;
  pauseEpisodeFrame();
  paintEpisodeControls();
  paintEpisodeTranscript();
  renderEpisodeCheckpoint();
  return true;
}
function checkEpisodeMoment(){
  return !programme.paused&&openNextCheckpoint();
}
function answerEpisodeCheckpoint(choice){
  if(!episodeDialog.open||listening.pending===null||!Number.isInteger(choice)||choice<0||choice>3)return;
  const point=episodeCheckpoints[listening.pending];
  const isCorrect=choice===point.answer;
  showCheckpointFeedback(choice,isCorrect?"correct":"incorrect");
  if(!isCorrect)return;
  episodeDialog.querySelectorAll("button").forEach(button=>{button.disabled=true;});
  listening.answers.push(choice);
  listening.pending=null;
  saveListeningState();
  window.setTimeout(()=>{
    if(!episodeDialog.open||number!==0)return;
    episodeDialog.close();
    paintEpisodeControls();
    playEpisode();
  },760);
}
function clearEpisodeError() {
  podcastPlayback.clearError();
}
function episodeError(copy) {
  podcastPlayback.reportError(copy);
}
function playEpisode() {
  podcastPlayback.play();
}

function beginSecondListen(){
  if(number!==0||listening.phase!=="second-ready")return;
  listening.phase="second";
  listening.covered=episodeStart;
  listening.answers=[];
  listening.pending=null;
  saveListeningState();
  // Reloading the media resets its played ranges for the second pass.
  episodeResumeAt=null;
  programme.avPrior=[];
  programme.load();
  render(true);
  playEpisode();
}
function finishEpisode(){
  if(number!==0||!countingListen()||!programme.ended||!Number.isFinite(programme.duration))return;
  if(listening.pending!==null||openNextCheckpoint())return;
  measureEpisode();
  if(listening.covered<programme.duration-0.28){
    programme.currentTime=listening.covered;
    episodeError("Resume playback to finish this listen.");
    paintEpisodeControls();
    return;
  }
  listening.phase=listening.phase==="first"?"second-ready":"complete";
  listening.covered=episodeStart;
  saveListeningState();
  render();
  document.querySelector(listening.phase==="second-ready"
    ?"[data-act=episode-second]":".composer [data-go='1']")?.focus();
}
function setupEpisodeMedia() {
  podcastPlayback = bindPlayback(episodeDock, programme, {
    startAt: () => episodeStart,
    durationHint: episodeData.duration,
    policy: () => ({
      locked: !playerVisible() || Boolean(recorder) ||
        (number === 0 && (listening.phase === "second-ready" || listening.pending !== null || episodeDialog.open)),
      seekLimit: number === 0 && countingListen() ? listening.covered : undefined,
      rewindDisabled: programme.currentTime - episodeStart < 0.25,
      replayAtEnd: podcastReady()
    }),
    onSpeed: rate => {
      if (episodeRates.includes(rate)) {
        listening.speed = rate;
        saveListeningState();
      }
    }
  });
  applyEpisodeSpeed();
  saveListeningState();
  episodeDialog.addEventListener("cancel",event=>event.preventDefault());
  programme.addEventListener("loadedmetadata",()=>{
    applyEpisodeSpeed();
    const savedTime = countingListen()
      ? (listening.pending === null ? listening.covered : episodeCheckpoints[listening.pending].at)
      : episodeStart;
    const resume = Math.max(episodeStart, episodeResumeAt ?? savedTime);
    episodeResumeAt = null;
    if (resume > 0) programme.currentTime = Math.min(resume, programme.duration);
    paintEpisodeTranscript();
  });
  programme.addEventListener("seeking",()=>{
    if (programme.currentTime < episodeStart) programme.currentTime = episodeStart;
    else if (countingListen() && programme.currentTime > listening.covered + 0.18) programme.currentTime = listening.covered;
  });
  programme.addEventListener("seeked",()=>{
    paintEpisodeTranscript();
  });
  programme.addEventListener("play",()=>{
    if(number!==0)return;
    if(listening.phase==="second-ready"||listening.pending!==null||episodeDialog.open){programme.pause();return;}
    pauseEpisodeFrame();
    episodeTick();
  });
  programme.addEventListener("pause",()=>{
    pauseEpisodeFrame();
    measureEpisode();
    paintEpisodeTranscript();
  });
  programme.addEventListener("timeupdate",()=>{
    if(number!==0)return;
    if(checkEpisodeMoment())return;
    measureEpisode();
    paintEpisodeTranscript();
  });
  programme.addEventListener("ended",finishEpisode);
}
function episodeText(index) {
  return transcriptTiming.rows[index].map(({ text, id }) => id === null ? esc(text)
    : '<span class="playback-sentence" data-sentence="' + id + '">' + esc(text) + '</span>').join("");
}
function podcastPage(){
  const chinese=listening.phase==="second"||podcastReady();
  const roundName=podcastReady()?"Listens complete":chinese?"Second listen":"First listen";
  const help=podcastReady()?"You can now open the speaking questions.":chinese
    ?"Follow the English and Chinese. Answer the quick checks as you listen."
    :"Follow the English as you listen.";
  let previousTurn=-1;
  const lines=episodeCues.map((cue,index)=>{
    const sentence='<div class="episode-sentence" data-episode-sentence="'+index+'"><p lang="en">'+
      episodeText(index)+'</p>'+(chinese?'<p class="episode-translation" lang="zh-Hans">'+esc(cue.zh)+'</p>':"")+'</div>';
    if(cue.turn===previousTurn)return sentence;
    const ending=previousTurn===-1?"":"</div></section>";
    previousTurn=cue.turn;
    const tone=episodeData.speakerTones[cue.speaker];
    const toneAttribute=tone?' data-bubble-tone="'+esc(tone)+'"':"";
    const bubbleClass=tone?' class="speaker-bubble"':"";
    const portrait = episodeData.avatars[cue.speaker];
    const initials = cue.speaker.split(/\s+/).filter(Boolean).slice(0, 2).map(name => name[0].toUpperCase()).join("");
    const picture = portrait ? '<img class="episode-portrait" src="' + esc(portrait) + '" alt="" decoding="async" hidden>' : "";
    const avatar = '<span class="episode-avatar episode-initials" aria-hidden="true">' + esc(initials) + picture + "</span>";
    return ending+'<section class="episode-turn"'+toneAttribute+'><div class="episode-speaker">'+
      avatar+
      '<span>'+esc(cue.speaker)+'</span></div><div'+bubbleClass+'>'+sentence;
  }).join("")+"</div></section>";
  let next = enterQuestions("Start Q1");
  let status=podcastReady()?"Two listens and five quick checks complete.":"Listen twice to open the speaking questions.";
  if(listening.phase==="second-ready"){
    next = action("Second listen", "episode-second", "primary");
    status="First listen complete. Start the second listen with Chinese.";
  }
  return title("Podcast",help,roundName)+
    '<div class="content episode-transcript" id="episode-transcript" tabindex="0" aria-label="Podcast transcript">'+
    '<h3>'+esc(episodeData.title)+'</h3>'+
    '<p class="attribution">'+esc(episodeData.attribution)+'</p>'+
    '<div class="episode-lines">'+lines+'</div></div>'+footer(status,next);
}
function updateAssignmentStatus() {
  let stats;
  if (isLocked()) {
    stats = { status: "complete" };
  } else if (number === 0) {
    stats = { now: fullListens(), max: 2, unit: "listens" };
  } else if (number < 0) {
    stats = vocabularyBank ? {
      ...vocabulary.meter(vocabularyBank, vocabulary.progress(vocabularyBank, attempt.vocabulary)), unit: "words"
    } : {};
  } else {
    const questions = Array.from({ length: 15 }, (_, index) => index + 1);
    stats = { now: questions.filter(questionComplete).length, max: questions.length, unit: "questions" };
  }
  const meter = document.getElementById("work-progress");
  const content = chrome.stageProgress(stats);
  if (meter.innerHTML !== content) meter.innerHTML = content;
}

function renderEpisodeLayout() {
  const inVocabulary = number < 0;
  const briefing = number > 0 && (number <= 5 ? !readBriefSeen : isChatQuestion(number) && !chat.opened);
  const operations = document.getElementById("practice-operations");
  const composer = panel.querySelector(":scope > .composer");
  const busy = Boolean(recorder || submitting);
  if (!inVocabulary || !vocabularyView) {
    operations.innerHTML = number > 0 && !briefing ? chrome.steps(
      chrome.step(ui.label("Previous", "上一题"), ' data-go="' + (number - 1) + '"', number > 1 && !busy),
      chrome.step(ui.label("Next", "下一题"), ' data-go="' + (number + 1) + '"', number < 15 && !busy)
    ) : "";
    if (composer && !inVocabulary) {
      if (number === 0 || briefing) operations.append(composer);
      else composer.classList.add("question-response-controls");
    }
    if (number === 15) operations.insertAdjacentHTML("beforeend", '<div id="speaking-final-action" hidden></div>');
  }
  document.getElementById("practice-docks").hidden = inVocabulary && !vocabularyView;

  const workArea = document.getElementById("work-area");
  workArea.hidden = inVocabulary;
  vocabularyRoot.hidden = !inVocabulary;
  workArea.dataset.panel = number === 0 ? "podcast" : briefing ? "briefing" : "questions";
  document.getElementById("context-side").hidden = number <= 0 || briefing;
  panel.classList.toggle("stage-briefing", briefing);
  panel.classList.toggle("stage-chat", !briefing && isChatQuestion(number));
  if (number === 0) {
    transcriptNodes = transcriptTiming.timeline.map(() => []);
    for (const node of panel.querySelectorAll("[data-sentence]")) transcriptNodes[Number(node.dataset.sentence)].push(node);
    highlightSentence = sentenceFollow.highlighter(document.getElementById("episode-transcript"));
  } else {
    transcriptNodes = [];
    highlightSentence = null;
  }
  paintEpisodeControls();
  paintEpisodeTranscript();
  updateAssignmentStatus();
  if (number === 0) renderEpisodeCheckpoint();
}
function savedClips(items) {
  return new Map(Object.entries(items).map(([q, clip]) => [Number(q), clip]));
}

let drafts = savedClips(attempt.drafts);
let recordings = savedClips(attempt.clips);
const tracks = new Map();
let chat = { opened: attempt.chatOpened, plays: savedClips(attempt.plays) };
let readBriefSeen = attempt.readBriefSeen;
let notes = attempt.notes;
let number = parseLocation();
let recorder = null;
let player = null;
let animation = 0;
let lastQuestionNumber = Math.max(1, number, attempt.question ?? 1);
let prepUntil = 0;
let prepared = false;

document.getElementById("meeting-description").textContent = lesson.decision;
document.getElementById("decision-heading").textContent = lesson.decisionHeading;
document.getElementById("episode-name").textContent = episodeData.title;
document.getElementById("replay-podcast-evidence").innerHTML = ui.label(...lesson.reference.label);
heading.innerHTML = header({
  stages: chrome.stageTabs("", "stages"),
  phase: "",
  meter: "",
  actions: '<div class="final-actions" id="speaking-download" hidden></div>'
});

function practiceAvailable() {
  return Boolean(developerState) || isLocked() || (vocabularyDone() && podcastReady());
}
function syncPracticeLocation() {
  const hash = number < 0 ? "#vocabulary" : number === 0 ? "#podcast" : "#q" + number;
  if (currentPrep && number <= 0) {
    const destination = new URL(location.href);
    destination.searchParams.delete("edition");
    destination.searchParams.set("stage", number < 0 ? "vocabulary" : "podcast");
    destination.hash = hash;
    if (destination.href !== location.href) history.replaceState(history.state, "", destination);
  } else if (location.hash !== hash) history.replaceState(null, "", hash);
}

function ensurePodCastSource() {
  if (podcastDelivery)return;
  podcastDelivery=UnlockAV.audio(programme,episodeDock,podcastPlayback,{
    limit:()=>number===0&&countingListen()?listening.covered:Infinity,
    locked:()=>!playerVisible()||Boolean(recorder)||episodeDialog.open||listening.pending!==null||listening.phase==="second-ready",
    beforeSwitch:()=>{if(number===0)measureEpisode()},
    resume:pos=>{if(pos>0)episodeResumeAt=countingListen()?Math.min(listening.covered,pos):pos}
  });
  podcastDelivery.reset(media.programme,async fresh=>{
    const bytes=await UnlockAV.download(media.programme,8500,fresh?"reload":"default");
    if(bytes.byteLength<32000)throw Error("Incomplete podcast");
    return new Blob([bytes],{type:"audio/mpeg"});
  });
}

function openVocabularyBank() {
  if (!vocabularyRequest) {
    const meta = { book: assignment.book, unit: assignment.unit };
    const revision = vocabulary.versionFor(meta, assignment.code, { homeworkVocabulary: attempt.vocabulary });
    vocabularyRequest = vocabulary.load(meta, assignment.code, revision).then(bank => {
      vocabularyBank = bank;
      vocabularyLoadFailed = false;
      return bank;
    }).catch(error => {
      vocabularyRequest = null;
      vocabularyLoadFailed = true;
      throw error;
    });
  }
  return vocabularyRequest;
}

function renderVocabulary() {
  if (vocabularyView) return;
  if (!vocabularyBank) {
    vocabularyRoot.innerHTML = '<div class="hw-vocab-scroll"><header class="hw-vocab-heading">' +
      '<h2 tabindex="-1" data-hw-heading>' + ui.label("Vocabulary", "词汇学练") + '</h2></header>' +
      '<p role="status">' + (vocabularyLoadFailed ? "Vocabulary could not load." : "Loading the word list…") +
      '</p>' + (vocabularyLoadFailed ? action("Try again", "vocabulary-retry", "primary") : "") + '</div>';
    if (!vocabularyLoadFailed) openVocabularyBank().then(() => {
      if (number < 0) render();
    }, () => {
      if (number < 0) render();
    });
    return;
  }
  vocabularyView = vocabulary.mount(vocabularyRoot, {
    bank: vocabularyBank,
    read: () => vocabulary.progress(vocabularyBank, attempt.vocabulary),
    save: progress => {
      const saved = persist({ vocabulary: progress });
      if (saved) {
        renderNav();
        updateAssignmentStatus();
      }
      return saved;
    },
    onFinish: () => move(0),
    readonly: vocabularyDone(),
    completed: vocabularyDone(),
    finishLabel: ["Go to Podcast", "进入播客"],
    operations: document.getElementById("practice-operations")
  });
}

function renderDownloads() {
  const root = document.getElementById("speaking-download");
  if (!isLocked()) {
    root.hidden = true;
    return;
  }
  root.hidden = false;
  if (!vocabularyBank && !vocabularyLoadFailed && attempt.vocabulary?.bankId) {
    openVocabularyBank().then(renderDownloads, renderDownloads);
    return;
  }
  const snapshot = attempt;
  const identity = developerState ? { ...student, name: "Developer Preview" } : student;
  packageDownload.show(root, snapshot.completedAt, () => {
    const evidence = window.UnlockSpeakingEvidence.transcript(data, episodeCues, replayStart);
    return window.UnlockSpeakingReport.prepare({ student: identity, assignment, lesson,
      bank: vocabularyBank, attempt: snapshot, evidence });
  });
}

function syncAttempt(podcastChanged = false) {
  if (developerState) return;
  if (podcastChanged) {
    const latest = readListeningState();
    if (latest.phase !== listening.phase || latest.answers.length > listening.answers.length) {
      programme.pause();
      episodeDialog.close();
      listening = latest;
      if (number === 0) {
        if (Number.isFinite(programme.duration)) programme.currentTime = listening.covered;
        applyEpisodeSpeed();
        render();
      }
    }
    return;
  }
  let latest;
  try {
    latest = attemptStore.read();
  } catch {
    showNotice("Saved work could not be read. Reload the page and try again.");
    return;
  }
  if (latest.revision === attempt.revision && latest.completedAt === attempt.completedAt) return;
  if (recorder?.handle) recorder.handle.cancel();
  window.removeEventListener("beforeunload", preventRecordingLoss);
  recorder = null;
  stopVoice();
  replaceAttempt(latest);
  number = parseLocation();
  syncPracticeLocation();
  render();
}
function replaceAttempt(next) {
  for (const key of tracks.keys()) {
    if (/^(saved|draft)\d+$/.test(key)) replaceTrack(key);
  }
  vocabularyView?.dispose();
  vocabularyView = null;
  attempt = next;
  drafts = savedClips(attempt.drafts);
  recordings = savedClips(attempt.clips);
  chat = { opened: attempt.chatOpened, plays: savedClips(attempt.plays) };
  readBriefSeen = attempt.readBriefSeen;
  notes = attempt.notes;
}

function parseLocation() {
  if (!developerState && !vocabularyDone() && !isLocked()) return -1;
  const hash = location.hash;
  if (currentPrep && !developerState) {
    const stage = new URLSearchParams(location.search).get("stage");
    return stage === "vocabulary" ? -1 : 0;
  }
  if (hash === "#vocabulary") return -1;
  if (!practiceAvailable() || hash === "#podcast") return 0;
  const key = /^#q(1[0-5]|[1-9])$/.exec(hash);
  return key ? Number(key[1]) : attempt.question || 1;
}
function wordAt(q,index){return lesson.readings[q-1].prompt.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)[index];}
function esc(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);}
const controlLabels = new Map([
  ["Try again", "重试"], ["Record again", "重录"], ["Record a reply", "录制回复"],
  ["Record reading", "录制朗读"], ["Record speech", "录制发言"], ["Stop recording", "结束录音"],
  ["Send", "发送"], ["Save speech", "保存发言"], ["Save reading", "保存朗读"],
  ["Submit", "提交"], ["Download recording", "下载录音"], ["Open chat", "打开对话"],
  ["Second listen", "开始第二遍"],
  ["Start preparation", "开始准备"], ["End preparation", "结束准备"], ["Prepare again", "重新准备"],
  ["Listen to the paragraph", "听范读"]
]);

function controlCopy(text) {
  const chinese = controlLabels.get(text) ?? (/^(?:Open|Start) Q\d+$/.test(text) ? "进入第 " + text.split("Q")[1] + " 题" : "");
  return chinese ? ui.label(text, chinese) : esc(text);
}

function action(text, key, variant = "", disabled = false) {
  const style = variant === "primary" ? " ui-primary" : variant ? " " + variant : " secondary";
  return '<button type="button" class="button ui-action' + style + '" data-act="' + key + '"' +
    (disabled ? ' disabled' : '') + '>' + controlCopy(text) + '</button>';
}

function questionChip(q) {
  const answered = recordings.has(q) || (q >= 11 && q <= 14 && notes[q - 11].trim());
  return '<button type="button" class="question-chip' + (answered ? ' done' : '') + '" data-go="' + q + '"' +
    ' aria-label="Question ' + q + ' 第 ' + q + ' 题"' + (q === number ? ' aria-current="step"' : '') +
    (submitting || recorder ? ' disabled' : '') + '>' + q + '</button>';
}

function enterQuestions(text) {
  return '<button type="button" class="button ui-action ui-primary" data-go="1"' +
    (practiceAvailable() ? '' : ' disabled') + '>' + controlCopy(text) + '</button>';
}
function audioButton(text, key, variant = "") {
  const reference = variant === "listen";
  return '<button type="button" class="' + (reference ? "button ui-action ui-primary listen" : "voice-play") +
    '" data-play="' + key + '" data-label="' + text + '" aria-pressed="false">' +
    (reference ? controlCopy(text) : esc(text)) + '</button>';
}
function title(label, help, count = "") {
  return '<header class="question-meta panel-head"><div><h2 id="step-title" tabindex="-1">' + label +
    '</h2><p>' + help + '</p></div><span class="phase">' + count + '</span></header>';
}
function qCount(){return 'Q'+number+' of 15';}
function sayStatus(copy){
  const target=document.getElementById("status");
  if(target&&target.textContent!==copy)target.textContent=copy;
}
function footer(copy,buttons){
  return '<div class="composer"><p class="status" id="status" role="status">'+copy+'</p><div class="actions">'+buttons+'</div></div>';
}
function readAloudRate(){
  const { book } = assignment;
  return book===1||book===2?0.9:1;
}

function referencePace(messages,durations){
  let words=0,seconds=0;
  messages.forEach((message,index)=>{
    const duration=durations[index];
    if(!Number.isFinite(duration)||duration<=0)return;
    words+=message.prompt.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)?.length??0;
    seconds+=duration;
  });
  return seconds?words/seconds:0;
}

function completeMiaPlay(q) {
  const plays = chat.plays.get(q) || 0;
  if (plays >= 2) return;
  if (!isLocked() && !persist({ plays: { ...attempt.plays, [q]: plays + 1 } })) return;
  chat.plays.set(q, plays + 1);
  const bubble = panel.querySelector('[data-mia="' + q + '"]');
  if (!bubble) return;
  bubble.querySelector("[data-mia-plays]").textContent = (plays + 1) + " / 2 plays";
  if (plays === 1) {
    const thread = document.getElementById("thread");
    const wasAtBottom = thread && thread.scrollHeight - thread.scrollTop - thread.clientHeight < 30;
    bubble.querySelector("[data-mia-translation]").hidden = false;
    if (wasAtBottom && number === q) thread.scrollTop = thread.scrollHeight;
  }
}
function makeTrack(key, source, seconds, rate = 1) {
  const audio = new Audio();
  audio.preload = "metadata";
  const info = { audio, seconds: seconds || 0, ready: null };
  if (typeof source === "string") audio.src = source;
  else {
    info.ready = source.then(url => {
      audio.src = url;
      return true;
    }, () => false);
  }
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  tracks.set(key, info);
  audio.addEventListener("loadedmetadata", () => {
    if (!info.seconds && Number.isFinite(audio.duration)) info.seconds = audio.duration;
    paintPlayers();
  });
  audio.addEventListener("ended", () => {
    if (player?.key !== key || player.audio !== audio) return;
    if (player.until === null && key.startsWith("mia")) completeMiaPlay(Number(key.slice(3)));
    stopVoice();
  });
  return info;
}
function getTrack(key) {
  if (tracks.has(key)) return tracks.get(key);
  if (key.startsWith("mia")) {
    const i = Number(key.slice(3)) - 6;
    return makeTrack(key, media.mia[i], media.miaSeconds?.[i], readAloudRate() * messagePaceAdjustment);
  }
  if (key.startsWith("reading")) {
    const item = media.readings[Number(key.slice(7)) - 1];
    if (item?.audio) return makeTrack(key, item.audio, item.seconds, readAloudRate());
  }
  const wordKey = /^word(\d+)-(\d+)$/.exec(key);
  if (wordKey) {
    const text = wordAt(Number(wordKey[1]), Number(wordKey[2])).toLowerCase();
    const clip = media.wordClips?.[text];
    if (clip) return makeTrack(key, clip.audio, clip.seconds, readAloudRate());
  }
  const match = /^(draft|saved)(\d+)$/.exec(key);
  if (match) {
    const clips = match[1] === "draft" ? drafts : recordings;
    const clip = clips.get(Number(match[2]));
    if (clip) return makeTrack(key, sharedRecordings.url(clip.id), clip.durationMs / 1000);
  }
  return null;
}
function voiceBar(key){
  const track=getTrack(key);
  return '<div class="voice-bar" data-voice="'+key+'">'+audioButton("Play",key)+
    '<progress max="1" value="0" aria-label="Playback progress"></progress><time>'+clock(track?.seconds||0)+'</time></div>';
}

function renderNav() {
  const stages = document.getElementById("stages");
  const locked = Boolean(recorder || submitting || vocabularyView?.busy());
  function button(english, chinese, q, current, available) {
    return chrome.stageTab(english, chinese, ' data-go="' + q + '"' + (available && !locked ? "" : " disabled"), current);
  }
  stages.innerHTML = button("Vocabulary", "词汇学练", -1, number < 0, true) +
    button("Podcast", "播客", 0, number === 0, Boolean(developerState) || vocabularyDone() || isLocked()) +
    button("Questions", "学科题", lastQuestionNumber, number > 0, practiceAvailable());
  document.getElementById("steps-rail").hidden = number <= 0;
  steps.innerHTML = number <= 0 ? "" : Array.from({ length: 15 }, (_, i) => questionChip(i + 1)).join("");
}
function words(prompt,q){
  let result="",end=0,index=0;
  for(const match of prompt.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)){
    result+=esc(prompt.slice(end,match.index));
    const word=esc(match[0]);
    result+='<button type="button" class="word" data-word="'+index+'" data-read="'+q+'" aria-label="Hear '+word+'">'+word+'</button>';
    index++;
    end=match.index+match[0].length;
  }
  return result+esc(prompt.slice(end));
}
function priorReadings(){
  if(number<2)return "";
  const sections=lesson.readings.slice(0,number-1).map(item=>'<p><strong>'+esc(item.title)+'</strong> '+esc(item.prompt)+'</p>').join("");
  return '<details class="prior"><summary>Read the earlier story</summary>'+sections+'</details>';
}
function readingPage(){
  const section=lesson.readings[number-1];
  const saved=recordings.has(number);
  const draft=drafts.has(number);
  return title("Listen and read aloud","Play the paragraph or tap a word, then record yourself reading the paragraph.",qCount())+
    '<div class="content"><article class="reading"><h3>'+esc(section.title)+'</h3>'+
    audioButton("Listen to the paragraph","reading"+number,"listen")+'<p class="paragraph">'+words(section.prompt,number)+'</p>'+
    (saved?'<p class="translation" lang="zh-Hans" data-translation>'+esc(section.translation)+'</p>':'')+'</article>'+
    (saved&&!draft?'<div class="reading-rec">'+voiceBar("saved"+number)+'</div>':'')+priorReadings()+'</div>'+
    '<div class="composer" id="composer"></div>';
}
function isChatQuestion(q){
  return q>=6&&q<=10;
}

function chatAvatar(person){
  return '<img class="chat-avatar" alt="" src="'+lesson.chatAvatars[person]+'">';
}

function readingIntro(){
  return '<div class="content"><div class="brief-card read-aloud-brief"><h2 id="step-title" tabindex="-1">Before you read aloud</h2>'+
    '<p class="brief-setting">'+esc(lesson.readAloudBrief.setting)+'</p>'+
    '<div class="brief-details"><div><h3>Follow the story</h3><p>'+esc(lesson.readAloudBrief.story)+'</p></div>'+
    '<div><h3>What you will do</h3><p>Listen to the model reading, then record each passage in English. The story prepares you for the voice conversation after Q5.</p></div></div>'+
    '</div></div>'+footer("",action("Start Q"+number,"open-reading","primary"));
}

function chatIntro(){
  return '<div class="content"><div class="brief-card"><h2 id="step-title" tabindex="-1">'+esc(lesson.chatBrief.title)+'</h2>'+
    '<p class="brief-setting">'+esc(lesson.setting)+'</p>'+
    '<div class="brief-cast"><div class="brief-person">'+chatAvatar("mia")+
    '<div><strong>'+esc(lesson.partner.name)+'</strong><span>'+esc(lesson.partner.role)+'</span></div></div>'+
    '<div class="brief-person">'+chatAvatar("alex")+'<div><strong>'+esc(lesson.learnerName)+'</strong><span>You</span></div></div></div>'+
    '<div class="brief-details"><div><h3>Your role</h3><p>'+esc(lesson.role)+'</p></div>'+
    '<div><h3>'+esc(lesson.decisionHeading)+'</h3><p>'+esc(lesson.decision)+'</p></div>'+
    '<div><h3>Why '+esc(lesson.partner.name)+' is messaging you</h3><p>'+esc(lesson.chatBrief.reason)+' Listen to five voice messages and reply to each in one to three English sentences.</p></div></div>'+
    '</div></div>'+footer("",action("Open chat","open-chat","primary"));
}

function mia(q){
  const message=lesson.questions[q-6];
  const plays=chat.plays.get(q)||0;
  return '<article class="voice-row them" data-mia="'+q+'">'+chatAvatar("mia")+
    '<div class="bubble"><div class="bubble-meta"><strong>'+esc(lesson.partner.name)+'</strong><span>Q'+q+'</span></div>'+
    '<div class="bubble-audio">'+voiceBar("mia"+q)+'<span class="listen-count" data-mia-plays>'+plays+' / 2 plays</span></div>'+
    '<p>'+esc(message.prompt)+'</p>'+
    '<p class="chat-translation" lang="zh-Hans" data-mia-translation'+(plays<2?' hidden':'')+'>'+esc(message.translation)+'</p></div></article>';
}
function reply(q,draft=false){
  const key=(draft?"draft":"saved")+q;
  const busy=Boolean(recorder);
  const hasSaved=recordings.has(q);
  const label=draft?(hasSaved?"Replacement draft":"Voice draft"):(recordings.get(q).updated?"Updated":"Sent");
  const buttons=isLocked()?"":draft
    ?action("Record again","record","",busy)+action("Send","save","primary",busy)
    :drafts.has(q)||recorder?.question===q?"":action("Record again","record","edit-reply",busy);
  return '<article class="voice-row me'+(draft?' draft':'')+'" data-reply-question="'+q+'" '+
    (draft?'data-draft':'data-sent')+'="'+q+'">'+chatAvatar("alex")+
    '<div class="bubble"><div class="bubble-meta"><strong>'+esc(lesson.learnerName)+'</strong><span>Q'+q+'</span><span>'+label+'</span></div>'+
    '<div class="bubble-audio">'+voiceBar(key)+(draft?"":buttons)+'</div>'+
    (draft?'<div class="actions">'+buttons+'</div>':"")+'</div></article>';
}
function activeRecordingBubble(){
  return '<article class="voice-row me draft" data-recording>'+chatAvatar("alex")+
    '<div class="bubble"><div class="bubble-meta"><strong>'+esc(lesson.learnerName)+'</strong><span>Q'+recorder.question+
    '</span><span id="recordingBubble">Recording voice message</span></div><time class="clock" id="recordingClock">0:00</time></div></article>';
}
function chatPage(){
  if(!chat.opened)return chatIntro();
  let thread="";
  for(let q=6;q<=number;q++){
    thread+=mia(q);
    if(recordings.has(q))thread+=reply(q);
    if(recorder?.question===q)thread+=activeRecordingBubble();
    else if(drafts.has(q))thread+=reply(q,true);
  }
  return '<div class="question-meta panel-head chat-head"><div class="chat-contact">'+chatAvatar("mia")+
    '<div><h2 id="step-title" tabindex="-1">'+esc(lesson.partner.name)+'</h2><p>Reply as '+esc(lesson.learnerName)+'. Chinese appears after two plays of each message.</p></div></div>'+
    '<span class="phase">'+qCount()+'</span></div>'+
    '<div class="content thread" id="thread" tabindex="0" role="region" aria-label="Voice conversation">'+thread+'</div>'+
    '<div class="composer chat-composer" id="composer"></div>';
}
function outline(active){
  return '<ol class="outline">'+lesson.points.map((p,i)=>'<li'+(i===active?' class="active"':'')+' data-point="'+i+'"><p class="point-label">'+esc(p.title)+'</p><p class="point-prompt">'+esc(p.prompt)+'</p><p class="keywords">'+esc(notes[i])+'</p></li>').join("")+'</ol>';
}
function planningPage(){
  const index=number-11;
  const clips=lesson.points[index].use.flatMap(q=>[
      '<div><strong>'+esc(lesson.partner.name)+' Q'+q+'</strong>'+voiceBar("mia"+q)+'</div>',
      recordings.has(q)?'<div><strong>'+esc(lesson.learnerName)+' Q'+q+'</strong>'+voiceBar("saved"+q)+'</div>':""
  ]).join("");
  return title("Prepare for Part 2",isLocked()?"Review your submitted notes.":"Write keywords for this point. Your notes will appear on the task card in Q15.",qCount())+
    '<div class="content"><p class="meeting-task">'+esc(lesson.task)+'</p><p>You should say</p>'+outline(index)+'<div class="note"><label for="keywords">Your keywords for this point</label><textarea id="keywords" rows="2" maxlength="220"'+(isLocked()?' readonly':'')+'>'+esc(notes[index])+'</textarea></div>'+
    '<details class="review"><summary>Replay the related messages</summary><div class="review-body">'+clips+'</div></details></div>'+
    footer('Point '+(index+1)+' of 4', "");
}
function speechPage(){
  return title(lesson.speechTitle,"Prepare for one minute. Record a speech of one to two minutes.",qCount())+
    '<div class="content"><p class="meeting-task">'+esc(lesson.task)+'</p><p>You should say</p>'+outline(-1)+
    (isLocked()?"":'<div class="timer">'+action("Start preparation","prepare")+'<time id="prepClock" class="clock">1:00</time></div>')+
    '</div><div class="composer" id="composer"></div>';
}
function download(item, q) {
  if (!item) return "";
  return '<button type="button" class="button ui-action secondary" data-download-clip="' + q + '">' +
    controlCopy("Download recording") + '</button>';
}
async function downloadClip(q) {
  const clip = recordings.get(q);
  if (!clip) return;
  try {
    const link = document.createElement("a");
    link.href = await sharedRecordings.url(clip.id);
    link.download = (assignment.id + "-Q" + q) + "." + window.UnlockSpeakingReport.extension(clip);
    link.click();
  } catch {
    showNotice("This recording could not be opened. Use the browser where you recorded it.");
  }
}
function chatComposer() {
  if (isLocked()) return ["Submitted. You can replay your reply.", download(recordings.get(number), number)];
  if (drafts.has(number)) return ["Listen to your draft, then send it.", ""];
  if (recordings.has(number)) return ["Your reply was sent.", download(recordings.get(number), number)];
  return ["Reply to Q" + number + " in English.", action("Record a reply", "record", "primary")];
}

function paintComposer() {
  const area = document.getElementById("composer");
  if (!area) return;
  let copy = "", buttons = "";
  const finalAction = document.getElementById("speaking-final-action");
  if (finalAction) finalAction.hidden = true;
  if (recorder) {
    copy = recorder.phase === "request" ? "Waiting for microphone access." :
      recorder.phase === "saving" ? "Saving the voice draft." : "Recording";
    buttons = action("Stop recording", "stop", "primary", recorder.phase !== "active");
  } else if (isChatQuestion(number)) {
    [copy, buttons] = chatComposer();
  } else if (isLocked()) {
    copy = "Submitted. You can replay your recording.";
    buttons = (number === 15 ? voiceBar("saved" + number) : "") + download(recordings.get(number), number);
  } else if (drafts.has(number)) {
    copy = "Listen before saving.";
    buttons = voiceBar("draft" + number) + action("Record again", "record") +
      action(number === 15 ? "Save speech" : "Save reading", "save", "primary");
  } else if (recordings.has(number)) {
    if (number === 15) {
      const blocked = speakingSubmissionBlock();
      copy = submitting ? "Checking your saved work…" : blocked?.message || "Your speech is saved.";
      buttons = voiceBar("saved15") + action("Record again", "record", "", submitting);
      if (finalAction) {
        finalAction.innerHTML = action("Submit", "submit-speaking", "primary", submitting || Boolean(blocked));
        finalAction.hidden = false;
      }
    } else {
      copy = "Your reading is saved.";
      buttons = download(recordings.get(number), number) + action("Record again", "record");
    }
  } else {
    copy = number <= 5 ? "Read the passage aloud in English." : "Record when you are ready.";
    buttons = action(number <= 5 ? "Record reading" : "Record speech", "record", "primary");
  }
  area.innerHTML = '<p class="status" role="status" id="status">' + copy + '</p><div class="actions">' + buttons + '</div>';
}
function render(focus = false, replyQuestion = number) {
  document.getElementById("role").textContent = number < 6 ? "The setting" : "Your role";
  document.getElementById("role-description").textContent = number < 6 ? lesson.setting : lesson.role;
  renderNav();
  if (number >= 0 && vocabularyView) {
    vocabularyView.dispose();
    vocabularyView = null;
  }
  if (number >= 0) ensurePodCastSource();
  if (number < 0) renderVocabulary();
  else if (number === 0) panel.innerHTML = podcastPage();
  else if (number <= 5) panel.innerHTML = readBriefSeen ? readingPage() : readingIntro();
  else if (isChatQuestion(number)) panel.innerHTML = chatPage();
  else if (number <= 14) panel.innerHTML = planningPage();
  else panel.innerHTML = speechPage();
  renderEpisodeLayout();
  renderDownloads();
  const field = document.getElementById("keywords");
  if (field && !isLocked()) field.addEventListener("input", () => {
    const i = number - 11;
    const next = notes.slice();
    next[i] = field.value;
    if (!persist({ notes: next })) {
      field.value = notes[i];
      return;
    }
    notes = attempt.notes;
    steps.querySelector('[data-go="' + number + '"]')?.classList.toggle("done", Boolean(notes[i].trim()));
    updateAssignmentStatus();
    panel.querySelector('[data-point="' + i + '"] .keywords').textContent = notes[i];
  });
  paintComposer();
  paintPlayers();
  paintClocks();
  const thread = document.getElementById("thread");
  if (thread) {
    if (replyQuestion === number) thread.scrollTop = thread.scrollHeight;
    else {
      const reply = thread.querySelector('[data-recording]') ||
        thread.querySelector('[data-draft="' + replyQuestion + '"]') ||
        thread.querySelector('[data-sent="' + replyQuestion + '"]');
      reply?.scrollIntoView({ block: "nearest" });
    }
  }
  if (focus) (number < 0 ? vocabularyRoot : panel)
    .querySelector("#step-title, [data-hw-heading]")?.focus({ preventScroll: true });
  const activeChip = steps.querySelector('[aria-current="step"]');
  if (activeChip) {
    const rail = steps.getBoundingClientRect();
    const chip = activeChip.getBoundingClientRect();
    if (chip.right > rail.right) steps.scrollLeft += chip.right - rail.right + 2;
    if (chip.left < rail.left) steps.scrollLeft -= rail.left - chip.left + 2;
  }
}
function paintPlayers(){
  document.querySelectorAll("[data-play]").forEach(button=>{
    const key=button.dataset.play;
    const active=player?.key===key&&!player.audio.paused;
    const text = active ? "Pause" : button.dataset.label;
    if (button.classList.contains("listen")) {
      if (button.querySelector(".ui-en")?.textContent !== text) {
        if (active) ui.setLabel(button, text, "暂停");
        else button.innerHTML = controlCopy(text);
      }
    } else if (button.textContent !== text) button.textContent = text;
    button.setAttribute("aria-pressed",String(active));
  });
  document.querySelectorAll("[data-voice]").forEach(bar=>{
    const info=tracks.get(bar.dataset.voice);
    if(!info)return;
    const seconds=Number.isFinite(info.audio.duration)?info.audio.duration:info.seconds;
    const position=player?.key===bar.dataset.voice?info.audio.currentTime:0;
    bar.querySelector("progress").value=seconds>0?Math.min(1,position/seconds):0;
    bar.querySelector("time").textContent=clock(position||seconds);
  });
  panel.querySelectorAll(".word.reading-now").forEach(x=>x.classList.remove("reading-now"));
  if(player?.word!==undefined&&player.word!==null){
    panel.querySelector('[data-word="'+player.word+'"]')?.classList.add("reading-now");
  }
}
function stopVoice(){
  cancelAnimationFrame(animation);
  if(player){
    player.audio.pause();
    player=null;
  }
  if("speechSynthesis" in window)speechSynthesis.cancel();
  paintPlayers();
}
function playFrame(){
  if(!player)return;
  if(player.until!==null&&player.audio.currentTime>=player.until){stopVoice();return;}
  paintPlayers();
  if(player&&!player.audio.paused)animation=requestAnimationFrame(playFrame);
}
function speakLocally(text){
  const voice="speechSynthesis" in window&&speechSynthesis.getVoices().find(item=>item.localService&&/^en(-|$)/i.test(item.lang));
  if(!voice){sayStatus("English audio is unavailable on this device.");return;}
  const speech=new SpeechSynthesisUtterance(text);
  speech.voice=voice;
  speech.rate=0.92*readAloudRate();
  speechSynthesis.speak(speech);
}
async function playVoice(key,range=null,word=null){
  if(recorder || submitting)return;
  if(!range&&player?.key===key&&player.until===null){
    if(player.audio.paused){
      try{await player.audio.play();cancelAnimationFrame(animation);playFrame();}
      catch{stopVoice();sayStatus("Select Play to listen again.");}
    }else player.audio.pause();
    paintPlayers();
    return;
  }
  stopVoice();
  programme.pause();
  const track=getTrack(key);
  if(!track&&key.startsWith("word")){
    const values=/^word(\d+)-(\d+)$/.exec(key);
    if(values)speakLocally(wordAt(Number(values[1]),Number(values[2])));
    return;
  }
  if(!track&&key.startsWith("reading")){
    const q=Number(key.slice(7))-1;
    speakLocally(word===null?lesson.readings[q].prompt:lesson.readings[q].prompt.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)[word]);
    return;
  }
  if(!track)return;
  const activeQuestion = number;
  if (track.ready && !await track.ready) {
    showNotice("This recording could not be opened. Use the browser where you recorded it.");
    replaceTrack(key);
    return;
  }
  if (number !== activeQuestion || recorder) return;
  const audio=track.audio;
  audio.currentTime=range?range.start:0;
  const active={key,audio,until:range?.end??null,word};
  player=active;
  try{
    await audio.play();
    if(player===active){cancelAnimationFrame(animation);playFrame();}
  }catch{
    if(player===active){stopVoice();sayStatus("Select Play to listen to the message.");}
  }
}
programme.addEventListener("play",()=>{
  if(recorder)programme.pause();
  else stopVoice();
});
function openSpeakingQuestions(question = null) {
  const destination = new URL("speaking.html", location.href);
  destination.search = new URLSearchParams({
    book: assignment.book, unit: assignment.unit, assignment: assignment.code, stage: "questions"
  });
  if (question !== null) destination.hash = "#q" + question;
  location.assign(destination.href);
}

function move(q) {
  if (!Number.isInteger(q) || q < -1 || q > 15 || q === number || recorder || submitting) return;
  if (q > 0 && !practiceAvailable() ||
      q === 0 && !developerState && !vocabularyDone() && !isLocked()) return;
  if (vocabularyView?.busy()) {
    vocabularyView.focusRecording();
    return;
  }
  if (q > 0 && currentPrep) {
    openSpeakingQuestions(developerState ? q : null);
    return;
  }
  if (q > 0 && !isLocked() && !persist({ question: q })) return;
  stopVoice();
  programme.pause();
  number = q;
  referenceOpen = false;
  if (q > 0) lastQuestionNumber = q;
  clearEpisodeError();
  syncPracticeLocation();
  render(true);
}
function replaceTrack(key){
  const track=tracks.get(key);
  if(track)track.audio.pause();
  tracks.delete(key);
}
function preventRecordingLoss(event) {
  event.preventDefault();
  event.returnValue = "";
}

async function startRecording(question = number) {
  if (recorder || submitting || isLocked() || !practiceAvailable()) return;
  if (question !== number && !(isChatQuestion(number) && isChatQuestion(question) && question < number)) return;
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15].includes(question)) return;
  stopVoice();
  programme.pause();
  showNotice("");
  const job = { phase: "request", question };
  recorder = job;
  window.addEventListener("beforeunload", preventRecordingLoss);
  render(false, question);
  try {
    const handle = await sharedRecordings.begin();
    if (recorder !== job) {
      handle.result.catch(() => {});
      handle.cancel();
      return;
    }
    job.handle = handle;
    job.started = Date.now();
    job.phase = "active";
    if (question === 15) {
      prepUntil = 0;
      prepared = true;
    }
    paintComposer();
    paintClocks();
    document.querySelector("#composer [data-act=stop]")?.focus({ preventScroll: true });
    finishRecording(job, await handle.result);
  } catch (error) {
    finishRecording(job, null, error.message);
  }
}

function finishRecording(job, clip, error = "") {
  if (recorder !== job) return;
  recorder = null;
  window.removeEventListener("beforeunload", preventRecordingLoss);
  if (clip && persist({ drafts: { ...attempt.drafts, [job.question]: clip } })) {
    replaceTrack("draft" + job.question);
    drafts = savedClips(attempt.drafts);
  }
  render(false, job.question);
  if (error) {
    showNotice(error);
  } else if (drafts.has(job.question)) {
    const selector = isChatQuestion(job.question)
      ? '[data-draft="' + job.question + '"] [data-act=save]' : ".composer [data-act=save]";
    document.querySelector(selector)?.focus({ preventScroll: true });
  }
}

function stopRecording() {
  const job = recorder;
  if (!job || job.phase !== "active") return;
  job.phase = "saving";
  paintComposer();
  job.handle.stop();
}

function save(question = number) {
  const draft = drafts.get(question);
  if (recorder || submitting || isLocked() || !draft) return;
  const old = recordings.get(question);
  const nextDrafts = { ...attempt.drafts };
  delete nextDrafts[question];
  if (!persist({
    clips: { ...attempt.clips, [question]: { ...draft, updated: Boolean(old) } },
    drafts: nextDrafts
  })) return;
  stopVoice();
  programme.pause();
  replaceTrack("saved" + question);
  replaceTrack("draft" + question);
  recordings = savedClips(attempt.clips);
  drafts = savedClips(attempt.drafts);
  if (isChatQuestion(question) && question < 10 && question === number && !old) {
    move(question + 1);
    return;
  }
  render(false, question);
  if (isChatQuestion(question) && question !== number) {
    sayStatus("Your Q" + question + " reply was updated.");
    panel.querySelector('[data-sent="' + question + '"] [data-act=record]')?.focus({ preventScroll: true });
  } else {
    document.querySelector(".composer [data-go], #speaking-final-action [data-act=submit-speaking]")?.focus({ preventScroll: true });
  }
}

function questionComplete(q) {
  return q >= 11 && q <= 14 ? Boolean(notes[q - 11].trim()) : recordings.has(q);
}

function speakingSubmissionBlock() {
  const unsent = Math.min(...drafts.keys());
  if (Number.isFinite(unsent)) {
    return { question: unsent, message: "Finish saving your draft for Q" + unsent + " before submitting." };
  }
  const missing = Array.from({ length: 15 }, (_, i) => i + 1).find(q => !questionComplete(q));
  return missing ? { question: missing, message: "Complete Q" + missing + " before submitting." } : null;
}

async function submitSpeaking() {
  if (number !== 15 || recorder || submitting || isLocked() || !practiceAvailable()) return;
  const blocked = speakingSubmissionBlock();
  if (blocked) {
    move(blocked.question);
    showNotice(blocked.message);
    return;
  }

  submitting = true;
  showNotice("");
  render();
  try {
    const snapshot = attempt;
    const unavailable = await Promise.all([...recordings.entries()].map(async ([q, clip]) => {
      try {
        const blob = await sharedRecordings.read(clip.id);
        return blob.size === clip.size ? null : q;
      } catch {
        return q;
      }
    }));
    const lost = unavailable.find(q => q !== null);
    if (lost) throw new Error("Your recording for Q" + lost + " could not be read. Record it again before submitting.");
    attempt = await attemptStore.finish(snapshot);
    render(true);
  } catch (error) {
    showNotice(error instanceof DOMException ? "Your work could not be submitted. Check browser storage and try again." : error.message);
    syncAttempt();
  } finally {
    submitting = false;
    renderNav();
    paintComposer();
  }
}
function paintClocks(){
  const bubbleLabel=document.getElementById("recordingBubble");
  if(bubbleLabel)bubbleLabel.textContent=recorder?.phase==="request"?"Waiting for microphone":recorder?.phase==="saving"?"Preparing voice draft":"Recording voice message";
  if(recorder?.phase==="active"){
    const elapsed=clock((Date.now()-recorder.started)/1000);
    const bubble=document.getElementById("recordingClock");
    if(bubble)bubble.textContent=elapsed;
    else sayStatus("Recording "+elapsed);
  }
  const prep=document.getElementById("prepClock");
  if(!prep)return;
  const rest=prepUntil?Math.max(0,Math.ceil((prepUntil-Date.now())/1000)):prepared?0:60;
  prep.textContent=clock(rest);
  if(prepUntil&&rest===0){prepUntil=0;prepared=true;}
  const button=panel.querySelector("[data-act=prepare]");
  const text = prepUntil ? "End preparation" : prepared ? "Prepare again" : "Start preparation";
  if (button && button.querySelector(".ui-en")?.textContent !== text) button.innerHTML = controlCopy(text);
}
document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.dataset.action === "identity") {
    window.UnlockSession.signOut();
    return;
  }
  const { go, play, act, episodeChoice, word, read, downloadClip: downloadNumber } = button.dataset;
  if (episodeChoice !== undefined) {
    answerEpisodeCheckpoint(Number(episodeChoice));
    return;
  }
  if (go !== undefined) {
    if (number !== Number(go)) showNotice("");
    move(Number(go));
    return;
  }
  if (downloadNumber !== undefined) {
    downloadClip(Number(downloadNumber));
    return;
  }
  if (act === "vocabulary-retry" && number === -1) {
    vocabularyLoadFailed = false;
    render();
    return;
  }
  if (act === "open-reading" && number >= 1 && number <= 5) {
    if (persist({ readBriefSeen: true })) {
      readBriefSeen = true;
      render(true);
    }
    return;
  }
  if (act === "open-chat" && isChatQuestion(number)) {
    if (persist({ chatOpened: true })) {
      chat.opened = true;
      render(true);
    }
    return;
  }
  if (play) {
    playVoice(play);
    return;
  }
  if (word !== undefined) {
    const q = Number(read);
    const index = Number(word);
    const timing = media.readings[q - 1]?.words?.[index];
    if (timing) playVoice("reading" + q, { start: Math.max(0, timing.start - 0.015), end: timing.end + 0.025 }, index);
    else playVoice("word" + q + "-" + index, null, index);
    return;
  }
  const replyQuestion = Number(button.closest("[data-reply-question]")?.dataset.replyQuestion ?? number);
  if (act === "record") startRecording(replyQuestion);
  else if (act === "stop") stopRecording();
  else if (act === "save") save(replyQuestion);
  else if (act === "submit-speaking") submitSpeaking();
  else if (act === "episode-second") beginSecondListen();
  else if (act === "show-podcast" && podcastReady() && !recorder) {
    referenceOpen = !referenceOpen;
    if (!referenceOpen) programme.pause();
    paintEpisodeControls();
  } else if (act === "replay-evidence" && podcastReady() && !recorder) {
    referenceOpen = true;
    stopVoice();
    paintEpisodeControls();
    if (Number.isFinite(programme.duration)) podcastPlayback.seek(replayStart);
    else episodeResumeAt = replayStart;
    playEpisode();
  } else if (act === "prepare" && !recorder && !isLocked()) {
    prepUntil = prepUntil ? 0 : Date.now() + 60000;
    prepared = true;
    paintClocks();
  }
});

window.setInterval(paintClocks, 250);
window.addEventListener("hashchange", () => {
  move(parseLocation());
  syncPracticeLocation();
});
window.addEventListener("pagehide", () => {
  if (number === 0) {
    measureEpisode();
    saveListeningState();
  }
});
studentAttemptStore.watch(syncAttempt);
setupEpisodeMedia();
syncPracticeLocation();
render();

function developerTargets() {
  return [
    { value: "vocabulary", text: "词汇学练" },
    { value: "first", text: "播客第一遍" },
    { value: "second", text: "播客第二遍" },
    ...episodeCheckpoints.map((_, index) => ({ value: "check" + (index + 1), text: "随听检查 " + (index + 1) })),
    ...Array.from({ length: 15 }, (_, index) => ({ value: "q" + (index + 1), text: "Q" + (index + 1) }))
  ];
}

function enterDeveloper(previewStudent) {
  saveListeningState();
  developerState = { attempt, number, lastQuestionNumber, position: programme.currentTime };
  attemptStore = window.UnlockSpeakingAttempt.create(previewStudent, assignment.attemptId);
  account.innerHTML = chrome.identity(previewStudent);
  replaceAttempt(attemptStore.read());
  listening = readListeningState();
  storedPosition = Math.floor(listening.covered);
}

function openDeveloper(value) {
  stopVoice();
  programme.pause();
  episodeDialog.close();
  vocabularyView?.dispose();
  vocabularyView = null;
  referenceOpen = false;
  const question = /^q(1[0-5]|[1-9])$/.exec(value);
  if (currentPrep && question) {
    openSpeakingQuestions(Number(question[1]));
    return;
  }
  if (value === "vocabulary") number = -1;
  else {
    const checkpoint = /^check([1-5])$/.exec(value);
    const index = checkpoint ? Number(checkpoint[1]) - 1 : null;
    listening = {
      phase: question ? "complete" : checkpoint || value === "second" ? "second" : "first",
      covered: index === null ? episodeStart : episodeCheckpoints[index].at,
      answers: episodeCheckpoints.slice(0, question ? episodeCheckpoints.length : index ?? 0).map(point => point.answer),
      pending: index, speed: 1
    };
    number = question ? Number(question[1]) : 0;
    if (number > 0) {
      lastQuestionNumber = number;
      readBriefSeen = number > 1 || isLocked();
      chat.opened = number > 6 || isLocked();
    }
    episodeResumeAt = listening.covered;
    ensurePodCastSource();
    if (Number.isFinite(programme.duration)) programme.currentTime = listening.covered;
    applyEpisodeSpeed();
  }
  syncPracticeLocation();
  render(true);
}

function leaveDeveloper() {
  stopVoice();
  programme.pause();
  episodeDialog.close();
  vocabularyView?.dispose();
  vocabularyView = null;
  referenceOpen = false;
  const original = developerState;
  developerState = null;
  attemptStore = studentAttemptStore;
  account.innerHTML = chrome.identity(student);
  try {
    replaceAttempt(attemptStore.read());
  } catch {
    replaceAttempt(original.attempt);
  }
  packageDownload.clear();
  listening = readListeningState();
  number = original.number;
  lastQuestionNumber = original.lastQuestionNumber;
  episodeResumeAt = Math.max(episodeStart, original.position);
  if (Number.isFinite(programme.duration)) programme.currentTime = episodeResumeAt;
  applyEpisodeSpeed();
  syncPracticeLocation();
  render(true);
}

window.UnlockPracticeDeveloper.mount({
  student, learnerPage: true,
  initialTarget: () => {
    if (/^#q(?:[1-9]|1[0-5])$/.test(startingHash)) return startingHash.slice(1);
    if (startingHash === "#vocabulary" || (!startingHash && requestedStage === "vocabulary")) return "vocabulary";
    return "first";
  },
  busy: () => Boolean(recorder || vocabularyView?.busy() || submitting || episodeDialog.open),
  targets: developerTargets, enter: enterDeveloper, open: openDeveloper, leave: leaveDeveloper
});
})();
