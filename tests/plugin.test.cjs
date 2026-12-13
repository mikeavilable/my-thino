const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const C = require('../src/core');

class TFile {
  constructor(p, text = '', mtime = Date.now()) {
    this.path = p;
    this.basename = p.split('/').pop().replace(/\.md$/i, '');
    this.text = text;
    this.stat = { mtime, size: text.length };
    this.parent = { path: p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '/' };
  }
}

function setup(bundled = false, extraFiles = []) {
  class Plugin {
    constructor(app) { this.app = app; this.commands = new Map(); }
    async loadData() { return null; }
    async saveData(data) { this.saved = C.clone(data); }
    addCommand(command) { this.commands.set(command.id, command); }
    removeCommand(id) { this.commands.delete(id); }
    registerView(id, callback) { this.view = { id, callback }; }
    addRibbonIcon() {}
    addSettingTab() {}
    registerEvent() {}
    register() {}
  }
  const files = new Map([
    ['日记/既有内容.md', new TFile('日记/既有内容.md', '保留这份笔记', 1000)],
    ...extraFiles.map(([p, t, mtime]) => [p, new TFile(p, t, mtime || 2000)])
  ]);
  const vault = {
    getAbstractFileByPath: p => files.get(p),
    getMarkdownFiles: () => [...files.values()].filter(f => f instanceof TFile),
    createFolder: async p => { files.set(p, { path: p }); },
    read: async f => f.text,
    create: async (p, t) => {
      if (files.has(p)) throw new Error('exists');
      const f = new TFile(p, t);
      files.set(p, f);
      return f;
    },
    process: async (f, fn) => {
      f.text = fn(f.text);
      f.stat = { mtime: f.stat.mtime + 1, size: f.text.length };
      return f.text;
    },
    on: () => ({})
  };
  const metadataCache = {
    fileToLinktext: f => f.basename,
    getFileCache: f => ({
      headings: f.text.split('\n').filter(l => /^#{1,6} /.test(l)).map(l => ({ level: l.match(/^#+/)[0].length, heading: l.replace(/^#+\s+/, '') }))
    }),
    getFirstLinkpathDest: link => [...files.values()].find(f => f instanceof TFile && f.basename === link) || null,
    getTags: () => ({ '#想法': 5, '#工作': 3 })
  };
  const obsidianMock = {
    Plugin,
    ItemView: class {},
    Modal: class {},
    PluginSettingTab: class {},
    Notice: class {},
    MarkdownRenderer: {},
    Component: class {},
    TFile,
    Keymap: { isModEvent: () => false },
    prepareFuzzySearch: q => text => {
      const idx = text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase());
      return idx >= 0 ? { score: 100 - idx, matches: [[idx, idx + q.length]] } : null;
    }
  };
  const context = {
    module: { exports: {} },
    require: id => (id === 'obsidian' ? obsidianMock : require(path.join(__dirname, '..', 'src', id))),
    console,
    window: globalThis
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', bundled ? 'dist/my-thino' : 'src', 'main.js'), 'utf8'), context);
  const plugin = new context.module.exports({ vault, metadataCache, workspace: { onLayoutReady: () => {} } });
  return { plugin, files };
}

test('Plugin registers view and commands; first capture writes only its configured folder', async () => {
  const { plugin, files } = setup();
  await plugin.onload();
  assert.equal(plugin.view.id, 'my-thino-home');
  assert.equal(plugin.commands.size, 5);
  await plugin.store.saveMemo('2026-10-21', '真实的录入');
  assert.ok(files.has('My Thino/Daily/2026-10-21.md'));
  assert.equal(files.get('日记/既有内容.md').text, '保留这份笔记');
  assert.equal((await plugin.store.day('2026-10-21'))[0].text, '真实的录入');
});

test('Plugin discovers weekday-formatted daily notes and provides wikilink/heading/tag suggestions', async () => {
  const { plugin } = setup(false, [
    ['98工具箱/日记/Daily/2026-12-10 周四.md', '#### 做的事情\n- [ ] 读书\n- 上午：看电影\n\n#### Meme\n- 09:15 历史记录\n', 5000],
    ['00闪念笔记/再飞行.md', '# 再飞行\n\n## 观后感\n很棒的电影', 6000]
  ]);
  await plugin.onload();
  const next = C.clone(plugin.settings);
  next.dailyFolder = '98工具箱/日记/Daily';
  await plugin.host(plugin).saveSettings(next);
  const all = await plugin.store.all('2026-12-10');
  assert.equal(all.entries.filter(e => e.kind === 'memo').length, 1);
  assert.equal(all.entries.find(e => e.kind === 'period')?.text, '看电影');
  assert.equal(all.selectedTasks.length, 1);

  const recent = plugin.host(plugin).suggestNotes('');
  assert.equal(recent[0].title, '再飞行');
  const matched = plugin.host(plugin).suggestNotes('再');
  assert.equal(matched[0].title, '再飞行');
  assert.equal(matched[0].folder, '00闪念笔记/');
  const headings = plugin.host(plugin).suggestHeadings('再飞行', '观');
  assert.equal(headings[0].insert, '再飞行#观后感');
  const tags = plugin.host(plugin).suggestTags('想');
  assert.equal(tags[0].title, '#想法');
});

test('Saving settings updates dynamic commands without changing their stable ids', async () => {
  const { plugin } = setup();
  await plugin.onload();
  const settings = C.clone(plugin.settings);
  settings.actions[0].name = '快速思考';
  await plugin.host(plugin).saveSettings(settings);
  assert.equal(plugin.commands.get('capture-idea').name, '快捷录入：快速思考');
  assert.equal(plugin.commands.size, 5);
  settings.actions.splice(0, 1);
  await plugin.host(plugin).saveSettings(settings);
  assert.equal(plugin.commands.has('capture-idea'), false);
  assert.equal(plugin.commands.has('capture-work'), true);
});

test('Packaged CommonJS loads with Obsidian as its only external dependency', async () => {
  const { plugin } = setup(true);
  await plugin.onload();
  assert.equal(plugin.commands.has('open-home'), true);
  await plugin.store.saveMemo('2026-10-21', '打包后录入');
  assert.equal((await plugin.store.day('2026-10-21'))[0].text, '打包后录入');
});
