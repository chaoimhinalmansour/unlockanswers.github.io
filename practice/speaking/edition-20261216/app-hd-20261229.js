"use strict";

const byId = id => document.getElementById(id);
const video = byId("video");
const watchTranscript = byId("watch-transcript");
const answer = byId("answer");
const reviewDub = byId("review-dub");
const lessonRetry = byId("speaking-launch-retry");
const questionVoiceURLs = new Map();
let callAudioManifest;
let pendingCallAudio;
let callAudioFailed = false;
const originalToggle = byId("listen");
const dubTranslation = byId("line-zh");
const dubEndFrame = byId("dub-end-frame");
const endFrameContext = dubEndFrame.getContext("2d");
let savedEndFrameTime = null;
const scriptTranslation = byId("script-zh");
const dubPanel = byId("dub-panel");
const dubProgress = byId("dub-progress");
const dubElapsed = byId("dub-elapsed");
const response = byId("response");
const questionAudio = new Audio();
const callPanel = byId("chat-panel");
const callMotion = createCallMotion(byId("call-character"), byId("caller-stage"), questionAudio);
const callVideoDialog = byId("call-video-dialog");
const callVideo = byId("call-video");
const callHeard = new Set();
let callIntroduced = false;
let callConnected = false;
let callPlayback = null;
let callPlaybackToResume = null;
const record = byId("record");
const status = byId("status");
const note = byId("note");
const stepButtons = [...document.querySelectorAll("button[data-step]")];
const currentURL = new URL(location.href);
const preview = window.UnlockPracticeDeveloper;
let learner = preview.requireLearner();
if (!learner) throw new Error("Speaking needs an active account");
const worksheet = window.UnlockSpeakingAssignments.fromUrl(currentURL.search);
const assignment = worksheet?.code;
let developerMode = false;
const editionRoot = new URL("speaking/edition-20261216/", currentURL);
const unitsRoot = new URL("/unlock-media-classroom/unlock-speaking-20261216/units/", currentURL);

const originalSpeakingVideoRelease = "https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-20261216/";
const faststartSpeakingVideoRelease = "https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-faststart-20261219/";
const faststartSpeakingVideoFiles = new Map([
  ["b1-u01-c8b44911a3fb.mp4","b1-u01-94697a0f0016.mp4"],
  ["b1-u02-3576609dc451.mp4","b1-u02-dfcb7bade5de.mp4"],
  ["b1-u03-bdd61ca0a33f.mp4","b1-u03-7fe83a85483f.mp4"],
  ["b1-u04-91aa1ba1e30a.mp4","b1-u04-ed469d0f44af.mp4"],
  ["b1-u07-7d3ac9d16bb2.mp4","b1-u07-f24a8ef86576.mp4"],
  ["b1-u08-ab6bcc358aa4.mp4","b1-u08-71f09430cae8.mp4"],
  ["b2-u01-45826eae7d3c.mp4","b2-u01-851155417039.mp4"],
  ["b2-u02-9db780a6a411.mp4","b2-u02-1586c42a35a9.mp4"],
  ["b2-u04-a59b6837b559.mp4","b2-u04-060adbaa9aa6.mp4"],
  ["b2-u05-e0bdb5bda1e2.mp4","b2-u05-0c3589b1dc0f.mp4"],
  ["b2-u07-34e47359bf90.mp4","b2-u07-b003ba666b5c.mp4"],
  ["b3-u01-8b43237864c1.mp4","b3-u01-de8b1baf5ace.mp4"],
  ["b3-u02-195aa04509a0.mp4","b3-u02-76339b82d0fd.mp4"],
  ["b3-u03-d0f3a2da5127.mp4","b3-u03-8f8ddfeeac08.mp4"],
  ["b3-u04-afcc18f1a393.mp4","b3-u04-038be16a08cf.mp4"],
  ["b3-u06-ac6d4230713d.mp4","b3-u06-25b83467b033.mp4"],
  ["b3-u07-131c2de21ccf.mp4","b3-u07-984ff2069590.mp4"],
  ["b3-u08-4223e7e40481.mp4","b3-u08-d449e264d201.mp4"],
  ["b4-u01-e800fd16b53b.mp4","b4-u01-cd76e4693e19.mp4"],
  ["b4-u03-357f1aaf4d31.mp4","b4-u03-72f1b445dcff.mp4"],
  ["b4-u04-7c49aa7b1a1d.mp4","b4-u04-cb894e2507db.mp4"],
  ["b4-u05-b36706223580.mp4","b4-u05-b8f4c45ddb72.mp4"],
  ["b4-u06-9d5ce43477f1.mp4","b4-u06-82a8c449e06e.mp4"],
  ["b4-u07-defe8c0593cc.mp4","b4-u07-1f5de08b3889.mp4"],
  ["b4-u08-8dd0244ed850.mp4","b4-u08-c2f8ed9218ca.mp4"],
  ["b5-u01-cc52d7e94bad.mp4","b5-u01-e6260743cf43.mp4"],
  ["b5-u02-f92173ea0f3a.mp4","b5-u02-785a9afa9cbb.mp4"],
  ["b5-u04-df59f167dc1a.mp4","b5-u04-03c608855860.mp4"],
  ["b5-u05-07b4e562530b.mp4","b5-u05-dc3db8d21638.mp4"],
  ["b5-u06-eb44a594db27.mp4","b5-u06-bd68022bdc1d.mp4"],
  ["b5-u08-9a973022e3ef.mp4","b5-u08-0e9ed2c45897.mp4"],
  ["b5-u09-7bb8f66f4512.mp4","b5-u09-a599d4926665.mp4"],
  ["b5-u10-74b7af2a500a.mp4","b5-u10-521a3800a756.mp4"],
]);

function speakingVideoURL(source) {
  if (typeof source !== "string" || !source.startsWith(originalSpeakingVideoRelease)) return source;
  const optimized = faststartSpeakingVideoFiles.get(source.slice(originalSpeakingVideoRelease.length));
  return optimized ? faststartSpeakingVideoRelease + optimized : source;
}

document.getElementById("speaking-back").href = worksheet?.back || "index.html";
function showPracticeLearner() {
  byId("practice-account").innerHTML = window.UnlockPracticeChrome.identity(learner);
}
showPracticeLearner();
document.querySelector("[data-practice-masthead] [data-action=identity]").addEventListener("click", () =>
  window.UnlockSession.signOut(window.UnlockSession.current()?.role, location.href));
byId("practice-surface").hidden = false;
let work;
let revision = 0;
let completedAt = null;
let loadingLesson = false;
const callRingtone = new Audio();
callRingtone.loop = true;
callRingtone.preload = "auto";
const answerCall = byId("call-answer");
let ringRequest = null;
const questionRail = byId("question-steps");
const jumpButtons = Array.from({ length: 15 }, (_, index) => {
  const number = index + 1;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "question-chip";
  button.textContent = String(number);
  button.setAttribute("aria-label", "Question " + number);
  button.addEventListener("click", () => goQuestion(number));
  questionRail.append(button);
  return button;
});
const sendReply = document.createElement("button");
sendReply.type = "button";
sendReply.className = "button ui-action ui-primary";
sendReply.textContent = "Send voice reply";
record.after(sendReply);

let clips = [];
let captionCues = [];
let transcriptClip = null;
let dubTimeline = [];
let dubNodes = [];
const sentenceFollow = window.UnlockSentenceFollow;
const highlightDub = sentenceFollow.highlighter();
const highlightOpening = sentenceFollow.highlighter(watchTranscript);
let openingCues = [];
let openingNodes = [];
let activeOpeningCue = -1;
let openingTranscriptUnavailable = false;
const useVideoFrames = typeof video.requestVideoFrameCallback === "function";
let questions = [];

const state = {
  step: "watch", q: 1, last: { dub: 1, chat: 6, task: 11 },
  watched: false, watchReachedEnd: false, watchPosition: 0, ready: false, task: null, callAudio: null, caller: null, media: null, heard: false, takes: new Map(),
  notes: Array(4).fill(""), prepared: new Set(), passed: false, busy: false, playback: null, recording: null
};

const videoNotice=UnlockAV.notice(byId("player-frame"));
let movieSources=[],movieIndex=0,watchRanges=[],saveAt=0,lastVideoTime=0,lastMotion=0,attempts=0,switching=false;
let pendingPosition=0,wanted=false,retryAt=0;
const quality=document.createElement("button");
quality.type="button";quality.className="ui-nav";
quality.id="av-quality";
byId("full-video").before(quality);
function updateQuality(){
  quality.hidden=state.step!=="watch"||movieSources.length<2;
  quality.textContent=movieIndex===0?"Original video":"720p";
}
function saveWatch(force=false){
  if(!state.ready||state.step!=="watch"||state.watched||state.passed||switching||video.seeking||!video.readyState||!video.currentTime)return;
  state.watchPosition=video.ended?0:video.currentTime;
  if(force||Date.now()-saveAt>5000){saveAt=Date.now();persistWork()}
}
function loadMovie(index,at,play){
  if(state.recording||state.busy||state.playback?.kind==="review"||!movieSources.length)return;
  const dub=state.step==="dub",q=state.q;
  if(!dub&&state.step!=="watch")return;
  if(!dub){trackWatch();saveWatch(true)}
  const pos=dub?clips[q-1].start:Math.max(0,at||0);
  movieIndex=index;pendingPosition=pos;
  stopPlayback();wanted=play;
  switching=true;retryAt=Date.now();lastMotion=Date.now();lastVideoTime=pos;updateQuality();
  videoNotice("Loading video…");
  video.src=movieSources[index];
  if(dub){if(play)startOriginal();else video.currentTime=pos}
  else{
    if(pos>0)video.currentTime=pos;
    if(play)video.play().catch(e=>{if(e.name==="NotAllowedError")videoNotice("Tap Play to continue.")});
  }
}
function switchMovie(auto=false){
  const play=wanted||!video.paused;
  const at=video.currentTime||pendingPosition||(state.step==="watch"?state.watchPosition:0);
  if(auto&&attempts>=2){
    stopPlayback();switching=false;wanted=false;
    videoNotice("Video interrupted.",()=>{attempts=0;loadMovie(0,at,true)});
    render();return;
  }
  if(auto){attempts++;retryAt=Date.now()}else attempts=0;
  loadMovie((movieIndex+1)%movieSources.length,at,play);
}
quality.onclick=()=>switchMovie();
function initMovie(url,hd,position){
  movieSources=hd && hd!==url?[hd,url]:[url];
  movieIndex=0;updateQuality();pendingPosition=position;
  video.src=movieSources[0];
  if(position>0)video.currentTime=position;
}
// The last seek requested before metadata arrives belongs to the learner.
let lastTransfer=0;
video.addEventListener("loadstart",()=>{lastTransfer=Date.now()});
video.addEventListener("progress",()=>{lastTransfer=Date.now()});
video.addEventListener("seeking",()=>{lastMotion=Date.now()});
video.addEventListener("canplay",()=>{switching=false;videoNotice();pendingPosition=0});
video.addEventListener("play",()=>{wanted=true;lastMotion=Date.now();lastVideoTime=video.currentTime});
video.addEventListener("pause",()=>{if(!video.paused||video.error)return;wanted=false;switching=false;videoNotice();saveWatch(true)});
video.addEventListener("error",()=>{
  if(!video.error||!state.ready)return;
  if(state.recording||state.busy||state.playback?.kind==="review"){setStatus("Video interrupted. Your recording is separate.");return}
  if(state.step==="watch"||state.step==="dub")switchMovie(true);
});
window.addEventListener("pagehide",()=>saveWatch(true));
setInterval(()=>{
  if(!state.ready||document.hidden)return;
  if(state.step!=="watch"&&state.step!=="dub"){videoNotice();return}
  if(state.recording||state.busy||state.playback?.kind==="review")return;
  if(video.ended)return;
  if(video.paused&&!wanted){if(switching&&Date.now()-retryAt>2800){switching=false;videoNotice()}return}
  if(!video.seeking&&video.readyState>=2&&Math.abs(lastVideoTime-video.currentTime)>.03){
    lastMotion=Date.now();lastVideoTime=video.currentTime;if(Date.now()-retryAt>8500)attempts=0;videoNotice();saveWatch();return;
  }
  const ms=Date.now()-lastMotion;
  if(ms>30000||(ms>9000&&Date.now()-lastTransfer>5500))switchMovie(true);
  else if(ms>1200)videoNotice("Buffering video…",()=>switchMovie(),movieSources.length===1?"Retry":movieIndex===0?"Try original":"Try 720p");
},400);
function boundedPlay(){
  let timer;
  return Promise.race([video.play(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Video unavailable")),12000)})]).finally(()=>clearTimeout(timer));
}

const controlText = {
  watch: ["Video"],
  dub: ["Listen and dub", "Listen to the original, then record your voice over the same pictures."],
  chat: ["Voice call", "Listen to Mia and reply in your own words."],
  task: ["Prepare Task 2", "Plan one part of your answer at a time."]
};

function setStatus(message = "") { status.textContent = message; }

function showLessonEntrance(message, nextStage) {
  byId("speaking-launch-status").textContent = message;
  lessonRetry.hidden = true;
  const action = byId("speaking-launch-action");
  action.hidden = !nextStage;
  if (!nextStage) return;
  action.href = byId(nextStage + "-tab").href;
  action.textContent = nextStage === "vocabulary" ? "Go to Vocabulary" : "Go to Podcast";
}

function setDockAction(button, label, icon) {
  if (button.textContent === label && button.querySelector("svg")?.dataset.unlockIcon === icon) return;
  if (icon) {
    const caption = document.createElement("span");
    caption.className = "study-icon-caption";
    caption.textContent = label;
    button.innerHTML = window.UnlockIcons.svg(icon);
    button.append(caption);
    button.setAttribute("aria-label", label);
    button.title = label;
  } else {
    button.textContent = label;
    button.removeAttribute("aria-label");
    button.removeAttribute("title");
  }
  for (const name of ["study-icon-control", "study-icon-dock", "unlock-icon-indicator"]) {
    button.classList.toggle(name, Boolean(icon));
  }
}
function formatTime(seconds) {
  const rounded = Math.floor(seconds || 0);
  return String(Math.floor(rounded / 60)).padStart(2, "0") + ":" + String(rounded % 60).padStart(2, "0");
}
function lessonMatches(unit) {
  return unit?.studentReady === true && unit.book === worksheet.book && unit.unit === worksheet.unit &&
    unit.assignment === assignment && unit.clips?.length === 5 && unit.questions?.length === 5 &&
    unit.task?.points?.length === 4;
}

async function fetchLesson(startURL, fullURL, retry) {
  const controller = new AbortController();
  const slow = setTimeout(() => showLessonEntrance("The questions are still loading…"), 6000);
  const deadline = setTimeout(() => controller.abort(), 20000);
  const options = { signal: controller.signal, cache: retry ? "reload" : "default" };
  try {
    let start;
    try {
      const response = await fetch(startURL, options);
      if (response.ok) start = (await response.json())?.[assignment];
    } catch (error) {
      if (controller.signal.aborted) throw error;
    }
    if (lessonMatches(start)) return start;

    // A missing or older startup file can still use the published lesson.
    const response = await fetch(fullURL, options);
    if (!response.ok) throw new Error("The questions could not be loaded.");
    return await response.json();
  } catch {
    throw new Error(controller.signal.aborted
      ? "The questions took too long to load."
      : "The questions could not be loaded.");
  } finally {
    clearTimeout(slow);
    clearTimeout(deadline);
  }
}

async function readLesson(retry) {
  const requestedStage = currentURL.searchParams.get("stage");
  const stage = requestedStage || currentURL.hash.slice(1);
  if (["vocabulary", "podcast"].includes(stage)) {
    const destination = new URL(currentURL);
    destination.searchParams.set("stage", stage);
    destination.hash = stage;
    // Only an older worker needs this compatibility flag when it returned this template for preparation.
    if (requestedStage === stage) destination.searchParams.set("edition", "previous");
    else destination.searchParams.delete("edition");
    if (destination.href === currentURL.href) throw new Error("Reload the page to open this preparation step.");
    location.replace(destination.href);
    return;
  }
  if (currentURL.searchParams.has("edition")) {
    currentURL.searchParams.delete("edition");
    history.replaceState(history.state, "", currentURL);
  }
  if (!worksheet?.ready || !window.UnlockSpeakingAssignments.books(learner).includes(worksheet.book)) {
    throw new Error("This speaking assignment is unavailable.");
  }
  for (const stage of ["vocabulary", "podcast"]) {
    const destination = new URL("speaking.html", currentURL);
    destination.search = new URLSearchParams({ book: worksheet.book, unit: worksheet.unit, assignment, stage });
    byId(stage + "-tab").href = destination.href;
  }
  const title = "Speaking " + assignment.slice(2);
  byId("unit-context").textContent = worksheet.context;
  byId("speaking-title").textContent = title;
  document.title = title + " | " + worksheet.context;

  const original = window.UnlockSpeakingAttempt.create(learner, worksheet.attemptId);
  const attempt = original.read();
  const vocabularyDone = !!attempt.vocabulary?.done;
  const podcastDone = original.readPodcast()?.phase === "complete";
  if (!developerMode && (!vocabularyDone || !podcastDone) && !attempt.completedAt) {
    const message = vocabularyDone ? "Finish the Podcast to open Questions."
      : podcastDone ? "Complete Vocabulary to open Questions."
      : "Complete Vocabulary and Podcast to open Questions.";
    const stage = vocabularyDone ? "podcast" : "vocabulary";
    if (!currentURL.searchParams.get("stage") && !currentURL.hash) {
      location.replace(byId(stage + "-tab").href);
      return;
    }
    showLessonEntrance(message, stage);
    return;
  }
  showLessonEntrance("Loading questions…");
  const unitName = "b" + worksheet.book + "-u" + String(worksheet.unit).padStart(2, "0");
  const folder = new URL(unitName + "/", unitsRoot);
  const fullURL = new URL(assignment + ".json", folder);
  const startURL = new URL("question-start-20261219/" + unitName + ".json", editionRoot);
  let unit;
  try {
    unit = await fetchLesson(startURL, fullURL, retry);
  } catch (error) {
    showLessonEntrance(error.message);
    lessonRetry.hidden = false;
    return;
  }
  if (!lessonMatches(unit)) {
    throw new Error("This speaking assignment is unavailable.");
  }
  unit.video = speakingVideoURL(unit.video);
  for (const field of ["poster", "english", "chinese"]) if (unit[field]) unit[field] = new URL(unit[field], folder).href;
  if (unit.caller?.sheet) unit.caller.sheet = new URL(unit.caller.sheet, editionRoot).href;
  if (!original.isCurrent()) {
    location.reload();
    return;
  }
  work = window.UnlockNewSpeakingWork.create({
    lesson: unit, book: worksheet.book, unit: worksheet.unit, assignment, developerMode,
    student: learner, runId: original.runId
  });
  const saved = await work.restore();
  revision = saved.revision;
  completedAt = saved.completedAt;
  state.watched = saved.watched;
  state.watchPosition = saved.watchPosition;
  state.watchReachedEnd=!!saved.watchReachedEnd;
  watchRanges=saved.watchRanges||[];
  state.passed = Boolean(completedAt);
  state.takes = saved.takes;
  state.notes = saved.notes;
  state.prepared = new Set(saved.prepared);
  if (state.watched) byId("viewed").value = 1;
  clips = unit.clips;
  questions = unit.questions;
  captionCues = unit.captions;
  state.task = unit.task;
  callAudioManifest = fullURL;
  state.callAudio = unit.audio ?? null;
  state.caller = unit.caller || { name: "Mia", intro: "Mia watched it too. She’ll call to hear what you think." };
  state.media = unit;

  callPanel.setAttribute("aria-label", "Voice call with " + state.caller.name);
  byId("caller-name").textContent = state.caller.name;
  byId("call-intro-copy").textContent = state.caller.intro;
  controlText.chat[1] = "Listen to " + state.caller.name + " and reply in your own words.";
  questionAudio.defaultPlaybackRate = unit.rate;
  questionAudio.playbackRate = unit.rate;
  questionAudio.preservesPitch = true;

  controlText.watch[0] = unit.videoTitle;
  video.setAttribute("aria-label", unit.videoTitle);
  callVideo.setAttribute("aria-label", unit.videoTitle);
  video.poster = unit.poster;
  addVideoTracks(video, unit, true);
  refreshMainVideoTracks();
  const hdVideo={"b1-u01":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u01-011718e3867f-r2.mp4","b5-u08":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u08-9841a22f19fd-r3.mp4","b2-u06":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u06-7e0859f0fcb0-r2.mp4","b5-u10":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u10-636ecff32d29.mp4","b5-u03":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u03-3e461ec0eb6a.mp4","b2-u07":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u07-8e079323d77a.mp4","b5-u07":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u07-a20b59fea0d0.mp4","b2-u08":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u08-ac9ef1645493-r2.mp4","b2-u01":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u01-e5e184630e9d.mp4","b3-u03":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b3-u03-0f8dd8830a58-r2.mp4","b1-u04":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u04-b293ba5ad5a2.mp4","b4-u02":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b4-u02-1cff1e458c8f.mp4","b5-u01":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u01-bc0ddaf17ae5.mp4","b5-u09":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u09-b270ef4449a3.mp4","b4-u08":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b4-u08-8816635c92cc.mp4","b2-u04":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u04-67181157307a.mp4","b3-u01":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b3-u01-edcdb0dbe167.mp4","b1-u03":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u03-90ad250a1319.mp4","b1-u06":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u06-547a6efdfe0b.mp4","b4-u06":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b4-u06-913395953004.mp4","b4-u03":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b4-u03-69dd90824951.mp4","b4-u04":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b4-u04-044f35dd6e0e.mp4","b3-u05":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b3-u05-b9b4d463a5fd.mp4","b5-u02":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u02-cbb8e3b6ee11.mp4","b1-u02":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u02-58dd46fb75fa.mp4","b2-u02":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u02-70ad140df253.mp4","b1-u07":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b1-u07-bc9e93047005.mp4","b5-u04":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b5-u04-6208f27217a5.mp4","b2-u03":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b2-u03-ca0ee0d10873.mp4","b3-u02":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b3-u02-6aa500ae761a.mp4","b3-u06":"https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-hd-20261229/b3-u06-0567b34d65a6.mp4"};
  initMovie(unit.video,hdVideo[unitName],saved.step==="watch"?state.watchPosition:0);
  unit.video=movieSources[0];
  void loadOpeningTranscript(new URL(unit.transcript, folder));
  state.ready = true;
  byId("speaking-launch").hidden = true;
  byId("work-area").hidden = false;
  byId("practice-docks").hidden = false;
  document.querySelector("#speaking-assignment .assignment-status").hidden = false;
  render();
  if (developerMode && /^(?:#watch|#q(?:[1-9]|1[0-5]))$/.test(location.hash)) openDeveloperHash();
  else if (saved.step !== "watch" && saved.question) goQuestion(saved.question);
  if (completedAt) work.showDownload(byId("speaking-download"), completedAt);
}

async function loadOpeningTranscript(url) {
  const subtitleStatus = byId("watch-transcript-status");
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Subtitle request failed");
    const cues = await response.json();
    if (!Array.isArray(cues) || !cues.length) throw new Error("No subtitles");
    const list = document.createElement("ol");
    list.className = "watch-transcript-list";
    openingCues = cues;
    openingNodes = cues.map(cue => {
      const row = document.createElement("li");
      row.className = "watch-transcript-row";
      row.dataset.start = String(cue.start);
      row.dataset.end = String(cue.end);
      for (const [language, suffix, text] of [["en", "en", cue.en], ["zh-CN", "zh", cue.zh]]) {
        if (!text) continue;
        const line = document.createElement("span");
        line.className = "watch-transcript-" + suffix;
        line.lang = language;
        line.textContent = text;
        row.append(line);
      }
      list.append(row);
      return [row];
    });
    watchTranscript.replaceChildren(list);
    syncOpeningTranscript();
  } catch {
    openingTranscriptUnavailable = true;
    subtitleStatus.textContent = "The transcript could not load. Subtitles are available in the player.";
    refreshMainVideoTracks();
  } finally {
    watchTranscript.removeAttribute("aria-busy");
  }
}

function syncOpeningTranscript(time = video.currentTime) {
  if (state.step !== "watch" || !openingCues.length) return;
  const index = sentenceFollow.at(openingCues, time);
  if (index === activeOpeningCue) return;
  openingNodes[activeOpeningCue]?.[0].removeAttribute("aria-current");
  openingNodes[index]?.[0].setAttribute("aria-current", "true");
  activeOpeningCue = index;
  highlightOpening(openingNodes, index);
}

function refreshMainVideoTracks() {
  const fullVideo = state.step === "watch";
  const fullscreen = video.webkitDisplayingFullscreen || document.fullscreenElement?.contains(video);
  if (!fullVideo || fullscreen || openingTranscriptUnavailable) {
    chooseVideoTrack(video, fullVideo);
    return;
  }
  for (const track of video.querySelectorAll("track")) {
    track.default = false;
    track.track.mode = "disabled";
  }
}

function chooseVideoTrack(player, fullVideo) {
  const tracks = [...player.querySelectorAll("track")];
  const chinese = fullVideo && tracks.some(track => track.srclang === "zh-CN");
  const preferred = chinese ? "zh-CN" : "en";
  for (const track of tracks) track.default = track.srclang === preferred;
  for (const track of tracks) {
    track.track.mode = track.srclang === "en" || chinese ? "showing" : "disabled";
  }
}

function addVideoTracks(player, unit, fullVideo) {
  for (const [language, label, source] of [["en", "English", unit.english], ["zh-CN", "简体中文", unit.chinese]]) {
    if (!source) continue;
    const track = document.createElement("track");
    track.kind = "subtitles";
    track.label = label;
    track.srclang = language;
    track.src = source;
    player.append(track);
  }
  chooseVideoTrack(player, fullVideo);
}

function stepAvailable(step) {
  if (step === "watch") return true;
  if (!state.ready) return false;
  if (developerMode) return true;
  if (!state.watched) return false;
  if (step === "dub") return true;
  if (!Array.from({ length: 5 }, (_, i) => state.takes.has(i + 1)).every(Boolean)) return false;
  if (step === "chat") return true;
  return Array.from({ length: 5 }, (_, i) => state.takes.get(i + 6)?.sent).every(Boolean);
}

function stopSpeech() {
  questionAudio.pause();
  callPlayback = null;
  callMotion.show(callConnected || !callIntroduced ? "listening" : "greeting");
}

function pauseCallQuestion() {
  if (!callPlayback) return;
  callPlayback.paused = true;
  callPlayback.request = null;
  questionAudio.pause();
  callMotion.show("resting");
  render();
}

function prepareCallAudio(retry = false) {
  if (state.callAudio || !callAudioManifest) return Promise.resolve();
  if (pendingCallAudio) return pendingCallAudio;

  callAudioFailed = false;
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 20000);
  pendingCallAudio = fetch(callAudioManifest, {
    signal: controller.signal,
    cache: retry ? "reload" : "default",
    priority: state.step === "chat" ? "auto" : "low"
  }).then(response => {
    if (!response.ok) throw new Error("The call audio could not load.");
    return response.json();
  }).then(lesson => {
    if (!lessonMatches(lesson) || !lesson.audio?.["q06.wav"]) {
      throw new Error("The call audio could not load.");
    }
    questions = lesson.questions;
    state.media.questions = questions;
    state.callAudio = lesson.audio;
  }).catch(() => {
    callAudioFailed = true;
  }).finally(() => {
    clearTimeout(deadline);
    pendingCallAudio = null;
    if (state.step === "chat") render();
  });
  if (state.step === "chat") render();
  return pendingCallAudio;
}

function questionVoiceURL(file) {
  const encoded = state.callAudio?.[file];
  if (typeof encoded !== "string" || !encoded) return null;
  if (!questionVoiceURLs.has(file)) {
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    questionVoiceURLs.set(file, URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" })));
  }
  return questionVoiceURLs.get(file);
}

async function playCallQuestion({ restart = true, afterReply = false, opening = false } = {}) {
  if (state.step !== "chat" || !callConnected || !state.callAudio) return;
  if (restart) {
    stopSpeech();
    const q = state.q;
    const number = String(q).padStart(2, "0");
    let questionSource, source;
    try {
      questionSource = questionVoiceURL("q" + number + ".wav");
      const leadIn = opening && q === 6 ? questionVoiceURL("opening.wav")
        : afterReply ? questionVoiceURL("link-q" + number + ".wav") : null;
      source = leadIn || questionSource;
    } catch {
      source = null;
    }
    if (!source || !questionSource) {
      setStatus("The call audio could not play. Try again.");
      render();
      return;
    }
    callPlayback = { q, source, questionSource };
    if (questionAudio.getAttribute("src") !== source) questionAudio.src = source;
    questionAudio.currentTime = 0;
  }

  const playing = callPlayback;
  if (!playing) return;
  const request = {};
  playing.paused = false;
  playing.request = request;
  answer.pause();
  setStatus();
  try {
    const playback = questionAudio.play();
    render();
    await playback;
    if (callPlayback !== playing || playing.request !== request) return;
    callMotion.start(playing.source, restart);
  } catch {
    if (callPlayback !== playing || playing.request !== request) return;
    if (playing.source !== playing.questionSource) {
      void playCallQuestion();
      return;
    }
    stopSpeech();
    callHeard.add(playing.q);
    setStatus("The question could not play. Read the question below or try replaying it.");
    render();
  }
}

questionAudio.addEventListener("ended", () => {
  if (!callPlayback || !questionAudio.ended) return;
  const { q } = callPlayback;
  stopSpeech();
  callHeard.add(q);
  render();
});

function startRinging() {
  const request = {};
  ringRequest = request;
  void callRingtone.play().catch(() => {}).then(() => {
    if (ringRequest !== request) return;
    answerCall.style.setProperty("--ring-offset", -callRingtone.currentTime + "s");
    answerCall.setAttribute("data-ringing", "");
  });
}

function stopRinging() {
  ringRequest = null;
  callRingtone.pause();
  if (callRingtone.hasAttribute("src")) callRingtone.currentTime = 0;
  answerCall.removeAttribute("data-ringing");
}

window.addEventListener("pagehide", stopRinging);

function openCallVideo() {
  if (state.busy || state.recording || (callIntroduced && !callConnected)) return;
  callPlaybackToResume = callPlayback && !callPlayback.paused ? callPlayback : null;
  if (callPlaybackToResume) pauseCallQuestion();
  answer.pause();
  if (!callVideo.hasAttribute("src")) {
    callVideo.poster = state.media.poster;
    addVideoTracks(callVideo, state.media, true);
    callVideo.addEventListener("loadedmetadata", () => chooseVideoTrack(callVideo, true), { once: true });
    callVideo.src = state.media.video;
  }
  callVideoDialog.showModal();
}

byId("back-to-call").addEventListener("click", () => callVideoDialog.close());
const callNotice=UnlockAV.notice(callVideoDialog);
let callTime=0,callTick=0,callAttempts=0;
function retryCall(){
  if(!callVideoDialog.open)return;
  const pos=callVideo.currentTime||callTime;
  callVideo.src=movieSources[++callAttempts%movieSources.length];
  callVideo.currentTime=pos;
  callVideo.play().catch(()=>{if(callVideoDialog.open)callNotice("Tap to resume.",retryCall)});
}
callVideo.addEventListener("play",()=>{callTick=Date.now()});
callVideo.addEventListener("error",()=>{if(callVideoDialog.open)callNotice("Video interrupted.",retryCall)});
callVideo.addEventListener("pause",()=>{if(!callVideo.error)callNotice()});
setInterval(()=>{
  if(!callVideoDialog.open||callVideo.paused||callVideo.ended||document.hidden)return;
  if(callVideo.readyState>=2&&!callVideo.seeking&&callVideo.currentTime!==callTime){
    callTime=callVideo.currentTime;callTick=Date.now();callNotice();callAttempts=0;
  }else if(Date.now()-callTick>6500&&!callAttempts)retryCall();
  else if(Date.now()-callTick>1200)callNotice("Buffering video…",retryCall);
},500);
callVideoDialog.addEventListener("close", () => {
  callVideo.pause();
  if (callPlaybackToResume && callPlaybackToResume === callPlayback) void playCallQuestion({ restart: false });
  callPlaybackToResume = null;
});

byId("call-intro-ready").addEventListener("click", () => {
  if (state.step !== "chat" || callIntroduced) return;
  if (!state.callAudio) {
    void prepareCallAudio(true);
    return;
  }
  callIntroduced = true;
  callMotion.show("greeting");
  render();
  answerCall.focus({ preventScroll: true });
  startRinging();
});

answerCall.addEventListener("click", () => {
  if (state.step !== "chat" || !callIntroduced || callConnected) return;
  callConnected = true;
  stopRinging();
  callHeard.delete(state.q);
  void playCallQuestion({ opening: true });
});
byId("call-replay").addEventListener("click", () => {
  if (!state.callAudio) void prepareCallAudio(true);
  else if (!callPlayback) void playCallQuestion();
  else if (callPlayback.paused) void playCallQuestion({ restart: false });
  else pauseCallQuestion();
});

function stopPlayback() {
  state.playback = null;
  video.pause();
}

function go(step, question = state.last[step] || 1, { afterReply = false } = {}) {
  if (state.busy || state.recording || !stepAvailable(step)) return;
  if (state.step === "watch") state.watchPosition = video.ended ? 0 : video.currentTime;
  stopPlayback();
  clearDubEndFrame();
  if (step !== "chat") {
    if (callIntroduced && !callConnected) stopRinging();
    callIntroduced = false;
    callConnected = false;
  }
  if (callVideoDialog.open) callVideoDialog.close();
  stopSpeech();
  answer.pause();
  state.step = step;
  if (step === "chat") callMotion.setCaller(state.caller);
  attempts=0;switching=false;wanted=false;pendingPosition=0;videoNotice();
  if (step === "watch" || step === "dub") refreshMainVideoTracks();
  state.q = question;
  if (step === "chat" && !callRingtone.hasAttribute("src")) callRingtone.src = ringtonePath(callRingtoneId);
  if (step === "chat" && afterReply) callHeard.delete(question);
  if (step !== "watch") state.last[step] = question;
  video.controls = false;
  if (step === "watch" && state.media) video.poster = state.media.poster;
  else video.removeAttribute("poster");
  video.muted = false;
  if (step === "dub") {
    state.heard = false;
    clearDubCaption();
    highlightDub(dubNodes, -1);
  }
  if(step==="watch"){video.currentTime=state.watchPosition;lastVideoTime=state.watchPosition}
  if (developerMode) history.replaceState(null, "", step === "watch" ? "#watch" : "#q" + question);
  if (step === "chat" && state.takes.get(question)?.sent) { callConnected = true; callIntroduced = true; callHeard.add(question); }
  persistWork();
  setStatus();
  render();
  document.querySelector(".pilot-scroll").scrollTop = 0;
  byId("heading").focus({ preventScroll: true });
  if (step === "dub") {
    startOriginal();
    if (question === 5 && state.takes.has(5)) void prepareCallAudio();
  }
  if (step === "chat") {
    const playOnEntry = callConnected && (afterReply || !callHeard.has(question));
    if (state.callAudio) {
      if (playOnEntry) void playCallQuestion({ afterReply });
    } else {
      void prepareCallAudio().then(() => {
        if (playOnEntry && state.callAudio && state.step === "chat" && state.q === question) {
          void playCallQuestion({ afterReply });
        }
      });
    }
  }
}

function questionAvailable(number) {
  if (!state.ready) return false;
  if (developerMode) return true;
  if (number <= 5) return stepAvailable("dub") && (number === 1 || state.takes.has(number - 1));
  if (number <= 10) return stepAvailable("chat") && (number === 6 || !!state.takes.get(number - 1)?.sent);
  return stepAvailable("task") && Array.from({ length: number - 11 }, (_, index) => index + 11)
    .every(preparation => state.prepared.has(preparation));
}

function goQuestion(number, options) {
  if (!Number.isInteger(number) || number < 1 || number > 15 || !questionAvailable(number)) return;
  go(number < 6 ? "dub" : number < 11 ? "chat" : "task", number, options);
}

function openDeveloperHash() {
  if (!state.ready || state.busy || state.recording) return;
  if (location.hash === "#watch") return go("watch");
  const match = /^#q([1-9]|1[0-5])$/.exec(location.hash);
  if (match) goQuestion(Number(match[1]));
}

function renderVoiceCall(heard, held, take) {
  const question = questions[state.q - 6];
  const paused = callPlayback?.paused;
  const speaking = !!callPlayback && !paused;
  const complete = state.q === 10 && take?.sent;
  const phase = !callIntroduced ? "intro" : !callConnected ? "incoming" : speaking ? "speaking" :
    paused ? "paused" : state.recording ? "recording" : complete ? "complete" : "ready";

  callPanel.dataset.phase = phase;
  byId("caller-status").textContent = phase === "intro" ? "" : phase === "incoming" ? "Calling" :
    speaking ? "Speaking" : paused ? "Paused" : complete ? "Call ended" : "Listening";
  byId("call-state").textContent = phase === "intro" ? "Before the call" : phase === "incoming" ? "Incoming call" :
    speaking ? "Listen" : paused ? "Question paused" : state.recording ? "Recording" :
    complete ? "Call complete" : take?.sent ? "Reply sent" : "Your turn";
  byId("call-question").textContent = phase === "intro" ? state.media.callContext :
    !callConnected ? state.caller.name + " is calling." : heard ? question.en :
    paused ? "Continue when you’re ready." : state.caller.name + " is speaking.";
  const intro = byId("call-intro-copy");
  const startCall = byId("call-intro-ready");
  const retryAudio = !state.callAudio && callAudioFailed;
  intro.hidden = phase !== "intro";
  intro.textContent = state.callAudio ? state.caller.intro
    : retryAudio ? "The call audio could not load." : "Loading call audio…";
  startCall.textContent = retryAudio ? "Try again" : "Continue";
  startCall.disabled = !state.callAudio && !retryAudio;
  if (callConnected && !state.callAudio) {
    byId("call-state").textContent = retryAudio ? "Call audio unavailable" : "Loading call audio…";
  }
  const translation = byId("call-zh");
  if (translation.textContent !== question.zh) translation.textContent = question.zh;
  translation.setAttribute("aria-hidden", String(!heard));

  byId("call-intro-ready").hidden = phase !== "intro";
  answerCall.hidden = phase !== "incoming";
  const replay = byId("call-replay");
  replay.hidden = !callConnected;
  replay.disabled = held || (!state.callAudio && !retryAudio);
  replay.textContent = retryAudio ? "Try again" :
    speaking ? "Pause question" : paused ? "Continue question" : "Replay question";
}

function renderTask() {
  const { task, q, notes } = state;
  const prep = q < 15;
  const step = q - 11;
  byId("task-prompt").textContent = task.task;
  byId("task-grid").dataset.phase = prep ? "prepare" : "record";
  byId("task-preparation").hidden = !prep;
  if (prep) {
    const point = task.points[step];
    byId("task-part").textContent = "Part " + (step + 1) + " of " + task.points.length;
    byId("task-question").textContent = point.prompt;
    byId("task-hint").textContent = point.hint;
    if (note.value !== notes[step]) note.value = notes[step];
    note.readOnly = state.passed;
  }
  byId("points").replaceChildren(...task.points.map((point, index) => {
    const item = document.createElement("li");
    if (prep && index === step) item.setAttribute("aria-current", "step");
    const prompt = document.createElement("span");
    prompt.className = "task-outline-question";
    prompt.textContent = point.prompt;
    item.append(prompt);
    if (notes[index].trim() && (!prep || index !== step)) {
      const savedNote = document.createElement("span");
      savedNote.className = "note";
      savedNote.textContent = notes[index];
      item.append(savedNote);
    }
    return item;
  }));
}

function hasAnswer(number) {
  if (number > 10 && number < 15) return state.prepared.has(number) || !!state.notes[number - 11].trim();
  const take = state.takes.get(number);
  return number >= 6 && number <= 10 ? !!take?.sent : !!take;
}

function updateProgress() {
  let answered = 0;
  for (const [index, button] of jumpButtons.entries()) {
    const done = hasAnswer(index + 1);
    button.classList.toggle("done", done);
    if (done) answered++;
  }
  const meter = byId("work-progress");
  const content = window.UnlockPracticeChrome.stageProgress(state.passed
    ? { status: "complete" } : { now: answered, max: jumpButtons.length, unit: "questions" });
  if (meter.innerHTML !== content) meter.innerHTML = content;
}

function paintDubTranscript(clip) {
  if (transcriptClip === clip) return;
  transcriptClip = clip;
  highlightDub(dubNodes, -1);
  const cues = clip.lines.map(line => {
    const caption = captionCues.find(cue => cue.id === line.id);
    return {
      en: line.words.map(word => word.text).join(" "),
      start: line.words[0].start ?? caption.start,
      end: line.words.at(-1).end ?? caption.end,
      words: line.words.map(word => [word.start, word.end])
    };
  });
  const timing = sentenceFollow.transcript(cues, text => [...text.matchAll(/\S+/g)]);
  dubTimeline = timing.timeline;
  dubNodes = dubTimeline.map(() => []);
  const fragment = document.createDocumentFragment();
  for (const row of timing.rows) {
    if (fragment.hasChildNodes()) fragment.append(" ");
    for (const { text, id } of row) {
      if (id === null) {
        fragment.append(text);
        continue;
      }
      const sentence = document.createElement("span");
      sentence.className = "dub-phrase";
      sentence.textContent = text;
      fragment.append(sentence);
      dubNodes[id].push(sentence);
    }
  }
  byId("line").replaceChildren(fragment);
}

function setDubCaption(value) {
  if (dubTranslation.textContent !== value) dubTranslation.textContent = value;
  const hidden = String(!value);
  if (dubTranslation.getAttribute("aria-hidden") !== hidden) dubTranslation.setAttribute("aria-hidden", hidden);
}

function clearDubCaption() { setDubCaption(""); }

function syncDubCaption(time) {
  if (state.step !== "dub" || !transcriptClip || video.seeking) return;
  const shownTime = dubEndFrame.hidden ? time : savedEndFrameTime;
  const caption = captionCues.find(cue => cue.start <= shownTime && shownTime < cue.end);
  setDubCaption(caption?.zh ?? "");

  highlightDub(dubNodes, sentenceFollow.at(dubTimeline, shownTime));
}

let dubFrameTime = 0;

function clearDubEndFrame() {
  savedEndFrameTime = null;
  dubEndFrame.hidden = true;
}

function syncDubProgress(time) {
  const { start, end } = transcriptClip;
  const progress = Math.min(1, Math.max(0, (time - start) / (end - start)));
  if (dubProgress.value === progress) return;
  dubProgress.value = progress;
  const elapsed = formatTime(progress === 1 ? Math.round(end - start) : progress * (end - start));
  if (dubElapsed.textContent !== elapsed) dubElapsed.textContent = elapsed;
  dubProgress.parentElement.style.setProperty("--dub-progress", progress);
}

function presentDubFrame(time) {
  if (state.step !== "dub" || !transcriptClip || video.seeking) return;
  if (state.playback) syncDubProgress(time);
  // Keep the last frame for this question on screen while the remaining voice plays.
  const end = transcriptClip.lastCaptionEnds;
  if (state.playback && time >= end - .25 && endFrameContext) {
    // The decoder may already expose the next frame when the presentation callback runs.
    if (time < end - .075 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      if (dubEndFrame.width !== video.videoWidth || dubEndFrame.height !== video.videoHeight) {
        dubEndFrame.width = video.videoWidth;
        dubEndFrame.height = video.videoHeight;
      }
      endFrameContext.drawImage(video, 0, 0);
      savedEndFrameTime = time;
    } else if (time >= end && savedEndFrameTime !== null) {
      dubEndFrame.hidden = false;
    }
  }
  syncDubCaption(time);
}

function dubVideoFrame(_, frame) {
  dubFrameTime = frame.mediaTime;
  if (state.step === "watch") syncOpeningTranscript(dubFrameTime);
  else presentDubFrame(dubFrameTime);
  video.requestVideoFrameCallback(dubVideoFrame);
}

function render() {
  updateQuality();
  const { step, q, busy, recording, playback } = state;
  const held = busy || !!recording;
  for (const stage of ["vocabulary", "podcast"]) byId(stage + "-tab").setAttribute("aria-disabled", String(held));
  const [heading, instruction = ""] = controlText[step];
  const isWatch = step === "watch";
  const isFinal = step === "task" && q === 15;
  const isChat = step === "chat";
  const needsAudio = step === "dub" || isChat || isFinal;
  const heardCallQuestion = isChat && callConnected && callHeard.has(q);
  const take = state.takes.get(q);
  const canContinue = isFinal ? !!take : developerMode || (step === "dub" ? !!take : !isChat || !!take?.sent);
  for (const [index, button] of jumpButtons.entries()) {
    button.disabled = held || !questionAvailable(index + 1);
    if ((step === "watch" ? 1 : q) === index + 1) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
  byId("heading").textContent = isFinal ? "Record Task 2" : heading;
  const instructionLine = byId("instruction");
  instructionLine.textContent = isFinal ? "Use your notes to give one complete answer." : instruction;
  instructionLine.hidden = isWatch;
  byId("position").textContent = "Q" + (step === "watch" ? 1 : q) + " of 15";
  byId("exercise").dataset.step = step;
  byId("player-frame").hidden = step !== "watch" && step !== "dub";
  byId("dub-subtitles").hidden = step !== "dub";
  originalToggle.hidden = step !== "dub";
  const fullVideo = byId("full-video");
  fullVideo.hidden = step === "watch" || step === "task";
  fullVideo.disabled = held || (isChat && callIntroduced && !callConnected);
  fullVideo.textContent = isChat ? "Rewatch video" : "Full video";
  for (const name of ["watch", "dub", "chat", "task"]) byId(name + "-panel").hidden = name !== step;
  updateProgress();
  if (step === "dub") {
    const clip = clips[q - 1];
    byId("clip-title").textContent = "Question " + q;
    byId("clip-time").textContent = formatTime(clip.start) + " to " + formatTime(clip.end);
    paintDubTranscript(clip);
    byId("dub-duration").textContent = formatTime(Math.round(clip.end - clip.start));
    if (scriptTranslation.textContent !== clip.zh) scriptTranslation.textContent = clip.zh;
    scriptTranslation.setAttribute("aria-hidden", String(!state.heard));
    const listening = playback?.kind === "original";
    const reviewing = playback?.kind === "review";
    const playing = reviewing ? !answer.paused : listening && !video.paused;
    const label = reviewing ? (playing ? "Pause your dub" : "Continue your dub")
      : playing ? "Pause original" : listening ? "Continue original" : state.heard ? "Replay original" : "Play original";
    originalToggle.setAttribute("aria-label", label);
    originalToggle.title = label;
    const icon = playing ? "pause" : "play";
    if (originalToggle.firstElementChild?.dataset.unlockIcon !== icon) {
      originalToggle.innerHTML = window.UnlockIcons.svg(icon);
    }
    originalToggle.disabled = held;
  }
  if (isChat) renderVoiceCall(heardCallQuestion, held, take);
  if (step === "task") renderTask();
  const responsePanel = step === "dub" ? dubPanel : isChat ? byId("call-response-slot") : status.parentElement;
  if (response.parentElement !== responsePanel) {
    if (responsePanel === status.parentElement) status.before(response);
    else responsePanel.append(response);
  }
  response.hidden = !needsAudio || (isChat && !heardCallQuestion);
  const previous = byId("previous");
  previous.disabled = held || isWatch;
  setDockAction(previous, "Previous", "arrow-left");
  const next = byId("next");
  next.disabled = held || !(isWatch ? stepAvailable("dub") : canContinue) || (isFinal && state.passed);
  const nextLabel = isFinal ? (state.passed ? "Finished" : "Finish") :
    step === "task" ? (q === 14 ? "Review and record" : "Next part") :
    isChat && q === 10 && take?.sent ? "Prepare Task 2" : "Next";
  setDockAction(next, nextLabel, nextLabel === "Next" ? "arrow-right" : undefined);
  byId("recording-help").textContent = recording
    ? (step === "dub" ? "Recording. Tap Stop recording when you finish." : "Recording your voice…")
    : step === "dub"
    ? (!state.heard ? "Listen to the full original before recording." :
      take ? "Listen back, or record again." : "The clip plays silently while you speak.")
    : isChat ? (take?.sent ? "Voice reply sent." : "Reply in English.")
    : state.passed ? "Listen back to your finished talk." : "Record your complete talk in one take.";
  const showTake = needsAudio && !!take;
  byId("take").hidden = !showTake || !!recording;
  answer.hidden = step === "dub" || isChat;
  byId("call-take-player").hidden = !isChat || !showTake || !!recording;
  reviewDub.hidden = step !== "dub";
  reviewDub.disabled = held;
  reviewDub.textContent = playback?.kind === "review"
    ? (answer.paused ? "Continue my dub" : "Pause my dub") : "Play my dub";
  if (showTake && answer.getAttribute("src") !== take.url) answer.src = take.url;
  if (!showTake && answer.hasAttribute("src")) {
    answer.removeAttribute("src");
    answer.load();
  }
  if (isChat && showTake) syncCallTake();
  record.textContent = recording ? "Stop recording" : take ? "Record again" :
    step === "dub" ? "Action Now!!!" : isChat ? "Record a reply" : "Record talk";
  if (step === "dub" && !recording && !take) record.setAttribute("aria-label", "Action Now!!! Start recording dubbing");
  else record.removeAttribute("aria-label");
  record.toggleAttribute("data-recording", !!recording);
  record.disabled = busy || (step === "dub" && !recording && (!state.heard || playback?.kind === "original")) ||
    (isChat && (!heardCallQuestion || !!take?.sent || !!callPlayback));
  record.hidden = state.passed || (isChat && !!take?.sent);
  sendReply.hidden = !isChat || !take || take.sent || held;
}

function trackWatch() {
  if (state.step !== "watch" || !Number.isFinite(video.duration)) return;
  watchRanges=UnlockAV.ranges(video,watchRanges);
  const seconds=watchRanges.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,video.duration)-a),0);
  byId("viewed").value = state.watched ? 1 : Math.min(1, seconds / video.duration);
  if (video.ended) state.watchReachedEnd = true;
  if (state.watchReachedEnd && seconds >= video.duration - .85) {
    if (!state.watched) {
      state.watched = true;
      byId("viewed").value = 1;
      setStatus();
      persistWork();
      render();
    }
  } else if (video.ended && !state.watched) {
    setStatus("Watch the parts you skipped before you start dubbing.");
  }
}

function finishClip() {
  const playback = state.playback;
  if (!playback) return;
  syncDubProgress(playback.end);
  if (playback.kind === "review") {
    playback.videoFinished = true;
    video.pause();
  } else {
    stopPlayback();
    if (playback.kind === "original") {
      state.heard = true;
      syncDubCaption(useVideoFrames ? dubFrameTime : video.currentTime);
    }
  }
  render();
}

function checkClipEnd(playback) {
  if (!playback?.started || video.paused || video.seeking || video.currentTime < playback.end) return false;
  finishClip();
  return true;
}

function monitorClip(playback) {
  if (state.playback !== playback || !playback.started || video.paused) return;
  if (!useVideoFrames) presentDubFrame(video.currentTime);
  if (!checkClipEnd(playback)) requestAnimationFrame(() => monitorClip(playback));
}

function seekVideo(time) {
  if (video.error) return Promise.reject(new Error("Video unavailable"));
  if (Math.abs(video.currentTime - time) < .015 && !video.seeking) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const bound = setTimeout(() => {
      clearSeek();
      reject(new Error("The video could not reach this clip."));
    }, 18000);
    function clearSeek() {
      clearTimeout(bound);
      video.removeEventListener("seeked", ready);
      video.removeEventListener("error", failed);
    }
    function failed() {
      clearSeek();
      reject(new Error("Video unavailable"));
    }
    function ready() {
      clearSeek();
      resolve();
    }
    video.addEventListener("error", failed, { once: true });
    video.addEventListener("seeked", ready, { once: true });
    video.currentTime = time;
  });
}

async function playClip(kind) {
  const clip = clips[state.q - 1];
  const playback = { kind, start: clip.start, end: clip.end, started: true };
  stopPlayback();
  clearDubEndFrame();
  syncDubProgress(clip.start);
  const start = async () => {
    await seekVideo(clip.start);
    video.muted = kind !== "original";
    await boundedPlay();
  };
  try {
    await start();
  } catch (error) {
    // Reconnect only before the saved voice starts. Never replace a live capture.
    if (kind !== "review" || state.recording || error.name === "NotAllowedError" ||
        state.step !== "dub" || clips[state.q - 1] !== clip) throw error;
    video.pause();
    setStatus("Reconnecting video for your dub…");
    video.src = movieSources[movieIndex];
    await start();
    setStatus();
  }
  state.playback = playback;
  requestAnimationFrame(() => monitorClip(playback));
}

async function playOriginal(playback, fromStart) {
  const attempt = {};
  playback.attempt = attempt;
  playback.started = false;
  video.muted = false;
  setStatus();
  try {
    const seek = fromStart ? seekVideo(playback.start) : Promise.resolve();
    // Request audio in the same browser gesture as question navigation.
    const play = video.play();
    render();
    await Promise.all([seek, play]);
    if (state.playback !== playback || playback.attempt !== attempt) return;
    playback.started = true;
    requestAnimationFrame(() => monitorClip(playback));
    render();
  } catch (error) {
    if (state.playback !== playback || playback.attempt !== attempt) return;
    stopPlayback();
    setStatus(error.name === "NotAllowedError" ? "Press play on the video to start." :
      "The clip could not play. Try listening again.");
    render();
  }
}

function startOriginal() {
  const { start, end } = clips[state.q - 1];
  stopPlayback();
  clearDubEndFrame();
  syncDubProgress(start);
  answer.pause();
  const playback = { kind: "original", start, end, started: false };
  state.playback = playback;
  void playOriginal(playback, true);
}

function listen() {
  const playback = state.playback;
  if (playback?.kind !== "original") return startOriginal();
  if (video.paused) return void playOriginal(playback, false);
  playback.attempt = null;
  video.pause();
  render();
}

function workSnapshot() {
  return { watchRanges, watchReachedEnd:state.watchReachedEnd, watched: state.watched, step: state.step, question: state.q, takes: state.takes,
    notes: state.notes, prepared: [...state.prepared], watchPosition: state.watchPosition };
}

function persistWork() {
  if (!work || !state.ready || completedAt) return true;
  try {
    revision = work.save(revision, workSnapshot());
    return true;
  } catch (error) {
    setStatus(error.message || "Your work could not be saved. Reload and try again.");
    return false;
  }
}

function stopRecording() {
  const session = state.recording;
  if (!session || session.stopping) return;
  session.stopping = true;
  stopPlayback();
  state.busy = true;
  session.capture.stop();
  render();
}

async function startRecording() {
  if (state.recording) return stopRecording();
  if (state.passed || state.busy || (state.step === "dub" && (!state.heard || state.playback?.kind === "original")) ||
      (state.step === "chat" && (!callConnected || !callHeard.has(state.q) || callPlayback))) return;
  const q = state.q;
  let capture;
  let failed = false;
  state.busy = true;
  stopPlayback();
  stopSpeech();
  answer.pause();
  setStatus();
  render();
  try {
    work.guard(revision);
    capture = await work.beginRecording();
    state.recording = { capture, stopping: false };
    const captured = capture.result.then(clip => ({ clip }), error => ({ error }));
    if (state.step === "dub") {
      try { await playClip("dubbing"); }
      catch (error) { capture.cancel(); failed = true; throw error; }
    }
    state.busy = false;
    render();
    const { clip, error } = await captured;
    if (error) throw error;
    if (clip) {
      const take = await work.take(clip, { sent: false });
      const prior = state.takes.get(q);
      state.takes.set(q, take);
      if (!persistWork()) {
        if (prior) state.takes.set(q, prior);
        else state.takes.delete(q);
      } else if (state.step === "chat") callMotion.show("acknowledge");
      else if (state.step === "dub" && q === 5) void prepareCallAudio();
    }
  } catch (error) {
    stopPlayback();
    setStatus(failed ? "The video could not play. Try recording again." : error.message || "The recording could not start.");
  } finally {
    state.recording = null;
    state.busy = false;
    render();
  }
}

if (useVideoFrames) video.requestVideoFrameCallback(dubVideoFrame);
video.addEventListener("loadedmetadata", refreshMainVideoTracks);
for (const event of ["webkitbeginfullscreen", "webkitendfullscreen"]) video.addEventListener(event, refreshMainVideoTracks);
document.addEventListener("fullscreenchange", refreshMainVideoTracks);
video.addEventListener("seeked", () => {
  syncOpeningTranscript();
  syncDubCaption(video.currentTime);
});
video.addEventListener("timeupdate", () => {
  trackWatch();
  syncOpeningTranscript();
  if (!useVideoFrames) presentDubFrame(video.currentTime);
  checkClipEnd(state.playback);
});
video.addEventListener("ended", () => {
  trackWatch();
  if (video.ended && state.playback?.started) finishClip();
});

video.addEventListener("play", () => { if (state.step === "watch") setStatus(); });
originalToggle.addEventListener("click", () => {
  if (state.playback?.kind === "review") void toggleDubReview();
  else listen();
});
record.addEventListener("click", startRecording);

function syncCallTake() {
  const take = state.takes.get(state.q);
  if (state.step !== "chat" || !take) return;
  const hasDuration = answer.readyState >= HTMLMediaElement.HAVE_METADATA &&
    Number.isFinite(answer.duration) && answer.duration > 0;
  const duration = hasDuration ? answer.duration : take.seconds || 0;
  const current = Math.max(0, answer.currentTime);
  const playing = !answer.paused && !answer.ended;
  const toggle = byId("call-take-toggle");
  toggle.toggleAttribute("data-playing", playing);
  toggle.setAttribute("aria-label", playing ? "Pause your reply" : "Play your reply");
  byId("call-take-progress").value = duration ? Math.min(1, current / duration) : 0;
  const total = Math.ceil(duration);
  byId("call-take-time").textContent = formatTime(answer.ended && total ? total : current) + " / " + formatTime(total);
}

for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended"]) {
  answer.addEventListener(event, syncCallTake);
}

byId("call-take-toggle").addEventListener("click", async () => {
  if (state.step !== "chat" || state.recording || !state.takes.has(state.q)) return;
  if (!answer.paused && !answer.ended) {
    answer.pause();
    return;
  }
  if (answer.ended) answer.currentTime = 0;
  try {
    await answer.play();
  } catch {
    setStatus("Your reply could not play. Try again.");
  }
});

answer.addEventListener("play", () => {
  if (state.playback?.kind === "review") return;
  stopPlayback();
  stopSpeech();
  render();
});
answer.addEventListener("ended", () => {
  if (state.playback?.kind !== "review") return;
  stopPlayback();
  render();
});
async function toggleDubReview() {
  if (state.busy || state.recording) return;
  const review = state.playback?.kind === "review" ? state.playback : null;
  if (review && !answer.paused) {
    video.pause();
    answer.pause();
    render();
    return;
  }
  state.busy = true;
  setStatus();
  render();
  try {
    if (review) {
      const resumed = { ...review };
      state.playback = resumed;
      if (resumed.videoFinished) {
        await answer.play();
      } else {
        await Promise.all([boundedPlay(), answer.play()]);
        requestAnimationFrame(() => monitorClip(resumed));
      }
    } else {
      await playClip("review");
      answer.currentTime = 0;
      await answer.play();
    }
  } catch {
    stopPlayback();
    answer.pause();
    setStatus("Your dubbing could not play. Try again.");
  } finally {
    state.busy = false;
    render();
  }
}
reviewDub.addEventListener("click", toggleDubReview);
sendReply.addEventListener("click", () => {
  const take = state.takes.get(state.q);
  if (state.passed || state.step !== "chat" || !take || take.sent) return;
  take.sent = true;
  if (!persistWork()) { take.sent = false; return; }
  answer.pause();
  if (state.q < 10) goQuestion(state.q + 1, { afterReply: true });
  else render();
});
byId("previous").addEventListener("click", () => {
  if (state.q === 1) go("watch");
  else goQuestion(state.q - 1);
});
byId("next").addEventListener("click", async () => {
  if (state.step === "watch") {
    go("dub");
  } else if (state.q === 15) {
    if (state.busy || completedAt) return;
    state.busy = true;
    render();
    try {
      const submitted = await work.finish(revision, workSnapshot());
      revision = submitted.revision;
      completedAt = submitted.completedAt;
      state.passed = true;
      setStatus("Speaking practice complete.");
      work.showDownload(byId("speaking-download"), completedAt);
    } catch (error) { setStatus(error.message); }
    finally { state.busy = false; render(); }
  } else {
    if (state.step === "task") state.prepared.add(state.q);
    goQuestion(state.q + 1);
  }
});
note.addEventListener("input", () => {
  if (state.passed) return;
  state.notes[state.q - 11] = note.value;
  persistWork();
  updateProgress();
});
byId("questions-tab").addEventListener("click", () =>
  byId(state.ready ? "heading" : "speaking-launch-title").focus({ preventScroll: true }));
for (const stage of ["vocabulary", "podcast"]) {
  byId(stage + "-tab").addEventListener("click", event => {
    if (state.busy || state.recording) event.preventDefault();
  });
}
for (const button of stepButtons) button.addEventListener("click", () => {
  if (button.id === "full-video" && state.step === "chat") openCallVideo();
  else go(button.dataset.step);
});
window.addEventListener("pagehide", () => {
  stopSpeech();
  callVideo.pause();
  state.recording?.capture.cancel();
});

function mountSpeakingPreview() {
  let starting = true;
  preview.mount({
    student: learner,
    learnerPage: true,
    busy: () => state.busy || Boolean(state.recording),
    targets: () => [
      { value: "watch", text: "Opening video" },
      ...Array.from({ length: 15 }, (_, index) => ({
        value: "q" + (index + 1), text: "Q" + (index + 1)
      }))
    ],
    enter(previewLearner) {
      // Choose the preview identity before restoring work. Changing identities later reloads the page.
      if (!starting) return;
      learner = previewLearner;
      developerMode = true;
      showPracticeLearner();
    },
    open(target) {
      currentURL.searchParams.set("stage", "questions");
      currentURL.hash = target;
      history.replaceState(history.state, "", currentURL.href);
      if (starting) return;
      if (developerMode && state.ready) openDeveloperHash();
      else location.reload();
    },
    leave() {
      if (window.UnlockSession.current()?.role === "teacher") return;
      currentURL.hash = "";
      history.replaceState(history.state, "", currentURL.href);
      location.reload();
    }
  });
  starting = false;
  if (developerMode) window.addEventListener("hashchange", openDeveloperHash);
}

mountSpeakingPreview();
render();
async function loadLessonIfNeeded(retry = false) {
  if (state.ready || loadingLesson || (!retry && !lessonRetry.hidden)) return;
  loadingLesson = true;
  try { await readLesson(retry); }
  catch (error) { showLessonEntrance(error.message || "The exercise could not be loaded. Reload and try again."); }
  finally { loadingLesson = false; }
}

lessonRetry.addEventListener("click", () => void loadLessonIfNeeded(true));

window.addEventListener("storage", event => {
  if (event.key?.startsWith("unlock.practice.speaking.")) void loadLessonIfNeeded();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void loadLessonIfNeeded();
});
void loadLessonIfNeeded();
