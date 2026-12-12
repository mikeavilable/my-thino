'use strict';
const fs=require('node:fs');const path=require('node:path');const zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const modules=['core','home','main'].map(name=>`${JSON.stringify(name)}:function(require,module,exports){\n${fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')}\n}`).join(',\n');
const bundle=`/* My Thino ${manifest.version} — generated from src/, no runtime dependencies except Obsidian. */\n'use strict';\nconst __modules={${modules}};\nconst __cache={};\nfunction __load(id){if(__cache[id])return __cache[id].exports;const module={exports:{}};__cache[id]=module;__modules[id](name=>name.startsWith('./')?__load(name.slice(2)):require(name),module,module.exports);return module.exports;}\nmodule.exports=__load('main');\n`;
const output=path.join(root,'dist',manifest.id);fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'main.js'),bundle,'utf8');
for(const filename of ['manifest.json','styles.css'])fs.copyFileSync(path.join(root,filename),path.join(output,filename));
const table=Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc32(data){let crc=0xffffffff;for(const byte of data)crc=table[(crc^byte)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
const parts=[],central=[];let offset=0;
for(const filename of ['main.js','manifest.json','styles.css']){
  const name=Buffer.from(manifest.id+'/'+filename);const data=fs.readFileSync(path.join(output,filename));const compressed=zlib.deflateRawSync(data);const crc=crc32(data);
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(name.length,26);
  const record=Buffer.alloc(46);record.writeUInt32LE(0x02014b50,0);record.writeUInt16LE(20,4);record.writeUInt16LE(20,6);record.writeUInt16LE(0x800,8);record.writeUInt16LE(8,10);record.writeUInt16LE(33,14);record.writeUInt32LE(crc,16);record.writeUInt32LE(compressed.length,20);record.writeUInt32LE(data.length,24);record.writeUInt16LE(name.length,28);record.writeUInt32LE(offset,42);central.push(record,name);parts.push(header,name,compressed);offset+=header.length+name.length+compressed.length;
}
const centralData=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(3,8);end.writeUInt16LE(3,10);end.writeUInt32LE(centralData.length,12);end.writeUInt32LE(offset,16);
const zip=path.join(root,'dist',`${manifest.id}-${manifest.version}.zip`);fs.writeFileSync(zip,Buffer.concat([...parts,centralData,end]));
console.log(`Built ${manifest.id} ${manifest.version}: dist/${manifest.id}/ + dist/${path.basename(zip)}`);
