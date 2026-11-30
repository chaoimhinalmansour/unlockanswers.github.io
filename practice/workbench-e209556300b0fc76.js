"use strict";

(function () {
  const { escapeHTML: esc, displayAnswer, displayKeys } = window.UnlockRules;
  const { renderQuestion, renderReviewQuestion } = window.UnlockWorksheet;
  const { controls: screenControls } = window.UnlockScreens;
  const ui = window.UnlockStudentUI;
  const label = (en, zh) => ui ? ui.label(en, zh) : esc(zh);

  function questionState(question, attempt, answered) {
    if (attempt.second) {
      const result = attempt.second.results[question.id];
      if (result === "correct") return ["done", "答对"];
      if (result === "ungraded") return ["done", "已记录"];
      return ["needs", "答错"];
    }
    if (attempt.first) {
      if (attempt.first.results[question.id] === "correct") return ["done", "已锁定"];
      if (question.type !== "open") return answered ? ["done", "已填写订正"] : ["needs", "待订正"];
    }
    return answered ? ["done", "已作答"] : ["", "未作答"];
  }

  function applyQuestionState(button, question, attempt, focused, answered) {
    const [style, name] = questionState(question, attempt, answered);
    button.classList.toggle("done", style === "done");
    button.classList.toggle("needs", style === "needs");
    button.setAttribute("aria-label", "第 " + question.number + " 题，" + name);
    if (focused) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }

  function isDictation(worksheet, question) {
    if (!question) return false;
    if (worksheet?.dictationItems?.length) return worksheet.dictationItems.some(item => item.id === question.id);
    return Boolean(worksheet?.dictation && question.number <= worksheet.dictation.count);
  }

  function questionStops(worksheet, visible) {
    if (!worksheet.dictation && !worksheet.dictationItems?.length) return visible;
    const first = visible.find(q => isDictation(worksheet, q));
    return visible.filter(q => q === first || !isDictation(worksheet, q));
  }

  function navigation(worksheet, visible, attempt, current, all, answered) {
    const correction = attempt?.first && !attempt.second;
    const hasOpen = visible.some(q => q.type === "open");
    const speakingReview = correction && worksheet.code?.startsWith("S");
    const restrictedTitle = hasOpen ? "待订正和自检题号" : "待订正题号";
    const title = speakingReview ? label("Self-Check", "自检题号") : correction && !all
      ? label(hasOpen ? "Corrections and Self-Check" : "Corrections", restrictedTitle) : label("Questions", "题号");
    const toggle = correction && !speakingReview ? '<button type="button" class="text-action subtle-action" data-action="toggle-all">' +
      (all ? label("Show Corrections", "只看" + restrictedTitle) : label("Show All", "查看全部题目")) + "</button>" : "";
    const firstVocabulary = visible.find(q => q.vocabulary);
    const vocabulary = attempt?.first ? firstVocabulary :
      visible.find(q => q.vocabulary && !answered(q)) || firstVocabulary;
    const activeVocabulary = current?.vocabulary ? ' aria-current="step"' : "";
    const vocabularyChip = vocabulary ? '<button type="button" class="question-chip vocabulary-chip" data-question-id="' +
      esc(vocabulary.id) + '"' + activeVocabulary + ">" + label("Vocabulary", "词汇学练") + "</button>" : "";
    const chips = questionStops(worksheet, visible).filter(q => !q.vocabulary).map(q => {
      if (isDictation(worksheet, q)) {
        const items = worksheet.dictationItems;
        const beginning = items?.[0]?.number ?? 1;
        const ending = items?.[items.length - 1]?.number ?? worksheet.dictation.count;
        const range = "听写 " + beginning + (ending === beginning ? "" : " 至 " + ending);
        const active = isDictation(worksheet, current) ? ' aria-current="step"' : "";
        const title = q.homeworkDictation
          ? label("Word Dictation", "词汇听写")
          : label("Dictation " + beginning + (ending === beginning ? "" : " to " + ending), range);
        return '<button type="button" class="question-chip dictation-chip" data-dictation-nav data-question-number="' +
          q.number + '"' + active + ">" + title + "</button>";
      }
      const [style, name] = attempt ? questionState(q, attempt, answered(q)) : ["", ""];
      const accessibleName = "第 " + q.number + " 题" + (name ? "，" + name : "");
      return '<button type="button" class="question-chip ' + style + '" data-question-number="' + q.number +
        '" aria-label="' + accessibleName + '"' + (q === current ? ' aria-current="step"' : "") +
        ">" + q.number + "</button>";
    }).join("");
    const supplemental = new Set((worksheet.dictationItems || []).filter(item => item.homeworkDictation).map(item => item.id));
    const firstResults = correction ? Object.entries(attempt.first.results)
      .filter(([id]) => !supplemental.has(id)).map(([, result]) => result) : [];
    const gradeable = firstResults.filter(result => result !== "ungraded");
    const score = gradeable.filter(result => result === "correct").length + " / " + gradeable.length;
    const firstScore = gradeable.length ? '<p class="rail-score">' +
      label("First Score " + score, "首次答对 " + score) + "</p>" : "";
    const compact = Boolean(attempt && /^[LSRW]_H[123]$/.test(worksheet.code));
    const tools = toggle + firstScore;
    const heading = compact ? (tools ? '<div class="rail-tools">' + tools + '</div>' : "")
      : '<div class="rail-head"><h2 class="aside-title">' + title + "</h2>" + toggle + "</div>" + firstScore;
    const navigationLabel = compact && correction && !all
      ? (speakingReview ? "自检题号" : restrictedTitle) : (attempt ? "作答题号" : "讲评题号");
    return '<section class="question-rail' + (compact ? " compact-question-rail" : "") + '">' + heading +
      '<nav class="question-chips" aria-label="' + navigationLabel + '">' + vocabularyChip + chips + "</nav></section>";
  }

  function readingSource(worksheet, question) {
    const { sheet } = worksheet;
    return sheet.articles ? sheet.articles[question?.article] : sheet;
  }

  function material(worksheet, question, preferences) {
    if (question?.vocabulary) return "";
    if (question?.picture) {
      const numbers = worksheet.questions.filter(q => q.picture === question.picture).map(q => q.number);
      const last = numbers[numbers.length - 1];
      const range = numbers.length > 1 ? "第 " + numbers[0] + " 至 " + last + " 题共用图片"
        : "第 " + numbers[0] + " 题配图";
      return '<section class="material-card picture-material' + (preferences.largePicture ? " expanded" : "") +
        '"><div class="rail-head"><h2 class="aside-title">' + label("Image", "看图材料") + '</h2>' +
        '<button type="button" class="text-action subtle-action" data-action="expand-photo" aria-expanded="' +
        preferences.largePicture + '">' + (preferences.largePicture ? label("Reduce", "收起图片") : label("Enlarge", "放大图片")) +
        '</button></div><figure><img src="../' + esc(question.picture) +
        '" alt="Image for this exercise 题组配图"><figcaption>' +
        label(numbers.length > 1 ? "Questions " + numbers[0] + " to " + last : "Question " + numbers[0], range) +
        "</figcaption></figure></section>";
    }
    const source = readingSource(worksheet, question);
    if (!source?.passages?.length) return "";
    const readingBeta = window.UnlockReadingBeta;
    const text = source.passages.map(p =>
      '<div class="passage" lang="' + (p.bold ? "en-GB" : "en") + '"><strong>' +
      esc(p.label) + '</strong><p>' + readingBeta.renderText(p) + "</p></div>"
    ).join("");
    const title = source.passageTitle;
    const pager = preferences.scrollReading ? "" : screenControls("reading-screen", "阅读原文");
    const article = question?.article === undefined ? "" : 'data-reading-article="' + esc(question.article) + '" ';
    return '<section class="material-card reading-material" id="reading-material"><div class="rail-head">' +
      '<h2 class="aside-title">' + label("Reading Passage", "阅读原文") + '</h2></div><div id="reading-screen" class="reading-text screen-view" ' +
      article + 'data-screen-view tabindex="0" aria-label="阅读原文"><div class="screen-content">' +
      (title ? '<h3 class="passage-title" lang="en">' + esc(title) + "</h3>" : "") + text +
      "</div></div>" + pager + "</section>";
  }

  function summaryBlock(questions, current, attempt, editable) {
    if (!current.summary?.length) return "";
    const rows = current.summary.map(raw => {
      const safe = esc(raw).replace(/\((\d+)\)\s*_{3,}/g, (token, digits) => {
        const n = Number(digits);
        const q = questions.find(question => question.number === n);
        if (!q) return token;
        const value = attempt?.second?.answers[q.id] ?? attempt?.draft[q.id];
        const answer = displayAnswer(q, value);
        if (q === current && editable?.(q)) {
          return '<label class="summary-blank current"><span>' + n +
            '</span><input aria-label="摘要第 ' + n + ' 空" data-answer="' + esc(q.id) +
            '" autocomplete="off" spellcheck="false" value="' + esc(answer) + '"></label>';
        }
        return '<button type="button" class="summary-blank' + (q === current ? " current" : "") +
          '" data-question-number="' + n + '" aria-label="跳到摘要第 ' + n + ' 空"><span>' + n +
          "</span> " + esc(answer || "____") + "</button>";
      });
      return "<p>" + safe + "</p>";
    }).join("");
    return '<div class="inline-summary" lang="en">' + rows + "</div>";
  }

  function dictationAnswer(label, value, className = "") {
    return "<dt>" + label + '</dt><dd class="' + className + '" lang="en">' + esc(value || "未作答") + "</dd>";
  }

  function dictationCard(worksheet, attempt, visible, editable, scrollReading) {
    const { first, second, draft } = attempt;
    const intro = second ? label("Compare both attempts with the answer key.", "查看两次作答和正确答案。") : first
      ? label("Replay each word that needs correction once.", "每道待订正题可单独重听一次。")
      : label("Listen for the question number. Each word is read twice. Type one word in each field.",
        "音频会报题号，每个单词读两次。听到题号后，在对应的答题框填写一个单词。");
    const items = visible.filter(q => isDictation(worksheet, q)).map(q => {
      const id = esc(q.id);
      const number = '<span class="dictation-number">' + q.number + "</span>";
      const before = first?.answers[q.id];
      const firstAnswer = first ? dictationAnswer("首次", before) : "";
      let field;
      if (second) {
        field = number + '<dl class="dictation-answers">' + firstAnswer +
          dictationAnswer("二次", second.answers[q.id]) +
          dictationAnswer("答案", displayKeys(q), "dictation-key") + "</dl>";
      } else if (editable(q)) {
        const replay = first ? '<button type="button" class="text-action dictation-replay ui-action" data-dictation-replay="' +
          id + '" data-replay-number="' + q.number + '" aria-label="重听第 ' + q.number + ' 题听写" disabled>' + label("Replay Word", "重听") + '</button>' : "";
        field = '<label class="dictation-number" for="dictation-' + id + '">' + q.number + "</label>" +
          '<input id="dictation-' + id + '" class="text-input" type="text" aria-label="听写第 ' + q.number +
          ' 题" lang="en" data-dictation-answer data-answer="' + id +
          '" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" value="' +
          esc(draft[q.id]) + '">' + (first ? '<dl class="dictation-answers">' + firstAnswer + "</dl>" : "") + replay;
      } else {
        field = number + '<div class="dictation-locked"><span lang="en">' + esc(before) + "</span><small>已锁定</small></div>";
      }
      return '<li class="dictation-item" id="item-' + id + '" data-question="' + id + '" tabindex="-1">' + field + "</li>";
    }).join("");
    return '<section class="question-card dictation-card" aria-labelledby="dictation-title">' +
      '<div class="question-pane"><div id="question-screen" class="screen-view" data-screen-view tabindex="0" ' +
      'aria-label="听写作答区"><div class="screen-content"><h2 id="dictation-title" class="q-prompt">' + label("Word Dictation", "单词听写") + '</h2>' +
      '<p class="dictation-intro">' + intro + '</p><ol class="dictation-fields' +
      (second ? " is-result" : "") + '">' + items + "</ol></div></div>" +
      (scrollReading ? "" : screenControls("question-screen", "听写作答区")) + "</div></section>";
  }

  function render(worksheet, attempt, view) {
    const { current, visible, all, largePicture, answered, editable, teaching } = view;
    const wordMode = view.wordDictation && isDictation(worksheet, current);
    const scrollReading = Boolean(!teaching && /^R_H[123]$/.test(worksheet.code) && current &&
      !current.vocabulary && !current.picture && !wordMode && readingSource(worksheet, current)?.passages?.length);
    const source = wordMode ? "" : material(worksheet, current, { largePicture, scrollReading });
    const rail = navigation(worksheet, visible, attempt, current, all, answered);
    const summary = current ? summaryBlock(worksheet.sheet.questions, current, attempt, editable) : "";
    const question = teaching ? renderReviewQuestion(current, worksheet.unit, summary) :
      wordMode ? '<section class="question-card word-dictation-card" aria-label="逐词听写">' +
        '<div class="word-dictation" data-word-dictation tabindex="0"></div></section>' :
      isDictation(worksheet, current) ? dictationCard(worksheet, attempt, visible, editable, scrollReading) :
      current ? renderQuestion(current, worksheet.unit, attempt, summary, { completedHomework: view.completedHomework, scrollReading }) :
      '<section class="question-card empty-question"><h2>' + label("No Corrections Required", "本份作业无需订正") +
      '</h2><p>' + label("You can view all questions or submit again.", "可以查看全部题目，或再次提交。") + '</p></section>';
    const layout = (source ? " with-material" : "") + (scrollReading ? " reading-workspace" : "");
    const wide = largePicture && current?.picture ? " wide-picture" : "";
    return '<div class="workspace' + layout + wide + '">' + rail +
      (source ? '<aside class="workspace-source">' + source + "</aside>" : "") +
      '<div class="workspace-question">' + question + "</div></div>";
  }

  window.UnlockWorkbench = { render, applyQuestionState, readingSource, isDictation, questionStops };
})();
