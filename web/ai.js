"use strict";
const Advisor=(()=>{
 const K=AIKit;
 let models=[],activeId='',loadError='',job=null,afterConnect=null,limit=32000;
 const api=DirectReview.create();
 const saveTitle=()=>'测试并启用';
 const directNotice='<div class="visitorNotice"><b>浏览器直连</b> · 使用自己的 API 密钥。连接只保留在当前页面，刷新或关闭后清除。</div>';
 const selected=()=>models.find(x=>x.id===activeId);
 const identify=c=>K.providers[c.provider].name.split(' · ')[0]+' · '+c.model;
 const dl=()=>document.querySelector('#aiDlg');
 const hide=()=>{if(!job)dl().close()};
 const opt=(value,label,chosen)=>`<option value="${esc(value)}" ${value===chosen?'selected':''}>${esc(label)}</option>`;
 const abtn=(name,icon,label,cls='btn white',id='')=>button('ai-'+name,icon,label,cls,id);
 const open=(title,body,foot='',wide=false)=>{
  closeMenu();document.body.classList.remove('openSide');
  const el=dl();el.className=wide?'wide':'';
  el.innerHTML=`<div class="aiBox"><div class="dlgHead"><h2 id="aiTitle">${ico('Sparkles',20)}${esc(title)}</h2>${job?'':tool('ai-close','X','关闭模型窗口')}</div><div class="dlgBody">${body}<div class="error" id="aiError" hidden role="alert"></div></div>${foot?'<div class="dlgFoot">'+foot+'</div>':''}</div>`;
  if(!el.open)el.showModal();
 };
 function error(t){const e=$('#aiError');if(e){e.hidden=false;e.textContent=t;e.scrollIntoView({block:'nearest'})}else toast(t,false)}
 function remember(id){activeId=id;drawStatus()}
 function drawStatus(){
  const c=selected(),btn=$('#modelSettings');
  if(!btn)return;
  btn.classList.toggle('connected',!!c);btn.title=c?identify(c)+' · 切换或管理模型':'连接大语言模型';
  btn.innerHTML=ico('BrainCircuit',18)+'<span>'+esc(c?K.providers[c.provider].name.split(' · ')[0]:'模型设置')+'</span>'+ico('ChevronDown',14);
 }
 async function refresh(){
  try{const x=await api('connections');models=x.connections.filter(c=>Object.hasOwn(K.providers,c.provider));loadError='';if(!selected())remember(models[0]?.id||'');drawStatus()}
  catch(e){loadError=e.message}
 }
 async function init(){
  try{const n=Number(localStorage.getItem('yanmo-ai-limit'));if(K.limits.includes(n))limit=n}catch{}
  dl().addEventListener('close',()=>{const input=$('#aiSecret');if(input&&!dl().open)input.value=''});
  dl().addEventListener('cancel',ev=>{if(job)ev.preventDefault();else afterConnect=null});
  window.addEventListener('pagehide',()=>{models=[];activeId='';summaries.clear();job?.controller.abort();const field=$('#aiSecret');if(field)field.value='';if(dl().open)dl().close()});
  window.addEventListener('pageshow',e=>{if(e.persisted)drawStatus()});
  await refresh();
 }
 function settingButton(){return '<button id="modelSettings" data-act="ai-settings" class="modelSettings" aria-label="模型设置">'+ico('BrainCircuit')+'<span>模型设置</span>'+ico('ChevronDown',14)+'</button>'}
 function configHTML(){
  return `${directNotice}<div class="aiFields">
   <label class="field">服务商<select id="aiProvider">${Object.entries(K.providers).map(([k,p])=>opt(k,p.name,'deepseek')).join('')}</select></label>
   <label class="field">模型 ID<input type="text" id="aiModel" maxlength="123" autocomplete="off" list="aiNames" placeholder="输入控制台的模型名称"><datalist id="aiNames"></datalist></label></div>
   <label class="field">API 地址<input type="text" id="aiEndpoint" maxlength="300" spellcheck="false" autocomplete="off" placeholder="https://example.com/v1"></label>
   <div class="hint" id="aiEndpointHelp"></div>
   <label class="field">API 密钥<input type="password" id="aiSecret" maxlength="1024" autocomplete="new-password" spellcheck="false" placeholder="仅在此处粘贴密钥"></label>
   <div class="aiInfo">${ico('ShieldCheck',18)}<div>测试只发送一条格式验证请求，不含论文。浏览器只向所选服务商提交密钥。请在个人设备上使用专用的低额度密钥。密钥不写入论文或导出文件。测试及审阅可能产生 API 费用。</div></div>`;
 }
 function settings(adding=false){
  if(loadError){
   open('模型设置','<div class="warning">'+esc(loadError)+'</div>',abtn('retrySettings','RefreshCcw','重新连接','btn blue'));return;
  }
  if(models.length&&!adding){
   open('模型设置',directNotice+'<p class="hint">选择本次审阅使用的连接。切换不会发送稿件。</p><div class="connectionRows">'+models.map(c=>`<div class="connectionRow ${c.id===activeId?'on':''}">
    <button data-act="ai-use" data-id="${esc(c.id)}" class="pickConnection">${ico(c.id===activeId?'CircleCheck':'Circle',20)}<div><b>${esc(identify(c))}</b><small>${esc(c.endpoint)}</small></div></button>
    ${abtn('test','RefreshCcw','测试','btn white sm',c.id)}
    ${tool('ai-remove','Trash2','删除此连接及密钥',c.id)}</div>`).join('')+'</div><div id="connectionTest" class="hint"></div>',
    abtn('new','Plus','添加连接','btn white')+abtn('continue','Check',afterConnect?'继续审阅':'完成','btn blue'),true);
   return;
  }
  open('连接大语言模型',configHTML(),abtn(models.length?'back':'close','',models.length?'返回':'取消')+abtn('save','ShieldCheck',saveTitle(),'btn blue'),true);
  const reset=()=>{
   const provider=$('#aiProvider').value,meta=K.providers[provider];
   $('#aiSecret').value='';$('#aiModel').value=meta.models[0]||'';
   $('#aiNames').innerHTML=meta.models.map(m=>opt(m,m,'')).join('');
   const base=$('#aiEndpoint');base.readOnly=!['compatible','qwen'].includes(provider);base.value=meta.base;
   $('#aiEndpointHelp').textContent=({compatible:'仅填写可信的公网 HTTPS 服务。输入基础地址或完整的 /chat/completions 地址，使用该服务专用密钥。接口需支持浏览器跨域调用。',qwen:'默认为北京地域。使用百炼业务空间时，请替换为控制台显示的专属兼容地址，确保密钥与地域一致。',doubao:'可填写火山方舟的模型 ID 或已开通的 ep- 开头的推理接入点 ID。',deepseek:'默认使用 deepseek-flash。可改填已开通的模型 ID。'})[provider]||'可在模型 ID 栏输入此账号已开通的具体模型。';
  };
  $('#aiProvider').onchange=reset;$('#aiEndpoint').oninput=()=>$('#aiSecret').value='';reset();
 }
 function useAndContinue(){
  const next=afterConnect;afterConnect=null;hide();
  if(next)start(next.kind,next.id);else toast('当前模型为 '+identify(selected()));
 }
 async function save(el){
  let conf;
  try{conf=K.connection({provider:$('#aiProvider').value,endpoint:$('#aiEndpoint').value,model:$('#aiModel').value})}catch(e){error(e.message);return}
  const key=$('#aiSecret').value.trim();
  if(!key)return error('请填写该服务商的 API 密钥。');
  if(models.some(c=>c.endpoint===conf.endpoint&&c.model===conf.model&&c.provider===conf.provider))return error('相同连接已存在。如需更换密钥，请先删除旧连接。');
  const secretField=$('#aiSecret');secretField.value='';$('#aiError').hidden=true;
  dl().querySelectorAll('input,select,button').forEach(x=>x.disabled=true);el.textContent='正在验证…';
  try{
   const result=await api('connect',{...conf,key});
   const entry=result.connection;
   models.unshift(entry);remember(entry.id);
   if(!el.isConnected||!dl().open)return;
   hide();toast('连接测试通过，已启用 '+identify(result.connection));if(afterConnect)useAndContinue();
  }catch(e){if(el.isConnected)error(e.message)}
  finally{if(el.isConnected){dl().querySelectorAll('input,select,button').forEach(x=>x.disabled=false);el.textContent=saveTitle()}}
 }
 async function test(el,id){
  el.disabled=true;const place=$('#connectionTest');place.textContent='正在测试 '+identify(models.find(c=>c.id===id))+'，不发送论文…';
  try{const out=await api('test',{id});place.textContent='测试通过，模型已返回结构化结果。'+(out.total?'本次使用 '+out.total+' tokens。':'')}
  catch(e){place.textContent=e.message}finally{el.disabled=false}
 }
 function remove(id){
  const v=models.find(c=>c.id===id);if(!v)return;
  open('移除连接','<p class="confirm">从当前页面移除 '+esc(identify(v))+' 及密钥，保留本机审阅记录。服务商账户中的密钥依然有效。</p>',abtn('back','','取消')+abtn('confirmDelete','Trash2','移除连接','btn red',id));
 }
 function collect(kind,id,again=false,follow=false){
  const rows=E.all(d);
  const sections=new Map(d.sections.map((s,i)=>[s.id,i+1]));
  const source=rows.map(({p,s,t,i},index)=>({n:index+1,s:sections.get(s.id),i:i+1,count:s.items.length,c:s.name,k:s.kind,h:p.sub||'',t}));
  const delta=kind==='increment'?new Set(Lab.delta(d).map(x=>x.p.id)):null;
  const targets=source.filter((v,i)=>{
   const {p,s}=rows[i];
   if(kind==='one')return p.id===id;
   if(delta)return delta.has(p.id);
   if(kind==='logic'||kind==='section'||E.done(p)||(!again&&p.ai))return false;
   if(kind==='chapter')return s.id===d.current;
   return !['refs','thanks'].includes(s.kind)&&!/^[\[［]\d+[\]］]/.test(p.raw);
  });
  if(follow)for(const target of targets){const p=rows[target.n-1].p;if(p.draft)target.t=p.draft}
  return {rows,source,targets};
 }
 function start(kind,id=''){
  if(job)return;
  if(!E.all(d).length){toast('请先录入原文',false);return}
  if(['chapter','section'].includes(kind)&&!current().items.length){toast('请先在本章录入原文',false);return}
  if(!selected()){afterConnect={kind,id};settings();return}
  afterConnect=null;
  if(kind.startsWith('consult-')){
   return Experts({api,collect,models,activeId,identify,open,progress,abtn,dl,opt,hide,toRefs,importIssues,setJob:x=>job=x,limit}).setup(kind.slice(8),id);
  }
  const single=kind==='one',logic=kind==='logic',section=kind==='section',batch=!single&&!logic&&!section;
  const title=kind==='increment'?'仅重新审阅正文或上下文有变化的未确认段落':single?E.place(byId(id)):kind==='chapter'||section?current().name:logic?'生成跨章节问题清单和中心提炼':'所有未确认正文段落';
  const cfg=E.config(d),study=E.profiles[cfg.type],S=E.scholar;
  const chapters=d.sections.filter(s=>s.items.length&&(kind==='whole'?!['refs','thanks'].includes(s.kind):s.id===d.current));
  open(K.kindNames[kind],`
   <div class="reviewScope"><b>${esc(title)}</b><span>${esc(S.styles[cfg.style])} · ${esc(cfg.field)} · ${esc(study.name)}</span></div>
   <div class="aiFields"><label class="field">模型<select id="useModel">${models.map(c=>opt(c.id,identify(c),activeId)).join('')}</select></label>
   <label class="field">上下文容量<select id="aiCap">${K.limits.map(n=>opt(n,n.toLocaleString('zh-CN')+' 字符',limit)).join('')}</select></label></div>
   <div class="hint" id="hostLabel"></div>
   ${batch&&kind!=='increment'?'<label class="check"><input id="aiAgain" type="checkbox">包含已有 AI 建议的未确认段落</label>':''}
   ${batch&&kind!=='increment'?'<label class="check"><input id="aiChapters" type="checkbox" '+(kind==='chapter'?'checked':'')+'>同时生成章节分析（'+chapters.length+' 章，每章另计 1 次请求）</label>':''}
   ${!logic&&!section?'<label class="check"><input id="aiFollow" type="checkbox">在现有建议稿上继续润色</label>':''}
   <div class="aiPlan" id="planBox"></div>
   <details class="sending"><summary>查看发送内容</summary><div id="docPreview"></div></details>
   <label class="field">本次审阅要求（可选）<textarea id="aiGoal" rows="2" maxlength="700" placeholder="例如，检查各段如何支撑核心论点，保留原文引语"></textarea></label>
   <div class="aiInfo">${ico('ShieldAlert',18)}<span>确认后，浏览器会直接向所选模型服务发送全部已录入段落、学科、章节信息、术语及审阅要求，按服务商计费。请先脱敏，确认授权。请勿向公共模型提交保密资料或未经许可的未发表稿件。不会自动采纳修改。</span></div>
   <label class="check consent"><input type="checkbox" id="aiConsent">已核对发送范围，同意本次调用</label>`,
   abtn('close','','取消')+abtn('run','Sparkles','开始审阅','btn blue'),true);
  const run=dl().querySelector('[data-act="ai-run"]');
  let prepared=null;
  function show(){
   const active=models.find(c=>c.id===$('#useModel').value);
   $('#hostLabel').textContent='接收地址　'+active.endpoint+'。容量按字符估算，实际限制取决于模型的分词及输出长度。';
   $('#aiConsent').checked=false;run.disabled=true;$('#aiError').hidden=true;
   const data=collect(kind,id,$('#aiAgain')?.checked,$('#aiFollow')?.checked);
   const source=data.source,cap=Number($('#aiCap').value);
   const targets=data.targets;
   const terms=E.protectedWords(d).filter(t=>source.some(r=>r.t.includes(t)));
   $('#docPreview').innerHTML='<div>术语　'+esc(terms.join('、')||'无自定义术语')+'</div>'+source.map(r=>'<p><b>['+r.n+'] '+esc(r.c)+' '+esc(r.h)+'</b><br>'+esc(r.t)+'</p>').join('');
   try{
    const reports=section||batch&&$('#aiChapters')?.checked?chapters:[];
    const onlyReports=reports.length>0&&!targets.length;
    const plan=K.plan(source,targets,cap,logic||onlyReports);
    plan.finalCalls=(logic?1:plan.batch.length)+reports.length;
    const relevant=new Set(targets.map(v=>v.s));
    const guides=d.sections.filter((s,i)=>relevant.has(i+1)||reports.includes(s));
    $('#docPreview').innerHTML='<div class="guidePreview">'+esc(S.prompt(cfg,guides.map(s=>s.kind),logic||onlyReports?'section':'review')+'\n'+study.focus+'\n'+guides.filter(s=>s.guide).map(s=>s.name+'　'+s.guide).join('\n'))+'</div>'+$('#docPreview').innerHTML;
    const n=source.reduce((sum,x)=>sum+x.t.length,0),calls=plan.mapCalls+plan.finalCalls;
    $('#planBox').innerHTML='<b>全文 '+n.toLocaleString('zh-CN')+' 字符 · '+source.length+' 段'+(logic?'':(targets.length?' · 逐段审阅 '+targets.length+' 段':'')+(reports.length?' · 分析 '+reports.length+' 章':''))+'</b><p>'+(plan.layered?'分为 '+plan.pieces.length+' 块提取全文证据，再结合相关原句审阅。':'每次请求均附上完整论文文本。')+'预计 '+(plan.layered?'最多 ':'')+calls+' 次请求，已缓存的同版本证据会复用。'+(batch?'已确认的段落不改动。'+(kind==='whole'?'参考文献和致谢仅作为上下文。':'')+'':'')+'</p>';
    $('#planBox').innerHTML+='<p>'+esc(Usage.forecast(active.model,calls,Math.min(cap,K.size(source))))+' · 费率及预算见审阅工具</p>';
    if(kind==='increment')$('#planBox').innerHTML+='<div class="incrementList">'+Lab.delta(d).map(r=>esc(E.place(r)+' · '+r.reason)).join('<br>')+'</div>';
    prepared={...data,kind,id,terms,cfg,profile:study,active,plan,reports,signatures:Lab.fingerprints(d)};
   }catch(e){prepared=null;$('#planBox').textContent=e.message}
  }
  dl().querySelectorAll('select,#aiAgain,#aiFollow,#aiChapters').forEach(x=>x.onchange=show);
  $('#aiConsent').onchange=()=>{run.disabled=!prepared||!$('#aiConsent').checked};
  run.onclick=()=>{if(prepared&&$('#aiConsent').checked)launch(prepared,$('#aiGoal').value.trim())};
  show();
 }
 const summaries=new Map();
 function progress(message,count,max,tokens){
  const node=$('#aiStep');if(!node)return;
  node.textContent=message;
  $('#aiProgress').value=count;$('#aiProgress').max=Math.max(1,max);
  $('#aiCounts').textContent='已完成 '+count+' / '+max+' 次请求'+(tokens?' · 服务商报告 '+tokens.toLocaleString()+' tokens':'');
 }
 function toRefs(input,data){
  return K.anchors(input,data.source).map(x=>({id:data.rows[x.n-1].p.id,quote:x.quote}));
 }
 function importIssues(items,data,stage,targetId=''){
  return items.map(v=>{
   const refs=toRefs(v.refs,data),missing=refs.length<v.refs.length;
   const label=v.label;
   return {cat:v.cat,level:v.level,label,detail:v.detail+(missing||!refs.length?'（引用未完整匹配，需人工查证。）':''),refs,id:'c'+E.digest(JSON.stringify([stage.stamp,targetId,label,v.detail,refs]))};
  });
 }
 function merge(result,data,stage){
  if(data.kind==='logic'||data.kind==='section'){
   if(data.kind==='logic'&&d.aiReport)d.aiArchive=[d.aiReport,...(d.aiArchive||[])].slice(0,5);
   const chapter=data.kind==='section'?data.section:null;
   const original=chapter?chapter.items.map(E.out).join('\n'):'';
   const overview=result.overview.map((x,index)=>{
    const refs=toRefs(x.refs,data),unmatched=refs.length<x.refs.length||(!refs.length&&!x.text.includes('未报告'));
    let text=x.text;
    if(chapter&&index===2){
     // An out-of-range number can only be localized when an exact quote
     // links that global paragraph to the chapter under review.
     text=text.replace(/\bi(\d+)(?![a-zA-Z0-9])/g,(v,i)=>+i>0&&+i<=chapter.items.length?'第'+i+'段':v);
     text=text.replace(/(^|在|将|[，。；\s])段\s*(\d+)(?!\d)/g,(v,start,n)=>{
      const row=data.rows[Number(n)-1];
      if(+n<=chapter.items.length||row?.s!==chapter||!refs.some(r=>r.id===row.p.id))return v;
      return start+'本章第'+(row.i+1)+'段';
     });
     const check=K.claimWarnings(original,text);
     if(/横断面|cross-sectional/i.test(original)&&/可能(?:降低|增加|减少|改善|提高)|\bmay (?:increase|reduce|improve)\b/i.test(text))
      check.push('请核实结局是否有直接测量，横断面比较通常只能说明关联');
     if(/不显著|无统计学意义/.test(original)&&/效应.{0,6}(?:大|小|弱|强)/.test(text))
      check.push('请根据效应估计和区间判断大小，仅凭显著性无法判断');
     if(check.length)text+='\n【核对提示】'+check.join('。')+'。';
    }
    return {...x,refs,text:text+(unmatched?'（尚无完整原句定位，请核对。）':'')};
   });
   const record={...stage,overview,issues:importIssues(result.issues,data,stage,data.section?.id||'')};
   if(data.kind==='section')data.section.analysis=record;
   else d.aiReport=record;
   return;
  }
  for(const row of result.paragraphs){
   const {p,s}=data.rows[row.n-1],raw=p.raw;
   const caution=s.kind==='refs'&&raw!==row.draft?'参考文献著录内容有变化':K.caution(raw,row.draft,data.terms,d.style);
   E.saveVersion(p,'AI 审阅前');
   const evidence=row.refs?.length?row.refs:(row.issues[0]?.refs||[]);
   p.ai={...stage,signature:data.signatures?.get(p.id),...(row.analysis?{analysis:row.analysis}:{}),refs:toRefs(evidence,data),issues:importIssues(row.issues,data,stage,p.id)};
   p.draft=row.draft;p.notes=row.notes;p.status='ready';
   if(p.ai.refs.length<evidence.length)p.notes=[...p.notes,E.note('引文待核','部分依据未能逐字匹配原文，已隐藏未匹配的定位。请核查段落与引语。')];
   if(caution){
    p.ai.held=row.draft;p.draft=raw;
    p.notes=[{tag:'需人工核对',detail:caution+'。已保留原文，可展开查看待核对的模型稿。'},...p.notes];
    p.ai.issues.unshift({id:'c'+E.digest(stage.stamp+p.id+caution),cat:'内容保护',level:'重点',label:'修改稿有待核对的变化',detail:caution+'。请在本段核对模型稿。',refs:[]});
   }
  }
 }
 async function launch(data,goal){
  const {active,terms,plan,source,reports=[],cfg=E.config(d)}=data;
  const controller=new AbortController();
  job={controller};remember(active.id);limit=plan.limit;
  try{localStorage.setItem('yanmo-ai-limit',String(limit))}catch{}
  const stamp=E.stamp(d);
  const stage={model:identify(active),stamp,time:Date.now(),mode:E.scholar.styles[cfg.style]+' · '+(plan.layered?'全文分块':'全文直读')};
  let count=0,tokens=0,finished=0,chaptersDone=0,max=plan.mapCalls+plan.finalCalls;
  open(K.kindNames[data.kind],'<div class="aiRunning"><span class="aiSpin">'+ico('Sparkles',24)+'</span><b id="aiStep">组织全文上下文…</b><progress id="aiProgress" value="0" max="1"></progress><p id="aiCounts"></p><span>'+esc(stage.model)+' · '+stage.mode+'</span></div><p class="hint">请保持当前页面打开。已完成的批次会保存到本机。停止后，已发出的请求仍可能计费。</p>',abtn('stop','X','停止审阅'));
  const check=()=>{if(controller.signal.aborted)throw Error('已停止审阅。');if(stamp!==E.stamp(d))throw Error('当前稿件已变化，请重新发起审阅。')};
  const request=async(task,work,message)=>{
   check();progress(message,count,max,tokens);
   const out=await api('review',{id:active.id,task,work:{settings:cfg,...work}},controller.signal);
   check();count++;tokens+=Number(out.total)||0;progress(message,count,max,tokens);
   return out.result;
  };
  try{
   let summary=[];
   if(plan.layered){
    const key=await K.hash(JSON.stringify([active.id,cfg,terms,source,plan.limit,goal]));
    if(summaries.has(key)){summary=summaries.get(key);max=plan.finalCalls}
    else{
     const maxChars=Math.floor(plan.factLimit*.80);
     for(let i=0;i<plan.pieces.length;i++){
      const out=await request('map',{source:plan.pieces[i],authorRequest:goal,maxChars},'提取全文证据 · 第 '+(i+1)+' / '+plan.pieces.length+' 块');
      summary.push(out.digest);
     }
     let round=0;
     while(K.size(summary)>plan.budget){
      if(++round>10||summary.length<2)throw Error('摘要超出容量，请调大上下文容量。');
      const merged=[];
      for(let j=0;j<summary.length;j+=plan.groupSize){
       const group=summary.slice(j,j+plan.groupSize);
       if(group.length===1){merged.push(group[0]);continue}
       const out=await request('reduce',{summary:group,authorRequest:goal,maxChars},'整合跨章证据 · 第 '+round+' 轮');
       merged.push(out.digest);
      }
      summary=merged;
     }
     if(summaries.size>4)summaries.delete(summaries.keys().next().value);
     summaries.set(key,summary);max=count+plan.finalCalls;
    }
   }
   const save=()=>{cache=null;d.updated=Date.now();persist()};
   const logic=data.kind==='logic';
   const batches=logic?[[]]:plan.batch;
   for(const ns of batches){
    const context=K.context(source,ns,plan,summary);
    const targetTexts=ns.map(n=>source[n-1].t);
    const protectedTerms=terms.filter(t=>!ns.length||targetTexts.some(text=>text.includes(t)));
    const paragraphGuides=ns.map(n=>{
     const {s,p,i}=data.rows[n-1];
     return {n,role:E.scholar.role(s.kind)[0],task:E.scholar.assignment(s,p,i),chapterRequest:s.guide||''};
    });
    const out=await request(logic?'logic':'review',{...context,protectedTerms,paragraphGuides,authorRequest:goal},logic?'核查研究主线并提炼全文':'逐段审阅 · '+(finished+1)+' 至 '+(finished+ns.length)+' / '+data.targets.length+' 段');
    merge(out,data,stage);finished+=ns.length;save();
   }
   for(const section of reports){
    const number=d.sections.indexOf(section)+1;
    const chapter={s:number,kind:section.kind,name:section.name,count:section.items.length,guide:section.guide||''};
    const context=K.context(source,[],plan,summary,number);
    const out=await request('section',{...context,chapter,protectedTerms:terms,authorRequest:goal},'分析章节 · '+section.name+'（'+(chaptersDone+1)+' / '+reports.length+'）');
    merge(out,{...data,kind:'section',section},stage);chaptersDone++;save();
   }
   job=null;hide();filter='all';
   if(logic)page=page==='summary'?'summary':'logic';
   else{page='edit';d.current=data.targets.length?data.rows[data.targets[0].n-1].s.id:reports[0].id;persist()}
   render(true);
   if(!logic&&data.targets.length&&!reports.length)jump(data.rows[data.targets[0].n-1].p.id);
   const msg=logic?'AI 全文报告已生成，发现 '+d.aiReport.issues.length+' 个待核对问题':[finished?'已审阅 '+finished+' 段':'',chaptersDone?'已分析 '+chaptersDone+' 章':''].filter(Boolean).join('，');
   toast(msg+(tokens?' · '+tokens.toLocaleString()+' tokens':''));
  }catch(e){
   job=null;filter='all';render();
   const done=finished||chaptersDone?'已保存 '+finished+' 段和 '+chaptersDone+' 章的结果。':'本次没有写入修改。';
   open(controller.signal.aborted?'审阅已停止':'未完成本次审阅','<p class="confirm">'+esc(e.message)+'</p><div class="hint">'+done+'已完成 '+count+' 次请求。</div>',abtn('close','','关闭')+abtn('settings','Settings2','模型设置','btn blue'));
  }
 }
 function refLines(refs){
  if(!refs?.length)return '';
  const located=refs.map(x=>[x,byId(x.id)]).filter(([,r])=>!!r);
  return '<div class="aiRefs">'+located.map(([x,r])=>'<button class="evidence" data-id="'+esc(x.id)+'" data-act="go" title="'+esc(x.quote)+'">'+ico('TextQuote',15)+'<span>'+esc(E.place(r))+'</span></button>').join('')+'</div>';
 }
 let previousCache,stampValue;
 function currentStamp(){if(!cache||cache!==previousCache){stampValue=E.stamp(d);previousCache=cache}return stampValue}
 function paragraph(p){
  if(!p.ai)return '';
  const stale=p.ai.stamp!==currentStamp()&&!E.done(p);
  return '<div class="aiAttribution">'+ico('BrainCircuit',15)+'<span>'+esc(p.ai.model)+' · '+esc(p.ai.mode)+(stale?' · 正文有变动':'')+'</span></div>'+refLines(p.ai.refs);
 }
 function held(p){
  if(!p.ai?.held)return '';
  return '<details class="held"><summary>查看待核对的模型稿</summary><div class="reading"><p>'+esc(p.ai.held)+'</p>'+abtn('heldEdit','SquarePen','核对后编辑','btn white sm',p.id)+'</div></details>';
 }
 function report(summaryPage=false){
  const v=d.aiReport;if(!v)return '';
  const stale=v.stamp!==E.stamp(d);
  return `<section class="surface block aiReport">
   <div class="row split wrap"><h2>${ico('Sparkles',18)} AI 全文提炼</h2><div class="row">${(d.aiArchive||[]).length?abtn('reports','History','历史报告','text'):''}${abtn('copyReport','Copy','复制','text')}</div></div>
   <div class="hint">${esc(v.model)} · ${esc(v.mode)} · ${when(v.time)}</div>
   ${stale?'<div class="warning">正文或审阅设置已有变化，请重新审阅后再引用本报告。</div>':''}
   ${v.overview.slice(0,summaryPage?9:1).map(x=>`<div class="digest"><h3>${esc(x.label)}</h3><div><div class="prose">${esc(x.text)}</div>${refLines(x.refs)}</div></div>`).join('')}
   ${!summaryPage?button('page','ScanText','查看完整提炼','text','summary'):''}
   </section>`;
 }
 function previous(){
  open('历史报告',(d.aiArchive||[]).map(v=>'<details><summary>'+esc(when(v.time)+'　'+v.model)+'</summary><div class="reading">'+v.overview.map(x=>'<b>'+esc(x.label)+'</b><p>'+esc(x.text)+'</p>').join('')+v.issues.map(x=>'<b>'+esc(x.label)+'</b><p>'+esc(x.detail)+'</p>').join('')+'</div></details>').join(''),'',true);
 }
 async function act(action,id,el){
  try{
   if(action.startsWith('consult-')){start(action,id);return}
   switch(action){
    case 'settings':afterConnect=null;settings();break;
    case 'retrySettings':await refresh();settings();break;
    case 'new':settings(true);break;
    case 'back':settings();break;
    case 'save':await save(el);break;
    case 'test':await test(el,id);break;
    case 'use':remember(id);useAndContinue();break;
    case 'continue':useAndContinue();break;
    case 'remove':remove(id);break;
    case 'confirmDelete':
     await api('disconnect',{id});await refresh();
     summaries.clear();settings();break;
    case 'close':afterConnect=null;hide();break;
    case 'stop':job?.controller.abort();el.disabled=true;break;
    case 'scope':menu(el,[['ai-section','ScanText','只分析本章'],['ai-chapter','Sparkles','AI 审阅本章'],['ai-whole','BookOpenCheck','全文逐段审阅'],['ai-increment','RefreshCcw','增量审阅'],['studio','GraduationCap','专家评审与答辩','experts'],['ai-logic','GitFork','全文逻辑审查与提炼'],null,['batch','SpellCheck','本地规则润色本章']]);break;
    case 'increment':case 'section':case 'chapter':case 'one':case 'whole':case 'logic':start(action,id);break;
    case 'copyReport':copyText(d.aiReport.overview.map(x=>'【'+x.label+'】'+x.text).join('\n\n'));break;
    case 'reports':previous();break;
    case 'heldEdit':{const r=byId(id);editText(r,'draft');const area=$dlg.querySelector('textarea');area.value=r.p.ai.held;area.oninput();break}
   }
  }catch(e){if(dl().open)error(e.message);else toast(e.message,false)}
 }
 return {init,act,settingButton,drawStatus,paragraph,held,report,online:true,profiles:()=>models.map(x=>x.model),busy:()=>!!job};
})();
