"use strict";
const Studio=(()=>{
 const tabs=[['overview','LayoutGrid','概览'],['logic','GitFork','逻辑图'],['checks','ListChecks','核对与待办'],['experts','GraduationCap','评审与答辩'],['compare','GitCompare','版本对比'],['submit','ClipboardCheck','投稿检查'],['settings','SlidersHorizontal','偏好与用量']];
 const levels=['严重','重要','一般'];
 let active='overview',focus=0,scope='all',reviewText='',changedRows=[],comparisonTitle='',preview=null;
 const ranges={all:'全部待办',0:'严重',1:'重要',2:'一般',facts:'全文一致性',refs:'引文与文献',done:'已解决'};
 const act=(id,icon,label,cls='btn white sm',value='')=>button('lab-'+id,icon,label,cls,value);
 const nav=(id,t,icon='ChevronRight',cls='location')=>button('studio',icon,t,cls,id);
 const ask=(id,label,cls='btn blue sm',pid='')=>Advisor.online?button('ai-consult-'+id,'Sparkles',label,cls,pid):'';
 const section=(title,desc,body,buttons='')=>'<section class="surface block labBlock"><div class="row split wrap"><h2>'+esc(title)+'</h2><div class="row wrap">'+buttons+'</div></div>'+(desc?'<p class="description">'+esc(desc)+'</p>':'')+body+'</section>';
 const group=content=>'<div class="row wrap labGroup">'+content+'</div>';
 const format=(x,max=140)=>esc(x.length>max?x.slice(0,max)+'…':x);
 const rank=x=>tag(levels[Lab.severity(x)],['orange','violet','sample'][Lab.severity(x)]);
 const ref=r=>r?'<div class="evidenceLine">'+loc(r)+'<p>'+format(r.t,240)+'</p></div>':'';
 const none=t=>'<p class="notice">'+ico('Info')+esc(t)+'</p>';
 const entry=(key,icon,title,subtitle)=>'<button type="button" class="labEntry" data-act="studio" data-id="'+key+'"><i>'+ico(icon,21)+'</i><span><b>'+esc(title)+'</b><small>'+esc(subtitle)+'</small></span>'+ico('ChevronRight',16)+'</button>';
 function overview(rows,open){
  const done=rows.filter(x=>E.done(x.p)).length,important=open.filter(x=>!Lab.severity(x)),changed=Lab.delta(d);
  const counts=[[done+' / '+rows.length,'已确认段落','submit'],[important.length,'优先核对','checks'],[changed.length,'增量候选','submit'],[d.consults?.length||0,'评审与问答','experts']];
  const metrics='<div class="labMetrics">'+counts.map(([n,t,k])=>'<button data-act="studio" data-id="'+k+'"><strong>'+n+'</strong><span>'+t+'</span></button>').join('')+'</div>';
  const cards='<div class="labEntries">'+[
   ['logic','GitFork','全文逻辑图','沿研究问题追溯论证与结论'],
   ['checks','ScanSearch','一致性与引文检查','核对数字、术语和引用编号'],
   ['experts','GraduationCap','模拟评审与答辩','按专家角色阅读意见、练习回答'],
   ['compare','GitCompare','版本对比','对比两稿，查看增删和遗留问题'],
   ['submit','ClipboardCheck','投稿前检查','排查未确认修改，生成修订副本'],
   ['settings','SlidersHorizontal','阅读与用量','字号、行距、深色模式和预算']
  ].map(x=>entry(...x)).join('')+'</div>';
  const todo=open.slice(0,3).map(x=>'<div class="labTodo">'+rank(x)+'<span>'+esc(x.label)+'</span>'+(x.refs[0]?loc(x.refs[0]):'')+'</div>').join('');
  return section(d.name,'按原文和已采纳的修改核对。未确认的建议不会写入当前正文。',metrics,button('papers','Files','论文工作台','btn white sm')+button('resume','BookOpen','继续审阅','btn blue sm'))+
   cards+section('优先处理','按严重程度排序，点击位置返回原文。',todo||none('暂无待处理的线索。请另行确认引用、图表和统计结果。'),nav('checks','全部待办'))+
   section('审阅指南','用一段虚构稿件练习标记、采纳、恢复与导出，不改动当前论文。',group(act('tour','BookOpen','开始演示')+button('help','CircleQuestionMark','使用说明','btn white sm')));
 }
 function logic(hits){
  const steps=Lab.path(d,hits),chosen=steps[focus]||steps[0];
  const map='<div class="mind">'+steps.map((x,i)=>'<button type="button" data-act="lab-node" data-id="'+i+'" aria-pressed="'+(focus===i)+'" class="node n'+(['已有依据','待核对','重点核对'].indexOf(x.state))+'"><small>0'+(i+1)+'</small><b>'+x.label+'</b><span>'+x.state+'</span></button>').join('')+'</div>';
  return section('全文逻辑图','选择节点查看原文和修改建议。颜色反映已找到的依据与待办，不能替代学术判断。',map,button('page','GitFork','全文逻辑审查','btn white sm','logic'))+
   section(chosen.label,chosen.tip,(chosen.ref?ref(chosen.ref):none('当前未定位到对应内容，请核对实际章节结构。'))+chosen.issues.map(issueHtml).join(''));
 }
 function checks(hits){
  const open=hits.filter(x=>!x.done),facts=x=>/一致性|术语|数据|定义|推论|因果|研究设计|时间|数值/.test(x.cat),refs=x=>x.cat==='引文核对';
  const select=k=>k==='done'?hits.filter(x=>x.done):k==='all'?open:open.filter(x=>k==='refs'?refs(x):k==='facts'?facts(x):Lab.severity(x)===Number(k));
  const body='<div class="filters labFilters">'+['all','0','1','2','facts','refs','done'].map(k=>act('scope','',ranges[k]+' '+select(k).length,k===scope?'selected':'',k)).join('')+'</div>';
  const list=select(scope);
  return section('核对与待办','一致性检查以段落文字为线索，请区分组别与时间。文献检查识别方括号编号、连续编号和重复 DOI，未联网验证文献真实性。',body+(list.length?list.map(x=>'<div class="labIssue">'+rank(x)+issueHtml(x)+'</div>').join(''):none('本项没有匹配的待办。自动编号、脚注或图表中的引用需单独核对。')),button('mark','Plus','标记问题','btn white sm')+act('save','Download','导出清单'));
 }
 function assessment(hits){
  const list=Lab.quality(d,hits),tasks=list.map(x=>'<details><summary>'+esc(x.name)+tag(x.label,x.issues.length?'orange':x.ref?'green':'gray')+'</summary><div class="reading"><p>'+esc(x.tip)+'</p>'+ref(x.ref)+x.issues.slice(0,3).map(issueHtml).join('')+'</div></details>').join('');
  return section('论文质量评估','本地报告依据原文措辞和未处理问题生成。仅凭单篇文稿无法判定外部创新性。','<div class="rubric">'+tasks+'</div>',act('quality','FileDown','下载报告')+ask('quality','AI 深度评估'));
 }
 function experts(hits){
  const studies=Advisor.online?section('选择审稿视角','每次先核对模型、计费与发送材料。独立评审均为模拟意见，不代表实际录用、盲审或答辩结果。',group(ask('journal','期刊审稿人')+ask('master','硕士盲审')+ask('phd','博士盲审')+ask('defense','答辩提问')+ask('panel','多模型联合审阅','btn white sm')),button('ai-settings','Settings2','模型设置','btn white sm')):none('本地版可查看已导入的评审记录，并使用本地评估和答辩练习。');
  const stamp=E.stamp(d);
  const reports=(d.consults||[]).map((x,i)=>'<button class="labReceipt" data-act="lab-report" data-id="'+i+'"><div><b>'+esc(x.mode)+'</b> '+(stamp===x.stamp?'':tag('正文有变动','gray'))+'<small>'+esc(x.model)+' · '+when(x.time)+'</small></div><span>'+format(x.question||x.overview[0]?.text||'',65)+'</span>'+ico('ChevronRight',16)+'</button>').join('');
  const practice=Lab.path(d,hits).map((x,i)=>'<details><summary>'+['为什么选这一课题？','相比已有研究，问题还缺哪一环？','核心研究问题怎样转化为可检验的命题？','选择这一方法的依据是什么？替代方案有哪些？','哪一条证据最能支撑你的主张？','哪些替代解释尚未排除？','如果只保留一个结论，会怎样限定它的适用范围？'][i]+'</summary><div class="reading"><p>'+esc(x.tip)+'</p>'+(ref(x.ref)||none('请准备本题对应的材料。'))+x.issues.slice(0,2).map(q=>'<p>'+esc(q.detail)+'</p>').join('')+'</div></details>').join('');
  return studies+section('评审与问答记录','本稿最近 40 份结果。联合评审按角色分别保留，最后生成共识与分歧。',reports||none('尚无记录。可先使用下方本地评估。'))+assessment(hits)+section('答辩练习','先试着回答，再展开核对原文和应答思路。','<div class="rubric">'+practice+'</div>');
 }
 function report(i){
  const x=d.consults?.[+i];if(!x)return;
  const target=byId(x.target);
  const stale=x.stamp!==E.stamp(d);
  const items=x.overview.map(v=>'<div class="adviceText"><h3>'+esc(v.label)+'</h3><p>'+esc(v.text)+'</p>'+((v.refs||[]).map(a=>{const r=byId(a.id);return r&&r.t.includes(a.quote)?'<div class="sourceQuotes"><q>'+esc(a.quote)+'</q>'+loc(r)+'</div>':''}).join('')||'<small>未匹配到当前原句，请人工核对。</small>')+'</div>').join('');
  dialog(x.mode,note(x.model+' · '+when(x.time))+(stale?none('正文或设置有变化，请重新核对评审意见。'):'')+(x.question?'<h3>'+esc(x.question)+'</h3>':'')+items+
   (x.issues||[]).map(q=>'<p class="notice">'+esc(q.label+'　'+q.detail)+'</p>').join('')+
   (x.draft?'<div class="miniPaper"><b>候选修改稿</b><p>'+esc(x.draft)+'</p></div>':'')+
   group(act('saveReport','Download','保存报告','btn white sm',String(i))+(target?loc(target)+(Advisor.online?act('again','MessageSquareText','继续追问','btn white sm',target.p.id):''):'')+(x.draft&&target&&!stale?act('draft','Pencil','核对并编辑候选稿','btn blue sm',String(i)):'')),'',null,true);
 }
 function submit(rows,hits){
  const open=hits.filter(x=>!x.done),todo=rows.filter(x=>!E.done(x.p)),held=rows.filter(x=>x.p.ai?.held);
  const stamp=E.stamp(d),stale=rows.filter(x=>x.p.ai?.stamp&&x.p.ai.stamp!==stamp&&!E.done(x.p));
  const delta=Lab.delta(d);
  const item=(title,refs)=>'<details><summary>'+title+tag(String(refs.length),refs.length?'orange':'green')+'</summary><div class="reading">'+(refs.map(x=>'<div class="labTodo">'+loc(x)+'<span>'+esc(x.reason||E.states[x.p.status])+'</span></div>').join('')||'无匹配项')+'</div></details>';
  const emptyCh=d.sections.filter(s=>!s.items.length);
  return section('投稿前检查',rows.length?'请逐项清理待办，保留有依据的例外。此表不判断稿件能否发表。':'请先录入原文。','<div class="rubric">'+item('未确认段落',todo)+item('受保护的模型稿',held)+item('正文变动后需复核的意见',stale)+
   '<details><summary>待处理问题 '+tag(String(open.length),'orange')+'</summary><div class="reading">'+open.map(issueHtml).join('')+'</div></details>'+
   '<details><summary>未录入的章节 '+tag(String(emptyCh.length),'sample')+'</summary><div class="reading">'+emptyCh.map(s=>button('section','FileText',s.name,'location',s.id)).join('')+'</div></details></div>'+
   group(nav('checks','查看待办')+act('save','FileDown','下载检查表')),button('resume','BookOpen','继续审阅','btn blue sm'))+
   section('增量审阅','按上次 AI 逐段审阅时的原文、相邻段落、主要章节、关联术语和设置变化筛选。没有历史基线的段落也会入选。跳过已确认段落。长文仍会参考全文上下文。','<div class="rubric">'+item('本轮候选段落',delta)+'</div>',Advisor.online?button('ai-increment','RefreshCcw','AI 增量审阅','btn blue sm'):'')+
   section('交付文稿','正文稿仅使用已采纳的修改。若需保留样式、表格和插图，请选择原 Word 文件生成带修订痕迹的副本。',group(act('word','FilePenLine','生成 Word 修订副本','btn blue sm')+button('download','Columns3','三栏对照稿','btn white sm','report')+button('download','FileText','正文稿','btn white sm','clean')+button('download','FileJson','JSON 备份','btn white sm','backup')));
 }
 function version(){
  const input=(label,id,alt)=>'<label class="field">'+label+'<select id="'+id+'">'+(alt?'<option value="file">从文件选择</option>':'')+docs.map(x=>'<option value="'+x.id+'" '+(!alt&&x===d?'selected':'')+'>'+esc(x.name)+'</option>').join('')+(!alt?'<option value="file">从文件选择</option>':'')+'</select><input type="file" id="'+id+'File" accept=".docx,.txt,.md,.json" '+(alt?'':'hidden')+'></label>';
  return section('论文版本对比','从本机选择初稿和修改稿，或直接选择工作台中的论文。按章节和段落对齐，未确认的建议按原文处理。文件不上传。','<div class="settingGrid">'+input('初稿','baseline',true)+input('修改稿','latest',false)+'</div>'+group(act('compare','GitCompare','开始对比','btn blue sm'))+'<div id="compared" aria-live="polite"></div>');
 }
 function marks(parts){
  return parts.map(x=>x.changed?(x.a?'<del>'+esc(x.a)+'</del>':'')+(x.b?'<ins>'+esc(x.b)+'</ins>':''):esc(x.a)).join('');
 }
 async function compare(){
  const box=$('#compared');box.textContent='正在对齐章节和段落…';
  try{
   const pick=async id=>{
    const key=$('#'+id).value;
    if(key!=='file')return docs.find(x=>x.id===key);
    const file=$('#'+id+'File').files[0];if(!file)throw Error('请为两个版本选择文件或工作台中的论文。');
    return M.readFile(file);
   };
   const pair=await Promise.all(['baseline','latest'].map(pick));
   if(!box.isConnected)return;
   const [a,b]=pair;if(a===b)throw Error('请选择两个不同版本。');
   changedRows=Lab.compare(a,b);comparisonTitle=a.name+' → '+b.name;
   const prev=new Set(E.issues(a).filter(x=>!x.done).map(x=>x.cat+x.label));
   const leftover=E.issues(b).filter(x=>!x.done);
   reviewText=comparisonTitle+'\n'+changedRows.map(v=>v.name+' · '+v.kind+'\n原稿　'+v.a+'\n现稿　'+v.b).join('\n\n')+'\n修改稿待办\n'+leftover.map(x=>x.label+'　'+x.detail).join('\n');
   box.innerHTML='<h3>'+esc(comparisonTitle)+'</h3>'+note(['改写','新增','删除','章名'].map(k=>k+' '+changedRows.filter(x=>x.kind===k).length).join('　')+'。按段落文字匹配，移动或拆分可能显示为增删。')+act('saveDiff','Download','下载差异清单')+
    '<details><summary>修改稿待办 '+leftover.length+' 项</summary><div class="reading">'+leftover.map(x=>'<p>'+tag(prev.has(x.cat+x.label)?'同名问题仍在':'待核实','orange')+' '+esc(x.label)+'　'+esc(x.detail)+'</p>').join('')+'</div></details><div id="compareList"></div>'+act('nextDiff','Plus','再显示 30 处');
   appendDiff();
  }catch(e){box.textContent=e.message}
 }
 function appendDiff(){
  const box=$('#compareList'),n=box.children.length;
  box.insertAdjacentHTML('beforeend',changedRows.slice(n,n+30).map((x,i)=>'<article class="changeLine"><h3>'+(n+i+1)+'　'+esc(x.name)+' '+tag(x.kind,'sample')+'</h3><p>'+marks(Lab.diff(x.a,x.b))+'</p></article>').join(''));
  $('[data-act="lab-nextDiff"]').hidden=n+30>=changedRows.length;
 }
 const key=()=>prefs+'-appearance';
 function readSettings(){try{return JSON.parse(localStorage.getItem(key()))||{}}catch{return {}}}
 function apply(v=readSettings()){
  if(!document.documentElement?.style)return;
  const root=document.documentElement;
  root.classList.toggle('night',!!v.night);root.classList.toggle('reader',!!v.reader);
  root.style.setProperty('--reading-size',Math.max(14,Math.min(24,Number(v.size)||16))+'px');
  root.style.setProperty('--reading-line',Math.max(1.4,Math.min(2.6,Number(v.line)||1.95)));
 }
 function settings(){
  const v=readSettings();
  const reading='<div class="settingGrid"><label class="field">正文字号<input type="range" id="sizeSet" min="14" max="24" value="'+(Number(v.size)||16)+'"></label><label class="field">行距<input type="range" id="lineSet" min="1.4" max="2.6" step=".05" value="'+(Number(v.line)||1.95)+'"></label></div><div class="miniPaper prose" id="readSample">调整字号和行距，找到适合长时间阅读的排版。</div>'+
   group('<label class="check"><input id="nightSet" type="checkbox" '+(v.night?'checked':'')+'>深色模式</label><label class="check"><input id="readerSet" type="checkbox" '+(v.reader?'checked':'')+'>沉浸阅读</label>'+act('fullscreen','Maximize2','切换全屏')+act('clearStyle','RefreshCcw','恢复默认')+button('page','BookOpen','返回正文','btn blue sm','edit'));
  const first=section('阅读偏好','滑动即时生效，保存在当前浏览器。沉浸阅读会收起侧栏和页头，按 Esc 或点击退出图标恢复。',reading);
  if(!Advisor.online)return first+none('纯本地版不调用模型，无用量费用。');
  const stats=Usage.stats(),models=[...new Set(Advisor.profiles().concat(stats.entries.map(x=>x.model)))];
  const meter='<div class="labMetrics"><div><strong>'+stats.entries.length+'</strong>已发送请求</div><div><strong>'+stats.total.toLocaleString()+'</strong>服务商报告 tokens</div><div><strong>'+Usage.currency(stats.spent)+'</strong>本页估算含预留</div><div><strong>'+(stats.cap?'¥'+stats.cap:'不限')+'</strong>预算提醒与拦截</div></div>';
  const rate='<div class="settingGrid"><label class="field">费率对应模型<select id="rateModel">'+(models.length?models.map(x=>'<option>'+esc(x)+'</option>').join(''):'<option value="">请先连接模型</option>')+'</select></label><label class="field">本页总预算（元，0 为不限）<input type="number" min="0" step="any" id="budget" value="'+stats.cap+'"></label><label class="field">输入单价（元 / 百万 tokens）<input type="number" step="any" id="priceIn"></label><label class="field">输出单价（元 / 百万 tokens）<input type="number" step="any" id="priceOut"></label></div><div class="hint" id="priceStatus"></div>';
  const entries=stats.entries.map(x=>'<div class="labTodo"><span>'+esc(when(x.time))+' · '+esc(x.model)+' · '+esc(x.task)+(x.ok?'':' · 未完成')+'</span><small>'+(x.total?x.total+' tokens'+(x.input?'（入 '+x.input+' / 出 '+x.output+'）':''):'未返回用量，按预留计')+'</small><b>'+Usage.currency(x.cost)+(x.provided?'':' *')+'</b></div>').join('');
  return first+section('模型用量与预算','只统计本页面打开期间的数据，刷新后重置。星号表示示例费率（输入 1 元、输出 2 元），请按实际服务商改价。仅对未来请求生效。',meter+rate+group(act('rate','Save','应用费率与预算','btn blue sm')+button('ai-settings','Settings2','模型设置','btn white sm'))+
   note('发出每次请求前，按输入字节数与最大输出量预留预算，超过时停止。失败或缺少用量时保留估值。价格、缓存和实际分词可能不同，这不是服务商的硬性扣费上限。')+entries);
 }
 function saveStyle(v){
  apply(v);try{localStorage.setItem(key(),JSON.stringify(v))}catch{}
 }
 function attach(){
  if(active!=='compare'){reviewText='';changedRows=[];comparisonTitle=''}
  if(page!=='tools')return;
  if(active==='compare'){
   for(const name of ['baseline','latest'])$('#'+name).onchange=()=>$('#'+name+'File').hidden=$('#'+name).value!=='file';
  }
  if(active!=='settings')return;
  const change=()=>{
   const v={size:+$('#sizeSet').value,line:+$('#lineSet').value,night:$('#nightSet').checked,reader:$('#readerSet').checked};
   saveStyle(v);$('#readSample').textContent=v.size+' px · '+v.line+' 倍行距　月光映在纸上，文字疏密有致。';
  };
  for(const id of ['sizeSet','lineSet','nightSet','readerSet'])$('#'+id).oninput=change;
  if(!Advisor.online)return;
  const prices=()=>{
   const m=$('#rateModel').value,[a,b]=Usage.rate(m);
   $('#priceIn').value=a;$('#priceOut').value=b;
   $('#priceStatus').textContent=Usage.configured(m)?'已使用自定义单价。':'当前为示例单价，请核实后再设置预算。';
  };
  $('#rateModel').onchange=prices;prices();
 }
 function view(){
  const rows=E.all(d),hits=getIssues().slice().sort((a,b)=>Lab.severity(a)-Lab.severity(b));
  const main={overview:()=>overview(rows,hits.filter(x=>!x.done)),logic:()=>logic(hits),checks:()=>checks(hits),experts:()=>experts(hits),compare:version,submit:()=>submit(rows,hits),settings};
  const navBar='<div class="studioMenu" aria-label="审阅工具">'+tabs.map(([id,icon,name])=>button('studio',icon,name,id===active?'active':'',id,'',id===active?'aria-current="page"':'')).join('')+'</div>';
  return header('审阅工具','',button('page','BookOpen','返回正文','btn white','edit'))+navBar+'<div class="studio">'+main[active]()+'</div>';
 }
 function download(t,suffix){
  const a=document.createElement('a');a.href=URL.createObjectURL(typeof t==='string'?new Blob(['\ufeff',t],{type:'text/plain;charset=utf-8'}):t);
  a.download=d.name.replace(/[<>:"/\\|?*]/g,'_').slice(0,70)+'_'+suffix;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function word(){
  preview=null;
  dialog('生成 Word 修订副本','<label class="field">选择本篇论文的原始 DOCX<input id="originalWord" type="file" accept=".docx"></label>'+note('只在本机处理副本，按唯一匹配的正文回填。未改动的表格和插图随文档保留。请确认文件无误，导出后在 Word 中检查所有修订。')+
   '<label class="check"><input type="checkbox" id="wordNotes" checked>把修改理由和未解决的手动标记写成批注</label><label class="check"><input type="checkbox" id="wordPending">同时纳入未确认的建议稿（仍排除被保护的稿件）</label>'+
   group(act('wordCheck','ScanText','检查匹配','btn blue sm'))+'<div id="wordPreview" aria-live="polite"></div>','',null,true);
  for(const id of ['originalWord','wordNotes','wordPending'])$('#'+id).onchange=()=>{preview=null;$('#wordPreview').textContent=''};
 }
 async function prepare(){
  const file=$('#originalWord').files[0],box=$('#wordPreview');
  if(!file)return err('请先选择一个 DOCX 文件。');
  const fields=[...$dlg.querySelectorAll('input, [data-act="lab-wordCheck"]')];
  fields.forEach(x=>x.disabled=true);
  preview=null;box.textContent='正在检查正文和样式…';
  try{
   const parts=await Revision.unpack(file);
   if(!box.isConnected||!$dlg.open)return;
   const x=Revision.modify(parts,d,{comments:$('#wordNotes').checked,pending:$('#wordPending').checked});
   preview=x.blob;
   box.innerHTML='<h3>回填 '+x.revisions+' 段 · '+x.notes+' 条批注 · 跳过 '+x.skipped.length+' 段</h3>'+note('可回填位置　'+(x.changed.join('、')||'无'))+
    (x.skipped.length?'<div class="reading">'+x.skipped.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'')+
    (preview?act('wordDownload','Download','下载修订副本','btn blue sm'):none('暂无可回填内容。请先采纳修改，或检查原文件是否对应。'));
  }catch(e){box.textContent=e.message}finally{fields.forEach(x=>x.disabled=false)}
 }
 function split(p,sentence=false){
  if(!p.draft||p.ai?.held)return toast('请先核对建议稿。',false);
  const parts=sentence?Lab.sentenceDiff(p.raw,p.draft):Lab.diff(p.raw,p.draft);
  if(!parts.some(x=>x.changed))return toast('当前建议与原文相同。');
  const choices=parts.map((x,i)=>{
   if(!x.changed)return '';
   const prev=parts[i-1],after=parts[i+1];
   const start=sentence||!prev||prev.changed?'':'<small>'+esc(Array.from(prev.a).slice(-9).join(''))+'</small>';
   const end=sentence||!after||after.changed?'':'<small>'+esc(Array.from(after.a).slice(0,9).join(''))+'</small>';
   return '<label class="deltaChoice"><input name="pick" type="checkbox" value="'+i+'" checked><span>'+start+marks([x])+end+'</span><strong>采用</strong></label>';
  }).join('');
  dialog('逐处采纳','<div class="viewModes">'+['split','sentence'].map((name,i)=>button('lab-'+name,'',i?'逐句选择':'逐处选择','',p.id,'','aria-pressed="'+(!!i===sentence)+'"')).join('')+'</div>'+note('勾选采用，取消勾选保留原文。切换粒度会重置选择，保存前可核对下方最终预览。')+
   '<div class="changeLine"><p>'+marks(parts)+'</p></div><div class="row split"><b>'+(sentence?'按句核对':'按改动核对')+'</b><label class="check"><input id="pickAll" type="checkbox" checked>全部采用</label></div>'+choices+
   '<div class="miniPaper"><b>最终预览</b><p id="finalText"></p></div><div class="warning" id="pickWarning"></div>','确认本段',data=>{
    const keep=new Set(data.getAll('pick'));
    const t=Lab.combine(parts,i=>keep.has(String(i)));
    if(!t.trim())return err('正文不能为空，请调整勾选项。');
    const save=()=>{
     E.saveVersion(p,'逐处采纳前');
     if(t===p.raw)p.status='kept';
     else{
      if(t!==p.draft)p.notes=[E.note('逐处采纳','作者仅保留所选改动，完整建议与理由可在历史记录中查看。')];
      p.draft=t;p.status='adopted';
     }
     close();update(t===p.raw?'已保留原文':'已采纳所选修改');
    };
    const warn=protectedDiff(p.raw,t);
    if(warn)confirmAct('核对术语和数据',warn+' 仍要确认本段吗？','确认采纳',save);else save();
   },true);
  const boxes=[...$dlg.querySelectorAll('[name=pick]')],all=$('#pickAll');
  function show(){
   const keep=new Set(boxes.filter(x=>x.checked).map(x=>Number(x.value)));
   all.checked=keep.size===boxes.length;all.indeterminate=keep.size>0&&!all.checked;
   boxes.forEach(x=>x.parentElement.querySelector('strong').textContent=x.checked?'采用':'保留原文');
   const t=Lab.combine(parts,i=>keep.has(i));$('#finalText').textContent=t;$('#pickWarning').textContent=protectedDiff(p.raw,t);
  }
  all.onchange=()=>{for(const x of boxes)x.checked=all.checked;show()};
  for(const x of boxes)x.onchange=show;show();
 }
 let demo={};
 function tour(step=0){
  if(!step)demo={};
  const p=E.academicExample().sections.find(s=>s.kind==='intro').items[0];
  const titles=['录入一段原文','对照修改理由','决定保留哪一版','检查和导出'];
  const body=[
   '<div class="miniPaper"><b>引言 · 虚构样稿</b><p>'+esc(p.raw)+'</p></div>'+note('真实审阅时，先从顶部导入全文或按章节新增段落。演示使用内置建议，不连接模型。'),
   '<div class="changeLine"><p>'+marks(Lab.diff(p.raw,p.draft))+'</p></div>'+notesHtml(p.notes)+group(act('demoFlag','Flag',demo.flag?'撤销标记':'标记需要核对的术语')),
   '<div class="miniPaper"><b>建议修改稿</b><p>'+esc(p.draft)+'</p></div>'+group(act('demoChoice','','保留原文','btn white sm','keep')+act('demoChoice','Check','采纳修改','btn blue sm','adopt')),
   '<div class="miniPaper"><b>'+(demo.adopt?'已采纳':'已保留原文')+' · '+(demo.flag?'1 个标记待核对':'无标记')+'</b><p>'+esc(demo.adopt?p.draft:p.raw)+'</p></div>'+note('在审阅室中可用历史记录恢复旧版本，在投稿检查中导出正文或带批注的 Word 副本。')+group(act('tour','RotateCcw','返回上一步','btn white sm','2')+act('demoSave','Download','导出演示正文')+button('close','Check','完成演示','btn blue sm'))
  ];
  dialog('新手演示 · '+(step+1)+' / 4','<h3>'+titles[step]+'</h3>'+body[step]+(step<2?group(act('tour','ChevronRight',step?'下一步':'查看建议','btn blue sm',String(step+1))):''),'',null,true);
 }
 function open(id){
  close();remember();active=tabs.some(x=>x[0]===id)?id:'overview';page='tools';scope='all';focus=0;render(true);
 }
 function command(k,id){
  const row=byId(id);
  switch(k){
   case 'node':focus=+id;render();break;
   case 'scope':scope=id;render();break;
   case 'compare':compare();break;
   case 'nextDiff':appendDiff();break;
   case 'saveDiff':download(reviewText,'版本对比.txt');break;
   case 'report':report(id);break;
   case 'draft':{
    const v=d.consults[+id],r=byId(v.target);if(!r||v.stamp!==E.stamp(d))return toast('原文已变动，请重新核实。',false);
    editText(r,'draft');const area=$dlg.querySelector('textarea');area.value=v.draft;area.oninput();break
   }
   case 'again':close();if(Advisor.online)Advisor.act('consult-ask',id);break;
   case 'saveReport':{
    const v=d.consults[+id];download([d.name,v.mode,v.model,when(v.time),v.question,...v.overview.map(x=>x.label+'\n'+x.text+'\n'+x.refs.map(r=>r.quote).join('　')),v.draft,...v.issues.map(x=>x.label+'　'+x.detail)].join('\n\n'),v.mode+'.txt');break
   }
   case 'quality':download([d.name,'本地质量评估 · 文字线索，需人工核实',...Lab.quality(d,getIssues()).map(x=>x.name+' · '+x.label+'\n'+x.tip+'\n'+(x.ref?E.place(x.ref)+'　'+x.ref.t:'')+'\n'+x.issues.map(v=>v.label+'　'+v.detail).join('\n'))].join('\n\n'),'质量评估.txt');break;
   case 'save':download([d.name,'投稿检查　'+when(Date.now()),...E.all(d).filter(r=>!E.done(r.p)).map(r=>E.place(r)+'　'+E.states[r.p.status]+(r.p.ai?.held?' · 需核对模型稿':'')),...d.sections.filter(s=>!s.items.length).map(s=>s.name+' · 空章节'),...getIssues().filter(x=>!x.done).map(x=>levels[Lab.severity(x)]+'　'+x.label+'　'+x.refs.map(E.place).join('、')+'\n'+x.detail)].join('\n\n'),'待办与投稿检查.txt');break;
   case 'word':word();break;
   case 'wordCheck':prepare();break;
   case 'wordDownload':if(preview)download(preview,'修订副本.docx');break;
   case 'split':case 'sentence':split(row.p,k==='sentence');break;
   case 'tour':tour(+id);break;
   case 'demoFlag':demo.flag=!demo.flag;tour(1);break;
   case 'demoChoice':demo.adopt=id==='adopt';tour(3);break;
   case 'demoSave':{
    const sample=E.academicExample(),p=sample.sections.find(s=>s.kind==='intro').items[0];p.status=demo.adopt?'adopted':'kept';
    sample.sections=sample.sections.filter(s=>s.kind==='intro');sample.sections[0].items=[p];sample.name='研墨演示';M.download(sample,'clean');break
   }
   case 'rate':try{
    const m=$('#rateModel').value;if(!m)throw Error('请先连接一个模型。');if(!$('#budget').value.trim())throw Error('请填写本页预算，0 表示不限。');
    Usage.set(m,+$('#priceIn').value,+$('#priceOut').value,+$('#budget').value);
    render();toast('本页预算已更新');
   }catch(e){toast(e.message,false)}break;
   case 'clearStyle':saveStyle({});render();break;
   case 'readerOff':leave();break;
   case 'fullscreen':{
    const op=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
    if(op)op.catch(()=>toast('当前浏览器限制全屏，请使用沉浸阅读。',false));else toast('当前浏览器不支持全屏。',false);break
   }
  }
 }
 function leave(){
  if(!document.documentElement?.classList?.contains('reader'))return;
  saveStyle({...readSettings(),reader:false});if($('#readerSet'))$('#readerSet').checked=false;
 }
 let timer;
 function remember(){
  clearTimeout(timer);
  if(!d||page!=='edit'||!scrollBox.querySelector)return;
  const bar=$('.reviewBar')?.getBoundingClientRect(),top=scrollBox.getBoundingClientRect().top;
  const s=current(),edge=Math.max(top,bar?.bottom||0);
  const el=Array.from(scrollBox.querySelectorAll('.card')).find(x=>x.getBoundingClientRect().bottom>edge+20);
  const id=el?.id.slice(2)||focused.get(s.id);
  const pos={s:s.id,id,nearTop:bar?.top>top+1,offset:el?el.getBoundingClientRect().top-edge:0,y:scrollBox.scrollTop,filter,width:scrollBox.clientWidth,single};
  try{localStorage.setItem(prefs+'-at-'+d.id,JSON.stringify(pos))}catch{}
 }
 function scheduled(){clearTimeout(timer);timer=setTimeout(remember,220)}
 function restore(){
  if(!scrollBox.querySelector)return;
  let v;try{v=JSON.parse(localStorage.getItem(prefs+'-at-'+d.id))}catch{}
  if(!v||v.s!==d.current||!current().items.some(p=>p.id===v.id))return;
  if(['all','open','pending','ready','done','adopted','kept'].includes(v.filter))filter=v.filter;
  if(!filteredRows(current()).some(x=>x.p.id===v.id))filter='all';
  focused.set(v.s,v.id);render(true);
  const el=$('#p-'+v.id);if(!el)return;
  if(!v.y)return;
  const same=v.width===scrollBox.clientWidth&&v.single===single;
  if(same&&v.nearTop){scrollBox.scrollTop=Number(v.y)||0;return}
  const offset=same?Number(v.offset)||0:0;
  const edge=scrollBox.getBoundingClientRect().top+$('.reviewBar').getBoundingClientRect().height;
  scrollBox.scrollTop=Math.max(0,el.getBoundingClientRect().top-edge-offset);
 }
 function bind(){
  apply();$dlg.addEventListener('close',()=>{preview=null});
  scrollBox.addEventListener('scroll',scheduled,{passive:true});
  window.addEventListener('pagehide',remember);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
 }
 return {view,open,report,command,attach,remember,restore,bind,leave,scheduled};
})();
