"use strict";

(() => {
  const podcast = window.UnlockMorningPodcastPreview;
  const spelling = window.UnlockMorningSpellingPreview;
  if (!podcast || !spelling) return;

  const { episodes } = window.UnlockMorningContent;
  const { levels, cadence } = window.UnlockMorningWordBanks;
  const { label } = window.UnlockStudentUI;
  const account = document.getElementById("morning-preview-account");
  const countOptions = count => Array.from({ length: count }, (_, index) => [index + 1, String(index + 1)]);
  const episodeOptions = episodes.flatMap((episode, index) => episode.pending ? [] : [[index, (index + 1) + ". " + episode.title]]);
  const stages = [
    ["first", "播客第一遍"],
    ["second", "播客第二遍"],
    ...countOptions(5).map(([number]) => ["check" + number, "随听检查 " + number]),
    ["brief", "朗读前的情境说明"],
    ...countOptions(5).map(([number]) => ["q" + number, "朗读 Q" + number])
  ];
  let studentSpelling;

  function selectField(container, id, english, chinese, options, current) {
    const caption = document.createElement("label");
    caption.htmlFor = id;
    caption.innerHTML = label(english, chinese);
    const field = document.createElement("select");
    field.id = id;
    field.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
    field.value = current;
    container.append(caption, field);
    return field;
  }

  function prepareTarget(task) {
    const current = podcast.target();
    const wordPosition = spelling.target();
    const podcastOptions = document.createElement("div");
    podcastOptions.className = "morning-review-options";
    const episode = selectField(podcastOptions, "review-episode", "Episode", "节目", episodeOptions, current.episode);
    const step = selectField(podcastOptions, "review-podcast-step", "Podcast stage", "播客环节", stages, current.step);
    const spellingOptions = document.createElement("div");
    spellingOptions.className = "morning-review-options";
    const level = selectField(spellingOptions, "review-spelling-level", "Level", "词汇档位",
      Object.keys(levels).map(value => [value, value]), wordPosition.level);
    const group = selectField(spellingOptions, "review-spelling-group", "Group", "第几组",
      countOptions(cadence.tasksPerRound), wordPosition.group);
    const word = selectField(spellingOptions, "review-spelling-word", "Word", "第几个词",
      countOptions(cadence.wordsPerTask), wordPosition.word);
    task.after(podcastOptions, spellingOptions);
    task.value = current.stage === "spelling" ? "spelling" : "podcast";
    function showOptions() {
      podcastOptions.hidden = task.value !== "podcast";
      spellingOptions.hidden = task.value !== "spelling";
    }
    task.addEventListener("change", showOptions);
    showOptions();

    return () => task.value === "spelling" ?
      { task: "spelling", level: level.value, group: Number(group.value), word: Number(word.value) } :
      { task: "podcast", episode: Number(episode.value), step: step.value };
  }

  window.UnlockPracticeDeveloper.mount({
    student: {},
    brand: document.querySelector(".masthead .ui-brand"),
    busy: podcast.busy,
    targets: () => [{ value: "podcast", text: "播客" }, { value: "spelling", text: "单词拼写" }],
    prepareTarget,
    enter(previewStudent) {
      studentSpelling = spelling.target();
      podcast.enter(previewStudent.storageName);
      account.hidden = false;
    },
    open(target) {
      if (target.task === "podcast") podcast.open(target.episode, target.step);
      else if (spelling.open(target.level, target.group, target.word)) podcast.openSpelling();
    },
    leave() {
      podcast.leave();
      spelling.restore(studentSpelling);
      account.hidden = true;
    }
  });
})();
