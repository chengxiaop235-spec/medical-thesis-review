// Local static preview. No proxy, database, authentication or file uploads.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const pages=new Map([
 ['/','index.html'],['/index.html','index.html'],
 ['/review','review.html'],['/review.html','review.html'],
 ['/local','local.html'],['/local.html','local.html'],
 ['/ink-book.webp','ink-book.webp'],['/mark.svg','mark.svg'],['/lucide-license.txt','lucide-license.txt']
]);
const host='127.0.0.1',port=8825,base='http://'+host+':'+port;
const server=createServer((req,res)=>{
 if(req.headers.host!==host+':'+port||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return}
 const path=req.url.split('?')[0],file=pages.get(path);
 if(!file){res.writeHead(404);res.end('Not found');return}
 try{
  const bytes=readFileSync('docs/'+file);
  const type=file.endsWith('.html')?'text/html':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.webp')?'image/webp':'text/plain';
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(500);res.end('Run node scripts/build-pages.mjs first')}
});
server.listen(port,host,()=>console.log('Local: '+base+'/'));
