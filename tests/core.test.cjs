const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');
const entry = (extra = {}) => ({ id:'m-one', kind:'memo', date:'2026-10-21', time:'09:30', createdAt:'2026-10-21T01:30:00.000Z', updatedAt:'2026-10-21T01:30:00.000Z', text:'第一行\n\n- 子项\n  缩进 #想法', ...extra });

test('Markdown round trip preserves Unicode, blank lines, nested indentation and CRLF', () => {
  for (const nl of ['\n', '\r\n']) {
    const markdown = core.serialize(entry(), nl);
    assert.equal(core.parseEntries(markdown)[0].text, entry().text);
    assert.equal(core.parseEntries(markdown)[0].time, '09:30');
  }
});
test('Adding and editing an entry preserves frontmatter, other sections and user content', () => {
  const original = '---\ntitle: 我的日记\n---\n# 今天\n\n## 随手记\n\n原有记录。\n\n## 其他\n重要内容。\n';
  const added = core.upsert(original, entry());
  assert.ok(added.startsWith('---\ntitle: 我的日记\n---\n'));
  assert.ok(added.includes('原有记录。'));
  assert.ok(added.indexOf('my-thino:entry') < added.indexOf('## 其他'));
  const edited = core.upsert(added, entry({text:'更新后的记录'}));
  assert.equal(core.parseEntries(edited).length, 1);
  assert.equal(core.parseEntries(edited)[0].text, '更新后的记录');
  assert.ok(edited.endsWith('## 其他\n重要内容。\n'));
});
test('Section lookup ignores headings inside fenced examples and managed period bodies', () => {
  const original = '# 日记\n\n```md\n## 随手记\n```\n\n## 其他\n保留\n';
  const added = core.upsert(original, entry());
  assert.ok(added.indexOf('my-thino:entry') > added.indexOf('## 其他'));
  const period = entry({id:'p-one',kind:'period',periodId:'morning',periodName:'上午',text:'## 随手记\n这是一段内容'});
  const withPeriod = core.upsert(original,period);
  assert.equal(core.parseEntries(core.upsert(withPeriod,entry())).length,2);
});
test('Malformed/unknown records are ignored; reserved delimiters cannot corrupt storage', () => {
  assert.deepEqual(core.parseEntries('<!-- my-thino:entry {broken} -->\nabc\n<!-- /my-thino:entry -->\n'), []);
  assert.throws(()=>core.serialize(entry({text:'x\n<!-- /my-thino:entry -->'})),/边界/);
});
test('Settings accept overnight slots, preserve ids on rename and reject ambiguous or unsafe inputs', () => {
  const settings = core.clone(core.DEFAULTS);
  settings.periods[0].name='清晨';
  assert.equal(core.validateSettings(settings).periods[0].id,'morning');
  assert.equal(core.currentPeriod(settings.periods,new Date(2026,9,21,2)).id,'evening');
  settings.periods[1].start='11:00';
  assert.throws(()=>core.validateSettings(settings),/重叠/);
  for (const path of ['../Notes','/Notes','C:/notes','.obsidian/plugins','Notes/../Other','Notes//Daily']) assert.throws(()=>core.folderPath(path));
  assert.equal(core.folderPath('Notes\\Daily/'),'Notes/Daily');
});
test('Dates and templates use the chosen journal date and replace content literally', () => {
  assert.equal(core.validDate('2026-02-30'),false);
  assert.equal(core.validDate('2024-02-29'),true);
  assert.equal(core.shiftDate('2026-12-31',1),'2027-01-01');
  assert.equal(core.applyTemplate('{{date}} {{time}} {{content}}','{{date}} $&','2026-10-20',new Date(2026,9,21,9,5)),'2026-10-20 09:05 {{date}} $&');
});
function memoryStore() {
  const files=new Map(); const settings=core.clone(core.DEFAULTS);
  const io={read:async p=>files.get(p)||'',list:async f=>[...files.keys()].filter(p=>p.startsWith(f+'/')),update:async(p,fn)=>{await new Promise(r=>setTimeout(r,1));files.set(p,fn(files.get(p)||''));}};
  return {files,settings,store:new core.FileStore(io,()=>settings,()=>new Date('2026-10-21T01:30:00Z'))};
}
test('Concurrent captures append safely to the same day',async()=>{
  const {store}=memoryStore(); await Promise.all(Array.from({length:12},(_,i)=>store.saveMemo('2026-10-21','记录 '+i)));
  assert.equal((await store.day('2026-10-21')).length,12);
});
test('Period upsert follows stable ids across renames and reports stale edits',async()=>{
  const {store,settings}=memoryStore(); await store.savePeriod('2026-10-21','morning','研究源码','');
  settings.periods[0].name='清晨'; await store.savePeriod('2026-10-21','morning','继续研究','研究源码');
  const [saved]=await store.day('2026-10-21');assert.equal(saved.periodName,'清晨');assert.equal(saved.text,'继续研究');
  await assert.rejects(store.savePeriod('2026-10-21','morning','旧窗口覆盖','研究源码'),/其他位置/);
  assert.equal((await store.day('2026-10-21')).length,1);
});
test('Stale memo edits never recreate deleted entries and a failed transaction does not block later saves',async()=>{
  const {store}=memoryStore(); await store.saveMemo('2026-10-21','原文'); const [record]=await store.day('2026-10-21');
  await assert.rejects(store.saveMemo('2026-10-21','覆盖',{id:record.id,expectedText:'过时文本'}),/其他位置/);
  await assert.rejects(store.saveMemo('2026-10-21','覆盖',{id:'m-missing',expectedText:''}),/其他位置/);
  await store.saveMemo('2026-10-21','新内容');assert.equal((await store.day('2026-10-21')).length,2);
});
