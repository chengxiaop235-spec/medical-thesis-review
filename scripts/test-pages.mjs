import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,createContext} from 'node:vm';

const local=readFileSync('docs/local.html','utf8');
const home=readFileSync('docs/index.html','utf8');
const scripts=Array.from(local.matchAll(/<script>\s*([\s\S]*?)<\/script>/gi),x=>x[1]);
assert.equal(scripts.length,5);
assert(local.includes("connect-src 'none'")&&!local.includes('fetch('));
assert(!local.includes('API 密钥'));
assert(home.includes('href="./local.html"')&&home.includes('https://medical-thesis-review.syrupytulip30.chatgpt.site/'));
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
assert(elements['#top'].innerHTML.includes('在线 AI 版'));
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
