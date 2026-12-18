import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,createContext} from 'node:vm';
import {createHash,randomBytes} from 'node:crypto';

const local=readFileSync('docs/local.html','utf8');
const home=readFileSync('docs/index.html','utf8');
const scripts=Array.from(local.matchAll(/<script>\s*([\s\S]*?)<\/script>/gi),x=>x[1]);
assert.equal(scripts.length,5);
assert(local.includes("connect-src 'none'")&&!local.includes('fetch('));
assert(!local.includes('API 密钥'));
assert(home.includes('href="./local.html"')&&home.includes('href="./review.html"'));
const noop=()=>{},elements={},store={};
const state=createContext({
 document:{addEventListener:noop,querySelector:s=>(elements[s]??={innerHTML:'',classList:{remove:noop,toggle:noop},addEventListener:noop,scrollIntoView:noop}),body:{classList:{remove:noop}}},
 window:{addEventListener:noop},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},
 crypto,TextEncoder,TextDecoder,Blob,Response,URL,structuredClone,setTimeout,clearTimeout,
 btoa,atob,queueMicrotask
});
const run=src=>new Script(src,{filename:'LocalEdition.js'}).runInContext(state);
for(const src of scripts)await run(src);
assert(elements['#work'].innerHTML.includes('本章润色'));
assert(elements['#top'].innerHTML.includes('AI 直连版'));
for(const [tab,expected]of [['logic','跨章节核对'],['summary','中心内容提炼'],['flags','问题清单'],['edit','建议修改稿']]){
 run('page="'+tab+'";render(true)');
 assert(elements['#work'].innerHTML.includes(expected),tab);
}
const raw=run('current().items.at(-1).raw');
run('E.review(current().items.at(-1),current(),d);persist();render(true)');
assert.equal(run('current().items.at(-1).raw'),raw);
assert(run('current().items.at(-1).draft.length')>0);
assert(run('M.word(M.restore(M.backup(d)),true).size')>1000);
assert(store['yanmo-local-papers-1']);
console.log('PASS Pages links, standalone initialization, 4 review tabs, local storage, review, backup and Word export');
const online=readFileSync('docs/review.html','utf8').replaceAll('\r\n','\n');
for(const html of [online,home,local]){
 assert(!/chatgpt\.site|signin-with-chatgpt|oai-authenticated-user|<script[^>]+src=/i.test(html));
 for(const [_,content] of html.matchAll(/<script>([\s\S]*?)<\/script>/gi)){
  assert(html.includes("'sha256-"+createHash('sha256').update(content).digest('base64')+"'"));
 }
}
const nodes={},saved={},calls=[],events={};
const onlineContext=createContext({
 document:{addEventListener:noop,querySelector:s=>nodes[s]??={innerHTML:'',classList:{remove:noop,toggle:noop},addEventListener:noop,scrollIntoView:noop},body:{classList:{remove:noop}}},
 window:{addEventListener:(event,cb)=>(events[event]??=[]).push(cb)},localStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v},
 crypto,TextEncoder,TextDecoder,Blob,Response,URL,structuredClone,setTimeout,clearTimeout,btoa,atob,queueMicrotask,AbortController,
 fetch:async(url,options)=>{calls.push([url,JSON.parse(options.body)]);return Response.json({choices:[{message:{content:'{"ok":true}'}}]})}
});
const go=s=>new Script(s,{filename:'DirectEdition.js'}).runInContext(onlineContext);
for(const [,s]of online.matchAll(/<script>([\s\S]*?)<\/script>/gi))await go(s);
assert(nodes['#work'].innerHTML.includes('AI 审阅本段'));
assert.equal(calls.length,0);
const secret=randomBytes(24).toString('hex');
onlineContext.synthetic=secret;
const form=nodes['#aiDlg'];
form.showModal=()=>form.open=true;
form.close=()=>form.open=false;
form.querySelectorAll=()=>[];
const provider=onlineContext.document.querySelector('#aiProvider');
provider.value='deepseek';
await go("Advisor.act('settings','',{})");
assert(form.open&&form.innerHTML.includes('浏览器直连')&&form.innerHTML.includes('通义千问'));
assert.equal(nodes['#aiEndpoint'].value,'https://api.deepseek.com');
nodes['#aiSecret'].value=secret;
provider.value='qwen';provider.onchange();
assert.equal(nodes['#aiSecret'].value,'');
assert.equal(nodes['#aiModel'].value,'qwen-plus');
assert.equal(nodes['#aiEndpoint'].value,'https://dashscope.aliyuncs.com/compatible-mode/v1');
assert.equal(calls.length,0);
provider.value='deepseek';provider.onchange();
nodes['#aiSecret'].value=secret;
await go("Advisor.act('save','',{isConnected:true})");
assert.equal(calls.length,1);
assert.equal(nodes['#aiSecret'].value,'');
assert(!form.open&&nodes['#modelSettings'].title.includes('DeepSeek'));
clearTimeout(go('msgTimer'));
const connected=await go("const directTest=DirectReview.create();directTest('connect',{provider:'deepseek',model:'deepseek-flash',key:synthetic})");
assert.equal(calls[0][0],'https://api.deepseek.com/chat/completions');
assert(!JSON.stringify(calls[0][1]).includes('睡眠'));
assert(!JSON.stringify([connected,saved,nodes]).includes(secret));
events.pagehide.forEach(ev=>ev({}));
assert.equal((await go("directTest('connections')")).connections.length,0);
console.log('PASS bundled AI startup, script hashes, no startup requests, model form, provider change, isolated model test and key disposal');
