"use strict";

(() => {
  const phrase = "I confirm to reset";
  const label = (en, zh) => window.UnlockStudentUI.label(en, zh);

  function request({ scope, trigger, commit, afterReset }) {
    if (document.querySelector(".exercise-reset-dialog[open]")) return;
    const dialog = document.createElement("dialog");
    dialog.className = "exercise-reset-dialog";
    dialog.setAttribute("aria-labelledby", "exercise-reset-title");
    dialog.setAttribute("aria-describedby", "exercise-reset-scope exercise-reset-description");
    dialog.innerHTML = '<h2 id="exercise-reset-title">' + label("Reset Exercise?", "重置练习？") +
      '</h2><p id="exercise-reset-scope" class="exercise-reset-scope"></p>' +
      '<p id="exercise-reset-description">' +
      label("The next attempt will start from the beginning.", "下次练习将从头开始。") + '</p>' +
      '<div class="exercise-reset-actions" data-reset-choice>' +
      '<button class="exercise-reset-confirm" type="button" data-reset-continue>' +
      label("Confirm Reset", "确认重置") + '</button>' +
      '<button class="exercise-reset-cancel" type="button" data-reset-cancel autofocus>' +
      label("Cancel Reset", "取消重置") + '</button></div>' +
      '<form data-reset-verify hidden>' +
      '<label for="exercise-reset-phrase">' + label("Type this phrase to confirm.", "输入这句英文以确认。") + '</label>' +
      '<p id="exercise-reset-required"><strong lang="en">' + phrase + '</strong></p>' +
      '<input id="exercise-reset-phrase" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" ' +
      'spellcheck="false" aria-describedby="exercise-reset-required">' +
      '<p role="alert" data-reset-error hidden>' +
      label("Could not reset this exercise. Close this window and try again.", "暂时无法重置。请关闭弹窗后重试。") + '</p>' +
      '<div class="exercise-reset-actions">' +
      '<button class="exercise-reset-confirm" type="submit" disabled>' +
      label("Confirm Reset", "确认重置") + '</button>' +
      '<button class="exercise-reset-cancel" type="button" data-reset-cancel>' +
      label("Cancel Reset", "取消重置") + '</button></div></form>';

    dialog.querySelector("#exercise-reset-scope").textContent = scope;
    const choice = dialog.querySelector("[data-reset-choice]");
    const form = dialog.querySelector("[data-reset-verify]");
    const input = form.querySelector("input");
    const submit = form.querySelector('button[type="submit"]');
    const error = form.querySelector("[data-reset-error]");

    choice.querySelector("[data-reset-continue]").addEventListener("click", () => {
      choice.hidden = true;
      form.hidden = false;
      input.focus();
    });
    for (const cancel of dialog.querySelectorAll("[data-reset-cancel]")) {
      cancel.addEventListener("click", () => dialog.close("cancel"));
    }
    input.addEventListener("input", () => {
      submit.disabled = input.value !== phrase;
      error.hidden = true;
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!dialog.open || form.hidden || input.value !== phrase) return;
      if (commit()) dialog.close("reset");
      else error.hidden = false;
    });
    dialog.addEventListener("close", () => {
      const reset = dialog.returnValue === "reset";
      dialog.remove();
      if (reset) afterReset?.();
      else trigger?.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  window.UnlockExerciseReset = { request };
})();
