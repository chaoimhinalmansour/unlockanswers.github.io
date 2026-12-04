"use strict";

(function installFashionUnit(data) {
  const unit = "B03-LS-U07";
  const short = id => id.split(":").at(-1);
  const mount = new URL("unit7-media/", document.currentScript.src);
  const themeUrl = new URL("book3-unit7-layout.css", document.currentScript.src);
  themeUrl.search = new URL(document.currentScript.src).search;
  const prepared = Symbol("UNLOCK 3 Unit 7");
  const previousModel = buildClassroomModel;
  const previousBlocks = coursePageBlocks;
  const previousTask = courseTaskHTML;
  const previousUnitOpening = unitOpeningHTML;
  const originalInstruction = instructionHTML;
  const objectivesId = unit + "-classroom:resource:b4736";
  const knowledgeId = unit + "-question:b4739";
  const previousPlacement = courseHasPlacement;
  const previousConnect = classroomStage.connect;
  const previousSkill = classroomStage.renderSkill;
  const previousHeading = classroomStage.heading;
  const student = {text:new Map(), selections:new Map(), marks:new Set()};
  const reviewable = new Set();
  const tasks = {};
  const picture = (file, alt) => '<img src="' + esc(new URL(file, mount).href) + '" alt="' + esc(alt) + '">';
  function sharedOpening(copy) {
    return '<section class="shared-unit-opening" lang="en-GB">' +
      '<div class="shared-unit-opening-copy">' + copy + '</div>' +
      '<figure class="unit-opening-photo shared-unit-opening-photo">' +
      picture("fashion-opening-imagegen.png","A fashion designer marking fabric on a worktable in her studio") +
      '</figure></section>';
  }
  const para = html => "<p>" + html + "</p>";
  const smallList = (values, cls = "", start = 1) =>
    '<ol class="u7-rows ' + cls + '" start="' + start + '">' + values.map(html => "<li>" + html + "</li>").join("") + "</ol>";
  const panel = (body, cls = "") => '<section class="u7-panel ' + cls + '">' + body + "</section>";
  const example = lines => panel(lines.map(line => para("<em>" + esc(line) + "</em>")).join(""), "u7-example");
  const grid = (children, cls = "two") => '<div class="u7-grid ' + cls + '">' + children.join("") + "</div>";
  const numberedGroup = (body, id) => '<section class="u7-group" data-question-part="' + esc(id) + '">' + body + "</section>";
  const numbered = n => '<span class="u7-ordinal">' + n + "</span>";
  function gap(key, label, answer = "", size = 12) {
    const shown = Array.isArray(answer) ? answer.join(" / ") : answer;
    return '<span class="u7-gap' + (shown ? " u7-keyed" : "") + '" style="--line:' + size +
      'ch"><input type="text" data-u7-fill="' + esc(key) + '" autocomplete="off" aria-label="' + esc(label) +
      '">' + (shown ? '<span class="u7-answer" data-u7-answer hidden>' + esc(shown) + "</span>" : "") + "</span>";
  }
  function writeRow(key, label, answer = "") {
    return '<div class="u7-write-row">' + gap(key,label,answer) + "</div>";
  }
  function mark(key, label, correct = false) {
    return '<button type="button" class="u7-mark" data-u7-mark="' + esc(key) + '"' +
      (correct ? ' data-u7-correct' : '') + ' aria-pressed="false">' + esc(label) + '</button>';
  }
  function choices(key, options, correct, label, letters = true) {
    return '<div class="u7-choices" aria-label="' + esc(label) + '">' + options.map((text, i) =>
      '<button type="button" data-u7-choice="' + esc(key) + '" data-choice="' + i + '"' +
      (i === correct ? " data-u7-correct" : "") + ' aria-pressed="false">' +
      (letters ? '<span class="u7-option-label">' + String.fromCharCode(97 + i) + '</span>' : "") +
      esc(text) + "</button>").join("") + "</div>";
  }
  function circledNumber(index) {
    return String.fromCodePoint(0x2460 + index);
  }
  function numberedWordBox(words, columns, title = "") {
    return '<section class="u7-wordbox u7-numbered-bank" style="--bank-columns:'+columns+'">'+
      (title ? '<h2>'+esc(title)+'</h2>' : "") +
      '<ol>'+words.map((word,i)=>'<li><span class="u7-bank-number" aria-hidden="true">'+
        circledNumber(i)+'</span><strong>'+esc(word)+'</strong></li>').join("")+'</ol></section>';
  }
  function circleOption(key, index, option, answer, style) {
    const letter=String.fromCharCode(97+index);
    const circle = text => '<span class="u7-circle-target">'+esc(text)+'</span>';
    const body=style==="letter" ? circle(letter)+' <span>'+esc(option)+'</span>' :
      (style==="labelled-word" ? '<span class="u7-circle-label">'+letter+'</span>' : "")+circle(option);
    return '<button type="button" class="u7-circle-choice" data-u7-circle data-u7-choice="'+esc(key)+'" data-choice="'+index+
      '"'+(index===answer ? " data-u7-correct" : "")+' aria-pressed="false">'+body+'</button>';
  }
  function circleOptions(key, options, answer, label, style = "letter") {
    return '<div class="u7-circle-options" role="group" aria-label="'+esc(label)+'">'+
      options.map((item,i)=>circleOption(key,i,item,answer,style)).join("")+'</div>';
  }

  function emphasis(text, words) {
    const safe = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
    return esc(text).replace(new RegExp("\\b(" + safe.join("|") + ")\\b","g"), "<strong>$1</strong>");
  }
  function take(c) {
    return c.items.map(item => item.prompt);
  }
  function fitFill(text, render, keepTogether = false) {
    let cursor = 0;
    let result = "";
    for (const token of text.matchAll(/\((\d+)\)(?:\s*_{3,})?/g)) {
      const field = '<sup>(' + token[1] + ')</sup> ' + render(Number(token[1]));
      result += esc(text.slice(cursor, token.index)) + (keepTogether ? '<span class="u7-note-slot">'+field+'</span>' : field);
      cursor = token.index + token[0].length;
    }
    return result + esc(text.slice(cursor));
  }
  function noteColumn(entry, prefix, keys, length) {
    const inline = string => fitFill(string,n=>gap(prefix+n,"Note "+n,keys?.[n-1],length),prefix==="fast-note-");
    return numberedGroup('<h3>' + inline(entry[0]) + '</h3>' + entry[1].map(line => para(inline(line))).join(""),entry[0][0]);
  }
  function predict(entry, showKey) {
    return smallList(entry.items.map((item,i)=>{
      const [before, after] = item.prompt.split(/_{3,}/);
      const options = item.options.map((option,index)=>circleOption(
        "predict-"+i,index,option,showKey?data.watching.switchKeys[i]:null,"word"));
      return para(esc(before)+'<span class="u7-prediction-options" role="group" aria-label="Prediction '+(i+1)+'">'+
        options.join('<span class="u7-option-slash" aria-hidden="true"> / </span>')+'</span>'+esc(after));
    }),"u7-predictions");
  }

  function emphasisPractice(withKey = false) {
    return smallList(data.emphasis.prompts.map((line,i) =>
      para('<span class="u7-subletter">a</span><em>' + esc(line) + "</em>") +
      '<div class="u7-subrow"><span class="u7-subletter">b</span>' +
      gap("emphasis-" + (i+1),"Sentence "+(i+1),withKey?data.emphasis.answers[i][0]:"") + '</div>'),"rewrite");
  }
  function watchingFacts(c) {
    const columns = [[0, 1, 2], [3, 4]];
    const build = indices => indices.map(i => {
      const id = i + 1;
      const choice = choices("raeburn-" + id, ["T", "F"], data.watching.answers[i] ? 0 : 1, "Statement " + id, false);
      const sentence = '<div class="u7-fact">' + numbered(id) + para(esc(c.items[i].prompt)) + choice + "</div>";
      return numberedGroup(sentence + writeRow("raeburn-fix-" + id, "Correction " + id, data.watching.corrections[i]), id);
    }).join("");
    return grid(columns.map(indices => "<div>" + build(indices) + "</div>"), "two checks");
  }
  function q(id) {
    const item = allCases.get(id);
    if (!item) throw new Error("Missing Fashion exercise: " + id);
    return item;
  }
  const allCases = new Map();

  tasks.b4741 = [c => {
    const definitions = c.provided.trim().split(/\r?\n/).map(line=>{
      const [term, definition] = line.split(" (n phr) ");
      return para("<strong>"+esc(term)+"</strong> (n phr) "+esc(definition));
    });
    return panel(definitions.join(""),"u7-definition-box")+smallList(take(c).map(esc),"u7-discussion-questions");
  }];
  tasks.b4742 = [c => grid([predict(c,false),grid([1,2,3,4].map(i=>picture("video-photo-"+i+".png","Photo "+i)),"two video-photos")],"with-photo")];
  tasks.b4745 = [c => grid([panel('<h2>Exercise 2</h2>'+predict(q("b4742"),true),"u7-reference"),
     panel(para("Christopher Raeburn’s fashions are sustainable and ethical because") +
      writeRow("raeburn-sentence","Complete the sentence","he uses recycled materials."),"u7-video-completion")],"two")];
  tasks.b4747 = [watchingFacts];
  tasks.b4748 = [c => smallList(c.items.map((item,i)=>para(emphasis(item.prompt,[data.watching.bold[i]]))+
    circleOptions("watch-word-"+i,item.options,data.watching.choice[i],"Word meaning "+(i+1))),"word-meanings")];
  tasks.b4754 = [c => numberedWordBox(data.fastWords,8) + '<article class="u7-article"><h2>‘Fast Fashion’</h2>' +
    c.provided.replace(/^#{1,5}[^\n]+\n/,"").trim().split(/\n\s*\n/).map(p=>para(fitFill(p,n=>gap("fast-"+n,"Gap "+n,data.fastKeys[n-1],11)))).join("")+'</article>'];
  function fastFashionOutline() {
    const groups = data.fastNote.map(([label, lines],i)=>[
      i===3 ? "D Overall:" : label,
      lines.map(line=>line.replace("/ natural scenes,", "/ natural scenes.").replace(/designs for \(6\)(?!\.)/, "designs for (6)."))
    ]);
    const leaf = group => '<div class="u7-outline-leaf">'+group.map(row=>
      noteColumn(row,"fast-note-",data.fastNoteKeys,8)).join("")+'</div>';
    return '<div class="u7-notebook fast-notes u7-outline-paper"><h2>Fast fashion</h2>'+
      grid([leaf(groups.slice(0,2)),leaf(groups.slice(2))],"two u7-outline-grid")+'</div>';
  }
  tasks.b4758 = [fastFashionOutline];

  tasks.b4763 = [() => emphasisPractice()];
  tasks.b4767 = [() => emphasisPractice(true)];
  tasks.b4769 = [() => emphasisPractice()];
  tasks.b4771 = [c => smallList(take(c).map((line,i)=>{
    const [word,omitted] = data.vowelWords[i];
    const at = line.indexOf(word);
    if(at<0)throw new Error("Missing vowel target");
    const letters = Array.from(word,(letter,k)=>/[aeiouy]/i.test(letter)?mark("vowel-"+i+"-"+k,letter,k===omitted):esc(letter)).join("");
    return esc(line.slice(0,at))+'<strong class="u7-vowel" aria-label="'+esc(word)+'">'+letters+"</strong>"+esc(line.slice(at+word.length));
  }),"vowels")];
  tasks.b4772 = [() => numberedWordBox(data.vowelBox.flat(),3,"Common words in which a vowel is often omitted")+
      smallList([1,2,3,4,5].map(i=>gap("vowel-sentence-"+i,"Sentence "+i)),"write-all")];

  tasks.b4775 = [c => example(c.provided.trim().split(/\n\s*\n/))];
  tasks.b4777 = [c => smallList(c.items.map((item,i)=>para(esc(item.prompt).replace(/_{2,}/g,'<span class="u7-choice-blank" aria-label="Answer position"></span>'))+
    circleOptions("recent-choice-"+i,item.options,[0,2,1,0][i],"Answer "+(i+1),"labelled-word")),"u7-recent-choice")];
  tasks.b4778 = [c => smallList(take(c).map((line,i)=>para(esc(line))+writeRow("recent-"+i,"Sentence "+(i+1),data.recentKeys[i][0])),"recent")];
  const indexByFutureItem = [0,1,2,4,5];
  tasks.b4781 = [c=>numberedWordBox(data.futureVerbs,7)+smallList(c.items.map((item,i)=>{
    let index=indexByFutureItem[i];
    let cursor=0;
    let result="";
    const line=item.prompt;
    for(const token of line.matchAll(/_{3,}/g)){
      result+=esc(line.slice(cursor,token.index))+gap("future-"+index,"Gap "+(index+1),data.futureKeys[index][0],17);
      cursor=token.index+token[0].length;
      index++;
    }
    return result+esc(line.slice(cursor));
  }),"future")];
  function futureStems() {
    return smallList(take(q("b4783")).map((line,i)=>{
      const prompt=esc(line.replace(/_{3,}/g,"").trim());
      return '<div class="u7-subrow"><span>'+prompt+'</span>'+gap("future-prediction-"+i,"Prediction "+(i+1))+"</div>";
    }),"predictions");
  }
  tasks.b4783 = [() => numberedWordBox(["cars","communication","fashion","homes","science","space travel","technology","the environment","your life"],5)+futureStems()];
  tasks.b4784 = [c => example(["Ten years from now, I’ll be living in Japan!","Really? What will you be doing there?"])+futureStems()];
  for(const id of ["b4745","b4747","b4748","b4754","b4758","b4767","b4771","b4777","b4778","b4781"])reviewable.add(id);


  const phaseUpdates = {b4763:"POST-LISTENING",b4767:"POST-LISTENING",b4769:"POST-LISTENING"};
  const customAnswers = {
    b4745:"He uses recycled materials.",
    b4747:data.watching.answers.map((truth,i)=>(i+1)+" "+(truth?"T":"F. "+data.watching.corrections[i])).join("\n"),
    b4748:"1 b, 2 a, 3 a, 4 b, 5 b",
    b4754:data.fastKeys.map((a,i)=>(i+1)+" "+a).join("\n"),
    b4758:data.fastNoteKeys.map((a,i)=>(i+1)+" "+a).join("\n"),
    b4767:data.emphasis.answers.map((a,i)=>(i+1)+" "+a.join(" / ")).join("\n"),
    b4771:data.vowelWords.map(([word,index],i)=>(i+1)+" "+word.slice(0,index)+"("+word[index]+")"+word.slice(index+1)).join("\n"),
    b4778:data.recentKeys.map((a,i)=>(i+1)+" "+a.join(" / ")).join("\n"),
    b4781:data.futureKeys.map((a,i)=>(i+1)+" "+a.join(" / ")).join("\n")
  };
  function sourcesFor(row, newPages, source) {
    row.pages = newPages;
    row.sourceImages = [row.sourceImages[0], source.sourceImages[0]];
  }
  const notebookLesson = "B03-LS-p151-01";
  const auxiliaryLesson = "B03-LS-p152-01";
  const vowelsLesson = "B03-LS-p153-01";
  const grammarLessons = new Set(["B03-LS-p154-01","B03-LS-p155-01"]);
  function nativeBlocks(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const marked = line => line.replaceAll("<u>","<strong><u>").replaceAll("</u>","</u></strong>");
    const read = node => {
      if (node.classList.contains("u7-example")) {
        const blocks=[];
        for(const p of node.children) {
          if(p.textContent.startsWith("(=")) blocks.push({kind:"paragraph",text:p.innerHTML});
          else if(blocks.at(-1)?.kind==="examples") blocks.at(-1).lines.push(marked(p.innerHTML));
          else blocks.push({kind:"examples",lines:[marked(p.innerHTML)]});
        }
        return blocks;
      }
      if (node.tagName==="P") return [{kind:"paragraph",text:node.innerHTML}];
      if (node.tagName==="H2") return [{kind:"heading",text:node.innerHTML}];
      return [...node.children].flatMap(read);
    };
    return [...template.content.children].flatMap(read);
  }
  function lessonPages(id, entry) {
    if (id===notebookLesson) return [{blocks:[
      {kind:"paragraph",text:"Using an outline is an effective way to take notes while you listen. An outline helps you organize main areas of focus and details in a way that is easy to review later."},
      {kind:"paragraph",text:"An outline can be organized like this:"},
    ]}];
    if (id===auxiliaryLesson) return [{blocks:[],columns:entry.pages.map(nativeBlocks)}];
    if (id===vowelsLesson) return [{blocks:[
      {kind:"paragraph",text:"Speakers don’t always pronounce every letter in a word. Unstressed vowels are sometimes not pronounced when they appear between a consonant and /l/ or /r/."},
      {kind:"columns",ratios:[1,1],cells:["**Every** is usually pronounced /ˈev·ri/.","**Family** is often pronounced /ˈfæm·li/."]},
      {kind:"heading",text:"Common words in which a vowel is often omitted"},
      {kind:"columns",ratios:[1,1,1],cells:data.vowelBox[0].map((_,col)=>data.vowelBox.map(row=>row[col]).join("<br>"))},
    ]}];
    if (grammarLessons.has(id)) return entry.pages.map(html=>({blocks:nativeBlocks(html)}));
    return entry.pages.map(()=>({blocks:[]}));
  }
  function renderNativeLesson(entry, part, className) {
    const template = document.createElement("template");
    template.innerHTML = previousSkill(entry,part);
    const section = template.content.firstElementChild;
    if (className) section.classList.add(className);
    return section;
  }
  function outlineTeaching(entry, part) {
    const lesson = renderNativeLesson(entry, part, "u7-note-lesson");
    const columns = ["A", "B"].map((letter, index) =>
      '<section class="u7-outline-leaf"><h3>'+letter+' Main focus '+(index+1)+
      '</h3><ol><li>Detail 1</li><li>Detail 2</li></ol></section>');
    lesson.insertAdjacentHTML("beforeend",
      '<section class="u7-notebook u7-outline-paper u7-outline-example" aria-labelledby="u7-outline-topic">'+
      '<h2 id="u7-outline-topic">I Topic</h2>'+grid(columns,"two u7-outline-grid")+"</section>");
    return lesson.outerHTML;
  }

  function auxiliaryTeaching(entry, part) {
    const lesson=renderNativeLesson(entry,part,"u7-auxiliary-lesson");
    const title=lesson.querySelector("h1");
    const head=document.createElement("div");
    head.className="u7-auxiliary-heading";
    const track=document.createElement("div");
    track.className="u7-inline-track";
    track.innerHTML='<span>Track 7.2</span><audio controls preload="metadata" aria-label="Track 7.2"></audio>';
    track.querySelector("audio").src=new URL("track-7.2.mp3",mount).href;
    head.append(title,track);
    lesson.append(head);
    const columns=document.createElement("div");
    columns.className="u7-auxiliary-columns";
    for(const blocks of entry.flow.pages[part].columns){
      const source=renderNativeLesson({...entry,flow:{...entry.flow,pages:[{blocks}]}},0);
      const group=document.createElement("div");
      group.append(...[...source.children].slice(1));
      columns.append(group);
    }
    lesson.append(columns);
    return lesson.outerHTML;
  }

  function setTitle(row, key) {
    const changed = data.skills[key];
    if(changed) row.instruction = changed.title;
    if(key===vowelsLesson) row.instruction = "Vowel omission";
  }
  buildClassroomModel = function(definition) {
    if(!definition.fixtures.some(row=>row.id.startsWith(unit+"-question:")))return previousModel(definition);
    const cinema=classroomVideoProfiles[unit];
    if(cinema) cinema.cues=cinema.cues.map(([start,end,en,zh])=>[start,end,
      en.replace(/\bRayburn\b/g,"Raeburn"),zh.replace(/\bRayburn\b/g,"Raeburn")]);
    for(const row of definition.lessonFlow.entries) setTitle(row,short(row.id));
    for(const lesson of definition.lessonFlow.lessons) {
      for(const step of lesson.steps) {
        const key=short(step.id);
        const title=key===vowelsLesson?"Vowel omission":data.skills[key]?.title;
        if(title) step.label=title;
      }
    }
    const model=previousModel(definition);
    for(const c of model.cases) allCases.set(short(c.id),c);
    for(const c of model.cases) {
      const id=short(c.id);
      const entry=data.skills[id] ?? (id===vowelsLesson?{title:"Vowel omission"}:null);
      if(entry) {
        c.instruction=entry.title;
        c.flow.pages=lessonPages(id,entry);
        if(id===auxiliaryLesson) {
          c.coursePages=[[]];
          c.courseMaterials=[];
          c.courseMedia=[];
        }
        for(const lesson of definition.lessonFlow.lessons) {
          const step=lesson.steps.find(row=>row.id===c.id);
          if(step) step.label=entry.title;
        }
      }

      if(!tasks[id])continue;
      c[prepared]=tasks[id].map((_,part)=>[{kind:"u7-material",id,part}]);
      c.coursePages=c[prepared];
      c.courseMaterials??=[];
      c.courseMedia??=[];
      c.courseVisuals??=[];
      if(phaseUpdates[id])c.context={...c.context,phaseTitle:phaseUpdates[id]};
      if(customAnswers[id]) {
        coursePublishedAnswers[c.id]={...coursePublishedAnswers[c.id],rewriteKey:customAnswers[id]};
        c.courseAnswer={...c.courseAnswer,text:customAnswers[id]};
      }else if(id==="b4775") {
        c.courseAnswer={kind:"open-response",references:[]};
      }
    }
    sourcesFor(q("b4742"),[148,149],q("b4747"));
    // Native references remain accessible from affected exercises, with the specimen in the main panel.
    return model;
  };

  coursePageBlocks=(exercise,part)=>exercise[prepared]?.[part]??previousBlocks(exercise,part);
  courseHasPlacement=block=>block.kind==="u7-material"?reviewable.has(block.id):previousPlacement(block);
  function taskMarkup(id,part) {
    return '<section class="u7-content" data-u7-screen="'+esc(id)+'" lang="en-GB">'+tasks[id][part](q(id))+"</section>";
  }
  instructionHTML = (exercise, showNumber) =>
    exercise.id === knowledgeId ? "" : originalInstruction(exercise, showNumber);
  unitOpeningHTML = (entry,opening) => entry.id === objectivesId
    ? sharedOpening(previousUnitOpening(entry,{...opening,photo:null}))
    : previousUnitOpening(entry,opening);

  courseTaskHTML = (exercise,part) => {
    if(exercise.id === knowledgeId) {
      return sharedOpening(originalInstruction(exercise) + smallList(take(exercise).map(esc),"opening-questions"));
    }
    return exercise[prepared] ? taskMarkup(short(exercise.id),part) : previousTask(exercise,part);
  };

  classroomStage.heading=(exercise,header)=>{
    const id=short(exercise.id);
    if(data.skills[id]||id===vowelsLesson){
      const prior=previousHeading(exercise,header);
      const phases = {[notebookLesson]:"WHILE LISTENING",[auxiliaryLesson]:"POST-LISTENING",[vowelsLesson]:"PRONUNCIATION FOR LISTENING"};
      return {...prior,phase:phases[id]??"",activity:grammarLessons.has(id)||exercise.stageTeaching==="GRAMMAR"?"GRAMMAR":"SKILLS"};
    }
    const heading=previousHeading(exercise,header);
    return phaseUpdates[id]?{...heading,phase:phaseUpdates[id]}:heading;
  };
  classroomStage.renderSkill=(entry,part)=>{
    const id=short(entry.id);
    if(id===auxiliaryLesson)return auxiliaryTeaching(entry,part);
    if(id===notebookLesson)return outlineTeaching(entry,part);
    if(id===vowelsLesson)return previousSkill(entry,part);
    if(grammarLessons.has(id))return renderNativeLesson(entry,part,"u7-grammar-native").outerHTML;
    const skill=data.skills[id];
    if(!skill)return previousSkill(entry,part);
    return '<section class="u7-skill" data-u7-skill="'+id+'" lang="en-GB"><h1>'+esc(skill.title)+'</h1>'+skill.pages[part]+"</section>";
  };

  function wireFields(doc){
    const fields=[...doc.querySelectorAll("[data-u7-fill]")];
    const buttons=[...doc.querySelectorAll("button[data-u7-mark],button[data-u7-choice]")];
    const answers=[...doc.querySelectorAll("[data-u7-answer]")];
    const sync=()=>{
      const reveal=doc.body.hasAttribute("data-course-revealed");
      for(const field of fields) {
        const key=field.dataset.u7Fill;
        field.value=student.text.get(key)??"";
        field.hidden=reveal&&field.parentElement.classList.contains("u7-keyed");
      }
      for(const b of buttons){
        const active=b.hasAttribute("data-u7-mark")?student.marks.has(b.dataset.u7Mark):student.selections.get(b.dataset.u7Choice)===b.dataset.choice;
        b.setAttribute("aria-pressed",String(reveal?b.hasAttribute("data-u7-correct"):active));
        b.disabled=reveal;
      }
      for(const answer of answers)answer.hidden=!reveal;
    };
    for(const f of fields)f.addEventListener("input",()=>student.text.set(f.dataset.u7Fill,f.value));
    for(const b of buttons)b.addEventListener("click",()=>{
      if(b.hasAttribute("data-u7-choice")) {
        const key=b.dataset.u7Choice;
        if(b.hasAttribute("data-u7-circle")&&student.selections.get(key)===b.dataset.choice) student.selections.delete(key);
        else student.selections.set(key,b.dataset.choice);
      }
      else if(!student.marks.delete(b.dataset.u7Mark))student.marks.add(b.dataset.u7Mark);
      sync();
    });
    doc.querySelector("[data-course-reveal]")?.addEventListener("click",()=>queueMicrotask(sync));
    sync();
  }
  classroomStage.connect=(doc,entry=cases[current])=>{
    previousConnect(doc,entry);
    const id=short(entry.id);
    const isOpening = entry.id === objectivesId || entry.id === knowledgeId;
    if(!isOpening&&!tasks[id]&&!data.skills[id]&&id!==vowelsLesson)return;
    const style=doc.createElement("link");
    style.rel="stylesheet";
    style.href=themeUrl.href;
    doc.head.append(style);
    wireFields(doc);
  };
})(unlockBook3Unit7Text);