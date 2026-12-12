(function () {
  'use strict';
  const C=window.MyThinoCore,UI=window.MyThinoUI,key='my-thino-preview-v1';
  const today=C.dateKey(),yesterday=C.shiftDate(today,-1);const listeners=new Set();let home,toastTimer;
  function sample() {
    const files={};let i=0;
    function add(date,time,text,periodId) {
      const iso=new Date(date+'T'+time+':00').toISOString();const period=C.DEFAULTS.periods.find(p=>p.id===periodId);
      const entry={id:'sample-'+(++i),date,time,text,kind:period?'period':'memo',createdAt:iso,updatedAt:iso,...(period?{periodId,periodName:period.name}:{})};
      const path=C.DEFAULTS.dailyFolder+'/'+date+'.md';files[path]=C.upsert(files[path]||`# ${date}\n\n`,entry);
    }
    add(today,'10:35','想要一个打开就能记录的首页。\n\n随手留住念头，也看得见这一天把精力花在了哪里。\n\n#想法 #插件');
    add(today,'09:20','今天先把最常用的三个流程走通：\n- 快速记下一条想法\n- 补充上午、下午、晚上的主要投入\n- 用自己的快捷入口开始记录\n\n#日常');
    add(today,'11:40','梳理首页的结构，整理随手记与时段小结的使用流程。','morning');
    add(yesterday,'21:15','把零散的记录留下来，回头看时才会发现自己已经走了这么远。\n\n#日常');
    add(yesterday,'14:10','一个小想法：记录时越轻松，越容易成为习惯。可以慢慢探索 [[自己的工作流]]。\n\n#想法');
    return {settings:C.clone(C.DEFAULTS),files};
  }
  let state;
  try{const stored=JSON.parse(localStorage.getItem(key));state=stored&&stored.files&&stored.settings?stored:sample();state.settings=C.validateSettings(state.settings);}catch{state=sample();}
  function persist(next){localStorage.setItem(key,JSON.stringify(next));state=next;}
  function notify(message){document.querySelector('.preview-toast')?.remove();const toast=UI.el('div','preview-toast',message);toast.setAttribute('role','status');document.body.append(toast);clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.remove(),2500);}
  const io={
    read:async path=>state.files[path]||'',
    list:async folder=>Object.keys(state.files).filter(p=>p.slice(0,p.lastIndexOf('/'))===folder),
    update:async(path,fn)=>{const files={...state.files,[path]:fn(state.files[path]||'')};persist({...state,files});}
  };
  const store=new C.FileStore(io,()=>state.settings);
  function inline(parent,text){
    const pattern=/(\[\[[^\]\n]+\]\])|(\*\*[^*\n]+\*\*)|(`[^`\n]+`)|((?:^|\s)#[\p{L}\p{N}_\/-]+)/gu;let offset=0,match;
    while((match=pattern.exec(text))){parent.append(document.createTextNode(text.slice(offset,match.index)));const token=match[0];
      if(match[1]){const link=UI.el('a','',token.slice(2,-2));link.href='#';link.addEventListener('click',e=>{e.preventDefault();notify('安装后可在 Obsidian 打开此双向链接');});parent.append(link);}
      else if(match[2])parent.append(UI.el('strong','',token.slice(2,-2)));
      else if(match[3])parent.append(UI.el('code','',token.slice(1,-1)));
      else parent.append(UI.el('span','mh-preview-tag',token));offset=pattern.lastIndex;
    }parent.append(document.createTextNode(text.slice(offset)));
  }
  function renderMarkdown(container,text){
    let list=null,code=null,paragraph=[];
    function flush(){if(paragraph.length){const p=UI.el('p','');inline(p,paragraph.join('\n'));container.append(p);paragraph=[];}}
    for(const line of text.split('\n')){
      if(line.startsWith('```')){flush();if(code){container.append(code);code=null;}else code=UI.el('pre','');list=null;continue;}
      if(code){code.append(document.createTextNode(line+'\n'));continue;}
      if(!line.trim()){flush();list=null;continue;}
      if(/^[-*] /.test(line)){flush();if(!list){list=UI.el('ul','');container.append(list);}const item=UI.el('li','');inline(item,line.slice(2));list.append(item);}
      else {list=null;paragraph.push(line);}
    }flush();if(code)container.append(code);
  }
  const host={store,settings:()=>state.settings,
    saveSettings:async settings=>{persist({...state,settings:C.validateSettings(settings)});host.changed();},
    changed:()=>{for(const listener of listeners)listener();},subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},notify,renderMarkdown,
    openNote:async path=>{
      const content=state.files[path];if(!content)throw new Error('这一天还没有日记。写下第一条记录后即可打开。');
      const box=UI.el('dialog','my-thino-dialog');const panel=UI.el('div','mh-dialog-panel');const head=UI.el('div','mh-dialog-heading');head.append(UI.el('h2','','日记原文'));const close=UI.button('关闭','x');close.addEventListener('click',()=>box.close());head.append(close);panel.append(head,UI.el('div','mh-muted',path),UI.el('pre','preview-source',content));box.append(panel);document.body.append(box);box.addEventListener('close',()=>box.remove(),{once:true});box.showModal();
    }
  };
  home=new UI.Home(document.getElementById('app'),host);
  document.querySelectorAll('[data-device]').forEach(button=>button.addEventListener('click',()=>{
    document.body.classList.toggle('preview-device-phone',button.dataset.device==='phone');document.querySelectorAll('[data-device]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  }));
  document.getElementById('preview-theme').addEventListener('click',event=>{const dark=document.body.classList.toggle('theme-dark');event.target.textContent=dark?'浅色':'深色';});
  document.getElementById('preview-reset').addEventListener('click',()=>{persist(sample());home.destroy();home=new UI.Home(document.getElementById('app'),host);window.myThinoPreview.home=home;notify('已恢复示例内容');});
  window.myThinoPreview={home,store,state:()=>C.clone(state)};
})();
