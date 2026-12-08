"use strict";

(() => {
  const labels = {
    "登录":"Sign in", "早读任务":"Morning Tasks", "课前词汇学练":"Pre-Class Vocabulary", "单元练习":"Unit Practice",
    "已练过":"Practised", "未作答":"Unanswered", "答对":"Correct", "待巩固":"Needs Practice", "已锁定":"Locked",
    "首次":"First Attempt", "二次":"Second Attempt", "答案":"Answer", "正确答案":"Correct Answer", "例句译文":"Example Translation",
    "释义提示":"Definition Hint", "正确拼写":"Correct Spelling", "重试听音":"Retry Audio",
    "听完单词和例句后作答。":"Listen to the word and example.",
    "请点按继续播放音频。":"Select Retry Audio.", "音频暂时无法播放。":"Audio could not play.",
    "听音进度暂时无法保存。":"Could not save progress.",
    "选出合适的中文词义。":"Choose the matching Chinese meaning.",
    "选出合适的中文词义":"Choose the matching Chinese meaning", "选择中文词义":"Choose the Chinese meaning",
    "听单词音频并输入完整拼写。输完后自动检查。":"Listen and type the full spelling. Your answer is checked automatically.",
    "先点一个英文词，再点对应的中文词义。":"Select an English word, then its Chinese meaning.",
    "选出最适合填入这个单词中文意思的一句。":"Choose the sentence that best fits this meaning.",
    "正在加载拼写词库。":"Loading spelling words.",
    "暂时无法加载拼写词库，请返回任务选择后重试。":"Could not load these words. Return to the task list and try again.",
    "当前账号尚未分配拼写词库。":"Spelling practice has not been assigned.",
    "音频暂时无法播放，请重试。":"Could not play audio. Try again.",
    "本集材料准备好后会在这里继续。":"This episode is being prepared.",
    "请先停止并保存录音，再返回任务选择。":"Stop and save your recording before returning to the task list.",
    "答对了。":"Correct.", "答错了。":"Incorrect.", "再试一次。":"Try again.",
    "重试答对":"Correct on Retry", "首次答对":"Correct on First Attempt",
    "浏览器未能保存作答，请重试。":"Could not save your response. Try again.",
    "预览作答已保留在当前页面。":"Response saved for this preview.",
    "作答已保存在此浏览器。":"Response saved in this browser.",
    "预览录音可在当前页面回听。":"Recording ready to play in this preview.",
    "录音已保存在此浏览器。":"Recording saved in this browser.",
    "已录音。此浏览器未保存录音入口，可先回听。":"Recording ready to play in this session.",
    "正在保存录音。":"Saving recording.",
    "听写作答区":"Dictation answers", "当前题内容":"Current question", "听写倒计时":"Dictation countdown",
    "整组听写录音":"Dictation recording", "听写播放进度":"Dictation playback progress",
    "听写题目":"Dictation questions", "剩余秒数":"Seconds remaining", "听力播放器":"Listening player",
    "可选音节":"Syllable choices", "中文释义选项":"Chinese meaning options", "词汇例句配图":"Illustration for the example sentence",
    "词汇学练内容":"Vocabulary practice", "本环节词汇进度":"Vocabulary progress", "本次词汇进度":"Vocabulary progress",
    "选择例句":"Choose an example sentence", "拼写输入":"Spelling input", "拼写":"Spelling",
    "输入单词":"Type the word", "选课次":"Choose a lesson", "词卡学习":"Word Cards", "词义配对":"Match Meanings",
    "听音完整拼写":"Listen and Spell", "单元课堂":"Classroom",
    "第 1 节":"Lesson 1", "第 2 节":"Lesson 2", "LS 听说":"Listening and Speaking", "RW 读写":"Reading and Writing",
    "检查当前题":"Check this question", "题号":"Questions", "播客播放器":"Podcast player",
    "Sign in 登录":"Sign in", "Choose a student 选择学生":"Choose a student",
    "前移":"Move Earlier", "后移":"Move Later", "已选顺序":"Selected order", "给定句首":"Given sentence opening",
    "正在等待麦克风授权。":"Waiting for microphone access.",
    "正在载入本集……":"Loading episode.", "本集暂时载入失败。":"Could not load this episode.",
    "重试载入本集":"Retry Episode", "正在准备本集的同步字幕和练习。":"Preparing captions and exercises.",
    "阅读原文":"Reading passage", "讲评题号":"Review question numbers", "作答题号":"Question numbers", "自检题号":"Self-check question numbers"
  };
  const copyTargets = [
    "#login-title .visually-hidden", "#student-choices > legend", "#login-form legend", "fieldset#student-picker > legend", ".unit-practice-flag",
    "#track-select option", "#lesson-select option", "#classroom-unit-list optgroup",
    "#practice-surface select option", "#task-menu option", "[data-order-shift]",
    "#confirm-message", "#answer-list h3", "#answer-list label", "#answer-list .answer-tag",
    "#answer-list .answer-line > span:first-child", "#answer-list .answer-line > strong",
    ".pcv-review dt", ".word-match-directions", ".hw-vocab-instruction", ".pcv-directions",
    "[data-study-instruction]", "[data-study-retry]", "[data-study-reveal] strong", "[data-study-definition] strong",
    "#spelling-status", "#spelling-audio-status", "#spelling-correction > span", "p.study-card-instruction",
    "#episode-position", "#episode-load-message", "#episode-retry", "#podcast-instruction", "#assignment-context", "#spelling-schedule",
    ".hw-vocab-verdict", ".hw-vocab-audio-status", "#player-status", "#reading-status",
    "#p1-status", "#p1-record-status", "#p1-writing-status", "#progress-summary", "#pick-status",
    ".read-aloud-brief .status", "#set-status", "#checkpoint-heading .status"
  ].join(",");
  const rules = [
    [/^第\s*(\d+)\s*题$/, "Question $1"],
    [/^第\s*(\d+)\s*轮，第\s*(\d+)\s*集，共\s*(\d+)\s*集$/, "Round $1, Episode $2 of $3"],
    [/^第\s*(\d+)\s*轮，第\s*(\d+)\s*\/\s*(\d+)\s*组$/, "Round $1, Set $2 of $3"],
    [/^第\s*(\d+)\s*题，.*$/, "Question $1"],
    [/^第\s*(\d+)\s*节$/, "Lesson $1"],
    [/^第\s*(\d+)\s*题单词音频$/, "Word $1 audio"],
    [/^重听第\s*(\d+)\s*题听写$/, "Replay word $1"],
    [/^撤回\s+(.+)$/, "Remove $1"],
    [/^前移\s+(.+)$/, "Move $1 earlier"],
    [/^后移\s+(.+)$/, "Move $1 later"],
    [/^跳到摘要第\s*(\d+)\s*空$/, "Go to summary blank $1"],
    [/^(Week \d+)\s+第\s*\d+\s*周$/, "$1"],
    [/^(Listening|Speaking|Reading|Writing)\s*(\d+)\s*(听力|口语|阅读|写作)\s*\d*$/, "$1 $2"],
    [/^已填写\s*(\d+\s*\/\s*\d+)$/, "$1 answered"],
    [/^已订正\s*(\d+\s*\/\s*\d+)$/, "$1 corrected"],
    [/^还有\s*(\d+)\s*道题未填写。可以返回作答，也可以提交当前作答。$/,
      "$1 unanswered. Keep working or submit your current responses."]
  ];

  function english(value, splitBilingual = false) {
    const source = value.trim();
    if (!/[\u3400-\u9fff]/.test(source)) return value;
    let translated = labels[source];
    if (!translated) {
      const rule = rules.find(([pattern]) => pattern.test(source));
      if (rule) translated = source.replace(...rule);
    }
    if (!translated && splitBilingual) {
      const parts = source.match(/^([A-Za-z][^\u3400-\u9fff]*?)\s+[\u3400-\u9fff][\s\S]*$/);
      if (parts) translated = parts[1].trim();
    }
    return translated ? value.replace(source, translated) : value;
  }

  function updateText(element) {
    if (element.tagName === "OPTGROUP") {
      const changed = english(element.label, true);
      if (element.label !== changed) element.label = changed;
      return;
    }
    const text = element.querySelector(":scope > .student-question-line > .student-question-text") || element;
    const original = text.textContent;
    if (!text.childElementCount) {
      const result = english(original, element.tagName === "OPTION");
      if (result !== original) {
        if (element.tagName === "OPTION" && !element.hasAttribute("value")) element.value = element.value;
        text.textContent = result;
        if (element.lang.startsWith("zh")) element.lang = "en";
      }
    }
  }

  function refresh() {
    for (const el of document.querySelectorAll(copyTargets)) {
      if (!el.closest("#workspace[data-role='teacher'], #student-guide-dialog")) updateText(el);
    }
    for (const el of document.querySelectorAll("[aria-label],input[placeholder],textarea[placeholder],img[alt],iframe[title]")) {
      if (el.closest("#workspace[data-role='teacher'], #student-guide-dialog, #episode-lines, .checkpoint-options, .episode-lines, .study-card-choices, .word-match-board")) continue;
      for (const attr of ["aria-label", "placeholder", "alt", "title"]) {
        const value = el.getAttribute(attr);
        if (!value) continue;
        const result = english(value, attr === "aria-label" || (attr === "title" && el.matches("#p1-comic")));
        if (result !== value) el.setAttribute(attr,result);
      }
    }
  }

  let queued = false;
  const observer = new MutationObserver(records => {
    if (queued || records.every(record => record.target.closest?.("#student-guide-dialog"))) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      refresh();
    }, 0);
  });
  observer.observe(document.body, {subtree:true, childList:true, characterData:true});
  refresh();
})();
