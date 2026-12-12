const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const C=require('../src/core');
class TFile {constructor(path,text=''){this.path=path;this.text=text;this.stat={mtime:Date.now(),size:text.length};this.parent={path:path.slice(0,path.lastIndexOf('/'))};}}
function setup(bundled=false){
  class Plugin {
    constructor(app){this.app=app;this.commands=new Map();}
    async loadData(){return null;} async saveData(data){this.saved=C.clone(data);}
    addCommand(command){this.commands.set(command.id,command);} removeCommand(id){this.commands.delete(id);}
    registerView(id,callback){this.view={id,callback};} addRibbonIcon(){} addSettingTab(){} registerEvent(){} register(){}
  }
  const files=new Map([['日记/既有内容.md',new TFile('日记/既有内容.md','保留这份笔记')]]);
  const vault={getAbstractFileByPath:p=>files.get(p),getMarkdownFiles:()=>[...files.values()].filter(f=>f instanceof TFile),
    createFolder:async p=>{files.set(p,{path:p});},read:async f=>f.text,create:async(p,t)=>{if(files.has(p))throw new Error('exists');const f=new TFile(p,t);files.set(p,f);return f;},
    process:async(f,fn)=>{f.text=fn(f.text);f.stat={mtime:f.stat.mtime+1,size:f.text.length};return f.text;},on:()=>({})};
  const context={module:{exports:{}},require:id=>id==='obsidian'?{Plugin,ItemView:class{},Modal:class{},PluginSettingTab:class{},Notice:class{},MarkdownRenderer:{},Component:class{},TFile}:require(path.join(__dirname,'..','src',id)),console,window:globalThis};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',bundled?'dist/my-thino':'src','main.js'),'utf8'),context);
  const plugin=new context.module.exports({vault,workspace:{onLayoutReady:()=>{}}});return {plugin,files};
}
test('Plugin registers view and commands; first capture writes only its configured folder',async()=>{
  const {plugin,files}=setup();await plugin.onload();assert.equal(plugin.view.id,'my-thino-home');assert.equal(plugin.commands.size,5);
  await plugin.store.saveMemo('2026-10-21','真实的录入');assert.ok(files.has('My Thino/Daily/2026-10-21.md'));
  assert.equal(files.get('日记/既有内容.md').text,'保留这份笔记');assert.equal((await plugin.store.day('2026-10-21'))[0].text,'真实的录入');
});
test('Saving settings updates dynamic commands without changing their stable ids',async()=>{
  const {plugin}=setup();await plugin.onload();const settings=C.clone(plugin.settings);settings.actions[0].name='快速思考';
  await plugin.host(plugin).saveSettings(settings);assert.equal(plugin.commands.get('capture-idea').name,'快捷录入：快速思考');assert.equal(plugin.commands.size,5);
  settings.actions.splice(0,1);await plugin.host(plugin).saveSettings(settings);assert.equal(plugin.commands.has('capture-idea'),false);assert.equal(plugin.commands.has('capture-work'),true);
});
test('Packaged CommonJS loads with Obsidian as its only external dependency',async()=>{
  const {plugin}=setup(true);await plugin.onload();assert.equal(plugin.commands.has('open-home'),true);await plugin.store.saveMemo('2026-10-21','打包后录入');assert.equal((await plugin.store.day('2026-10-21'))[0].text,'打包后录入');
});
