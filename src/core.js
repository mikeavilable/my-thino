(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MyThinoCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    dailyFolder: 'My Thino/Daily',
    openOnStartup: false,
    fileNameFormat: 'auto',
    memoHeading: '',
    taskHeading: '',
    templatePath: '',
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

  const VALID_FORMATS = new Set(['auto', 'YYYY-MM-DD', 'YYYY-MM-DD 周X']);
  const AUTO_MEMO_HEADINGS = ['Meme', 'Memos', '随手记', 'AI 会话记录'];
  const AUTO_TASK_HEADINGS = ['做的事情', '今日事项', '今日任务', '任务', '待办', 'Tasks', 'Today'];
  const AUTO_PERIOD_HEADINGS = ['时段小结', '今日主要投入', '每日主要投入'];
  const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
  const ARCHIVE_COMMENT_RE = /^<!--\s*[a-z0-9_-]+-session-archive:[^\r\n]*-->[ \t]*$/i;
  const ARCHIVE_PREFIX_RE = /^\[(?:Antigravity|Codex|Hermes|Claude|OpenAI)\b[^\]]*\]/i;

  const clone = value => JSON.parse(JSON.stringify(value));
  const pad = value => String(value).padStart(2, '0');

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function timeKey(date = new Date()) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d, 12);
    return y >= 1900 && y <= 9999 && date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }

  function shiftDate(value, amount) {
    if (!validDate(value)) throw new Error('请选择有效的日期。');
    const [y, m, d] = value.split('-').map(Number);
    return dateKey(new Date(y, m - 1, d + amount, 12));
  }

  function weekdayZh(value) {
    const [y, m, d] = value.split('-').map(Number);
    return `周${WEEKDAYS_ZH[new Date(y, m - 1, d, 12).getDay()]}`;
  }

  function prettyDate(value) {
    const [y, m, d] = value.split('-').map(Number);
    const week = WEEKDAYS_ZH[new Date(y, m - 1, d, 12).getDay()];
    return `${m} 月 ${d} 日 · 星期${week}`;
  }

  function shortDate(value) {
    const [, m, d] = value.split('-').map(Number);
    return `${m} 月 ${d} 日 · ${weekdayZh(value)}`;
  }

  function extractDateFromPath(path) {
    const name = String(path || '').split('/').pop() || '';
    const match = name.match(/^(\d{4}-\d{2}-\d{2})(?:[^/]*)\.md$/i);
    return match && validDate(match[1]) ? match[1] : null;
  }

  function detectFileNameFormat(files = []) {
    for (const file of files) {
      const name = String(file || '').split('/').pop() || '';
      if (/^\d{4}-\d{2}-\d{2}\s+周[日一二三四五六]\.md$/i.test(name)) return 'YYYY-MM-DD 周X';
    }
    return 'YYYY-MM-DD';
  }

  function formatDailyFileName(date, format = 'auto', existingFiles = []) {
    if (!validDate(date)) throw new Error('请选择有效的日期。');
    const resolved = format === 'auto' ? detectFileNameFormat(existingFiles) : format;
    if (resolved === 'YYYY-MM-DD 周X') return `${date} ${weekdayZh(date)}.md`;
    return `${date}.md`;
  }

  function uid(prefix = 'm') {
    const random = globalThis.crypto?.randomUUID?.().replace(/-/g, '')
      || (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
    return `${prefix}-${Date.now().toString(36)}-${random.slice(0, 12)}`;
  }

  function folderPath(value) {
    const folder = String(value || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
    if (
      !folder
      || folder.startsWith('/')
      || /[:<>"|?*\u0000-\u001f]/.test(folder)
      || folder.split('/').some(s => !s || s === '.' || s === '..' || s.startsWith('.'))
    ) {
      throw new Error('请使用笔记库内的普通文件夹路径，例如 My Thino/Daily 或 98工具箱/日记/Daily。');
    }
    return folder;
  }

  function optionalFilePath(value) {
    const trimmed = String(value || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!trimmed) return '';
    if (
      /[:<>"|?*\u0000-\u001f]/.test(trimmed)
      || trimmed.endsWith('/')
      || trimmed.split('/').some(s => !s || s === '.' || s === '..' || s.startsWith('.'))
    ) {
      throw new Error('模板路径格式无效，例如 98工具箱/Templates/日记模板.md。');
    }
    return trimmed;
  }

  function optionalHeading(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';
    if (/[\r\n]/.test(trimmed) || trimmed.length > 80) {
      throw new Error('标题名称不能包含换行，且不超过 80 字。');
    }
    return trimmed;
  }

  function minutes(value) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  }

  function currentPeriod(periods, date = new Date()) {
    const now = date.getHours() * 60 + date.getMinutes();
    return periods.find(p => {
      const s = minutes(p.start);
      const e = minutes(p.end);
      return s < e ? (now >= s && now < e) : (now >= s || now < e);
    }) || periods[0];
  }

  function validateSettings(value) {
    const settings = clone(value);
    settings.dailyFolder = folderPath(settings.dailyFolder);
    settings.openOnStartup = Boolean(settings.openOnStartup);
    settings.fileNameFormat = VALID_FORMATS.has(settings.fileNameFormat) ? settings.fileNameFormat : 'auto';
    settings.memoHeading = optionalHeading(settings.memoHeading);
    settings.taskHeading = optionalHeading(settings.taskHeading);
    settings.templatePath = optionalFilePath(settings.templatePath);

    if (!Array.isArray(settings.periods) || settings.periods.length < 1 || settings.periods.length > 8) {
      throw new Error('请设置 1–8 个时段。');
    }
    const ids = new Set();
    const labels = new Set();
    const occupied = new Set();
    for (const p of settings.periods) {
      p.name = String(p.name || '').trim();
      if (!/^[a-zA-Z0-9-]+$/.test(p.id) || ids.has(p.id)) throw new Error('时段标识无效或重复。');
      ids.add(p.id);
      if (!p.name || p.name.length > 30 || /[\r\n:：]/.test(p.name) || labels.has(p.name)) {
        throw new Error('时段名称须为不重复的 1–30 个字符，且不能包含冒号或换行。');
      }
      labels.add(p.name);
      const start = minutes(p.start);
      const end = minutes(p.end);
      if (start === null || end === null || start === end) throw new Error(`请检查“${p.name}”的起止时间。`);
      for (let i = start; i !== end; i = (i + 1) % 1440) {
        if (occupied.has(i)) throw new Error('时段的时间范围不能重叠，可以跨越午夜。');
        occupied.add(i);
      }
    }

    if (!Array.isArray(settings.actions) || settings.actions.length > 8) {
      throw new Error('最多设置 8 个快捷录入。');
    }
    const actionIds = new Set();
    for (const action of settings.actions) {
      action.name = String(action.name || '').trim();
      if (!/^[a-zA-Z0-9-]+$/.test(action.id) || actionIds.has(action.id)) {
        throw new Error('快捷录入标识无效或重复。');
      }
      actionIds.add(action.id);
      if (!action.name || action.name.length > 30 || /[\r\n]/.test(action.name)) {
        throw new Error('请填写 1–30 个字符的快捷录入名称。');
      }
      if (typeof action.template !== 'string' || !action.template.includes('{{content}}') || action.template.length > 4000) {
        throw new Error(`“${action.name}”的模板需包含 {{content}}，且不超过 4000 字。`);
      }
    }
    return settings;
  }

  function loadSettings(saved) {
    try {
      return validateSettings({ ...clone(DEFAULTS), ...(saved && typeof saved === 'object' ? saved : {}) });
    } catch {
      return clone(DEFAULTS);
    }
  }

  function applyTemplate(template, text, date, now = new Date()) {
    const values = { content: text, date, time: timeKey(now) };
    return template.replace(/\{\{(content|date|time)\}\}/g, (_, key) => values[key]);
  }

  function validText(text) {
    const value = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!value) throw new Error('先写一点内容吧。');
    if (value.length > 30000) throw new Error('单条记录最多 30000 字。');
    if (/<!--\s*\/?my-thino:entry/.test(value)) {
      throw new Error('内容中包含 My Thino 的记录边界标记，请移除该标记再保存。');
    }
    return value;
  }

  function tags(text) {
    const cleaned = String(text || '').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '');
    const found = cleaned.match(/(?:^|\s)#(?![0-9]+(?:\s|$))[\p{L}\p{N}_\/-]+/gu) || [];
    return [...new Set(found.map(t => t.trim()))];
  }

  function splitLinesWithOffsets(markdown) {
    const lines = [];
    let offset = 0;
    const rawLines = markdown.split(/(?<=\n)/);
    for (const raw of rawLines) {
      const text = raw.replace(/\r?\n$/, '');
      lines.push({ raw, text, start: offset, end: offset + raw.length });
      offset += raw.length;
    }
    return lines;
  }

  function computeExcludedRanges(markdown, managedEntries) {
    const ranges = managedEntries.map(e => ({ start: e.start, end: e.end, type: 'managed' }));
    const lines = splitLinesWithOffsets(markdown);
    let fenced = false;
    let fenceChar = '';
    let fenceLength = 0;
    let fenceStart = 0;

    for (const line of lines) {
      const inManaged = managedEntries.some(e => line.start >= e.start && line.start < e.end);
      if (inManaged) continue;
      const fence = line.text.match(/^ {0,3}(`{3,}|~{3,})/);
      if (fence) {
        if (!fenced) {
          fenced = true;
          fenceChar = fence[1][0];
          fenceLength = fence[1].length;
          fenceStart = line.start;
        } else if (fence[1][0] === fenceChar && fence[1].length >= fenceLength) {
          fenced = false;
          ranges.push({ start: fenceStart, end: line.end, type: 'fence' });
        }
      }
    }
    if (fenced) ranges.push({ start: fenceStart, end: markdown.length, type: 'fence' });
    return ranges;
  }

  function scanHeadings(markdown, managedEntries = []) {
    const headings = [];
    const lines = splitLinesWithOffsets(markdown);
    let fenced = false;
    let fenceChar = '';
    let fenceLength = 0;

    for (const line of lines) {
      const inside = managedEntries.some(e => line.start >= e.start && line.start < e.end);
      if (inside) continue;
      const fence = line.text.match(/^ {0,3}(`{3,}|~{3,})/);
      if (fence) {
        if (!fenced) {
          fenced = true;
          fenceChar = fence[1][0];
          fenceLength = fence[1].length;
        } else if (fence[1][0] === fenceChar && fence[1].length >= fenceLength) {
          fenced = false;
        }
        continue;
      }
      if (!fenced) {
        const match = line.text.trimEnd().match(/^(#{1,6})[ \t]+(.+?)[ \t]*#*$/);
        if (match) {
          headings.push({
            level: match[1].length,
            text: match[2].trim(),
            full: `${match[1]} ${match[2].trim()}`,
            start: line.start,
            end: line.end
          });
        }
      }
    }
    return headings;
  }

  function parseHeadingSpec(spec, defaultLevel, defaultTitle) {
    const trimmed = String(spec || '').trim();
    if (!trimmed) return { level: defaultLevel, text: defaultTitle, exactLevel: false };
    const match = trimmed.match(/^(#{1,6})[ \t]+(.+?)[ \t]*#*$/);
    if (match) return { level: match[1].length, text: match[2].trim(), exactLevel: true };
    return { level: defaultLevel, text: trimmed, exactLevel: false };
  }

  function findMatchingHeading(headings, configured, candidates) {
    if (configured) {
      const spec = parseHeadingSpec(configured, 2, configured);
      const exact = headings.find(
        h => h.text.toLocaleLowerCase() === spec.text.toLocaleLowerCase() && (!spec.exactLevel || h.level === spec.level)
      );
      if (exact) return exact;
      return headings.find(h => h.text.toLocaleLowerCase() === spec.text.toLocaleLowerCase()) || null;
    }
    for (const name of candidates) {
      const found = headings.find(h => h.text.toLocaleLowerCase() === name.toLocaleLowerCase());
      if (found) return found;
    }
    return null;
  }

  function preferredHeadingLevel(headings, fallback = 2) {
    if (!headings.length) return fallback;
    const h4 = headings.find(h => h.level === 4);
    if (h4) return 4;
    const h2 = headings.find(h => h.level === 2);
    if (h2) return 2;
    return headings[0].level;
  }

  function stripOneIndent(line) {
    if (line.startsWith('\t')) return line.slice(1);
    if (line.startsWith('  ')) return line.slice(2);
    return line;
  }

  function detectIndent(lines) {
    for (const line of lines) {
      if (line.startsWith('\t')) return '\t';
      if (line.startsWith('  ')) return '  ';
    }
    return '  ';
  }

  function matchPeriodBullet(bulletBody, periods = []) {
    if (!periods || !periods.length) return null;
    for (const period of periods) {
      if (!period?.name) continue;
      if (bulletBody.startsWith(period.name)) {
        const rest = bulletBody.slice(period.name.length);
        const sep = rest.match(/^[ \t]*[：:][ \t]*(.*)$/);
        if (sep) {
          return { period, text: sep[1].trim() };
        }
      }
    }
    return null;
  }

  function parseManagedEntries(markdown, path = '') {
    const entries = [];
    const pattern = /^<!-- my-thino:entry (\{[^\r\n]*\}) -->\r?\n([\s\S]*?)^<!-- \/my-thino:entry -->[ \t]*(?:\r?\n|$)/gm;
    let match;
    while ((match = pattern.exec(markdown))) {
      try {
        const meta = JSON.parse(match[1]);
        if (
          meta.v !== 1
          || !/^[a-zA-Z0-9-]+$/.test(meta.id)
          || !validDate(meta.date)
          || !['memo', 'period'].includes(meta.kind)
          || !Number.isFinite(Date.parse(meta.createdAt))
          || !Number.isFinite(Date.parse(meta.updatedAt))
          || minutes(meta.time) === null
        ) {
          continue;
        }
        if (meta.kind === 'period' && (!/^[a-zA-Z0-9-]+$/.test(meta.periodId) || typeof meta.periodName !== 'string')) {
          continue;
        }
        let body = match[2].replace(/\r\n/g, '\n').replace(/\n$/, '');
        if (meta.kind === 'memo') {
          const lines = body.split('\n');
          if (!/^- \d{2}:\d{2}(?: |$)/.test(lines[0])) continue;
          body = [
            lines[0].replace(/^- \d{2}:\d{2} ?/, ''),
            ...lines.slice(1).map(line => (line.startsWith('  ') ? line.slice(2) : line))
          ].join('\n');
        } else {
          const lines = body.split('\n');
          if (!/^#{3,6} /.test(lines[0])) continue;
          body = lines.slice(1).join('\n').replace(/^\n/, '');
        }
        entries.push({
          ...meta,
          source: 'managed',
          text: body,
          raw: match[0],
          path,
          start: match.index,
          end: pattern.lastIndex,
          isArchive: ARCHIVE_PREFIX_RE.test(body)
        });
      } catch {
        /* Unrecognized records remain untouched in the file. */
      }
    }
    return entries;
  }

  function parseStandardMemos(markdown, path = '', fallbackDate = '', managedEntries = []) {
    const date = validDate(fallbackDate) ? fallbackDate : extractDateFromPath(path);
    if (!date) return [];

    const excluded = computeExcludedRanges(markdown, managedEntries);
    const inExcluded = pos => excluded.some(r => pos >= r.start && pos < r.end);
    const lines = splitLinesWithOffsets(markdown);
    const memos = [];
    const bulletRe = /^([-*])[ \t]+(?:\[([ xX])\][ \t]+)?([01]\d|2[0-3]):([0-5]\d)(?:[ \t]+(.*)|[ \t]*)$/;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (inExcluded(line.start)) continue;
      const match = line.text.match(bulletRe);
      if (!match) continue;

      const marker = match[1];
      const checkbox = match[2];
      const time = `${match[3]}:${match[4]}`;
      const firstLineRest = (match[5] || '').trimEnd();

      const contRaw = [];
      let endIdx = i;
      let j = i + 1;
      while (j < lines.length) {
        if (inExcluded(lines[j].start)) break;
        const text = lines[j].text;
        if (/^(?:\t| {2,})/.test(text)) {
          contRaw.push(text);
          endIdx = j;
          j++;
          continue;
        }
        if (/^[ \t]*$/.test(text)) {
          let k = j + 1;
          while (k < lines.length && /^[ \t]*$/.test(lines[k].text) && !inExcluded(lines[k].start)) k++;
          if (k < lines.length && !inExcluded(lines[k].start) && /^(?:\t| {2,})/.test(lines[k].text)) {
            while (j < k) {
              contRaw.push('');
              endIdx = j;
              j++;
            }
            continue;
          }
        }
        break;
      }

      let archiveComment = '';
      if (endIdx + 1 < lines.length && !inExcluded(lines[endIdx + 1].start) && ARCHIVE_COMMENT_RE.test(lines[endIdx + 1].text)) {
        archiveComment = lines[endIdx + 1].text.trim();
        endIdx = endIdx + 1;
      }

      const indent = detectIndent(contRaw);
      const bodyLines = contRaw.map(l => (l ? stripOneIndent(l).trimEnd() : ''));
      while (bodyLines.length && !bodyLines[bodyLines.length - 1]) bodyLines.pop();
      const combinedLines = firstLineRest ? [firstLineRest, ...bodyLines] : bodyLines;
      const text = combinedLines.join('\n').trim();
      if (!text) {
        i = endIdx;
        continue;
      }

      const start = line.start;
      const end = lines[endIdx].end;
      const raw = markdown.slice(start, end);
      const isArchive = Boolean(archiveComment) || ARCHIVE_PREFIX_RE.test(text);

      memos.push({
        v: 1,
        id: `std-${date}-${memos.length + 1}-${start}`,
        kind: 'memo',
        source: 'standard',
        date,
        time,
        createdAt: `${date}T${time}:00`,
        updatedAt: `${date}T${time}:00`,
        text,
        raw,
        path,
        start,
        end,
        marker,
        indent,
        isTask: checkbox !== undefined,
        done: checkbox ? checkbox.toLowerCase() === 'x' : false,
        archiveComment,
        isArchive
      });
      i = endIdx;
    }

    return memos;
  }

  function parseTasksAndInlinePeriods(markdown, path = '', fallbackDate = '', settings = DEFAULTS) {
    const date = validDate(fallbackDate) ? fallbackDate : extractDateFromPath(path);
    if (!date || !markdown) return { tasks: [], inlinePeriods: [] };

    const configuredTaskHeading = settings?.taskHeading || '';
    const periods = settings?.periods || DEFAULTS.periods;
    const managed = parseManagedEntries(markdown, path);
    const headings = scanHeadings(markdown, managed);
    const target = findMatchingHeading(headings, configuredTaskHeading, AUTO_TASK_HEADINGS);
    if (!target) return { tasks: [], inlinePeriods: [] };

    const nextHeading = headings.find(h => h.start > target.start && h.level <= target.level);
    const sectionEnd = nextHeading ? nextHeading.start : markdown.length;
    const excluded = computeExcludedRanges(markdown, managed);
    const inExcluded = pos => excluded.some(r => pos >= r.start && pos < r.end);
    const lines = splitLinesWithOffsets(markdown);
    const tasks = [];
    const inlinePeriods = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.start < target.end || line.start >= sectionEnd) continue;
      if (inExcluded(line.start)) continue;

      const taskMatch = line.text.match(/^([-*])[ \t]+\[([ xX])\][ \t]+(.*)$/);
      const plainMatch = !taskMatch ? line.text.match(/^([-*])[ \t]+(?!(?:[01]\d|2[0-3]):[0-5]\d(?:\s|$))(.+)$/) : null;
      if (!taskMatch && !plainMatch) continue;

      const subNotes = [];
      let endIdx = i;
      let j = i + 1;
      while (j < lines.length && lines[j].start < sectionEnd && !inExcluded(lines[j].start)) {
        if (/^(?:\t| {2,})/.test(lines[j].text)) {
          subNotes.push(stripOneIndent(lines[j].text).trim());
          endIdx = j;
          j++;
        } else {
          break;
        }
      }

      if (taskMatch) {
        const text = taskMatch[3].trim();
        if (!text) {
          i = endIdx;
          continue;
        }
        tasks.push({
          id: `task-${date}-${line.start}`,
          date,
          path,
          kind: 'task',
          checked: taskMatch[2].toLowerCase() === 'x',
          text,
          notes: subNotes.join('\n'),
          lineStart: line.start,
          lineEnd: line.end,
          rawLine: line.text,
          start: line.start,
          end: lines[endIdx].end
        });
      } else if (plainMatch) {
        const body = plainMatch[2].trim();
        if (!body) {
          i = endIdx;
          continue;
        }
        const periodHit = matchPeriodBullet(body, periods);
        if (periodHit) {
          const combined = [periodHit.text, ...subNotes].filter(Boolean).join('\n').trim();
          inlinePeriods.push({
            v: 1,
            id: `pinline-${date}-${periodHit.period.id}`,
            kind: 'period',
            source: 'inline',
            date,
            time: periodHit.period.start,
            createdAt: `${date}T${periodHit.period.start}:00`,
            updatedAt: `${date}T${periodHit.period.start}:00`,
            periodId: periodHit.period.id,
            periodName: periodHit.period.name,
            text: combined,
            raw: markdown.slice(line.start, lines[endIdx].end),
            path,
            start: line.start,
            end: lines[endIdx].end
          });
        } else {
          tasks.push({
            id: `item-${date}-${line.start}`,
            date,
            path,
            kind: 'item',
            checked: null,
            text: body,
            notes: subNotes.join('\n'),
            lineStart: line.start,
            lineEnd: line.end,
            rawLine: line.text,
            start: line.start,
            end: lines[endIdx].end
          });
        }
      }
      i = endIdx;
    }

    return { tasks, inlinePeriods };
  }

  function parseTasks(markdown, path = '', fallbackDate = '', configuredTaskHeading = '', periods = DEFAULTS.periods) {
    return parseTasksAndInlinePeriods(markdown, path, fallbackDate, {
      taskHeading: configuredTaskHeading,
      periods
    }).tasks;
  }

  function parseEntries(markdown, path = '', fallbackDate = '', settings = DEFAULTS) {
    const managed = parseManagedEntries(markdown, path);
    const standard = parseStandardMemos(markdown, path, fallbackDate, managed);
    const { inlinePeriods } = parseTasksAndInlinePeriods(markdown, path, fallbackDate, settings);
    // Prefer inline period entries in `#### 做的事情`; keep legacy managed periods if no inline record exists for that periodId.
    const inlineIds = new Set(inlinePeriods.map(p => p.periodId));
    const filteredManaged = managed.filter(e => e.kind !== 'period' || !inlineIds.has(e.periodId));
    return [...filteredManaged, ...inlinePeriods, ...standard].sort((a, b) => a.start - b.start);
  }

  function parseDocument(markdown, path = '', fallbackDate = '', settings = DEFAULTS) {
    const date = validDate(fallbackDate) ? fallbackDate : extractDateFromPath(path);
    const managed = parseManagedEntries(markdown, path);
    const standard = parseStandardMemos(markdown, path, date || '', managed);
    const { tasks, inlinePeriods } = parseTasksAndInlinePeriods(markdown, path, date || '', settings);
    const inlineIds = new Set(inlinePeriods.map(p => p.periodId));
    const filteredManaged = managed.filter(e => e.kind !== 'period' || !inlineIds.has(e.periodId));
    const entries = [...filteredManaged, ...inlinePeriods, ...standard].sort((a, b) => a.start - b.start);
    return { date, path, entries, tasks };
  }

  function serialize(entry, newline = '\n') {
    const { id, kind, date, time, createdAt, updatedAt, periodId, periodName } = entry;
    const meta = { v: 1, id, kind, date, time, createdAt, updatedAt };
    if (kind === 'period') Object.assign(meta, { periodId, periodName });
    const text = validText(entry.text);
    const json = JSON.stringify(meta).replace(/</g, '\\u003c');
    const body = kind === 'memo'
      ? text.split('\n').map((line, i) => (i ? '  ' + line : `- ${time} ${line}`)).join('\n')
      : `### ${periodName}\n\n${text}`;
    return `<!-- my-thino:entry ${json} -->\n${body}\n<!-- /my-thino:entry -->\n`.replace(/\n/g, newline);
  }

  function serializeStandardMemo(entry, newline = '\n') {
    const text = validText(entry.text);
    const marker = entry.marker || '-';
    const box = entry.isTask ? `[${entry.done ? 'x' : ' '}] ` : '';
    const indent = entry.indent || '  ';
    const lines = text.split('\n');
    let body;
    if (lines.length === 1) {
      body = `${marker} ${box}${entry.time} ${lines[0]}`;
    } else if (/^#{1,6}\s/.test(lines[0])) {
      body = `${marker} ${box}${entry.time}\n` + lines.map(l => (l ? indent + l : indent)).join('\n');
    } else {
      body = `${marker} ${box}${entry.time} ${lines[0]}\n` + lines.slice(1).map(l => (l ? indent + l : indent)).join('\n');
    }
    if (entry.archiveComment) body += `\n${entry.archiveComment}`;
    return (body + '\n').replace(/\n/g, newline);
  }

  function serializeInlinePeriod(periodName, text, newline = '\n') {
    const cleaned = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!cleaned) return '';
    if (cleaned.length > 2000) throw new Error('时段记录最多 2000 字。');
    const lines = cleaned.split('\n');
    const body = lines.length === 1
      ? `- ${periodName}：${lines[0]}`
      : `- ${periodName}：${lines[0]}\n` + lines.slice(1).map(l => (l ? '  ' + l : '  ')).join('\n');
    return (body + '\n').replace(/\n/g, newline);
  }

  function insertIntoSection(markdown, block, configuredHeading, candidateHeadings, defaultHeadingTitle, defaultLevel = 2) {
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const managed = parseManagedEntries(markdown);
    const headings = scanHeadings(markdown, managed);
    const target = findMatchingHeading(headings, configuredHeading, candidateHeadings);

    if (target) {
      const boundary = headings.find(h => h.start > target.start && h.level <= target.level);
      const rawEnd = boundary ? boundary.start : markdown.length;
      const beforeSection = markdown.slice(0, rawEnd);
      const after = markdown.slice(rawEnd);
      const trimmedBefore = beforeSection.replace(/[ \t\r\n]+$/, '');
      const trailingGap = after ? newline : '';
      return trimmedBefore + newline + block + trailingGap + after;
    }

    const spec = parseHeadingSpec(
      configuredHeading,
      preferredHeadingLevel(headings, defaultLevel),
      defaultHeadingTitle
    );
    const headingLine = `${'#'.repeat(spec.level)} ${spec.text}`;
    const trimmed = markdown.replace(/[ \t\r\n]+$/, '');
    const prefix = trimmed ? trimmed + newline + newline : '';
    return prefix + headingLine + newline + newline + block;
  }

  function upsert(markdown, entry, options = {}) {
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const managed = parseManagedEntries(markdown);
    const existing = managed.find(e => e.id === entry.id);
    const block = serialize(entry, newline);
    if (existing) {
      return markdown.slice(0, existing.start) + block + markdown.slice(existing.end);
    }
    if (entry.kind === 'memo') {
      const heading = options.memoHeading || '';
      return insertIntoSection(markdown, block, heading, ['随手记', ...AUTO_MEMO_HEADINGS], '随手记', 2);
    }
    return insertIntoSection(markdown, block, options.periodHeading || '', AUTO_PERIOD_HEADINGS, '时段小结', 2);
  }

  function upsertStandardMemo(markdown, entry, options = {}) {
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const block = serializeStandardMemo(entry, newline);
    if (options.replaceRange) {
      const { start, end, expectedRaw } = options.replaceRange;
      if (markdown.slice(start, end) !== expectedRaw) {
        throw new Error('这条记录已在其他位置修改或移除。请重新打开后再编辑。');
      }
      return markdown.slice(0, start) + block + markdown.slice(end);
    }
    return insertIntoSection(markdown, block, options.memoHeading || '', AUTO_MEMO_HEADINGS, '随手记', 2);
  }

  function removeRange(markdown, start, end, expectedRaw) {
    if (markdown.slice(start, end) !== expectedRaw) {
      throw new Error('这条记录已在其他位置修改或移除。请刷新后再试。');
    }
    const before = markdown.slice(0, start);
    const after = markdown.slice(end);
    const cleanedAfter = before.endsWith('\n\n') && after.startsWith('\n') ? after.slice(1) : after;
    return before + cleanedAfter;
  }

  function toggleTaskInMarkdown(markdown, task) {
    const currentLine = markdown.slice(task.lineStart, task.lineEnd).replace(/\r?\n$/, '');
    if (currentLine !== task.rawLine) {
      throw new Error('这项任务已在其他位置修改，请刷新后再试。');
    }
    const updatedLine = task.checked
      ? currentLine.replace(/^([-*][ \t]+)\[[xX]\]/, '$1[ ]')
      : currentLine.replace(/^([-*][ \t]+)\[ \]/, '$1[x]');
    const lineBreak = markdown.slice(task.lineStart, task.lineEnd).slice(currentLine.length);
    return markdown.slice(0, task.lineStart) + updatedLine + lineBreak + markdown.slice(task.lineEnd);
  }

  function appendTaskInMarkdown(markdown, text, configuredTaskHeading = '') {
    const cleaned = String(text || '').replace(/\r?\n/g, ' ').trim();
    if (!cleaned) throw new Error('先写一点任务内容吧。');
    if (cleaned.length > 500) throw new Error('单条任务最多 500 字。');
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const line = `- [ ] ${cleaned}${newline}`;
    return insertIntoSection(markdown, line, configuredTaskHeading, AUTO_TASK_HEADINGS, '做的事情', 4);
  }

  function upsertInlinePeriodInMarkdown(markdown, period, text, path, date, settings, expectedText) {
    const newline = markdown.includes('\r\n') ? '\r\n' : '\n';
    const { inlinePeriods } = parseTasksAndInlinePeriods(markdown, path, date, settings);
    const existingInline = inlinePeriods.find(p => p.periodId === period.id);
    const managed = parseManagedEntries(markdown, path);
    const existingManaged = managed.find(e => e.kind === 'period' && e.periodId === period.id);
    const currentText = existingInline ? existingInline.text : (existingManaged?.text || '');

    if (expectedText !== undefined && currentText !== expectedText) {
      throw new Error('这条时段记录已在其他位置修改。请刷新后再编辑。');
    }

    const cleaned = String(text || '').replace(/\r\n/g, '\n').trim();
    let next = markdown;

    // Remove legacy managed period block if present so it cleanly migrates to `#### 做的事情`
    if (existingManaged) {
      next = removeRange(next, existingManaged.start, existingManaged.end, existingManaged.raw);
    }

    // Re-locate inline period after optional managed removal
    const refreshed = parseTasksAndInlinePeriods(next, path, date, settings).inlinePeriods.find(p => p.periodId === period.id);
    if (!cleaned) {
      if (refreshed) {
        return removeRange(next, refreshed.start, refreshed.end, refreshed.raw);
      }
      return next;
    }

    const block = serializeInlinePeriod(period.name, cleaned, newline);
    if (refreshed) {
      return next.slice(0, refreshed.start) + block + next.slice(refreshed.end);
    }
    return insertIntoSection(next, block, settings?.taskHeading || '', AUTO_TASK_HEADINGS, '做的事情', 4);
  }

  class FileStore {
    constructor(io, getSettings, clock = () => new Date()) {
      this.io = io;
      this.getSettings = getSettings;
      this.clock = clock;
      this.queues = new Map();
      this.docCache = new Map();
    }

    parseCached(text, path, date, settings) {
      const sig = `${settings?.taskHeading || ''}|${(settings?.periods || []).map(p => `${p.id}:${p.name}`).join(',')}`;
      const cached = this.docCache.get(path);
      if (cached && cached.text === text && cached.date === date && cached.sig === sig) {
        return cached.doc;
      }
      const doc = parseDocument(text, path, date, settings);
      this.docCache.set(path, { text, date, sig, doc });
      return doc;
    }

    path(date, existingFiles = []) {
      if (!validDate(date)) throw new Error('请选择有效的日期。');
      const settings = this.getSettings();
      const folder = folderPath(settings.dailyFolder);
      const found = existingFiles.find(p => extractDateFromPath(p) === date);
      if (found) return found;
      return `${folder}/${formatDailyFileName(date, settings.fileNameFormat, existingFiles)}`;
    }

    async resolvePath(date) {
      if (!validDate(date)) throw new Error('请选择有效的日期。');
      const settings = this.getSettings();
      const folder = folderPath(settings.dailyFolder);
      const files = await this.io.list(folder);
      return this.path(date, files);
    }

    async initialContent(date) {
      const settings = this.getSettings();
      if (settings.templatePath) {
        const template = await this.io.read(settings.templatePath);
        if (template) {
          return template
            .replace(/\{\{date\}\}/g, date)
            .replace(/\{\{title\}\}/g, `${date} ${weekdayZh(date)}`);
        }
      }
      return `# ${date}\n\n`;
    }

    async day(date) {
      const path = await this.resolvePath(date);
      const text = (await this.io.read(path)) || '';
      return parseEntries(text, path, date, this.getSettings());
    }

    async dayDoc(date) {
      const path = await this.resolvePath(date);
      const text = (await this.io.read(path)) || '';
      return parseDocument(text, path, date, this.getSettings());
    }

    async all(selectedDate) {
      const settings = this.getSettings();
      const folder = folderPath(settings.dailyFolder);
      const files = await this.io.list(folder);
      const dailyFiles = files
        .map(path => ({ path, date: extractDateFromPath(path) }))
        .filter(item => item.date)
        .sort((a, b) => b.date.localeCompare(a.date) || a.path.localeCompare(b.path));

      const selectedPath = this.path(selectedDate, files);
      const seenPaths = new Set();
      const queue = [];
      for (const item of dailyFiles) {
        if (!seenPaths.has(item.path)) {
          seenPaths.add(item.path);
          queue.push(item);
        }
      }
      if (!seenPaths.has(selectedPath)) {
        queue.push({ path: selectedPath, date: selectedDate });
      }

      const entries = [];
      const days = new Map();
      let selectedTasks = [];
      const batchSize = 16;

      for (let start = 0; start < queue.length; start += batchSize) {
        const batch = await Promise.all(
          queue.slice(start, start + batchSize).map(async item => {
            const text = (await this.io.read(item.path)) || '';
            const doc = this.parseCached(text, item.path, item.date, settings);
            return { ...item, exists: Boolean(text), doc };
          })
        );
        for (const result of batch) {
          entries.push(...result.doc.entries);
          if (result.date === selectedDate) {
            selectedTasks = result.doc.tasks;
          }
          const memoCount = result.doc.entries.filter(e => e.kind === 'memo').length;
          const periodCount = result.doc.entries.filter(e => e.kind === 'period').length;
          const taskItems = result.doc.tasks.filter(t => t.kind === 'task');
          const taskDone = taskItems.filter(t => t.checked).length;
          if (result.exists || memoCount || periodCount || result.doc.tasks.length) {
            const prev = days.get(result.date);
            if (!prev) {
              days.set(result.date, {
                date: result.date,
                path: result.path,
                exists: result.exists,
                memoCount,
                periodCount,
                taskTotal: taskItems.length,
                taskDone,
                itemCount: result.doc.tasks.length
              });
            } else {
              prev.memoCount += memoCount;
              prev.periodCount += periodCount;
              prev.taskTotal += taskItems.length;
              prev.taskDone += taskDone;
              prev.itemCount += result.doc.tasks.length;
            }
          }
        }
      }

      entries.sort((a, b) => (
        b.date.localeCompare(a.date)
        || b.time.localeCompare(a.time)
        || (b.source === 'managed' && a.source === 'managed'
          ? b.createdAt.localeCompare(a.createdAt)
          : (b.start - a.start))
      ));

      return {
        entries,
        days,
        selectedPath,
        selectedTasks,
        totalDays: days.size
      };
    }

    async recent(selectedDate) {
      const data = await this.all(selectedDate);
      return data.entries;
    }

    async transaction(date, callback) {
      const path = await this.resolvePath(date);
      const previous = this.queues.get(path) || Promise.resolve();
      const task = previous.catch(() => {}).then(async () => {
        const existing = await this.io.read(path);
        const seed = existing ? null : await this.initialContent(date);
        await this.io.update(path, current => callback(current || seed || `# ${date}\n\n`, path));
        return path;
      });
      this.queues.set(path, task);
      try {
        return await task;
      } finally {
        if (this.queues.get(path) === task) this.queues.delete(path);
      }
    }

    async saveMemo(date, text, options = {}) {
      text = validText(text);
      const now = this.clock();
      const stamp = now.toISOString();
      const settings = this.getSettings();

      return this.transaction(date, (current, path) => {
        if (options.entry && options.entry.source === 'standard') {
          const orig = options.entry;
          return upsertStandardMemo(
            current,
            {
              time: orig.time,
              text,
              marker: orig.marker,
              indent: orig.indent,
              isTask: orig.isTask,
              done: orig.done,
              archiveComment: orig.archiveComment
            },
            {
              memoHeading: settings.memoHeading,
              replaceRange: { start: orig.start, end: orig.end, expectedRaw: orig.raw }
            }
          );
        }

        if (options.id) {
          const existing = parseEntries(current, path, date, settings).find(e => e.id === options.id && e.kind === 'memo');
          if (!existing || existing.text !== options.expectedText) {
            throw new Error('这条记录已在其他位置修改或移除。请重新打开后再编辑。');
          }
          if (existing.source === 'standard') {
            return upsertStandardMemo(
              current,
              {
                time: existing.time,
                text,
                marker: existing.marker,
                indent: existing.indent,
                isTask: existing.isTask,
                done: existing.done,
                archiveComment: existing.archiveComment
              },
              {
                memoHeading: settings.memoHeading,
                replaceRange: { start: existing.start, end: existing.end, expectedRaw: existing.raw }
              }
            );
          }
          return upsert(current, { ...existing, text, updatedAt: stamp }, { memoHeading: settings.memoHeading });
        }

        const hasTabStyle = /^\t/m.test(current);
        return upsertStandardMemo(
          current,
          {
            time: timeKey(now),
            text,
            marker: '-',
            indent: hasTabStyle ? '\t' : '  '
          },
          { memoHeading: settings.memoHeading }
        );
      });
    }

    async deleteMemo(date, entry) {
      if (!entry) throw new Error('未找到要删除的记录。');
      return this.transaction(date, (current, path) => {
        if (entry.source === 'managed') {
          const found = parseManagedEntries(current, path).find(e => e.id === entry.id);
          if (!found || found.text !== entry.text) {
            throw new Error('这条记录已在其他位置修改或移除。请刷新后再试。');
          }
          return removeRange(current, found.start, found.end, found.raw);
        }
        return removeRange(current, entry.start, entry.end, entry.raw);
      });
    }

    async savePeriod(date, periodId, text, expectedText) {
      const settings = this.getSettings();
      const period = settings.periods.find(p => p.id === periodId);
      if (!period) throw new Error('这个时段已被移除，请重新选择。');
      return this.transaction(date, (current, path) => (
        upsertInlinePeriodInMarkdown(current, period, text, path, date, settings, expectedText)
      ));
    }

    async toggleTask(date, task) {
      if (!task || task.kind !== 'task') throw new Error('该条目不是可勾选的任务。');
      return this.transaction(date, current => toggleTaskInMarkdown(current, task));
    }

    async addTask(date, text) {
      const settings = this.getSettings();
      return this.transaction(date, current => appendTaskInMarkdown(current, text, settings.taskHeading));
    }
  }

  return {
    DEFAULTS,
    clone,
    dateKey,
    timeKey,
    validDate,
    shiftDate,
    weekdayZh,
    prettyDate,
    shortDate,
    extractDateFromPath,
    detectFileNameFormat,
    formatDailyFileName,
    uid,
    folderPath,
    optionalFilePath,
    optionalHeading,
    minutes,
    currentPeriod,
    validateSettings,
    loadSettings,
    applyTemplate,
    validText,
    tags,
    parseManagedEntries,
    parseStandardMemos,
    parseTasks,
    parseTasksAndInlinePeriods,
    parseEntries,
    parseDocument,
    serialize,
    serializeStandardMemo,
    serializeInlinePeriod,
    upsert,
    upsertStandardMemo,
    upsertInlinePeriodInMarkdown,
    toggleTaskInMarkdown,
    appendTaskInMarkdown,
    FileStore
  };
});
