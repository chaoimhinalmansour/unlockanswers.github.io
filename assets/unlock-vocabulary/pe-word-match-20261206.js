"use strict";

(() => {
  const cueBase = new URL("../vocabulary-feedback-v1/", document.currentScript.src);
  const title = { id: "pairing", en: "Word Match", zh: "单词消消乐" };
  const directions = "先点一个英文词，再点对应的中文词义。";
  const pageLimit = 8;
  const nearPairs = [["damage", "destroy"], ["native", "natural"]];

  function shuffle(values) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function key(text) {
    return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  }

  function playable(cards) {
    const spellings = new Set(cards.map(card => key(card.word)));
    const meanings = new Set(cards.map(card => key(card.translation)));
    return spellings.size === cards.length && meanings.size === cards.length &&
      nearPairs.every(pair => !pair.every(word => spellings.has(word)));
  }

  function sizes(total) {
    if (total <= pageLimit) return [total];
    const remaining = total - 6;
    const pages = Math.ceil(remaining / pageLimit);
    const small = Math.floor(remaining / pages);
    const largePages = remaining % pages;
    return [6, ...Array.from({ length: pages }, (_, page) => small + Number(page >= pages - largePages))];
  }

  function group(cards) {
    const lengths = sizes(cards.length);
    for (let attempt = 0; attempt < 32; attempt++) {
      const order = shuffle(cards);
      let offset = 0;
      const groups = lengths.map(length => {
        const head = offset;
        offset += length;
        return order.slice(head, offset);
      });
      if (groups.every(playable)) return groups;
    }

    // Related spellings and identical meanings must never share an ambiguous board.
    const remaining = shuffle(cards);
    const groups = [];
    while (remaining.length) {
      const limit = groups.length ? pageLimit : lengths[0];
      const page = [];
      for (let i = 0; i < remaining.length && page.length < limit;) {
        if (playable([...page, remaining[i]])) page.push(remaining.splice(i, 1)[0]);
        else i++;
      }
      groups.push(page);
    }
    return groups;
  }

  function mix(ids) {
    const english = shuffle(ids);
    const chinese = shuffle(ids);
    if (chinese.every((id, index) => id === english[index])) chinese.push(chinese.shift());
    return english.flatMap((_, index) => {
      if (index % 2) return [];
      return shuffle([
        ...english.slice(index, index + 2).map(id => ({ id, side: "word" })),
        ...chinese.slice(index, index + 2).map(id => ({ id, side: "meaning" }))
      ]);
    });
  }

  function validBoards(saved, words) {
    if (!Array.isArray(saved?.boards) || !saved.boards.length) return false;
    if (!saved.boards.every(page =>
      Array.isArray(page?.ids) && page.ids.length > 0 && page.ids.length <= pageLimit &&
      page.ids.every(id => words.has(id)) && playable(page.ids.map(id => words.get(id))) &&
      Array.isArray(page.tiles) && page.tiles.length === 2 * page.ids.length &&
      ["word", "meaning"].every(side => page.ids.every(id => page.tiles.some(tile => tile?.id === id && tile.side === side)))
    )) return false;
    const ids = saved.boards.flatMap(page => page.ids);
    return ids.length === words.size && new Set(ids).size === words.size;
  }

  function progress(cards, saved) {
    const words = new Map(cards.map(card => [card.id, card]));
    const boards = validBoards(saved, words) ? saved.boards : group(cards).map(page => {
      const ids = page.map(card => card.id);
      return { ids, tiles: mix(ids) };
    });
    const matched = Object.fromEntries(cards.filter(card => saved?.matched?.[card.id] === true).map(card => [card.id, true]));
    return { boards, matched };
  }

  function count(cards, state) {
    return cards.filter(card => state?.matched?.[card.id] === true).length;
  }

  function mount(root, { cards, media, initial, save, onFinish, previewBoard }) {
    const words = new Map(cards.map(card => [card.id, card]));
    const state = progress(cards, initial);
    const selectedBoard = Number.isInteger(previewBoard) ? state.boards[Math.min(previewBoard, state.boards.length - 1)] : null;
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const audio = document.createElement("audio");
    audio.preload = "none";
    audio.playsInline = true;
    audio.hidden = true;
    audio.dataset.wordMatchAudio = "";
    const board = document.createElement("div");
    board.className = "word-match-board";
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", title.zh);
    root.replaceChildren(board, audio);

    let page, selectedWord, wrongTile, verdict, pronunciation, clip, timer;

    function stopClip() {
      if (!clip) return;
      audio.pause();
      clip.finish();
    }

    function playClip(source) {
      stopClip();
      return new Promise(resolve => {
        const finish = () => {
          if (clip?.finish !== finish) return;
          window.clearTimeout(maxWait);
          audio.removeEventListener("ended", finish);
          audio.removeEventListener("error", finish);
          clip = undefined;
          resolve();
        };
        const maxWait = window.setTimeout(() => {
          if (clip?.finish === finish) stopClip();
        }, 4500);
        clip = { source, finish };
        audio.src = source;
        audio.addEventListener("ended", finish, { once: true });
        audio.addEventListener("error", finish, { once: true });
        audio.play().catch(finish);
      });
    }

    function pronounce(id) {
      const source = new URL(media(words.get(id)), document.baseURI).href;
      if (clip?.source !== source) pronunciation = { id, done: playClip(source) };
    }

    function renderTile({ id, side }) {
      const card = words.get(id);
      const slot = document.createElement("div");
      slot.className = "word-match-slot";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ui-action word-match-tile";
      button.dataset.side = side;
      button.dataset.word = id;
      if (side === "word") {
        button.lang = "en";
        button.textContent = card.word;
      } else {
        const pos = document.createElement("span");
        pos.className = "word-match-pos";
        pos.lang = "en";
        pos.textContent = card.pos.endsWith(".") ? card.pos : card.pos + ".";
        const meaning = document.createElement("span");
        meaning.textContent = card.translation;
        button.append(pos, meaning);
      }
      slot.append(button);
      return slot;
    }

    function paint(freshMatch) {
      for (const tile of board.querySelectorAll(".word-match-tile")) {
        const { word: id, side } = tile.dataset;
        const isWord = side === "word";
        const isSelected = isWord && id === selectedWord;
        const matched = state.matched[id] === true;
        if (verdict?.correct && id === verdict.word) {
          tile.dataset.state = "correct";
        } else if (matched) {
          if (tile.dataset.state !== "matched") tile.dataset.state = id === freshMatch ? "matched" : "cleared";
        } else if (isSelected) {
          tile.dataset.state = "selected";
        } else {
          tile.dataset.state = tile === wrongTile ? "wrong" : "ready";
        }
        tile.disabled = matched || (!isWord && !selectedWord);
        if (isWord) tile.setAttribute("aria-pressed", String(isSelected));
      }
    }

    function render() {
      page = selectedBoard ?? state.boards.find(item => item.ids.some(id => !state.matched[id]));
      board.replaceChildren(...(page?.tiles.map(renderTile) || []));
      paint();
    }

    async function choose(event) {
      const tile = event.target.closest(".word-match-tile");
      if (!tile || tile.disabled || verdict || timer || signal.aborted) return;
      const { word: id, side } = tile.dataset;
      const fromKeyboard = event.detail === 0;
      if (side === "word") {
        pronounce(id);
        selectedWord = selectedWord === id ? undefined : id;
        wrongTile = undefined;
        paint();
        if (fromKeyboard && selectedWord) board.querySelector('[data-side="meaning"]:not(:disabled)')?.focus({ preventScroll: true });
        return;
      }

      const word = selectedWord;
      const correct = word === id;
      if (correct) {
        const matched = { ...state.matched, [word]: true };
        if (!save({ boards: state.boards, matched })) return;
        state.matched = matched;
        selectedWord = undefined;
      } else {
        wrongTile = tile;
      }

      verdict = { word, correct };
      paint();
      if (pronunciation?.id === word) await pronunciation.done;
      if (signal.aborted) return;
      await playClip(new URL(correct ? "correct.wav" : "incorrect.wav", cueBase).href);
      if (signal.aborted) return;
      verdict = undefined;
      selectedWord = undefined;
      wrongTile = undefined;
      paint(correct ? word : undefined);
      if (!selectedBoard && correct && page.ids.every(id => state.matched[id])) {
        timer = window.setTimeout(() => {
          timer = undefined;
          if (count(cards, state) === cards.length) onFinish();
          else {
            render();
            if (fromKeyboard) board.querySelector('[data-side="word"]:not(:disabled)')?.focus({ preventScroll: true });
          }
        }, 300);
      } else if (fromKeyboard) {
        board.querySelector('[data-side="word"]:not(:disabled)')?.focus({ preventScroll: true });
      }
    }

    window.UnlockVocabularyPatch.stopFeedback();
    board.addEventListener("click", choose, { signal });
    render();
    if (!page) timer = window.setTimeout(onFinish, 0);
    return {
      dispose() {
        lifetime.abort();
        window.clearTimeout(timer);
        stopClip();
      }
    };
  }

  window.UnlockVocabularyWordMatch = { title, directions, progress, count, mount };
})();
