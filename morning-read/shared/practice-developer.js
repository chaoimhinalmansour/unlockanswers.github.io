"use strict";

window.UnlockPracticeDeveloper = (() => {
  const { escapeHTML: esc } = window.UnlockRules;
  const { label } = window.UnlockStudentUI;
  const key = "unlock.practice.local-review.v1";
  const destinationKey = key + ".destination";

  function isLocal() {
    if (location.protocol === "file:") return !location.hostname;
    return ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  }

  function forward(href, target) {
    if (!isLocal()) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return;
    try {
      sessionStorage.setItem(destinationKey, JSON.stringify({ path: url.pathname + url.search, target }));
    } catch {}
  }

  function mount({ student, busy, targets, enter, open, leave, prepareTarget,
    brand = document.querySelector("[data-practice-masthead] .ui-brand")
  }) {
    if (!isLocal()) return;
    if (!brand) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ui-brand practice-developer-trigger";
    button.id = "practice-developer-brand";
    button.textContent = "UNLOCK";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "UNLOCK 开发者模式");
    brand.replaceWith(button);

    const dialog = document.createElement("dialog");
    dialog.className = "practice-developer-dialog";
    dialog.setAttribute("aria-label", "本机开发者预览");
    document.body.append(dialog);

    let localKey;
    try {
      const saved = sessionStorage.getItem(key);
      if (/^[a-f0-9-]{32,40}$/.test(saved)) localKey = saved;
    } catch {}
    let active = false;

    function remember(value) {
      try { sessionStorage.setItem(key, value); } catch {}
    }

    function actions(confirm, zh, exit) {
      return '<div class="dialog-actions">' +
        '<button type="button" class="button secondary ui-action" id="review-close">' + label("Close", "关闭") + '</button>' +
        (exit ? '<button type="button" class="button secondary ui-action" id="review-exit">' + label("Exit Preview", "退出预览") + '</button>' : '') +
        '<button type="submit" class="button ui-action ui-primary">' + label(confirm, zh) + '</button></div>';
    }

    function activate() {
      if (active) return;
      enter({ ...student, name: "Developer Preview", storageName: "developer-preview-" + localKey });
      active = true;
      button.classList.add("is-active");
      button.title = "开发者模式";
    }

    function openingTargets() {
      const list = targets().map(({ value, text }) => '<option value="' + esc(value) + '">' + esc(text) + '</option>').join("");
      dialog.innerHTML = '<form><h2>' + label("Developer Preview", "开发者模式") + '</h2>' +
        '<label for="review-target">' + label("Jump to", "跳转位置") + '</label>' +
        '<select id="review-target">' + list + '</select>' + actions("Open", "跳转", true) + '</form>';
      const form = dialog.querySelector("form");
      const target = form.querySelector("#review-target");
      const readTarget = prepareTarget?.(target) ?? (() => target.value);
      form.addEventListener("submit", event => {
        event.preventDefault();
        if (busy()) return;
        const value = readTarget();
        dialog.close();
        activate();
        open(value);
      });
      dialog.querySelector("#review-close").addEventListener("click", () => dialog.close());
      dialog.querySelector("#review-exit").addEventListener("click", () => {
        if (busy()) return;
        dialog.close();
        if (active) leave();
        active = false;
        localKey = null;
        remember("off");
        button.classList.remove("is-active");
        button.removeAttribute("title");
        button.focus({ preventScroll: true });
      });
    }

    function askingPassword() {
      dialog.innerHTML = '<form><h2>' + label("Developer Preview", "开发者模式") + '</h2>' +
        '<label for="review-pass">' + label("Password", "密码") + '</label>' +
        '<input id="review-pass" type="password" inputmode="numeric" autocomplete="off" required>' +
        '<p id="review-error" role="status"></p>' + actions("Unlock", "打开", false) + '</form>';
      dialog.querySelector("form").addEventListener("submit", event => {
        event.preventDefault();
        if (dialog.querySelector("#review-pass").value !== "666") {
          dialog.querySelector("#review-error").textContent = "密码有误。";
          return;
        }
        localKey = crypto.randomUUID();
        remember(localKey);
        openingTargets();
        dialog.querySelector("#review-target").focus();
      });
      dialog.querySelector("#review-close").addEventListener("click", () => dialog.close());
    }

    button.addEventListener("click", () => {
      if (busy()) return;
      if (localKey) openingTargets();
      else askingPassword();
      dialog.showModal();
      dialog.querySelector(localKey ? "#review-target" : "#review-pass").focus();
    });

    if (localKey) {
      let next;
      try {
        next = JSON.parse(sessionStorage.getItem(destinationKey) || "null");
        if (next?.path === location.pathname + location.search) sessionStorage.setItem(destinationKey, "");
      } catch {}
      if (next?.path === location.pathname + location.search &&
          targets().some(item => item.value === next.target)) {
        activate();
        open(next.target);
      }
    }
  }

  return { mount, isLocal, forward };
})();
