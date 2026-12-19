"use strict";
const Engine=(()=>{
const S=typeof Scholar!=='undefined'?Scholar:require('./scholar.js');
const chapters=[['title','标题'],['zh','中文摘要'],['en','英文摘要'],['intro','引言'],['methods','研究方法'],['results','结果'],['discussion','讨论'],['conclusion','结论'],['refs','参考文献']];
const states={pending:'待润色',ready:'待确认',adopted:'已采纳',kept:'保留原文'};
const profiles={
 auto:{name:'自动识别',focus:'按标题、摘要和方法识别研究类型，也可手动指定。'},
 ...S.types,
 medical:{name:'通用医学研究',focus:'研究问题、医学证据、术语、主要发现与结论范围',terms:'研究对象|纳入标准|排除标准|主要结局|随访时间'},
 observational:{name:'临床观察研究',focus:'研究人群、观察窗口、混杂因素与关联解释',match:/回顾性|前瞻性队列|病例对照|观察性研究|队列研究|cohort study/i,terms:'队列研究|病例对照研究|混杂因素|随访时间|倾向评分',checks:[
  [/纳入|入选|排除|研究对象|入组/,'研究对象的选择依据','核实人群来源及纳入、排除标准。'],
  [/混杂|校正|调整|匹配|分层|多因素|协变量/,'可能的混杂因素','如报告调整后关联，请说明变量选择和混杂因素的处理方式。'],
  [/随访|年|月|周|日|天|时点|期限|观察期/,'观察时间范围','核对研究起止时间、结局观察窗及随访截止日期。']]},
 trial:{name:'临床干预研究',focus:'分组、干预与对照、主要终点及安全性报告',match:/随机对照|随机分为|临床试验|安慰剂|随机分配|randomized (controlled|clinical)|\bRCT\b/i,terms:'随机分配|安慰剂|盲法|分配隐藏|不良事件|意向性分析',checks:[
  [/随机|分配|分组|单臂/,'分组方式','核对试验设计与实际分组方法。'],
  [/对照|干预|治疗组|单臂|试验组/,'干预与对照条件','明确干预、对照或单臂研究安排及观察时间。'],
  [/主要终点|主要结局|主要疗效|主要观察指标/,'主要结局的预先定义','核对主要结局、测量时点和分析人群是否明确。'],
  [/不良事件|不良反应|安全性|脱落|失访/,'安全性与随访','核对受试者退出、失访及安全性结果是否已有说明。','results']]},
 diagnostic:{name:'诊断准确性研究',focus:'待评价检查、参考标准、诊断阈值与准确性',match:/诊断效能|诊断价值|诊断准确|诊断性能|参考标准|金标准|diagnostic accuracy/i,terms:'参考标准|灵敏度|敏感度|特异度|阳性预测值|阴性预测值',checks:[
  [/参考标准|参照标准|金标准|病理诊断/,'参考标准','请核对待评价检查与参考标准的判定方法和时间间隔。'],
  [/阈值|界值|截断|阳性标准|判定标准/,'阳性判定依据','区分预设阈值和在当前数据中探索的阈值。'],
  [/灵敏度|敏感度|特异度|似然比|预测值/,'诊断效能的报告','核对主要诊断指标与相应的置信区间。','results']]},
 prediction:{name:'临床预测模型',focus:'预测时点、变量可得性、特征筛选、校准与验证',match:/预测模型|风险预测|列线图|模型构建|机器学习|SVM-RFE|prediction model|nomogram/i,terms:'SVM-RFE|LASSO|Boruta|Bootstrap|列线图|交叉验证|外部验证|校准斜率|区分度|过拟合',checks:[
  [/预测时点|预测时间|预测起点|基线|入院时|诊断时|术前/,'明确预测起点','核实模型产生预测的时点和各预测变量实际可获得的时间。'],
  [/重抽样|验证|测试集|留出|Bootstrap|交叉验证/i,'模型验证过程','核对数据划分、预处理和变量筛选是否按实际分析顺序报告。'],
  [/校准|Brier|拟合优度|calibration/i,'模型校准情况','如预测个体风险，请检查区分度之外是否呈现校准情况。','results']]},
 basic:{name:'基础与实验研究',focus:'实验单位、对照设置、独立重复及结论适用范围',match:/细胞系|细胞实验|动物实验|小鼠|大鼠|体外实验|免疫印迹|基因敲除|Western blot|qPCR/i,terms:'实验组|对照组|生物学重复|技术重复|免疫荧光|Western blot|qPCR',checks:[
  [/对照|空白组|野生型|基线组/,'对照设置','请核对各组的命名和对照依据，避免结果段出现未定义的分组。'],
  [/独立重复|生物学重复|技术重复|重复实验|独立实验/,'重复与分析单位','文中未识别重复类型，请明确样本量对应的独立分析单位。'],
  [/样本量|[nN]\s*[=＝]|每组|各组|重复.{0,4}次/,'样本量的表述','核查每组样本量和图表中的样本数是否一致。']]},
 survey:{name:'护理与公共卫生调查',focus:'抽样方法、量表、有效问卷、信效度与代表性',match:/横断面|问卷调查|量表调查|抽样调查|整群抽样|cross.sectional/i,terms:'横断面调查|抽样框|有效回收率|内部一致性|信度|效度|量表总分',checks:[
  [/抽样|普查|连续纳入|整群|分层抽取/,'抽样方式与代表性','请核对抽样方式、调查地点和目标人群。'],
  [/量表|问卷|工具|调查表/,'调查工具','请说明问卷或量表的版本、来源及计分方向。'],
  [/回收|有效问卷|应答率|有效率|完成率|应答者/,'实际应答情况','请核对发放、回收、剔除与最终分析的数量。','results']]},
 qualitative:{name:'质性研究',focus:'取样、访谈、主题分析与研究可信度',match:/质性研究|现象学研究|扎根理论|半结构[化式]*访谈|焦点小组|qualitative study/i,terms:'资料饱和|目的抽样|半结构式访谈|编码|主题分析|扎根理论',checks:[
  [/取样|抽样|招募|目的性选取/,'取样与招募','请说明研究参与者的选择方式及其与研究目的的关系。'],
  [/编码|分析法|主题分析|资料分析/,'资料分析过程','核对访谈记录、编码及主题形成的描述是否衔接。'],
  [/主题|范畴|访谈|受访者/,'主题与原始资料','检查各主题是否有去标识化原始资料支持。','results']]},
 meta:{name:'系统评价与 Meta 分析',focus:'检索范围、文献筛选、偏倚风险、效应量与异质性',match:/系统评价|系统综述|荟萃分析|meta\s*[- ]?(?:分析|analysis)|systematic review/i,terms:'检索策略|偏倚风险|异质性|合并效应量|敏感性分析|随机效应模型',checks:[
  [/检索|数据库|PubMed|Embase/i,'文献检索范围','核对数据库、检索时限以及检索策略是否完整。'],
  [/偏倚风险|质量评价|质量评估|风险评估/,'纳入研究评价','如已评价纳入研究，请写明评价工具及实际流程。'],
  [/纳入.{0,16}(?:项|篇)|研究数量|文献筛选/,'纳入研究数量','检查筛选流程和正文中最终纳入研究的数量。','results']]},
 narrative:{name:'文献综述',focus:'综述范围、主题组织、证据分歧与研究空白',match:/研究进展|文献综述|综述$|narrative review|literature review|a review of/i,terms:'研究进展|研究空白|文献来源|证据质量|争议',checks:[
  [/分歧|尚不|不一致|争议|仍需|局限|不足|尚缺|差异/,'证据差异与研究空白','请核实是否呈现了文献间的分歧及尚待回答的问题。','all'],
  [/\[\d|［\d|\(\d{4}\)|（\d{4}）/,'引文与观点','当前正文未识别到常见引文标记，请核查论点的来源。','all']]},
 cases:{name:'病例报告与病例系列',focus:'病例时间线、诊断依据、随访及隐私保护',match:/病例报告|病例系列|个案报告|病例分析|一例报告|case (?:report|series)/i,terms:'病史|查体|辅助检查|鉴别诊断|随访|转归|知情同意',checks:[
  [/病史|主诉|入院|就诊/,'病例时间线','核对起病、就诊及诊疗时间的先后顺序。','all'],
  [/诊断依据|鉴别|检查|诊断为/,'诊断依据','检查诊断过程及其依据是否清楚。','all'],
  [/随访|转归|复查|出院/,'随访与转归','核对随访时间与具体结局。','all'],
  [/知情同意|去标识|匿名|授权/,'隐私与授权','请按实际情况核实隐私保护及授权记录，勿补写未经核实的信息。','all']]}
};
function domain(d){
 if(d.field&&d.field!=='auto'&&Object.hasOwn(S.fields,d.field))return d.field;
 const rows=all(d),head=rows.filter(r=>r.s.kind==='title').map(r=>r.t).join(' '),body=rows.filter(r=>['zh','en','intro','methods'].includes(r.s.kind)).map(r=>r.t).join('\n').slice(0,4800);
 const fromTitle=S.domain(d,head);
 if(fromTitle!=='general')return fromTitle;
 return S.domain(d,body||rows.map(x=>x.t).join('\n').slice(0,3500));
}
function profile(d){
 if(d.profile&&d.profile!=='auto'&&Object.hasOwn(profiles,d.profile))return d.profile;
 const f=domain(d),med=f==='medicine';
 const seq=['meta','narrative','qualitative',...(med?['cases','trial','diagnostic','prediction','basic','survey','observational']:[]),'theory','interpretation','caseStudy','econometric','surveyStudy','methods','hypothesis','algorithmic','engineering','empirical'];
 const rows=all(d),collect=kind=>rows.filter(x=>x.s.kind===kind).map(x=>x.t).join('\n');
 for(const source of [collect('title'),collect('zh').slice(0,1200),collect('en').slice(0,1100),collect('methods').slice(0,1800),collect('intro').slice(0,700)]){
  const chosen=seq.find(k=>profiles[k].match.test(source));if(chosen)return chosen;
 }
 return ({medicine:'medical',humanities:'interpretation',law:'interpretation',math:'theory'})[f]||'general';
}
function config(d){
 const field=domain(d),type=profile(d);
 return {domain:field,field:field==='custom'?d.specialty||'其他学科':S.fields[field][0],type,study:profiles[type].name,focus:profiles[type].focus,style:S.style(d)};
}
function makeTemplate(d,type){
 d.profile=type;
 const template=S.templates[type];
 if(template){d.sections.splice(4,3,...template.map(t=>section(...t)));return d}
 const map={meta:['检索与筛选方法','评价结果','讨论'],narrative:['研究现状','研究进展','争议与展望'],qualitative:['研究对象与方法','研究发现','讨论'],cases:['病例资料','诊疗经过与随访','讨论'],diagnostic:['对象与方法','诊断结果','讨论'],survey:['调查对象与方法','调查结果','讨论'],observational:['研究对象与方法','结果','讨论'],trial:['研究对象与方法','结果','讨论']};
 if(map[type])map[type].forEach((name,i)=>d.sections[4+i].name=name);
 return d;
}
const glossary=[
 ['OR','比值比'],['RR','相对危险度或风险比，依原文定义'],['HR','依原文区分风险比与心率'],['CI','置信区间，依原文定义'],['SD','标准差'],['IQR','四分位数间距'],['AUC','曲线下面积'],['ROC','受试者工作特征'],['BMI','体质量指数'],['CT','计算机断层成像，依原文定义'],['MRI','磁共振成像'],['P值','保留原有比较方向及精度']
];
function termsFor(d){
 const article=all(d).map(r=>r.t).join('\n');
 const list=domain(d)==='medicine'?[...glossary]:[],seen=new Set(list.map(([t])=>t));
 function keep(word,desc){if(word&&word.length<=65&&!seen.has(word)){seen.add(word);list.push([word,desc])}}
 const type=profile(d);
 for(const word of profiles[type].terms.split('|'))keep(word,profiles[type].name+'术语');
 if(domain(d)==='medicine'&&/肝移植|liver transplantation/i.test(article)){
  for(const t of ['肝移植','早期肺部感染','他克莫司','冷沉淀输注量','PLR','Δ血糖','MELD','NLR'])if(article.includes(t))keep(t,'在本稿中识别，按原文定义');
 }
 for(const m of article.matchAll(/^(?:关键词|关键字|Key\s*words)\s*[：:]\s*(.+)$/gim))m[1].split(/[;；，,、]/).map(x=>x.trim()).forEach(w=>keep(w,'作者关键词'));
 const counts=new Map();
 for(const m of article.matchAll(/\b[A-Z][a-zA-Z0-9-]{1,20}\b/g)){
  if(!/[A-Z].*[A-Z]/.test(m[0]))continue;
  counts.set(m[0],1+(counts.get(m[0])||0));
 }
 for(const [word,c] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,60))if(c>=2)keep(word,'文中缩写，按原文定义');
 return list;
}
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const out=p=>p.status==='adopted'?p.draft:p.raw;
const done=p=>['kept','adopted'].includes(p.status);
const all=d=>d.sections.flatMap(s=>s.items.map((p,i)=>({s,p,i,t:out(p)})));
const len=t=>Array.from(t.replace(/\s/g,'')).length;
const note=(tag,detail)=>({tag,detail});
const para=(raw='',sub='')=>({id:uid(),raw,sub,draft:'',notes:[],flags:[],history:[],status:'pending'});
const section=(kind,name)=>({id:uid(),kind,name,items:[]});
function create(name='我的论文'){
 const d={id:uid(),name,sections:chapters.map(t=>section(...t)),demo:false,profile:'auto',field:'auto',specialty:'',style:'nature',terms:[],checks:{},updated:Date.now()};
 d.current=d.sections[0].id;return d;
}
function saveVersion(p,action){
 const {raw,draft,sub,notes,status}=p;
 p.history.unshift({raw,draft,sub,...(p.ai?{ai:structuredClone(p.ai)}:{}),notes:structuredClone(notes),status,action,time:Date.now()});
}
const hints=Object.fromEntries(Object.entries(S.roles).map(([key,[,guide]])=>[key,guide]));
const rules=Object.entries({
'论证表达':'从上述的分析中可以看出|上述分析表明/我们可以看出|可见/在本文的研究当中|本文/在很大程度上来说|在很大程度上/在本文当中|本文/本文主要是对|本文主要对/从而能够|从而能/总的来看，|总体而言，/在当前阶段|目前/从这一角度来看|从这一角度看/是因为由于|是由于/在这一过程当中|在这一过程中/在此基础之上|在此基础上/相互之间的关系|相互关系/有着非常重要的作用|具有重要作用/进行了详细的分析|作了详细分析/对于这个问题|对此/具有着|具有/有必要指出的是，|需要指出，',
'研究表述':'本研究通过采用|本研究采用/采取问卷调查的方式|采用问卷调查/采用问卷调查的方式|采用问卷调查/研究对象为来自于|研究对象来自/在本研究的研究过程中|在本研究中/患者的一般情况资料|患者的一般资料/在本次实验过程中|在本实验中/通过对文献的回顾发现，|文献回顾显示，/文献检索的时间范围为|检索时限为/纳入到本研究当中|纳入本研究/纳入到本研究中|纳入本研究/利用了|利用/在患者住院期间|患者住院期间/在住院期间，|住院期间，/进行统计学分析处理|进行统计分析/有显著性差异|存在显著差异/一致性的程度|一致性程度/有待于进一步|有待进一步/进一步深入研究探讨|进一步研究/在本次调查中|在本调查中/本次调查研究|本调查/有很多学者认为|多位学者认为/还不是很明确|尚不明确/还不十分清楚|尚不清楚/仍然是|仍是/得到了显著提高|显著提高/在实际的临床工作中|在临床实践中/睡眠质量的好坏|睡眠质量/的发生发展过程中|的发生发展中/治疗的效果|治疗效果/在一定程度上反映出|在一定程度上反映/具有非常重要的临床意义|具有重要临床意义/具有十分重要的临床意义|具有重要临床意义/没有统计学意义|无统计学意义/结果显示出，|结果显示，/通过比较发现，|比较结果显示，/在随访的过程中|随访期间/通过访谈的方式|通过访谈/对比分析两组之间的|比较两组的/患者的预后情况|患者的预后',
'学术表达':'我们这项研究|本研究/本研究主要是为了|本研究旨在/此次研究|本研究/本次研究|本研究/我们采用了|本研究采用/我们选取了|本研究选取/我们收集了|本研究收集/我们纳入了|本研究纳入/我们发现|本研究发现/我们对|本研究对/研究结果表明，|研究结果显示，/结果发现，|结果显示，/在临床工作当中|在临床实践中/在临床上面|在临床上/已有的研究|既往研究/以前的研究|既往研究/有研究报道说|有研究报道/越来越多的研究表明|多项研究表明/比较常见|较常见/比较多见|较为多见/有着密切的关系|密切相关/有着密切关系|密切相关/有着一定的相关性|存在一定相关性/还需要进一步|仍需进一步/很重要的|重要的/越来越受到大家的关注|日益受到关注/对于患者来说，|对患者而言，',
'精简表述':'在本研究当中|在本研究中/本研究的主要目的是为了|本研究旨在/本文的研究目的在于|本研究旨在/本研究的目的在于|本研究旨在/本研究的目的是|本研究旨在/从研究结果中可以看出，|结果显示，/通过研究发现，|研究发现，/由此可以看出，|由此可见，/本研究结果显示|本研究显示/有可能会|可能/可能会|可能/就目前而言，|目前，/目前来说，|目前，/大量的研究|大量研究/国内外相关文献报道|国内外文献报道/除此之外，|此外，/发生率比较高|发生率较高/非常常见的|常见的/十分重要的|重要的/非常重要的|重要的/极其重要的|重要的/是一个重要的|是重要的/是一个常见的|是常见的/是一种常见的|是常见的/非常的|非常/存在着相关性|存在相关性/存在着|存在/往往都会|往往会/能够有效地|可有效/可以有效地|可有效/从而使得|从而使/回顾性地分析了|回顾性分析/回顾性分析了|回顾性分析/进行了回顾性分析|进行回顾性分析/共计纳入了|共纳入/共纳入了|共纳入/总共纳入|共纳入/一共纳入|共纳入/采用了|采用/进行了分析|进行分析/进行了比较|进行比较/进行了研究|进行研究/具有一定的局限性|存在一定局限性/尚需要进一步|尚需进一步/这一研究|该研究/本研究当中|本研究中/在临床实践过程当中|在临床实践中',
'逻辑衔接':'但是，|然而，/所以，|因此，/总的来说，|综上所述，/综上可以看出，|综上所述，',
'术语规范':'肝移植手术之后|肝移植术后/肝移植手术以后|肝移植术后/在肝移植手术后|肝移植术后/肝移植手术后|肝移植术后/肝移植后患者|肝移植受者/接受肝移植手术的患者|肝移植受者/接受肝移植的患者|肝移植受者/行肝移植术的患者|肝移植受者/做了肝移植的患者|肝移植受者/肝脏移植手术|肝移植术/在手术之后|术后/手术之后|术后/病人的|患者的/病人中|患者中/有统计学的意义|有统计学意义',
'文字校对':'，，|，/。。|。/，。|。/了了，|了，',
'英文表达':'in order to |to /In order to |To /due to the fact that |because /It was found that |We found that '
}).flatMap(([tag,line])=>line.split('/').map(pair=>[...pair.split('|'),tag]));
const tokenRE=/(?:mmol|μmol|nmol|ng|mg|μg|mL|g|IU|U)\/(?:mL|dL|kg|L)|(?:mmHg|mg|kg|mL|μg|cm|mm|min|h|mol|IU)\b|\[[\d,\s\-–，]+\]|\b[A-Z][A-Z0-9/.*^-]+\b|\d+(?:\.\d+)*(?:%|‰)?|[≥≤><±=−≈⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu;
function protectedWords(d){return [...new Set([...d.terms,...termsFor(d).map(t=>t[0])])].filter(Boolean).sort((a,b)=>b.length-a.length)}
const escapeRe=t=>t.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
function polish(raw,kind,d,locked){
 const notes=[],tags=new Map(),add=(k,v)=>notes.push(note(k,v));
 if(kind==='refs'||/^\s*[\[［]\d+[\]］]\s*[A-Za-z\u4e00-\u9fff]/.test(raw)||/^(?:图|表|附表|附图)\s*\d|^注[：:]|^关键词[：:]|^Key\s*words:/i.test(raw)) return {draft:raw,notes:[note('原文保留',kind==='refs'?hints.refs:'保留题注、关键词、单位及编号，请与相应正文核对。')]};
 let draft=raw;
 const terms=new RegExp((locked||protectedWords(d)).map(escapeRe).join('|'),'gu');
 const apply=(from,to,tag)=>{
  if(!draft.includes(from)||from===to)return;
  const spans=Array.from(draft.matchAll(/“[^”]+”|「[^」]+」|\$[^$]+\$|\\\([^]*?\\\)|\x60[^\x60]+\x60|"[^"]+"/g),m=>[m.index,m.index+m[0].length,'\u0000']).concat(Array.from(draft.matchAll(terms),m=>[m.index,m.index+m[0].length,m[0]]));
  let n=0;
  draft=draft.replaceAll(from,(_,i)=>{
   if(spans.some(([a,b,t])=>i<b&&i+from.length>a&&!(i<=a&&i+from.length>=b&&to.includes(t))))return from;
   n++;return to;
  });
  if(n){if(!tags.has(tag))tags.set(tag,[]);tags.get(tag).push('“'+from+'”'+(to?'改为“'+to+'”':'删去'))}
 };
 if(kind==='title'){
  for(const c of ['的相关研究','的临床相关研究'])if(draft.endsWith(c))apply(c,'研究','题名精简');
  if(draft.startsWith('关于')&&draft.endsWith('的研究'))apply('关于','','题名精简');
  if(draft.endsWith('。'))apply('。','','题名规范');
 }
 const use=(regex,to,why)=>{for(const m of draft.matchAll(regex))apply(m[0],to(m),why)};
 if(kind!=='title'&&kind!=='en'){
  use(/(?:本研究|本文|我们)对([^，。；、]{2,44}?)进行了?(回顾性分析|统计分析|比较|评估|评价|调查|随访|分析)(?=[。，；])/g,m=>'本研究'+m[2]+m[1],'句式优化');
  use(/采用([^，。；]{2,25}?)(?:的方法|的方式)对([^，。；]{2,36}?)进行了?(比较|评估|评价|调查|随访|分析)(?=[。，；])/g,m=>'采用'+m[1]+m[3]+m[2],'句式优化');
  use(/(本次研究|本研究)(?:中)?一共(?:有|纳入了?)(\d+)(例|名)([^。；，]{1,12}?)参与(?:了)?本研究/g,m=>'本研究共纳入'+m[2]+m[3]+m[4],'精简表述');
  use(/(?:本研究|本次研究)(?:的)?(?:主要)?目的(?:是|为)(?:为了)?(探讨|分析|了解|评价|比较|明确|评估)/g,m=>'本研究旨在'+m[1],'精简表述');
  use(/(研究结果|分析结果)(?:可以看出|可以发现|可见)[，,]/g,m=>m[1]+'显示，','学术表达');
  use(/(两组|各组)(?:之间|间)的差异(没有|具有|有)统计学意义/g,m=>m[1]+'间差异'+(m[2]==='没有'?'无':'有')+'统计学意义','统计表述');
  use(/(本研究|本次研究)的(结果|数据)显示出/g,m=>'本研究'+m[2]+'显示','精简表述');
  use(/([高低])于([^。，；]{1,8}?)的水平(?=[。，；])/g,m=>m[1]+'于'+m[2]+'水平','精简表述');
 }
 const isMedical=domain(d)==='medicine';
 for(const r of rules)if(isMedical||!(/患者|临床|住院|治疗|手术|肝移植|病人|术后|预后/.test(r[0])))apply(...r);
 if(!['title','en'].includes(kind)&&/[\u4e00-\u9fff]$/.test(draft)&&draft.length>15&&!/^[（(]?\d+(?:\.\d+)+\s/.test(draft)&&!d.terms.includes(draft)) {
  draft+='。';tags.set('标点规范',['补全句末句号']);
 }
 if((raw.match(tokenRE)||[]).join('|')!==(draft.match(tokenRE)||[]).join('|')){
  draft=raw;tags.clear();add('术语保护','涉及数字、引文或字母符号，保留原文，请人工核对。');
 }
 for(const [k,v] of tags)add(k,v.join('，')+'。');
 if(/毫无疑问|充分证明|完全证明|肯定会|必然|唯一的|一定会|绝对安全|完全避免|填补.{0,8}空白|国内外首次|显然优于/.test(raw))add('证据强度','核实绝对化表述的依据。若仅有观察性证据，可按实际结果改述为“提示”或“与……相关”。');
 if(/显著|统计学意义/.test(raw)&&!/P\s*[=＜＞<>≤≥]|CI|置信区间/i.test(raw)&&['zh','results'].includes(kind))add('统计报告','本段未见对应的 P 值或置信区间。请对照表格或统计输出核实“显著”的依据。');
 if(/(?:^|[^\w])(?:a?OR|HR|RR|AUC)(?![a-z])/i.test(raw)&&/\d\.\d/.test(raw)&&!/置信区间|CI\b/i.test(raw)&&['zh','results'].includes(kind))add('统计报告','请核对主要估计值对应的置信区间是否已在正文或表格中报告。');
 const longest=raw.split(/[。！？\n]|(?<!\d)\. /).sort((a,b)=>b.length-a.length)[0];
 if(kind!=='en'&&longest.length>115&&/[，；]/.test(longest))add('句式优化','“'+longest.slice(0,15)+'…”一句约 '+len(longest)+' 字。可按研究步骤或指标拆句，保留各项数据与限定语。');
 if(kind==='intro'&&/既往研究|有研究|文献报道|研究表明/.test(raw)&&!/\[\d|［\d|\(\d{4}\)/.test(raw))add('引文核对','请在概述既往研究的位置核对引文，避免与本研究发现混淆。');
 if(kind==='title'&&len(raw)>42)add('题名结构','题名较长。可优先保留核心对象和论文贡献，再判断具体方法是否需要写入标题。');
 if(kind==='results'&&/可能是因为|其原因可能|这一现象可|推测可能|其机制/.test(raw))add('章节逻辑','本段含机制解释。请核对是否宜将解释移入讨论，并在结果中保留具体观察。');
 if(kind==='zh'&&/^方法/.test(raw)&&!/研究|分析|调查|实验|试验|回顾|设计|筛选|检索|访谈/.test(raw))add('摘要结构','请在摘要方法中核实研究设计、对象及主要评价指标。');
 if(kind==='discussion'&&/局限性|研究不足/.test(raw)&&!/可能|影响|偏倚|导致|限制|代表性|外推|推断/.test(raw))add('推论边界','建议说明这项局限影响哪一条结论，以及仍有哪些问题未得到回答。');
 if(kind==='conclusion'&&/推广|指导治疗|治疗依据|改善预后|证明|导致/.test(raw))add('证据强度','请对照研究设计和主要结果，核实因果、干预效果或推广用语的依据。');
 if(kind==='methods'&&isMedical&&/预测时点/.test(raw))add('时间顺序','请核查变量可得时间、预测时点和结局首次判定时间。');
 if(!notes.length)add('原文保留','未检出需要自动替换的表达。'+(hints[kind]||'请结合上下文核对术语和数据。'));
 return {draft,notes};
}
function review(p,s,d,terms){
 delete p.ai;
 const v=p.seed&&p.seed.raw===p.raw&&!d.terms.some(t=>p.raw.includes(t)&&!p.seed.draft.includes(t))?p.seed:polish(p.raw,s.kind,d,terms);
 p.draft=v.draft;p.notes=structuredClone(v.notes);p.status='ready';
}
function diff(a,b){
 if(a===b)return [[b,false]];
 const tok=t=>t.match(/[A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*|[\s\S]/gu)||[];
 let A=tok(a),B=tok(b),n=A.length,m=B.length;
 let pre=0,end=0;while(pre<n&&pre<m&&A[pre]===B[pre])pre++;
 while(pre+end<n&&pre+end<m&&A[n-end-1]===B[m-end-1])end++;
 const flags=new Uint8Array(m);flags.fill(1,pre,m-end);
 if((m-pre-end)*(n-pre-end)<1400000&&m>pre+end&&n>pre+end){
  const width=m+1-end-pre,mat=new Uint16Array(width*(n+1-end-pre));
  for(let i=pre;i<n-end;i++)for(let j=pre;j<m-end;j++){
   const k=(i-pre+1)*width+j-pre+1;
   mat[k]=A[i]===B[j]?mat[k-width-1]+1:Math.max(mat[k-width],mat[k-1]);
  }
  let i=n-end,j=m-end;
  while(i>pre&&j>pre){
   const k=(i-pre)*width+j-pre;
   if(A[i-1]===B[j-1]){flags[--j]=0;i--}else if(mat[k-width]>mat[k-1])i--;else j--;
  }
 }
 const result=[];
 for(let j=0;j<m;j++){const changed=!!flags[j];if(result.length&&result.at(-1)[1]===changed)result.at(-1)[0]+=B[j];else result.push([B[j],changed])}
 return result;
}

function digest(text){
 let x=2166136261;
 for(let i=0;i<text.length;i++)x=Math.imul(x^text.charCodeAt(i),16777619);
 return (x>>>0).toString(36);
}
const place=r=>r.s.name+' · 第 '+(r.i+1)+' 段';
const body=d=>all(d).filter(r=>!['refs','appendix','thanks'].includes(r.s.kind)&&! /^(图|表|附图|附表)\s*\d|^注[：:]|^关键词[：:]/i.test(r.t));
function analyze(d){
 const rows=body(d),find=(...k)=>rows.filter(r=>k.includes(r.s.kind)),hits=[],zh=find('zh'),met=find('methods'),res=find('results'),intro=find('intro'),end=find('conclusion'),disc=find('discussion'),en=find('en'),title=find('title');
 const join=arr=>arr.map(r=>r.t).join('\n');
 const article=join(rows);
 function flag(cat,label,detail,refs,level='提醒'){
  const loc=[...new Map(refs.filter(Boolean).map(r=>[r.p.id,r])).values()];
  if(!loc.length)return;
  const id='c'+digest(label+detail+loc.map(r=>r.p.id+r.t).join(''));
  hits.push({id,cat,label,detail,refs:loc,level,done:!!d.checks[id],auto:true});
 }
 if(!article)return [];
 const select=(set,reg)=>set.find(r=>reg.test(r.t));
 const clinical=domain(d)==='medicine';
 if(clinical){
 const getSample=(set,english=false)=>{
  for(const r of set) {
   const m=english?r.t.match(/(?:included|enrolled|included a total of)\s+(\d+)\s+(?:adult )?(?:recipients|patients|participants)/i):r.t.match(/(?:纳入|入组|选取|收集|共计|共)(?:了)?[^。；，\n]{0,55}?(?<![\d.])(\d{1,6})\s*(?:例|名|人(?:参加|参与|接受))|(?:^|[。；：])(\d{1,6})\s*(?:例|名)(?:成人)?(?:受者|患者|参与者|受试者)中/);
   if(m)return {n:+(m[1]||m[2]),r};
  }
 };
 const samples=['narrative','meta','basic'].includes(profile(d))?[]:[getSample(zh),getSample(en,true),getSample(met),getSample(res)].filter(Boolean);
 if(new Set(samples.map(x=>x.n)).size>1)flag('数据一致性','各处报告的样本量不同',samples.map(x=>x.r.s.name+'提取到 '+x.n+' 例').join('，')+'。请核查纳入、排除及分析人群的分母。',samples.map(x=>x.r),'重点');
 const cohortEvents=[];
 for(const arr of [zh,res]){
  const r=arr.find(r=>/(\d+)\s*(?:例|名)[（(](\d+(?:\.\d+)?)%[）)](?:出现|发生|报告|存在)/.test(r.t));
  const m=r?.t.match(/(\d+)\s*(?:例|名)[（(](\d+(?:\.\d+)?)%[）)](?:出现|发生|报告|存在)([^，。；、（(]{2,25})/);
  if(m)cohortEvents.push({r,n:+m[1],rate:+m[2],effect:m[3]});
 }
 if(cohortEvents.length===2){
  const [a,b]=cohortEvents;
  if(a.effect===b.effect&&!/肺部感染/.test(a.effect)&&(a.n!==b.n||a.rate!==b.rate))flag('数据一致性','主要事件的报告不一致','摘要与结果对“'+a.effect+'”的例数或比例表述不同，请区分分析人群与分母。',[a.r,b.r],'重点');
 }
 const event=(arr)=>{
  for(const r of arr){
   const m=r.t.match(/(\d+)\s*例[（(](\d+(?:\.\d+)?)%[）)](?:于[^，。]{0,12})?(?:发生|出现)(?:早期)?肺部感染/);
   if(m)return {r,n:+m[1],rate:+m[2],digits:(m[2].split('.')[1]||'').length};
  }
 };
 const events=[event(zh),event(res)].filter(Boolean);
 if(new Set(events.map(x=>x.n+'-'+x.rate)).size>1)flag('数据一致性','肺部感染例数或比例有差异','请对照结果部分，核实摘要中的分子、分母和四舍五入精度。',events.map(x=>x.r),'重点');
 if(samples.length&&new Set(samples.map(x=>x.n)).size===1){
  const mismatch=events.filter(x=>Math.abs(x.n*100/samples[0].n-x.rate)>0.50001*Math.pow(10,-x.digits));
  if(mismatch.length)flag('数据一致性','事件比例与总例数可能不符','按全文提取的 '+samples[0].n+' 例核算，比例与事件数不吻合。请核实是否另有分析分母。',[samples[0].r,...mismatch.map(x=>x.r)],'重点');
 }
 const designs=[...zh,...met,...intro].map(r=>[r,r.t.match(/(回顾性|前瞻性)(?:队列|观察性|临床|病例对照)?(?:研究|设计)/)?.[1]]).filter(x=>x[1]);
 if(new Set(designs.map(x=>x[1])).size>1)flag('研究设计','研究设计表述不统一','同时检出回顾性和前瞻性研究设计。请区分本研究、既往研究和未来验证。',designs.map(x=>x[0]),'重点');
 }
 const type=profile(d),cfg=profiles[type],reviewStudy=['meta','narrative'].includes(type);
 const sets={methods:met,results:res,all:rows};
 for(const [rx,label,detail,scope='methods'] of cfg.checks||[]){
  const arr=sets[scope];
  if(arr.length&&!rx.test(join(arr)))flag(cfg.name,label,detail,[arr[0]]);
 }
 if(type==='survey'&&/量表|问卷/.test(join(met))&&!/信度|效度|信效度|Cronbach|内部一致性|测量学/.test(join(met)))flag('调查工具','量表的测量依据','请核对量表版本及已有信效度证据，不要填入未经核实的系数。',[select(met,/量表|问卷/)]);
 if(type==='trial'&&/随机/.test(join(met))&&!/随机数|计算机|随机序列|区组|分层随机|随机表/.test(join(met)))flag('分组方式','核实随机分配的具体方法','检测到“随机”表述，请确认随机序列的产生及分配过程是否已有说明。',[select(met,/随机/)]);
 if(type==='meta'&&/合并效应|Meta分析|荟萃分析/i.test(article)&&res.length&&!/异质性|I²|I2|I\^2/.test(join(res)))flag('合并结果','异质性结果待核对','如进行了定量合并，请对照主要结局的效应估计、置信区间及异质性报告。',[res[0]]);
 if(type==='basic'&&/直接应用于临床|临床疗效确切|可用于患者|治愈患者/.test(join(end)))flag('推论边界','结论从实验模型延伸至临床','请检查是否具备与临床应用主张相对应的人体研究证据。',[met[0],end[0]],'重点');
 const patientStudy=clinical&&['trial','observational','prediction','diagnostic','survey','qualitative','cases'].includes(type);
 if(met.length&&patientStudy&&!/伦理|知情同意|豁免|机构审查|审查委员会/.test(join(met)))flag('研究报告','伦理与知情同意说明待核对','在已录入的方法部分未识别相关表述。核对本研究适用的审查、同意或豁免记录，勿补造编号。',[met[0]]);
 if(clinical){
 const focusTerms=[];
 function keyTerm(t){t=t?.trim().replace(/^(?:患者的|患者|术后|发生|主要结局为)/,'').replace(/[。；]$/,'');if(t&&t.length>=2&&t.length<=25&&!focusTerms.includes(t))focusTerms.push(t)}
 const stated=select(met,/主要(?:研究)?(?:结局|终点|观察指标)(?:指标)?(?:为|是|包括|：)/);
 if(stated){
  const k=stated.t.match(/主要(?:研究)?(?:结局|终点|观察指标)(?:指标)?(?:为|是|包括|：)([^。；，,（(\[、]+)/)?.[1]?.replace(/^.{0,15}(?:内新发生的|内发生的|内的|内|后的)/,'');
  keyTerm(k);
 }
 const keyrow=select(zh,/^关[键健][词字]/)||all(d).find(r=>r.s.kind==='zh'&&/^关键词/.test(r.t));
 if(keyrow)keyrow.t.replace(/^关键词[：:]/,'').split(/[；;、，,]/).forEach(t=>{if(join(title).includes(t))keyTerm(t)});
 if(!focusTerms.length){
  const goal=select([...title,...zh,...intro],/肺部感染|睡眠质量|生存率|死亡率|不良事件|生活质量|疼痛评分|并发症|焦虑症状|复发率|住院时间|依从性|再入院率/);
  if(goal)keyTerm(goal.t.match(/肺部感染|睡眠质量|生存率|死亡率|不良事件|生活质量|疼痛评分|并发症|焦虑症状|复发率|住院时间|依从性|再入院率/)?.[0]);
 }
 if(!reviewStudy&&focusTerms.length){
  for(const arr of [res,end])if(arr.length&&!focusTerms.some(t=>join(arr).includes(t)))flag('研究主线','核对'+arr[0].s.name+'与研究问题的呼应','本章未匹配到“'+focusTerms.slice(0,3).join('、')+'”。请核对是否为同义词、结局范围变化或主要发现遗漏。',[stated||keyrow||title[0]||zh[0],arr[0]]);
 }
 const timeOf=arr=>arr.filter(r=>!/敏感性分析|次要结局/.test(r.t)).map(r=>[r,r.t.match(/(?:术后|入院后|治疗后|干预后|出院后|随访)\s*(\d+\s*(?:个?月|周|天|日|年))内(?:新发生的|的|发生的)?(?:早期)?([^。，；、（(]{2,12})/)]);
 for(const [a,ma] of timeOf(met).filter(x=>x[1])){
  const key=focusTerms.find(t=>ma[2].includes(t))||ma[2];
  const b=timeOf([...zh,...res,...end]).find(([r,m])=>m&&m[2].includes(key)&&m[1].replace(/[个\s]/g,'')!==ma[1].replace(/[个\s]/g,''));
  if(b){flag('结局定义','“'+key+'”观察窗口表述不同','发现 '+ma[1]+' 和 '+b[1][1]+' 两种时间范围。请核实是否对应同一结局及相同起点。',[a,b[0]],'重点');break}
 }
 const pointList=[...zh,...intro,...met,...end].map(r=>[r,r.t.match(/(?:术后|入院后|治疗后|出院后|基线后)\s*(\d+)\s*(?:h|小时)\s*(?:为|作为|设为)(?:模型的?)?(?:风险)?预测时点/i)?.[1]]).filter(x=>x[1]);
 if(new Set(pointList.map(x=>x[1])).size>1)flag('时间顺序','预测时点表述不一','核实主分析时点及各时点的变量可得性。',pointList.map(x=>x[0]),'重点');
 const point=pointList[0]?.[0]||select(met,/预测时点|预测起点/);
 const earliest=select(met,/(术后|入院后|治疗后).{1,6}内死亡/);
 if(point&&!/预测时点.{0,16}(?:未发生|无)|排除.{0,12}内(?:已)?(?:发生|出现)|排除预测时点前|无事件风险集/.test(join(met)))flag('时间顺序','预测时点与结局发生时间需核对','逐项核对指标可得时间、首次满足结局定义的时间和预测时点仍处于风险中的人群。',[point,select(met,/采血|检验|采集/),select(res,/记录于/)],'重点');
 if(point&&earliest)flag('研究人群','排除早期死亡与预测人群的关系','请核对排除死亡的时间窗是否晚于预测时点，并说明该条件对目标人群的影响。',[point,earliest]);
 }
 const dual=select([...zh,...met],/(?:观察性|回顾性|横断面|病例对照|队列)/);
 const cause=select([...end,...zh.filter(r=>/^结论/.test(r.t))],/导致|使.{1,10}(?:降低|增加)|可有效改善|引起|造成|有效预防/);
 if(dual&&cause&&!/不能|无法|尚不足以|未证实/.test(cause.t))flag('因果表述','请核对因果用语与研究设计','请将相关性描述与干预效应分开，核对数据是否足以支持因果推断。',[dual,cause],'重点');
 if(clinical&&zh.length&&!['narrative','cases','qualitative'].includes(type)){
  const missing=['目的','方法','结果','结论'].filter(k=>!new RegExp(k+'[：:]').test(join(zh)));
  if(missing.length)flag('摘要结构','结构式摘要的要素待确认','未检出“'+missing.join('、')+'”小标题。按学校的摘要格式核对是否需要补齐。',[zh[0]]);
 }
 if(intro.length&&!/旨在|本研究|本课题|本文|本章|研究问题|研究目的|拟探讨|拟分析|探讨|考察|分析|论证|this (study|paper)|we |aim|question/i.test(join(intro)))flag('研究主线','引言中的问题待明确','核对引言是否写明要回答的问题、提出问题的依据和论证路径。',[intro.at(-1)]);
 if(disc.length&&!reviewStudy&&!/局限|不足|限制|尚需|仍需|有待|边界|适用|limitation|restrict|scope|future/i.test(join(disc)))flag('推论边界','讨论中未识别出研究局限','请说明哪些条件限制当前解释，哪些结论仍有依据。',[disc.at(-1)]);
 const over=select([...end,...disc,...zh],/充分证明|证实了?.{0,16}导致|必然导致|直接导致|彻底解决|唯一原因|明确因果|可直接用于|应广泛推广|完全避免/);
 if(over)flag('推论边界','因果或推广用语需要证据支持','请对照研究设计，区分相关性、因果解释和实际应用。核实结论是否超出数据支持范围。',[over,met[0]],'重点');
 const outside=select([...disc,...met],/交叉验证(?:之)?外|交叉验证之外|训练折之外|全队列.{0,12}方向审查/);
 const full=select([...end,...disc,...res,...met],/全部筛选步骤|完整特征筛选|全流程验证|全部特征筛选|完整重复/);
 if(outside&&full)flag('模型验证','“完整筛选”与折外步骤需逐项核对','将方向审查、参数选择、特征筛选及回归拟合与每次重抽样实际执行的步骤逐项对照。',[outside,full,select(met,/Bootstrap重抽样/)],'重点');
 const multi=select([...zh,...disc,...end,...res],/表观AUC|列线图.{0,12}AUC/i);
 const boot=select([...zh,...res,...disc],/Bootstrap.{0,14}AUC/i);
 if(multi&&boot&&/更优|高于|优于/.test(multi.t)&&!/表观/.test(multi.t))flag('模型验证','区分不同验证方式下的 AUC','请分别标明表观性能、Bootstrap 校正结果和固定变量交叉验证结果。核对与其他评分进行统计比较时采用的指标。',[multi,boot,select(res,/表观AUC/)]);
 const only=select(disc,/仅经Bootstrap|仅采用Bootstrap/i);
 if(only&&/交叉验证/.test(join([...met,...res])))flag('模型验证','内部验证方式的描述可能不完整','讨论提到仅采用 Bootstrap，方法或结果还涉及交叉验证。请区分特征筛选与最终模型验证。',[only,select(met,/内部验证.*交叉验证/)]);
 if(res.length&&end.length&&!reviewStudy){
  const ext=select(end,/(?:经|已完成|通过)外部验证/);if(ext&&!/外部验证|外部队列/.test(join(res)))flag('推论边界','结论中的外部验证缺少对应结果','未在结果中检出外部验证描述。请核查实际验证方式及相应证据。',[ext,res[0]],'重点');
  const values=new Set((join(res).match(/\d+\.\d+/g)||[]).map(Number));
  for(const r of end){const found=[...r.t.matchAll(/(?:AUC|OR|HR|RR)\s*(?:为|=|＝|达)?\s*(\d+\.\d+)/ig)].map(m=>m[1]).filter(x=>!values.has(+x));
   if(found.length)flag('数据一致性','结论中的指标待回查','结果正文中未匹配到 '+found.join('、')+'。请检查表格、数值精度和对应的模型。',[r,select(res,/AUC|OR|HR|RR/i)||res[0]]);
  }
 }
 for(const pair of [['肝移植受者','肝移植患者'],['SVM-RFE','SVM RFE'],['术后早期肺部感染','术后早期肺感染'],['他克莫司','他克莫斯'],['受试者','受试对象'],['Meta分析','Meta 分析'],['受试者工作特征曲线','受试者操作特征曲线'],['标准差','标准偏差']]){
  const a=rows.find(r=>r.t.includes(pair[0])),b=rows.find(r=>r.t.includes(pair[1]));
  if(a&&b)flag('术语一致性','“'+pair[0]+'”与“'+pair[1]+'”','如指代同一对象，请统一命名。引文原题和不同研究对象可保持原貌。',[a,b]);
 }
 if(!clinical){
  const units=[...res,...find('proof','argument','design','theory')];
  const values=new Set(join(units).match(/\d+(?:\.\d+)?[%％]/g)||[]);
  if(units.length)for(const x of [...zh,...en,...end]){
   const extras=[...new Set(x.t.match(/\d+(?:\.\d+)?[%％]/g)||[])].filter(t=>![...values].some(v=>parseFloat(v)===parseFloat(t)));
   if(extras.length)flag('数据一致性','百分比需要回查','正文证据段未直接匹配 '+extras.slice(0,6).join('、')+'。请核对图表、指标含义与舍入精度。',[x,units[0]]);
  }
  const review=find('review');
  if(review.length>1&&!/分歧|然而|差异|争议|一致|尚未|不同|相比|不足|contradict|however|differ|gap|whereas/i.test(join(review)))flag('证据综合','文献之间的关系待核对','请说明各来源支持或质疑了什么，依论点组织已有研究。',[review.at(-1)]);
  const prem=find('theory'),proof=find('proof');
  if(type==='theory'&&proof.length&&!prem.length&&!/设|假定|条件|定义|假设|given|suppose|assum|let /i.test(join(proof)))flag('论证结构','命题的适用条件待核对','逐项确认推导依赖的定义和假设。',[proof[0]]);
  const claim=select([...end,...disc,...zh,...en],/所有情形|毫无例外|普遍适用|唯一解释|universal(?:ly)?|in all cases|without exception/i);
  if(claim)flag('推论边界','请核实全称断言','检查材料或证明是否覆盖所称范围，保留不能排除的例外。',[claim,units[0]]);
 }
 const seen=new Map();
 for(const r of rows){
  const key=r.t.replace(/\s/g,'');if(key.length<40)continue;
  if(seen.has(key))flag('篇章重复','发现相同段落','该段在正文中重复出现，请核对是否需要保留。',[seen.get(key),r]);else seen.set(key,r);
 }
 return hits;
}
function stamp(d){return digest(JSON.stringify([config(d),d.terms,d.sections.map(s=>[s.name,s.kind,s.guide||'',s.items.map(p=>[p.id,p.sub,out(p)])])]))}
function fromAI(d){
 const rows=all(d),index=new Map(rows.map(r=>[r.p.id,r])),stampNow=stamp(d),hits=[];
 const add=(group,target)=>{
  if(!group)return;
  for(const item of group.issues||[]){
   const refs=[...new Set([target,...(item.refs||[]).map(x=>index.get(x.id))].filter(Boolean))];
   hits.push({...item,refs,quotes:item.refs,cat:'AI · '+item.cat,auto:true,ai:true,stale:group.stamp!==stampNow,done:!!d.checks[item.id]});
  }
 };
 add(d.aiReport);
 for(const v of d.consults||[])if(v.stamp===stampNow)add(v,index.get(v.target));
 for(const s of d.sections)add(s.analysis);for(const r of rows)add(r.p.ai,r);
 return hits;
}
function issues(d){
 const manual=all(d).flatMap(r=>r.p.flags.map(f=>({...f,refs:[r],cat:'手动标记',auto:false})));
 const hits=[...manual,...fromAI(d),...analyze(d),...(typeof Lab==='undefined'?[]:Lab.checks(d))];
 return [...new Map(hits.map(x=>[x.id,x])).values()];
}
function extract(d){
 const rows=body(d),sub=(...k)=>rows.filter(r=>k.includes(r.s.kind));
 const take=(arr,regex)=>arr.find(r=>regex.test(r.t)),type=profile(d);
 const abs=sub('zh'),intro=sub('intro'),met=sub('methods'),res=sub('results'),conc=sub('conclusion'),disc=sub('discussion'),eng=sub('en');
 const absPart=(label)=>{
  const re=new RegExp('(?:^|[。\\s])(?:【|\\[)?'+label+'(?:】|\\]|[：:])\\s*([^\\n]*?)(?=(?:【|\\[)?(?:目的|方法|结果|结论|关键词)(?:】|\\]|[：:])|$)');
  for(const r of abs){const m=r.t.match(re);if(m)return {...r,t:m[1]}}
 };
 const chunks=t=>t.replace(/^(?:目的|方法|结果|结论|背景|Objective|Methods|Results|Conclusion)[：:]\s*/i,'').match(/[^。！？\n]+[。！？]?/g)||[];
 const items=[];
 function get(label,r,pattern,count=1){
  const lines=r?chunks(r.t):[];
  const segments=pattern?lines.filter(t=>pattern.test(t)):[];
  const selected=(segments.length?segments:lines).slice(0,count);
  const text=selected.join('');if(label==='模型表现'&&items.some(v=>v.text===text))return;items.push({label,ref:r,text});
 }
 get('研究目的',absPart('目的')||take(intro,/本研究|本文|旨在|拟探讨|this paper|we /i)||intro.at(-1)||take(eng,/^Objective/i)||abs[0]||eng[0]||sub('title')[0],/本研究|旨在|探讨|分析|评估|评价/);
 if(domain(d)!=='medicine'&&!['cases','meta','qualitative'].includes(type)){
  const theory=sub('theory','review'),evidence=sub('argument','proof','results','design'),last=sub('limits','discussion','conclusion');
  const named={theory:['定义与前提','推导与证明'],interpretation:['概念与语境','论据与阐释'],narrative:['综述范围','分歧与综合'],algorithmic:['任务与方法','验证与性能'],engineering:['设计与约束','验证与权衡'],caseStudy:['案例与材料','案例分析'],econometric:['识别策略','估计与检验']}[type]||['方法与材料','主要发现或论点'];
  get(named[0],absPart('方法')||met[0]||theory[0]||take(eng,/^Methods/i));
  get(named[1],absPart('结果')||evidence[0]||take(eng,/^Results/i),null,2);
  get('解释与讨论',disc[0]||evidence.at(-1));
  get('结论与贡献',absPart('结论')||conc[0]||take(eng,/^Conclusion/i),null,2);
  const limit=/局限|限制|有待|边界|尚需|仍需|适用|limitation|future|restricted|scope/i;
  get('适用范围与局限',sub('limits')[0]||take(last,limit),limit);
 }else{
 const shape={
  cases:['病例特点',/患者|主诉|病史/,'诊疗经过',/就诊|诊断|治疗|手术/],
  meta:['检索与筛选',/检索|数据库|筛选/,'纳入研究',/纳入.{0,20}(?:项|篇|研究)/],
  narrative:['综述范围',/综述|检索|回顾/,'争议与空白',/争议|分歧|尚未|缺乏|不足/],
  basic:['实验设计',/实验|分组|样本/,'观察指标',/测定|检测|指标|表达水平/],
  qualitative:['取样与访谈',/访谈|抽样|取样/,'分析方法',/编码|分析法|主题分析/],
  diagnostic:['研究设计',/纳入|研究设计|分析/,'参考标准',/参考标准|参照标准|金标准|病理/],
  survey:['调查设计',/调查|抽样|纳入/,'调查指标',/主要观察指标|主要结局|问卷|量表/],
  trial:['试验设计',/纳入|分组|随机/,'主要终点',/主要终点|主要结局|主要观察指标/]
 }[type]||['研究设计',/纳入|研究设计|回顾性|前瞻性|设计/,'主要结局',/主要结局|主要终点|结局为|为结局|主要观察指标/];
 get(shape[0],take(met,shape[1])||absPart('方法')||met[0]||take(eng,/^Methods/i),shape[1],1);
 get(shape[2],take(met,shape[3])||take(abs,shape[3])||take([...res,...disc,...intro],shape[3]),shape[3]);
 get(type==='narrative'?'核心论点':'主要发现',absPart('结果')||take(res,/发生率|比例|检出率|结果|差异|主题|观察到/)||res[0]||take(eng,/^Results/i)||abs[1],null,2);
 const model=take(res,/表观AUC|校正.{0,7}AUC/i)||take(abs,/^结果.*AUC/i)||take(res,/交叉验证AUC/i);
 if(model&&['prediction','diagnostic','general','observational'].includes(type))get('模型表现',model,/表观AUC|校正.{0,7}AUC|交叉验证.{0,3}AUC|列线图.{0,7}AUC/i,3);
 get('研究结论',absPart('结论')||conc[0]||take(eng,/^Conclusion/i)||disc[0],null,2);
 get('局限与展望',take(disc,/局限|不足之处/)||take(disc,/尚需|仍需|有待/)||take(conc,/尚需|仍需|有待/),/局限|尚需|仍需|有待|不足之处/,2);
 }
 const words=protectedWords(d).filter(t=>t&&rows.some(r=>r.t.includes(t))).map(t=>({t,n:rows.reduce((n,r)=>n+r.t.split(t).length-1,0)})).sort((a,b)=>b.n-a.n).slice(0,15);
 return {items,words};
}
function academicExample(){
 const d=makeTemplate(create('城市树冠与夏季地表温度'),'empirical');
 d.demo=true;d.field='science';d.current=d.sections[3].id;
 function put(index,raw,draft='',notes=[]){
  const p=para(raw);
  if(draft){p.seed={raw,draft,notes:notes.map(a=>note(...a))};review(p,d.sections[index],d)}
  d.sections[index].items.push(p);return p;
 }
 put(0,'关于城市街区树冠覆盖与夏季地表温度关系的研究','城市街区树冠覆盖与夏季地表温度的关系',[['标题聚焦','将两个核心变量前置，保留空间尺度与季节限定。']]).status='adopted';
 put(1,'本文比较同一城市各街区的树冠覆盖率与夏季午后地表温度。树冠覆盖率较高的街区地表温度较低。');
 put(2,'We compared tree canopy cover and summer afternoon land surface temperature across neighbourhoods in one city.');
 put(3,'在城市当中，树木的遮阴对于缓解夏季高温有着非常重要的作用。但是，对于不同街区来说，树冠覆盖与地表温度之间的关系还不是很明确。','树木遮阴有助于缓解城市夏季高温。然而，不同街区的树冠覆盖率与地表温度有何关系，仍需进一步研究。',[['明确问题','用具体的街区尺度和两个变量界定研究问题，删去“非常重要”等程度修饰。'],['统一术语','与方法部分一致，使用“树冠覆盖率”指代实际测量指标。']]);
 put(3,'本研究的主要目的是为了比较同一城市不同街区的树冠覆盖率与夏季午后地表温度，从而能够为街区绿化提供参考。','本研究比较同一城市不同街区的树冠覆盖率与夏季午后地表温度，为街区绿化提供参考。',[['精简目的','删除“主要目的是为了”，由主语直接引出比较任务。'],['限定范围','保留“同一城市”和“夏季午后”，避免将观察延伸到其他地区或时段。']]);
 put(3,'这一比较关注的是街区尺度上的差异，尚不能区分树冠遮阴和街区建筑形态的影响。');
 put(4,'将同一城市的街区作为分析单元，比较同一时段影像中的树冠覆盖率和地表温度。');
 put(5,'树冠覆盖率较高的街区，夏季午后的平均地表温度较低。');
 put(6,'街区间的差异也可能与建筑密度有关。本研究仅观察一个城市，结果能否推广到其他气候区尚不明确。');
 const conclusion=put(7,'由此可以看出，增加树冠覆盖必然导致所有城市的地表温度降低。');
 conclusion.flags.push({id:uid(),label:'结论是否超出观察范围',detail:'研究只比较了一个城市的街区，请核查因果措辞和外推范围。',done:false});
 return d;
}
function example(){
 const d=create('医学学位论文');d.demo=true;d.current=d.sections[3].id;d.profile='survey';
 function put(index,raw,draft='',notes=[],status=draft?'ready':'pending'){
  const p=para(raw);
  if(draft){
   p.seed={raw,draft,notes:notes.map(a=>note(...a))};
   review(p,d.sections[index],d);
   if(status==='adopted')saveVersion(p,'采纳前');
  }
  p.status=status;d.sections[index].items.push(p);return p;
 }
 put(0,'关于住院患者睡眠质量及其相关因素的研究','住院患者睡眠质量及其相关因素分析',[['题名精简','去掉“关于……的研究”，直接呈现研究人群和观察指标。']],'adopted');
 put(1,'目的：本研究的目的是了解住院患者的睡眠质量，并对相关因素进行分析。','目的：描述住院患者的睡眠质量，分析其相关因素。',[['精简表述','删除重复的目的提示语，分别列明描述和分析两个目标。']],'adopted');
 put(1,'方法：本研究采用了横断面调查的方法，通过问卷收集了住院患者的一般资料和睡眠相关信息。','方法：采用横断面调查，通过问卷收集住院患者的一般资料及睡眠相关信息。',[['术语规范','保留研究设计名称，精简方法描述。']],'adopted');
 put(1,'结果：研究结果显示，不同病区住院患者的睡眠质量存在着差异。','结果：不同病区住院患者的睡眠质量存在差异。',[['精简表述','省略重复的结果提示语。'],['统计报告','正式稿请补充具体指标、差异方向和效应估计。']]);
 put(1,'结论：住院患者的睡眠质量可能与病区环境有关。');
 put(1,'关键词：住院患者；睡眠质量；横断面调查');
 put(2,'Objective: To describe sleep quality and its correlates among hospitalized patients.','Objective: To describe sleep quality and its correlates among hospitalized patients.',[['原文保留','研究对象和主要观察指标与中文目的一致。']],'kept');
 put(2,'Methods: We collected demographic and sleep-related data through a cross-sectional survey.');
 put(3,'睡眠是维持人体正常生理功能非常重要的一个环节。在住院期间，患者可能会受到疾病本身、医院环境以及心理因素等多方面的影响，进而出现不同程度的睡眠问题。因此，了解住院患者的睡眠质量及其相关因素具有十分重要的意义。','睡眠对维持人体正常生理功能具有重要作用。住院期间，疾病、病区环境及心理因素均可能影响患者的睡眠质量。因此，有必要评估住院患者的睡眠质量，并分析其相关因素。',[
 ['学术表达','将“非常重要的一个环节”改为“具有重要作用”，减少口语化修饰。'],
 ['精简冗余','合并影响因素与睡眠问题的表述，保留“可能”这一限定。'],
 ['逻辑衔接','明确提出评估睡眠质量和分析相关因素两项研究任务。']]);
 const mark=put(3,'目前，国内外已经有很多学者对住院患者的睡眠质量进行了相关研究。但是，由于不同研究选取的患者群体、调查工具以及评价标准不完全相同，研究结果之间存在着一定的差异。','既往研究已关注住院患者的睡眠质量。然而，研究人群、调查工具及评价标准的差异限制了不同研究结果的可比性。',[
 ['精简冗余','以“既往研究”概括已有工作，省去重复的研究描述。'],
 ['术语规范','将“选取的患者群体”统一为“研究人群”。'],
 ['逻辑衔接','说明研究间差异与结果可比性的关系。']]);
 mark.flags.push({id:uid(),label:'补充文献依据',detail:'核对不同调查工具和评价标准的文献及引文位置。',done:false});
 put(3,'病区环境是与患者住院期间睡眠质量有关系的因素之一，但不同病区之间的差异还需要进一步研究。','病区环境可能与住院患者的睡眠质量相关，病区间差异仍需进一步研究。',[['学术表达','保留关联性描述，减少重复限定。']],'adopted');
 put(3,'因此，本研究的目的是分析住院患者的睡眠质量及其相关因素。');
 put(4,'本研究采用横断面调查设计，通过便利抽样纳入研究期间符合条件的住院患者。');
 put(4,'主要观察指标为睡眠质量。采用问卷收集一般资料和病区环境信息。');
 put(4,'比较不同病区患者的睡眠质量，分析病区环境与睡眠质量的关联。');
 put(5,'本研究结果显示，不同病区患者的睡眠质量存在着差异。');
 put(5,'不同病区的问卷有效回收率见调查流程图。');
 put(6,'本研究发现，不同病区住院患者的睡眠质量存在差异。');
 put(6,'本研究采用横断面设计，无法确定病区环境与睡眠质量之间的因果关系，仍需进一步研究。');
 put(7,'住院患者的睡眠质量可能与病区环境有关。');
 const r=d.sections[5].items[0];
 r.flags.push({id:uid(),label:'核实统计结果',detail:'请根据原始输出写明组间差异的方向和估计值。',done:false});
 return d;
}

function liverExample(){
 const d=create("肝移植学位论文");d.profile="observational";d.demo=true;d.current=d.sections[3].id;
 function put(index,raw,draft='',notes=[],status=draft?'ready':'pending'){
  const p=para(raw);
  if(draft){
   p.seed={raw,draft,notes:notes.map(a=>note(...a))};
   review(p,d.sections[index],d);
   if(status==='adopted')saveVersion(p,'采纳前');
  }
  p.status=status;d.sections[index].items.push(p);return p;
 }
 put(0,'关于肝移植术后早期肺部感染危险因素的研究','肝移植术后早期肺部感染的危险因素分析',[['题名精简','删去“关于……的研究”，突出研究对象及主要结局。']],'adopted');
 put(1,'目的：本研究的目的是探讨肝移植术后早期肺部感染发生的相关危险因素。','目的：探讨肝移植术后早期肺部感染的危险因素。',[['精简表述','删除重复的目的提示语，使核心问题更突出。']],'adopted');
 put(1,'方法：本研究采用了回顾性队列研究设计，对接受肝移植的患者的围术期资料进行了分析。','方法：采用回顾性队列研究设计，分析肝移植受者的围术期资料。',[['术语规范','统一使用“肝移植受者”。'],['精简表述','以“分析”直接引出研究资料。']],'adopted');
 put(1,'结果：本研究结果显示，感染组与未感染组的部分围术期指标存在着差异。','结果：感染组与未感染组的部分围术期指标存在差异。',[['精简表述','省略重复的结果提示语。'],['统计报告','正式稿请补充具体指标、效应量和置信区间。']]);
 put(1,'结论：围术期指标可能有助于识别肝移植术后早期肺部感染高风险受者。');
 put(2,'Objective: To identify risk factors for early pulmonary infection after liver transplantation.','Objective: To identify risk factors for early pulmonary infection after liver transplantation.',[['原文保留','研究对象和结局与中文目的一致。']],'kept');
 put(2,'Methods: We retrospectively analyzed perioperative data from liver transplant recipients.');
 put(3,'肝移植是目前治疗终末期肝病最为有效的手段之一。随着外科手术技术的不断进步以及免疫抑制剂的广泛应用，肝移植受者的术后生存率得到了显著提高。但是，术后感染仍然是影响肝移植受者预后的重要因素之一。','肝移植是治疗终末期肝病的有效手段之一。随着外科技术的进步及免疫抑制剂的广泛应用，肝移植受者的术后生存率显著提高。然而，术后感染仍是影响肝移植受者预后的重要因素。',[
 ['学术表达','删去“最为”，避免缺乏直接比较依据的最高级表述。'],
 ['精简冗余','将“外科手术技术的不断进步”精简为“外科技术的进步”。'],
 ['逻辑衔接','以“然而”引出术后感染问题，突出下文的研究重点。']]);
 const mark=put(3,'在肝移植术后的各种感染当中，肺部感染是比较常见的一种感染类型。由于患者术后需要使用免疫抑制剂，再加上机械通气等多种因素的影响，肺部感染的发生风险可能会增加。','肺部感染是肝移植术后较常见的感染类型。术后使用免疫抑制剂、机械通气等因素可能增加受者发生肺部感染的风险。',[
 ['精简冗余','将句首的范围限定融入主句，避免反复使用“感染”。'],
 ['术语规范','以“受者”指代接受肝移植的患者，统一全文用语。'],
 ['证据强度','保留“可能”，提示相关因素的作用仍需证据支持。']]);
 mark.flags.push({id:uid(),label:'补充文献依据',detail:'核对机械通气与肺部感染风险相关的文献及引文位置。',done:false});
 put(3,'目前来说，既往研究对感染的观察时间和诊断标准并不完全一致，这就使得不同研究之间的结果比较存在一定的困难。','既往研究采用的感染观察窗口和诊断标准不尽一致，限制了研究结果的可比性。',[['学术表达','明确可比性受限的原因，删除口语化连接词。']],'adopted');
 put(3,'因此，本研究的目的是分析肝移植术后早期肺部感染的相关因素，为围术期风险评估提供参考。');
 put(4,'本研究采用回顾性队列设计，收集肝移植受者术前、术中及术后的相关临床资料。');
 put(4,'主要结局为术后1个月内新发生的肺部感染。');
 put(4,'采用多因素Logistic回归分析围术期指标与早期肺部感染的关联。');
 put(5,'本研究结果显示，两组受者的部分围术期指标存在着差异。');
 put(5,'多因素分析提示，部分围术期指标与肝移植术后早期肺部感染相关。');
 put(6,'本研究发现，肝移植术后早期肺部感染与多项围术期指标相关。');
 put(6,'本研究为单中心回顾性研究，研究结果尚需要进一步验证。');
 put(7,'围术期指标可能有助于识别肝移植术后早期肺部感染高风险受者。');
 const r=d.sections[5].items[0];
 r.flags.push({id:uid(),label:'核实统计结果',detail:'请根据原始输出写明组间差异的方向和估计值。',done:false});
 return d;
}
return {scholar:S,domain,config,profiles,profile,digest,stamp,fromAI,makeTemplate,termsFor,chapters,states,glossary,uid,out,done,all,len,note,para,section,create,saveVersion,hints,protectedWords,polish,review,diff,place,analyze,issues,extract,academicExample,example,liverExample,tokenRE};
})();
if(typeof module!=='undefined')module.exports=Engine;
