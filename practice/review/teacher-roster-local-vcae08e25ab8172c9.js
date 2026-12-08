"use strict";

/*
 * 正式静态站点的本机教师名册适配器。
 * 名册只保存在当前站点来源的浏览器 localStorage 中，不随页面或作答包发布。
 */
window.UnlockTeacherRoster ??= (() => {
  const storageKey = "unlock.teacher.roster.v1";
  const maxFileBytes = 512 * 1024;
  const maxStudents = 2000;
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  function studentText(value, fieldName, rowNumber, required = true) {
    if (!required && value == null) return "";
    if (typeof value !== "string") {
      throw new Error(`第 ${rowNumber} 条名册的${fieldName}必须是文字。`);
    }

    const text = value.trim();
    if (required && !text) {
      throw new Error(`第 ${rowNumber} 条名册的${fieldName}不能为空。`);
    }
    if (text.length > 120) {
      throw new Error(`第 ${rowNumber} 条名册的${fieldName}过长。`);
    }
    return text;
  }

  function normalizeStudent(record, index) {
    const rowNumber = index + 1;
    if (!record || Array.isArray(record) || typeof record !== "object") {
      throw new Error(`第 ${rowNumber} 条名册不是有效的学生记录。`);
    }

    const id = studentText(record.id, "ID", rowNumber);
    if (!uuidPattern.test(id)) {
      throw new Error(`第 ${rowNumber} 条名册的 ID 不是有效的固定学生 ID。`);
    }

    return {
      id: id.toLowerCase(),
      name: studentText(record.name, "姓名", rowNumber),
      level: studentText(record.level, "级别", rowNumber, false),
      adminClass: studentText(record.adminClass, "行政班", rowNumber, false),
    };
  }

  function parseRoster(text) {
    let records;
    try {
      records = JSON.parse(text);
    } catch {
      throw new Error("名册文件不是有效的 JSON，请检查文件内容后重试。");
    }

    if (!Array.isArray(records)) {
      throw new Error("名册文件必须是学生记录组成的 JSON 数组。");
    }
    if (!records.length) {
      throw new Error("名册文件不能为空。");
    }
    if (records.length > maxStudents) {
      throw new Error(`名册最多可导入 ${maxStudents} 名学生。`);
    }

    const ids = new Set();
    return records.map((record, index) => {
      const student = normalizeStudent(record, index);
      if (ids.has(student.id)) {
        throw new Error(`第 ${index + 1} 条名册的 ID 与前面的学生重复。`);
      }
      ids.add(student.id);
      return student;
    });
  }

  function storedRoster() {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      return [];
    }
    if (!raw) {
      return [];
    }

    try {
      return parseRoster(raw);
    } catch {
      return [];
    }
  }

  async function importFile(file) {
    if (!file || typeof file.text !== "function") {
      throw new Error("请选择要导入的名册 JSON 文件。");
    }
    if (typeof file.size === "number" && file.size > maxFileBytes) {
      throw new Error("名册文件过大，请导入不超过 512 KB 的 JSON 文件。");
    }

    let text;
    try {
      text = await file.text();
    } catch {
      throw new Error("无法读取名册文件，请重新选择文件。");
    }
    if (!text || !text.trim()) {
      throw new Error("名册文件不能为空。");
    }

    const roster = parseRoster(text);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(roster));
    } catch {
      throw new Error("本机名册无法保存。请检查浏览器存储空间或隐私设置。");
    }
    return roster.length;
  }

  return Object.freeze({
    student(id) {
      if (typeof id !== "string") {
        return null;
      }

      const normalizedId = id.trim().toLowerCase();
      if (!uuidPattern.test(normalizedId)) {
        return null;
      }

      const found = storedRoster().find((record) => record.id === normalizedId);
      return found ? { ...found } : null;
    },

    count() {
      return storedRoster().length;
    },

    importFile,
  });
})();
