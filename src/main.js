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
