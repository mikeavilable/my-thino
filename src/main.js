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
