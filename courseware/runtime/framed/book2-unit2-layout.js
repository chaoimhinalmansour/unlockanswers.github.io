"use strict";

(function installUnit2Layouts(source, css) {
  const mediaRoot = new URL("unit2-media/", document.currentScript.src);
  const section = "B02-LS-U02";
  const grammarId = section + "-classroom:teaching:B02-LS-p044-review-question-forms";
  const grammarTitle = "Review of present simple question forms";
  const modelBefore = buildClassroomModel;
  const blocksBefore = coursePageBlocks;
  const taskBefore = courseTaskHTML;
  const blockBefore = courseBlockHTML;
  const placementBefore = courseHasPlacement;
  const objectivesId = section + "-classroom:resource:b2539";
  const knowledgeId = section + "-question:b2541";
  const openingBefore = unitOpeningHTML;
  const skillBefore = classroomStage.renderSkill;
  const connectBefore = classroomStage.connect;
  const prepared = Symbol("Unit 2 classroom material");
  const marks = new Set();
  const answers = new Map();
  const shortId = id => id.split(":").at(-1);
  const photo = (name, alt, className = "") =>
    `<img class="${className}" src="${esc(new URL(name + ".png", mediaRoot).href)}" alt="${esc(alt)}">`;
  const paragraphs = lines => lines.map(line => `<p>${esc(line)}</p>`).join("");
  const examples = lines => `<div class="u2-examples">${lines.map(line => `<p><em>${esc(line)}</em></p>`).join("")}</div>`;
  const exchange = lines => `<div class="u2-exchange">${paragraphs(lines)}</div>`;
  const listed = lines => `<ol class="u2-numbered">${lines.map(line => `<li>${esc(line)}</li>`).join("")}</ol>`;

  const openingPhoto = () => photo("balloon-festival-imagegen",
    "Hot-air balloon festival with a checkered balloon in the sky", "u2-opening-photo");

  const openingCSS = [
    ".slide-area{--u2-opening-photo-width:354px}",
    ".u2-learning-objectives{flex:1;min-height:0;padding-right:calc(var(--u2-opening-photo-width) + 42px)}",
    ".slide-area .u2-opening-photo{position:absolute;top:var(--slide-inset-top);right:var(--slide-inset-x);display:block;width:var(--u2-opening-photo-width);height:618px;object-fit:cover;object-position:center;border-radius:14px}",
  ].join("\n");

  unitOpeningHTML = (exercise, opening) => {
    if (exercise.id !== objectivesId) return openingBefore(exercise, opening);
    const copy = openingBefore(exercise, {...opening, photo: null});
    return "<div class=\"u2-learning-objectives\">" + copy + openingPhoto() + "</div>";
  };

  function skill(title, opening, example = "") {
    return `<section class="u2-skill" lang="en-GB"><h1>${esc(title)}</h1>${paragraphs(opening)}${example}</section>`;
  }

  function teachingLayout(data) {
    const supportedExamples = {
      taking: '<div class="u2-examples"><p><em>Place: <s>the festival is in</s> Muscat</em></p></div>',
      stress: '<div class="u2-examples"><p><em>I <strong>want</strong> to <strong>go</strong> to the <strong>fashion show</strong>.</em></p></div>' +
        '<p>In the example above, the important words are <em>want</em>, <em>go</em>, <em>fashion</em> and <em>show</em>, so the speaker stresses these.</p>',
      main: '<div class="u2-examples"><p>For example, a main idea about the topic of <em>festivals</em> could be that they have <strong>a lot of fun activities</strong>. So that is what the speaker or speakers talk about.</p></div><p>Take notes on the main ideas as you listen.</p>',
      suggestions: examples(source.suggestions),
      responses: `<div class="u2-response-examples">${examples([source.responses[0]])}${examples([source.responses[1]])}</div>`,
    };
    return skill(data.title, data.paragraphs, supportedExamples[data.example]);
  }

  function grammarLayout() {
    const cells = (tag, words) => words.map(word => `<${tag}${tag === "th" ? ' scope="col"' : ""}>${esc(word)}</${tag}>`).join("");
    const tables = source.grammar.map(([title, head, rows, note]) =>
      `<section><h2>${esc(title)}</h2>${note ? `<p>${esc(note)}</p>` : ""}<table><thead><tr>${cells("th", head)}</tr></thead><tbody>${rows.map(row => `<tr>${cells("td", row)}</tr>`).join("")}</tbody></table></section>`
    ).join("");
    return `<section class="u2-grammar" lang="en-GB"><h1>${grammarTitle}</h1><div class="u2-grammar-grid">${tables}</div></section>`;
  }

  function addGrammar(definition) {
    const flow = definition.lessonFlow;
    if (flow.entries.some(entry => entry.id === grammarId)) return;
    const ex1 = definition.fixtures.find(entry => shortId(entry.id) === "b2574");
    const lesson = flow.lessons.find(item => item.key === "LS1");
    const position = lesson.steps.findIndex(step => step.id === ex1.id);
    if (position < 0) throw new Error("The printed Grammar box must precede Language Development Ex 1");
    const context = {...ex1.context, phaseTitle:""};
    flow.entries.push({
      id:grammarId, book:ex1.book, unit:ex1.unit, track:ex1.track, topic:ex1.topic, lesson:ex1.lesson,
      module:ex1.module, context, pages:ex1.pages, sourceImages:ex1.sourceImages, instruction:grammarTitle,
      flow:{kind:"resource", pages:[{blocks:[]}]}, stageSkill:true, stageTeaching:"GRAMMAR",
      layout:"list", provided:"", items:[], references:[], materials:[], issues:[],
    });
    lesson.steps.splice(position, 0, {id:grammarId, kind:"skills", label:grammarTitle, context, before:ex1.id});
  }

  function positionAt(text, phrases) {
    return phrases.map(phrase => {
      const start = text.indexOf(phrase);
      if (start < 0) throw new Error("Checked answer absent from the textbook line: " + phrase);
      return [start, start + phrase.length];
    });
  }

  function markable(text, row, correct = []) {
    const spans = positionAt(text, correct);
    let from = 0;
    let html = "";
    const words = [...text.matchAll(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)];
    for (const [index, word] of words.entries()) {
      html += esc(text.slice(from, word.index));
      const end = word.index + word[0].length;
      const selected = spans.some(([a, b]) => word.index >= a && end <= b);
      html += `<button type="button" class="u2-markable" data-u2-mark="${esc(row + "-" + index)}"${selected ? ' data-u2-answer-word' : ''} aria-pressed="false">${esc(word[0])}</button>`;
      from = end;
    }
    return html + esc(text.slice(from));
  }

  function sentence() {
    return `<p class="u2-target-sentence" aria-label="点词划线">${markable(source.sentence, "sentence", source.sentenceMarks)}</p>`;
  }

  function notebook() {
    const words = ([line, key], id) => markable(line, "note-" + id, key);
    const lines = (rows, group) => rows.map((entry, i) => `<p>${words(entry, group + "-" + i)}</p>`).join("");
    const list = (rows, group) => `<ul>${rows.map((entry, i) => `<li>${words(entry, group + "-" + i)}</li>`).join("")}</ul>`;
    const countries = source.notebook.countries.map((column, i) =>
      `<div><h3>${words(column[0], "country-" + i)}</h3>${lines(column.slice(1), "dish-" + i)}</div>`
    ).join("");
    return `<section class="u2-notebook" aria-label="教材学生笔记，点击词语划线" lang="en-GB">` +
      lines(source.notebook.opening, "opening") + list(source.notebook.bullets, "bullets") +
      `<div class="u2-note-countries">${countries}</div>` + list(source.notebook.continuation, "continuation") +
      `<div class="u2-note-break"></div>` + lines(source.notebook.follow, "follow") +
      list(source.notebook.closing, "closing") + "</section>";
  }

  function correctionLines() {
    const form = source.notebook.answers.map((answer, i) =>
      `<label class="u2-correction-row"><span>${i + 1}</span><input data-u2-write="${i + 1}" type="text" autocomplete="off" aria-label="第 ${i + 1} 空"><span class="u2-correction-answer">${esc(answer)}</span></label>`
    );
    return `<div class="u2-correction-lines"><div>${form.slice(0,4).join("")}</div><div>${form.slice(4).join("")}</div></div>`;
  }

  function eventSheet() {
    const content = source.events.map(([title, body]) => `<section><h2>${esc(title)}</h2><p>${esc(body).replace("luqaimat", "<em>luqaimat</em>")}</p></section>`).join("");
    return `<section class="u2-event-sheet" lang="en-GB"><div class="u2-event-copy">${content}</div>` +
      `<figure class="u2-event-photos">${photo("national-day-parade","国庆巡游原照片")}${photo("national-day-food","教材的食物原照片")}</figure></section>`;
  }

  function poster(extra = "") {
    const {title, tradition, history, where, sports} = source.poster;
    const block = ([heading, ...copy], key) => `<section class="u2-poster-${key}"><h3>${esc(heading)}</h3>${paragraphs(copy)}</section>`;
    return `<article class="u2-poster ${extra}" lang="en-GB"><h2>${esc(title)}</h2><div class="u2-poster-copy">` +
      `<div>${block(tradition,"tradition")}${block(history,"history")}</div><div>${block(where,"where")}${block(sports,"sports")}</div></div>` +
      `<figure class="u2-poster-photo">${photo("national-day-poster-photo","教材海报原照片，三人在花丛中庆祝")}</figure></article>`;
  }

  function rewriteExample() {
    const [original, rewrite] = source.rewrite.example;
    const before = esc(original).replace("North American", "<strong>North American</strong>");
    const after = esc(rewrite).replace("in your country", "<strong>in your country</strong>");
    return `<div class="u2-rewrite-example" aria-label="教材改写示范"><p>${before}</p><p>${after}</p></div>` +
      `<section class="u2-rewrite-questions"><h2>Exercise 6</h2>${listed(source.rewrite.questions)}</section>`;
  }

  const body = {
    b2564: () => examples(source.stems),
    b2566: () => `<div class="u2-teach-and-apply">${teachingLayout(source.skills["B02-LS-p043-01"])}${sentence()}</div>`,
    b2567: sentence,
    b2607: notebook,
    b2608: () => `<div class="u2-listen-and-correct">${notebook()}${correctionLines()}</div>`,
    b2611: rewriteExample,
    b2614: eventSheet,
    b2615: () => exchange(source.eventExamples),
    b2621: () => `<div class="u2-poster-page">${exchange(source.poster.examples)}${poster()}</div>`,
    b2622: () => `<div class="u2-poster-follow"><div>${listed(source.poster.follow)}${exchange(source.poster.followExamples)}</div>${poster("u2-poster-small")}</div>`,
    b2627: () => exchange(source.suggestionExchange),
  };
  const inPlace = new Set(["b2566","b2567","b2607","b2608"]);
  const materialStyles = new Set([...Object.keys(body),...Object.keys(source.skills),shortId(grammarId),"b2596"]);
  const correctedAnswerText = {
    b2566: source.sentenceMarks.join(", "),
    b2567: source.sentenceMarks.join(", "),
    b2607: "Independence Day, England, modern, US, Canada, costumes, games, ideas",
    b2608: source.notebook.answers.map((answer, i) => `${i + 1} ${answer}`).join("\n"),
  };

  buildClassroomModel = function (definition) {
    if (!definition.fixtures.some(entry => entry.id.startsWith(section + "-question:"))) return modelBefore(definition);
    addGrammar(definition);
    for (const entry of definition.lessonFlow.entries) {
      const replacement = source.skills[shortId(entry.id)];
      if (replacement) entry.instruction = replacement.title;
    }
    for (const lesson of definition.lessonFlow.lessons) {
      for (const step of lesson.steps) {
        const replacement = source.skills[shortId(step.id)];
        if (replacement) step.label = replacement.title;
      }
    }
    const model = modelBefore(definition);
    for (const exercise of model.cases) {
      const id = shortId(exercise.id);
      if (!body[id]) continue;
      const block = {kind:"unit2-lesson-material", id};
      exercise[prepared] = [[block]];
      exercise.coursePages = exercise[prepared];
      exercise.courseMedia ??= [];
      exercise.courseMaterials ??= [];
      exercise.courseVisuals ??= [];
      if (correctedAnswerText[id] && exercise.courseAnswer) {
        exercise.courseAnswer = {...exercise.courseAnswer, text:correctedAnswerText[id]};
      }
      if (id === "b2611") exercise.context = {...exercise.context, phaseTitle:"POST-LISTENING"};
    }
    return model;
  };

  coursePageBlocks = (exercise, part) => exercise[prepared]?.[part] ?? blocksBefore(exercise, part);
  courseBlockHTML = block => block.kind === "unit2-lesson-material"
    ? `<div class="u2-content" data-u2-page="${esc(block.id)}" lang="en-GB">${body[block.id]()}</div>`
    : blockBefore(block);
  courseHasPlacement = block => block.kind === "unit2-lesson-material" ? inPlace.has(block.id) : placementBefore(block);
  courseTaskHTML = (exercise, part) => {
    if (exercise.id === knowledgeId) {
      const copy = taskBefore({...exercise, courseVisuals: []}, part);
      return "<div class=\"course-split\">" + copy + openingPhoto() + "</div>";
    }
    return exercise[prepared]
      ? exercise[prepared][part].map(courseBlockHTML).join("")
      : taskBefore(exercise, part);
  };
  classroomStage.renderSkill = (entry, page) => {
    if (entry.id === grammarId) return grammarLayout();
    const content = source.skills[shortId(entry.id)];
    return content ? teachingLayout(content) : skillBefore(entry, page);
  };

  function connectUnit2(doc) {
    const controls = [...doc.querySelectorAll("[data-u2-mark]")];
    const writes = [...doc.querySelectorAll("[data-u2-write]")];
    const sync = () => {
      const review = doc.body.hasAttribute("data-course-revealed");
      for (const control of controls) {
        const pressed = review ? control.hasAttribute("data-u2-answer-word") : marks.has(control.dataset.u2Mark);
        control.setAttribute("aria-pressed", String(pressed));
        control.disabled = review;
      }
      for (const input of writes) input.disabled = review;
    };
    for (const control of controls) control.addEventListener("click", () => {
      const key = control.dataset.u2Mark;
      if (marks.has(key)) marks.delete(key);
      else marks.add(key);
      sync();
    });
    for (const input of writes) {
      input.value = answers.get(input.dataset.u2Write) ?? "";
      input.addEventListener("input", () => answers.set(input.dataset.u2Write, input.value));
    }
    doc.querySelector("[data-course-reveal]")?.addEventListener("click", () => queueMicrotask(sync));
    sync();
  }

  classroomStage.connect = function (doc, exercise = cases[current]) {
    connectBefore(doc, exercise);
    const id = shortId(exercise.id);
    const openingPage = exercise.id === objectivesId || exercise.id === knowledgeId;
    if (!openingPage && !materialStyles.has(id)) return;
    const style = doc.createElement("style");
    style.textContent = openingPage ? openingCSS : css;
    doc.head.append(style);
    if (openingPage) return;
    doc.body.classList.toggle("u2-answer-lines", id === "b2596");
    connectUnit2(doc);
  };
})({
  "skills": {
    "B02-LS-p041-01": {
      "title": "Taking notes",
      "paragraphs": [
        "The main reason to take notes is so you can use them in the future. Taking notes helps you organize and remember information. Focus on the main points and important details. Remember that notes should be short. If you write too much, you sometimes miss the next part of the listening. Only write the most important words."
      ],
      "example": "taking"
    },
    "B02-LS-p043-01": {
      "title": "Sentence stress",
      "paragraphs": [
        "In English, speakers stress some of the words or syllables in a sentence. Normally, these are the important words in a sentence. It is not usual to stress short words or words which are not important."
      ],
      "example": "stress"
    },
    "B02-LS-p048-01": {
      "title": "Listening for main ideas",
      "paragraphs": [
        "Main ideas are the most important ideas about the topic being discussed. To help you understand what the main idea is, think about the topic. What part of the topic does the speaker focus on?"
      ],
      "example": "main"
    },
    "B02-LS-p052-01": {
      "title": "Creating a persuasive argument",
      "paragraphs": [
        "Persuading somebody means making them agree with you by talking to them. When you want to persuade others to agree with you, you need to think about who your audience is.",
        "Choose the most persuasive information. Present your ideas from the least important to the most important point. This helps you save your strongest points until last.",
        "Think about what the other side might say about your ideas. Finish by presenting your ideas again, but in different words."
      ]
    },
    "B02-LS-p054-01": {
      "title": "Making suggestions",
      "paragraphs": [
        "We make suggestions when we give advice to somebody. We also make suggestions when we are deciding what to do with somebody."
      ],
      "example": "suggestions"
    },
    "B02-LS-p055-01": {
      "title": "Agreeing and disagreeing",
      "paragraphs": [
        "When responding to suggestions, it is important to be polite, whether you agree or disagree with the suggestion. When people reply with ‘yes’, it is rarely on its own. When people reply with ‘no’, they often add other words so that they sound more polite."
      ],
      "example": "responses"
    }
  },
  "sentence": "I went to a lecture about the sea.",
  "sentenceMarks": [
    "went",
    "lecture",
    "sea"
  ],
  "stems": [
    "In a festival, I would include … because …",
    "I also love … so I would include …",
    "Another thing I would include is …"
  ],
  "notebook": {
    "opening": [
      [
        "North American holiday: Independence Day",
        [
          "Independence Day"
        ]
      ],
      [
        "US and England celebrate – everyone thankful",
        [
          "England"
        ]
      ]
    ],
    "bullets": [
      [
        "family and friends – eat meal together",
        []
      ],
      [
        "modern meal: turkey, stuffing, potatoes, corn, cranberries, pie",
        [
          "modern"
        ]
      ],
      [
        "differences in food between US and Canada",
        []
      ]
    ],
    "countries": [
      [
        [
          "US",
          [
            "US"
          ]
        ],
        [
          "pumpkin pie: spicy",
          []
        ],
        [
          "stuffing: rice or bread",
          []
        ]
      ],
      [
        [
          "Canada",
          [
            "Canada"
          ]
        ],
        [
          "pumpkin pie: sweet, whipped cream",
          []
        ],
        [
          "stuffing: cornbread, oysters",
          []
        ]
      ]
    ],
    "continuation": [
      [
        "costumes: leaves, autumn vegetables, candles",
        [
          "costumes"
        ]
      ],
      [
        "special games: parades, watch sports on TV, no gifts",
        [
          "games"
        ]
      ]
    ],
    "follow": [
      [
        "Date: Canadian Thanksgiving in October, American Thanksgiving in November",
        []
      ],
      [
        "Parades: in Canada: small local parade; in the US: big New York City parade on TV",
        []
      ],
      [
        "Different ideas for the holiday:",
        [
          "ideas"
        ]
      ]
    ],
    "closing": [
      [
        "Canada: autumn harvest",
        []
      ],
      [
        "US: autumn harvest and remembering Native Americans helping settlers hunt and grow food",
        []
      ]
    ],
    "answers": [
      "Thanksgiving",
      "Canada",
      "traditional",
      "Canada",
      "US",
      "decorations",
      "activities",
      "reasons"
    ]
  },
  "rewrite": {
    "example": [
      "Which is the best North American holiday or celebration?",
      "Which is the best holiday or celebration in your country?"
    ],
    "questions": [
      "Which is the best North American holiday or celebration?",
      "Why do you like Thanksgiving?",
      "How do people celebrate it?",
      "What do they eat?",
      "Are there any special decorations for Thanksgiving?",
      "Do people give gifts or do some special activities?"
    ]
  },
  "events": [
    [
      "National Day parades",
      "If you love parades, don’t miss the National Day parades! You’ll see marchers in traditional costumes and people waving flags. They celebrate people from around the world living together in peace. They show the culture and traditions of many countries. Lots of groups from the community are also in the parade. If you like boats, you can watch the boat parade on the water. The boats are colourful, with Emirati decorations. On the main day, you can watch the parade under a night sky filled with fireworks. Come and enjoy it all with your family."
    ],
    [
      "Tasty food",
      "Do you like different kinds of food? Why not try Emirati food? You can try delicious dishes from all over the UAE. Or maybe you and your family would like to try some international food? There is an all-you-can-eat Lebanese lunch that you should try. Or how about eating a traditional sweet treat called luqaimat? What is it like? Eat some and see!"
    ],
    [
      "Fireworks",
      "Fireworks and shopping? Yes! Come to the National Day Super Sale for both cheap shopping (with very low prices) and fireworks – on the main day, the sky will be lit up with an incredible show of noise and colour. Everyone enjoys the shopping and the show, but be sure to come early for a good place to park – it gets very busy, with lots of people."
    ],
    [
      "Shows",
      "Don’t miss the shows! There are concerts with famous people from around the world. Many of the performers are national favourites, so be sure to plan your time carefully and choose the ones you like the best."
    ]
  ],
  "eventExamples": [
    "I want to eat the different dishes because I like to try new things.",
    "I’d like to go to the parade. The traditional costumes are interesting to see."
  ],
  "poster": {
    "title": "Celebrate National Day",
    "tradition": [
      "Tradition and culture",
      "Al Jahili Fort in Al Ain is one of the oldest places in the UAE. At the Fort, you and your children can learn and be happy. Learn about history. Eat tasty food. Hear poetry and drumming. Make art. Come early and try it all."
    ],
    "history": [
      "Celebrating for over 50 years!",
      "Since 1972, the UAE has welcomed people from near and far. We invite you to be part of National Day with its many events, including parades, fireworks, shopping and delicious food."
    ],
    "where": [
      "When and where?",
      "Location: United Arab Emirates",
      "Time of year: December",
      "Don’t miss it!"
    ],
    "sports": [
      "Sports and races",
      "Do you like winning? Join in the walking and running races. There is something for everybody. Or maybe you prefer to watch? You can have fun at a car race and cheer for your favourite driver. And, as always, amazing fireworks to celebrate the UAE!"
    ],
    "examples": [
      "The way the poster looks helps me decide to go or not. I can see there are activities that I like.",
      "It says that I can enjoy different activities and try new things."
    ],
    "follow": [
      "What are possible positives of the events in the poster above?",
      "What would you change to make the poster more persuasive?"
    ],
    "followExamples": [
      "I would change the photo to show …",
      "I would add the word ‘free’. More people go to free events."
    ]
  },
  "suggestions": [
    "Visitors should try to go to the cake shop.",
    "Why not try this activity?",
    "How about driving to the festival?"
  ],
  "suggestionExchange": [
    "I’d suggest buying your tickets early.",
    "Yes, and can we think about running in a race?"
  ],
  "responses": [
    "Yes: That’s a great idea!",
    "No: I’m not sure that’s a good idea."
  ],
  "grammar": [
    [
      "yes / no questions with do / does",
      [
        "Does / Do",
        "subject",
        "infinitive",
        ""
      ],
      [
        [
          "Do",
          "I / you / we / they",
          "need",
          "tickets?"
        ],
        [
          "Does",
          "she / he / it",
          "take",
          "cash?"
        ]
      ]
    ],
    [
      "short answers with do / does",
      [
        "yes (positive)",
        "no (negative)"
      ],
      [
        [
          "Yes, I do.",
          "No, I don’t."
        ],
        [
          "Yes, she does.",
          "No, she doesn’t."
        ]
      ]
    ],
    [
      "yes / no questions with be",
      [
        "Am / Is / Are",
        "subject",
        ""
      ],
      [
        [
          "Am",
          "I",
          "in the right place?"
        ],
        [
          "Is",
          "he / she / it",
          "old?"
        ],
        [
          "Are",
          "we / you / they",
          "late?"
        ]
      ]
    ],
    [
      "short answers with be",
      [
        "yes (positive)",
        "no (negative)"
      ],
      [
        [
          "Yes, you are.",
          "No, you aren’t."
        ],
        [
          "Yes, he is.",
          "No, he isn’t."
        ],
        [
          "Yes, they are.",
          "No, they aren’t."
        ]
      ],
      "Note: do not use contractions for positive answers."
    ],
    [
      "wh- questions with do / does",
      [
        "wh- word",
        "do / does",
        "subject",
        "infinitive"
      ],
      [
        [
          "When",
          "do",
          "I / you / we / they",
          "leave?"
        ],
        [
          "What",
          "does",
          "he / she / it",
          "look like?"
        ]
      ],
      "wh- words include what, when, where, who, why and how."
    ],
    [
      "wh- questions with be",
      [
        "wh- word",
        "be",
        "subject",
        ""
      ],
      [
        [
          "Where",
          "am",
          "I?",
          ""
        ],
        [
          "How",
          "is",
          "he / she / it?",
          ""
        ],
        [
          "Why",
          "are",
          "we / you / they",
          "late?"
        ]
      ]
    ]
  ]
},"\n.u2-content,.u2-skill,.u2-grammar{--u2-answer-line:#5d6170;min-width:0}\n.u2-content{font:21px/1.36 \"Segoe UI\",Arial,sans-serif;color:#171a1e}\n.u2-content :is(h1,h2,h3,p,figure,ul,ol),.u2-skill :is(h1,p),.u2-grammar :is(h1,h2,p){margin:0}\n.u2-content h2,.u2-skill h1,.u2-grammar h1{font-size:25px;line-height:1.21;color:#234e91}\n.u2-skill,.u2-grammar{font:21px/1.42 \"Segoe UI\",Arial,sans-serif;color:#181c22}\n.u2-skill{padding:15px 21px;background:#f9fcff;border:1px solid #cbd6e4;border-inline-start:4px solid #2a62a1}\n.u2-skill>:not(:first-child),.u2-grammar>:not(:first-child){margin-top:11px}\n.u2-examples{background:#eaf2fa;color:#234d78;padding:10px 14px;border-radius:2px}\n.u2-examples p+p{margin-top:7px}\n.u2-examples strong{color:#7b3d88}\n.u2-examples s{text-decoration-thickness:1.5px}\n.u2-content[data-u2-page=b2564] .u2-examples{width:min(900px,100%);font-size:24px;line-height:1.5;padding:15px 20px}\n.u2-response-examples{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}\n.u2-teach-and-apply{display:grid;gap:16px}\n.u2-target-sentence{width:fit-content;max-width:100%;padding:14px 18px;background:#dcecf5;color:#20364c;font-size:25px;border-inline-start:3px solid #538296}\n.u2-content .u2-markable{appearance:none;display:inline;background:transparent;border:0;border-radius:2px;color:inherit;padding:0;font:inherit;text-align:start;cursor:pointer}\n.u2-content .u2-markable:focus-visible,.u2-correction-row input:focus-visible{outline:2px solid #3a56aa;outline-offset:2px}\n.u2-markable:hover:not(:disabled){background:#cedff1}\n.u2-markable[aria-pressed=true]{text-decoration:underline;text-underline-offset:.16em;text-decoration-thickness:2px;text-decoration-color:#305ba5}\nbody[data-course-revealed] .u2-markable[aria-pressed=true]{text-decoration-color:#7b3d88;color:#632d71}\n.u2-answer-lines .slide-area .course-gap{border-bottom:1.5px solid #5d6170}\n.u2-notebook{--u2-ruled-row:27px;border:1px solid #ded3a5;border-inline-start:3px solid #d9c78a;padding:10px 19px;background:#fbf5dc;color:#244964;font:italic 20px/var(--u2-ruled-row) \"Segoe UI\",Arial,sans-serif}\n.u2-notebook, .u2-notebook .u2-note-countries{background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(var(--u2-ruled-row) - 1px),#acc6ce calc(var(--u2-ruled-row) - 1px),#acc6ce var(--u2-ruled-row));background-origin:content-box}\n.u2-notebook ul{padding-inline-start:23px}\n.u2-notebook h3{font:italic 700 20px/var(--u2-ruled-row) \"Segoe UI\",Arial,sans-serif}\n.u2-note-countries{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background-color:transparent}\n.u2-note-countries>div+div{border-inline-start:1px solid #577789;padding-inline-start:15px}\n.u2-note-break{height:var(--u2-ruled-row)}\n.u2-listen-and-correct{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,.43fr);gap:20px;align-items:start}\n.u2-listen-and-correct .u2-notebook{--u2-ruled-row:24px;font-size:18.5px;padding-inline:12px}\n.u2-listen-and-correct .u2-notebook h3{font-size:18.5px}\n.u2-correction-lines{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:7px;color:#274774}\n.u2-correction-row{display:grid;grid-template-columns:1em minmax(0,1fr);align-items:baseline;gap:5px;margin-bottom:13px;min-width:0;font-size:18px}\n.u2-correction-row :is(input,.u2-correction-answer){font:inherit;min-width:0;color:#172131;background:#fff;border:0;border-radius:0;border-bottom:1.5px solid var(--u2-answer-line);width:100%;padding:0 1px;box-sizing:border-box}\n.u2-correction-row .u2-correction-answer{display:none;color:#7b3d88}\nbody[data-course-revealed] .u2-correction-row input{display:none}\nbody[data-course-revealed] .u2-correction-row .u2-correction-answer{display:block}\n.u2-exchange{display:grid;gap:15px;grid-template-columns:minmax(0,1fr);align-items:start}\n.u2-exchange p{position:relative;width:fit-content;max-width:94%;padding:10px 13px;background:#f6be9f;border-radius:14px;color:#26201d}\n.u2-exchange p::after{content:\"\";position:absolute;bottom:-9px;left:19px;width:0;height:0;border-top:11px solid #f6be9f;border-right:13px solid transparent}\n.u2-exchange p:nth-child(2){justify-self:end;background:#f9e0d0}\n.u2-exchange p:nth-child(2)::after{left:auto;right:19px;border-top-color:#f9e0d0;border-right:0;border-left:13px solid transparent}\n.u2-rewrite-example{width:fit-content;background:#f7c5a7;padding:11px 18px;border-radius:15px;color:#2c211a}\n.u2-rewrite-example p+p{margin-top:5px;padding-top:5px;border-top:1px solid #e2a17e}\n.u2-rewrite-questions{margin-top:18px}\n.u2-rewrite-questions h2{font-size:18px;margin-bottom:6px}\n.u2-numbered{padding-inline-start:25px}\n.u2-numbered li{padding-inline-start:4px;margin-bottom:5px}\n.u2-numbered li::marker{color:#3a56aa}\n.u2-event-sheet{display:grid;grid-template-columns:minmax(0,1fr) 180px;gap:10px;border:2px solid #4b8296;background:#fff;padding:9px}\n.u2-event-copy{display:grid;gap:7px}\n.u2-event-copy h2{background:#2d7188;color:white;padding:2px 11px;border-radius:17px 0 0 17px;font-size:20px;line-height:1.2}\n.u2-event-copy p{padding:4px 7px 0;font-size:18.75px;line-height:1.22}\n.u2-event-photos{display:flex;flex-direction:column;justify-content:space-between;align-items:stretch;min-width:0}\n.u2-event-photos img{display:block;width:100%;height:auto;max-height:223px;object-fit:contain}\n.u2-content[data-u2-page=b2615] .u2-exchange,.u2-content[data-u2-page=b2627] .u2-exchange{max-width:900px}\n.u2-poster-page,.u2-poster-follow{display:grid;gap:13px;align-items:start}\n.u2-poster-page>.u2-exchange{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;font-size:18px;margin-bottom:4px}\n.u2-poster-page>.u2-exchange p{max-width:none;padding:7px 11px}\n.u2-poster{border:1px solid #6fa08e;border-radius:13px;overflow:hidden;background:#fff}\n.u2-poster>h2{color:#fff;background:#307a61;font-size:27px;line-height:1.1;padding:9px 16px}\n.u2-poster-copy{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px;font-size:18.5px;line-height:1.24;padding:10px 15px 2px}\n.u2-poster-copy section+section{margin-top:8px}\n.u2-poster h3{font-size:19px;line-height:1.18;color:#1f634a;margin-bottom:3px}\n.u2-poster :is(.u2-poster-tradition,.u2-poster-where) h3{color:#a83225}\n.u2-poster-photo{height:197px;display:flex;justify-content:center;align-items:flex-end;background:#fff}\n.u2-poster-photo img{width:auto;height:100%;max-width:100%;object-fit:contain}\n.u2-poster-follow{grid-template-columns:minmax(0,.64fr) minmax(0,1.36fr);gap:17px}\n.u2-poster-follow>.u2-poster-small .u2-poster-copy{font-size:17.5px;line-height:1.23;gap:13px;padding:9px 10px 3px}\n.u2-poster-small .u2-poster-photo{height:172px}\n.u2-poster-follow .u2-exchange{margin-top:13px;font-size:19px}\n.u2-grammar h1{color:#171b21}\n.u2-grammar-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px 17px;align-items:start}\n.u2-grammar-grid h2{font-size:18.5px;color:#54245d;line-height:1.15;margin-bottom:5px}\n.u2-grammar-grid p{font-size:16.5px;margin-bottom:4px}\n.u2-grammar table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:17.5px;line-height:1.2}\n.slide-area .u2-grammar table,.slide-area .u2-grammar :is(th,td){border:1px solid #83388b}.slide-area .u2-grammar :is(th,td){padding:5px 6px}\n.slide-area .u2-grammar th{background:#83388b;color:#fff;font-weight:700;text-align:center;vertical-align:middle}\n.slide-area .u2-grammar th+th{border-inline-start-color:#fff}\n.slide-area .u2-grammar th:not(:last-child){border-inline-end-color:#fff}\n");
