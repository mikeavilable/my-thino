/* My Thino 0.2.0 — generated from src/, no runtime dependencies except Obsidian. */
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

},
"home":function(require,module,exports){
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'));
  else root.MyThinoUI = factory(root.MyThinoCore);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  const paths = {
    feather: 'M20 4c-5-2-12 3-12 8v3h3c5 0 10-7 9-11ZM4 20l10-10M8 15l-1 3',
    plus: 'M12 5v14M5 12h14',
    arrow: 'm5 12 7-7 7 7M12 5v14',
    left: 'm14 6-6 6 6 6',
    right: 'm10 6 6 6-6 6',
    chevronsLeft: 'm11 17-5-5 5-5M18 17l-5-5 5-5',
    chevronsRight: 'm6 17 5-5-5-5M13 17l5-5-5-5',
    settings: 'M4 7h16M4 17h16M9 4v6M15 14v6',
    zap: 'm13 2-8 12h7l-1 8 8-12h-7l1-8Z',
    sun: 'M12 3V1M12 23v-2M3 12H1M23 12h-2M5 5 3 3M21 21l-2-2M5 19l-2 2M21 3l-2 2M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    sunrise: 'M3 18h18M2 22h20M7 14a5 5 0 0 1 10 0M12 2v5M4 7l3 3M20 7l-3 3',
    moon: 'M20 14A8.5 8.5 0 0 1 10 4 8.5 8.5 0 1 0 20 14Z',
    clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    note: 'M14 2H5v20h14V7l-5-5ZM14 2v6h5M8 12h8M8 16h6',
    edit: 'm16 3 5 5-12 12-6 1 1-6L16 3ZM13 6l5 5',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
    check: 'm5 12 4 4L19 6',
    calendar: 'M3 8h18M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
    search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    x: 'm6 6 12 12M6 18 18 6',
    book: 'M4 3h7a3 3 0 0 1 3 3v15a3 3 0 0 0-3-3H4V3ZM14 6a3 3 0 0 1 3-3h4v15h-4a3 3 0 0 0-3 3',
    chevronDown: 'm6 9 6 6 6-6'
  };

  function el(tag, cls, text, doc = document) {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name, doc = document) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.7',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    })) {
      svg.setAttribute(key, value);
    }
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', paths[name] || paths.note);
    svg.append(path);
    return svg;
  }

  function button(text, name, cls = '') {
    const b = el('button', 'mh-button ' + cls);
    b.type = 'button';
    if (name) b.append(icon(name));
    if (text) b.append(el('span', '', text));
    else if (name) b.setAttribute('aria-label', name);
    return b;
  }

  function iconButton(label, name, extraCls = '') {
    const b = button('', name, 'mh-icon-button ' + extraCls);
    b.setAttribute('aria-label', label);
    b.title = label;
    return b;
  }

  function field(label, input, hint) {
    const wrap = el('label', 'mh-field');
    wrap.append(el('span', 'mh-field-name', label), input);
    if (hint) wrap.append(el('small', 'mh-muted', hint));
    return wrap;
  }

  function textInput(value = '', placeholder = '') {
    const input = el('input', 'mh-input');
    input.type = 'text';
    input.value = value;
    input.placeholder = placeholder;
    return input;
  }

  function periodIcon(index) {
    return ['sunrise', 'sun', 'moon'][index] || 'clock';
  }

  function status(node, text, error = false) {
    node.textContent = text;
    node.classList.toggle('is-error', error);
  }

  function showError(host, node, error) {
    status(node, error?.message || '操作失败，请再试一次。', true);
  }

  // Caret coordinate calculator for <textarea> and <input> using hidden mirror div
  function getCaretViewportRect(inputEl, index) {
    const doc = inputEl.ownerDocument;
    const win = doc.defaultView;
    const rect = inputEl.getBoundingClientRect();
    const style = win.getComputedStyle(inputEl);
    const isTextarea = inputEl.tagName === 'TEXTAREA';

    const mirror = doc.createElement('div');
    const props = [
      'boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle',
      'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'textIndent',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'
    ];
    mirror.style.position = 'fixed';
    mirror.style.visibility = 'hidden';
    mirror.style.pointerEvents = 'none';
    mirror.style.top = '-9999px';
    mirror.style.left = '-9999px';
    mirror.style.whiteSpace = isTextarea ? 'pre-wrap' : 'pre';
    mirror.style.wordWrap = isTextarea ? 'break-word' : 'normal';
    mirror.style.overflowWrap = isTextarea ? 'break-word' : 'normal';
    for (const p of props) mirror.style[p] = style[p];
    if (isTextarea) mirror.style.width = `${inputEl.clientWidth}px`;

    const beforeText = inputEl.value.slice(0, index);
    mirror.textContent = beforeText;
    const marker = doc.createElement('span');
    marker.textContent = inputEl.value.slice(index, index + 1) || '\u200b';
    mirror.append(marker);
    doc.body.append(mirror);

    const markerLeft = marker.offsetLeft;
    const markerTop = marker.offsetTop;
    const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) * 1.5) || 22;
    mirror.remove();

    const left = rect.left + markerLeft - inputEl.scrollLeft;
    const top = rect.top + markerTop - inputEl.scrollTop;
    return {
      left: Math.max(rect.left, Math.min(left, rect.right - 20)),
      top: Math.max(rect.top, Math.min(top, rect.bottom - lineHeight)),
      lineHeight
    };
  }

  function renderHighlightedText(container, text, matches, doc) {
    if (!matches || !matches.length) {
      container.textContent = text;
      return;
    }
    const sorted = [...matches].sort((a, b) => a[0] - b[0]);
    let cursor = 0;
    for (const [start, end] of sorted) {
      if (start < cursor) continue;
      if (start > cursor) container.append(doc.createTextNode(text.slice(cursor, start)));
      const strong = el('strong', 'mh-suggest-match', text.slice(start, end), doc);
      container.append(strong);
      cursor = end;
    }
    if (cursor < text.length) container.append(doc.createTextNode(text.slice(cursor)));
  }

  function findSuggestTrigger(value, caret) {
    const lineStart = value.lastIndexOf('\n', Math.max(0, caret - 1)) + 1;
    const before = value.slice(lineStart, caret);

    // 1. Wikilink trigger `[[`
    const linkIdx = before.lastIndexOf('[[');
    if (linkIdx >= 0) {
      const inside = before.slice(linkIdx + 2);
      if (!inside.includes(']]') && !inside.includes('|') && !inside.includes('[')) {
        const hashIdx = inside.indexOf('#');
        if (hashIdx >= 0) {
          return {
            type: 'heading',
            start: lineStart + linkIdx + 2,
            end: caret,
            noteQuery: inside.slice(0, hashIdx),
            headingQuery: inside.slice(hashIdx + 1)
          };
        }
        return {
          type: 'note',
          start: lineStart + linkIdx + 2,
          end: caret,
          query: inside
        };
      }
    }

    // 2. Tag trigger `#` (only when followed by at least 1 valid tag character so headings `## ` never trigger)
    const tagMatch = before.match(/(?:^|\s)(#(?![0-9]+(?:\s|$))[\p{L}\p{N}_\/-]+)$/u);
    if (tagMatch) {
      const token = tagMatch[1];
      return {
        type: 'tag',
        start: caret - token.length,
        end: caret,
        query: token
      };
    }

    return null;
  }

  // Native-grade Obsidian `[[` wikilink + `【【` Chinese IME auto-convert + `#` tag autocomplete
  function attachSuggest(inputEl, host, getSourcePath = () => '') {
    if (!inputEl || (!host.suggestNotes && !host.suggestTags)) return () => {};
    const doc = inputEl.ownerDocument;
    const win = doc.defaultView;

    let popup = null;
    let items = [];
    let selectedIdx = 0;
    let currentTrigger = null;
    let isOpen = false;

    function close() {
      isOpen = false;
      currentTrigger = null;
      items = [];
      if (popup) {
        popup.remove();
        popup = null;
      }
    }

    function ensurePopup() {
      if (popup && popup.isConnected) return popup;
      popup = el('div', 'mh-suggest', undefined, doc);
      popup.setAttribute('role', 'listbox');
      const mountRoot = inputEl.closest('dialog') || doc.body;
      mountRoot.append(popup);
      return popup;
    }

    function positionPopup() {
      if (!popup || !currentTrigger) return;
      const caret = getCaretViewportRect(inputEl, currentTrigger.start);
      const vw = win.innerWidth;
      const vh = win.innerHeight;
      const pw = Math.min(380, vw - 24);
      popup.style.width = `${pw}px`;
      const ph = popup.offsetHeight || 260;

      let left = caret.left;
      if (left + pw > vw - 12) left = Math.max(12, vw - pw - 12);
      if (left < 12) left = 12;

      let top = caret.top + caret.lineHeight + 6;
      if (top + ph > vh - 12 && caret.top - ph - 6 > 12) {
        top = caret.top - ph - 6;
      }
      popup.style.left = `${Math.round(left)}px`;
      popup.style.top = `${Math.round(top)}px`;
    }

    function accept(item) {
      if (!currentTrigger || !item) return;
      const value = inputEl.value;
      const { start, end, type } = currentTrigger;
      const before = value.slice(0, start);
      const after = value.slice(end);
      let nextVal;
      let nextCaret;

      if (type === 'note' || type === 'heading') {
        const insertText = type === 'heading' ? item.insert : item.linktext;
        if (after.startsWith(']]')) {
          nextVal = before + insertText + after;
          nextCaret = (before + insertText).length + 2;
        } else {
          nextVal = before + insertText + ']]' + after;
          nextCaret = (before + insertText + ']]').length;
        }
      } else {
        const insertText = item.insert || item.title;
        const spacer = after.startsWith(' ') ? '' : ' ';
        nextVal = before + insertText + spacer + after;
        nextCaret = (before + insertText + spacer).length;
      }

      inputEl.value = nextVal;
      inputEl.setSelectionRange(nextCaret, nextCaret);
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      close();
      inputEl.focus();
    }

    function renderPopup() {
      const box = ensurePopup();
      box.replaceChildren();

      const list = el('div', 'mh-suggest-list', undefined, doc);
      if (!items.length) {
        const empty = el(
          'div',
          'mh-suggest-empty',
          currentTrigger.type === 'note'
            ? `未找到匹配笔记，可直接创建 [[${currentTrigger.query}]]`
            : '没有匹配项',
          doc
        );
        list.append(empty);
      } else {
        items.forEach((item, idx) => {
          const row = el('div', 'mh-suggest-item' + (idx === selectedIdx ? ' is-selected' : ''), undefined, doc);
          row.setAttribute('role', 'option');
          row.setAttribute('aria-selected', String(idx === selectedIdx));
          const titleEl = el('div', 'mh-suggest-title', undefined, doc);
          renderHighlightedText(titleEl, item.title, item.matches, doc);
          row.append(titleEl);
          if (item.folder) {
            row.append(el('div', 'mh-suggest-sub', item.folder, doc));
          }
          row.addEventListener('mouseenter', () => {
            if (selectedIdx === idx) return;
            selectedIdx = idx;
            updateActiveHighlight();
          });
          row.addEventListener('mousedown', event => {
            event.preventDefault();
            accept(item);
          });
          list.append(row);
        });
      }
      box.append(list);

      if (currentTrigger.type === 'note' || currentTrigger.type === 'heading') {
        const foot = el('div', 'mh-suggest-footer', undefined, doc);
        foot.append(
          el('span', '', '# 链接标题', doc),
          el('span', '', '| 自定义显示文本', doc),
          el('span', '', 'Enter 选择', doc)
        );
        box.append(foot);
      }

      isOpen = true;
      positionPopup();
      updateActiveHighlight();
    }

    function updateActiveHighlight() {
      if (!popup) return;
      const rows = popup.querySelectorAll('.mh-suggest-item');
      rows.forEach((row, idx) => {
        const active = idx === selectedIdx;
        row.classList.toggle('is-selected', active);
        row.setAttribute('aria-selected', String(active));
        if (active) row.scrollIntoView({ block: 'nearest' });
      });
    }

    function convertChineseBrackets() {
      const pos = inputEl.selectionStart;
      if (pos !== inputEl.selectionEnd || pos < 2) return false;
      const val = inputEl.value;
      if (val.slice(pos - 2, pos) !== '【【') return false;

      const before = val.slice(0, pos - 2);
      const after = val.slice(pos);
      let nextAfter = after;
      if (after.startsWith('】】')) nextAfter = after.slice(2);
      else if (after.startsWith('】')) nextAfter = after.slice(1);

      inputEl.value = before + '[[' + nextAfter;
      const nextPos = before.length + 2;
      inputEl.setSelectionRange(nextPos, nextPos);
      return true;
    }

    function refreshSuggest() {
      const pos = inputEl.selectionStart;
      if (pos !== inputEl.selectionEnd) {
        close();
        return;
      }
      const trigger = findSuggestTrigger(inputEl.value, pos);
      if (!trigger) {
        close();
        return;
      }

      const sourcePath = getSourcePath() || '';
      let nextItems = [];
      if (trigger.type === 'note' && host.suggestNotes) {
        nextItems = host.suggestNotes(trigger.query, sourcePath) || [];
      } else if (trigger.type === 'heading' && host.suggestHeadings) {
        nextItems = host.suggestHeadings(trigger.noteQuery, trigger.headingQuery, sourcePath) || [];
      } else if (trigger.type === 'tag' && host.suggestTags) {
        nextItems = host.suggestTags(trigger.query) || [];
        if (!nextItems.length) {
          close();
          return;
        }
      } else {
        close();
        return;
      }

      currentTrigger = trigger;
      items = nextItems;
      selectedIdx = 0;
      renderPopup();
    }

    const onInput = event => {
      if (event.isComposing) return;
      convertChineseBrackets();
      refreshSuggest();
    };

    const onCompositionEnd = () => {
      const converted = convertChineseBrackets();
      if (converted) inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      else refreshSuggest();
    };

    const onKeyDown = event => {
      if (!isOpen || event.isComposing || event.keyCode === 229) return;
      if (event.key === 'ArrowDown') {
        if (!items.length) return;
        event.preventDefault();
        event.stopPropagation();
        selectedIdx = (selectedIdx + 1) % items.length;
        updateActiveHighlight();
      } else if (event.key === 'ArrowUp') {
        if (!items.length) return;
        event.preventDefault();
        event.stopPropagation();
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
        updateActiveHighlight();
      } else if ((event.key === 'Enter' || event.key === 'Tab') && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        if (items.length && items[selectedIdx]) {
          event.preventDefault();
          event.stopPropagation();
          accept(items[selectedIdx]);
        } else if (event.key === 'Tab') {
          close();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };

    const onKeyUp = event => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        refreshSuggest();
      }
    };

    const onBlur = () => {
      win.setTimeout(() => close(), 120);
    };

    const onScrollOrResize = () => {
      if (isOpen) positionPopup();
    };

    inputEl.addEventListener('input', onInput);
    inputEl.addEventListener('compositionend', onCompositionEnd);
    inputEl.addEventListener('keydown', onKeyDown, true);
    inputEl.addEventListener('keyup', onKeyUp);
    inputEl.addEventListener('blur', onBlur);
    win.addEventListener('resize', onScrollOrResize);
    win.addEventListener('scroll', onScrollOrResize, true);

    return () => {
      close();
      inputEl.removeEventListener('input', onInput);
      inputEl.removeEventListener('compositionend', onCompositionEnd);
      inputEl.removeEventListener('keydown', onKeyDown, true);
      inputEl.removeEventListener('keyup', onKeyUp);
      inputEl.removeEventListener('blur', onBlur);
      win.removeEventListener('resize', onScrollOrResize);
      win.removeEventListener('scroll', onScrollOrResize, true);
    };
  }

  // Reusable Month-View Calendar Grid Renderer (used in both Top Date Picker Popover & Sidebar Card)
  function renderMonthGrid(gridEl, yearMonth, selectedDate, daysMap, onPickDate) {
    const [year, month] = yearMonth.split('-').map(Number);
    gridEl.replaceChildren();

    for (const wd of ['一', '二', '三', '四', '五', '六', '日']) {
      gridEl.append(el('span', 'mh-cal-weekday', wd));
    }

    const firstDow = new Date(year, month - 1, 1, 12).getDay();
    const blanks = (firstDow + 6) % 7;
    for (let i = 0; i < blanks; i++) {
      gridEl.append(el('span', 'mh-cal-blank'));
    }

    const daysInMonth = new Date(year, month, 0, 12).getDate();
    const todayKey = C.dateKey();
    const mm = String(month).padStart(2, '0');

    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${mm}-${String(d).padStart(2, '0')}`;
      const info = daysMap.get(key);
      const count = info?.memoCount || 0;
      const level = count >= 7 ? 3 : count >= 3 ? 2 : (count >= 1 || info?.periodCount || info?.taskTotal) ? 1 : 0;
      const cell = el('button', `mh-cal-day mh-heat-${level}`);
      cell.type = 'button';
      cell.textContent = String(d);
      cell.dataset.date = key;
      if (key === selectedDate) cell.classList.add('is-selected');
      if (key === todayKey) cell.classList.add('is-today');

      const tipParts = [key];
      if (count) tipParts.push(`${count} 条记录`);
      if (info?.taskTotal) tipParts.push(`事项 ${info.taskDone}/${info.taskTotal}`);
      if (info?.periodCount) tipParts.push(`${info.periodCount} 条时段`);
      cell.title = tipParts.join(' · ');
      cell.addEventListener('click', () => onPickDate(key));
      gridEl.append(cell);
    }
  }

  function dialog(root, title, render) {
    const doc = root.ownerDocument;
    const win = doc.defaultView;
    const box = el('dialog', 'my-thino-dialog', undefined, doc);
    const panel = el('div', 'mh-dialog-panel', undefined, doc);
    const head = el('div', 'mh-dialog-heading', undefined, doc);
    const id = C.uid('dialog');
    const heading = el('h2', '', title, doc);
    heading.id = id;
    box.setAttribute('aria-labelledby', id);
    const close = iconButton('关闭', 'x');
    head.append(heading, close);
    panel.append(head);
    box.append(panel);
    root.append(box);
    let cleanup;
    const finish = () => {
      if (cleanup) cleanup();
      box.remove();
    };
    close.addEventListener('click', () => box.close());
    box.addEventListener('close', finish, { once: true });
    cleanup = render(panel, () => box.close());
    box.addEventListener('click', event => {
      if (event.target === box) box.close();
    });
    box.showModal();
    win.setTimeout(() => panel.querySelector('textarea,input,select,button')?.focus(), 0);
    return () => {
      if (box.open) box.close();
    };
  }

  function mountCapture(root, host, options = {}, onDone = () => {}) {
    const settings = host.settings();
    const mode = options.kind || 'memo';
    const date = options.entry?.date || options.date || C.dateKey();
    const action = settings.actions.find(a => a.id === options.actionId);
    const form = el('form', 'mh-capture-form');
    const context = el('div', 'mh-capture-context', `${date} · ${C.prettyDate(date)}`);
    let selected = options.periodId || C.currentPeriod(settings.periods).id;
    let expected = '';
    let active = true;

    const periodSelect = el('select', 'mh-select');
    const drafts = new Map();
    settings.periods.forEach(p => {
      const o = el('option', '', `${p.name}（${p.start}–${p.end}）`);
      o.value = p.id;
      periodSelect.append(o);
    });
    periodSelect.value = selected;

    const textarea = el('textarea', 'mh-textarea');
    textarea.rows = mode === 'period' ? 3 : 6;
    textarea.maxLength = 30000;
    textarea.placeholder = mode === 'period'
      ? '写下这段时间做了什么…'
      : '写下此刻的想法…';
    textarea.value = options.entry?.text || '';

    const detachSuggest = attachSuggest(textarea, host, () => options.entry?.path || '');

    const message = el('div', 'mh-feedback');
    message.setAttribute('role', 'status');
    const footer = el('div', 'mh-capture-footer');
    const save = button(
      options.entry ? '保存修改' : mode === 'period' ? '保存' : '记下来',
      'check',
      'mh-primary'
    );
    save.type = 'submit';
    footer.append(
      el('span', 'mh-muted', action ? `快捷录入 · ${action.name}` : 'Ctrl / ⌘ + Enter 保存'),
      save
    );

    form.append(context);
    if (mode === 'period') form.append(field('所属时段', periodSelect));
    form.append(textarea, message, footer);
    root.append(form);

    async function loadPeriod() {
      save.disabled = true;
      status(message, '正在读取…');
      try {
        const entries = await host.store.day(date);
        if (!active) return;
        const record = entries.find(e => e.kind === 'period' && e.periodId === selected);
        const draft = drafts.get(selected);
        expected = draft ? draft.expected : (record?.text || '');
        textarea.value = draft ? draft.text : expected;
        status(message, '');
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    }

    periodSelect.addEventListener('change', () => {
      drafts.set(selected, { text: textarea.value, expected });
      selected = periodSelect.value;
      loadPeriod();
    });
    if (mode === 'period') loadPeriod();

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      status(message, '正在保存…');
      try {
        if (mode === 'period') {
          await host.store.savePeriod(date, selected, textarea.value, expected);
        } else {
          let text = C.validText(textarea.value);
          if (action && !options.entry) text = C.applyTemplate(action.template, text, date);
          const saveOpts = options.entry
            ? { entry: options.entry, id: options.entry.id, expectedText: options.entry.text }
            : {};
          await host.store.saveMemo(date, text, saveOpts);
        }
        host.changed();
        host.notify('已保存');
        onDone();
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    });

    const key = event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    textarea.addEventListener('keydown', key);
    return () => {
      active = false;
      detachSuggest();
      textarea.removeEventListener('keydown', key);
    };
  }

  function mountSettings(root, host, onDone = () => {}) {
    const settings = C.clone(host.settings());
    const form = el('form', 'mh-settings');

    const folder = textInput(settings.dailyFolder, '例如 98工具箱/日记/Daily');
    form.append(field(
      '日记文件夹',
      folder,
      '自动读取该文件夹（含子目录）下的全部历史日记，兼容 YYYY-MM-DD.md 和 YYYY-MM-DD 周X.md。'
    ));

    const formatSelect = el('select', 'mh-select mh-select-full');
    for (const [value, label] of [
      ['auto', '自动跟随目录已有命名（推荐）'],
      ['YYYY-MM-DD 周X', 'YYYY-MM-DD 周X（如 2026-12-13 周日.md）'],
      ['YYYY-MM-DD', 'YYYY-MM-DD（如 2026-12-13.md）']
    ]) {
      const opt = el('option', '', label);
      opt.value = value;
      formatSelect.append(opt);
    }
    formatSelect.value = settings.fileNameFormat || 'auto';
    form.append(field('新建日记命名格式', formatSelect, '已有日记始终按原文件读写，此项仅用于新建空白日记。'));

    const memoHeading = textInput(settings.memoHeading || '', '留空自动识别 #### Meme / ## 随手记');
    form.append(field('随手记写入章节（可选）', memoHeading, '如填写 #### Meme，新随手记将精准插入该标题下。'));

    const taskHeading = textInput(settings.taskHeading || '', '留空自动识别 #### 做的事情 / #### 任务');
    form.append(field('每日事项章节（可选）', taskHeading, '首页「今天做的事情」及「上午/下午/晚上」行内记录将同步到此标题下。'));

    const templatePath = textInput(settings.templatePath || '', '例如 98工具箱/Templates/日记模板.md');
    form.append(field('新日记模板路径（可选）', templatePath, '填写后，当天尚未建日记时会先按模板初始化。'));

    const startup = el('input', '');
    startup.type = 'checkbox';
    startup.checked = settings.openOnStartup;
    const startupLabel = el('label', 'mh-toggle');
    startupLabel.append(startup, el('span', '', '打开 Obsidian 时自动显示首页'));
    form.append(startupLabel);

    const periodsSection = el('section', 'mh-settings-section');
    periodsSection.append(
      el('h3', '', '每日时段（显示在「今天做的事情」中）'),
      el('p', 'mh-muted', '以简洁的「- 上午：内容」格式保存在每日事项章节中，名称与时间可自定义。')
    );
    const periodList = el('div', 'mh-setting-list');
    periodsSection.append(periodList);
    function periodRow(p) {
      const row = el('div', 'mh-period-setting');
      row.dataset.id = p.id;
      const name = textInput(p.name, '时段名称');
      name.maxLength = 30;
      const start = el('input', 'mh-input');
      start.type = 'time';
      start.value = p.start;
      const end = el('input', 'mh-input');
      end.type = 'time';
      end.value = p.end;
      const remove = iconButton('移除此时段', 'x');
      remove.addEventListener('click', () => row.remove());
      row.append(name, start, el('span', 'mh-muted', '至'), end, remove);
      periodList.append(row);
    }
    settings.periods.forEach(periodRow);
    const addPeriod = button('添加时段', 'plus', 'mh-quiet');
    addPeriod.addEventListener('click', () => {
      if (periodList.children.length < 8) {
        periodRow({ id: C.uid('slot'), name: '', start: '00:00', end: '01:00' });
      }
    });
    periodsSection.append(addPeriod);
    form.append(periodsSection);

    const actionsSection = el('section', 'mh-settings-section');
    actionsSection.append(
      el('h3', '', '快捷录入'),
      el('p', 'mh-muted', '模板支持 {{content}}、{{date}}、{{time}}。保存后可在 Obsidian「设置 → 快捷键」中为每个动作绑定按键。')
    );
    const actionList = el('div', 'mh-setting-list');
    actionsSection.append(actionList);
    function actionRow(a) {
      const row = el('div', 'mh-action-setting');
      row.dataset.id = a.id;
      const top = el('div', 'mh-action-setting-top');
      const name = textInput(a.name, '动作名称');
      name.maxLength = 30;
      const remove = iconButton('移除此动作', 'x');
      remove.addEventListener('click', () => row.remove());
      top.append(name, remove);
      const template = el('textarea', 'mh-input');
      template.rows = 3;
      template.value = a.template;
      template.maxLength = 4000;
      row.append(top, template);
      actionList.append(row);
    }
    settings.actions.forEach(actionRow);
    const addAction = button('添加快捷录入', 'plus', 'mh-quiet');
    addAction.addEventListener('click', () => {
      if (actionList.children.length < 8) {
        actionRow({ id: C.uid('action'), name: '', template: '{{content}}' });
      }
    });
    actionsSection.append(addAction);
    form.append(actionsSection);

    const message = el('div', 'mh-feedback');
    message.setAttribute('role', 'status');
    const footer = el('div', 'mh-settings-footer');
    const save = button('保存设置', 'check', 'mh-primary');
    save.type = 'submit';
    footer.append(save);
    form.append(message, footer);
    root.append(form);

    let active = true;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      status(message, '');
      try {
        settings.dailyFolder = folder.value;
        settings.fileNameFormat = formatSelect.value;
        settings.memoHeading = memoHeading.value;
        settings.taskHeading = taskHeading.value;
        settings.templatePath = templatePath.value;
        settings.openOnStartup = startup.checked;
        settings.periods = [...periodList.children].map(row => {
          const inputs = row.querySelectorAll('input');
          return { id: row.dataset.id, name: inputs[0].value, start: inputs[1].value, end: inputs[2].value };
        });
        settings.actions = [...actionList.children].map(row => ({
          id: row.dataset.id,
          name: row.querySelector('input').value,
          template: row.querySelector('textarea').value
        }));
        await host.saveSettings(C.validateSettings(settings));
        host.notify('设置已保存');
        onDone();
      } catch (error) {
        if (active) showError(host, message, error);
      } finally {
        if (active) save.disabled = false;
      }
    });
    return () => { active = false; };
  }

  class Home {
    constructor(container, host) {
      this.container = container;
      this.host = host;
      this.date = C.dateKey();
      this.calendarMonth = this.date.slice(0, 7);
      this.pickerMonth = this.date.slice(0, 7);
      this.pickerOpen = false;
      this.editingPeriodId = null;
      this.actionId = '';
      this.drafts = new Map();
      this.dayEntries = [];
      this.dayTasks = [];
      this.entries = [];
      this.days = new Map();
      this.selectedPath = '';
      this.scope = 'all';
      this.sourceFilter = 'all';
      this.search = '';
      this.tag = '';
      this.showAllTags = false;
      this.limit = 30;
      this.disposers = [];
      this.taskDisposers = [];
      this.staticDisposers = [];
      this.dialogs = new Set();
      this.generation = 0;
      this.feedbackTimer = null;
      this.disposed = false;
      this.build();
      this.unsubscribe = host.subscribe?.(() => this.refresh());
      this.refresh();
    }

    build() {
      this.container.replaceChildren();
      this.root = el('div', 'my-thino');
      this.container.append(this.root);

      const doc = this.root.ownerDocument;
      const win = doc.defaultView;

      // 1. Compact Header Bar with Month-View Date Picker Popover
      const top = el('header', 'mh-topbar');
      const titleGroup = el('div', 'mh-brand-group');
      const mark = el('span', 'mh-brand-mark');
      mark.append(icon('feather'));
      const titleMeta = el('div', 'mh-brand-meta');
      this.dateHeading = el('h1', 'mh-date-heading', '');
      this.statsLine = el('div', 'mh-stats-line', '正在读取日记…');
      titleMeta.append(this.dateHeading, this.statsLine);
      titleGroup.append(mark, titleMeta);

      const controls = el('div', 'mh-top-controls');

      // Date nav + clickable Month-View Calendar trigger
      this.dateNavWrap = el('div', 'mh-date-picker-wrap');
      const dateNav = el('div', 'mh-date-nav');
      const previous = iconButton('前一天', 'left');
      const next = iconButton('后一天', 'right');
      const today = button('今天', null, 'mh-quiet mh-today');
      this.dateTrigger = button(this.date.replace(/-/g, '/'), 'calendar', 'mh-quiet mh-date-trigger');
      this.dateTrigger.setAttribute('aria-expanded', 'false');
      this.dateTrigger.setAttribute('aria-haspopup', 'dialog');
      this.dateTrigger.title = '打开月视图日历选择日期';

      previous.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.shiftDate(this.date, -1));
      });
      next.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.shiftDate(this.date, 1));
      });
      today.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.dateKey());
      });
      this.dateTrigger.addEventListener('click', event => {
        event.stopPropagation();
        this.toggleDatePicker();
      });

      dateNav.append(previous, this.dateTrigger, next, today);
      this.dateNavWrap.append(dateNav);

      // Month-view calendar popover anchored under dateNav
      this.datePopover = el('div', 'mh-date-popover');
      this.datePopover.hidden = true;
      const popHead = el('div', 'mh-pop-head');
      const prevYearBtn = iconButton('上一年', 'chevronsLeft');
      const prevMonBtn = iconButton('上个月', 'left');
      this.pickerMonthLabel = el('span', 'mh-cal-month-label', '');
      const nextMonBtn = iconButton('下个月', 'right');
      const nextYearBtn = iconButton('下一年', 'chevronsRight');
      prevYearBtn.addEventListener('click', () => this.shiftPickerMonth(-12));
      prevMonBtn.addEventListener('click', () => this.shiftPickerMonth(-1));
      nextMonBtn.addEventListener('click', () => this.shiftPickerMonth(1));
      nextYearBtn.addEventListener('click', () => this.shiftPickerMonth(12));
      popHead.append(prevYearBtn, prevMonBtn, this.pickerMonthLabel, nextMonBtn, nextYearBtn);

      this.pickerGrid = el('div', 'mh-cal-grid');
      const popFoot = el('div', 'mh-pop-foot');
      const popToday = button('回到今天', null, 'mh-quiet mh-pop-action');
      popToday.addEventListener('click', () => {
        this.closeDatePicker();
        this.changeDate(C.dateKey(), { scope: 'all' });
      });
      const popAll = button('查看全部日记', null, 'mh-quiet mh-pop-action');
      popAll.addEventListener('click', () => {
        this.scope = 'all';
        this.closeDatePicker();
        this.renderTimeline();
      });
      popFoot.append(popToday, popAll);
      this.datePopover.append(popHead, this.pickerGrid, popFoot);
      this.dateNavWrap.append(this.datePopover);

      const onDocClick = event => {
        if (this.pickerOpen && !this.dateNavWrap.contains(event.target)) {
          this.closeDatePicker();
        }
      };
      const onDocKey = event => {
        if (this.pickerOpen && event.key === 'Escape') {
          this.closeDatePicker();
        }
      };
      doc.addEventListener('click', onDocClick);
      doc.addEventListener('keydown', onDocKey);
      this.staticDisposers.push(() => {
        doc.removeEventListener('click', onDocClick);
        doc.removeEventListener('keydown', onDocKey);
      });

      const toolbar = el('div', 'mh-toolbar');
      const quick = button('快捷录入', 'zap', 'mh-quiet');
      quick.addEventListener('click', () => this.quickMenu());
      const openNoteBtn = iconButton('打开这一天的日记', 'book');
      openNoteBtn.addEventListener('click', () => this.openNote());
      const settingsBtn = iconButton('首页设置', 'settings');
      settingsBtn.addEventListener('click', () => this.settings());
      toolbar.append(quick, openNoteBtn, settingsBtn);

      controls.append(this.dateNavWrap, toolbar);
      top.append(titleGroup, controls);
      this.root.append(top);

      // 2. Main Two-Column Grid
      const grid = el('div', 'mh-grid');
      const main = el('div', 'mh-main-column');

      // Pure Memos Composer (completely decoupled from period focus!)
      this.composer = el('section', 'mh-composer');
      const composerTop = el('div', 'mh-composer-top');
      const composerTag = el('div', 'mh-composer-badge');
      composerTag.append(icon('feather'), el('span', '', '随手记'));
      this.actionLabel = el('span', 'mh-composer-label');
      composerTop.append(composerTag, this.actionLabel);
      this.composer.append(composerTop);

      this.textarea = el('textarea', 'mh-composer-input');
      this.textarea.rows = 3;
      this.textarea.maxLength = 30000;
      this.textarea.placeholder = '有什么想法，先记下来…';
      this.textarea.addEventListener('input', () => {
        this.saveDraft();
        this.updateCount();
      });
      this.textarea.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          this.save();
        }
      });
      this.composer.append(this.textarea);
      this.staticDisposers.push(attachSuggest(this.textarea, this.host, () => this.selectedPath));

      const composeFooter = el('div', 'mh-composer-footer');
      this.actionBar = el('div', 'mh-action-bar');
      this.saveButton = button('记下来', 'arrow', 'mh-primary');
      this.saveButton.addEventListener('click', () => this.save());
      this.count = el('span', 'mh-char-count');
      const right = el('div', 'mh-compose-submit');
      right.append(this.count, this.saveButton);
      composeFooter.append(this.actionBar, right);
      this.composer.append(composeFooter);

      this.feedback = el('div', 'mh-feedback');
      this.feedback.setAttribute('role', 'status');
      this.feedback.setAttribute('aria-live', 'polite');
      this.composer.append(this.feedback);
      main.append(this.composer);

      // Full Historical Feed
      const journal = el('section', 'mh-journal');
      const journalHeader = el('div', 'mh-journal-header');
      const heading = el('div', 'mh-section-heading');
      const journalTitle = el('h2', '', '全部记录');
      journalTitle.id = C.uid('journal-title');
      journal.setAttribute('aria-labelledby', journalTitle.id);
      heading.append(journalTitle);
      this.resultCount = el('span', 'mh-note-count', '0');
      heading.append(this.resultCount);

      const searchWrap = el('div', 'mh-search-wrap');
      this.searchInput = el('input', 'mh-search');
      this.searchInput.type = 'search';
      this.searchInput.placeholder = '搜索全部历史记录…';
      this.searchInput.addEventListener('input', () => {
        this.search = this.searchInput.value;
        this.limit = 30;
        this.renderTimeline();
      });
      searchWrap.append(icon('search'), this.searchInput);
      journalHeader.append(heading, searchWrap);
      journal.append(journalHeader);

      const filterRow = el('div', 'mh-filter-row');
      const scopes = el('div', 'mh-scope-buttons');
      this.allScope = button('全部日记', null, 'mh-scope');
      this.dayScope = button('仅看所选日期', null, 'mh-scope');
      for (const [b, scope] of [[this.allScope, 'all'], [this.dayScope, 'day']]) {
        b.addEventListener('click', () => {
          this.scope = scope;
          this.limit = 30;
          this.renderTimeline();
        });
      }
      scopes.append(this.allScope, this.dayScope);

      this.sourceFilters = el('div', 'mh-source-filters');
      filterRow.append(scopes, this.sourceFilters);
      journal.append(filterRow);

      this.activeFilterBar = el('div', 'mh-active-filters');
      journal.append(this.activeFilterBar);

      this.tagsWrap = el('div', 'mh-tags');
      journal.append(this.tagsWrap);

      this.timeline = el('div', 'mh-timeline');
      journal.append(this.timeline);
      main.append(journal);
      grid.append(main);

      // 3. Right Sticky Sidebar: Unified "今天做的事情" (Tasks + Inline Periods) + Compact Calendar
      this.aside = el('aside', 'mh-aside');

      this.tasksCard = el('section', 'mh-side-card mh-tasks-card');
      const taskHead = el('div', 'mh-side-head');
      const taskTitleWrap = el('div', '');
      this.taskTitle = el('h2', '', '今天做的事情');
      this.taskTitle.id = C.uid('tasks-title');
      this.tasksCard.setAttribute('aria-labelledby', this.taskTitle.id);
      taskTitleWrap.append(el('div', 'mh-eyebrow', 'DAILY TASKS'), this.taskTitle);

      const taskHeadRight = el('div', 'mh-side-head-actions');
      this.taskBadge = el('span', 'mh-progress-badge', '');
      const customizePeriods = iconButton('自定义时段与设置', 'settings');
      customizePeriods.addEventListener('click', () => this.settings());
      taskHeadRight.append(this.taskBadge, customizePeriods);
      taskHead.append(taskTitleWrap, taskHeadRight);

      this.taskBarTrack = el('div', 'mh-progress-track');
      this.taskBarFill = el('div', 'mh-progress-fill');
      this.taskBarTrack.append(this.taskBarFill);

      this.taskList = el('div', 'mh-task-list');
      this.periodList = el('div', 'mh-inline-periods');

      const taskForm = el('form', 'mh-task-add-form');
      this.taskInput = el('input', 'mh-task-add-input');
      this.taskInput.type = 'text';
      this.taskInput.maxLength = 500;
      this.taskInput.placeholder = '添加一件今天要做的事…';
      this.staticDisposers.push(attachSuggest(this.taskInput, this.host, () => this.selectedPath));
      this.taskAddBtn = iconButton('添加事项', 'plus', 'mh-task-add-btn');
      this.taskAddBtn.type = 'submit';
      taskForm.append(this.taskInput, this.taskAddBtn);
      taskForm.addEventListener('submit', event => {
        event.preventDefault();
        this.addTask();
      });

      this.tasksCard.append(taskHead, this.taskBarTrack, this.taskList, this.periodList, taskForm);
      this.aside.append(this.tasksCard);

      // Sidebar Month Calendar + Open Note
      this.calendarCard = el('section', 'mh-side-card mh-calendar-card');
      const calHead = el('div', 'mh-cal-head');
      const prevMonth = iconButton('上个月', 'left');
      const nextMonth = iconButton('下个月', 'right');
      this.calMonthLabel = el('span', 'mh-cal-month-label', '');
      prevMonth.addEventListener('click', () => this.shiftMonth(-1));
      nextMonth.addEventListener('click', () => this.shiftMonth(1));
      const calNav = el('div', 'mh-cal-nav');
      calNav.append(prevMonth, this.calMonthLabel, nextMonth);
      calHead.append(el('div', 'mh-eyebrow', 'CALENDAR'), calNav);
      this.calGrid = el('div', 'mh-cal-grid');
      const noteLink = button('打开这一天的日记', 'book', 'mh-open-note');
      noteLink.addEventListener('click', () => this.openNote());
      this.calendarCard.append(calHead, this.calGrid, noteLink);
      this.aside.append(this.calendarCard);

      grid.append(this.aside);
      this.root.append(grid);
      this.restoreComposer();

      if (win) {
        this.staticDisposers.push(() => win.clearTimeout(this.feedbackTimer));
      }
    }

    toggleDatePicker() {
      if (this.pickerOpen) this.closeDatePicker();
      else this.openDatePicker();
    }

    openDatePicker() {
      this.pickerMonth = this.date.slice(0, 7);
      this.pickerOpen = true;
      this.datePopover.hidden = false;
      this.dateTrigger.setAttribute('aria-expanded', 'true');
      this.renderDatePicker();
    }

    closeDatePicker() {
      if (!this.pickerOpen) return;
      this.pickerOpen = false;
      this.datePopover.hidden = true;
      this.dateTrigger.setAttribute('aria-expanded', 'false');
    }

    shiftPickerMonth(delta) {
      const [y, m] = this.pickerMonth.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1, 12);
      this.pickerMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      this.renderDatePicker();
    }

    renderDatePicker() {
      const [year, month] = this.pickerMonth.split('-').map(Number);
      this.pickerMonthLabel.textContent = `${year} 年 ${month} 月`;
      renderMonthGrid(this.pickerGrid, this.pickerMonth, this.date, this.days, key => {
        this.closeDatePicker();
        this.changeDate(key, { scope: 'day' });
      });
    }

    draftKey() {
      return `${this.host.settings().dailyFolder}|${this.date}|memo|${this.actionId}`;
    }

    saveDraft() {
      this.drafts.set(this.activeDraftKey || this.draftKey(), this.textarea.value);
    }

    updateCount() {
      this.count.textContent = this.textarea.value.length ? `${this.textarea.value.length} 字` : '';
    }

    setFeedback(text, error = false) {
      const win = this.root.ownerDocument.defaultView;
      if (win) win.clearTimeout(this.feedbackTimer);
      status(this.feedback, text, error);
      if (text && !error && win) {
        this.feedbackTimer = win.setTimeout(() => {
          if (!this.disposed && !this.feedback.classList.contains('is-error')) {
            status(this.feedback, '');
          }
        }, 2800);
      }
    }

    restoreComposer() {
      const settings = this.host.settings();
      if (this.actionId && !settings.actions.some(a => a.id === this.actionId)) {
        this.actionId = '';
      }
      const draft = this.drafts.get(this.draftKey());
      this.textarea.value = draft !== undefined ? draft : '';
      this.activeDraftKey = this.draftKey();

      const action = settings.actions.find(a => a.id === this.actionId);
      const targetHint = `${this.date} ${C.weekdayZh(this.date)}`;
      this.actionLabel.textContent = action ? `模板：${action.name} · ${targetHint}` : `写入 ${targetHint}`;
      this.updateCount();
    }

    selectAction(actionId) {
      this.saveDraft();
      this.actionId = this.actionId === actionId ? '' : actionId;
      this.restoreComposer();
      this.renderActions();
      this.setFeedback('');
      this.textarea.focus();
    }

    changeDate(date, options = {}) {
      if (this.saveButton.disabled) return;
      this.saveDraft();
      this.date = date;
      this.calendarMonth = date.slice(0, 7);
      this.pickerMonth = date.slice(0, 7);
      this.editingPeriodId = null;
      this.dateTrigger.querySelector('span').textContent = date.replace(/-/g, '/');
      if (options.scope) this.scope = options.scope;
      this.dayEntries = [];
      this.dayTasks = [];
      this.restoreComposer();
      this.setFeedback('');
      this.refresh();
    }

    shiftMonth(delta) {
      const [y, m] = this.calendarMonth.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1, 12);
      this.calendarMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      this.renderCalendar();
    }

    async refresh() {
      const generation = ++this.generation;
      const date = this.date;
      const isToday = date === C.dateKey();
      this.dateHeading.textContent = `${date.slice(0, 4)} 年 ${C.prettyDate(date)}`;
      this.dateTrigger.querySelector('span').textContent = date.replace(/-/g, '/');
      this.taskTitle.textContent = isToday ? '今天做的事情' : `${C.shortDate(date)} 做的事情`;
      this.dayScope.querySelector('span').textContent = isToday ? '仅看今天' : `仅看 ${date.slice(5)}`;

      try {
        const data = await this.host.store.all(date);
        if (this.disposed || generation !== this.generation) return;
        this.entries = data.entries;
        this.days = data.days;
        this.selectedPath = data.selectedPath;
        this.dayTasks = data.selectedTasks;
        this.dayEntries = data.entries.filter(e => e.date === date);

        const memoTotal = this.entries.filter(e => e.kind === 'memo').length;
        const folder = this.host.settings().dailyFolder;
        this.statsLine.textContent = `${data.totalDays} 篇日记 · ${memoTotal} 条随手记 · ${folder}`;

        this.renderTasks();
        this.renderCalendar();
        if (this.pickerOpen) this.renderDatePicker();
        this.renderActions();
        this.renderTimeline();

        const signature = JSON.stringify(this.host.settings());
        if (this.settingsSignature !== signature) {
          this.saveDraft();
          this.settingsSignature = signature;
          this.restoreComposer();
        }
      } catch (error) {
        if (!this.disposed && generation === this.generation) {
          showError(this.host, this.feedback, error);
        }
      }
    }

    renderActions() {
      this.actionBar.replaceChildren();
      for (const action of this.host.settings().actions) {
        const b = button(action.name, 'zap', 'mh-action-chip');
        b.classList.toggle('is-active', this.actionId === action.id);
        b.addEventListener('click', () => this.selectAction(action.id));
        this.actionBar.append(b);
      }
      if (!this.host.settings().actions.length) {
        const b = button('添加快捷模板', 'plus', 'mh-action-chip');
        b.addEventListener('click', () => this.settings());
        this.actionBar.append(b);
      }
    }

    renderTasks() {
      this.taskDisposers.forEach(fn => fn());
      this.taskDisposers = [];
      this.taskList.replaceChildren();
      this.periodList.replaceChildren();

      const checkable = this.dayTasks.filter(t => t.kind === 'task');
      const doneCount = checkable.filter(t => t.checked).length;
      if (checkable.length) {
        this.taskBadge.textContent = `${doneCount} / ${checkable.length}`;
        this.taskBadge.hidden = false;
        this.taskBarTrack.hidden = false;
        this.taskBarFill.style.width = `${Math.round((doneCount / checkable.length) * 100)}%`;
      } else {
        this.taskBadge.textContent = this.dayTasks.length ? `${this.dayTasks.length} 项` : '';
        this.taskBadge.hidden = !this.dayTasks.length;
        this.taskBarTrack.hidden = true;
      }

      if (!this.dayTasks.length) {
        this.taskList.append(el('div', 'mh-task-empty', '这一天还没有待办项，可在下方直接添加。'));
      } else {
        for (const task of this.dayTasks) {
          const row = el('div', 'mh-task-row' + (task.checked ? ' is-done' : ''));
          if (task.kind === 'task') {
            const check = el('input', 'mh-task-checkbox');
            check.type = 'checkbox';
            check.checked = Boolean(task.checked);
            check.addEventListener('change', async () => {
              check.disabled = true;
              try {
                await this.host.store.toggleTask(this.date, task);
                this.host.changed();
                await this.refresh();
              } catch (error) {
                check.checked = Boolean(task.checked);
                showError(this.host, this.feedback, error);
              } finally {
                check.disabled = false;
              }
            });
            row.append(check);
          } else {
            row.append(el('span', 'mh-task-bullet'));
          }

          const body = el('div', 'mh-task-body');
          const label = el('div', 'mh-task-text mh-markdown-inline');
          const dispose = this.host.renderMarkdown?.(label, task.text, task.path, {
            onTagClick: tag => this.selectTag(tag)
          });
          if (typeof dispose === 'function') this.taskDisposers.push(dispose);
          else if (!this.host.renderMarkdown) label.textContent = task.text;
          body.append(label);
          if (task.notes) {
            body.append(el('div', 'mh-task-notes', task.notes));
          }
          row.append(body);
          this.taskList.append(row);
        }
      }

      // Lightweight Inline Period Records (`上午：看电影` / `下午：...` / `晚上：...`) right inside "今天做的事情"!
      const periods = this.host.settings().periods;
      const periodHeader = el('div', 'mh-inline-periods-head');
      periodHeader.append(el('span', 'mh-inline-periods-title', '时段记录'));
      this.periodList.append(periodHeader);

      periods.forEach((period, index) => {
        const record = this.dayEntries.find(e => e.kind === 'period' && e.periodId === period.id);
        const isEditing = this.editingPeriodId === period.id;

        if (isEditing) {
          const editForm = el('form', 'mh-period-inline-form');
          editForm.dataset.periodId = period.id;
          const label = el('span', 'mh-period-tag');
          const sym = el('span', `mh-slot-symbol mh-slot-${index % 3}`);
          sym.append(icon(periodIcon(index)));
          label.append(sym, el('span', '', `${period.name}：`));

          const input = el('input', 'mh-period-inline-input');
          input.type = 'text';
          input.maxLength = 2000;
          input.value = record?.text || '';
          input.placeholder = `记录${period.name}做了什么…（留空可清除）`;
          const detach = attachSuggest(input, this.host, () => this.selectedPath);
          this.taskDisposers.push(detach);

          const ok = iconButton('保存', 'check', 'mh-period-inline-ok');
          ok.type = 'submit';
          const cancel = iconButton('取消', 'x', 'mh-period-inline-cancel');
          cancel.addEventListener('click', () => {
            this.editingPeriodId = null;
            this.renderTasks();
          });

          input.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              this.editingPeriodId = null;
              this.renderTasks();
            }
          });

          editForm.addEventListener('submit', async event => {
            event.preventDefault();
            if (ok.disabled) return;
            ok.disabled = true;
            try {
              await this.host.store.savePeriod(this.date, period.id, input.value, record?.text || '');
              this.editingPeriodId = null;
              this.host.changed();
              await this.refresh();
              this.host.notify(input.value.trim() ? `已记录${period.name}` : `已清除${period.name}记录`);
            } catch (error) {
              showError(this.host, this.feedback, error);
              ok.disabled = false;
            }
          });

          editForm.append(label, input, ok, cancel);
          this.periodList.append(editForm);
          const win = this.root.ownerDocument.defaultView;
          win?.setTimeout(() => {
            if (input.isConnected) {
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
            }
          }, 0);
          return;
        }

        const row = el('div', 'mh-period-inline-row' + (record ? ' is-filled' : ''));
        row.dataset.periodId = period.id;
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.title = `点击记录或修改「${period.name}」做了什么（${period.start}–${period.end}）`;

        const sym = el('span', `mh-slot-symbol mh-slot-${index % 3}`);
        sym.append(icon(periodIcon(index)));
        const nameEl = el('span', 'mh-period-inline-name', `${period.name}：`);
        const valEl = el('div', 'mh-period-inline-val' + (record ? ' mh-markdown-inline' : ' is-empty'));
        if (record) {
          const dispose = this.host.renderMarkdown?.(valEl, record.text, record.path, {
            onTagClick: tag => this.selectTag(tag)
          });
          if (typeof dispose === 'function') this.taskDisposers.push(dispose);
          else if (!this.host.renderMarkdown) valEl.textContent = record.text;
        } else {
          valEl.textContent = '点一下记下做了什么…';
        }

        const editHint = el('span', 'mh-period-inline-edit');
        editHint.append(icon('edit'));

        const startEdit = event => {
          if (event.target?.closest?.('a')) return;
          this.editingPeriodId = period.id;
          this.renderTasks();
        };
        row.addEventListener('click', startEdit);
        row.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startEdit(event);
          }
        });

        row.append(sym, nameEl, valEl, editHint);
        this.periodList.append(row);
      });
    }

    async addTask() {
      const value = this.taskInput.value.trim();
      if (!value || this.taskAddBtn.disabled) return;
      this.taskAddBtn.disabled = true;
      try {
        await this.host.store.addTask(this.date, value);
        this.taskInput.value = '';
        this.host.changed();
        await this.refresh();
        this.host.notify('已添加到今日事项');
      } catch (error) {
        showError(this.host, this.feedback, error);
      } finally {
        this.taskAddBtn.disabled = false;
      }
    }

    renderCalendar() {
      const [year, month] = this.calendarMonth.split('-').map(Number);
      this.calMonthLabel.textContent = `${year} 年 ${month} 月`;
      renderMonthGrid(this.calGrid, this.calendarMonth, this.date, this.days, key => {
        const nextScope = key === this.date && this.scope === 'day' ? 'all' : 'day';
        this.changeDate(key, { scope: nextScope });
      });
    }

    selectTag(tag) {
      this.tag = this.tag === tag ? '' : tag;
      this.limit = 30;
      this.renderTimeline();
    }

    renderTimeline() {
      this.disposers.forEach(fn => fn());
      this.disposers = [];
      this.timeline.replaceChildren();
      this.tagsWrap.replaceChildren();
      this.sourceFilters.replaceChildren();
      this.activeFilterBar.replaceChildren();

      const allMemos = this.entries.filter(e => e.kind === 'memo');
      const hasArchives = allMemos.some(e => e.isArchive);
      if (!hasArchives && this.sourceFilter !== 'all') this.sourceFilter = 'all';

      if (hasArchives) {
        for (const [id, label] of [['all', '全部来源'], ['manual', '个人随手记'], ['archive', 'AI 归档']]) {
          const b = button(label, null, 'mh-source-pill');
          b.setAttribute('aria-pressed', String(this.sourceFilter === id));
          b.addEventListener('click', () => {
            this.sourceFilter = id;
            this.limit = 30;
            this.renderTimeline();
          });
          this.sourceFilters.append(b);
        }
      }

      const counts = new Map();
      for (const memo of allMemos) {
        for (const tag of C.tags(memo.text)) {
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
      if (this.tag && !counts.has(this.tag)) this.tag = '';

      const sortedTags = [...counts].sort((a, b) => b[1] - a[1]);
      if (sortedTags.length) {
        const visibleTags = this.showAllTags ? sortedTags : sortedTags.slice(0, 8);
        for (const [tag, cnt] of visibleTags) {
          const b = button(tag, null, 'mh-tag');
          b.append(el('span', 'mh-tag-count', String(cnt)));
          b.setAttribute('aria-pressed', String(this.tag === tag));
          b.addEventListener('click', () => this.selectTag(tag));
          this.tagsWrap.append(b);
        }
        if (sortedTags.length > 8) {
          const toggle = button(
            this.showAllTags ? '收起标签' : `展开全部 (${sortedTags.length})`,
            null,
            'mh-tag mh-tag-more'
          );
          toggle.addEventListener('click', () => {
            this.showAllTags = !this.showAllTags;
            this.renderTimeline();
          });
          this.tagsWrap.append(toggle);
        }
      }

      this.allScope.setAttribute('aria-pressed', String(this.scope === 'all'));
      this.dayScope.setAttribute('aria-pressed', String(this.scope === 'day'));

      if (this.scope === 'day' || this.tag || this.search.trim() || this.sourceFilter !== 'all') {
        const chips = [];
        if (this.scope === 'day') chips.push(`日期：${this.date}`);
        if (this.sourceFilter === 'manual') chips.push('仅个人随手记');
        if (this.sourceFilter === 'archive') chips.push('仅 AI 归档');
        if (this.tag) chips.push(`标签：${this.tag}`);
        if (this.search.trim()) chips.push(`关键词：${this.search.trim()}`);
        this.activeFilterBar.append(el('span', 'mh-muted', `当前筛选：${chips.join(' · ')}`));
        const reset = button('清除筛选', 'x', 'mh-quiet mh-clear-filter');
        reset.addEventListener('click', () => {
          this.scope = 'all';
          this.sourceFilter = 'all';
          this.tag = '';
          this.search = '';
          this.searchInput.value = '';
          this.limit = 30;
          this.renderTimeline();
        });
        this.activeFilterBar.append(reset);
      }

      const term = this.search.trim().toLocaleLowerCase();
      const filtered = allMemos.filter(e => (
        (this.scope !== 'day' || e.date === this.date)
        && (this.sourceFilter === 'all' || (this.sourceFilter === 'archive' ? e.isArchive : !e.isArchive))
        && (!term || e.text.toLocaleLowerCase().includes(term) || e.date.includes(term))
        && (!this.tag || C.tags(e.text).includes(this.tag))
      ));

      this.resultCount.textContent = String(filtered.length);

      if (!filtered.length) {
        const empty = el('div', 'mh-empty');
        const hasFilters = Boolean(this.search || this.tag || this.scope === 'day' || this.sourceFilter !== 'all');
        empty.append(
          icon(hasFilters ? 'search' : 'feather'),
          el('h3', '', hasFilters ? '当前筛选条件下没有记录' : '留一个念头，从这里开始'),
          el(
            'p',
            '',
            hasFilters
              ? '可以切换回「全部日记」，或清除关键词/标签筛选。'
              : `当前读取目录：${this.host.settings().dailyFolder}。如果已有历史日记，请检查目录路径是否正确。`
          )
        );
        if (this.scope === 'day' && allMemos.length > 0) {
          const back = button('查看全部历史日记', null, 'mh-quiet');
          back.addEventListener('click', () => {
            this.scope = 'all';
            this.renderTimeline();
          });
          empty.append(back);
        }
        this.timeline.append(empty);
        return;
      }

      const todayKey = C.dateKey();
      const yesterdayKey = C.shiftDate(todayKey, -1);
      let previous = '';

      for (const memo of filtered.slice(0, this.limit)) {
        if (memo.date !== previous) {
          const day = el('div', 'mh-day-divider');
          const dayBtn = el('button', 'mh-day-divider-btn');
          dayBtn.type = 'button';
          const label = memo.date === todayKey
            ? `今天 · ${C.shortDate(memo.date)}`
            : memo.date === yesterdayKey
              ? `昨天 · ${C.shortDate(memo.date)}`
              : `${memo.date.slice(0, 4)} 年 · ${C.shortDate(memo.date)}`;
          dayBtn.textContent = label;
          dayBtn.title = '切换到这一天查看每日事项与时段记录';
          dayBtn.addEventListener('click', () => this.changeDate(memo.date));
          const dayOpen = iconButton('打开这一天的日记', 'note', 'mh-day-open');
          dayOpen.addEventListener('click', () => this.openNote(memo.path));
          day.append(dayBtn, el('span', 'mh-day-line'), dayOpen);
          this.timeline.append(day);
          previous = memo.date;
        }

        const card = el('article', 'mh-memo' + (memo.isArchive ? ' is-archive' : ''));
        card.dataset.entryId = memo.id;

        const top = el('div', 'mh-memo-top');
        const time = el('div', 'mh-memo-time');
        time.append(el('span', 'mh-dot'), el('time', '', memo.time));
        if (memo.isArchive) time.append(el('span', 'mh-badge', 'AI 归档'));
        if (memo.isTask) time.append(el('span', 'mh-badge', memo.done ? '已完成' : '待办'));

        const actions = el('div', 'mh-memo-actions');
        const source = iconButton('打开原文', 'note');
        source.addEventListener('click', () => this.openNote(memo.path));
        const edit = iconButton('编辑记录', 'edit');
        edit.addEventListener('click', () => this.capture({ entry: memo }));
        const del = iconButton('删除记录', 'trash', 'mh-danger-icon');
        del.addEventListener('click', () => this.confirmDelete(memo));
        actions.append(source, edit, del);

        top.append(time, actions);
        card.append(top);

        const bodyWrap = el('div', 'mh-memo-body');
        const content = el('div', 'mh-markdown');
        bodyWrap.append(content);
        card.append(bodyWrap);
        this.timeline.append(card);

        const dispose = this.host.renderMarkdown?.(content, memo.text, memo.path, {
          onTagClick: tag => this.selectTag(tag)
        });
        if (typeof dispose === 'function') this.disposers.push(dispose);
        else if (!this.host.renderMarkdown) content.textContent = memo.text;

        this.attachCollapseIfNeeded(bodyWrap, content);
      }

      if (filtered.length > this.limit) {
        const remaining = filtered.length - this.limit;
        const more = button(`继续查看（还有 ${remaining} 条）`, 'chevronDown', 'mh-load-more');
        more.addEventListener('click', () => {
          this.limit += 30;
          this.renderTimeline();
        });
        this.timeline.append(more);
      }
    }

    attachCollapseIfNeeded(bodyWrap, content) {
      const checkHeight = () => {
        if (this.disposed || !bodyWrap.isConnected || bodyWrap.dataset.collapseChecked === '1') return;
        if (content.scrollHeight > 280) {
          bodyWrap.dataset.collapseChecked = '1';
          bodyWrap.classList.add('is-clamped');
          const toggle = button('展开全文', 'chevronDown', 'mh-quiet mh-expand-btn');
          toggle.addEventListener('click', () => {
            const expanded = bodyWrap.classList.toggle('is-expanded');
            bodyWrap.classList.toggle('is-clamped', !expanded);
            toggle.querySelector('span').textContent = expanded ? '收起' : '展开全文';
          });
          bodyWrap.append(toggle);
        }
      };
      const win = this.root.ownerDocument.defaultView;
      if (win) {
        win.requestAnimationFrame(checkHeight);
        const timer = win.setTimeout(checkHeight, 120);
        this.disposers.push(() => win.clearTimeout(timer));
      }
    }

    confirmDelete(memo) {
      this.addDialog('删除这条随手记？', (panel, done) => {
        const previewText = memo.text.length > 140 ? memo.text.slice(0, 140) + '…' : memo.text;
        panel.append(
          el('p', 'mh-muted', `将从 ${memo.date} 的日记中移除该条记录，原文件其他内容不受影响。`),
          el('div', 'mh-delete-preview', previewText)
        );
        const message = el('div', 'mh-feedback');
        const footer = el('div', 'mh-capture-footer');
        const cancel = button('取消', null, 'mh-quiet');
        const confirm = button('确认删除', 'trash', 'mh-danger');
        cancel.addEventListener('click', done);
        confirm.addEventListener('click', async () => {
          confirm.disabled = true;
          try {
            await this.host.store.deleteMemo(memo.date, memo);
            this.host.changed();
            this.host.notify('已删除');
            done();
          } catch (error) {
            showError(this.host, message, error);
            confirm.disabled = false;
          }
        });
        footer.append(cancel, confirm);
        panel.append(message, footer);
      });
    }

    async save() {
      if (this.saveButton.disabled) return;
      const date = this.date;
      const actionId = this.actionId;
      const key = this.draftKey();
      const input = this.textarea.value;

      this.saveButton.disabled = true;
      this.setFeedback('正在保存…');
      try {
        let text = C.validText(input);
        const action = this.host.settings().actions.find(a => a.id === actionId);
        if (action) text = C.applyTemplate(action.template, text, date);
        await this.host.store.saveMemo(date, text);
        this.drafts.delete(key);
        if (this.draftKey() === key && this.textarea.value === input) {
          this.textarea.value = '';
        }
        this.host.changed();
        await this.refresh();
        this.updateCount();
        this.setFeedback('已记下。');
      } catch (error) {
        showError(this.host, this.feedback, error);
      } finally {
        this.saveButton.disabled = false;
      }
    }

    addDialog(title, render) {
      let close;
      close = dialog(this.root, title, (panel, done) => {
        const cleanup = render(panel, done);
        return () => {
          this.dialogs.delete(close);
          cleanup?.();
        };
      });
      this.dialogs.add(close);
      return close;
    }

    settings() {
      this.addDialog('让首页适合你的节奏', (panel, done) => mountSettings(panel, this.host, done));
    }

    capture(options = {}) {
      this.addDialog(
        options.entry ? '编辑随手记' : options.kind === 'period' ? '记录时段事项' : '快速记录',
        (panel, done) => mountCapture(panel, this.host, { date: this.date, ...options }, done)
      );
    }

    quickMenu() {
      this.addDialog('想记下什么？', (panel, done) => {
        const list = el('div', 'mh-quick-list');
        const options = [
          { name: '随手记', hint: '不打断当前思路', icon: 'feather', options: {} },
          { name: '时段记录', hint: '简单记下上午/下午/晚上做了什么', icon: 'clock', options: { kind: 'period' } },
          ...this.host.settings().actions.map(a => ({
            name: a.name,
            hint: '使用自定义模板',
            icon: 'zap',
            options: { actionId: a.id }
          }))
        ];
        for (const item of options) {
          const b = button('', null, 'mh-quick-item');
          const symbol = el('span', 'mh-quick-symbol');
          symbol.append(icon(item.icon));
          const words = el('span', 'mh-quick-words');
          words.append(el('strong', '', item.name), el('small', '', item.hint));
          b.append(symbol, words, icon('right'));
          b.addEventListener('click', () => {
            done();
            this.capture(item.options);
          });
          list.append(b);
        }
        panel.append(list);
      });
    }

    async openNote(path) {
      try {
        const target = path || this.selectedPath || await this.host.store.resolvePath(this.date);
        await this.host.openNote(target);
      } catch (error) {
        showError(this.host, this.feedback, error);
      }
    }

    destroy() {
      this.disposed = true;
      this.generation++;
      this.unsubscribe?.();
      this.dialogs.forEach(close => close());
      this.dialogs.clear();
      this.disposers.forEach(fn => fn());
      this.taskDisposers.forEach(fn => fn());
      this.staticDisposers.forEach(fn => fn());
      this.container.replaceChildren();
    }
  }

  return { Home, mountCapture, mountSettings, attachSuggest, el, icon, button };
});

},
"main":function(require,module,exports){
'use strict';
const {
  Plugin,
  ItemView,
  Modal,
  PluginSettingTab,
  Notice,
  MarkdownRenderer,
  Component,
  TFile,
  Keymap,
  prepareFuzzySearch
} = require('obsidian');
const C = require('./core');
const UI = require('./home');
const VIEW = 'my-thino-home';

class HomeView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  getViewType() { return VIEW; }
  getDisplayText() { return 'My Thino · 日常首页'; }
  getIcon() { return 'house'; }
  async onOpen() {
    this.contentEl.classList.add('my-thino-view');
    this.home = new UI.Home(this.contentEl, this.plugin.host(this));
  }
  async onClose() {
    this.home?.destroy();
    this.home = null;
  }
}

class CaptureModal extends Modal {
  constructor(plugin, options) {
    super(plugin.app);
    this.plugin = plugin;
    this.options = options;
  }
  onOpen() {
    const title = this.options.kind === 'period'
      ? '记录时段事项'
      : this.options.actionId
        ? (this.plugin.settings.actions.find(a => a.id === this.options.actionId)?.name || '快捷录入')
        : '随手记';
    this.setTitle(title);
    this.contentEl.classList.add('my-thino-capture');
    this.cleanup = UI.mountCapture(this.contentEl, this.plugin.host(this), this.options, () => this.close());
    window.setTimeout(() => this.contentEl.querySelector('textarea')?.focus(), 30);
  }
  onClose() {
    this.cleanup?.();
    this.contentEl.replaceChildren();
  }
}

class HomeSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    this.cleanup?.();
    this.containerEl.replaceChildren();
    this.containerEl.classList.add('my-thino-settings');
    this.containerEl.createEl('h2', { text: 'My Thino · 首页设置' });
    this.cleanup = UI.mountSettings(this.containerEl, this.plugin.host(this.plugin));
  }
  hide() {
    this.cleanup?.();
    this.cleanup = null;
  }
}

function fallbackFuzzy(query, text) {
  const q = query.toLocaleLowerCase();
  const t = text.toLocaleLowerCase();
  const idx = t.indexOf(q);
  if (idx >= 0) return { score: 100 - idx, matches: [[idx, idx + q.length]] };
  let qi = 0;
  const matches = [];
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      matches.push([i, i + 1]);
      qi++;
    }
  }
  if (qi < q.length) return null;
  return { score: -matches.length, matches };
}

module.exports = class MyThinoPlugin extends Plugin {
  async onload() {
    this.listeners = new Set();
    this.actionCommands = [];
    this.cache = new Map();

    const saved = await this.loadData();
    try {
      this.settings = saved && typeof saved === 'object'
        ? C.validateSettings({ ...C.clone(C.DEFAULTS), ...saved })
        : C.clone(C.DEFAULTS);
    } catch {
      this.settings = C.clone(C.DEFAULTS);
      new Notice('My Thino 的设置格式有变化，已使用有效的默认设置；原 data.json 尚未改写。');
    }

    this.store = new C.FileStore(this.createIO(), () => this.settings);
    this.registerView(VIEW, leaf => new HomeView(leaf, this));
    this.addRibbonIcon('house', '打开 My Thino 首页', () => this.openHome());
    this.addCommand({ id: 'open-home', name: '打开首页', callback: () => this.openHome() });
    this.addCommand({ id: 'quick-capture', name: '随手记', callback: () => new CaptureModal(this, {}).open() });
    this.addCommand({ id: 'period-summary', name: '记录当前时段事项', callback: () => new CaptureModal(this, { kind: 'period' }).open() });
    this.registerActions();
    this.addSettingTab(new HomeSettings(this.app, this));

    let refreshTimer;
    const onVaultChange = (file, oldPath) => {
      const prefix = this.settings.dailyFolder + '/';
      const tpl = this.settings.templatePath;
      const matchesDaily = file.path.startsWith(prefix) || oldPath?.startsWith(prefix);
      const matchesTpl = tpl && (file.path === tpl || oldPath === tpl);
      if (!matchesDaily && !matchesTpl) return;
      this.cache.delete(file.path);
      if (oldPath) this.cache.delete(oldPath);
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => this.changed(), 180);
    };
    for (const event of ['create', 'modify', 'delete', 'rename']) {
      this.registerEvent(this.app.vault.on(event, onVaultChange));
    }
    this.register(() => window.clearTimeout(refreshTimer));
    this.app.workspace.onLayoutReady(() => {
      if (this.settings.openOnStartup) this.openHome().catch(error => this.report(error));
    });
  }

  report(error) {
    console.error('[My Thino]', error);
    new Notice(error?.message || 'My Thino 操作失败，请重试。');
  }

  registerActions() {
    for (const id of this.actionCommands) this.removeCommand(id);
    this.actionCommands = [];
    for (const action of this.settings.actions) {
      const id = 'capture-' + action.id;
      this.addCommand({
        id,
        name: '快捷录入：' + action.name,
        callback: () => new CaptureModal(this, { actionId: action.id }).open()
      });
      this.actionCommands.push(id);
    }
  }

  createIO() {
    const vault = this.app.vault;
    const fileAt = path => {
      const file = vault.getAbstractFileByPath(path);
      if (file && !(file instanceof TFile)) throw new Error('目标路径被文件夹占用：' + path);
      return file;
    };
    const ensureFolders = async path => {
      const parts = path.split('/').slice(0, -1);
      let current = '';
      for (const part of parts) {
        current = current ? current + '/' + part : part;
        const existing = vault.getAbstractFileByPath(current);
        if (existing instanceof TFile) throw new Error('记录文件夹路径被文件占用：' + current);
        if (!existing) {
          try {
            await vault.createFolder(current);
          } catch (error) {
            if (!vault.getAbstractFileByPath(current)) throw error;
          }
        }
      }
    };
    return {
      read: async path => {
        const file = fileAt(path);
        if (!file) return '';
        const cached = this.cache.get(path);
        if (cached && cached.mtime === file.stat.mtime && cached.size === file.stat.size) return cached.text;
        const text = await vault.read(file);
        this.cache.set(path, { mtime: file.stat.mtime, size: file.stat.size, text });
        return text;
      },
      list: async folder => {
        const prefix = folder + '/';
        return vault.getMarkdownFiles()
          .filter(file => file.parent?.path === folder || file.path.startsWith(prefix))
          .map(file => file.path);
      },
      update: async (path, transform) => {
        await ensureFolders(path);
        let file = fileAt(path);
        if (!file) {
          try {
            file = await vault.create(path, '');
          } catch (error) {
            file = fileAt(path);
            if (!file) throw error;
          }
        }
        await vault.process(file, transform);
        this.cache.delete(path);
      }
    };
  }

  suggestNotes(query, sourcePath = '') {
    const files = this.app.vault.getMarkdownFiles();
    const trimmed = String(query || '').trim();
    const mc = this.app.metadataCache;
    const folderLabel = file => (file.parent && file.parent.path && file.parent.path !== '/' ? file.parent.path + '/' : '');
    const toLinktext = file => {
      try {
        if (mc?.fileToLinktext) return mc.fileToLinktext(file, sourcePath || '', true);
      } catch {}
      return file.basename;
    };

    if (!trimmed) {
      return [...files]
        .sort((a, b) => (b.stat?.mtime || 0) - (a.stat?.mtime || 0))
        .slice(0, 20)
        .map(file => ({
          title: file.basename,
          folder: folderLabel(file),
          linktext: toLinktext(file),
          path: file.path,
          matches: null
        }));
    }

    const fuzzy = typeof prepareFuzzySearch === 'function' ? prepareFuzzySearch(trimmed) : (s => fallbackFuzzy(trimmed, s));
    const scored = [];
    for (const file of files) {
      const nameHit = fuzzy(file.basename);
      let best = nameHit ? { score: nameHit.score + 10, matches: nameHit.matches, title: file.basename, alias: null } : null;

      const cache = mc?.getFileCache?.(file);
      const rawAliases = cache?.frontmatter?.aliases || cache?.frontmatter?.alias;
      const aliases = Array.isArray(rawAliases) ? rawAliases : (typeof rawAliases === 'string' ? [rawAliases] : []);
      for (const alias of aliases) {
        if (typeof alias !== 'string') continue;
        const hit = fuzzy(alias);
        if (hit && (!best || hit.score + 5 > best.score)) {
          best = { score: hit.score + 5, matches: hit.matches, title: alias, alias: file.basename };
        }
      }

      if (!best) {
        const pathHit = fuzzy(file.path.replace(/\.md$/i, ''));
        if (pathHit) best = { score: pathHit.score, matches: null, title: file.basename, alias: null };
      }

      if (best) {
        scored.push({
          title: best.title,
          folder: best.alias ? `${best.alias} · ${folderLabel(file)}` : folderLabel(file),
          linktext: best.alias ? `${toLinktext(file)}|${best.title}` : toLinktext(file),
          path: file.path,
          matches: best.matches,
          score: best.score,
          mtime: file.stat?.mtime || 0
        });
      }
    }

    return scored
      .sort((a, b) => b.score - a.score || b.mtime - a.mtime)
      .slice(0, 20);
  }

  suggestHeadings(noteQuery, headingQuery = '', sourcePath = '') {
    const mc = this.app.metadataCache;
    let file = mc?.getFirstLinkpathDest?.(noteQuery, sourcePath || '');
    if (!file) {
      const target = String(noteQuery || '').trim().toLocaleLowerCase();
      file = this.app.vault.getMarkdownFiles().find(
        f => f.basename.toLocaleLowerCase() === target || f.path.replace(/\.md$/i, '').toLocaleLowerCase() === target
      );
    }
    if (!file) return [];
    const headings = mc?.getFileCache?.(file)?.headings || [];
    const trimmed = String(headingQuery || '').trim();
    const fuzzy = trimmed
      ? (typeof prepareFuzzySearch === 'function' ? prepareFuzzySearch(trimmed) : (s => fallbackFuzzy(trimmed, s)))
      : null;

    const results = [];
    for (const h of headings) {
      if (!fuzzy) {
        results.push({ title: h.heading, folder: `H${h.level} · ${file.basename}`, insert: `${noteQuery}#${h.heading}`, matches: null, score: 0 });
      } else {
        const hit = fuzzy(h.heading);
        if (hit) {
          results.push({ title: h.heading, folder: `H${h.level} · ${file.basename}`, insert: `${noteQuery}#${h.heading}`, matches: hit.matches, score: hit.score });
        }
      }
    }
    return results.sort((a, b) => b.score - a.score).slice(0, 16);
  }

  suggestTags(query = '') {
    const rawTags = this.app.metadataCache?.getTags?.() || {};
    const trimmed = String(query || '').replace(/^#/, '').trim();
    const fuzzy = trimmed
      ? (typeof prepareFuzzySearch === 'function' ? prepareFuzzySearch(trimmed) : (s => fallbackFuzzy(trimmed, s)))
      : null;

    const list = [];
    for (const [tag, count] of Object.entries(rawTags)) {
      const clean = tag.startsWith('#') ? tag : '#' + tag;
      const body = clean.slice(1);
      if (!fuzzy) {
        list.push({ title: clean, folder: `${count} 次使用`, insert: clean, matches: null, score: count });
      } else {
        const hit = fuzzy(body);
        if (hit) {
          const shifted = hit.matches ? hit.matches.map(([s, e]) => [s + 1, e + 1]) : null;
          list.push({ title: clean, folder: `${count} 次使用`, insert: clean, matches: shifted, score: hit.score * 1000 + count });
        }
      }
    }
    return list.sort((a, b) => b.score - a.score).slice(0, 15);
  }

  host(parent) {
    return {
      store: this.store,
      settings: () => this.settings,
      saveSettings: async settings => {
        const next = C.validateSettings(settings);
        await this.saveData(next);
        this.settings = next;
        this.cache.clear();
        this.registerActions();
        this.changed();
      },
      changed: () => this.changed(),
      notify: text => new Notice(text),
      subscribe: fn => {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
      },
      openNote: async path => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) throw new Error('这一天还没有日记。写下第一条记录后即可打开。');
        await this.app.workspace.getLeaf('tab').openFile(file);
      },
      suggestNotes: (query, sourcePath) => this.suggestNotes(query, sourcePath),
      suggestHeadings: (noteQuery, headingQuery, sourcePath) => this.suggestHeadings(noteQuery, headingQuery, sourcePath),
      suggestTags: query => this.suggestTags(query),
      renderMarkdown: (container, text, path, handlers = {}) => {
        const component = new Component();
        parent.addChild(component);
        let disposed = false;

        const onClick = event => {
          const link = event.target?.closest?.('a.internal-link');
          if (link) {
            event.preventDefault();
            const href = link.getAttribute('data-href') || link.getAttribute('href') || '';
            if (href) {
              const newLeaf = Keymap?.isModEvent ? Keymap.isModEvent(event) : (event.ctrlKey || event.metaKey);
              this.app.workspace.openLinkText(href, path || '', newLeaf);
            }
            return;
          }
          const tagLink = event.target?.closest?.('a.tag');
          if (tagLink && handlers.onTagClick) {
            event.preventDefault();
            const tagText = (tagLink.textContent || '').trim();
            if (tagText) handlers.onTagClick(tagText.startsWith('#') ? tagText : '#' + tagText);
          }
        };

        const onMouseOver = event => {
          const link = event.target?.closest?.('a.internal-link');
          if (!link) return;
          const href = link.getAttribute('data-href') || link.getAttribute('href') || '';
          if (href) {
            this.app.workspace.trigger('hover-link', {
              event,
              source: VIEW,
              hoverParent: parent,
              targetEl: link,
              linktext: href,
              sourcePath: path || ''
            });
          }
        };

        container.addEventListener('click', onClick);
        container.addEventListener('mouseover', onMouseOver);

        MarkdownRenderer.render(this.app, text, container, path || '', component).catch(() => {
          if (!disposed) container.textContent = text;
        });

        return () => {
          disposed = true;
          container.removeEventListener('click', onClick);
          container.removeEventListener('mouseover', onMouseOver);
          parent.removeChild(component);
        };
      }
    };
  }

  changed() {
    for (const listener of this.listeners) listener();
  }

  async openHome() {
    let leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
  }

  onunload() {
    this.listeners.clear();
    this.cache.clear();
  }
};

}};
const __cache={};
function __load(id){if(__cache[id])return __cache[id].exports;const module={exports:{}};__cache[id]=module;__modules[id](name=>name.startsWith('./')?__load(name.slice(2)):require(name),module,module.exports);return module.exports;}
module.exports=__load('main');
