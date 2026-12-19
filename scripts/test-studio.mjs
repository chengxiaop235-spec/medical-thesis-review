// Deterministic regression checks. No credentials, network or sample files are required.
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const calls=[];
const state=createContext({crypto,TextEncoder,TextDecoder,Response,URL,Blob,setTimeout,clearTimeout,structuredClone,AbortController,
 fetch:async(url,init)=>{
  const body=JSON.parse(init.body),job=JSON.parse(body.messages[1].content);
  calls.push({url,job,system:body.messages[0].content});
  const refs=[{n:1,quote:'文章内容'}];
  const result=job.mission?{overview:Array.from({length:5},(_,i)=>({label:'概览 '+i,text:'核查组别、数字及材料出处。',refs})),issues:[],draft:'新建议'}:{ok:true};
  return Response.json({choices:[{message:{content:JSON.stringify(result)}}],usage:{total_tokens:150,prompt_tokens:100,completion_tokens:50}});
 }
});
const run=(s,file='tests')=>runInContext(s,state,{filename:file});
for(const name of ['scholar','engine','documents','lab','usage','ai-core','llm']){
 run(readFileSync('web/'+name+'.js','utf8'),name+'.js');
}
const [E,M,L,U,D]=run('[Engine,Manuscript,Lab,Usage,DirectReview]');
let seed=45;
const pick=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
const sample=()=>Array.from({length:pick(68)},()=>['abc','树','温度','，','B','。','? ','🌿','21','%','·','n'][pick(12)]).join('');
for(let i=0;i<200;i++){
 const a=sample(),b=sample();
 for(const parts of [L.diff(a,b),L.sentenceDiff(a,b)]){
  assert.equal(L.combine(parts,()=>true),b);
  assert.equal(L.combine(parts,()=>false),a);
 }
}
const parts=L.sentenceDiff('树木遮阴。温度很低。','树木提供遮阴。温度较低。');
assert.equal(L.combine(parts,i=>i===0),'树木提供遮阴。温度很低。');
assert.equal(L.diff('甲'.repeat(3000),'乙'.repeat(3000)).length,1);
console.log('PASS sentence and change selection, Unicode, bounded fallback, 400 paired round trips');
const doc=M.parse(['标题','不同街道的步行特征','摘要','有效问卷为486份，树木遮阴与步行时间相关[1,3]。','方法','本文分析问卷和访谈[2]。','结果','有效问卷为468份。','结论','树木遮阴导致步行时间变化。','参考文献','[1] A. doi:10.1010/duplicate','[2] B. DOI:10.1010/Duplicate','[4] C.'],'稿一');
const issues=E.issues(doc);
for(const label of ['有效问卷','因果强度','DOI','未找到编号 [3]','未匹配到 [4]','首次引用次序'])assert(issues.some(x=>x.label.includes(label)),label);
const conflict=issues.find(x=>x.label.includes('有效问卷'));
assert.equal(conflict.refs.length,2);
doc.checks[conflict.id]=true;
assert(E.issues(doc).some(x=>x.id===conflict.id&&x.done));
const alt=M.restore(M.backup(doc));
alt.sections.find(x=>x.kind==='results').items[0].raw='有效问卷为486份。';
assert(!L.checks(alt).some(x=>x.label.includes('有效问卷')));
assert.equal(L.compare(doc,alt).length,1);
assert.equal(L.compare(doc,alt)[0].kind,'改写');
assert.equal(L.quality(doc,issues).length,5);
assert.equal(L.path(doc,issues).length,7);
assert.equal(L.path(doc,issues)[3].ref.s.kind,'methods');
console.log('PASS scope checks, paired anchors, reference numbering, DOI, issue resolution, quality, versions, logic nodes');
const example=E.academicExample(),sigs=L.fingerprints(example);
const stamp=E.stamp(example);
for(const {p}of E.all(example))p.ai={signature:sigs.get(p.id),stamp,time:1,model:'mock',mode:'test'};
assert.equal(L.delta(example).length,0);
const intro=example.sections.find(s=>s.kind==='intro');
intro.items[1].raw+='本文讨论树冠。';
const delta=L.delta(example);
assert(delta.some(r=>r.p===intro.items[1])&&delta.some(r=>r.p===intro.items[0]));
assert(delta.length<E.all(example).length&&!delta.some(r=>E.done(r.p)));
assert.equal(L.delta(M.restore(M.backup(example))).length,delta.length);
example.consults=[{time:1,stamp,model:'mock',mode:'段落追问',mission:'ask',target:intro.items[1].id,question:'请查证',draft:'新建议',overview:[{label:'测试',text:'已作答',refs:[]}],issues:[]}];
intro.items[0].sourceRaw='保留 Word 原始锚点';
const restored=M.restore(M.backup(example));
assert.equal(restored.consults[0].draft,'新建议');
assert.equal(restored.sections.find(x=>x.kind==='intro').items[0].sourceRaw,'保留 Word 原始锚点');
for(const [key,label]of Object.entries(E.scholar.styles)){
 const p=E.scholar.prompt({style:key},['methods']);
 assert(p.includes(label),key);
 assert.equal(E.scholar.style({style:key}),key);
}
console.log('PASS incremental dependencies, confirmed-text exclusion, backup migration, styles and Q&A persistence');
const api=D.create(),mockKey='test-only-in-memory-000';
const {connection}=await api('connect',{provider:'deepseek',model:'deepseek-flash',endpoint:'https://api.deepseek.com',key:mockKey});
const id=connection.id;
for(const mission of ['journal','master','phd','defense','quality','ask','reason','wording','second','synthesis']){
 const work={source:[{n:1,t:'文章内容示意。'}],targets:mission==='ask'?[1]:[],mission};
 const out=await api('review',{id,task:'consult',work});
 assert.equal(out.total,150);assert.equal(out.result.overview.length,5);
 assert.equal(!!out.result.draft,mission==='ask');
}
assert.equal(U.stats().total,1650);
assert(!JSON.stringify([U.stats(),calls]).includes(mockKey));
assert(!JSON.stringify(U.stats()).includes('文章内容'));
U.set(connection.model,1,2,.00001);
await assert.rejects(api('test',{id}),/超过本页预算/);
assert.equal(calls.length,11);
console.log('PASS simulated expert roles, source-bound Q&A, provider usage and budget gate before fetch');
