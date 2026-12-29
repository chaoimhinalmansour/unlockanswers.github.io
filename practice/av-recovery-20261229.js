"use strict";
window.UnlockAV=(()=>{
  function ranges(media,previous=[]){
    const all=previous.slice();
    for(let i=0;i<media.played.length;i++)all.push([media.played.start(i),media.played.end(i)]);
    const merged=[];
    for(const [a,b] of all.sort((x,y)=>x[0]-y[0])){
      if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||a>=b)continue;
      const p=merged.at(-1);
      if(p&&p[1]>=a)p[1]=Math.max(b,p[1]);else merged.push([a,b]);
    }
    return merged;
  }
  function notice(parent){
    const box=document.createElement("div"), message=document.createElement("span"), button=document.createElement("button");
    box.setAttribute("role","status");
    box.className="av-message";
    button.type="button";
    box.append(message,button);
    parent.append(box);
    box.hidden=true;
    return (text="",fn=null,label="Retry")=>{
      if(!text&&box.hidden)return;
      if(!box.hidden&&text===message.textContent&&button.onclick===fn&&button.textContent===label)return;
      message.textContent=text;
      button.hidden=!fn;
      button.textContent=label;
      button.onclick=fn;
      box.hidden=!text;
    };
  }
  const style=document.createElement("style");
  style.textContent=".av-message:not([hidden]){position:fixed;left:50%;transform:translateX(-50%);bottom:calc(68px + env(safe-area-inset-bottom));z-index:9999;max-width:85vw;width:max-content;display:flex;align-items:center;gap:14px;border-radius:12px;background:#18283c;color:white;font:600 15px/1.4 system-ui;padding:7px 14px;box-shadow:0 3px 15px #0003}.av-message button:not([hidden]){display:inline-flex;align-items:center;justify-content:center;font:inherit;padding:5px 12px;min-height:40px;border-radius:9px;color:#13253a;background:#f5d77d;border:0}.av-message [hidden],.av-message[hidden]{display:none!important}.av-message:has(button[hidden]){pointer-events:none}";
  document.head.append(style);
  async function download(url,ms,mode="default"){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),ms);
    try{
      const r=await fetch(url,{credentials:"omit",signal:c.signal,cache:mode});
      if(r.status!==200)throw Error("Incomplete download");
      const b=await r.arrayBuffer();
      if(!b.byteLength || (r.headers.get("content-length")&&!r.headers.get("content-encoding")&&+r.headers.get("content-length")!==b.byteLength))throw Error("Incomplete media");
      return b;
    }finally{clearTimeout(timer)}
  }
  function audio(a,dock,playback,opts={}){
    const show=notice(dock),play=dock.querySelector("[data-listen-play]");
    let id=0,task=null,busy=false,intent=false,failures=0,position=0,waiting=0,last=0,queued=false,activeURL="",hint=0;
    const locked=()=>!task||dock.hidden||play.disabled||opts.locked?.();
    function notify(text="",fn){clearTimeout(hint);hint=0;show(text,fn)}
    function cancel(){
      id++;task=null;intent=busy=queued=false;position=waiting=last=failures=0;
      a.avPrior=[];a.avFile="";notify();a.pause();if(activeURL)URL.revokeObjectURL(activeURL);activeURL="";
    }
    function reset(url,getBlob){
      cancel();task={url,getBlob};
      a.removeAttribute("src");a.load();
      load(false);
    }
    function halt(){
      busy=false;queued=false;intent=false;waiting=0;
      a.pause();notify("Audio interrupted.",retry);
    }
    function retry(){
      if(locked())return;
      failures=0;intent=true;load(false);
    }
    function recover(){
      if(!task||busy)return;
      if(failures>=2)return halt();
      failures++;load(!!activeURL&&(failures===2||!!a.error));
    }
    function start(){
      if(!intent||locked()){intent=false;return}
      const token=id;
      a.play().catch(err=>{
        if(token!==id||err.name==="AbortError")return;
        if(err.name==="NotAllowedError"){
          intent=false;notify("Tap to continue.",()=>{notify();intent=true;start()});
        }else if(!a.error)recover();
      });
    }
    async function load(direct){
      const token=++id;
      busy=true;queued=intent;waiting=0;
      const t=task;
      if(t.current){
        a.avPrior=ranges(a,a.avPrior);
        if(!a.seeking&&a.currentTime>0&&!a.ended)position=a.currentTime;
        opts.beforeSwitch?.();
      }
      if(!a.paused)a.pause();
      notify(position?"Reconnecting audio…":"Loading audio…");
      if(!direct)hint=setTimeout(()=>{if(id===token&&busy)notify("Still loading…",()=>{if(id===token)load(true)})},3000);
      let blob;
      if(!direct){
        try{blob=await t.getBlob(failures>0)}catch{direct=true}
        if(token!==id)return;
      }
      if(activeURL)URL.revokeObjectURL(activeURL);
      activeURL=direct?"":URL.createObjectURL(blob);
      const src=activeURL||t.url;
      t.current=src;a.avSource=new URL(src,document.baseURI).href;
      opts.resume?.(position);
      a.src=src;playback.setSpeed();playback.clearError();
      if(position>0&&!opts.resume)a.currentTime=position;
      busy=false;intent=queued;
      notify();playback.render();
      if(intent)start();
    }
    play.addEventListener("click",e=>{
      if(!task||locked())return;
      if(busy){e.stopImmediatePropagation();queued=intent=!intent;notify(intent?"Preparing playback…":"Loading audio…",()=>{if(busy)load(true)});return}
      if(a.error||failures>=2&&a.paused&&waiting===0){e.stopImmediatePropagation();retry()}
    },true);
    a.addEventListener("play",()=>{if(task&&!busy){intent=true;last=a.currentTime;waiting=Date.now()}});
    a.addEventListener("pause",()=>{
      if(!task||!a.paused||a.error||busy)return;
      intent=queued=false;waiting=0;if(!a.error&&failures<2)notify();
    });
    a.addEventListener("ended",()=>{intent=queued=false;waiting=position=failures=0;notify()});
    a.addEventListener("error",()=>{if(task&&a.error&&!busy){playback.clearError();recover()}});
    a.addEventListener("loadedmetadata",()=>{if(task&&!busy&&!intent)notify()});
    a.addEventListener("timeupdate",()=>{if(task&&!busy&&!a.seeking&&a.readyState>=2&&!a.ended)position=a.currentTime});
    a.addEventListener("seeked",()=>{if(task&&!busy&&a.readyState>=2)position=a.currentTime});
    setInterval(()=>{
      if(!task||busy||a.paused||a.ended||!intent||locked()||document.hidden)return;
      if(Math.abs(a.currentTime-last)>.025&&!a.seeking&&a.readyState>=2){
        position=last=a.currentTime;waiting=Date.now();failures=0;
        if(!hint)show();return;
      }
      if(!waiting)waiting=Date.now();
      const ms=Date.now()-waiting;
      if(ms>5500)recover();
      else if(ms>1000)notify("Buffering audio…",retry);
    },350);
    dock.addEventListener("input",e=>{
      if(!task||!opts.limit||!e.target.matches(".gold-audio-track input"))return;
      const limit=opts.limit();
      if(Number(e.target.value)>limit+.15){
        e.stopImmediatePropagation();e.target.value=String(a.currentTime);
        notify("You can replay the part you have heard.");
        hint=setTimeout(()=>{hint=0;show()},2200);
      }
    },true);
    return {reset,cancel,active:()=>task?.current,waiting:()=>busy};
  }
  return {notice,download,audio,ranges};
})();
