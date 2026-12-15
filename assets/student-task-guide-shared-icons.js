"use strict";

(() => {
  const selector = [
    "#podcast-title", "#reading-brief-title", "#reading-title", "#spelling-title",
    "#episode-checkpoint-title", "#step-title", "#wd-heading", "#pcv-heading", ".study-card-word",
    "#set:not(:has(.wd-question, #pcv-heading)) #phase-title",
    "[data-hw-heading]", "#dictation-title",
    ".question-card h2[data-guide-type]", "#p1-questions .q-prompt",
    "#question-screen > .screen-content > .q-prompt"
  ].join(",");
  const visible = node => Boolean(node?.getClientRects().length && getComputedStyle(node).visibility !== "hidden");
  const help = (title, ...steps) => ({ title, steps });
  const compact = value => value?.replace(/\s+/g, " ").trim() || "";
  const has = (container, query) => Boolean(container?.querySelector(query));

  function requirement(instruction) {
    if (/\bone word,\s*one number,\s*or one of each\b/i.test(instruction)) {
      return "每个空填一个英文单词、一个数字，或一个英文单词加一个数字。";
    }
    const limit = instruction.match(/\b(NO MORE THAN\s+)?(ONE|TWO|THREE|FOUR|FIVE|\d+)[ -]+WORDS?(?:\s+(AND\/OR|AND|OR)\s+(?:ONE|A)\s+NUMBER)?\b/i);
    if (limit) {
      const numbers = {ONE:"一个", TWO:"两个", THREE:"三个", FOUR:"四个", FIVE:"五个"};
      const count = (numbers[limit[2].toUpperCase()] ?? limit[2] + " 个") + "英文单词";
      const qty = limit[1] ? "最多写" : "写";
      const join = limit[3]?.toUpperCase();
      if (join === "AND/OR") return "每个空可以" + qty + count + "，也可以只填一个数字，或把两者一起填入。";
      if (join === "OR") return "每个空" + qty + count + "，或只填一个数字。";
      if (join === "AND") return "每个空" + qty + count + "，并填一个数字。";
      return "每个空" + qty + count + "。";
    }
    if (/\b(?:one|a) number only\b/i.test(instruction)) return "每个空只填一个数字。";
    return "只把空格里缺少的内容填进去，按题目要求写英文或数字。题干里已经印好的部分可直接保留。";
  }

  function podcast(panel) {
    const phase = compact(panel?.querySelector("#pass, .panel-head > .phase")?.textContent);
    if (phase === "Listens complete") return help("听完两遍后要做什么",
      "两遍播客和随听检查已经完成。需要时可以回看中英文字幕。",
      "点击底部的 Start Q1，进入这集播客后面的朗读或口语题。");
    const second = phase === "Second listen" || has(panel, "#transcript.bilingual, #episode-transcript .episode-translation");
    return second
      ? help("第二遍怎么听",
          "点击 Play，从头到尾听第二遍。可以对照同屏的英文和中文字幕，留意每段讲了什么。",
          "出现 Quick Check 时，阅读中英文题干和选项。选对一项后，播客会继续播放。",
          "听完整段并完成随听检查后，按底部的 Start Q1 进入下一步。")
      : help("第一遍怎么听",
          "点击 Play，从头到尾听一遍。跟着英文字幕听，先抓住话题和主要意思。",
          "听完后点击 Second listen 开始第二遍。届时可以对照中英文字幕，听到检查题时按弹窗作答。");
  }

  function vocabulary(container, heading, status) {
    const stage = container?.closest("[data-hw-step]")?.dataset.hwStep;
    if (has(container, ".word-match-board") || /match (words|meanings)/i.test(heading) && stage !== "match") {
      return help("词义配对怎么做",
        "看英文单词和可以选择的中文意思。先选一个待配对的词或空位，再点击对应的卡片，把它们配成一组。",
        "逐组完成。遇到不合适的配对，按页面反馈重新选择；做完当前这组再继续。");
    }
    if (has(container, "[data-study-answer]") || /word card/i.test(heading)) {
      if (/review|report/i.test(heading)) return help("怎么看词卡结果",
        "逐个查看英语单词和例句，核对正确的中文意思。页面显示例句译文时，可以一起对照。",
        "用 Previous Word 和 Next Word 回顾不同单词。");
      if (status) return help("词义选错后怎么做",
        "对照单词和例句复习词义。第一次选错后，页面会给释义提示，可以根据提示再选一次。",
        "如果本词已结算，核对屏幕显示的中文词义和例句译文，再点 Next Word 继续。");
      return help("词卡怎么做",
        "先听英语单词和例句。需要重听时，使用 Replay Word 或 Replay Example。",
        "根据单词在例句中的意思，从中文选项中点选最合适的一项。",
        "看页面反馈。答错时按提示再试一次，或在显示正确词义和例句译文后核对，再用底部的按钮进入下一词。");
    }
    if (stage === "match" || has(container, "[data-hw-options='match']")) return help("怎么选例句",
      "先看当前单词和中文释义。把这个词的意思放进各个例句里读一遍。",
      "选择一个最适合用这个词来补全的例句。按页面反馈订正后，进入下一词。");
    if (/syllable/i.test(heading) || has(container, "[data-wd-piece], .spelling-syllables")) return help("怎么拼接音节",
      "先播放单词音频，听清各部分的顺序。",
      "依照听到的顺序逐个点选音节，把它们拼成一个完整的单词。要改上一项时使用 Undo。",
      "按页面提示核对或提交，完成这一词后继续。");
    if (/review|report|complete|result/i.test(heading)) return help("怎么看本轮结果",
      "查看本轮答题结果，重点核对拼写有误或选错词义的单词。",
      "用页面上的按钮回顾、进入下一轮，或返回练习列表。");
    return help("怎么听音拼写",
      "先播放单词音频，听清读音。根据读音，在输入区填出完整的英文拼写。",
      "输完后看页面的核对反馈。若有拼写提示，请先核对，再按当前页面指示继续。",
      has(container, "[data-hw-recording]") ? "出现录音步骤时，按屏幕提示录下单词或例句，然后继续下一词。" :
        "当前一词完成后，使用 Next Word 或页面显示的按钮继续。");
  }

  function dictation(heading, box) {
    if (/meaning/i.test(heading)) return help("怎么选中文词义",
      "读出屏幕上的英文单词，回想它在这节课里的意思。",
      "在中文选项中只选一项，再按 Submit Meaning。随后进入下一词。");
    if (has(box, "[data-wd-input]") || /listen and spell/i.test(heading)) {
      return help("课前听写怎么做",
        "点击 Play Audio，听清当前单词。需要时可以重播。",
        "在 Full Spelling 中键入完整的英文拼写。大小写按页面说明填写。",
        "点击 Submit 核对。出现重试、音节或词义步骤时，完成当前词的这些步骤再继续。");
    }
    if (/syllable/i.test(heading)) return vocabulary(box, heading, false);
    return help("整组听写怎么做",
      "点击播放，听录音里的题号和单词。把每个单词的完整英文拼写填到相应题号里。",
      "用上方题号切换检查，也可以按页面提供的播放器控制回听。",
      "把整组词核对一遍后再按 Submit。如果出现确认框，先检查提示的空题。");
  }

  function p1(node) {
    const box = node.closest("[data-p1-question]");
    const prompt = compact(box?.querySelector(".p1-explanation[lang^='zh']")?.textContent);
    const rubric = compact(box?.querySelector(".question-instruction")?.textContent);
    switch (box?.dataset.p1Question) {
      case "listening-main":
        return help("怎么做视频主旨题",
          "第一遍完整看完视频后开始作答。需要回顾时，可以重播并对照中英文字幕。",
          "想想整段视频主要在讲什么。从选项中只选一项，既要与视频相符，也要能概括整段内容。",
          "点击 Submit 核对本题，再按 Next 继续。");
      case "listening-detail":
        return help("怎么做视频细节题",
          "先看题干要找的是谁、什么事情或哪个细节，再回看相关片段。重播时可以对照中英文字幕。",
          "按视频实际说法选出一项。点击 Submit 核对本题。");
      case "reading-detail":
        return help("怎么做阅读细节题",
          "打开旁边的阅读材料或有声漫画。圈定题干中的人物、地点或要找的信息，再回原文找到相应位置。",
          "从选项中选一项与原文意思相符的答案。点击 Submit 核对，再继续下一题。");
      case "reading-pair":
        return help("阅读配对怎么做",
          "先读题目里的每一个例子、人物或项目，再到阅读材料中找到相应片段。",
          "在每一行的下拉框中选一个与该行对应的内容。逐行检查，确保已经填完所有配对。",
          "点击 Submit 核对。");
      case "speaking":
        return help("口语预习怎么做",
          "需要时先回看视频，记下与你的回答有关的一两个关键词。",
          prompt || (/two or three sentences/i.test(rubric) ? "用两到三句完整的英语回答，说明题目要求的人物、做法或理由。" : "用英语口头回应题目，并按英文要求说明理由或举例。"),
          "按照屏幕提示点击 Record。说完点 Stop and Save，回听时检查声音是否清楚、回答是否完整。");
      case "writing":
        return help("写作预习怎么做",
          "先看题目要求和左侧材料。选出能支持你答案的一条信息，再用自己的话写。",
          prompt || "在写作框里按英文题目要求写完整的英语句子，达到题目指定的长度。",
          "检查是否答全要求，再点击 Save Response 保存。");
      default:
        return help("视频看完后怎么开始",
          "先从头到尾把视频完整看一遍，系统会在播放完成后开放听力题。",
          "开始答题后，想确认某处内容时可以重播。重播时会显示中英文字幕。");
    }
  }

  function speaking(box, node) {
    const heading = node.textContent;
    if (/^podcast/i.test(heading)) return podcast(box);
    if (/before you read aloud/i.test(heading)) return help("怎么开始口语朗读",
      "先读页面上的故事背景，弄清楚接下来要朗读的是哪段故事。",
      "点击 Start Q1。每题先听范读，再按顺序朗读和录音。");
    if (has(box, "#thread")) return help("怎么回复语音消息",
      "逐条播放对方的语音，找出对方问你的事情。这条语音播放两遍后，可以对照中文。",
      "以页面给出的角色回答，每条用一到三句完整的英语回应。",
      "点击 Record a reply，说完点 Stop recording。回听后点 Send，确认录音出现在当前消息下面，再继续下一条。");
    if (has(box, "#prepClock, [data-act='prepare']") || /prepare for one minute/i.test(node.parentElement?.innerText || "")) {
      return help("怎么准备和录制陈述",
        "读清任务卡和要点。点击 Start preparation，用一分钟整理要说的内容。可以参考前面保存的关键词。",
        "开始录音后，用英语连续说一到两分钟，把题目要求的要点都讲到。",
        "说完停止并保存，核对录音和作答进度后提交。");
    }
    if (has(box, "#keywords") || /prepare for part 2/i.test(heading)) return help("怎么为口语陈述记笔记",
      "读当前这一项要点，需要时重听页面列出的相关语音。",
      "在文本框里写几个英语关键词，提醒自己之后要说哪些信息。",
      "点击 Next 继续下一个要点。这些笔记会出现在最后的口语任务卡上。");
    if (has(box, ".read-aloud-brief")) return help("怎么开始语音对话",
      "读完场景和自己的角色，弄清楚要与对方商量的事情。",
      "进入对话后逐条听对方的语音，用一到三句英语录音回复。");
    if (/read aloud/i.test(heading)) return readAloud();
    return help("怎么开始这组口语任务",
      "先读页面上的场景、人物和任务，弄清楚自己要扮演的角色和需要解决的问题。",
      "按底部按钮进入对话。每次先听对方的消息，再用一到三句英语录音回复。");
  }

  function readAloud() {
    return help("怎么朗读并录音",
      "先按 Listen to the paragraph 听范读。可以点不熟悉的词，单独听它的发音。",
      "点击 Record reading，把屏幕上的整段英文按原顺序读出来。读完后停止录音。",
      "播放自己的录音检查声音和内容，再按 Save reading 保存。当前段完成后进入下一题。");
  }

  function question(node) {
    const box = node.closest(".question-card");
    const { guideType:type, guideKind:kind, guidePick:pick, guideSource:source } = node.dataset;
    const rubric = Array.from(box?.querySelectorAll(".question-instruction, .q-note") || []).map(el => compact(el.innerText)).join(" ");
    const clue = source === "audio" ? "先看题干要求找什么。播放题目所指的录音，留意与题干相关的那一段。"
      : source === "reading" || visible(document.getElementById("reading-material")) ?
          "先看题干里要找的人、事或信息，再回阅读材料定位并核对。" :
          "先看题干、图示或本题提供的材料，弄清楚需要找的信息。";
    const reviewed = has(box, ".answer-comparison") || /correct and locked/i.test(box?.querySelector(".q-status.correct")?.textContent || "");
    if (reviewed) return help("这题的结果怎么查看",
      "对照题干、自己的作答和页面显示的反馈，检查你理解的是哪一处信息。",
      "需要时回到阅读材料或录音复核。用 Previous 或 Next 查看其他题。");
    if (type === "multi") return help("多选题怎么做", clue,
      pick ? "从选项中选出 " + pick + " 项。再读一遍选中的内容，核对每一项是否符合题意。" :
        "按题目所写的数量选择多个选项。逐项核对。",
      "可以再次点击已选项来取消。选择完再按 Next，需要提交时按页面提示操作。");
    if (type === "order") return help("排序题怎么做",
      "先通读所有词块或句子，弄清它们之间的关系和先后顺序。",
      (/use each (?:group|word|part) once/i.test(rubric) ? "按照要求的开头依次点选。每个词块只用一次，保留原来的词和词形。" :
        "依照你认为正确的顺序逐项点选。") + " 点已经选好的词块可以移除，Move Earlier 和 Move Later 可以调整位置。",
      "最后把排好的内容连起来读一遍，再进入下一题。");
    if (type === "select") return help("下拉选项怎么填", clue,
      "打开要填写的下拉框，从列表中选一项。题面有多个空时，逐个检查是否填齐。",
      "确认选择与题干或原文相符，再进入下一题。");
    if (/摘要填空/.test(kind || "")) {
      const ranges = [...rubric.matchAll(/Questions? (\d+)\s*[-–]\s*(\d+)\.\s*Paragraphs? ([A-Z])\s*[-–]\s*([A-Z])/g)];
      const locate = ranges.length ? ranges.map(([,first,last,start,end]) => "第 " + first + " 至 " + last + " 空看 " + start + " 至 " + end + " 段").join("，") + "。" :
        "先读摘要空格前后的内容，再按题号给出的段落范围回原文找信息。";
      return help("摘要填空怎么做", locate, requirement(rubric) + (/from the passage/i.test(rubric) ? "单词从原文中找。" : ""),
        "按题号逐个填好，再读一遍摘要，核对拼写和意思是否通顺。");
    }
    if (type === "text") return help("填空题怎么做", clue,
      requirement(rubric),
      /do not add %|% where it is printed|already printed/i.test(rubric) ? "空格旁如果已经印出 %，输入框里只写数字。" :
        "检查拼写、数字和题干里已给出的单位，再进入下一题。");
    if (type === "open") {
      if (has(box, ".voice-field")) return help("怎么准备并录下回答",
        "先读题目。可以记下几条英语关键词，整理回答的顺序。",
        /朗读/.test(kind || "") ? "按原顺序把屏幕上的词或句子读出来。" :
          "进入录音后用英语作答，回应题目要求的每个要点。按题面要求控制句数或时长。",
        "录完后回听并保存，再进入下一题。");
      const minMax = rubric.match(/(\d+)\s*(?:to|[-–])\s*(\d+)\s*(words|sentences)\b/i);
      const limitText = minMax ? "按题目要求写 " + minMax[1] + " 到 " + minMax[2] +
        (minMax[3].toLowerCase() === "words" ? " 个英文单词。" : " 句英语。") :
        "按题目的长度和内容要求在文本框里用英语作答。";
      return help("书面题怎么做",
        "读清题目和给出的材料。先想好要回答的要点，再写成完整句子。",
        limitText, "写完后检查是否回应了要求。保存好作答，再按页面提示继续或提交。");
    }
    if (/判断/.test(kind || "")) return help("判断题怎么做", clue,
      "核对题目里的说法和材料是否一致。用页面给出的判断选项选一项。",
      "检查你是根据材料作答，再进入下一题。");
    return help("单选题怎么做", clue,
      "从选项中只选一项。核对它是否回答了题干的问题。",
      "选完按 Next 继续。做到本组最后一题后，按页面提示检查并提交。");
  }

  function guideFor(node) {
    const heading = compact(node.querySelector(".ui-en")?.textContent || node.textContent.replace(/\?$/, ""));
    if (node.id === "episode-checkpoint-title") return help("随听检查怎么做",
      "播客在这里暂停，先读中英文题干，再回想刚听到的内容。",
      "阅读每个中英文选项，从中选择一项。答错后可以再选，答对后会继续播放。");
    if (node.id === "podcast-title") return podcast(node.closest("#podcast"));
    if (node.id === "reading-brief-title") return help("开始朗读前要做什么",
      "先读这集播客的背景和接下来要朗读的内容，想一想人物在讨论什么。",
      "点击 Start Q1 开始。每题先听范读，再录下自己的朗读。");
    if (node.id === "reading-title") return readAloud();
    if (node.id === "spelling-title") return help("早读听音拼写怎么做",
      "点击单词的播放按钮，听清读音和音节。",
      "在输入区打出完整的英文单词。输完后系统会自动核对。",
      "查看反馈，并按 Next Word 进入下一词。完成本轮后按页面提示继续。");
    if (node.id === "step-title") return speaking(node.closest(".question-card") || node.closest("#exercise") || document, node);
    if (node.matches("#wd-heading, #dictation-title, #phase-title")) return dictation(heading, node.closest(".wd-question, .dictation-card"));
    if (node.id === "pcv-heading" || node.hasAttribute("data-hw-heading") || node.matches(".study-card-word")) {
      const box = node.closest(".study-card, .pcv-body, .hw-vocab-scroll, #p1-vocab-pane, #preclass-panel");
      const feedback = box?.querySelector("[data-study-reveal][aria-hidden='false'], [data-study-definition][aria-hidden='false']");
      return vocabulary(box, heading, Boolean(feedback));
    }
    if (node.closest("#p1-questions")) return p1(node);
    return question(node);
  }

  const dialog = document.createElement("dialog");
  dialog.id = "student-guide-dialog";
  dialog.lang = "zh-CN";
  dialog.setAttribute("aria-labelledby", "student-guide-title");
  dialog.innerHTML = '<header id="student-guide-header"><h2 id="student-guide-title"></h2>' +
    '<button type="button" id="student-guide-close" aria-label="关闭题目帮助" autofocus>' + window.UnlockIcons.svg("close") + '</button></header><ol id="student-guide-steps"></ol>';
  const close = dialog.querySelector("#student-guide-close");
  const list = dialog.querySelector("ol");
  let returnTo;
  let returnSource;
  let pointerDownOnBackdrop = false;
  let queued = false;

  const generatedPrompts = new WeakMap();
  const guideContexts = new WeakMap();
  const guideButtons = new WeakMap();
  const meanPrompt = "Choose the matching Chinese meaning.";
  let nextLabelId = 0;

  function insertedPrompt(source, before, copy) {
    if (!before) return source;
    let prompt = generatedPrompts.get(source);
    if (!prompt?.isConnected) {
      prompt = document.createElement("p");
      prompt.className = "student-task-prompt";
      prompt.lang = "en";
      prompt.setAttribute("data-student-inserted-prompt", "");
      before.before(prompt);
      generatedPrompts.set(source, prompt);
    }
    const label = prompt.querySelector(".student-question-text") || prompt;
    if (label.textContent !== copy) label.textContent = copy;
    return prompt;
  }

  function studyPrompt(source) {
    const card = source.closest(".study-card");
    const status = card?.querySelector("[data-study-instruction]");
    if (!status) return card?.querySelector("p.study-card-instruction") || null;
    const message = compact(status.textContent);
    status.toggleAttribute("data-student-guide-redundant",
      message === meanPrompt || message === "选出合适的中文词义。");
    return insertedPrompt(source, status.parentElement, meanPrompt);
  }

  function morningPodcastPrompt(source) {
    const panel = source.closest("#podcast");
    const status = panel?.querySelector("#podcast-instruction");
    const phase = compact(panel?.querySelector("#pass")?.textContent);
    const copy = {
      "First listen": "Listen to the podcast and follow the English captions.",
      "Second listen": "Listen again and answer the quick checks.",
      "Listens complete": "Select Start Q1 to begin the read-aloud questions."
    }[phase];
    const existing = generatedPrompts.get(source);
    if (existing && existing.hidden !== !copy) existing.hidden = !copy;
    if (!copy || !status) return null;
    status.toggleAttribute("data-student-guide-redundant",
      /^(Listen for the main idea and follow the captions|Follow the English as you listen|Follow the English and Chinese\. Answer the quick checks as you listen|You can now open the read-aloud questions)\.$/
        .test(compact(status.textContent)));
    return insertedPrompt(source, status, copy);
  }

  function questionAnchor(source) {
    if (source.matches(".study-card-word")) {
      return source.closest("[data-hw-study-card]") ? null : studyPrompt(source);
    }

    const next = source.nextElementSibling;
    if (source.id === "podcast-title") return morningPodcastPrompt(source);
    if (source.id === "reading-brief-title") {
      return insertedPrompt(source, next, "Read the background, then start the read-aloud task.");
    }
    if (source.id === "reading-title" || source.id === "spelling-title") return next || source;
    if (source.id === "step-title") {
      const exercise = source.closest("#exercise");
      if (exercise?.querySelector("#thread")) {
        return insertedPrompt(source, next, "Listen to the voice message, then reply in one to three English sentences.");
      }
      if (next?.matches(".brief-setting")) {
        const instruction = source.closest(".read-aloud-brief")
          ? "Read the background, then start the read-aloud task."
          : "Read the scenario, then open the chat to reply.";
        return insertedPrompt(source, next, instruction);
      }
      return next?.matches("p") ? next : source;
    }
    if (source.id === "dictation-title") return next?.matches(".dictation-intro") ? next : source;
    if (source.id === "phase-title") {
      const directions = source.closest("#set")?.querySelector("#directions");
      return visible(directions) && compact(directions.textContent) ? directions : null;
    }
    if (source.matches("#pcv-heading, [data-hw-heading]")) {
      const vocab = source.closest(".pcv-body, .word-match-stage, .hw-vocab-scroll");
      if (vocab?.querySelector(".study-card-word")) return null;
      return vocab?.querySelector(".word-match-directions, .pcv-directions, .hw-vocab-instruction") || source;
    }

    const p1 = source.closest("[data-p1-question]");
    if (p1?.matches('[data-p1-question="speaking"], [data-p1-question="writing"]')) {
      return p1.querySelector(".question-instruction:not([lang^='zh'])") || source;
    }
    const {guideKind, guideType} = source.dataset;
    if (guideType === "order" || (guideKind === "摘要填空" && /\bSummary Completion\b/i.test(source.textContent))) {
      return source.closest(".screen-content")?.querySelector(".question-instruction:not([data-multi-feedback])") || source;
    }
    return source;
  }

  function labelHeading(anchor, label, translation) {
    if (!/^H[1-6]$/.test(anchor.tagName) || anchor.hasAttribute("aria-label")) return;
    if (anchor.hasAttribute("aria-labelledby") && !anchor.hasAttribute("data-student-guide-names-heading")) return;
    label.id = "student-question-text-" + ++nextLabelId;
    if (translation && !translation.id) translation.id = label.id + "-translation";
    anchor.setAttribute("aria-labelledby", translation ? label.id + " " + translation.id : label.id);
    anchor.setAttribute("data-student-guide-names-heading", "");
  }

  function mountGuide(anchor, source) {
    let button = anchor.querySelector(":scope > .student-question-line .student-guide-trigger");
    if (!button) {
      const translation = anchor.querySelector(":scope > .checkpoint-question-zh");
      const line = document.createElement("span");
      const label = document.createElement("span");
      const control = document.createElement("span");
      line.className = "student-question-line";
      label.className = "student-question-text";
      control.className = "student-question-control";
      for (const child of [...anchor.childNodes]) {
        if (child !== translation) label.append(child);
      }
      button = document.createElement("button");
      button.type = "button";
      button.className = "student-guide-trigger";
      button.setAttribute("aria-label", "Question help");
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-controls", dialog.id);
      button.innerHTML = window.UnlockIcons.svg("help");
      control.append(button);
      line.append(label, control);
      anchor.insertBefore(line, translation);
      if (anchor.matches("p")) anchor.classList.add("student-task-prompt");
      labelHeading(anchor, label, translation);
    }
    guideContexts.set(button, source);
    guideButtons.set(source, button);
  }

  function install() {
    queued = false;
    for (const source of document.querySelectorAll(selector)) {
      if (!visible(source) || !compact(source.textContent)) continue;
      const anchor = questionAnchor(source);
      if (visible(anchor) && compact(anchor.textContent)) mountGuide(anchor, source);
    }
  }

  document.body.append(dialog);
  document.addEventListener("click", event => {
    const trigger = event.target.closest?.(".student-guide-trigger");
    const source = trigger && guideContexts.get(trigger);
    if (!source || dialog.open) return;
    const content = guideFor(source);
    dialog.querySelector("h2").textContent = content.title;
    list.textContent = "";
    for (const step of content.steps) {
      const item = document.createElement("li");
      item.textContent = step;
      list.append(item);
    }
    returnTo = trigger;
    returnSource = source;
    dialog.showModal();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("pointerdown", event => {
    pointerDownOnBackdrop = event.target === dialog;
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog || !pointerDownOnBackdrop) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    const currentSource = returnSource?.id ? document.getElementById(returnSource.id) : returnSource;
    const fallback = currentSource && guideButtons.get(currentSource);
    (visible(returnTo) ? returnTo : visible(fallback) ? fallback : document.querySelector("#episode-checkpoint[open] h2"))?.focus({preventScroll:true});
    returnTo = null;
    returnSource = null;
  });

  const observer = new MutationObserver(records => {
    if (!queued && records.some(record => !dialog.contains(record.target))) {
      queued = true;
      setTimeout(install, 0);
    }
  });
  observer.observe(document.body, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["hidden", "open", "class"] });
  install();
})();
