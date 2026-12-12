'use strict';
const http=require('node:http');const fs=require('node:fs/promises');const path=require('node:path');
const root=path.resolve(__dirname,'..');
const allowed=new Set(['/preview.html','/styles.css','/preview/preview.css','/preview/preview.js','/src/core.js','/src/home.js']);
const port=Number(process.env.PORT||4173);
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');let pathname=url.pathname==='/'?'/preview.html':url.pathname;
  if(!allowed.has(pathname)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end('Not found');return;}
  try{const data=await fs.readFile(path.join(root,pathname.slice(1)));const ext=path.extname(pathname);res.writeHead(200,{'Content-Type':ext==='.html'?'text/html; charset=utf-8':ext==='.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`My Thino preview: http://127.0.0.1:${port}`));
