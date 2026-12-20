"use strict";
(function(){
  const rev = "listening-h123-20261220", root = new URL("../", document.currentScript.src);
  const packs = new Map(), offline = new Map(), data = new Map(), clips = new Map();
  const mediaPattern = /^assets\/listening-h123-20261220\/(B[1-5]U[01][0-9]H[123])_([1234])\.mp3$/;
  const primary = "https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-listening-h123-20261220/";
  function revision(meta,code){
    return meta && /^[1-5]$/.test(meta.book) && Number.isInteger(meta.unit) &&
      meta.unit>=1 && meta.unit<=(meta.book===5?10:8) && /^L_H[123]$/.test(code)
      ? rev+"-"+meta.id.toLowerCase() : null;
  }
  async function load(meta,code,signal){
    const expected=revision(meta,code);
    if (!expected) throw Error("Invalid listening task");
    if (!packs.has(meta.id)) {
      const resp = await window.UnlockPracticeCatalog.readResource("data/"+rev+"/"+meta.id.toLowerCase()+".json",signal);
      const pack=await resp.json();
      if (pack.revision!==expected||pack.id!==meta.id||signal?.aborted) throw Error("Listening resource changed");
      packs.set(meta.id,pack);
    }
    const part=packs.get(meta.id).forms[code], key=meta.id+code.slice(2);
    if (part?.questions.length!==25||Object.keys(part.audio).length!==4||part.guide.length!==25) throw Error("Incomplete listening form");
    offline.set(key,part.offline);
    const sheet = {questions:part.questions,passages:[],listening25:true};
    const unit = {...meta, revision:expected, audio:part.audio, listeningCues:part.tracks,
      sheets:{[code]:sheet}, edition:"Listening H1 H2 H3"};
    return {unit,bank:{sheets:{[code]:part.guide}}};
  }
  function url(file){
    return mediaPattern.test(file) ? clips.get(file)||primary+file.split("/").pop() : "../"+file;
  }
  async function fetchPack(key) {
    const info = offline.get(key);
    if (!info) throw Error("Listening assignment has not loaded");
    const source=new URL("/unlock-media-homework/"+rev+"/"+key+".zip",root);
    const response=await fetch(source,{credentials:"omit"});
    if (!response.ok) throw Error("Listening download unavailable");
    const bytes=new Uint8Array(await response.arrayBuffer());
    if (bytes.length!==info.bytes) throw Error("Incomplete recording pack");
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
    if (Array.from(digest,x=>x.toString(16).padStart(2,"0")).join("")!==info.digest) throw Error("Listening download incomplete");
    return window.fflate.unzipSync(bytes);
  }
  async function copy(file,signal){
    const match=mediaPattern.exec(file);
    if (!match) throw Error("Invalid recording reference");
    const id=match[1];
    if(!data.has(id)){
      if(data.size>2)data.delete(data.keys().next().value);
      data.set(id,fetchPack(id).catch(err=>{data.delete(id);throw err}));
    }
    const pack=await data.get(id);
    signal?.throwIfAborted();
    const bytes=pack[file.split("/").pop()];
    if(!bytes?.length)throw Error("Recording missing");
    return new Blob([bytes],{type:"audio/mpeg"});
  }
  async function backup(file,audio,playback){
    if(!mediaPattern.test(file)||clips.has(file)||audio.getAttribute("src")!==url(file))return;
    const source=audio.getAttribute("src"), resume=audio.currentTime, rate=audio.playbackRate;
    const play=audio.dataset.listeningPlay==="yes";
    try{
      const blob=await copy(file);
      if(audio.getAttribute("src")!==source)return;
      const cached=URL.createObjectURL(blob);
      clips.set(file,cached);
      if(clips.size>8){
        const key=clips.keys().next().value;
        URL.revokeObjectURL(clips.get(key));
        clips.delete(key);
      }
      audio.src=cached;
      audio.playbackRate=rate;
      if (resume>0)audio.currentTime=resume;
      playback.clearError();
      if(play)audio.play().catch(()=>playback.clearError());
    }catch(e){if(audio.getAttribute("src")===source)playback.reportError()}
  }
  function inherit(meta,code,studentKey,old,read){
    if (!revision(meta,code)||old.sequence||old.first||old.homeworkVocabulary||Object.keys(old.draft||{}).length)return old;
    try {
      const k="unlock.practice.subject.v2:"+studentKey+":"+code;
      const token=localStorage.getItem("unlock.practice.current-attempt.v1:"+k);
      const previous=read(token&&/^[a-z0-9-]{1,80}$/.test(token)?k+":run:"+token:k);
      const v=previous?.homeworkVocabulary;
      if(v && v.bankId==="B0"+meta.book+"-LS-U"+String(meta.unit).padStart(2,"0") &&
        window.UnlockVocabularyBank?.entry(v.bankId,v.revision))return {...old,homeworkVocabulary:v};
    }catch{}
    return old;
  }
  window.UnlockListeningForms={revision,load,url,copy,backup,inherit,has:file=>mediaPattern.test(file)};
})();