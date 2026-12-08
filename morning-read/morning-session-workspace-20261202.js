"use strict";

(() => {
  const student = window.UnlockPracticeDeveloper.requireLearner({ allowLocal: true });
  if (!student) return;
  const name = student.storageName ?? student.name;
  const studentId = student.studentId ?? name;
  window.UnlockMorningLearner = {
    student,
    scope: studentId ? "morning-student/v2/" + encodeURIComponent(studentId) : "",
    legacyScope: student.studentId && name ? "morning-student/" + encodeURIComponent(name) : ""
  };
  document.getElementById("morning-workspace").hidden = !studentId;
})();
