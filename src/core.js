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
