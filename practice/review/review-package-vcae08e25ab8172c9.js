"use strict";

window.UnlockReviewPackages = (() => {
  const MAX_ARCHIVE = 160 * 1024 * 1024;
  const MAX_EXPANDED = 192 * 1024 * 1024;
  const MAX_JSON = 8 * 1024 * 1024;
  const manifestName = "作答数据.json";
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const mediaTypes = new Map([
    ["mp3", "audio/mpeg"], ["m4a", "audio/mp4"], ["mp4", "audio/mp4"],
    ["webm", "audio/webm"], ["ogg", "audio/ogg"], ["oga", "audio/ogg"], ["opus", "audio/ogg"],
    ["wav", "audio/wav"], ["aac", "audio/aac"], ["flac", "audio/flac"],
    ["jpeg", "image/jpeg"], ["jpg", "image/jpeg"], ["png", "image/png"],
    ["webp", "image/webp"], ["gif", "image/gif"], ["avif", "image/avif"]
  ]);
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const nonempty = value => typeof value === "string" && value.trim().length > 0;
  const array = value => Array.isArray(value) ? value : [];
  const typeFor = path => mediaTypes.get(path?.split(".").at(-1)?.toLowerCase());

  function rosterStudent(data) {
    // A submission ID marks the additive fixed-identity package format. It is
    // accepted only when the protected teacher shell recognises that fixed ID.
    // Roster information must never be copied into a ZIP or public asset.
    if (!nonempty(data.submission?.id)) return null;
    if (!nonempty(data.student?.id)) {
      throw new Error("这份新格式作答包缺少固定学生 ID，不能导入。");
    }
    const resolver = window.UnlockTeacherRoster?.student;
    if (typeof resolver !== "function" || window.UnlockTeacherRoster.count?.() === 0) {
      throw new Error("请先在教师端导入学生名册，再导入这份作答单。");
    }
    const matched = resolver(data.student.id);
    if (!isRecord(matched) || matched.id !== data.student.id || !nonempty(matched.name)) {
      throw new Error("该固定学生 ID 不在当前教师名册中，不能导入。");
    }
    return {
      id: matched.id,
      name: matched.name,
      level: nonempty(matched.level) ? matched.level : "",
      adminClass: nonempty(matched.adminClass) ? matched.adminClass : ""
    };
  }

  function validPath(path) {
    return nonempty(path) && path.length <= 400 && !/[:\\\x00-\x1f]/.test(path) &&
      path.split("/").every(part => part && part !== "." && part !== "..");
  }

  function unpack(bytes, shouldRead) {
    let entries = 0;
    let expanded = 0;
    const seen = new Set();
    return window.fflate.unzipSync(bytes, {
      filter({ name, originalSize }) {
        if (name.endsWith("/")) return false;
        if (++entries > 1800 || !validPath(name) || seen.has(name)) {
          throw new Error("ZIP 的文件结构无效。");
        }
        seen.add(name);
        if (!shouldRead(name)) return false;
        expanded += originalSize;
        if (expanded > MAX_EXPANDED || (name.endsWith(manifestName) && originalSize > MAX_JSON)) {
          throw new Error("作答包内容过大，无法读取。");
        }
        return true;
      }
    });
  }

  function validate(data) {
    if (!isRecord(data) || data.schemaVersion !== 1 || !isRecord(data.student) ||
        !nonempty(data.student.name) || !isRecord(data.worksheet) ||
        !nonempty(data.worksheet.title) || !nonempty(data.worksheet.code) ||
        !isRecord(data.submission) || !Array.isArray(data.sections) || !Array.isArray(data.materials)) {
      throw new Error("作答数据的版本或基本信息无法识别。");
    }
    if (nonempty(data.submission.id) &&
        (!nonempty(data.student.id) || !nonempty(data.submission.attemptId) ||
          !["first", "final"].includes(data.submission.stage))) {
      throw new Error("这份新格式作答包缺少固定身份或提交阶段信息，不能导入。");
    }

    const ids = new Set();
    for (const section of data.sections) {
      if (!isRecord(section) || !Array.isArray(section.questions)) throw new Error("作答包的题目列表无效。");
      for (const question of section.questions) {
        if (!isRecord(question) || !nonempty(question.id) || ids.has(question.id) ||
            !Number.isInteger(question.number) || !nonempty(question.type)) {
          throw new Error("作答包有缺失或重复的题目标识。");
        }
        ids.add(question.id);
      }
    }
    if (ids.size > 1200 || data.materials.length > 1000 ||
        (data.homeworkVocabulary != null && (!isRecord(data.homeworkVocabulary) ||
          !Array.isArray(data.homeworkVocabulary.items) || data.homeworkVocabulary.items.length > 400))) {
      throw new Error("作答包的题目或词表格式无效。");
    }
  }

  function attachmentReferences(data) {
    const files = new Map();
    const include = (file, label) => {
      if (nonempty(file?.path)) files.set(file.path, { label, size: file.size });
    };
    for (const material of data.materials) {
      if (material?.kind === "image" || material?.kind === "audio") include(material, material.label || "题目资料");
    }
    for (const section of data.sections) {
      for (const q of section.questions) {
        include(q.first?.recording, "第 " + q.number + " 题首次录音");
        include(q.final?.recording, "第 " + q.number + " 题提交录音");
      }
    }
    for (const word of array(data.homeworkVocabulary?.items)) {
      include(word?.recording, word?.word + " 合录");
      include(word?.recordings?.word, word?.word + " 单词录音");
      include(word?.recordings?.example, word?.word + " 例句录音");
    }
    return files;
  }

  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (!isRecord(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }

  async function digest(bytes) {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function worksheetKey(data, resolvedStudent = null) {
    const { worksheet, student } = data;
    const learner = resolvedStudent?.id || student.id || [student.name, student.level || "", student.adminClass || ""];
    return JSON.stringify([learner, worksheet.code, worksheet.id || worksheet.title,
      worksheet.book ?? null, worksheet.unit ?? null, worksheet.round ?? null, worksheet.group ?? null]);
  }

  function itemGroups(data) {
    const morning = /^MORNING_/i.test(data.worksheet.code);
    const speaking = /^S_H[1-3]$/.test(data.worksheet.code);
    const questions = data.sections.flatMap(section => section.questions.map(question => ({
      ...question, section: section.name || "", mode: question.textRole === "speakingNotes" && speaking ? "outline"
        : question.final?.recording || question.first?.recording ||
          /(?:^S_H[1-3]$)|(?:朗读|语音|口头|口语|发言)/.test(data.worksheet.code + " " + question.kind) ? "audio" : "text"
    })));
    const open = morning ? [] : questions.filter(item => item.type === "open");
    const vocabulary = morning ? [] : array(data.homeworkVocabulary?.items).flatMap((word, index) => {
      if (!word || (!word.recording && !word.recordings?.word && !word.recordings?.example)) return [];
      return [{ ...word, id: "homework-vocabulary/" + (index + 1), number: index + 1,
        section: "词汇朗读", mode: "vocabulary" }];
    });
    const objective = questions.filter(item => item.type !== "open").length;
    return { morning, speaking, open, vocabulary, objective,
      total: open.filter(item => item.mode !== "outline").length + vocabulary.length };
  }

  async function read(file) {
    if (file.size > MAX_ARCHIVE || file.size < 22) throw new Error("请选用可读取的学生作答 ZIP，文件不能超过 160 MB。");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let manifests;
    try {
      manifests = unpack(bytes, name => name === manifestName || name.endsWith("/" + manifestName));
    } catch (error) {
      throw new Error(error.message.startsWith("ZIP ") || error.message.startsWith("作答包")
        ? error.message : "无法打开 ZIP，请让学生重新下载并发送。");
    }
    const names = Object.keys(manifests);
    if (names.length !== 1) {
      throw new Error(names.length ? "一个 ZIP 中只能包含一份学生作答。" :
        "ZIP 中找不到作答数据。请使用学生下载的原始作答 ZIP。");
    }
    const name = names[0];
    let data;
    try {
      data = JSON.parse(decoder.decode(manifests[name]).replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("ZIP 内的作答数据无法读取。");
    }
    validate(data);
    const canonicalStudent = rosterStudent(data);
    const prefix = name.slice(0, -manifestName.length);
    const references = attachmentReferences(data);
    const extracted = unpack(bytes, name => name.startsWith(prefix) &&
      references.has(name.slice(prefix.length)) && Boolean(typeFor(name)));
    const attachments = {};
    const missing = [];
    const signatures = [];
    for (const [path, item] of references) {
      const contents = validPath(path) ? extracted[prefix + path] : null;
      if (!(contents instanceof Uint8Array) || !contents.length || (item.size && contents.length !== item.size)) {
        missing.push({ path, label: item.label });
        continue;
      }
      attachments[path] = new Blob([contents], { type: typeFor(path) });
      signatures.push([path, await digest(contents)]);
    }
    signatures.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    const { packageId, ...submission } = data.submission;
    const identity = canonical({ ...data, submission });
    const key = await digest(encoder.encode(JSON.stringify([identity, signatures])));
    const { total, morning, objective } = itemGroups(data);
    const metadata = { key, workKey: worksheetKey(data, canonicalStudent), importedAt: new Date().toISOString(),
      completedAt: submission.completedAt || submission.finalAt || submission.submittedAt || null,
      title: data.worksheet.title, student: data.student, worksheet: data.worksheet,
      canonicalStudent,
      submissionId: nonempty(data.submission.id) ? data.submission.id : null,
      attemptId: nonempty(data.submission.attemptId) ? data.submission.attemptId : null,
      submissionStage: data.submission.stage === "first" || data.submission.stage === "final"
        ? data.submission.stage : null,
      total, morning, objective, missing };
    return { key, metadata, data, attachments };
  }

  function openStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("unlock-assignment-review-v1", 1);
      request.onupgradeneeded = () => {
        for (const name of ["submissions", "directory", "reviews"]) {
          request.result.createObjectStore(name);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function commit(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error || new Error("保存操作已中断。"));
      transaction.onerror = () => reject(transaction.error || new Error("无法保存作答。"));
    });
  }

  function query(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  const initialReview = () => ({ entries: {}, general: "", completedAt: null });
  const entryKey = id => "item:" + id;
  const gradeFor = (review, entry) => review?.entries[entryKey(entry.id)];
  const countReviewed = review => Object.values(review?.entries || {}).filter(grade => grade.saved).length;

  function localLibrary(db) {
    async function importPackage(pack) {
      const transaction = db.transaction(["directory", "submissions"], "readwrite");
      const finished = commit(transaction);
      const directory = transaction.objectStore("directory");
      const existing = directory.getAll();
      let outcome = "added";
      existing.onsuccess = () => {
        const rows = existing.result || [];
        // New fixed-ID packages deduplicate by immutable submission ID, even
        // if a student-facing display name or the regenerated ZIP changed.
        // The original stored pack and its review remain untouched.
        const row = rows.find(item => pack.metadata.submissionId &&
          item.submissionId === pack.metadata.submissionId) || rows.find(item => item.key === pack.key);
        if (row?.removedBy) {
          directory.put({ ...row, removedBy: null }, row.key);
          outcome = "restored";
        } else if (row) {
          outcome = "duplicate";
        } else {
          directory.add(pack.metadata, pack.key);
          transaction.objectStore("submissions").add(pack, pack.key);
        }
      };
      await finished;
      return outcome;
    }

    async function list() {
      const transaction = db.transaction(["directory", "reviews"]);
      const [rows, keys, reviews] = await Promise.all([
        query(transaction.objectStore("directory").getAll()), query(transaction.objectStore("reviews").getAllKeys()),
        query(transaction.objectStore("reviews").getAll())
      ]);
      const lookup = new Map(keys.map((key, index) => [key, reviews[index]]));
      return rows.map(row => ({ ...row, reviewed: countReviewed(lookup.get(row.key)),
        reviewedAt: lookup.get(row.key)?.completedAt }));
    }

    async function changeRemoval(keys, from, to) {
      const transaction = db.transaction("directory", "readwrite");
      const finished = commit(transaction);
      const directory = transaction.objectStore("directory");
      const changed = [];
      for (const key of new Set(keys)) {
        const request = directory.get(key);
        request.onsuccess = () => {
          const row = request.result;
          if (!row || (row.removedBy ?? null) !== from) return;
          directory.put({ ...row, removedBy: to }, key);
          changed.push(key);
        };
      }
      await finished;
      return changed;
    }

    async function find(key) {
      const transaction = db.transaction(["directory", "submissions", "reviews"]);
      const [row, pack, review] = await Promise.all([
        query(transaction.objectStore("directory").get(key)),
        query(transaction.objectStore("submissions").get(key)),
        query(transaction.objectStore("reviews").get(key))
      ]);
      return { pack: row?.removedBy ? undefined : pack, review: review || initialReview() };
    }

    async function save(key, transform) {
      const transaction = db.transaction("reviews", "readwrite");
      const finished = commit(transaction);
      const reviews = transaction.objectStore("reviews");
      const request = reviews.get(key);
      let value;
      request.onsuccess = () => {
        value = transform(request.result || initialReview());
        reviews.put(value, key);
      };
      await finished;
      return value;
    }

    return { importPackage, list, changeRemoval, find, save };
  }

  return { read, itemGroups, openStore, localLibrary, entryKey, gradeFor, countReviewed };
})();
