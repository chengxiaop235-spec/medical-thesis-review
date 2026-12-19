"use strict";
// Deterministic checks and comparisons. They never replace a claim or citation.
const Lab=(()=>{
 const E=typeof Engine!=='undefined'?Engine:require('./engine.js');
 function diff(a,b,paragraphs=false){
  const tokens=t=>paragraphs?t:(t.match(/[A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*|[\s\S]/gu)||[]);
  const A=tokens(a),B=tokens(b),n=A.length,m=B.length;
  let first=0,last=0;
  while(first<n&&first<m&&A[first]===B[first])first++;
  while(first+last<n&&first+last<m&&A[n-last-1]===B[m-last-1])last++;
  const rows=n-last-first,cols=m-last-first,anchors=[];
  if(rows&&cols&&rows*cols<=1800000){
   const stride=cols+1,M=new Uint16Array((rows+1)*stride);
   for(let i=1;i<=rows;i++)for(let j=1;j<=cols;j++){
    const k=i*stride+j;
    M[k]=A[first+i-1]===B[first+j-1]?M[k-stride-1]+1:Math.max(M[k-stride],M[k-1]);
   }
   let i=rows,j=cols;
   while(i&&j){
    if(A[first+i-1]===B[first+j-1])anchors.push([first+(--i),first+(--j)]);
    else if(M[i*stride+j-1]>M[(i-1)*stride+j])j--;else i--;
   }
   anchors.reverse();
  }
  let x=0,y=0;const out=[];
  const push=(end,next,changed)=>{
   if(x===end&&y===next)return;
   const l=A.slice(x,end),r=B.slice(y,next);
   out.push({a:paragraphs?l:l.join(''),b:paragraphs?r:r.join(''),changed,x,y});
   x=end;y=next;
  };
  push(first,first,false);
  for(const [i,j] of anchors){
   if(x===i&&y===j&&out.length&&!out.at(-1).changed){
    if(paragraphs){out.at(-1).a.push(A[x]);out.at(-1).b.push(B[y])}
    else{out.at(-1).a+=A[x];out.at(-1).b+=B[y]}
    x++;y++;
   }else{push(i,j,true);push(i+1,j+1,false)}
  }
  push(n-last,m-last,true);push(n,m,false);
  return out;
 }
 function sentenceDiff(a,b){
  const split=t=>t.split(/(?<=[。！？!?])(?=[^。！？!?」”])|(?<=[.])(?=\s+[A-Z])|(?<=[。！？!?][」”])(?=.)/u).filter(Boolean);
  return diff(split(a),split(b),true).flatMap(v=>v.changed&&v.a.length===v.b.length
   ?v.a.map((text,i)=>({a:text,b:v.b[i],changed:text!==v.b[i]}))
   :[{a:v.a.join(''),b:v.b.join(''),changed:v.changed}]);
 }
 const combine=(parts,keep)=>parts.map((part,i)=>part.changed&&!keep(i)?part.a:part.b).join('');
 function compare(before,after){
  const out=[],prior=new Set(before.sections.map(s=>s.id));
  const buckets=new Map(),used=new Set();
  for(const s of before.sections){
   const key=s.kind+'|'+s.name.trim();
   if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(s);
  }
  const result=(a,b)=>{
   const A=a?.items||[],B=b?.items||[],name=b?.name||a?.name;
   if(a&&b&&a.name!==b.name)out.push({name,kind:'章名',a:a.name,b:b.name});
   for(const v of diff(A.map(E.out),B.map(E.out),true)){
    if(!v.changed)continue;
    for(let k=0;k<Math.max(v.a.length,v.b.length);k++){
     const p=B[v.y+k];
     out.push({name,kind:!v.a[k]?'新增':!v.b[k]?'删除':'改写',a:v.a[k]||'',b:v.b[k]||'',id:v.b[k]?p?.id:''});
    }
   }
  };
  for(const s of after.sections){
   const free=t=>!used.has(t);
   const a=prior.has(s.id)?before.sections.find(t=>t.id===s.id):(buckets.get(s.kind+'|'+s.name.trim())||[]).find(free)||before.sections.find(t=>free(t)&&t.kind===s.kind&&!['extra','auto'].includes(s.kind)&&after.sections.filter(u=>u.kind===s.kind).length===1);
   if(a)used.add(a);
   result(a,s);
  }
  for(const s of before.sections)if(!used.has(s))result(s,null);
  return out;
 }
 function checks(d){
  const rows=E.all(d),out=[],seen=new Set(),groups=new Map(),cites=new Map(),entries=new Map(),dois=new Map();
  const add=(cat,label,detail,list,level='提醒')=>{
   const refs=[...new Set(list.filter(Boolean))].slice(0,6);
   const id='c'+E.digest(JSON.stringify([cat,label,detail,refs.map(r=>[r.p.id,r.t])]));
   if(seen.has(id))return;
   seen.add(id);out.push({id,cat,label,detail,refs,level,auto:true,done:!!d.checks[id],lab:true});
  };
  const put=(map,k,r)=>{if(!map.has(k))map.set(k,[]);const list=map.get(k);if(list.length<8&&!list.includes(r))list.push(r)};
  const fact=(key,value,r)=>{
   if(!groups.has(key))groups.set(key,new Map());
   const set=groups.get(key);if(!set.has(value)&&set.size<8)set.set(value,r);
  };
  const cite=(key,r)=>add('引文核对',key,'请核对正文中的编号与文末条目的对应关系。',[r],'重点');
  let high=0;
  for(const r of rows){
   const {s,t}=r;
   if(s.kind==='refs'){
    const num=t.match(/^\s*(?:[\[［](\d{1,5})[\]］]|(\d{1,5})[.、)](?:\s+|(?=[^\d])))/);
    if(num)put(entries,Number(num[1]||num[2]),r);
    for(const q of t.matchAll(/\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/gi))put(dois,q[0].toLowerCase().replace(/[.;]+$/,''),r);
    continue;
   }
   if(s.kind==='thanks')continue;
   for(const m of t.matchAll(/[\[［]\s*(\d{1,5}(?:\s*[-–—,，、]\s*\d{1,5})*)\s*[\]］]/g)){
    for(const v of m[1].split(/[,，、]/)){
     const [lo,hi=lo]=v.split(/[-–—]/).map(Number);
     if(lo<1||hi<lo||hi-lo>150){cite('核实编号范围 '+m[0].slice(0,45),r);continue}
     for(let n=lo;n<=hi;n++){
      if(!cites.has(n)&&n<high)add('引文核对','首次引用次序待核实','按出现顺序编号时，['+n+'] 首次出现晚于 ['+high+']。其他引文体例可忽略。',[r]);
      put(cites,n,r);high=Math.max(high,n);
     }
    }
   }
   if(!['zh','en','methods','design','results','discussion','conclusion','argument','title'].includes(s.kind))continue;
   for(const q of t.matchAll(/(有效问卷|样本量|有效样本|研究对象|随访时间|训练集|测试集|准确率|召回率|响应率|回收率|AUC|F1|accuracy|sample size|valid questionnaires?)\s*(?:共计|共|为|有|是|达|为期|[:：=]|was|of)?\s*(\d+(?:\.\d+)?)\s*(%|％|天|年|月|周|小时|个月|days?|years?|months?)?/gi)){
    let k=q[1].toLowerCase();
    if(k==='sample size')k='样本量';if(k==='accuracy')k='准确率';if(k.startsWith('valid questionnaire'))k='有效问卷';
    fact(k,Number(q[2])+(q[3]||'').replace('％','%'),r);
   }
   for(const q of t.matchAll(/(\d+)\s*份有效问卷/g))fact('有效问卷',String(+q[1]),r);
   for(const q of t.matchAll(/\b([A-Za-z]+(?:[ -][A-Za-z]+){1,5})\s*[（(]([A-Z]{2,8})[）)]/g)){
    const words=q[1].split(/[ -]/).slice(-q[2].length);
    if(words.map(x=>x[0]).join('').toUpperCase()===q[2])fact('缩写 '+q[2],words.join(' ').toLowerCase(),r);
   }
  }
  for(const [k,set] of groups){
   if(set.size<2||new Set([...set.values()].map(r=>r.s.id)).size<2)continue;
   add('跨章一致性',k+' 出现不同表述',[...set].map(([v,r])=>r.s.name+'“'+v+'”').join('，')+'。先区分组别、时间与统计口径，若为同一对象请回查原始材料。',[...set.values()],'重点');
  }
  const assoc=rows.find(r=>['results','zh','en'].includes(r.s.kind)&&/相关|关联|associat|correlat/i.test(r.t));
  const causal=rows.find(r=>['discussion','conclusion'].includes(r.s.kind)&&/(导致|造成|必然|决定了|\bcauses?\b|resulted in)/i.test(r.t)&&!/不(?:能|足)|尚无|无法|未能|并非|不能推断|cannot/i.test(r.t));
  if(assoc&&causal)add('跨章一致性','结论的因果强度需复核','前文描述关联，后文使用了因果措辞。核对研究设计、对照及混杂因素，再决定是否收窄表述。',[assoc,causal],'重点');
  for(const [n,list] of cites)if(!entries.has(n))add('引文核对','未找到编号 ['+n+'] 的条目','检查参考文献是否已完整导入，自动编号可能没有转为文本。',list,'重点');
  for(const [n,list] of entries){
   if(list.length>1)add('引文核对','条目编号 ['+n+'] 重复','检查不同条目是否使用了同一编号。',list,'重点');
   if(!cites.has(n))add('引文核对','正文未匹配到 ['+n+']','检查正文、图表注释与脚注中的引用。',list);
  }
  for(const [doi,list] of dois)if(list.length>1)add('引文核对','多个条目使用同一 DOI',doi+'。核对是否重复列出同一来源。',list,'重点');
  return out;
 }
 function severity(x){
  return x.level==='重点'||/保护|数据一致|时间顺序|结局定义/.test(x.cat)?0:x.level==='提醒'&&!/篇章重复|摘要结构|引文核对/.test(x.cat)||!x.auto?1:2;
 }
 // Each target records exactly which source and nearby context it saw.
 function fingerprints(d){
  const all=E.all(d),cfg=E.digest(JSON.stringify([E.config(d),d.terms]));
  const hashes=all.map(({s,t,p})=>E.digest(JSON.stringify([s.name,s.kind,s.guide||'',p.sub||'',t])));
  const central=E.digest(hashes.filter((_,i)=>['title','zh','en','conclusion'].includes(all[i].s.kind)).join('/'));
  const themes=new Map();
  for(const [i,{t}] of all.entries())for(const key of new Set(t.match(/\b[A-Z][A-Z0-9-]{1,12}\b|\d+(?:\.\d+)?[%％]|[\u4e00-\u9fff]{2,5}(?:率|指数|评分)/g)||[])){
   if(!themes.has(key))themes.set(key,[]);themes.get(key).push(hashes[i]);
  }
  for(const [k,v] of themes)themes.set(k,E.digest(v.join('/')));
  const evidence=E.digest(hashes.filter((_,i)=>['methods','results','argument','proof'].includes(all[i].s.kind)).join('/'));
  return new Map(all.map(({p,t,s},i)=>{
   const linked=(t.match(/\b[A-Z][A-Z0-9-]{1,12}\b|\d+(?:\.\d+)?[%％]|[\u4e00-\u9fff]{2,5}(?:率|指数|评分)/g)||[]).map(k=>themes.get(k));
   const key=[cfg,central,hashes[i-1],hashes[i+1],linked,['zh','en','discussion','conclusion','title'].includes(s.kind)?evidence:''];
   return [p.id,hashes[i]+'-'+E.digest(JSON.stringify(key))];
  }));
 }
 function delta(d){
  const sig=fingerprints(d);
  return E.all(d).filter(({s,p})=>!E.done(p)&&!['refs','thanks'].includes(s.kind)&&p.ai?.signature!==sig.get(p.id)).map(r=>({...r,reason:!r.p.ai?.signature?'尚无审阅基线':r.p.ai.signature.split('-')[0]!==sig.get(r.p.id).split('-')[0]?'正文变动':'关联上下文变化'}));
 }

 const dimensions=[
  ['创新与贡献',/创新|首次|不同于|填补|贡献|新方法|novel|contribution|unlike|first to/i,'列出最接近的工作、本文新增部分和支持差异的证据。'],
  ['问题与逻辑',/旨在|本文|研究目的|研究问题|假设|探讨|考察|aim|hypothesi|research question/i,'用一句话写出问题，再核对结论是否逐项回答。'],
  ['方法与论证',/采用|方法|数据集|样本|取材|对照|访谈|证明|推导|语料|案例|method|proof|dataset|sample/i,'说明证据从何而来、如何选择，以及他人怎样复核。'],
  ['证据与边界',/局限|限制|不能|尚需|未能|不确定|边界|适用|不足|limitation|uncertain|cannot/i,'为核心结论注明适用条件，并交代相反证据与局限。'],
  ['表达与来源',/[\[［]\d|（.{1,28}(?:19|20)\d\d|et al\.|doi:|\((?:19|20)\d\d\)/i,'逐项回查引语、术语、数据单位、段落长度和引用位置。']
 ];
 function quality(d,hits){
  const rows=E.all(d).filter(r=>!['refs','thanks'].includes(r.s.kind));
  return dimensions.map(([name,rx,tip],i)=>{
   const ref=rows.find(r=>rx.test(r.t));
   const issues=hits.filter(x=>!x.done&&[/创新|贡献|新颖/,/逻辑|结构|主线|衔接|重复/,/研究设计|方法|验证|材料|证明|推论/,/结论|数据|因果|边界|跨章/,/术语|引文|表达|缩写/][i].test(x.cat+x.label));
   return {name,tip,ref,issues,label:issues.length?'有待办':ref?'找到线索':'需人工判断'};
  });
 }
 function path(d,hits){
  const rows=E.all(d).filter(r=>!['refs','thanks'].includes(r.s.kind));
  return [
   ['研究背景',['intro','review','zh'],/背景|近年来|已有|background|previous/i,'交代为什么需要讨论这个问题。'],
   ['研究空白',['intro','review','theory'],/然而|不足|仍|尚|缺乏|争议|局限|未明|unknown|gap|however/i,'区分已有认识和没有回答的问题。'],
   ['核心问题',['intro','theory','zh','en'],dimensions[1][1],dimensions[1][2]],
   ['方法与材料',['methods','design','theory'],dimensions[2][1],dimensions[2][2]],
   ['证据与推导',['results','argument','proof'],/结果|表明|证据|发现|因此|可得|result|found|thus/i,'核对最重要的观察或推导能否支持下一步解释。'],
   ['解释与边界',['discussion','limits','argument'],dimensions[3][1],dimensions[3][2]],
   ['结论与贡献',['conclusion','discussion'],/综上|总之|结论|本研究|本文|conclu/i,'回应开篇的问题，避免扩展到证据之外。']
  ].map(([label,kinds,rx,tip],i)=>{
   const inScope=rows.filter(r=>kinds.includes(r.s.kind));
   const ref=inScope.find(r=>rx.test(r.t))||(i===1?null:inScope[0])||rows.find(r=>rx.test(r.t));
   const issues=hits.filter(x=>!x.done&&x.refs.some(r=>r.p===ref?.p||i!==1&&kinds.includes(r.s.kind)));
   return {label,ref,tip,issues,state:issues.some(x=>!severity(x))?'重点核对':!ref||issues.length?'待核对':'已有依据'};
  });
 }
 return {diff,sentenceDiff,combine,compare,checks,severity,fingerprints,delta,quality,path};
})();
if(typeof module!=='undefined')module.exports=Lab;
