"use strict";
const Experts=env=>{
 const {api,collect,models,activeId,identify,open,progress,abtn,dl,opt,hide,toRefs,importIssues,setJob,limit}=env;
 const K=AIKit;
 const titles={journal:'期刊同行评审',master:'硕士论文盲审',phd:'博士论文盲审',defense:'模拟答辩',quality:'质量评估',panel:'多模型联合审阅',reason:'逻辑与方法',wording:'语言与衔接',second:'独立复核',synthesis:'共识与分歧',ask:'段落追问'};
 function setup(kind,id){
  const ask=kind==='ask',panel=kind==='panel',r=ask?byId(id):null;
  if(!E.all(d).length||ask&&!r){toast('请先录入原文。',false);return}
  const {rows,source}=collect('logic',''),focus=ask?[rows.findIndex(x=>x.p===r.p)+1]:[];
  const roles=panel?['reason','wording','second','synthesis']:[kind];
  const sessions=(d.consults||[]).filter(x=>x.mission==='ask'&&x.target===id);
  const ordered=models.slice().sort((a,b)=>({deepseek:0,qwen:1}[a.provider]??2)-({deepseek:0,qwen:1}[b.provider]??2));
  const choices=roles.map((name,i)=>{
   const suggested=panel&&i<3?ordered[i]?.id||activeId:activeId;
   return '<label class="field">'+titles[name]+' · 模型<select data-role="'+name+'">'+(name==='second'?opt('','跳过此角色',''):'')+models.map(x=>opt(x.id,identify(x),name==='second'&&models.length<3?'':suggested)).join('')+'</select></label>';
  }).join('');
  const past=sessions.slice(0,3).reverse();
  if(ask&&r.p.draft.length>16000)throw Error('当前建议稿超过 16000 字符，请拆分后再追问。');
  const plan=K.plan(source,ask?[source[focus[0]-1]]:[],limit,!ask);
  open(titles[kind],(ask?'<div class="miniPaper"><strong>'+esc(E.place(r))+'</strong><p>'+esc(r.t)+'</p></div>'+past.map(x=>'<details><summary>'+esc(x.question)+'</summary><div class="reading">'+x.overview.map(v=>'<p>'+esc(v.text)+'</p>').join('')+'</div></details>').join(''):'')+
   (panel?'<p class="notice">至少选择两个不同的已连接模型。各角色先独立评审，汇总模型还会收到其他角色的评审意见和引文。不会互传连接信息。</p>':'')+
   '<div class="settingGrid">'+choices+'</div>'+
   '<div class="hint" id="recipients"></div>'+
   (ask?'<div class="row wrap presets">'+['请解释修改理由','结合前文重写，保留原意','证据能支持本段结论吗？'].map(t=>'<button type="button" class="location" data-question="'+t+'">'+t+'</button>').join('')+'</div>':'')+
   '<label class="field">'+(ask?'本次追问':'希望重点检查的内容（可选）')+'<textarea maxlength="700" id="question" rows="3" placeholder="'+(ask?'输入问题，或点击上方常用问题':'例如，研究问题和结论能否相互对应')+'"></textarea></label>'+
   '<div id="estimate" class="aiPlan"></div><details class="sending"><summary>核对发送材料</summary><div id="docPreview"></div></details>'+
   '<p class="hint">将向上列服务发送本稿各章正文、类型、术语和本次要求。'+(ask?'还将发送当前建议稿与最近三轮问答。':'')+'请先脱敏并确认授权。各服务单独计费，模拟意见仅供作者判断。</p>'+
   '<label class="check consent"><input id="researchConsent" type="checkbox">同意向所列服务发送这些材料并开始计费</label>',
   abtn('close','','取消')+abtn('settings','Settings2','模型设置')+'<button class="btn blue" type="button" id="researchRun">确认发送</button>',true);
  const rolesUI=[...dl().querySelectorAll('[data-role]')],q=$('#question'),consent=$('#researchConsent'),run=$('#researchRun');
  const cfg=E.config(d),terms=E.protectedWords(d).filter(t=>rows.some(x=>x.t.includes(t)));
  const conversation=past.map(x=>({question:x.question,answer:x.overview.map(y=>y.text).join(' ').slice(0,950)}));
  const extra=ask?{currentDraft:r.p.draft,history:conversation}:{};
  const size=K.size(source);
  $('#docPreview').textContent=JSON.stringify({settings:cfg,terms,...extra},null,1)+'\n'+source.map(x=>'['+x.n+'] '+x.c+' '+x.t).join('\n');
  const selected=()=>rolesUI.filter(x=>x.value).map(x=>({mission:x.dataset.role,model:models.find(m=>m.id===x.value)}));
  const valid=()=>!panel||new Set(selected().filter(x=>x.mission!=='synthesis').map(x=>x.model.endpoint+' '+x.model.model)).size>=2;
  function refresh(){
   consent.checked=false;run.disabled=true;
   const list=selected();
   $('#recipients').textContent=list.map(x=>titles[x.mission]+' · '+x.model.endpoint).join('\n');
   $('#estimate').textContent=(valid()?'':'请为独立角色选择至少两个不同模型。')+(plan.layered?'将分块提取全文证据。':'每个角色均参考全文。')+'预计 '+(list.length*(1+plan.mapCalls))+' 次请求。\n'+list.map(x=>titles[x.mission]+' '+Usage.forecast(x.model.model,1+plan.mapCalls,Math.min(limit,size)+(x.mission==='synthesis'?4500:0),1600)).join('\n');
  }
  rolesUI.forEach(x=>x.onchange=refresh);
  q.oninput=refresh;
  dl().querySelectorAll('[data-question]').forEach(b=>b.onclick=()=>{q.value=b.dataset.question;refresh();q.focus()});
  consent.onchange=()=>{run.disabled=!consent.checked||!valid()||ask&&!q.value.trim()};
  run.onclick=()=>{if(!run.disabled&&consent.checked)execute(selected(),q.value.trim())};
  refresh();
  async function execute(list,question){
   const controller=new AbortController(),stamp=E.stamp(d),group=E.uid();
   const max=list.length*(1+plan.mapCalls);let count=0,token=0;
   setJob({controller});
   open(titles[kind],'<div class="aiRunning"><b id="aiStep">正在整理证据</b><progress id="aiProgress"></progress><p id="aiCounts"></p></div>'+note('每完成一份评审即保存，停止后已发出的请求仍可能计费。'),abtn('stop','X','停止审阅'));
   const records=[];
   try{
    for(const {mission,model} of list){
     const request=async(task,work)=>{
      if(controller.signal.aborted||E.stamp(d)!==stamp)throw Error('任务已停止或文稿有变化。');
      progress(titles[mission]+' · '+identify(model),count,max,token);
      const out=await api('review',{id:model.id,task,work:{...work,settings:cfg}},controller.signal);
      if(controller.signal.aborted||E.stamp(d)!==stamp)throw Error('任务已停止或文稿有变化。');
      count++;token+=out.total||0;return out.result;
     };
     let summary=[];
     if(plan.layered){
      const maxChars=Math.floor(plan.factLimit*.8);
      for(const piece of plan.pieces)summary.push((await request('map',{source:piece,maxChars})).digest);
      let round=0;
      while(K.size(summary)>plan.budget){
       if(++round>10||summary.length<2)throw Error('摘要超出容量，请调大上下文容量。');
       const reduced=[];
       for(let j=0;j<summary.length;j+=plan.groupSize){
        const part=summary.slice(j,j+plan.groupSize);
        reduced.push(part.length===1?part[0]:(await request('reduce',{summary:part,maxChars})).digest);
       }
       summary=reduced;
      }
     }
     const context=K.context(source,focus,plan,summary);
     const prior=mission==='synthesis'?{panel:records.map(v=>({role:titles[v.mission],overview:v.overview.map(o=>({label:o.label,text:o.text.slice(0,450),quotes:o.refs.map(r=>r.quote)})),issues:v.issues.map(o=>o.label)}))}:{};
     const result=await request('consult',{...context,...extra,...prior,mission,authorRequest:question,protectedTerms:terms});
     const stage={time:Date.now(),stamp,model:identify(model),mode:titles[mission],mission,group,question,target:ask?id:'',draft:result.draft||''};
     const record={...stage,issues:importIssues(result.issues,{rows,source},stage,id),
      overview:result.overview.map(o=>({...o,refs:toRefs(o.refs,{rows,source})}))};
     records.push(record);d.consults=[record,...(d.consults||[])].slice(0,40);
     cache=null;d.updated=Date.now();persist();
    }
    setJob(null);hide();render();
    Studio.report(0);
   }catch(e){
    setJob(null);render();open('审阅未完成','<p>'+esc(e.message)+'</p>'+note('已保存 '+records.length+' 份报告，可从审阅工具查看。'),abtn('close','','关闭'));
   }
  }
 }
 return {setup};
};
