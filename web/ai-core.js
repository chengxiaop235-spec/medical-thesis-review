"use strict";
const AIKit=(()=>{
 const providers={
  deepseek:{name:'DeepSeek',base:'https://api.deepseek.com',models:['deepseek-flash','deepseek-v4-pro']},
  qwen:{name:'通义千问 · 阿里云百炼',base:'https://dashscope.aliyuncs.com/compatible-mode/v1',models:['qwen-plus','qwen-flash','qwen-max']},
  kimi:{name:'Kimi · 月之暗面',base:'https://api.moonshot.cn/v1',models:['kimi-k3.1-pro','kimi-k3.1-pro-highspeed']},
  glm:{name:'智谱 GLM',base:'https://open.bigmodel.cn/api/paas/v4',models:['glm-4.7','glm-4.7-flash','glm-5']},
  doubao:{name:'豆包 · 火山方舟',base:'https://ark.cn-beijing.volces.com/api/v3',models:['doubao-seed-2-2-turbo-261215','doubao-seed-2-1-pro-260915']},
  silicon:{name:'硅基流动',base:'https://api.siliconflow.cn/v1',models:['deepseek-ai/DeepSeek-V3.2','Pro/zai-org/GLM-5.1']},
  openai:{name:'OpenAI',base:'https://api.openai.com/v1',protocol:'responses',models:['gpt-6.3-astra','gpt-5-mini','gpt-4.1']},
  claude:{name:'Anthropic Claude',base:'https://api.anthropic.com/v1',protocol:'messages',models:['claude-sonnet-5-5','claude-opus-5-5']},
  gemini:{name:'Google Gemini',base:'https://generativelanguage.googleapis.com/v1beta',protocol:'gemini',models:['gemini-3.8-flash','gemini-2.5-flash']},
  compatible:{name:'自定义 OpenAI 兼容接口',base:'',models:[]}
 };
 function point(provider,base){
  if(!Object.hasOwn(providers,provider))throw Error('请选择服务商。');
  const fixed=providers[provider].base;
  if(provider!=='compatible'&&provider!=='qwen')return fixed;
  const text=String(base||fixed).trim().replace(/\/+$/,'').replace(/\/chat\/completions$/i,'');
  let u;
  try{u=new URL(text)}catch{throw Error('请填写有效的 HTTPS 接口地址。')}
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||text.length>300||
   !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(u.hostname)||
   /\.(?:test|localhost|local|internal|onion|invalid|localhost\.direct|nip\.io|sslip\.io|arpa|lan|home|example)$/.test(u.hostname)||
   /(?:^|\.)localhost\./.test(u.hostname)||!/^[A-Za-z0-9._/-]*$/.test(u.pathname)||/\\|\/\/.+\/\/|(\.\.)|(?:sk-[a-zA-Z0-9]{9,})/.test(text))
   throw Error('请使用公网 HTTPS 域名，不能含 IP、端口、密钥、参数或片段。');
  if(provider==='qwen'&&(!/^(?:(?:dashscope(?:-intl|-us)?|cn-hongkong\.dashscope)\.aliyuncs\.com|[a-z0-9-]+\.(?:cn-beijing|us-east-1|ap-southeast-1|ap-northeast-1|eu-central-1|cn-hongkong)\.maas\.aliyuncs\.com)$/.test(u.hostname)||u.pathname!=='/compatible-mode/v1'))throw Error('请填写百炼控制台的 OpenAI 兼容地址，路径应为 /compatible-mode/v1。');
  return u.origin+u.pathname.replace(/\/+$/,'');
 }
 function connection(x){
  const provider=x.provider,endpoint=point(provider,x.endpoint);
  const model=String(x.model||'').trim();
  if(!/^[a-zA-Z0-9][\w./:@+-]{0,122}$/.test(model)||model.includes('..')||/^sk-/i.test(model))throw Error('模型 ID 格式不正确，请核对服务商控制台。');
  return {provider,endpoint,model};
 }
 const size=o=>JSON.stringify(o).length;
 const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),x=>x.toString(16).padStart(2,'0')).join('');
 const kindNames={increment:'增量审阅',section:'AI 章节分析',one:'AI 审阅本段',chapter:'AI 审阅本章',whole:'全文逐段审阅',logic:'全文逻辑审查与中心提炼'};
 const limits=[8000,16000,32000,64000,120000,200000];
 function units(rows,cap){
  const blocks=[];let part=[],weight=2;
  for(const r of rows){
   let str=r.t;
   while(str){
    let count=Math.min(str.length,Math.floor(cap*.84)),piece={...r,t:str.slice(0,count)};
    while(size(piece)>cap-4&&count>1){count=Math.floor(count*.7);piece.t=str.slice(0,count)}
    if(count<str.length&&count>50){
     const stop=Math.max(piece.t.lastIndexOf('。'),piece.t.lastIndexOf('；'),piece.t.lastIndexOf('. '));
     if(stop>count*.6)count=stop+1;
     if(/[\uD800-\uDBFF]/.test(str[count-1]))count--;
     piece.t=str.slice(0,count);
    }
    str=str.slice(count);
    if(size(piece)>cap-2)throw Error('章节标题过长，请缩短后重试。');
    if(weight+size(piece)+1>cap){blocks.push(part);part=[];weight=2}
    part.push(piece);weight+=size(piece)+1;
   }
  }
  if(part.length)blocks.push(part);
  return blocks;
 }
 function batches(rows,cap=2200){
  const groups=[];let p=[],n=0;
  for(const r of rows){
   if(p.length&&(p.length>=5||n+r.t.length>cap)){groups.push(p);p=[];n=0}
   p.push(r.n);n+=r.t.length;
  }
  if(p.length)groups.push(p);
  return groups;
 }
 // Sentences from every block remain addressable by their original paragraph number.
 function plan(rows,targets,limit,logic=false){
  if(!limits.includes(limit))throw Error('请选择上下文容量。');
  if(!rows.length||(!targets.length&&!logic))throw Error('当前范围没有待审阅的段落。');
  const batch=batches(targets,Math.min(2100,Math.floor(limit*.21)));
  const maxT=targets.reduce((a,b)=>Math.max(a,size(b)),0);
  if(maxT>Math.min(6500,limit*.48))throw Error('有目标段落较长。请拆分该段或增大上下文容量后重试。');
  const pieces=size(rows)<=limit?[rows]:units(rows,limit);
  const layered=pieces.length>1;
  const budget=Math.max(1600,Math.floor(limit*.42));
  const factLimit=Math.max(480,Math.min(1900,Math.floor(limit*.13)));
  const groupSize=Math.max(2,Math.floor(budget/(factLimit+4)));
  let reductions=0;
  if(layered){
   let n=pieces.length;
   while(n*(factLimit+4)>budget){
    reductions+=Math.ceil(n/groupSize);n=Math.ceil(n/groupSize);
   }
  }
  return {pieces,batch,layered,limit,budget,factLimit,groupSize,reductions,logic,mapCalls:layered?pieces.length+reductions:0,finalCalls:logic?1:batch.length};
 }
 function relevance(t){
  const set=new Set(),s=t.toLowerCase().replace(/[^\u4e00-\u9fff\wΔ]/g,' ');
  for(const m of s.matchAll(/[a-z0-9_]{2,}|[\u4e00-\u9fff]+/g)){
   if(/^[a-z0-9_]/.test(m[0]))set.add(m[0]);else for(let j=1;j<m[0].length;j++)set.add(m[0].slice(j-1,j+1));
  }return set;
 }
 function context(rows,ns,plan,summary,sectionNumber){
  if(!plan.layered)return {mode:'全文原文',source:rows,targets:ns};
  const focus=rows.filter(r=>ns.includes(r.n));
  const terms=relevance(focus.map(r=>r.t).join(' '));
  const ranked=rows.filter(r=>!ns.includes(r.n)).map(r=>{
   let score={title:5000,zh:90,conclusion:86,methods:35,results:42,discussion:25,intro:18}[r.k]||0;
   if(sectionNumber&&r.s===sectionNumber)score+=10000+(r.i===1||r.i===r.count?1000:0);
   if(ns.some(n=>Math.abs(r.n-n)===1))score+=150;
   if(/主要结局|主要结果|研究目的|入组|纳入|局限性/.test(r.t))score+=30;
   if(terms.size){let n=0;const rs=relevance(r.t);for(const a of rs)if(terms.has(a))n++;score+=230*n/Math.sqrt(Math.max(1,rs.size*terms.size))}
   return {r,score};
  }).sort((a,b)=>b.score-a.score);
  const source=focus.slice(),ctx={mode:'全文分块证据与相关原句',summary,source,targets:ns};
  let used=size(ctx);
  if(used>plan.limit)throw Error('目标段落和全文证据超过容量，请调大上下文容量。');
  for(const {r}of ranked){
   const weight=size(r)+1;if(used+weight<=plan.limit){source.push(r);used+=weight}
  }
  if(ranked.length&&(!source.length||(sectionNumber&&!source.some(r=>r.s===sectionNumber)))){
   // An unusually long paragraph can occupy an entire block. Keep a verifiable excerpt.
   const r=ranked[0].r;
   if(sectionNumber){source.length=0;used=size(ctx)}
   let t=r.t.slice(0,Math.floor((plan.limit-used)*.65));
   while(t&&used+size({...r,t})+1>plan.limit)t=t.slice(0,Math.floor(t.length*.7));
   if(!t)throw Error('无法提取原文片段，请增加上下文容量。');
   source.push({...r,t,excerpt:true});
  }
  source.sort((a,b)=>a.n-b.n);
  return ctx;
 }
 const norm=s=>s.replace(/[\s\u200b]/gu,'');
 function anchors(items,rows){
  const seen=new Set(),byNumber=new Map(rows.map(r=>[r.n,r]));
  const refs=[];
  for(const a of (Array.isArray(items)?items:[])){
   const n=Number(a?.n),r=byNumber.get(n),q=String(a?.quote||'').trim();
   const key=n+'|'+q;
   if(!r||seen.has(key)||norm(q).length<4||q.length>160||!r.t.includes(q))continue;
   refs.push({n,quote:q});seen.add(key);
  }
  return refs.slice(0,5);
 }
 // Detect additions worth inspecting. These cues cannot establish the truth
 // of a claim. The author can still edit a held suggestion side by side.
 function claimWarnings(raw,draft){
  const added=rx=>rx.test(draft)&&!rx.test(raw);
  const messages=[];
  if(added(/(?:并|还|另|同时|此外|(?:本文|我们|本研究)进一步)[，、 ]*(?:进一步)?(?:考察|研究了|比较了?|评估了?|调查了?|分析了?|验证了?|测量了?|检验了?)|(?:改为|改用|另用|另在|另行|采用了?)(?:在)?(?:验证集|交叉验证|随机分组|独立样本|分层分析)|\b(?:also|additionally|further)\s+(?:examin|analy[sz]|investigat|evaluat|measur|compar|assess)\w*/i))
   messages.push('建议涉及新增研究步骤，请核对是否实际完成');
  if(added(/(?:可能|可以|能够|可直接|会|有助于)(?:显著|直接|有效)?(?:降低|减少|提升|提高|增加|改善|消除)|\b(?:may|can|might|could|will|would)\s+(?:directly\s+|significantly\s+)?(?:reduce|increase|affect|decrease|improve|lower|raise|prevent|eliminate)\b/i))
   messages.push('新增了影响方向，请核对测量对象和因果依据');
  if(added(/待(?:核实|核查|补充|作者确认)|请作者|建议作者|\b(?:to be verified|author query|insert here)\b/i))
   messages.push('建议稿内含给作者的编辑提示');
  return messages;
 }
 function caution(raw,draft,locked,style='nature'){
  const marks=t=>(t.match(/(?:[<>≥≤=±≈−+-]\s*)?\d+(?:\.\d+)*(?:\s*(?:%|％|‰|(?:m|μ|µ|n|p)?mol\/L|(?:m|μ|µ|n|p)?g\/(?:dL|mL|L|kg)|mmHg|kPa|bpm|mL|mg|[μµ]g|ng|kg|cm|mm|IU|Hz|℃|°C|h|min|例|名|天|周|小时|个月|岁|年|分[钟]?|秒|次|组|[gL]|s\b))?|\[[\d,\s\-–，]+\]|[A-Z][A-Z0-9*-]{1,}/g)||[]).map(norm).sort().join('|');
  const problems=[];
  if(marks(raw)!==marks(draft))problems.push('数字、计量单位、引文或缩写不一致');
  else{
   // Sorting catches additions and losses but cannot catch permutations.
   // A reordered list needs a human check even if each value appears once.
   const sequence=t=>(t.match(/[+−-]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g)||[]).join('|');
   if(sequence(raw)!==sequence(draft))problems.push('数值顺序发生变化，请逐项核对组别和时点');
  }
  const denial=t=>/(?:并|仍|尚)?未(?!来|知|成年|央)|没有|尚无|暂无|并无|并非|无法|不能|不足以|不(?:能|可|具|存在|纳入|显著|支持|适用|足以|一定)|无(?:效|统计|明显|显著|关|法|差异|关联)|\b(?:not|no|never|cannot|without|neither|unadjusted|non[- ]?significant)\b|n['’]t\b/i.test(t);
  if(denial(raw)&&!denial(draft))problems.push('否定或限制条件可能丢失');
  const certainty=t=>/必然|证实|证明|导致|引起|所有(?:人群|城市|情形)|直接改善|\b(?:proves?|causes?|always|guarantees?|universally)\b/i.test(t);
  if(!certainty(raw)&&certainty(draft)&&!denial(draft))problems.push('请核对新增的因果或确定性表述');
  problems.push(...claimWarnings(raw,draft));
  if(style==='standard'&&((certainty(raw)&&!certainty(draft))||norm(draft).length>norm(raw).length*1.5+10))
   problems.push('基础校润可能改变论断强度或大幅扩写，请对照原文');
  const missing=locked.filter(t=>raw.split(t).length!==draft.split(t).length&&raw.includes(t));
  if(missing.length)problems.push('请核对术语 '+missing.slice(0,6).join('、'));
  if(/无统计学意义|未达(?:到)?统计学|未见显著|不显著/.test(raw)!==/无统计学意义|未达(?:到)?统计学|未见显著|不显著/.test(draft))problems.push('请核实统计推断的方向');
  const protectedText=t=>(t.match(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\\(?:ref|cite|label|eqref)\{[^}]+\}|[“「][^”」]+[”」]|"[^"\n]+"|\x60[^\x60]+\x60|https?:\/\/[^\s，。]+|\b\d+\s*(?:kWh|kW|MHz|GHz|dB|km|ms|nm|MPa|kN|m²|kg|°C)\b/g)||[]).sort().join('|');
  if(protectedText(raw)!==protectedText(draft))problems.push('公式、原文引语、单位或代码发生变化');
  return problems.join('。');
 }
 return {providers,connection,point,size,hash,kindNames,limits,plan,units,context,anchors,caution,claimWarnings};
})();
if(typeof module!=='undefined')module.exports=AIKit;
