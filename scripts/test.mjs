// Model APIs are simulated. This test never uses a real API key or request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const K=require('../web/ai-core.js'),E=globalThis.Engine=require('../web/engine.js'),M=require('../web/documents.js');
const DirectReview=require('../web/llm.js');
const read=name=>readFileSync(name,'utf8');
const secret=randomBytes(30).toString('hex');
const main=DirectReview.create(),other=DirectReview.create();
let calls=[],code=200,reply={ok:true};
globalThis.fetch=async(url,options)=>{
 const body=JSON.parse(options.body),headers=new Headers(options.headers);
 assert.equal(options.credentials,"omit");assert.equal(options.mode,"cors");assert.equal(options.referrerPolicy,"no-referrer");calls.push({url,body,headers,redirect:options.redirect});
 if(code!==200)return new Response('Upstream failure '+secret,{status:code});
 const text=JSON.stringify(reply);
 const message=url.endsWith('/responses')?{output:[{type:'message',content:[{type:'output_text',text}]}]}:
  url.endsWith('/messages')?{content:[{type:'text',text}]}:
  url.endsWith(':generateContent')?{candidates:[{content:{parts:[{text}]}}]}:
  {choices:[{message:{content:text}}]};
 return Response.json({...message,usage:{total_tokens:51}});
};
async function api(route,body,status=200){
 let result,err;
 try{result=await main(route,body)}catch(e){err=e}
 if(status===200){
  if(err)throw err;
  assert(!JSON.stringify(result).includes(secret));
  return result;
 }
 assert.equal(err?.status,status,route+' '+String(err?.message||''));
 assert(!String(err.message).includes(secret));
}
for(const endpoint of ['http://proxy.com/v1','https://127.0.0.1','https://[::1]/','https://user@api.example.org','https://proxy.com/v1?key=test','https://a.local/path','https://a.com:8443/v1','https://other.com/compatible-mode/v1']){
 const provider=endpoint.includes('other')?'qwen':'compatible';
 await api('connect',{provider,model:'test',endpoint,key:secret},400);
}
assert.equal(calls.length,0);
const registry={};
for(const [provider,profile]of Object.entries(K.providers)){
 const endpoint=profile.base||'https://api.example.org/v1/chat/completions';
 const conf={provider,endpoint,model:profile.models[0]||'custom/llm-v1',key:secret};
 const x=await api('connect',conf);const req=calls.at(-1);
 assert.equal(req.redirect,'error');
 assert.equal(req.headers.get('authorization')||req.headers.get('x-api-key')||req.headers.get('x-goog-api-key'),['messages','gemini'].includes(profile.protocol)?secret:'Bearer '+secret);
 assert(req.url.startsWith(profile.base||'https://api.example.org/v1/'));
 assert(!req.url.includes('chat/completions/chat/completions'));
 assert(!JSON.stringify(req.body).includes(secret));assert(!JSON.stringify(req.body).includes('source'));
 if(provider==='deepseek'){assert.equal(req.body.thinking.type,'disabled');assert.equal(req.body.response_format.type,'json_object')}
 if(provider==='qwen')assert.equal(req.body.enable_thinking,false);
 if(provider==='openai')assert.equal(req.body.store,false);
 registry[provider]=x.connection.id;assert.equal(x.total,51);
 await api('test',{id:x.connection.id});
}
const id=registry.deepseek;
assert.equal((await main('connections')).connections.length,Object.keys(K.providers).length);
assert.deepEqual((await other('connections')).connections,[]);
await assert.rejects(other('test',{id}),/没有这个模型/);
const preBad=calls.length;
await api('connect',{provider:'deepseek',key:'x',model:'deepseek-flash'},400);
assert.equal(calls.length,preBad);
await api('disconnect',{id:registry.compatible});
await api('test',{id:registry.compatible},400);
for(const n of [301,401,403,429,500]){code=n;await api('test',{id},n===429?429:502)}
code=200;reply={ok:true,leak:secret};await api('test',{id},502);
console.log('PASS per-page credentials, 10 API configurations, no-cookie mode, redirect refusal, redaction and error handling');

const d=E.create('模拟论文');
d.sections[0].items=[E.para('术后恢复的观察性研究')];
d.sections[1].items=[E.para('共有118例患者纳入研究。')];
d.sections[4].items=[E.para('研究共纳入120例患者。')];
d.sections[5].items=[E.para('两组恢复时间差异无统计学意义。')];
d.sections[7].items=[E.para('尚需扩大样本验证。')];
d.sections[7].items[0].status='kept';
const client=read('web/ai.js').replace('return {init,act,settingButton','return {collect,merge,launch,init,act,settingButton')+'\nAdvisor';
const ctx={AIKit:K,DirectReview,E,d,structuredClone,cache:null};
const advisor=vm.runInNewContext(client,ctx);
const data=advisor.collect('whole');
const {source,targets}=data;data.kind='whole';data.terms=['患者'];
assert.equal(source.length,5);assert.equal(targets.length,4);
const direct=K.plan(source,targets,32000);
assert(!direct.layered);assert.equal(direct.finalCalls,1);
const work=K.context(source,[2,3],direct,[]);
const review=(w,status=200)=>api('review',{id,task:'review',work:w},status);
await review({...work,targets:[2,2]},400);
reply={paragraphs:[]};await review(work,422);
reply={paragraphs:[{n:2,draft:'无依据',notes:[]},{n:3,draft:'无依据',notes:[]}]};await review(work,422);
assert.equal(d.sections[4].items[0].draft,'');
const refs=[{n:2,quote:'118例患者'},{n:3,quote:'120例患者'}];
const issue={level:'重点',cat:'样本量',label:'例数不一致',detail:'请核实两个分析集的分母。',refs};
const notes=[{tag:'表达',detail:'精简“共有”，保留原数值。'}];
reply={paragraphs:[{n:3,draft:'研究共纳入130例患者。',notes},{n:2,draft:'纳入118例患者。',notes,refs:[...refs,{n:4,quote:'不存在的引用'}],issues:[issue]}]};
const r=await review(work);
assert.deepEqual(JSON.parse(calls.at(-1).body.messages[1].content).source,JSON.parse(JSON.stringify(source)));
const stage={time:Date.now(),model:'test',stamp:E.stamp(d),mode:'全文直读'};
advisor.merge(r.result,data,stage);
const a=d.sections[1].items[0],b=d.sections[4].items[0];
assert.equal(a.raw,'共有118例患者纳入研究。');assert.equal(a.draft,'纳入118例患者。');assert.equal(a.history.length,1);
assert.equal(a.ai.refs.length,2);assert.equal(E.out(a),a.raw);assert.equal(b.draft,b.raw);assert(b.ai.held.includes('130'));
assert.equal(E.stamp(d),stage.stamp);assert.equal(advisor.collect('whole').targets.length,2);
assert.equal(advisor.collect('whole','',true,true).source[1].t,a.draft);
reply={overview:[{label:'中心论点',text:'须明确分析对象',refs}],issues:[issue,{...issue,label:'未找到原句',refs:[{n:4,quote:'不存在的引用'}]}]};
const logic=await api('review',{id:registry.qwen,task:'logic',work:{source}});
advisor.merge(logic.result,{...data,kind:'logic'},stage);
assert.equal(d.aiReport.overview[0].refs.length,2);
const unlocated=E.issues(d).find(x=>x.label==='未找到原句');assert(unlocated.detail.includes('人工查证'));assert.equal(unlocated.refs.length,0);
advisor.merge(logic.result,{...data,kind:'logic'},stage);assert.equal(d.aiArchive.length,1);
const copy=M.restore(M.backup(d));assert.equal(copy.aiReport.issues[0].refs.length,2);
assert.equal(copy.sections[4].items[0].ai.held,b.ai.held);assert(!M.backup(copy).includes(secret));assert(M.word(copy,true).size>1000);
a.status='adopted';assert(E.fromAI(d).every(x=>x.stale));
for(const [raw,changed] of [['5 mg','5 g'],['12 μmol/L','12 mmol/L'],['P>0.05','P<0.05'],['无统计学意义','有统计学意义'],['使用MRI','使用CT'],['术后恢复','术后康复']])assert(K.caution(raw,changed,['术后恢复']));
console.log('PASS full context, numbered targets, held drafts, evidence links, issues, stale reporting, accepted-text protection and backup');

const long=Array.from({length:155},(_,i)=>({n:i+1,k:i?'results':'title',t:'段落'+i+' 主要结局为观察终点。'.repeat(120)}));
const plan=K.plan(long,long.slice(3,12),8000);
assert(plan.layered&&plan.reductions>0&&plan.finalCalls>1);
assert.equal(plan.pieces.flat().map(r=>r.t).join(''),long.map(r=>r.t).join(''));
for(const piece of plan.pieces)assert(K.size(piece)<=8000);
const context=K.context(long,[5],plan,['全文证据摘要']);
assert(context.source.some(x=>x.n===5));assert(context.source.some(x=>x.n===1));assert(K.size(context)<=8000);
reply={digest:'[5] 主要结局为观察终点。'};
for(const task of ['map','reduce']){
 const work=task==='map'?{source:plan.pieces[0]}:{summary:[reply.digest,reply.digest]};
 const out=await api('review',{id,task,work:{...work,maxChars:800}});assert.equal(out.result.digest,reply.digest);
}
const giant=[{n:1,t:'A'.repeat(9000)}];assert(K.context(giant,[],K.plan(giant,[],8000,true),['摘要']).source.length>0);
assert.throws(()=>K.plan(giant,giant,8000));
console.log('PASS hierarchical context, source coverage, target prioritization, map and reduce responses, oversized input');
await main('reset');
assert.equal((await main('connections')).connections.length,0);
await assert.rejects(main('test',{id}),/没有这个模型/);
