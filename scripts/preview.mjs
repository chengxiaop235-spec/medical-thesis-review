import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_model_connections.sql','utf8'));
const env={YANMO_VAULT_KEY:randomBytes(32).toString('hex'),DB:{prepare(sql){return {bind(...params){const s=db.prepare(sql);return {first:()=>s.get(...params),run:()=>s.run(...params),all:()=>({results:s.all(...params)})}}}}}};
const url=pathToFileURL(resolve('dist/server/index.js'));
let worker=(await import(url.href)).default;
const guest=process.argv.includes('--guest');
const previewPort=guest?8823:8821;
const base='http://127.0.0.1:'+previewPort;
const stopUnauthorized=()=>new Response('Preview only',{status:403});
const server=createServer(async(req,res)=>{
 try{
  const headers=new Headers(req.headers);
  const allow=headers.get('host')==='127.0.0.1:'+previewPort;
  if(guest)headers.delete('oai-authenticated-user-id');
  else headers.set('oai-authenticated-user-id','local-preview');
  const request=new Request(base+req.url,{method:req.method,headers,...(['HEAD','GET'].includes(req.method)?{}:{body:req,duplex:'half'})});
  const out=!allow?stopUnauthorized():await worker.fetch(request,env);
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Local preview error')}
});
server.listen(previewPort,'127.0.0.1',()=>console.log('Local: '+base+'/'));
