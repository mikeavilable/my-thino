(function () {
  'use strict';
  const C = window.MyThinoCore;
  const UI = window.MyThinoUI;
  const key = 'my-thino-preview-v3';
  const today = C.dateKey();
  const yesterday = C.shiftDate(today, -1);
  const twoDaysAgo = C.shiftDate(today, -2);
  const fiveDaysAgo = C.shiftDate(today, -5);
  const listeners = new Set();
  let home;
  let toastTimer;

  const SAMPLE_NOTES = [
    { title: `${today} ${C.weekdayZh(today)}`, folder: '98工具箱/日记/Daily/', headings: ['做的事情', 'Meme', '📂 今日工作文件'] },
    { title: '再飞行', folder: '00闪念笔记/', headings: ['观后感', '摘录'] },
    { title: 'My Thino 首页升级记录', folder: '00闪念笔记/', headings: ['核心改动', '待办'] },
    { title: `${yesterday} ${C.weekdayZh(yesterday)}`, folder: '98工具箱/日记/Daily/', headings: ['做的事情', 'Meme'] },
    { title: '自己的工作流', folder: '00闪念笔记/', headings: ['日常记录', '任务整理'] },
    { title: '日常工作流', folder: '00闪念笔记/', headings: ['早上', '下午', '晚上'] },
    { title: 'FM27 实时内存编辑器工作原理', folder: '00闪念笔记/', headings: ['偏移表', '财务结构'] }
  ];

  function sample() {
    const folder = 'My Thino/Daily';
    const settings = { ...C.clone(C.DEFAULTS), dailyFolder: folder, fileNameFormat: 'auto' };
    const pathFor = date => `${folder}/${date} ${C.weekdayZh(date)}.md`;
    const files = {};

    files[pathFor(today)] = [
      '#### 做的事情',
      '- [x] 每日检查 flomo',
      '- [ ] 读书 30 分钟',
      '- [ ] 完成 [[日常工作流]] 梳理',
      '- 上午：看电影 [[再飞行]]',
      '',
      '#### Meme',
      '- 09:20 今天先把最常用的三个流程走通：',
      '\t- 快速记下一条想法，支持输入 [[ 或中文 【【 自动联想双链',
      '\t- 在「今天做的事情」里直接点上午/下午/晚上记录做了什么',
      '\t- 顺畅回看前面所有日记的历史记录 #日常 #工作流',
      '- 10:35 想要一个打开就能记录的首页，既能像 Thino / Memos 一样浏览全部历史日记，也能聚焦今天真正要做的事情。 #想法 #插件',
      '',
      '#### 📂 今日工作文件',
      '```dataview',
      'TABLE file.mtime AS "最后修改"',
      '```',
      ''
    ].join('\n');

    files[pathFor(yesterday)] = [
      '#### 做的事情',
      '- [x] 整理上周笔记',
      '- [x] 晚上散步 40 分钟',
      '- 上午：排查 Obsidian 样式问题',
      '- 下午：重构日记解析引擎',
      '',
      '#### Meme',
      '- 14:10 一个小想法：记录时越轻松，越容易成为习惯。可以慢慢探索 [[自己的工作流]]。 #想法',
      '- 19:30 [Antigravity / Gemini 4 Neon] **My Thino 首页升级与真实日记兼容方案**：系统排查了真实 Obsidian 环境下的样式重叠、自定义主题 `--text-faint` 染红及 `YYYY-MM-DD 周X.md` 无法被读取的问题。重构后直接原生解析标准 `- HH:MM` 多行记录与 `#### 做的事情` 任务列表，并新增活跃日历与长卡片折叠，让全部历史记录一目了然。',
      '  - 独立笔记：[[00闪念笔记/My Thino 首页升级记录|My Thino 首页升级记录]]',
      '  - 待办：安装到主力仓库实际体验桌面与手机端效果',
      '<!-- antigravity-session-archive:sample-demo-001 -->',
      '- 21:15 把零散的记录留下来，回头看时才会发现自己已经走了这么远。 #日常',
      ''
    ].join('\n');

    files[pathFor(twoDaysAgo)] = [
      '#### 做的事情',
      '- [x] 读书笔记整理',
      '',
      '#### Meme',
      '- 10:15',
      '\t#en',
      '\tscramble：The bell rang at that moment, and in the scramble to collect bags and books, his attempts went unnoticed.',
      '- 18:40 晚上散步时想到，好的工具应该是低摩擦的，打开即写，回看即见。 #思考',
      ''
    ].join('\n');

    files[pathFor(fiveDaysAgo)] = [
      '#### 做的事情',
      '- [x] 周末复盘',
      '',
      '#### Meme',
      '- 16:05 复盘了最近两周的精力分配，上午专注产出，下午处理零散事务最顺手。 #复盘 #日常',
      ''
    ].join('\n');

    return { settings, files };
  }

  let state;
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    state = stored && stored.files && stored.settings ? stored : sample();
    state.settings = C.validateSettings({ ...C.clone(C.DEFAULTS), ...state.settings });
  } catch {
    state = sample();
  }

  function persist(next) {
    localStorage.setItem(key, JSON.stringify(next));
    state = next;
  }

  function notify(message) {
    document.querySelector('.preview-toast')?.remove();
    const toast = UI.el('div', 'preview-toast', message);
    toast.setAttribute('role', 'status');
    document.body.append(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 2500);
  }

  const io = {
    read: async path => state.files[path] || '',
    list: async folder => {
      const prefix = folder + '/';
      return Object.keys(state.files).filter(p => p.startsWith(prefix));
    },
    update: async (path, fn) => {
      const files = { ...state.files, [path]: fn(state.files[path] || '') };
      persist({ ...state, files });
    }
  };

  const store = new C.FileStore(io, () => state.settings);

  function fuzzyMatch(query, text) {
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
    return qi === q.length ? { score: -matches.length, matches } : null;
  }

  function suggestNotes(query) {
    const trimmed = String(query || '').trim();
    if (!trimmed) {
      return SAMPLE_NOTES.map(n => ({ title: n.title, folder: n.folder, linktext: n.title, matches: null }));
    }
    return SAMPLE_NOTES
      .map(n => {
        const hit = fuzzyMatch(trimmed, n.title);
        return hit ? { title: n.title, folder: n.folder, linktext: n.title, matches: hit.matches, score: hit.score } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);
  }

  function suggestHeadings(noteQuery, headingQuery) {
    const note = SAMPLE_NOTES.find(n => n.title.toLocaleLowerCase() === String(noteQuery || '').trim().toLocaleLowerCase());
    if (!note) return [];
    const trimmed = String(headingQuery || '').trim();
    return note.headings
      .map(h => {
        if (!trimmed) return { title: h, folder: `标题 · ${note.title}`, insert: `${note.title}#${h}`, matches: null, score: 0 };
        const hit = fuzzyMatch(trimmed, h);
        return hit ? { title: h, folder: `标题 · ${note.title}`, insert: `${note.title}#${h}`, matches: hit.matches, score: hit.score } : null;
      })
      .filter(Boolean);
  }

  function suggestTags(query) {
    const counts = new Map();
    for (const content of Object.values(state.files)) {
      for (const t of C.tags(content)) counts.set(t, (counts.get(t) || 0) + 1);
    }
    const trimmed = String(query || '').replace(/^#/, '').trim();
    return [...counts]
      .map(([tag, cnt]) => {
        const hit = trimmed ? fuzzyMatch(trimmed, tag.slice(1)) : { score: cnt, matches: null };
        if (!hit) return null;
        return {
          title: tag,
          folder: `${cnt} 次使用`,
          insert: tag,
          matches: hit.matches ? hit.matches.map(([s, e]) => [s + 1, e + 1]) : null,
          score: hit.score + cnt
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);
  }

  function inline(parent, text, handlers = {}) {
    const pattern = /(\[\[[^\]\n]+\]\])|(\*\*[^*\n]+\*\*)|(`[^`\n]+`)|((?:^|\s)#(?![0-9]+(?:\s|$))[\p{L}\p{N}_\/-]+)/gu;
    let offset = 0;
    let match;
    while ((match = pattern.exec(text))) {
      parent.append(document.createTextNode(text.slice(offset, match.index)));
      const token = match[0];
      if (match[1]) {
        const inner = token.slice(2, -2);
        const label = inner.includes('|') ? inner.split('|').pop() : inner;
        const link = UI.el('a', 'internal-link', label);
        link.href = '#';
        link.addEventListener('click', e => {
          e.preventDefault();
          notify(`双向链接：${label}（在 Obsidian 内点击直接打开）`);
        });
        parent.append(link);
      } else if (match[2]) {
        parent.append(UI.el('strong', '', token.slice(2, -2)));
      } else if (match[3]) {
        parent.append(UI.el('code', '', token.slice(1, -1)));
      } else {
        const lead = token.match(/^\s*/)[0];
        const tag = token.trim();
        if (lead) parent.append(document.createTextNode(lead));
        const tagEl = UI.el('span', 'mh-preview-tag', tag);
        tagEl.addEventListener('click', () => handlers.onTagClick?.(tag));
        parent.append(tagEl);
      }
      offset = pattern.lastIndex;
    }
    parent.append(document.createTextNode(text.slice(offset)));
  }

  function renderMarkdown(container, text, _path, handlers = {}) {
    let list = null;
    let code = null;
    let paragraph = [];
    function flush() {
      if (paragraph.length) {
        const p = UI.el('p', '');
        inline(p, paragraph.join('\n'), handlers);
        container.append(p);
        paragraph = [];
      }
    }
    for (const line of text.split('\n')) {
      if (line.startsWith('```')) {
        flush();
        if (code) {
          container.append(code);
          code = null;
        } else {
          code = UI.el('pre', '');
        }
        list = null;
        continue;
      }
      if (code) {
        code.append(document.createTextNode(line + '\n'));
        continue;
      }
      if (!line.trim()) {
        flush();
        list = null;
        continue;
      }
      if (/^[-*] /.test(line)) {
        flush();
        if (!list) {
          list = UI.el('ul', '');
          container.append(list);
        }
        const item = UI.el('li', '');
        inline(item, line.slice(2), handlers);
        list.append(item);
      } else {
        list = null;
        paragraph.push(line);
      }
    }
    flush();
    if (code) container.append(code);
  }

  const host = {
    store,
    settings: () => state.settings,
    saveSettings: async settings => {
      persist({ ...state, settings: C.validateSettings(settings) });
      host.changed();
    },
    changed: () => {
      for (const listener of listeners) listener();
    },
    subscribe: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    notify,
    renderMarkdown,
    suggestNotes,
    suggestHeadings,
    suggestTags,
    openNote: async path => {
      const content = state.files[path];
      if (!content) throw new Error('这一天还没有日记。写下第一条记录后即可打开。');
      const box = UI.el('dialog', 'my-thino-dialog');
      const panel = UI.el('div', 'mh-dialog-panel');
      const head = UI.el('div', 'mh-dialog-heading');
      head.append(UI.el('h2', '', '日记原文'));
      const close = UI.button('关闭', 'x');
      close.addEventListener('click', () => box.close());
      head.append(close);
      panel.append(head, UI.el('div', 'mh-muted', path), UI.el('pre', 'preview-source', content));
      box.append(panel);
      document.body.append(box);
      box.addEventListener('close', () => box.remove(), { once: true });
      box.showModal();
    }
  };

  home = new UI.Home(document.getElementById('app'), host);

  document.querySelectorAll('[data-device]').forEach(btn => btn.addEventListener('click', () => {
    document.body.classList.toggle('preview-device-phone', btn.dataset.device === 'phone');
    document.querySelectorAll('[data-device]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  }));

  document.getElementById('preview-theme').addEventListener('click', event => {
    const dark = document.body.classList.toggle('theme-dark');
    event.target.textContent = dark ? '浅色' : '深色';
  });

  document.getElementById('preview-reset').addEventListener('click', () => {
    persist(sample());
    home.destroy();
    home = new UI.Home(document.getElementById('app'), host);
    window.myThinoPreview.home = home;
    notify('已恢复示例内容');
  });

  window.myThinoPreview = { home, store, state: () => C.clone(state) };
})();
