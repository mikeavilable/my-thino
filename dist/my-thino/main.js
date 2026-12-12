/* My Thino 0.1.0 — generated from src/, no runtime dependencies except Obsidian. */
'use strict';
const __modules={"core":function(require,module,exports){
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MyThinoCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DEFAULTS = {
    dailyFolder: 'My Thino/Daily',
    openOnStartup: false,
    periods: [
      { id: 'morning', name: '上午', start: '06:00', end: '12:00' },
      { id: 'afternoon', name: '下午', start: '12:00', end: '18:00' },
      { id: 'evening', name: '晚上', start: '18:00', end: '06:00' }
    ],
    actions: [
      { id: 'idea', name: '记录想法', template: '{{content}}\n\n#想法' },
      { id: 'work', name: '记录工作', template: '{{content}}\n\n#工作' }
    ]
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const pad = value => String(value).padStart(2, '0');
  function dateKey(date = new Date()) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
  function timeKey(date = new Date()) { return `${pad(date.getHours())}:${pad(date.getMinutes())}`; }
  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d, 12);
    return y >= 1900 && y <= 9999 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }
  function shiftDate(value, amount) {
    if (!validDate(value)) throw new Error('请选择有效的日期。');
    const [y, m, d] = value.split('-').map(Number);
    return dateKey(new Date(y, m - 1, d + amount, 12));
  }
  function prettyDate(value) {
    const [y, m, d] = value.split('-').map(Number);
    const week = ['日', '一', '二', '三', '四', '五', '六'][new Date(y, m - 1, d, 12).getDay()];
    return `${m} 月 ${d} 日 · 星期${week}`;
  }
  function uid(prefix = 'm') {
    const random = globalThis.crypto?.randomUUID?.().replace(/-/g, '') || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    return `${prefix}-${Date.now().toString(36)}-${random.slice(0, 12)}`;
  }
  function folderPath(value) {
    const folder = String(value || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
    if (!folder || folder.startsWith('/') || /[:<>"|?*\u0000-\u001f]/.test(folder) || folder.split('/').some(s => !s || s === '.' || s === '..' || s.startsWith('.'))) {
      throw new Error('请使用笔记库内的普通文件夹路径，例如 My Thino/Daily。');
    }
    return folder;
  }
  function minutes(value) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const [h, m] = value.split(':').map(Number); return h * 60 + m;
  }
  function currentPeriod(periods, date = new Date()) {
    const now = date.getHours() * 60 + date.getMinutes();
    return periods.find(p => { const s = minutes(p.start), e = minutes(p.end); return s < e ? now >= s && now < e : now >= s || now < e; }) || periods[0];
  }
  function validateSettings(value) {
    const settings = clone(value);
    settings.dailyFolder = folderPath(settings.dailyFolder);
    settings.openOnStartup = Boolean(settings.openOnStartup);
    if (!Array.isArray(settings.periods) || settings.periods.length < 1 || settings.periods.length > 8) throw new Error('请设置 1–8 个时段。');
    const ids = new Set(), labels = new Set(), occupied = new Set();
    for (const p of settings.periods) {
      p.name = String(p.name || '').trim();
      if (!/^[a-zA-Z0-9-]+$/.test(p.id) || ids.has(p.id)) throw new Error('时段标识无效或重复。');
      ids.add(p.id);
      if (!p.name || p.name.length > 30 || /[\r\n]/.test(p.name) || labels.has(p.name)) throw new Error('时段名称须为不重复的 1–30 个字符。');
      labels.add(p.name);
      const start = minutes(p.start), end = minutes(p.end);
      if (start === null || end === null || start === end) throw new Error(`请检查“${p.name}”的起止时间。`);
      for (let i = start; i !== end; i = (i + 1) % 1440) {
        if (occupied.has(i)) throw new Error('时段的时间范围不能重叠，可以跨越午夜。');
        occupied.add(i);
      }
    }
    if (!Array.isArray(settings.actions) || settings.actions.length > 8) throw new Error('最多设置 8 个快捷录入。');
    const actionIds = new Set();
    for (const action of settings.actions) {
      action.name = String(action.name || '').trim();
      if (!/^[a-zA-Z0-9-]+$/.test(action.id) || actionIds.has(action.id)) throw new Error('快捷录入标识无效或重复。');
      actionIds.add(action.id);
      if (!action.name || action.name.length > 30 || /[\r\n]/.test(action.name)) throw new Error('请填写 1–30 个字符的快捷录入名称。');
      if (typeof action.template !== 'string' || !action.template.includes('{{content}}') || action.template.length > 4000) throw new Error(`“${action.name}”的模板需包含 {{content}}，且不超过 4000 字。`);
    }
    return settings;
  }
  function loadSettings(saved) {
    try { return validateSettings({ ...clone(DEFAULTS), ...saved }); } catch { return clone(DEFAULTS); }
  }
  function applyTemplate(template, text, date, now = new Date()) {
    const values = { content: text, date, time: timeKey(now) };
    return template.replace(/\{\{(content|date|time)\}\}/g, (_, key) => values[key]);
  }
  function validText(text) {
    const value = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!value) throw new Error('先写一点内容吧。');
    if (value.length > 30000) throw new Error('单条记录最多 30000 字。');
    if (/<!--\s*\/?my-thino:entry/.test(value)) throw new Error('内容中包含 My Thino 的记录边界标记，请移除该标记再保存。');
    return value;
  }
  function tags(text) {
    const found = text.match(/(?:^|\s)#[\p{L}\p{N}_\/-]+/gu) || [];
    return [...new Set(found.map(t => t.trim()))];
  }
  function parseEntries(markdown, path = '') {
    const entries = [];
    const pattern = /^<!-- my-thino:entry (\{[^\r\n]*\}) -->\r?\n([\s\S]*?)^<!-- \/my-thino:entry -->[ \t]*(?:\r?\n|$)/gm;
    let match;
    while ((match = pattern.exec(markdown))) {
      try {
        const meta = JSON.parse(match[1]);
        if (meta.v !== 1 || !/^[a-zA-Z0-9-]+$/.test(meta.id) || !validDate(meta.date) || !['memo', 'period'].includes(meta.kind) || !Number.isFinite(Date.parse(meta.createdAt)) || !Number.isFinite(Date.parse(meta.updatedAt)) || minutes(meta.time) === null) continue;
        if (meta.kind === 'period' && (!/^[a-zA-Z0-9-]+$/.test(meta.periodId) || typeof meta.periodName !== 'string')) continue;
        let body = match[2].replace(/\r\n/g, '\n').replace(/\n$/, '');
        if (meta.kind === 'memo') {
          const lines = body.split('\n');
          if (!/^- \d{2}:\d{2}(?: |$)/.test(lines[0])) continue;
          body = [lines[0].replace(/^- \d{2}:\d{2} ?/, ''), ...lines.slice(1).map(line => line.startsWith('  ') ? line.slice(2) : line)].join('\n');
        } else {
          const lines = body.split('\n');
          if (!lines[0].startsWith('### ')) continue;
          body = lines.slice(1).join('\n').replace(/^\n/, '');
        }
        entries.push({ ...meta, text: body, path, start: match.index, end: pattern.lastIndex });
      } catch { /* Unrecognized records remain untouched in the file. */ }
    }
    return entries;
  }
  function serialize(entry, newline = '\n') {
    const { id, kind, date, time, createdAt, updatedAt, periodId, periodName } = entry;
    const meta = { v: 1, id, kind, date, time, createdAt, updatedAt };
    if (kind === 'period') Object.assign(meta, { periodId, periodName });
    const text = validText(entry.text);
    const json = JSON.stringify(meta).replace(/</g, '\\u003c');
    const body = kind === 'memo' ? text.split('\n').map((line, i) => i ? '  ' + line : `- ${time} ${line}`).join('\n') : `### ${periodName}\n\n${text}`;
    return `<!-- my-thino:entry ${json} -->\n${body}\n<!-- /my-thino:entry -->\n`.replace(/\n/g, newline);
  }
  function upsert(markdown, entry) {
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const entries = parseEntries(markdown);
    const existing = entries.find(e => e.id === entry.id);
    const block = serialize(entry, newline);
    if (existing) return markdown.slice(0, existing.start) + block + markdown.slice(existing.end);
    const heading = entry.kind === 'memo' ? '随手记' : '时段小结';
    const headingMatches = [];
    let fenced = false, fenceChar = '', fenceLength = 0, offset = 0;
    for (const line of markdown.split(/(?<=\n)/)) {
      const inside = entries.some(e => offset >= e.start && offset < e.end);
      if (!inside) {
        const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
        if (fence) {
          if (!fenced) { fenced = true; fenceChar = fence[1][0]; fenceLength = fence[1].length; }
          else if (fence[1][0] === fenceChar && fence[1].length >= fenceLength) fenced = false;
        } else if (!fenced) {
          const h = line.trimEnd().match(/^(#{1,6})[ \t]+(.+?)[ \t]*#*$/);
          if (h) headingMatches.push({ level: h[1].length, text: h[2], start: offset, end: offset + line.length });
        }
      }
      offset += line.length;
    }
    const target = headingMatches.find(h => h.level === 2 && h.text === heading);
    const boundary = target && headingMatches.find(h => h.start > target.start && h.level <= 2);
    const index = target ? (boundary ? boundary.start : markdown.length) : markdown.length;
    const before = markdown.slice(0, index), after = markdown.slice(index);
    const gap = !before ? '' : before.endsWith(newline + newline) ? '' : before.endsWith(newline) ? newline : newline + newline;
    return before + gap + (target ? '' : `## ${heading}${newline}${newline}`) + block + (after ? newline : '') + after;
  }
  class FileStore {
    constructor(io, getSettings, clock = () => new Date()) { this.io = io; this.getSettings = getSettings; this.clock = clock; this.queues = new Map(); }
    path(date) { if (!validDate(date)) throw new Error('请选择有效的日期。'); return `${folderPath(this.getSettings().dailyFolder)}/${date}.md`; }
    async day(date) { const path = this.path(date); return parseEntries(await this.io.read(path) || '', path); }
    async recent(selectedDate) {
      const files = await this.io.list(folderPath(this.getSettings().dailyFolder));
      const selectedPath = this.path(selectedDate);
      const paths = [...new Set([...files.filter(p => /^\d{4}-\d{2}-\d{2}\.md$/.test(p.split('/').pop())).sort().reverse().slice(0, 60), selectedPath])];
      const records = [];
      for (let start = 0; start < paths.length; start += 6) {
        const batches = await Promise.all(paths.slice(start, start + 6).map(async path => parseEntries(await this.io.read(path) || '', path)));
        records.push(...batches.flat());
      }
      return records.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.createdAt.localeCompare(a.createdAt));
    }
    async transaction(date, callback) {
      const path = this.path(date), previous = this.queues.get(path) || Promise.resolve();
      const task = previous.catch(() => {}).then(async () => {
        await this.io.update(path, current => callback(current || `# ${date}\n\n`));
        return path;
      });
      this.queues.set(path, task);
      try { return await task; } finally { if (this.queues.get(path) === task) this.queues.delete(path); }
    }
    async saveMemo(date, text, options = {}) {
      text = validText(text);
      const now = this.clock(), stamp = now.toISOString();
      return this.transaction(date, current => {
        const existing = options.id && parseEntries(current).find(e => e.id === options.id && e.kind === 'memo');
        if (options.id && (!existing || existing.text !== options.expectedText)) throw new Error('这条记录已在其他位置修改或移除。请重新打开后再编辑。');
        const body = existing || { id: uid(), kind: 'memo', date, time: timeKey(now), createdAt: stamp };
        return upsert(current, { ...body, text, updatedAt: stamp });
      });
    }
    async savePeriod(date, periodId, text, expectedText) {
      text = validText(text);
      const period = this.getSettings().periods.find(p => p.id === periodId);
      if (!period) throw new Error('这个时段已被移除，请重新选择。');
      const now = this.clock(), stamp = now.toISOString();
      return this.transaction(date, current => {
        const existing = parseEntries(current).find(e => e.kind === 'period' && e.periodId === periodId);
        if (expectedText !== undefined && (existing?.text || '') !== expectedText) throw new Error('这份小结已在其他位置修改。请重新打开后再编辑。');
        const body = existing || { id: uid('p'), kind: 'period', date, time: timeKey(now), createdAt: stamp };
        return upsert(current, { ...body, text, periodId, periodName: period.name, updatedAt: stamp });
      });
    }
  }
  return { DEFAULTS, clone, dateKey, timeKey, validDate, shiftDate, prettyDate, uid, folderPath, minutes, currentPeriod, validateSettings, loadSettings, applyTemplate, validText, tags, parseEntries, serialize, upsert, FileStore };
});

},
"home":function(require,module,exports){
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

},
"main":function(require,module,exports){
'use strict';
const { Plugin, ItemView, Modal, PluginSettingTab, Notice, MarkdownRenderer, Component, TFile } = require('obsidian');
const C = require('./core');
const UI = require('./home');
const VIEW = 'my-thino-home';

class HomeView extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin=plugin; }
  getViewType() { return VIEW; }
  getDisplayText() { return 'My Thino · 日常首页'; }
  getIcon() { return 'house'; }
  async onOpen() { this.contentEl.classList.add('my-thino-view');this.home=new UI.Home(this.contentEl,this.plugin.host(this)); }
  async onClose() { this.home?.destroy();this.home=null; }
}
class CaptureModal extends Modal {
  constructor(plugin,options) { super(plugin.app);this.plugin=plugin;this.options=options; }
  onOpen() {
    this.setTitle(this.options.kind==='period'?'时段小结':this.options.actionId?this.plugin.settings.actions.find(a=>a.id===this.options.actionId)?.name||'快捷录入':'随手记');
    this.contentEl.classList.add('my-thino-capture');
    this.cleanup=UI.mountCapture(this.contentEl,this.plugin.host(this),this.options,()=>this.close());
    window.setTimeout(()=>this.contentEl.querySelector('textarea')?.focus(),30);
  }
  onClose() { this.cleanup?.();this.contentEl.replaceChildren(); }
}
class HomeSettings extends PluginSettingTab {
  constructor(app,plugin) { super(app,plugin);this.plugin=plugin; }
  display() {
    this.cleanup?.();this.containerEl.replaceChildren();this.containerEl.classList.add('my-thino-settings');
    this.containerEl.createEl('h2',{text:'My Thino · 首页设置'});
    this.cleanup=UI.mountSettings(this.containerEl,this.plugin.host(this.plugin));
  }
  hide() { this.cleanup?.();this.cleanup=null; }
}
module.exports = class MyThinoPlugin extends Plugin {
  async onload() {
    this.listeners=new Set();this.actionCommands=[];this.cache=new Map();
    const saved=await this.loadData();this.settings=C.loadSettings(saved);
    if(saved && JSON.stringify(this.settings)!==JSON.stringify(saved)) new Notice('My Thino 的设置格式有变化，已使用有效的默认设置；原 data.json 尚未改写。');
    this.store=new C.FileStore(this.createIO(),()=>this.settings);
    this.registerView(VIEW,leaf=>new HomeView(leaf,this));
    this.addRibbonIcon('house','打开 My Thino 首页',()=>this.openHome());
    this.addCommand({id:'open-home',name:'打开首页',callback:()=>this.openHome()});
    this.addCommand({id:'quick-capture',name:'随手记',callback:()=>new CaptureModal(this,{}).open()});
    this.addCommand({id:'period-summary',name:'记录当前时段小结',callback:()=>new CaptureModal(this,{kind:'period'}).open()});
    this.registerActions();this.addSettingTab(new HomeSettings(this.app,this));
    let refreshTimer;
    const onVaultChange=(file,oldPath)=>{
      const prefix=this.settings.dailyFolder+'/';
      if(!file.path.startsWith(prefix)&&!oldPath?.startsWith(prefix))return;
      this.cache.delete(file.path);if(oldPath)this.cache.delete(oldPath);
      window.clearTimeout(refreshTimer);refreshTimer=window.setTimeout(()=>this.changed(),180);
    };
    for(const event of ['create','modify','delete','rename'])this.registerEvent(this.app.vault.on(event,onVaultChange));
    this.register(()=>window.clearTimeout(refreshTimer));
    this.app.workspace.onLayoutReady(()=>{if(this.settings.openOnStartup)this.openHome().catch(error=>this.report(error));});
  }
  report(error) { console.error('[My Thino]',error);new Notice(error?.message||'My Thino 操作失败，请重试。'); }
  registerActions() {
    for(const id of this.actionCommands)this.removeCommand(id);
    this.actionCommands=[];
    for(const action of this.settings.actions){const id='capture-'+action.id;this.addCommand({id,name:'快捷录入：'+action.name,callback:()=>new CaptureModal(this,{actionId:action.id}).open()});this.actionCommands.push(id);}
  }
  createIO() {
    const vault=this.app.vault;
    const fileAt=path=>{const file=vault.getAbstractFileByPath(path);if(file&&!(file instanceof TFile))throw new Error('目标路径被文件夹占用：'+path);return file;};
    const ensureFolders=async path=>{
      const parts=path.split('/').slice(0,-1);let current='';
      for(const part of parts){current=current?current+'/'+part:part;const existing=vault.getAbstractFileByPath(current);if(existing instanceof TFile)throw new Error('记录文件夹路径被文件占用：'+current);if(!existing){try{await vault.createFolder(current);}catch(error){if(!vault.getAbstractFileByPath(current))throw error;}}}
    };
    return {
      read:async path=>{const file=fileAt(path);if(!file)return '';const cached=this.cache.get(path);if(cached&&cached.mtime===file.stat.mtime&&cached.size===file.stat.size)return cached.text;const text=await vault.read(file);this.cache.set(path,{mtime:file.stat.mtime,size:file.stat.size,text});return text;},
      list:async folder=>vault.getMarkdownFiles().filter(file=>file.parent?.path===folder).map(file=>file.path),
      update:async(path,transform)=>{
        await ensureFolders(path);let file=fileAt(path);
        if(!file){try{file=await vault.create(path,'');}catch(error){file=fileAt(path);if(!file)throw error;}}
        await vault.process(file,transform);this.cache.delete(path);
      }
    };
  }
  host(parent) {
    return {
      store:this.store,settings:()=>this.settings,
      saveSettings:async settings=>{const next=C.validateSettings(settings);await this.saveData(next);this.settings=next;this.cache.clear();this.registerActions();this.changed();},
      changed:()=>this.changed(),notify:text=>new Notice(text),
      subscribe:fn=>{this.listeners.add(fn);return()=>this.listeners.delete(fn);},
      openNote:async path=>{const file=this.app.vault.getAbstractFileByPath(path);if(!(file instanceof TFile))throw new Error('这一天还没有日记。写下第一条记录后即可打开。');await this.app.workspace.getLeaf('tab').openFile(file);},
      renderMarkdown:(container,text,path)=>{
        const component=new Component();parent.addChild(component);let disposed=false;
        MarkdownRenderer.render(this.app,text,container,path,component).catch(()=>{if(!disposed)container.textContent=text;});
        return()=>{disposed=true;parent.removeChild(component);};
      }
    };
  }
  changed() { for(const listener of this.listeners)listener(); }
  async openHome() {
    let leaf=this.app.workspace.getLeavesOfType(VIEW)[0];
    if(!leaf){leaf=this.app.workspace.getLeaf('tab');await leaf.setViewState({type:VIEW,active:true});}
    await this.app.workspace.revealLeaf(leaf);
  }
  onunload() { this.listeners.clear();this.cache.clear(); }
};

}};
const __cache={};
function __load(id){if(__cache[id])return __cache[id].exports;const module={exports:{}};__cache[id]=module;__modules[id](name=>name.startsWith('./')?__load(name.slice(2)):require(name),module,module.exports);return module.exports;}
module.exports=__load('main');
