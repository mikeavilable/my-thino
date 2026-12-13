const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

const entry = (extra = {}) => ({
  id: 'm-one',
  kind: 'memo',
  date: '2026-10-21',
  time: '09:30',
  createdAt: '2026-10-21T01:30:00.000Z',
  updatedAt: '2026-10-21T01:30:00.000Z',
  text: '第一行\n\n- 子项\n  缩进 #想法',
  ...extra
});

test('Markdown round trip preserves Unicode, blank lines, nested indentation and CRLF', () => {
  for (const nl of ['\n', '\r\n']) {
    const markdown = core.serialize(entry(), nl);
    assert.equal(core.parseEntries(markdown)[0].text, entry().text);
    assert.equal(core.parseEntries(markdown)[0].time, '09:30');
  }
});

test('Adding and editing a managed entry preserves frontmatter, other sections and user content', () => {
  const original = '---\ntitle: 我的日记\n---\n# 今天\n\n## 随手记\n\n原有记录。\n\n## 其他\n重要内容。\n';
  const added = core.upsert(original, entry());
  assert.ok(added.startsWith('---\ntitle: 我的日记\n---\n'));
  assert.ok(added.includes('原有记录。'));
  assert.ok(added.indexOf('my-thino:entry') < added.indexOf('## 其他'));
  const edited = core.upsert(added, entry({ text: '更新后的记录' }));
  assert.equal(core.parseEntries(edited).length, 1);
  assert.equal(core.parseEntries(edited)[0].text, '更新后的记录');
  assert.ok(edited.endsWith('## 其他\n重要内容。\n'));
});

test('Section lookup ignores headings inside fenced examples and managed period bodies', () => {
  const original = '# 日记\n\n```md\n## 随手记\n```\n\n## 其他\n保留\n';
  const added = core.upsert(original, entry());
  assert.ok(added.indexOf('my-thino:entry') > added.indexOf('## 其他'));
  const period = entry({ id: 'p-one', kind: 'period', periodId: 'morning', periodName: '上午', text: '## 随手记\n这是一段内容' });
  const withPeriod = core.upsert(original, period);
  assert.equal(core.parseEntries(core.upsert(withPeriod, entry())).length, 2);
});

test('Malformed/unknown records are ignored; reserved delimiters cannot corrupt storage', () => {
  assert.deepEqual(core.parseEntries('<!-- my-thino:entry {broken} -->\nabc\n<!-- /my-thino:entry -->\n'), []);
  assert.throws(() => core.serialize(entry({ text: 'x\n<!-- /my-thino:entry -->' })), /边界/);
});

test('Settings accept overnight slots, preserve ids on rename and reject ambiguous or unsafe inputs', () => {
  const settings = core.clone(core.DEFAULTS);
  settings.periods[0].name = '清晨';
  assert.equal(core.validateSettings(settings).periods[0].id, 'morning');
  assert.equal(core.currentPeriod(settings.periods, new Date(2026, 9, 21, 2)).id, 'evening');
  settings.periods[1].start = '11:00';
  assert.throws(() => core.validateSettings(settings), /重叠/);
  for (const path of ['../Notes', '/Notes', 'C:/notes', '.obsidian/plugins', 'Notes/../Other', 'Notes//Daily']) {
    assert.throws(() => core.folderPath(path));
  }
  assert.equal(core.folderPath('Notes\\Daily/'), 'Notes/Daily');
});

test('Dates and templates use the chosen journal date and replace content literally', () => {
  assert.equal(core.validDate('2026-02-30'), false);
  assert.equal(core.validDate('2024-02-29'), true);
  assert.equal(core.shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(
    core.applyTemplate('{{date}} {{time}} {{content}}', '{{date}} $&', '2026-10-20', new Date(2026, 9, 21, 9, 5)),
    '2026-10-20 09:05 {{date}} $&'
  );
});

test('Parses real Thino/Memos daily notes with weekday filenames, inline periods, multiline tabs, archive markers and tasks', () => {
  const path = '98工具箱/日记/Daily/2026-12-10 周四.md';
  assert.equal(core.extractDateFromPath(path), '2026-12-10');
  assert.equal(core.detectFileNameFormat([path]), 'YYYY-MM-DD 周X');
  assert.equal(core.formatDailyFileName('2026-12-13', 'auto', [path]), '2026-12-13 周日.md');

  const md = [
    '#### 做的事情',
    '- [ ] 每日检查flomo',
    '- [x] 读书',
    '- 晚上散步',
    '- 上午：看电影',
    '',
    '#### Meme',
    '- 02:56 ',
    '\t第一行想法',
    '\t',
    '\t第二段内容 #思考',
    '- 19:26 [Antigravity / Gemini 4] **标题**：正文摘要',
    '  - 独立笔记：[[00闪念笔记/测试|测试]]',
    '<!-- antigravity-session-archive:abc-123 -->',
    '- 20:10 单行记录 #工作记录/运维',
    '',
    '#### 📂 今日工作文件',
    '```dataview',
    '- 12:00 这行在代码块里不应被解析',
    '```'
  ].join('\n');

  const doc = core.parseDocument(md, path);
  assert.equal(doc.date, '2026-12-10');
  const memos = doc.entries.filter(e => e.kind === 'memo');
  const periods = doc.entries.filter(e => e.kind === 'period');

  assert.equal(periods.length, 1);
  assert.equal(periods[0].periodId, 'morning');
  assert.equal(periods[0].text, '看电影');
  assert.equal(periods[0].source, 'inline');

  assert.equal(memos.length, 3);
  assert.equal(memos[0].time, '02:56');
  assert.equal(memos[0].text, '第一行想法\n\n第二段内容 #思考');
  assert.equal(memos[0].isArchive, false);

  assert.equal(memos[1].time, '19:26');
  assert.equal(memos[1].isArchive, true);
  assert.equal(memos[1].archiveComment, '<!-- antigravity-session-archive:abc-123 -->');
  assert.ok(memos[1].text.includes('- 独立笔记：[[00闪念笔记/测试|测试]]'));
  assert.ok(!memos[1].text.includes('antigravity-session-archive'));

  assert.equal(memos[2].time, '20:10');
  assert.deepEqual(core.tags(memos[2].text), ['#工作记录/运维']);

  // `- 上午：看电影` is parsed as period, NOT duplicated in tasks
  assert.equal(doc.tasks.length, 3);
  assert.equal(doc.tasks[0].checked, false);
  assert.equal(doc.tasks[0].text, '每日检查flomo');
  assert.equal(doc.tasks[1].checked, true);
  assert.equal(doc.tasks[2].kind, 'item');
});

function memoryStore(initialFiles = [], extraSettings = {}) {
  const files = new Map(initialFiles);
  const settings = { ...core.clone(core.DEFAULTS), ...extraSettings };
  const io = {
    read: async p => files.get(p) || '',
    list: async f => [...files.keys()].filter(p => p.startsWith(f + '/')),
    update: async (p, fn) => {
      await new Promise(r => setTimeout(r, 1));
      files.set(p, fn(files.get(p) || ''));
    }
  };
  return { files, settings, store: new core.FileStore(io, () => settings, () => new Date('2026-10-21T01:30:00Z')) };
}

test('Reads ALL historical daily notes beyond 60 files and supports task toggle/add, inline period write/clear & memo edit/delete', async () => {
  const initial = [];
  for (let i = 0; i < 80; i++) {
    const date = core.shiftDate('2026-12-12', -i);
    const file = `98工具箱/日记/Daily/${date} ${core.weekdayZh(date)}.md`;
    initial.push([
      file,
      `#### 做的事情\n- [ ] 每日检查flomo\n\n#### Meme\n- 09:00 第 ${i + 1} 天记录 #历史\n\n#### 📂 今日工作文件\n`
    ]);
  }

  const { files, store } = memoryStore(initial, { dailyFolder: '98工具箱/日记/Daily' });
  const all = await store.all('2026-12-12');
  assert.equal(all.totalDays, 80);
  assert.equal(all.entries.length, 80);
  assert.equal(all.selectedTasks.length, 1);

  // Toggle task in place
  await store.toggleTask('2026-12-12', all.selectedTasks[0]);
  let doc = await store.dayDoc('2026-12-12');
  assert.equal(doc.tasks[0].checked, true);

  // Save inline period directly into `#### 做的事情` as `- 上午：看电影`
  await store.savePeriod('2026-12-12', 'morning', '看电影', '');
  let todayFile = files.get('98工具箱/日记/Daily/2026-12-12 周六.md');
  assert.ok(todayFile.includes('- 上午：看电影'));
  assert.ok(todayFile.indexOf('- 上午：看电影') < todayFile.indexOf('#### Meme'));
  assert.ok(!todayFile.includes('<!-- my-thino:entry'));

  // Update & clear inline period
  await store.savePeriod('2026-12-12', 'morning', '看电影和散步', '看电影');
  doc = await store.dayDoc('2026-12-12');
  assert.equal(doc.entries.find(e => e.kind === 'period' && e.periodId === 'morning')?.text, '看电影和散步');

  await store.savePeriod('2026-12-12', 'morning', '', '看电影和散步');
  doc = await store.dayDoc('2026-12-12');
  assert.equal(doc.entries.some(e => e.kind === 'period' && e.periodId === 'morning'), false);

  // Add new task right under #### 做的事情 (before #### Meme)
  await store.addTask('2026-12-12', '写完单元测试');
  todayFile = files.get('98工具箱/日记/Daily/2026-12-12 周六.md');
  assert.ok(todayFile.indexOf('- [ ] 写完单元测试') < todayFile.indexOf('#### Meme'));

  // Add new memo right under #### Meme (before #### 📂 今日工作文件)
  await store.saveMemo('2026-12-12', '新写入的随手记 #测试');
  const afterMemo = files.get('98工具箱/日记/Daily/2026-12-12 周六.md');
  assert.ok(afterMemo.indexOf('新写入的随手记 #测试') > afterMemo.indexOf('#### Meme'));
  assert.ok(afterMemo.indexOf('新写入的随手记 #测试') < afterMemo.indexOf('#### 📂 今日工作文件'));

  // Edit and delete standard memo safely
  doc = await store.dayDoc('2026-12-12');
  const addedMemo = doc.entries.find(e => e.text.includes('新写入的随手记'));
  await store.saveMemo('2026-12-12', '修改后的随手记 #测试', { entry: addedMemo });
  doc = await store.dayDoc('2026-12-12');
  const editedMemo = doc.entries.find(e => e.text.includes('修改后的随手记'));
  assert.ok(editedMemo);
  await store.deleteMemo('2026-12-12', editedMemo);
  doc = await store.dayDoc('2026-12-12');
  assert.equal(doc.entries.some(e => e.text.includes('修改后的随手记')), false);
});

test('Concurrent captures append safely to the same day', async () => {
  const { store } = memoryStore();
  await Promise.all(Array.from({ length: 12 }, (_, i) => store.saveMemo('2026-10-21', '记录 ' + i)));
  assert.equal((await store.day('2026-10-21')).length, 12);
});

test('Inline period save reports stale edits and migrates legacy managed period blocks cleanly', async () => {
  const legacyBlock = core.serialize({
    id: 'p-legacy',
    kind: 'period',
    date: '2026-10-21',
    time: '10:00',
    createdAt: '2026-10-21T02:00:00.000Z',
    updatedAt: '2026-10-21T02:00:00.000Z',
    periodId: 'morning',
    periodName: '上午',
    text: '旧格式记录'
  });
  const { files, store } = memoryStore([
    ['My Thino/Daily/2026-10-21.md', `#### 做的事情\n- [ ] 读书\n\n## 时段小结\n\n${legacyBlock}`]
  ]);

  let entries = await store.day('2026-10-21');
  assert.equal(entries.find(e => e.periodId === 'morning')?.text, '旧格式记录');

  // Stale edit rejected
  await assert.rejects(store.savePeriod('2026-10-21', 'morning', '新内容', '过时期望'), /其他位置/);

  // Valid edit migrates cleanly to `- 上午：看电影` inside `#### 做的事情`
  await store.savePeriod('2026-10-21', 'morning', '看电影', '旧格式记录');
  const content = files.get('My Thino/Daily/2026-10-21.md');
  assert.ok(content.includes('- 上午：看电影'));
  assert.ok(!content.includes('p-legacy'));
  entries = await store.day('2026-10-21');
  assert.equal(entries.filter(e => e.kind === 'period').length, 1);
  assert.equal(entries[0].text, '看电影');
});

test('Stale memo edits never recreate deleted entries and a failed transaction does not block later saves', async () => {
  const { store } = memoryStore();
  await store.saveMemo('2026-10-21', '原文');
  const [record] = await store.day('2026-10-21');
  await assert.rejects(store.saveMemo('2026-10-21', '覆盖', { id: record.id, expectedText: '过时文本' }), /其他位置/);
  await assert.rejects(store.saveMemo('2026-10-21', '覆盖', { id: 'm-missing', expectedText: '' }), /其他位置/);
  await store.saveMemo('2026-10-21', '新内容');
  assert.equal((await store.day('2026-10-21')).length, 2);
});
