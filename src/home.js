(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'));
  else root.MyThinoUI = factory(root.MyThinoCore);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';
  const paths = {
    feather: 'M20 4c-5-2-12 3-12 8v3h3c5 0 10-7 9-11ZM4 20l10-10M8 15l-1 3',
    plus: 'M12 5v14M5 12h14', arrow: 'm5 12 7-7 7 7M12 5v14',
    left: 'm14 6-6 6 6 6', right: 'm10 6 6 6-6 6',
    settings: 'M4 7h16M4 17h16M9 4v6M15 14v6',
    zap: 'm13 2-8 12h7l-1 8 8-12h-7l1-8Z',
    sun: 'M12 3V1M12 23v-2M3 12H1M23 12h-2M5 5 3 3M21 21l-2-2M5 19l-2 2M21 3l-2 2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    sunrise: 'M3 18h18M2 22h20M7 14a5 5 0 0 1 10 0M12 2v5M4 7l3 3M20 7l-3 3',
    moon: 'M20 14A8.5 8.5 0 0 1 10 4 8.5 8.5 0 1 0 20 14Z',
    clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    note: 'M14 2H5v20h14V7l-5-5ZM14 2v6h5M8 12h8M8 16h6',
    edit: 'm16 3 5 5-12 12-6 1 1-6L16 3ZM13 6l5 5',
    check: 'm5 12 4 4L19 6', search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    x: 'm6 6 12 12M6 18 18 6', book: 'M4 3h7a3 3 0 0 1 3 3v15a3 3 0 0 0-3-3H4V3ZM14 6a3 3 0 0 1 3-3h4v15h-4a3 3 0 0 0-3 3',
    tag: 'M20 13 11 22 2 13V3h10l8 8v2ZM7 8h.01', keyboard: 'M3 6h18v12H3V6ZM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10'
  };
  function el(tag, cls, text, doc = document) { const node = doc.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; }
  function icon(name, doc = document) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({ viewBox:'0 0 24 24', fill:'none', stroke:'currentColor', 'stroke-width':'1.6', 'stroke-linecap':'round', 'stroke-linejoin':'round', 'aria-hidden':'true' })) svg.setAttribute(key,value);
    const path = doc.createElementNS('http://www.w3.org/2000/svg','path'); path.setAttribute('d',paths[name] || paths.note); svg.append(path); return svg;
  }
  function button(text, name, cls = '') { const b = el('button','mh-button ' + cls); b.type='button'; if (name) b.append(icon(name)); if (text) b.append(el('span','',text)); else if(name) b.setAttribute('aria-label', name); return b; }
  function iconButton(label, name) { const b=button('',name,'mh-icon-button'); b.setAttribute('aria-label',label); return b; }
  function field(label, input, hint) { const wrap=el('label','mh-field'); wrap.append(el('span','mh-field-name',label),input); if(hint)wrap.append(el('small','mh-muted',hint)); return wrap; }
  function textInput(value='',placeholder='') { const input=el('input','mh-input');input.type='text';input.value=value;input.placeholder=placeholder;return input; }
  function periodIcon(index) { return ['sunrise','sun','moon'][index] || 'clock'; }
  function status(node, text, error=false) { node.textContent=text;node.classList.toggle('is-error',error); }
  function showError(host,node,error) { status(node,error?.message || '保存失败，请再试一次。',true); }
  function dialog(root,title,render) {
    const doc=root.ownerDocument, win=doc.defaultView;
    const box=el('dialog','my-thino-dialog',undefined,doc); const panel=el('div','mh-dialog-panel',undefined,doc);
    const head=el('div','mh-dialog-heading',undefined,doc);const id=C.uid('dialog');
    const heading=el('h2','',title,doc);heading.id=id;box.setAttribute('aria-labelledby',id);
    const close=iconButton('关闭','x');head.append(heading,close);panel.append(head);box.append(panel);root.append(box);
    let cleanup;
    const finish=()=>{if(cleanup)cleanup();box.remove();};
    close.addEventListener('click',()=>box.close());box.addEventListener('close',finish,{once:true});
    cleanup=render(panel,()=>box.close());
    box.addEventListener('click',event=>{if(event.target===box)box.close();});
    box.showModal();win.setTimeout(()=>panel.querySelector('textarea,input,select,button')?.focus(),0);
    return ()=>{if(box.open)box.close();};
  }
  function mountCapture(root,host,options={},onDone=()=>{}) {
    const settings=host.settings();const mode=options.kind || 'memo';const date=options.entry?.date || options.date || C.dateKey();
    const action=settings.actions.find(a=>a.id===options.actionId);
    const form=el('form','mh-capture-form');const context=el('div','mh-capture-context',C.prettyDate(date));
    let selected=options.periodId || C.currentPeriod(settings.periods).id, expected='', active=true;
    const periodSelect=el('select','mh-select');const drafts=new Map();
    settings.periods.forEach(p=>{const o=el('option','',p.name);o.value=p.id;periodSelect.append(o);});periodSelect.value=selected;
    const textarea=el('textarea','mh-textarea');textarea.rows=6;textarea.maxLength=30000;textarea.setAttribute('aria-label','记录内容');
    textarea.placeholder=mode==='period'?'这个时段，主要把精力花在了哪里？':'写下此刻的想法，支持 Markdown。';
    textarea.value=options.entry?.text || '';const message=el('div','mh-feedback');message.setAttribute('role','status');
    const footer=el('div','mh-capture-footer');const save=button(options.entry?'保存修改':mode==='period'?'保存小结':'记下来','check','mh-primary');save.type='submit';
    footer.append(el('span','mh-muted',action?`快捷录入 · ${action.name}`:'Ctrl / ⌘ + Enter 保存'),save);
    form.append(context);if(mode==='period')form.append(field('所属时段',periodSelect));form.append(textarea,message,footer);root.append(form);
    async function loadPeriod() {
      save.disabled=true;status(message,'正在读取…');
      try { const entries=await host.store.day(date);if(!active)return;const record=entries.find(e=>e.kind==='period'&&e.periodId===selected);const draft=drafts.get(selected);expected=draft?draft.expected:record?.text || '';textarea.value=draft?draft.text:expected;status(message,''); }
      catch(error){if(active)showError(host,message,error);}finally{if(active)save.disabled=false;}
    }
    periodSelect.addEventListener('change',()=>{drafts.set(selected,{text:textarea.value,expected});selected=periodSelect.value;loadPeriod();});
    if(mode==='period')loadPeriod();
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(save.disabled)return;save.disabled=true;status(message,'正在保存…');
      try {
        let text=C.validText(textarea.value);
        if(mode==='period')await host.store.savePeriod(date,selected,text,expected);
        else { if(action&&!options.entry)text=C.applyTemplate(action.template,text,date);await host.store.saveMemo(date,text,options.entry?{id:options.entry.id,expectedText:options.entry.text}:{}); }
        host.changed();host.notify('已保存');onDone();
      } catch(error){if(active)showError(host,message,error);}finally{if(active)save.disabled=false;}
    });
    const key=event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();form.requestSubmit();}};textarea.addEventListener('keydown',key);
    return ()=>{active=false;textarea.removeEventListener('keydown',key);};
  }
  function mountSettings(root,host,onDone=()=>{}) {
    const settings=C.clone(host.settings());const form=el('form','mh-settings');
    const folder=textInput(settings.dailyFolder);const startup=el('input','');startup.type='checkbox';startup.checked=settings.openOnStartup;
    form.append(field('记录文件夹',folder,'保存为 YYYY-MM-DD.md。更换位置后会读取新文件夹，旧记录不会自动搬移。'));
    const startupLabel=el('label','mh-toggle');startupLabel.append(startup,el('span','','打开 Obsidian 时显示首页'));form.append(startupLabel);
    const periodsSection=el('section','mh-settings-section');periodsSection.append(el('h3','','每日时段'),el('p','mh-muted','名称和时间可调整，支持跨午夜；调整或移除时段会保留已写入的小结。'));
    const periodList=el('div','mh-setting-list');periodsSection.append(periodList);
    function periodRow(p) {
      const row=el('div','mh-period-setting');row.dataset.id=p.id;
      const name=textInput(p.name,'时段名称');name.maxLength=30;name.setAttribute('aria-label','时段名称');
      const start=el('input','mh-input');start.type='time';start.value=p.start;start.setAttribute('aria-label','开始时间');
      const end=el('input','mh-input');end.type='time';end.value=p.end;end.setAttribute('aria-label','结束时间');
      const remove=iconButton('移除此时段','x');remove.addEventListener('click',()=>row.remove());row.append(name,start,el('span','mh-muted','至'),end,remove);periodList.append(row);
    }
    settings.periods.forEach(periodRow);const addPeriod=button('添加时段','plus','mh-quiet');addPeriod.addEventListener('click',()=>{if(periodList.children.length<8)periodRow({id:C.uid('slot'),name:'',start:'00:00',end:'01:00'});});periodsSection.append(addPeriod);form.append(periodsSection);
    const actionsSection=el('section','mh-settings-section');actionsSection.append(el('h3','','快捷录入'),el('p','mh-muted','模板支持 {{content}}、{{date}}、{{time}}。保存后可在 Obsidian「设置 → 快捷键」中为每个动作绑定按键。'));
    const actionList=el('div','mh-setting-list');actionsSection.append(actionList);
    function actionRow(a) {
      const row=el('div','mh-action-setting');row.dataset.id=a.id;const top=el('div','mh-action-setting-top');
      const name=textInput(a.name,'动作名称');name.maxLength=30;name.setAttribute('aria-label','动作名称');const remove=iconButton('移除此动作','x');remove.addEventListener('click',()=>row.remove());top.append(name,remove);
      const template=el('textarea','mh-input');template.rows=3;template.value=a.template;template.maxLength=4000;template.setAttribute('aria-label','录入模板');row.append(top,template);actionList.append(row);
    }
    settings.actions.forEach(actionRow);const addAction=button('添加快捷录入','plus','mh-quiet');addAction.addEventListener('click',()=>{if(actionList.children.length<8)actionRow({id:C.uid('action'),name:'',template:'{{content}}'});});actionsSection.append(addAction);form.append(actionsSection);
    const message=el('div','mh-feedback');message.setAttribute('role','status');const footer=el('div','mh-settings-footer');const save=button('保存设置','check','mh-primary');save.type='submit';footer.append(save);form.append(message,footer);root.append(form);
    let active=true;
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(save.disabled)return;save.disabled=true;status(message,'');
      try {
        settings.dailyFolder=folder.value;settings.openOnStartup=startup.checked;
        settings.periods=[...periodList.children].map(row=>{const inputs=row.querySelectorAll('input');return {id:row.dataset.id,name:inputs[0].value,start:inputs[1].value,end:inputs[2].value};});
        settings.actions=[...actionList.children].map(row=>({id:row.dataset.id,name:row.querySelector('input').value,template:row.querySelector('textarea').value}));
        await host.saveSettings(C.validateSettings(settings));host.notify('设置已保存');onDone();
      } catch(error){if(active)showError(host,message,error);}finally{if(active)save.disabled=false;}
    });
    return ()=>{active=false;};
  }
  class Home {
    constructor(container,host) {
      this.container=container;this.host=host;this.date=C.dateKey();this.mode='memo';this.actionId='';this.selectedPeriod='';this.expectedPeriod='';
      this.drafts=new Map();this.dayEntries=[];this.entries=[];this.scope='all';this.search='';this.tag='';this.limit=20;this.disposers=[];this.dialogs=new Set();this.generation=0;this.disposed=false;
      this.build();this.unsubscribe=host.subscribe?.(()=>this.refresh());this.refresh();
    }
    build() {
      this.container.replaceChildren();this.root=el('div','my-thino');this.container.append(this.root);
      const top=el('header','mh-topbar');const brand=el('div','mh-brand');const mark=el('span','mh-brand-mark');mark.append(icon('feather'));brand.append(mark,el('span','','MY THINO'),el('span','mh-brand-divider','/'),el('span','mh-muted','日常首页'));
      const toolbar=el('div','mh-toolbar');const quick=button('快捷录入','zap','mh-quiet');quick.addEventListener('click',()=>this.quickMenu());const settings=iconButton('首页设置','settings');settings.addEventListener('click',()=>this.settings());toolbar.append(quick,settings);top.append(brand,toolbar);this.root.append(top);
      const hero=el('div','mh-hero');const intro=el('div','mh-intro');this.dateLabel=el('div','mh-eyebrow');this.heroTitle=el('h1','','把今天，记在这里。');intro.append(this.dateLabel,this.heroTitle,el('p','mh-subtitle','留住一闪而过的想法，也看见每一段投入。'));
      const dateNav=el('div','mh-date-nav');const previous=iconButton('前一天','left');const next=iconButton('后一天','right');const today=button('今天',null,'mh-quiet mh-today');this.dateInput=el('input','mh-date-input');this.dateInput.type='date';this.dateInput.value=this.date;this.dateInput.setAttribute('aria-label','选择记录日期');
      previous.addEventListener('click',()=>this.changeDate(C.shiftDate(this.date,-1)));next.addEventListener('click',()=>this.changeDate(C.shiftDate(this.date,1)));today.addEventListener('click',()=>this.changeDate(C.dateKey()));this.dateInput.addEventListener('change',()=>{if(C.validDate(this.dateInput.value))this.changeDate(this.dateInput.value);});dateNav.append(previous,this.dateInput,next,today);hero.append(intro,dateNav);this.root.append(hero);
      const grid=el('div','mh-grid');const main=el('div','mh-main-column');this.composer=el('section','mh-composer');this.composer.setAttribute('aria-label','快速记录');
      const modeRow=el('div','mh-composer-top');const tabs=el('div','mh-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','记录类型');this.memoTab=button('随手记','feather','mh-tab');this.periodTab=button('时段小结','clock','mh-tab');this.memoTab.addEventListener('click',()=>this.setMode('memo'));this.periodTab.addEventListener('click',()=>this.setMode('period'));tabs.append(this.memoTab,this.periodTab);this.actionLabel=el('span','mh-composer-label');modeRow.append(tabs,this.actionLabel);this.composer.append(modeRow);
      this.periodWrap=el('div','mh-composer-period');this.periodSelect=el('select','mh-select');this.periodSelect.setAttribute('aria-label','选择小结所属时段');this.periodSelect.addEventListener('change',()=>{this.saveDraft();this.selectedPeriod=this.periodSelect.value;this.restoreComposer();});this.periodWrap.append(el('span','mh-muted','这段时间，主要做了什么？'),this.periodSelect);this.composer.append(this.periodWrap);
      this.textarea=el('textarea','mh-composer-input');this.textarea.rows=4;this.textarea.maxLength=30000;this.textarea.setAttribute('aria-label','记录内容');this.textarea.addEventListener('input',()=>{this.saveDraft();this.updateCount();});this.textarea.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();this.save();}});this.composer.append(this.textarea);
      const composeFooter=el('div','mh-composer-footer');const hint=el('div','mh-compose-hint');hint.append(icon('note'),el('span','','保存到所选日期的日记'));this.saveButton=button('记下来','arrow','mh-primary');this.saveButton.addEventListener('click',()=>this.save());this.count=el('span','mh-char-count');const right=el('div','mh-compose-submit');right.append(this.count,this.saveButton);composeFooter.append(hint,right);this.composer.append(composeFooter);
      this.feedback=el('div','mh-feedback');this.feedback.setAttribute('role','status');this.feedback.setAttribute('aria-live','polite');this.composer.append(this.feedback);main.append(this.composer);
      this.actionBar=el('div','mh-action-bar');main.append(this.actionBar);
      const journal=el('section','mh-journal');journal.setAttribute('aria-label','随手记时间线');const journalHeader=el('div','mh-journal-header');const heading=el('div','mh-section-heading');heading.append(el('h2','','随手记'));this.resultCount=el('span','mh-note-count');heading.append(this.resultCount);this.searchInput=el('input','mh-search');this.searchInput.type='search';this.searchInput.placeholder='搜索记录…';this.searchInput.setAttribute('aria-label','搜索随手记');this.searchInput.addEventListener('input',()=>{this.search=this.searchInput.value;this.limit=20;this.renderTimeline();});const searchWrap=el('div','mh-search-wrap');searchWrap.append(icon('search'),this.searchInput);journalHeader.append(heading,searchWrap);journal.append(journalHeader);
      const filterRow=el('div','mh-filter-row');const scopes=el('div','mh-scope-buttons');this.allScope=button('最近记录',null,'mh-scope');this.dayScope=button('所选日期',null,'mh-scope');for(const [b,scope]of[[this.allScope,'all'],[this.dayScope,'day']])b.addEventListener('click',()=>{this.scope=scope;this.limit=20;this.renderTimeline();});scopes.append(this.allScope,this.dayScope);this.tags=el('div','mh-tags');filterRow.append(scopes,this.tags);journal.append(filterRow);this.timeline=el('div','mh-timeline');journal.append(this.timeline);main.append(journal);grid.append(main);
      this.aside=el('aside','mh-aside');this.recap=el('section','mh-recap');this.recap.setAttribute('aria-label','每日主要投入');const recapHead=el('div','mh-recap-heading');const recapTitle=el('div','');this.recapTitle=el('h2','','今天的主要投入');recapTitle.append(el('div','mh-eyebrow','DAILY FOCUS'),this.recapTitle);const customize=iconButton('自定义时段','settings');customize.addEventListener('click',()=>this.settings());recapHead.append(recapTitle,customize);this.recap.append(recapHead);this.slots=el('div','mh-period-slots');this.recap.append(this.slots);this.recapFooter=el('div','mh-recap-footer');this.recap.append(this.recapFooter);this.aside.append(this.recap);
      const noteLink=button('打开这一天的日记','book','mh-open-note');noteLink.addEventListener('click',()=>this.openNote());this.aside.append(noteLink,el('div','mh-local-note','记录保存在你的本地笔记库'));grid.append(this.aside);this.root.append(grid);
      this.restoreComposer();
    }
    draftKey() { return `${this.host.settings().dailyFolder}|${this.date}|${this.mode}|${this.mode==='period'?this.selectedPeriod:this.actionId}`; }
    saveDraft() { this.drafts.set(this.activeDraftKey||this.draftKey(),{text:this.textarea.value,expected:this.expectedPeriod}); }
    updateCount() { this.count.textContent=this.textarea.value.length?`${this.textarea.value.length} 字`:''; }
    restoreComposer() {
      const settings=this.host.settings();
      if(!settings.periods.some(p=>p.id===this.selectedPeriod))this.selectedPeriod=C.currentPeriod(settings.periods).id;
      if(this.actionId&&!settings.actions.some(a=>a.id===this.actionId))this.actionId='';
      this.memoTab.setAttribute('aria-pressed',String(this.mode==='memo'));this.periodTab.setAttribute('aria-pressed',String(this.mode==='period'));this.periodWrap.hidden=this.mode!=='period';
      this.periodSelect.replaceChildren();for(const p of settings.periods){const option=el('option','',p.name);option.value=p.id;this.periodSelect.append(option);}this.periodSelect.value=this.selectedPeriod;
      const existing=this.dayEntries.find(e=>e.kind==='period'&&e.periodId===this.selectedPeriod);const draft=this.drafts.get(this.draftKey());this.expectedPeriod=draft?draft.expected:existing?.text||'';
      this.textarea.value=draft?draft.text:this.mode==='period'?this.expectedPeriod:'';this.activeDraftKey=this.draftKey();
      this.textarea.placeholder=this.mode==='period'?'记下一两件主要投入，给这段时间留个注脚。':'有什么想法，先记下来。\n支持 Markdown、#标签和 [[双向链接]]';
      const action=settings.actions.find(a=>a.id===this.actionId);this.actionLabel.textContent=this.mode==='memo'?(action? action.name:'此刻的念头，值得留下'):'';
      this.saveButton.querySelector('span').textContent=this.mode==='period'?'保存小结':'记下来';this.updateCount();
    }
    setMode(mode,periodId,actionId) { this.saveDraft();this.mode=mode;if(periodId)this.selectedPeriod=periodId;if(actionId!==undefined)this.actionId=actionId;this.restoreComposer();this.renderActions();status(this.feedback,'');this.textarea.focus(); }
    changeDate(date) { if(this.saveButton.disabled)return;this.saveDraft();this.date=date;this.dateInput.value=date;this.dayEntries=[];this.restoreComposer();status(this.feedback,'');this.refresh(); }
    async refresh() {
      const generation=++this.generation;const date=this.date;
      this.dateLabel.textContent=`${date.slice(0,4)} 年 · ${C.prettyDate(date)}`;this.heroTitle.textContent=date===C.dateKey()?'把今天，记在这里。':'翻开这一天的记录。';this.recapTitle.textContent=date===C.dateKey()?'今天的主要投入':'这一天的主要投入';
      try {
        const entries=await this.host.store.recent(date);if(this.disposed||generation!==this.generation)return;
        this.entries=entries;this.dayEntries=entries.filter(e=>e.date===date);this.renderRecap();this.renderActions();this.renderTimeline();
        const signature=JSON.stringify(this.host.settings());
        if(this.settingsSignature!==signature){this.saveDraft();this.settingsSignature=signature;this.restoreComposer();}
        else if(this.mode==='period'&&!this.drafts.has(this.draftKey()))this.restoreComposer();
      } catch(error){if(!this.disposed&&generation===this.generation)showError(this.host,this.feedback,error);}
    }
    renderActions() {
      this.actionBar.replaceChildren(el('span','mh-action-bar-label','快捷录入'));
      for(const action of this.host.settings().actions){const b=button(action.name,'zap','mh-action-chip');b.classList.toggle('is-active',this.mode==='memo'&&this.actionId===action.id);b.addEventListener('click',()=>{this.setMode('memo',null,this.actionId===action.id?'':action.id);this.renderActions();});this.actionBar.append(b);}
      if(!this.host.settings().actions.length){const b=button('设置录入动作','plus','mh-action-chip');b.addEventListener('click',()=>this.settings());this.actionBar.append(b);}
    }
    renderRecap() {
      this.slots.replaceChildren();let done=0;
      this.host.settings().periods.forEach((period,index)=>{
        const record=this.dayEntries.find(e=>e.kind==='period'&&e.periodId===period.id);if(record)done++;
        const slot=button('',null,'mh-period-slot');slot.setAttribute('aria-label',`编辑${period.name}的小结`);slot.dataset.periodId=period.id;
        const head=el('div','mh-slot-heading');const title=el('span','mh-slot-title');const symbol=el('span',`mh-slot-symbol mh-slot-${index%3}`);symbol.append(icon(periodIcon(index)));title.append(symbol,el('span','',period.name));head.append(title,el('span','mh-slot-range',`${period.start} – ${period.end}`));
        const content=el('div','mh-slot-content'+(record?'':' is-empty'),record?.text||'点一下，记下主要投入');slot.append(head,content);if(record){const check=el('span','mh-slot-check');check.append(icon('check'));slot.append(check);}slot.addEventListener('click',()=>{this.setMode('period',period.id);this.composer.scrollIntoView({behavior:'smooth',block:'nearest'});});this.slots.append(slot);
      });
      this.recapFooter.textContent=done?`已留下 ${done} 段记录 · 随时可以补记`:'不必事无巨细，记下主要的就好。';
    }
    renderTimeline() {
      this.disposers.forEach(fn=>fn());this.disposers=[];this.timeline.replaceChildren();this.tags.replaceChildren();
      const all=this.entries.filter(e=>e.kind==='memo');const counts=new Map();for(const memo of all)for(const tag of C.tags(memo.text))counts.set(tag,(counts.get(tag)||0)+1);
      if(this.tag&&!counts.has(this.tag))this.tag='';
      for(const[tag]of[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5)){const b=button(tag,null,'mh-tag');b.setAttribute('aria-pressed',String(this.tag===tag));b.addEventListener('click',()=>{this.tag=this.tag===tag?'':tag;this.limit=20;this.renderTimeline();});this.tags.append(b);}
      this.allScope.setAttribute('aria-pressed',String(this.scope==='all'));this.dayScope.setAttribute('aria-pressed',String(this.scope==='day'));
      const term=this.search.trim().toLocaleLowerCase();const filtered=all.filter(e=>(this.scope!=='day'||e.date===this.date)&&(!term||e.text.toLocaleLowerCase().includes(term))&&(!this.tag||C.tags(e.text).includes(this.tag)));
      this.resultCount.textContent=String(filtered.length);
      if(!filtered.length){const empty=el('div','mh-empty');empty.append(icon(this.search||this.tag?'search':'feather'),el('h3','',this.search||this.tag?'暂时没有匹配的记录':'留一个念头，从这里开始'),el('p','',this.search||this.tag?'试试其他关键词，或取消标签筛选。':'你的随手记会按时间出现在这里。'));this.timeline.append(empty);return;}
      let previous='';for(const memo of filtered.slice(0,this.limit)){
        if(memo.date!==previous){const day=el('div','mh-day-divider');day.append(el('span','',memo.date===C.dateKey()?'今天':memo.date===C.shiftDate(C.dateKey(),-1)?'昨天':C.prettyDate(memo.date)),el('span','mh-day-line'));this.timeline.append(day);previous=memo.date;}
        const card=el('article','mh-memo');card.dataset.entryId=memo.id;const top=el('div','mh-memo-top');const time=el('div','mh-memo-time');const dot=el('span','mh-dot');time.append(dot,el('time','',memo.time));const actions=el('div','mh-memo-actions');const source=iconButton('打开原文','note');source.addEventListener('click',()=>this.openNote(memo.path));const edit=iconButton('编辑记录','edit');edit.addEventListener('click',()=>this.capture({entry:memo}));actions.append(source,edit);top.append(time,actions);card.append(top);const content=el('div','mh-markdown');card.append(content);this.timeline.append(card);
        const dispose=this.host.renderMarkdown?.(content,memo.text,memo.path);if(typeof dispose==='function')this.disposers.push(dispose);else if(!this.host.renderMarkdown)content.textContent=memo.text;
      }
      if(filtered.length>this.limit){const more=button('继续查看','right','mh-load-more');more.addEventListener('click',()=>{this.limit+=20;this.renderTimeline();});this.timeline.append(more);}
    }
    async save() {
      if(this.saveButton.disabled)return;
      const date=this.date,mode=this.mode,period=this.selectedPeriod,actionId=this.actionId,key=this.draftKey(),input=this.textarea.value,expected=this.expectedPeriod;
      this.saveButton.disabled=true;status(this.feedback,'正在保存…');
      try {
        let text=C.validText(input);
        if(mode==='period')await this.host.store.savePeriod(date,period,text,expected);
        else {const action=this.host.settings().actions.find(a=>a.id===actionId);if(action)text=C.applyTemplate(action.template,text,date);await this.host.store.saveMemo(date,text);}
        if(mode==='memo')this.drafts.delete(key);else this.drafts.set(key,{text,expected:text});
        if(this.draftKey()===key&&this.textarea.value===input&&mode==='memo')this.textarea.value='';
        this.host.changed();await this.refresh();if(mode==='period'&&this.draftKey()===key)this.expectedPeriod=text;this.updateCount();status(this.feedback,mode==='period'?'小结已保存，随时可以回来补充。':'已记下。');
      } catch(error){showError(this.host,this.feedback,error);}finally{this.saveButton.disabled=false;}
    }
    addDialog(title,render){let close;close=dialog(this.root,title,(panel,done)=>{const cleanup=render(panel,done);return()=>{this.dialogs.delete(close);cleanup?.();};});this.dialogs.add(close);return close;}
    settings(){this.addDialog('让首页适合你的节奏',(panel,done)=>mountSettings(panel,this.host,done));}
    capture(options={}){this.addDialog(options.entry?'编辑随手记':options.kind==='period'?'记录时段小结':'快速记录',(panel,done)=>mountCapture(panel,this.host,{date:this.date,...options},done));}
    quickMenu(){this.addDialog('想记下什么？',(panel,done)=>{
      const list=el('div','mh-quick-list');const options=[{name:'随手记',hint:'不打断当前思路',icon:'feather',options:{}},{name:'时段小结',hint:'为一段投入留个注脚',icon:'clock',options:{kind:'period'}},...this.host.settings().actions.map(a=>({name:a.name,hint:'使用自定义模板',icon:'zap',options:{actionId:a.id}}))];
      for(const item of options){const b=button('',null,'mh-quick-item');const symbol=el('span','mh-quick-symbol');symbol.append(icon(item.icon));const words=el('span','mh-quick-words');words.append(el('strong','',item.name),el('small','',item.hint));b.append(symbol,words,icon('right'));b.addEventListener('click',()=>{done();this.capture(item.options);});list.append(b);}panel.append(list);
    });}
    async openNote(path){try{await this.host.openNote(path||this.host.store.path(this.date));}catch(error){showError(this.host,this.feedback,error);}}
    destroy(){this.disposed=true;this.generation++;this.unsubscribe?.();this.dialogs.forEach(close=>close());this.dialogs.clear();this.disposers.forEach(fn=>fn());this.container.replaceChildren();}
  }
  return { Home, mountCapture, mountSettings, el, icon, button };
});
