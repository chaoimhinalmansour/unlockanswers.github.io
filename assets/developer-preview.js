"use strict";

window.UnlockPracticeDeveloper = (() => {
  const { label } = window.UnlockStudentUI;
  const grantKey = "unlock.developer-preview.v2";
  const destinationKey = grantKey + ".destination";
  const session = () => window.UnlockSession;

  function isLocal() {
    return (location.protocol === "file:" && !location.hostname) ||
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  }

  const owner = () => session()?.current()?.id ?? (isLocal() ? "offline" : null);
  const isAvailable = () => Boolean(owner());
  const route = url => url.pathname + url.search;

  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || "null"); }
    catch { return null; }
  }

  function store(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }

  function grant() {
    const saved = read(grantKey);
    return saved?.owner === owner() && /^[a-f0-9-]{36}$/.test(saved.token) ? saved : null;
  }

  function identity(token, student = { level: "L2", adminClass: "Review" }) {
    return { ...student, name: "Developer Preview", storageName: "developer-preview-" + token };
  }

  function requireLearner({ allowLocal = false } = {}) {
    const auth = session();
    const viewer = auth?.current();
    if (!viewer && allowLocal && isLocal()) return {};
    const preview = grant();
    if (viewer?.role === "teacher" && preview?.active && auth.requireSession("teacher")) {
      return identity(preview.token);
    }
    if (!auth?.requireSession("student")) return null;
    const student = auth.student(viewer);
    if (!student) auth.signOut("student", location.href);
    return student ?? null;
  }

  function forward(href, target = null) {
    const preview = grant();
    if (!preview?.active) return false;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return false;
    return store(destinationKey, { path: route(url), target, token: preview.token });
  }

  function mount({ student, busy = () => false, targets, enter, open, leave, prepareTarget, initialTarget, learnerPage = false,
    brand = document.querySelector("[data-practice-masthead] .ui-brand") }) {
    if (!brand || !isAvailable() || brand.classList.contains("practice-developer-trigger")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = brand.className + " practice-developer-trigger";
    button.id = "practice-developer-brand";
    button.append(...brand.childNodes);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "UNLOCK 开发者模式");
    brand.replaceWith(button);

    const dialog = document.createElement("dialog");
    dialog.className = "practice-developer-dialog";
    dialog.setAttribute("aria-label", "开发者模式");
    document.body.append(dialog);
    let active = false;

    function showError(message) {
      const node = dialog.querySelector("#review-error");
      if (node) node.textContent = message;
    }

    function activate() {
      if (active) return true;
      const preview = grant();
      if (!preview || !store(grantKey, { ...preview, active: true })) return false;
      enter(identity(preview.token, student));
      active = true;
      button.classList.add("is-active");
      button.title = "开发者模式";
      return true;
    }

    function actions(confirm, chinese, canExit) {
      return '<div class="dialog-actions">' +
        '<button type="button" class="button secondary ui-action" id="review-close">' + label("Close", "关闭") + '</button>' +
        (canExit ? '<button type="button" class="button secondary ui-action" id="review-exit">' + label("Exit Preview", "退出预览") + '</button>' : '') +
        '<button type="submit" class="button ui-action ui-primary">' + label(confirm, chinese) + '</button></div>';
    }

    function renderForm(content, confirm, chinese, canExit) {
      dialog.innerHTML = '<form><h2>' + label("Developer Preview", "开发者模式") + '</h2>' + content +
        '<p id="review-error" role="status"></p>' + actions(confirm, chinese, canExit) + '</form>';
      dialog.querySelector("#review-close").onclick = () => dialog.close();
      return dialog.querySelector("form");
    }

    function chooseTarget() {
      const form = renderForm('<label for="review-target">' + label("Jump to", "跳转位置") +
        '</label><select id="review-target"></select>', "Open", "跳转", true);
      const field = form.querySelector("#review-target");
      field.replaceChildren(...targets().map(({ value, text }) => new Option(text, value)));
      const readTarget = prepareTarget?.(field) ?? (() => field.value);
      form.querySelector("[type=submit]").disabled = field.options.length === 0;
      form.onsubmit = event => {
        event.preventDefault();
        if (busy()) return;
        const target = readTarget();
        if (!activate()) return showError("请允许浏览器在当前标签页保存预览设置。");
        dialog.close();
        open(target);
      };
      form.querySelector("#review-exit").onclick = () => {
        if (busy()) return;
        store(grantKey, null);
        store(destinationKey, null);
        dialog.close();
        if (active) leave();
        active = false;
        button.classList.remove("is-active");
        button.removeAttribute("title");
        if (learnerPage && session()?.current()?.role === "teacher") {
          location.assign(session().signInUrl());
        } else button.focus({ preventScroll: true });
      };
      return field;
    }

    function allowPreview() {
      const auth = owner();
      return auth && store(grantKey, { owner: auth, token: crypto.randomUUID(), active: false });
    }

    function askingPassword() {
      const offline = owner() === "offline";
      const form = renderForm('<label for="review-pass">' + (offline ? label("Password", "密码") : label("Teacher password", "教师密码")) +
        '</label><input id="review-pass" type="password" autocomplete="off" required>', "Unlock", "打开", false);
      const field = form.querySelector("#review-pass");
      const submit = form.querySelector("[type=submit]");
      form.onsubmit = async event => {
        event.preventDefault();
        if (submit.disabled) return;
        const auth = owner();
        submit.disabled = true;
        try {
          const correct = offline ? field.value === "666" : await session().matchesTeacherPassword(field.value);
          if (!dialog.open || !form.isConnected || owner() !== auth) return;
          if (!correct) return showError("密码有误。");
          if (!allowPreview()) return showError("请允许浏览器在当前标签页保存预览设置。");
          chooseTarget().focus();
        } catch {
          showError("暂时无法开启开发者模式，请重试。");
        } finally {
          submit.disabled = false;
        }
      };
      return field;
    }

    button.onclick = () => {
      if (busy()) return;
      if (!grant() && session()?.current()?.role === "teacher") allowPreview();
      const field = grant() ? chooseTarget() : askingPassword();
      dialog.showModal();
      field.focus();
    };

    const preview = grant();
    if (preview?.active) {
      const next = read(destinationKey);
      const matched = next?.token === preview.token && next.path === route(location);
      if (matched) store(destinationKey, null);
      const value = matched && targets().some(item => item.value === next.target) ? next.target : initialTarget?.();
      if (activate() && value) open(value);
    }
  }

  const isActive = () => Boolean(grant()?.active);

  return { mount, isAvailable, isActive, isLocal, requireLearner, forward };
})();

