"use strict";

(() => {
  const student = window.UnlockPracticeDeveloper.requireLearner({ allowLocal: true });
  if (!student) return;
  const name = student.storageName ?? student.name;
  window.UnlockMorningLearner = {
    student,
    scope: name ? "morning-student/" + encodeURIComponent(name) : ""
  };
  document.getElementById("morning-workspace").hidden = !name;
})();
