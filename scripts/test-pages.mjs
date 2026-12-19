import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,createContext} from 'node:vm';
import {createHash,randomBytes} from 'node:crypto';

const local=readFileSync('docs/local.html','utf8');
const home=readFileSync('docs/index.html','utf8');
const scripts=Array.from(local.matchAll(/<script>\s*([\s\S]*?)<\/script>/gi),x=>x[1]);
assert.equal(scripts.length,9);
assert(local.includes("connect-src 'none'")&&!local.includes('fetch('));
assert(!local.includes('API 密钥'));
assert(home.includes('href="./local.html"')&&home.includes('href="./review.html"'));
assert(home.includes('class="entry" href="./review.html"')&&home.includes('src="./ink-book.webp"'));
assert(!home.includes('<script')&&!home.includes('fetch('));
assert.equal(readFileSync('docs/ink-book.webp').subarray(8,12).toString(),'WEBP');
for(const [,anchor] of home.matchAll(/href="#([^"]+)"/g))assert(home.includes('id="'+anchor+'"'));
for(const key of ['review','local']){
 assert(home.includes('href="./'+key+'.html" download='));
}
for(let n=0;n<4;n++){
 assert(home.includes('for="demo'+n+'"')&&home.includes('id="demo'+n+'"'));
 assert(home.includes('id="example'+n+'"')&&home.includes('#demo'+n+':checked~.paper .e'+n));
}
console.log('PASS homepage artwork, anchors, entry, downloads and four subject previews');
const noop=()=>{},elements={},store={};
const state=createContext({
 document:{addEventListener:noop,querySelector:s=>(elements[s]??={innerHTML:'',classList:{remove:noop,toggle:noop},addEventListener:noop,scrollIntoView:noop}),body:{classList:{remove:noop,toggle:noop,contains:()=>false}}},
 window:{addEventListener:noop},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},
 crypto,TextEncoder,TextDecoder,Blob,Response,URL,structuredClone,setTimeout,clearTimeout,
 btoa,atob,queueMicrotask
});
const run=src=>new Script(src,{filename:'LocalEdition.js'}).runInContext(state);
for(const src of scripts)await run(src);
assert(elements['#work'].innerHTML.includes('本章润色'));
assert(!elements['#top'].innerHTML.includes('href="./"'),'downloaded edition has no website navigation');
state.location={protocol:'https:'};
run('render(true)');
assert(elements['#top'].innerHTML.includes('class="brand" href="./"'));
assert(elements['#top'].innerHTML.includes('AI 直连版'));
for(const [tab,expected]of [['logic','跨章节核对'],['summary','中心内容提炼'],['flags','问题清单'],['edit','建议修改稿']]){
 run('page="'+tab+'";render(true)');
 assert(elements['#work'].innerHTML.includes(expected),tab);
}
// Simulate a search hit near the end of a chapter. Part of the previous card
// remains above it, but switching views should keep the target in focus.
const before=run('JSON.stringify(d)');
const ids=Array.from(run('current().items.map(p=>p.id)'));
assert.equal(ids.length,3);
state.document.querySelector('#dialog').close=noop;
for(const id of ids)state.document.querySelector('#p-'+id).classList.add=noop;
elements['#scroll'].getBoundingClientRect=()=>({top:100,bottom:800});
state.document.querySelector('.reviewBar').getBoundingClientRect=()=>({bottom:170});
state.document.querySelectorAll=sel=>sel==='#work .card'?ids.map((id,i)=>({
 id:'p-'+id,getBoundingClientRect:()=>({top:i*380-460,bottom:i*380-100})
})):[];
const shown=()=>[...elements['#work'].innerHTML.matchAll(/<article class="card surface" id="p-([^"]+)"/g)].map(m=>m[1]);
run('go(current().items[2].id);setMode(true)');
assert.deepEqual(shown(),ids.slice(2));
run('stepParagraph(1)');
assert.deepEqual(shown(),ids.slice(2));
run('stepParagraph(-1)');
assert.deepEqual(shown(),[ids[1]]);
run('filter="pending";render(true)');
assert.deepEqual(shown(),[ids[2]]);
run('filter="done";render(true)');
assert.deepEqual(shown(),[]);
run('resumeReview()');
assert.deepEqual(shown(),[ids[0]]);
assert.equal(JSON.parse(store['yanmo-local-prefs-1']).single,true);
run('setMode(false)');
assert.deepEqual(shown(),ids);
assert.equal(run('JSON.stringify(d)'),before);
console.log('PASS focus, last search hit, filtered navigation, resume and unchanged manuscript');
const raw=run('current().items.at(-1).raw');
run('E.review(current().items.at(-1),current(),d);persist();render(true)');
assert.equal(run('current().items.at(-1).raw'),raw);
assert(run('current().items.at(-1).draft.length')>0);
assert(run('M.word(M.restore(M.backup(d)),true).size')>1000);
assert(store['yanmo-local-papers-1']);
console.log('PASS Pages links, standalone initialization, 4 review tabs, local storage, review, backup and Word export');
const online=readFileSync('docs/review.html','utf8').replaceAll('\r\n','\n');
for(const html of [online,local]){
 assert(html.includes('data:image/webp;base64,'+readFileSync('web/landscape.webp').toString('base64')));
 assert(html.includes('class="reviewBar"')&&html.includes('单段专注模式'));
}
for(const html of [online,home,local]){
 assert(!/chatgpt\.site|signin-with-chatgpt|oai-authenticated-user|<script[^>]+src=/i.test(html));
 for(const [_,content] of html.matchAll(/<script>([\s\S]*?)<\/script>/gi)){
  assert(html.includes("'sha256-"+createHash('sha256').update(content).digest('base64')+"'"));
 }
}
const nodes={},saved={},calls=[],events={};
const onlineContext=createContext({
 document:{addEventListener:noop,querySelector:s=>nodes[s]??={innerHTML:'',classList:{remove:noop,toggle:noop},addEventListener:noop,scrollIntoView:noop},body:{classList:{remove:noop,toggle:noop,contains:()=>false}}},
 window:{addEventListener:(event,cb)=>(events[event]??=[]).push(cb)},localStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v},
 crypto,TextEncoder,TextDecoder,Blob,Response,URL,structuredClone,setTimeout,clearTimeout,btoa,atob,queueMicrotask,AbortController,
 fetch:async(url,options)=>{calls.push([url,JSON.parse(options.body)]);return Response.json({choices:[{message:{content:'{"ok":true}'}}]})}
});
const go=s=>new Script(s,{filename:'DirectEdition.js'}).runInContext(onlineContext);
for(const [,s]of online.matchAll(/<script>([\s\S]*?)<\/script>/gi))await go(s);
assert(nodes['#work'].innerHTML.includes('AI 审阅本段'));
onlineContext.location={protocol:'https:',origin:'https://yanmo-med.pages.dev'};
go('render(true)');
assert(nodes['#top'].innerHTML.includes('class="brand" href="./"'));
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
assert(!JSON.stringify(calls[0][1]).includes('树冠'));
assert(!JSON.stringify([connected,saved,nodes]).includes(secret));
const select=onlineContext.document.querySelector;
const runBtn={disabled:true};
form.querySelector=s=>s.includes('ai-run')?runBtn:null;
const showModal=form.showModal;
form.showModal=()=>{
 const selected=form.innerHTML.match(/<select id="useModel"><option value="([^"]+)"/);
 if(selected)select('#useModel').value=selected[1];
 showModal();
};
select('#aiCap').value='32000';select('#aiGoal').value='请核对研究对象';
const target=go('current().items.at(-1).id'),source=go('current().items.at(-1).raw');
select('#p-'+target).classList.add=noop;
const captured=[],prompts=[];
const root=select('#dialog');root.showModal=()=>root.open=true;root.close=()=>root.open=false;root.querySelector=()=>null;
go("handle('guides',current().items.at(-1).id,{})");
assert(root.innerHTML.includes('Nature Polish')&&root.innerHTML.includes('末段')&&root.innerHTML.includes('引言'));
go("handle('profile','',{})");assert(root.innerHTML.includes('人文与规范论证')&&root.innerHTML.includes('其他学科'));
go("handle('close','',{});current().guide='关注绿化与观察范围';render(true)");

onlineContext.fetch=async(url,o)=>{
 const req=JSON.parse(o.body);
 assert.equal(url,'https://api.deepseek.com/chat/completions');
 const work=JSON.parse(req.messages[1].content);
 captured.push(work);prompts.push(req.messages[0].content);
 const refs=[{n:work.source[0].n,quote:work.source[0].t.slice(0,8)}];
 const output=work.chapter?{overview:['本章作用','论证与衔接','优先改进'].map(label=>({label,text:label+'的建议',refs})),issues:[{cat:'结构',level:'提醒',label:'调整段落顺序',detail:'将比较范围前置。',refs}]}:work.targets.length?{paragraphs:work.targets.map(n=>({n,analysis:{role:'提出问题',diagnosis:'表达较长',action:'保留观察边界'},draft:work.source.find(r=>r.n===n).t+'（示例修改）',notes:[{tag:'示例理由',detail:'核对全文后保留研究设计'}],refs,issues:[]}))}:
 {overview:[{label:'中心论点',text:'示例研究主线',refs}],issues:[{cat:'设计',level:'重点',label:'请核对研究设计',detail:'确认各章节的设计是否一致。',refs}]};
 return Response.json({choices:[{message:{content:JSON.stringify(output)}}]});
};
async function testRun(task,expected=1){
 const before=captured.length;
 onlineContext.testTarget=target;
 await go("Advisor.act('"+task+"',testTarget,{})");
 assert(form.open&&form.innerHTML.includes('已核对发送范围'));
 assert(nodes['#docPreview'].innerHTML.includes('树冠覆盖'));
 assert(nodes['#hostLabel'].textContent.includes('api.deepseek.com'));
 assert(runBtn.disabled);
 runBtn.onclick();assert.equal(captured.length,before);
 nodes['#aiConsent'].checked=true;nodes['#aiConsent'].onchange();
 assert(!runBtn.disabled);runBtn.onclick();
 for(let i=0;i<100&&go('Advisor.busy()');i++)await new Promise(r=>setImmediate(r));
 if(form.open)throw Error(form.innerHTML.replace(/<[^>]+>/g,'').slice(0,400));
 assert.equal(captured.length,before+expected);
 assert.equal(captured.at(-1).source.length,go('E.all(d).length'));
 assert.equal(captured.at(-1).authorRequest,'请核对研究对象');
 clearTimeout(go('msgTimer'));
}
await testRun('one');
assert.equal(go('current().items.at(-1).raw'),source);
assert.equal(go('current().items.at(-1).draft'),source+'（示例修改）');
assert.equal(go('current().items.at(-1).status'),'ready');
assert.equal(go('current().items.at(-1).ai.refs[0].id'),go('E.all(d)[0].p.id'));
assert(nodes['#work'].innerHTML.includes('核对全文后保留研究设计'));
assert(!JSON.stringify(saved).includes(secret));
assert(nodes['#work'].innerHTML.includes('保留观察边界'));
assert.equal(captured.at(-1).settings.domain,'science');
assert(captured.at(-1).paragraphGuides[0].task.includes('末段'));
assert(captured.at(-1).paragraphGuides[0].chapterRequest.includes('绿化'));
assert(prompts.at(-1).includes('Nature Polish')&&prompts.at(-1).includes('【引言】'));
assert(!prompts.at(-1).includes('临床'));
const prior=go('current().items.at(-1).draft');
await testRun('section');
assert(captured.at(-1).chapter.kind==='intro'&&prompts.at(-1).includes('只分析'));
assert.equal(go('current().items.at(-1).draft'),prior);
assert(nodes['#work'].innerHTML.includes('优先改进的建议'));
assert(go("E.issues(d).some(x=>x.label==='调整段落顺序')"));
select('#aiChapters').checked=true;
await testRun('chapter',2);
assert.equal(captured.at(-2).targets.length,2);
assert.equal(go('current().items.filter(p=>p.ai?.analysis).length'),3);
const restored=go('M.restore(M.backup(d))');
assert.equal(restored.sections[3].guide,'关注绿化与观察范围');
assert.equal(restored.sections[3].items[0].ai.analysis.role,'提出问题');
assert(restored.sections[3].analysis.overview.length===3);
assert.equal(restored.sections[3].analysis.stamp,go('E.stamp(M.restore(M.backup(d)))'));
const reportText=new TextDecoder().decode(await go('M.word(d,true).arrayBuffer()'));
assert(reportText.includes('优先改进的建议')&&reportText.includes('保留观察边界'));
const cleanText=new TextDecoder().decode(await go('M.word(d,false).arrayBuffer()'));
assert(!cleanText.includes('优先改进的建议')&&!cleanText.includes('保留观察边界'));
go("d.style='standard';cache=null;render(true)");
assert(nodes['#work'].innerHTML.includes('请复核本章分析'));

await testRun('logic');
assert.equal(go('page'),'logic');
assert.equal(go('d.aiReport.overview[0].text'),'示例研究主线');
assert.equal(go('d.aiReport.issues[0].label'),'请核对研究设计');
assert(nodes['#work'].innerHTML.includes('示例研究主线'));
assert(nodes['#work'].innerHTML.includes('请核对研究设计'));
go("page='summary';render(true)");
assert(nodes['#work'].innerHTML.includes('示例研究主线'));
assert(!JSON.stringify([saved,nodes]).includes(secret));
assert(go('M.word(M.restore(M.backup(d)),true).size')>1000);
assert(!prompts.at(-1).includes('Nature Polish'));
assert(prompts.at(-1).includes('基础校润'));
go("d.style='nature';cache=null;render(true)");
select('#aiChapters').checked=true;
const wholeReports=go("d.sections.filter(s=>s.items.length && s.kind!=='refs').length");
const wholeCalls=go("Math.ceil(E.all(d).filter(({p})=>!p.ai&&!E.done(p)).length/5)");
await testRun('whole',wholeCalls+wholeReports);
assert.equal(go("d.sections.filter(s=>s.analysis).length"),wholeReports);
assert.equal(go('d.sections[0].items[0].status'),'adopted');
assert(!JSON.stringify(saved).includes(secret));
console.log('PASS prompt preview, explicit consent, chapter and paragraph analysis, all scopes, issues, exports and old report warnings');
events.pagehide.forEach(ev=>ev({}));
assert.equal((await go("directTest('connections')")).connections.length,0);
console.log('PASS bundled AI startup, script hashes, no startup requests, model form, provider change, isolated model test and key disposal');
