"use strict";
const E=Engine,M=Manuscript,$=sel=>document.querySelector(sel);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const ico=(name,n=18)=>`<svg class="ico" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]||''}</svg>`;
const button=(act,icon,label='',cls='',id='',title='',extra='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''} ${extra}>${icon?ico(icon):''}${label?'<span>'+esc(label)+'</span>':''}</button>`;
const tool=(act,icon,title,id='',cls='')=>button(act,icon,'','tool '+cls,id,title);
const tag=(label,cls='')=>`<span class="pill ${cls}">${esc(label)}</span>`;
const textCount=t=>E.len(t).toLocaleString('zh-CN')+' 字';
const when=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
const $dlg=$('#dialog'),$menu=$('#menu'),scrollBox=$('#scroll');
const tabs=[['edit','Columns3','逐段审阅'],['logic','GitFork','全文逻辑审查'],['summary','ScanText','中心内容提炼'],['flags','Flag','问题清单']];
let d,db,docs=[],page='edit',filter='all',flagsFilter='open',hi=true,saveOK=true,msgTimer,actionForForm,imported,cache,menuButton,undoTrash;
const current=()=>d.sections.find(s=>s.id===d.current)||d.sections[0];
const sectionById=id=>d.sections.find(s=>s.id===id);
const byId=id=>E.all(d).find(r=>r.p.id===id);
const getIssues=()=>cache||(cache=E.issues(d));
const storageKey='yanmo-papers-1',prefs='yanmo-prefs-1';
function request(req){return new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)})}
// Workspace preferences stay separate from manuscript content and review status.
let single=false,folded=false;
const focused=new Map();
const chapterIcons={title:'Type',zh:'FileText',en:'Languages',intro:'BookOpen',review:'LibraryBig',theory:'Layers3',design:'Network',methods:'SlidersHorizontal',proof:'GitBranch',argument:'TextQuote',results:'ChartNoAxesCombined',discussion:'MessageSquareText',limits:'Target',conclusion:'ClipboardCheck',refs:'BookMarked',caption:'LayoutGrid',appendix:'Files',thanks:'Ribbon'};
const filterName=key=>({all:'全部段落',open:'未完成',done:'已完成'})[key]||E.states[key];
function filteredRows(s){
 return s.items.map((p,i)=>({p,i})).filter(({p})=>filter==='all'||filter==='done'&&E.done(p)||filter===p.status||filter==='open'&&!E.done(p));
}
function reviewPosition(s,rows){
 const id=focused.get(s.id);
 const prior=s.items.findIndex(p=>p.id===id);
 const index=rows.findIndex(row=>row.i>=prior);
 return index<0?Math.max(0,rows.length-1):index;
}
function setMode(mode){
 if(single===mode)return;
 const s=current();
 if(mode){
  // The preceding card may still peek out above a search hit near the chapter end.
  const view=scrollBox.getBoundingClientRect();
  const edge=Math.max(view.top,$('.reviewBar').getBoundingClientRect().bottom);
  let best=0,active;
  for(const el of document.querySelectorAll('#work .card')){
   const box=el.getBoundingClientRect();
   if(box.top>=view.bottom)break;
   const visible=Math.min(box.bottom,view.bottom)-Math.max(box.top,edge);
   if(el.id==='p-'+focused.get(s.id)&&box.top>=edge&&box.bottom<=view.bottom){active=el;break}
   if(visible>best){best=visible;active=el}
  }
  if(active)focused.set(s.id,active.id.slice(2));
 }
 single=mode;savePrefs();render(single);
 const id=focused.get(s.id);
 if(!single&&id&&filteredRows(s)[0]?.p.id!==id)$('#p-'+id)?.scrollIntoView({block:'start'});
 $('.viewModes [aria-pressed="true"]')?.focus?.({preventScroll:true});
}
function stepParagraph(by){
 const s=current(),rows=filteredRows(s),row=rows[reviewPosition(s,rows)+by];
 if(!row)return;
 focused.set(s.id,row.p.id);
 render(true);
 // Keep the next decision visible after leaving an expanded chapter report.
 if($('.lensBody')?.open)$('#p-'+row.p.id)?.scrollIntoView({block:'start'});
 const next=$('.pager [data-id="'+by+'"]');
 (next?.disabled?$('.pager [data-id="'+(-by)+'"]'):next)?.focus?.({preventScroll:true});
}
function resumeReview(){
 const rows=E.all(d),start=d.sections.indexOf(current());
 const order=d.sections.slice(start).concat(d.sections.slice(0,start));
 const pending=new Map();
 for(const r of rows)if(!E.done(r.p)&&!pending.has(r.s.id))pending.set(r.s.id,r.p.id);
 const next=order.find(s=>pending.has(s.id));
 if(next)go(pending.get(next.id));
 else if(!rows.length){close();page='edit';filter='all';render(true);addText()}
 else{close();page='logic';filter='all';render(true)}
}
function sidebarControl(){
 return button('fold',folded?'PanelLeftOpen':'PanelLeftClose','','tool fold','',folded?'展开目录':'收起目录','aria-controls="sidebar" aria-expanded="'+(!folded)+'"');
}
function savePrefs(){try{localStorage.setItem(prefs,JSON.stringify({active:d.id,hi,folded,single}))}catch{}}
function status(){
 const el=$('#saved');if(el)el.innerHTML=saveOK?ico('CloudCheck',19)+'<span>已保存至本地</span>':ico('CloudOff',19)+'<span>保存失败，请导出</span>';
}
function persist(del){
 if(del)try{localStorage.removeItem(prefs+'-at-'+del)}catch{}
 savePrefs();
 const error=()=>{saveOK=false;status();toast('浏览器未能保存，请导出 JSON 备份。',false)};
 if(db){
  try{
   const tr=db.transaction('papers','readwrite'),store=tr.objectStore('papers');
   if(del)store.delete(del);store.put(d);
   tr.oncomplete=()=>{saveOK=true;status()};tr.onabort=error;
  }catch{error()}
 }else try{localStorage.setItem(storageKey,JSON.stringify(docs));saveOK=true}catch{error()}
}
async function load(){
 let choices={};
 try{choices=JSON.parse(localStorage.getItem(prefs))||{};hi=choices.hi!==false;folded=choices.folded===true;single=choices.single===true}catch{}
 try{
  const req=indexedDB.open('YanmoDesk',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'id'});
  db=await request(req);docs=await request(db.transaction('papers').objectStore('papers').getAll());
 }catch{db=null;try{docs=JSON.parse(localStorage.getItem(storageKey))||[]}catch{docs=[]}}
 if(!docs.length)docs=[E.academicExample()];
 d=docs.find(x=>x.id===choices.active)||docs[0];persist();render(true);
}
function update(msg,top=false){
 d.updated=Date.now();cache=null;persist();render(top);if(msg)toast(msg);
}
function selectPaper(p){
 Studio.remember();
 if(!docs.includes(p))docs.push(p);
 d=p;page='edit';filter='all';flagsFilter='open';undoTrash=null;cache=null;close();persist();render(true);Studio.restore();
}
function toast(msg,ok=true,undo=false){
 const t=$('#message');clearTimeout(msgTimer);
 t.innerHTML=ico(ok?'CircleCheck':'CircleAlert')+esc(msg)+(undo?button('undoDelete','','撤销','text'): '');
 t.hidden=false;msgTimer=setTimeout(()=>t.hidden=true,undo?8500:2900);
}
function brand(){
 const logo='<img src="mark.svg" alt="" width="36" height="36"><strong>研墨</strong>';
 const web=typeof location!=='undefined'&&/^https?:$/.test(location.protocol);
 return web?'<a class="brand" href="./" aria-label="返回研墨首页" title="返回首页">'+logo+'</a>':'<div class="brand">'+logo+'</div>';
}
function render(top=false){
 const rows=E.all(d),total=rows.length,done=rows.filter(r=>E.done(r.p)).length,percent=total?Math.round(done*100/total):0;
 const issues=getIssues().filter(f=>!f.done).length;
 document.body.classList.toggle('directory-folded',folded);
 $('#top').innerHTML=`
 <div class="row identity">
 ${tool('side','Menu','论文目录','','mobile')}
 ${brand()}
 <i class="vline"></i>
 <button class="picker" data-act="papers" title="切换或新建论文"><b>${esc(d.name)}</b>${ico('ChevronDown',16)}</button>
 ${d.demo?tag('示例稿','sample'):''}
 <button class="studyPicker" data-act="profile" title="学科、论文类型与润色风格">${ico('Layers3',16)}<span>${esc(E.profiles[E.profile(d)].name)}</span>${ico('ChevronDown',14)}</button>
 </div>
 <div class="row actions">
 <button id="saved" data-act="help" title="查看自动保存与备份说明"></button><i class="vline"></i>
 ${Advisor.settingButton()}
 ${button('import','Upload','导入','btn white','','导入论文或备份')}
 <button class="btn blue" data-act="export" aria-label="导出" aria-haspopup="menu">${ico('Download')}<span>导出</span>${ico('ChevronDown',15)}</button>
 </div>`;
 status();Advisor.drawStatus();
 $('#sidebar').innerHTML=`
 <div class="progress">
  <div class="row progressInfo">
   <div class="percent" style="--amount:${percent}%" role="progressbar" aria-label="全文审阅进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><strong>${percent}<small>%</small></strong></div>
   <div>全文审阅进度<div class="completion">已完成 <b>${done}</b> / ${total} 段</div></div>
  </div>
  <button type="button" class="resume" data-act="resume">${total?done<total?'继续审阅':'查看全文逻辑':'录入原文'}${ico('ChevronRight',16)}</button>
 </div>
 <div class="sideTitle"><span>论文目录</span>${d.demo?button('lab-tour','BookOpen','新手演示','tourLink','0'):''}${tool('newSection','Plus','新增章节')}</div>
 <div id="chapters">${d.sections.map(s=>{
  const n=s.items.filter(E.done).length,full=n&&n===s.items.length;
  const active=page==='edit'&&s.id===d.current;
  return `<button type="button" class="chapter ${active?'active':''}" ${active?'aria-current="true"':''} data-act="section" data-id="${s.id}" title="${esc(s.name)} · 已完成 ${n} / ${s.items.length} 段">${ico(Object.hasOwn(chapterIcons,s.kind)?chapterIcons[s.kind]:'FileText',17)}<span>${esc(s.name)}</span><small>${full?ico('CircleCheck',16):n+' / '+s.items.length}</small></button>`;
 }).join('')}</div>
 <div class="sideBottom">${button('profile','Layers3',E.profiles[E.profile(d)].name,'plain profileMobile')}${button('search','Search','搜索全文','plain searchMobile')}${button('terms','ShieldCheck','学术术语库','plain')}${button('studio','LayoutGrid','审阅工具','plain studioMobile','overview')}${button('help','CircleQuestionMark','使用说明','plain')}</div>`;
 $('#tabs').innerHTML=`${sidebarControl()}${tool('lab-readerOff','Minimize2','退出沉浸阅读','','readerOff')}<div class="tabset">${tabs.map(([key,icon,label])=>`<button data-act="page" data-id="${key}" class="tab ${page===key?'active':''}" ${page===key?'aria-current="page"':''}>${ico(icon,18)}<span>${label}</span><span class="tinyTab">${({edit:'审阅',logic:'逻辑',summary:'提炼',flags:'问题'})[key]}</span>${key==='flags'&&issues?'<b>'+issues+'</b>':''}</button>`).join('')}</div><button class="toolEntry ${page==='tools'?'active':''}" data-act="studio" data-id="overview" aria-label="审阅工具">${ico('LayoutGrid',17)}<span>审阅工具</span></button><button class="searchBtn" data-act="search" aria-label="搜索全文" title="搜索全文 (Ctrl+K)">${ico('Search',18)}<span>搜索全文</span><kbd>Ctrl K</kbd></button>`;
 const y=scrollBox.scrollTop;
 const prevId=single&&page==='edit'?focused.get(d.current):null;
 $('#work').innerHTML=({edit:renderEditor,logic:renderLogic,summary:renderSummary,flags:renderFlags,tools:Studio.view}[page])();
 Studio.attach();
 if(page==='edit'&&scrollBox.querySelector)Studio.scheduled();
 scrollBox.scrollTop=top||(prevId&&prevId!==focused.get(d.current))?0:y;
 if(page==='edit')$('#chapters .active')?.scrollIntoView({block:'nearest'});
}
const empty=(icon,title,desc,action='')=>`<section class="empty surface"><div>${ico(icon,28)}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p>${action}</section>`;
function header(name,sub,buttons=''){
 return `<div class="heading"><div class="headingName"><h1>${esc(name)}</h1>${sub?'<span class="meta">'+esc(sub)+'</span>':''}</div><div class="row controls">${buttons}</div></div>`;
}
function renderEditor(){
 const s=current(),rows=filteredRows(s),pos=reviewPosition(s,rows),active=rows[pos];
 if(single&&active)focused.set(s.id,active.p.id);
 const visible=single&&active?[active]:rows;
 const pager=single&&active?`<div class="row pager" role="group" aria-label="切换当前筛选中的段落">
  ${button('step','ChevronLeft','','tool','-1','上一段',pos===0?'disabled':'')}
  <span aria-live="polite">${pos+1} / ${rows.length}</span>
  ${button('step','ChevronRight','','tool','1','下一段',pos===rows.length-1?'disabled':'')}
 </div>`:'';
 return `${chapterPanel(s)}
 <div class="reviewBar">
  <div class="row browse">
   <div class="viewModes" role="group" aria-label="段落显示方式">
    ${button('mode','Rows3','连续','','list','连续查看本章段落','aria-pressed="'+(!single)+'"')}
    ${button('mode','Focus','单段','','single','单段专注模式','aria-pressed="'+single+'"')}
   </div>
   <button type="button" class="filter ${filter==='all'?'':'blueText'}" data-act="filter" title="按修改状态筛选" aria-haspopup="menu">${ico('ListFilter',16)}<span>${filterName(filter)}</span>${ico('ChevronDown',14)}</button>
   ${pager}
  </div>
  <div class="row controls">
   ${button('add','Plus','新增段落','btn white','','新增段落','aria-label="新增段落"')}
   <button class="btn blue" data-act="ai-scope" aria-haspopup="menu">${ico('Sparkles')}<span>AI 审阅</span>${ico('ChevronDown',15)}</button>
  </div>
 </div>
 ${s.items.length?(visible.length?visible.map(r=>card(r.p,r.i)).join(''):empty('ListFilter','没有符合条件的段落','换个筛选条件，或显示本章全部段落。',button('all','','显示全部','btn white'))):empty('FilePenLine','录入'+s.name,'可一次粘贴多段原文，按换行拆分后逐段审阅。',button('add','Plus','录入原文','btn blue'))}`;
}
function notesHtml(notes){
 const colors=t=>/学术|术语|英文|题名/.test(t)?'violet':/逻辑|统计|证据|时间|引文/.test(t)?'orange':/保留/.test(t)?'gray':'green';
 return notes.map(n=>`<div class="reason">${tag(n.tag,colors(n.tag))}<span>${esc(n.detail)}</span></div>`).join('');
}
function card(p,i){
 const id=p.id,finished=E.done(p),ready=!!p.draft,n=p.flags.filter(f=>!f.done).length;
 const changes=hi&&ready?E.diff(p.raw,p.draft).map(([t,on])=>on?'<mark>'+esc(t)+'</mark>':esc(t)).join(''):esc(p.draft);
 const label=(icon,title,actions)=>`<div class="colTitle">${ico(icon,18)}<b>${title}</b><div>${actions}</div></div>`;
 return `<article class="card surface" id="p-${id}">
 <div class="cardHead"><div class="row"><span class="accent"></span><h2>第 ${i+1} 段</h2>${tag(E.states[p.status],p.status+' state')}${p.sub?'<span class="sub" title="'+esc(p.sub)+'">'+esc(p.sub)+'</span>':''}</div>
 <div class="row tools">${Advisor.online?button('ai-consult-ask','MessageSquareText','追问','askBtn',id,'追问本段'):''}${ready&&p.draft!==p.raw&&!p.ai?.held?button('lab-split','GitCompare','逐处采纳','diffBtn',id,'逐处采纳'):''}${button('mark','Flag',n?'已标记 '+n:'标记问题',n?'warn':'',id,'标记问题')}${button('history','History','历史记录','',id,'历史记录')}<i class="vline"></i>${tool('more','Ellipsis','更多操作',id)}</div></div>
 <div class="columns">
 <section class="col original">${label('FileText','原文',tool('editRaw','SquarePen','编辑原文',id))}
 <div class="prose">${esc(p.raw)}</div></section>
 <section class="col proposed">${label('Sparkles','建议修改稿',(ready?tool('copy','Copy','复制建议修改稿',id):'')+tool('editDraft','SquarePen','编辑建议修改稿',id))}
 ${ready?'<div class="prose">'+changes+'</div>'+Advisor.held(p):'<div class="pendingText">润色后将在此显示建议修改稿。</div>'}</section>
 <section class="col reasons">${label('Lightbulb','修改理由',tool('editNotes','SquarePen','编辑修改理由',id))}
 ${Advisor.paragraph(p)}${paragraphReview(p,i)}${p.notes.length?notesHtml(p.notes):'<div class="pendingText">可查看措辞、逻辑和术语调整的依据。</div>'}</section>
 </div>
 <div class="cardFoot"><div class="row footMeta">${ready?`<button class="toggle" data-act="highlight" role="switch" aria-checked="${hi}"><span class="switch"></span>高亮修改</button><i class="vline"></i>${button('polish','RefreshCcw','本地润色','',id)}`:'<span class="row">'+ico('ShieldCheck',16)+'术语保护已开启</span>'}</div>
 <div class="row decisions">${!finished?button('ai-one','Sparkles','AI 审阅本段','btn aiAction sm',id):''}${finished?button('reopen','RotateCcw','重新编辑','btn white sm',id):button('keep','','保留原文','btn white sm',id)+(ready?(p.ai?.held?button('ai-heldEdit','SquarePen','核对模型稿','btn blue sm',id):button('accept','Check','采纳修改','btn blue sm',id)):button('polish','SpellCheck','本地润色','btn white sm',id))}</div></div></article>`;
}
function loc(r){
 return button('go','FileText',E.place(r),'location',r.p.id);
}
function issueHtml(x){
 return `<article class="issue ${x.done?'resolved':''}"><div class="row issueTop">${tag(x.done?'已解决':x.cat,x.done?'green':x.level==='重点'?'orange':'violet')}${x.stale?tag('正文有变动','gray'):''}<h3>${esc(x.label)}</h3></div><p>${esc(x.detail)}</p>${x.quotes?.length?'<div class="sourceQuotes">'+x.quotes.map(q=>'<q>'+esc(q.quote)+'</q>').join('')+'</div>':''}
 <div class="row split"><div class="refs">${x.refs.map(loc).join('')}</div><div class="row">${x.auto?'':tool('editFlag','SquarePen','编辑标记',x.id)}${button('resolve',x.done?'RotateCcw':'CheckCheck',x.done?'重新打开':'标为已解决','btn white sm',x.id)}</div></div></article>`;
}
function renderLogic(){
 const hits=getIssues().filter(x=>x.auto),left=hits.filter(x=>!x.done);
 const path=d.sections.filter(s=>!['refs','thanks','appendix'].includes(s.kind));
 return header('全文逻辑审查',left.length+' 项待核对',button('refresh','RefreshCcw','本地复查','btn white')+button('ai-logic','Sparkles','AI 全文审查','btn blue'))+Advisor.report()+
 `<section class="surface block"><div class="row split wrap"><h2>研究主线</h2>${button('profile','Layers3',E.profiles[E.profile(d)].name,'location')}</div><p class="description">本次重点核对${esc(E.profiles[E.profile(d)].focus)}。未采纳的段落按原文审查。</p>
 <div class="row wrap labGroup">${button('studio','GitFork','打开逻辑图','btn white sm','logic')}${button('studio','ScanSearch','一致性与引文核对','btn white sm','checks')}</div><div class="chain">${path.map(s=>`<button data-act="section" data-id="${s.id}">${ico(s.items.length?'CircleCheck':'CircleDashed')}<b>${esc(s.name)}</b><span>${s.items.length?s.items.length+' 段':'待录入'}</span></button>`).join('')}</div></section>
 <section class="surface block"><h2>跨章节核对</h2><p class="description">本地规则持续核对文字线索。AI 审阅后带有 AI 标记的问题会一同列出。请对照原始数据核实。</p>
 ${hits.length?[...left,...hits.filter(x=>x.done)].map(issueHtml).join(''):'<div class="notice">'+ico('Info')+'当前没有检测到问题。请继续核对研究设计和原始资料。</div>'}</section>
 ${d.sections.some(s=>s.analysis)?'<section class="surface block"><h2>各章分析</h2>'+d.sections.filter(s=>s.analysis).map(s=>'<div class="digest"><h3>'+button('section','FileText',s.name,'location',s.id)+'</h3><div>'+esc(s.analysis.overview.at(-1)?.text||'')+(s.analysis.stamp!==E.stamp(d)?'（需更新）':'')+'</div></div>').join('')+'</section>':''}
 ${d.sections.filter(s=>s.items.length).map(s=>`<details class="surface"><summary>${esc(s.name)} <small>· ${s.items.length} 段</small></summary><div class="reading">${s.items.map((p,i)=>'<button data-act="go" data-id="'+p.id+'">第 '+(i+1)+' 段</button><p>'+esc(E.out(p))+'</p>').join('')}</div></details>`).join('')}`;
}
function renderSummary(){
 const {items,words}=E.extract(d);
 return header('中心内容提炼','根据当前正文提取',button('copySummary','Copy','复制摘录','btn white')+button('ai-logic','Sparkles','AI 提炼与分析','btn blue'))+Advisor.report(true)+
 `<section class="surface block"><h2>正文摘录</h2><p class="description">以下内容摘自原文与已采纳的修改稿。点击段落位置可返回修改。</p>
 ${items.map(x=>`<div class="digest"><h3>${x.label}</h3><div>${x.text?'<div class="prose">'+esc(x.text)+'</div>'+loc(x.ref):'<div class="muted">尚未提取到对应内容</div>'}</div></div>`).join('')}</section>
 <section class="surface block"><h2>核心术语</h2><div class="termCloud">${words.map(x=>button('findWord','',x.t+' · '+x.n+' 次','chip',x.t)).join('')||'暂无匹配的术语'}</div></section>`;
}
function renderFlags(){
 const all=getIssues(),hits=all.filter(x=>flagsFilter==='all'||(flagsFilter==='open'?!x.done:x.done));
 return header('问题清单',all.filter(x=>!x.done).length+' 项待处理',button('studio','ListTodo','按优先级查看','btn white','checks')+button('mark','Plus','标记问题','btn blue'))+
 `<section class="surface block"><div class="filters">${[['open','待处理'],['solved','已解决'],['all','全部']].map(([id,t])=>button('flagsFilter','',t,id===flagsFilter?'selected':'',id)).join('')}</div>
 ${hits.length?hits.map(issueHtml).join(''):'<div class="notice">'+ico('CircleCheck')+'当前没有符合条件的问题。</div>'}</section>`;
}
function closeMenu(){
 $menu.hidden=true;menuButton=null;
}
function menu(el,items){
 if(menuButton===el&&!$menu.hidden){closeMenu();return}
 menuButton=el;
 $menu.innerHTML=items.map(it=>it?button(it[0],it[1],it[2],it[4]||'',it[3]||''):'<hr>').join('');
 $menu.hidden=false;
 const a=el.getBoundingClientRect(),b=$menu.getBoundingClientRect();
 $menu.style.top=Math.max(8,(a.bottom+b.height+12<innerHeight?a.bottom+6:a.top-b.height-6))+'px';
 $menu.style.left=Math.max(8,Math.min(innerWidth-b.width-8,a.right-b.width))+'px';
}
function close(){
 $dlg.close();actionForForm=null;closeMenu();document.body.classList.remove('openSide');
}
const field=(label,name,value='',ph='',max=120)=>`<label class="field">${esc(label)}<input type="text" name="${name}" value="${esc(value)}" placeholder="${esc(ph)}" maxlength="${max}" required></label>`;
const area=(label,name,value='',ph='',n=7,required=true)=>`<label class="field">${esc(label)}<textarea rows="${n}" name="${name}" placeholder="${esc(ph)}" maxlength="100000" ${required?'required':''}>${esc(value)}</textarea></label>`;
const note=t=>'<p class="hint">'+esc(t)+'</p>';
function dialog(title,html,submit='',fn=null,wide=false,danger=false){
 closeMenu();document.body.classList.remove('openSide');
 $dlg.className=wide?'wide':'';
 $dlg.innerHTML=`<form><div class="dlgHead"><h2 id="dialogTitle">${esc(title)}</h2>${tool('close','X','关闭')}</div><div class="dlgBody">${html}<div class="error" role="alert" hidden></div></div>
 ${submit?'<div class="dlgFoot">'+button('close','','取消','btn white')+'<button class="btn '+(danger?'red':'blue')+'" type="submit">'+esc(submit)+'</button></div>':''}</form>`;
 actionForForm=fn;if(!$dlg.open)$dlg.showModal();
 const input=$dlg.querySelector('input[type=text],textarea');if(input)input.focus();
}
function err(msg){const e=$dlg.querySelector('.error');if(e){e.textContent=msg;e.hidden=false;e.scrollIntoView({block:'nearest'})}else toast(msg,false)}
function confirmAct(title,text,submit,action,danger=false){
 dialog(title,'<p class="confirm">'+esc(text)+'</p>',submit,()=>{close();action()},false,danger);
}
const S=E.scholar;
function chapterPanel(s){
 const cfg=E.config(d),a=s.analysis,n=s.items.length;
 const focus=s.guide||S.role(s.kind)[1];
 const issues=getIssues().filter(x=>!x.done&&x.refs.some(r=>r.s===s));
 const mark=issues.find(x=>x.level==='重点')||issues[0];
 const lens=mark?'<div class="firstFix">'+loc(mark.refs.find(r=>r.s===s))+'<span>'+esc(mark.label)+'。'+esc(mark.detail)+'</span></div>':'';
 const advice=a?`<div class="chapterOpinion"><div class="analysisBy">${esc(a.model)} · ${esc(a.mode)} · ${when(a.time)}</div>
  ${a.stamp!==E.stamp(d)?'<p class="warning">正文或审阅设置已更新，请复核本章分析。</p>':''}
  ${a.overview.map(v=>'<div class="point"><strong>'+esc(v.label)+'</strong><div>'+esc(v.text)+'<div class="refs">'+v.refs.map(x=>byId(x.id)).filter(Boolean).map(loc).join('')+'</div></div></div>').join('')}
  ${a.issues?.length?button('page','Flag','查看问题清单','text','flags'):''}</div>`:
  `<div class="chapterOpinion">
   <div class="point"><strong>本章任务</strong><div>${esc(S.role(s.kind)[1])}</div></div>
   ${s.guide?'<div class="point"><strong>补充要求</strong><div>'+esc(s.guide)+'</div></div>':''}
   <div class="point"><strong>论文类型</strong><div>${esc(cfg.study)} · ${esc(cfg.focus)}</div></div>
   <div class="point"><strong>本地核对</strong><div>${n?'本章 '+n+' 段，'+s.items.filter(E.done).length+' 段已确认，'+issues.length+' 条关联问题待核对。':'录入正文后，可按段查看核对建议。'}${lens}</div></div>
  </div>`;
 return `<section class="lens surface" aria-label="章节审阅">
  <div class="chapterIntro">
   <div class="headingName">
    <h1><button type="button" class="sectionTitle" data-act="chapterOptions" aria-haspopup="menu" title="${esc(s.name)} · 章节设置"><span>${esc(s.name)}</span>${ico('ChevronDown',17)}</button></h1>
    <span class="meta">${n} 段 <i>·</i> ${textCount(s.items.map(p=>p.raw).join(''))}</span>
   </div>
   <div class="lensBar">
    <div class="lensMeta">${button('profile','Sparkles',S.styles[cfg.style],'polishLink','','学科与润色风格')}<span title="${esc(cfg.field)}">${esc(cfg.field)}</span></div>
    <div class="lensButtons">
     ${button('renameSection','Layers3','章节要求','kindLink','','设置本章类型与补充要求 · '+S.role(s.kind)[0])}
     ${button('guides','BookOpen','查看提示词','text')}
     ${Advisor.online&&n?button('ai-section','ScanText',a?'重新分析本章':'AI 分析本章','btn white sm'):''}
    </div>
   </div>
  </div>
  <details class="lensBody" ${a?'open':''}>
   <summary>${ico('ChevronRight',15)}<b>${a?'章节分析':'本章重点'}</b> <span>${esc(a?a.overview[0]?.text||s.name:focus)}</span></summary>
   ${advice}
  </details>
 </section>`;
}
function paragraphReview(p,i){
 const s=current(),a=p.ai?.analysis||S.diagnostic(s,p,i);
 return `<details class="paraReview" ${p.ai?.analysis?'open':''}><summary>${ico('ChevronRight',15)}${p.ai?.analysis?'段落分析':'本段核对'} <small>${esc(a.role)}</small></summary><div><p>${esc(a.diagnosis)}</p><p><b>改进建议</b> ${esc(a.action)}</p>${button('guides','BookOpen','查看本段提示词','text',p.id)}</div></details>`;
}
function guideDialog(id=''){
 const r=byId(id),s=r?.s||current(),cfg=E.config(d);
 const sentence=S.prompt(cfg,[s.kind],r?'review':'section')+'\n\n论文类型 · '+cfg.study+'　'+cfg.focus+'\n学科 · '+cfg.field+'\n章节 · '+s.name+(s.guide?'\n作者补充要求 · '+s.guide:'')+(r?'\n第 '+(r.i+1)+' 段 · '+S.assignment(s,r.p,r.i):'\n章节分析 · 分别说明本章作用、论证与衔接、优先改进。请结合具体段落给出修改次序。');
 dialog(S.styles[cfg.style]+' · '+(r?'本段提示词':'本章提示词'),note('按当前学科、类型与章节生成。这里只展示写作指引，不包含模型接口的格式指令。Nature Polish 是内置的学术润色风格，不代表期刊官方要求。')+
 '<div class="promptSheet">'+esc(sentence)+'</div><div class="row wrap guideButtons">'+button('copyPrompt','Copy','复制提示词','btn blue sm')+button('profile','Settings2','审阅设置','btn white sm')+button('renameSection','Layers3','章节要求','btn white sm')+'</div>','',null,true);
}
function options(list,value){
 return Object.entries(list).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(Array.isArray(v)?v[0]:v.name||v)+'</option>').join('');
}
function profileBox(selected='auto',showHint=true,source={}){
 const k=Object.hasOwn(E.profiles,selected)?selected:'auto';
 return `<div class="settingGrid"><label class="field">学科领域<select name="field" id="fieldChoice">${options(S.fields,source.field||'auto')}</select></label>
 <label class="field">论文类型<select name="profile" id="profileChoice">${options(E.profiles,k)}</select></label></div>
 <div id="specialtyBox" ${source.field==='custom'?'':'hidden'}><label class="field">自定义学科<input name="specialty" id="specialtyChoice" maxlength="80" placeholder="例如，景观考古学" value="${esc(source.specialty||'')}"></label></div>
 ${showHint?'<div class="hint" id="profileHint">'+esc(E.profiles[k].focus)+'</div>':''}
 <label class="field">润色风格<select name="style" id="styleChoice">${options(S.styles,S.style(source))}</select></label>
 <div class="hint">Nature Polish 先检查论证和证据，再润色句子。基础校润侧重语法与措辞。学术翻译会在模型审阅时切换中英文，其他模式沿用原文语言。自定义审阅风格作用于模型提示词，本地规则仅作基础校润。</div>`;
}
function applySettings(paper,data){
 const field=data.get('field')||'auto',custom=data.get('specialty')?.trim()||'';
 if(field==='custom'&&!custom)throw Error('请输入自定义学科名称。');
 paper.profile=data.get('profile')||'auto';paper.style=data.get('style')||'nature';paper.field=field;paper.specialty=field==='custom'?custom:'';
 return paper;
}
function changeProfile(){
 const cfg=E.config(d);
 dialog('学科与审阅设置',profileBox(d.profile,true,d)+
 '<div class="notice">'+ico('ListChecks')+'<div>当前采用「'+esc(cfg.field)+' · '+esc(cfg.study)+'」<br>'+esc(cfg.focus)+'</div></div>'+
 note('更改设置会更新提示词、逻辑审查和术语库。现有章节、原文和修改历史都会保留。章节类型可在章名旁单独调整。'),'应用设置',data=>{
  applySettings(d,data);close();update('已应用'+E.profiles[E.profile(d)].name+'审阅设置');
 },true);
}
function paperDialog(){
 dialog('论文工作台',`<div class="listBox paperDesk">${[...docs].sort((a,b)=>b.updated-a.updated).map(x=>`<div class="docLine"><button class="docItem" data-act="choose" data-id="${x.id}" type="button">${ico(x.id===d.id?'CircleCheck':'FileText',21)}<div><strong>${esc(x.name)} ${x.demo?tag('示例稿','sample'):''}</strong><small>${E.all(x).filter(r=>E.done(r.p)).length} / ${E.all(x).length} 段已确认 · ${E.issues(x).filter(q=>!q.done).length} 个待办 · ${when(x.updated)}</small></div></button>${tool('rename','Pencil','重命名',x.id)}${tool('deletePaper','Trash2','删除论文',x.id)}</div>`).join('')}</div>
 <div class="row wrap">${button('new','Plus','新建论文','btn blue')}${button('import','Upload','导入论文','btn white')}${docs.some(p=>p.demo&&p.name==='城市树冠与夏季地表温度')?'':button('academicSample','BookOpen','通用示例','btn white')}${docs.some(p=>p.demo&&p.name==='医学学位论文')?'':button('sample','BookOpen','医学示例','btn white')}${docs.some(p=>p.demo&&p.name==='肝移植学位论文')?'':button('liverSample','BookOpen','肝移植示例','btn white')}</div>`+note('每篇论文独立保存于当前浏览器，清除网站数据前请先导出备份。'),'',null,true);
}
function addText(){
 const s=current();
 dialog('新增段落',selectSection(s.id)+area('原文','raw','','粘贴论文原文，可一次录入多段…',9)+
 '<div class="opts"><label><input name="split" type="checkbox" checked>按换行拆分段落</label><label><input name="review" type="checkbox" checked>录入后用本地规则润色</label></div>',
 '添加到论文',data=>{
  const sec=sectionById(data.get('section')),lines=data.get('split')?data.get('raw').split(/\r?\n+/):[data.get('raw')];
  const ps=lines.map(t=>t.trim()).filter(Boolean).map(t=>E.para(t));if(!ps.length)return err('请先输入原文。');
  if(ps.length>800)return err('单次最多添加 800 段。');
  sec.items.push(...ps);
  if(data.get('review')){const vocab=E.protectedWords(d);ps.forEach(p=>E.review(p,sec,d,vocab))}
  page='edit';filter='all';d.current=sec.id;close();update('已添加 '+ps.length+' 段');jump(ps[0].id);
 },true)
}
function selectSection(id){
 return '<label class="field">所属章节<select name="section">'+d.sections.map(s=>'<option value="'+s.id+'" '+(s.id===id?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>';
}
function editText(r,part){
 const {p,s}=r,raw=part==='raw';
 dialog(raw?'编辑原文':'编辑建议修改稿',
 (raw?selectSection(s.id):'<details><summary>查看原文</summary><p class="prose">'+esc(p.raw)+'</p></details>')+
 area(E.place(r),part,raw?p.raw:p.draft||p.raw,'请输入内容',10)+
 (raw?'<label class="check"><input name="review" type="checkbox" checked>原文变更后用本地规则润色</label>'+note('更改原文后，现有建议和处理状态会移入历史记录。'):'<div id="compare"></div>'+note('保存后回到待确认状态。原文和旧版本仍会保留。')),
 '保存修改',data=>{
  const txt=data.get(part).trim();if(!txt)return err('正文不能为空。');
  const sec=raw?sectionById(data.get('section')):s;
  if(txt===p[part]&&sec===s){close();return}
  E.saveVersion(p,raw?'编辑原文前':'手动修改前');
  if(raw){
   if(sec!==s){s.items.splice(s.items.indexOf(p),1);sec.items.push(p);d.current=sec.id;p.sub=''}
   delete p.ai;p.raw=txt;p.status='pending';p.draft='';p.notes=[];
   if(data.get('review'))E.review(p,sec,d);
  }else{
   if(p.ai){delete p.ai.held;p.ai.mode='AI 建议后手动修订'}p.draft=txt;p.status='ready';p.notes=[E.note('手动修订','本稿已手动编辑，可在修改理由栏补充说明。'),...p.notes.filter(n=>n.tag!=='手动修订'&&n.tag!=='原文保留')];
  }
  close();filter='all';update('修改已保存');jump(p.id);
 },true);
 if(!raw){
  const box=$dlg.querySelector('textarea');
  const check=()=>{
   const diff=protectedDiff(p.raw,box.value);
   $('#compare').innerHTML=diff?'<div class="warning">'+ico('TriangleAlert')+esc(diff)+'</div>':'';
  };box.oninput=check;check();
 }
}
function protectedDiff(a,b){
 const nums=t=>(t.match(E.tokenRE)||[]).join('|');
 const missing=E.protectedWords(d).filter(t=>a.includes(t)&&!b.includes(t));
 return [nums(a)!==nums(b)?'数字、统计符号或缩写有变化，请复核。':'',missing.length?'请确认以下术语的改动：'+missing.join('、'):''].join('');
}
function editNotes(p){
 const line=(n)=>`<div class="reasonEdit"><input type="text" value="${esc(n.tag)}" maxlength="40" placeholder="类别"><textarea rows="2" placeholder="修改理由">${esc(n.detail)}</textarea>${tool('removeNote','X','移除此条')}</div>`;
 dialog('编辑修改理由','<div id="noteList">'+(p.notes.length?p.notes:[E.note('用语调整','')]).map(line).join('')+'</div>'+button('appendNote','Plus','添加理由','btn white sm'),'保存理由',()=>{
  const notes=Array.from($dlg.querySelectorAll('.reasonEdit'),row=>E.note(row.querySelector('input').value.trim()||'修改说明',row.querySelector('textarea').value.trim())).filter(n=>n.detail);
  if(!notes.length)return err('请至少保留一条说明。');
  E.saveVersion(p,'修改理由编辑前');p.notes=notes;close();update('修改理由已保存');
 },true);
 $dlg.querySelector('[data-act=appendNote]').onclick=()=>$('#noteList').insertAdjacentHTML('beforeend',line(E.note('','')));
}
function history(p){
 dialog('历史记录',note('每次修改前都会保留一个版本。恢复版本不会删除问题标记。')+
 (p.history.length?p.history.map((v,i)=>`<details ${!i?'open':''}><summary>${esc(v.action)} <small>· ${when(v.time)}</small></summary><div class="reading"><b>原文</b><p>${esc(v.raw)}</p>${v.draft?'<b>建议修改稿</b><p>'+esc(v.draft)+'</p>':''}${notesHtml(v.notes)}<div class="row split">${tag(E.states[v.status],v.status)}${button('restore','RotateCcw','恢复此版本','btn white sm',p.id+':'+i)}</div></div></details>`).join(''):'<p class="notice">这是初始版本。编辑或确认修改后，可在这里恢复。</p>'),'',null,true);
}
function flagDialog(id='',item=null){
 const rows=E.all(d);
 if(!rows.length){toast('请先添加一个段落',false);return}
 const r=byId(id)||rows.find(x=>x.s.id===d.current)||rows[0];
 const records=r.p.flags.map(f=>`<div class="docLine">${ico(f.done?'CircleCheck':'Flag')}<span>${esc(f.label)}</span>${tool('editFlag','Pencil','编辑标记',f.id)}${tool('resolve',f.done?'RotateCcw':'CheckCheck',f.done?'重新打开':'标为已解决',f.id)}</div>`).join('');
 dialog(item?'编辑问题':'标记问题',
 (id?note(E.place(r)+' · '+r.t.slice(0,40)+(r.t.length>40?'…':'')):'<label class="field">关联段落<select name="target">'+rows.map(a=>'<option value="'+a.p.id+'" '+(a.p===r.p?'selected':'')+'>'+esc(E.place(a)+' · '+a.t.slice(0,25))+'</option>').join('')+'</select></label>')+
 (!item&&records?'<div class="listBox">'+records+'</div>':'')+
 field('问题标题','label',item?.label||'','例如，核实论点与引文的对应关系')+area('补充说明（可选）','detail',item?.detail||'','添加核对依据或修改建议',4,false)+(item?button('removeFlag','Trash2','删除标记','dangerText',item.id):''),
 item?'保存修改':'添加标记',data=>{
  const label=data.get('label').trim(),detail=data.get('detail').trim();if(!label)return err('请输入问题标题。');
  const p=byId(data.get('target')||r.p.id).p;
  if(item)Object.assign(p.flags.find(f=>f.id===item.id),{label,detail});else p.flags.push({id:E.uid(),label,detail,done:false});
  close();flagsFilter='open';update('问题标记已保存');
 });
}
function jump(id){
 if(single&&page==='edit'&&focused.get(d.current)!==id&&current().items.some(p=>p.id===id)){
  focused.set(d.current,id);render(true);
 }
 const el=$('#p-'+id);if(el){
  el.scrollIntoView({block:'start'});el.classList.add('located');
  setTimeout(()=>el.classList.remove('located'),1300)
 }
}
function go(id){
 const r=byId(id);if(!r)return;close();page='edit';filter='all';d.current=r.s.id;focused.set(d.current,id);persist();render(true);jump(id)
}
function find(value=''){
 const rows=E.all(d);
 dialog('搜索全文','<input type="text" id="query" value="'+esc(value)+'" placeholder="查找原文、修改稿、理由或标记…" aria-label="查找内容"><div id="matches"></div>','',null,true);
 const input=$('#query');
 input.oninput=()=>{
  const q=input.value.trim().toLowerCase();
  const hits=rows.filter(({s,p})=>[s.name,p.sub,p.raw,p.draft,...p.notes.flatMap(n=>[n.detail,n.tag]),...p.flags.flatMap(x=>[x.label,x.detail])].join(' ').toLowerCase().includes(q));
  $('#matches').innerHTML=note(hits.length+' 个段落')+hits.slice(0,150).map(r=>`<button class="result" data-act="go" type="button" data-id="${r.p.id}"><b>${esc(E.place(r))}</b><span>${esc(r.t.slice(0,80))}</span></button>`).join('');
 };input.oninput();
}
function termDialog(){
 const text=E.all(d).map(r=>r.t).join('\n');
 dialog('学术术语库',note('核对专业术语、变量和缩写，保护数字、引文和公式。手动修改时会提示核对变动。')+
 area('自定义保护词','terms',d.terms.join('、'),'输入需要保留的词语，用顿号或换行分隔',3,false)+
 '<div class="termsList">'+[['术语与缩写','含义或来源','出现次数'],...E.termsFor(d).map(([t,x])=>[t,x,text.split(t).length-1])].map(a=>'<div>'+a.map(v=>'<span>'+esc(v)+'</span>').join('')+'</div>').join('')+'</div>','保存设置',data=>{
  const terms=[...new Set(data.get('terms').split(/[，,、；;\n]/).map(t=>t.trim()).filter(Boolean))];
  if(terms.length>300||terms.some(t=>t.length>100))return err('最多 300 个保护词，每个不超过 100 字。');
  d.terms=terms;close();update('术语保护已更新，将用于后续润色');
 },true)
}
function importDialog(){
 imported=null;
 dialog('导入论文',`
 <label class="drop">${ico('FileUp',30)}<b>选择文件或拖放至此</b><span>Word (.docx) · TXT · Markdown · JSON 备份</span><input type="file" id="file" accept=".docx,.txt,.md,.json"></label>
 <div id="importState"></div>
 <div id="pasteArea">${area('也可以粘贴全文','full','','标题、摘要、前言等章节名称单独成行…',5,false)}</div>
 ${profileBox('auto',false)}${note('导入会新建独立论文。Word 提取正文段落和常见标题，不含表格、图片、公式或版式。原文件保持不变。')}`,'确认导入',data=>{
  if(!imported&&!data.get('full')?.trim())return err('请选择文件或粘贴正文。');
  const paper=imported||M.parse(data.get('full').split(/[\r\n]+/),'导入的论文');if(!imported&&paper.sections[0].kind==='title'&&paper.sections[0].items[0])paper.name=paper.sections[0].items[0].raw.slice(0,50);
  applySettings(paper,data);selectPaper(paper);toast('已导入 '+E.all(paper).length+' 个段落');
 },true);
 const file=$('#file'),zone=$('.drop'),submit=$dlg.querySelector('[type=submit]');
 let requestId=0;
 const read=async f=>{
  const id=++requestId;
  imported=null;submit.disabled=true;$('#importState').textContent='正在读取文件…';$dlg.querySelector('.error').hidden=true;
  try{
   const doc=await M.readFile(f);if(id!==requestId||!file.isConnected)return;
   imported=doc;if(/\.json$/i.test(f.name)){$('#profileChoice').value=doc.profile||'auto';$('#fieldChoice').value=doc.field||'auto';$('#styleChoice').value=S.style(doc);$('#specialtyChoice').value=doc.specialty||'';$('#specialtyBox').hidden=doc.field!=='custom'}$('#pasteArea').hidden=true;
   $('#importState').innerHTML='<div class="notice">'+ico('CircleCheck')+'<div><b>'+esc(doc.name)+'</b><br>'+doc.sections.filter(s=>s.items.length).length+' 个章节 · '+E.all(doc).length+' 段</div></div>'+note(doc.sections.filter(s=>s.items.length).map(s=>s.name+' '+s.items.length).join('　'));
  }catch(e){if(!file.isConnected)return;$('#importState').textContent='';$('#pasteArea').hidden=false;err(e.message)}
  finally{submit.disabled=false;file.value=''}
 };
 file.onchange=()=>file.files[0]&&read(file.files[0]);zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)read(e.dataTransfer.files[0])};
}
async function copyText(t){
 try{await navigator.clipboard.writeText(t);toast('已复制到剪贴板')}
 catch{dialog('复制内容',area('请选中下方内容复制','copy',t,'',10));$dlg.querySelector('textarea').select()}
}
function help(){
 dialog('使用说明',`<div class="guide">
 <div class="row wrap labGroup">${button('lab-tour','BookOpen','新手演示','btn blue sm','0')}${button('studio','LayoutGrid','审阅工具','btn white sm','overview')}</div><h3>从自己的论文开始</h3><p>点击顶部论文名称新建或切换论文，也可以导入 Word、文本或 JSON 备份。示例稿仅展示操作，内容不作为研究依据。</p>
 <h3>选择学科与论文类型</h3><p>新建或导入时可指定学科与论文类型，也可自动识别。点击章名旁的菜单可以调整章节类型和本章要求。随后可在顶部或目录下方调整。本稿中的关键词与常用缩写会加入术语库，请核对同一缩写在不同学科中的定义。录入前请去除可识别个人的信息。</p><h3>Nature Polish</h3><p>点击「查看提示词」核对本章的写作指引，展开段落中的核对栏可查看本段要求。这是一套学术编辑风格，投稿请以目标期刊的要求为准。</p><h3>逐段润色</h3><p>选择章节，点击“新增段落”粘贴原文。新录入段落默认按本地语体和术语规则生成建议。导入长文后，可逐段或整章润色。三栏右上角均可编辑。有差异时可点击「逐处采纳」，按单句或单处勾选并预览。点击右上角「审阅工具」可打开逻辑图、待办、版本对比和投稿检查。点击论文名称进入工作台。</p>
 <h3>逐段导航</h3><p>「连续」显示本章筛选出的全部段落。「单段」只看其中一段，点击左右箭头切换，或按 Alt + ↑ / ↓。目录上方的「继续审阅」会先找当前章第一处未完成的段落，再查下一章。电脑端可点击逐段审阅左侧的图标收起目录。</p>
 <h3>确认与回退</h3><p>“采纳修改”使用建议稿，“保留原文”沿用原始文字。两者都记入进度。修改后可在历史记录中恢复旧版本，未确认的建议不进入正文稿。</p>
 <h3>AI 全文审阅</h3><p>在模型设置中选择服务商，输入模型 ID 和密钥，测试成功后即可使用，刷新或关闭页面时将清除密钥。“AI 分析本章”只提供章节诊断。整章审阅可同时分析章节和各段，全文批量审阅可勾选附加章节报告。批量润色会跳过已确认段落，默认也跳过已生成 AI 建议的段落。AI 逻辑审查会同时生成中心提炼。长文分块时先提炼各块证据，再结合相关原句审阅。每次开始前请确认材料已脱敏并检查模型调用成本。</p>
 <h3>审查范围</h3><p>全文逻辑审查按文字线索核对章节、术语、数字及时间顺序，中心内容提炼摘取关键原句。规则无法验证原始数据、引文真实性或专业推论，需由作者核实。</p>
 <h3>保存与备份</h3><p>稿件、问题和审阅结果保存在当前浏览器。同一浏览器配置下的其他使用者可能看见这些稿件，请避免使用公用电脑。AI 审阅前请对稿件脱敏。确认后，浏览器向所选模型接口直接提交全文上下文，服务商的数据处理和计费规则以对应条款为准。密钥仅在当前页面使用，不写入稿件或备份。跨设备、清理缓存或更换浏览器前，请导出 JSON 备份。三栏稿和正文稿只导出文字。需要原版式时，选择「原格式修订副本」并重新指定原始 DOCX，核实回填与跳过的段落。</p></div>`);
}
function handle(act,id,el){
 if(act.startsWith('ai-')){if(act!=='ai-scope')closeMenu();Advisor.act(act.slice(3),id,el);return}
 if(Advisor.busy())return;
 if(act==='studio'){Studio.open(id);return}
 if(act.startsWith('lab-')){closeMenu();Studio.command(act.slice(4),id);return}
 const s=current(),r=byId(id),p=r?.p,issue=getIssues().find(x=>x.id===id);
 const paper=docs.find(q=>q.id===id);
 if(!['filter','chapterOptions','export','more'].includes(act))closeMenu();
 switch(act){
 case 'mode':setMode(id==='single');break;
 case 'step':if(single)stepParagraph(Number(id));break;
 case 'resume':resumeReview();break;
 case 'fold':
  folded=!folded;savePrefs();document.body.classList.toggle('directory-folded',folded);
  el.outerHTML=sidebarControl();$('.fold')?.focus?.({preventScroll:true});break;
 case 'side':document.body.classList.toggle('openSide');break;
 case 'closeSide':document.body.classList.remove('openSide');break;
 case 'close':close();break;
 case 'papers':paperDialog();break;
 case 'choose':selectPaper(paper);break;
 case 'guides':guideDialog(id);break;
 case 'copyPrompt':copyText($('.promptSheet').textContent);break;
 case 'academicSample':selectPaper(E.academicExample());break;
 case 'sample':selectPaper(E.example());break;
 case 'liverSample':selectPaper(E.liverExample());break;
 case 'profile':changeProfile();break;
 case 'new':case 'rename':{
  dialog(paper?'重命名论文':'新建论文',field('论文名称','name',paper?.name||'我的论文','',180)+(paper?'':profileBox()+note('新建时按论文类型生成章节目录，后续可自行增删。')),paper?'保存':'创建论文',data=>{
   const t=data.get('name').trim();if(!t)return err('请输入论文名称。');
   if(paper){paper.name=t;if(paper!==d&&db)db.transaction('papers','readwrite').objectStore('papers').put(paper);close();update('名称已更新')}
   else selectPaper(E.makeTemplate(applySettings(E.create(t),data),data.get('profile')));
  });$dlg.querySelector('input').select();break;
 }
 case 'deletePaper':confirmAct('删除论文','确认删除“'+paper.name+'”及全部版本和标记？该操作无法撤销，建议先导出备份。','删除论文',()=>{
   docs=docs.filter(q=>q.id!==id);if(!docs.length)docs=[E.create()];selectPaper(paper===d?docs[0]:d);persist(id);toast('论文已删除');
 },true);break;
 case 'section':d.current=id;page='edit';filter='all';close();persist();render(true);break;
 case 'page':Studio.remember();page=id;filter='all';flagsFilter='open';render(true);if(id==='edit')Studio.restore();break;
 case 'chapterOptions':menu(el,[['renameSection','Pencil','章节名称与审阅要求'],['newSection','Plus','新增章节'],d.sections.indexOf(s)>0?['upSec','ChevronUp','章节上移']:null,d.sections.indexOf(s)<d.sections.length-1?['downSec','ChevronDown','章节下移']:null,['removeSec','Trash2','删除本章','','dangerText']].filter(Boolean));break;
 case 'upSec':case 'downSec':{const i=d.sections.indexOf(s);d.sections.splice(i,1);d.sections.splice(i+(act==='upSec'?-1:1),0,s);update('章节顺序已更新');break}
 case 'removeSec':if(d.sections.length<=1)return toast('请至少保留一个章节',false);
  confirmAct('删除本章','删除“'+s.name+'”和其中的 '+s.items.length+' 个段落？请先备份需要保留的记录。','删除章节',()=>{
   d.sections.splice(d.sections.indexOf(s),1);d.current=d.sections[0].id;filter='all';update('章节已删除',true);
  },true);break;
 case 'newSection':case 'renameSection':{
  const isNew=act==='newSection';
  dialog(isNew?'新增章节':'章节名称与审阅要求',field('章节名称','name',isNew?'':s.name,'例如，文献综述')+
   '<label class="field">章节类型<select name="kind" id="roleChoice"><option value="auto">按章名匹配</option>'+options(S.roles,isNew?'auto':s.kind)+'</select></label>'+
   '<div class="hint" id="roleHint">'+esc(isNew?'识别不到时，按自定义章节分析。':S.role(s.kind)[1])+'</div>'+
   '<label class="field">本章补充要求（可选）<textarea rows="3" name="guide" maxlength="480" placeholder="例如，检查每段是否有原文出处，重点看第二节的反例。">'+esc(isNew?'':s.guide||'')+'</textarea></label>'+
   (isNew?'<label class="field">插入位置<select name="pos">'+d.sections.map((v,i)=>'<option value="'+(i+1)+'" '+(v===s?'selected':'')+'>'+esc(v.name)+' 之后</option>').join('')+'</select></label>':''),'保存',data=>{
   const t=data.get('name').trim();if(!t)return err('请输入章节名称。');
   const kind=data.get('kind')==='auto'?S.infer(t):data.get('kind'),guide=data.get('guide').trim();
   if(isNew){
    const sect=E.section(kind,t);sect.guide=guide;d.sections.splice(Number(data.get('pos')),0,sect);d.current=sect.id;
   }else Object.assign(s,{name:t,kind,guide});
   close();page='edit';filter='all';update('章节已保存',true);
  });break
 }
 case 'filter':menu(el,[['all','List','全部段落'],['open','CircleDashed','未完成'],['pending','FileText','待润色'],['ready','Clock3','待确认'],['done','CheckCheck','已完成'],['adopted','Check','已采纳'],['kept','FileCheck2','保留原文']].map(([v,icon,name])=>['setFilter',v===filter?'Check':icon,name,v]));break;
 case 'all':case 'setFilter':filter=id||'all';render(true);break;
 case 'add':addText();break;
 case 'highlight':hi=!hi;savePrefs();render();break;
 case 'batch':{
  if(!s.items.length)return addText();
  const group=s.items.filter(p=>p.status==='pending');
  if(!group.length)return toast('本章已全部生成建议，可选择单段重新润色。');
  const vocab=E.protectedWords(d);group.forEach(p=>{E.saveVersion(p,'本章润色前');E.review(p,s,d,vocab)});filter='all';update('已润色 '+group.length+' 段，已有建议和已确认内容保持不变');break
 }
 case 'polish':{
  const work=()=>{E.saveVersion(p,'重新润色前');E.review(p,s,d);filter='all';update('已生成建议，请核对修改稿');jump(p.id)};
  if(p.draft)confirmAct('本地规则润色','将用本地规则替换当前建议，不调用模型。旧版会保存在历史记录中。','本地润色',work);
  else work();break
 }
 case 'accept':case 'keep':case 'reopen':{
  const change=()=>{E.saveVersion(p,act==='accept'?'采纳前':act==='keep'?'保留原文前':'重新编辑前');
   p.status=act==='accept'?'adopted':act==='keep'?'kept':p.draft?'ready':'pending';
   update(act==='accept'?'已采纳修改':act==='keep'?'已保留原文':'已恢复编辑，可继续修改');
  };
  if(act==='accept'&&p.ai?.held){toast('请先展开并核对模型稿，或选择保留原文。',false);return}
  const msg=act==='accept'?protectedDiff(p.raw,p.draft):'';
  if(msg)confirmAct('核对术语和数据',msg+' 确认按当前建议稿保存？','确认采纳',change);else change();break
 }
 case 'editRaw':editText(r,'raw');break;
 case 'editDraft':editText(r,'draft');break;
 case 'editNotes':editNotes(p);break;
 case 'removeNote':el.closest('.reasonEdit').remove();break;
 case 'history':history(p);break;
 case 'restore':{
  const [pid,num]=id.split(':'),q=byId(pid).p,v=q.history[+num];E.saveVersion(q,'恢复历史版本前');
  for(const k of ['raw','draft','notes','sub','status','ai'])q[k]=structuredClone(v[k]);
  close();filter='all';update('已恢复历史版本');jump(pid);break
 }
 case 'mark':flagDialog(id);break;
 case 'editFlag':flagDialog(issue.refs[0].p.id,issue);break;
 case 'resolve':
  if(issue.auto)d.checks[id]=!issue.done;else issue.refs[0].p.flags.find(f=>f.id===id).done=!issue.done;
  close();update(issue.done?'问题已重新打开':'问题已标为解决');break;
 case 'removeFlag':issue.refs[0].p.flags=issue.refs[0].p.flags.filter(f=>f.id!==id);close();update('标记已删除');break;
 case 'flagsFilter':flagsFilter=id;render();break;
 case 'go':go(id);break;
 case 'more':menu(el,[['originalCopy','Copy','复制原文',id],['editRaw','FilePenLine','编辑或移动段落',id],r.i>0?['up','ChevronUp','上移一段',id]:null,r.i<s.items.length-1?['down','ChevronDown','下移一段',id]:null,['delete','Trash2','删除段落',id,'dangerText']].filter(Boolean));break;
 case 'up':case 'down':s.items.splice(r.i,1);s.items.splice(r.i+(act==='up'?-1:1),0,p);update('已调整段落顺序');jump(id);break;
 case 'delete':confirmAct('删除段落','删除第 '+(r.i+1)+' 段及其历史与问题标记？','删除段落',()=>{
  undoTrash=r;s.items.splice(r.i,1);update();toast('段落已删除',true,true);
 },true);break;
 case 'undoDelete':if(undoTrash){const x=undoTrash;x.s.items.splice(x.i,0,x.p);undoTrash=null;update('已撤销删除');go(x.p.id)}break;
 case 'copy':copyText(p.draft);break;
 case 'originalCopy':copyText(p.raw);break;
 case 'refresh':cache=null;render(true);toast('审查已更新，共 '+getIssues().filter(x=>x.auto&&!x.done).length+' 项待核对');break;
 case 'copySummary':{
  const t=E.extract(d).items.filter(x=>x.text).map(x=>'【'+x.label+'】'+x.text).join('\n\n');
  if(t)copyText(t);else toast('请先录入论文正文',false);break
 }
 case 'findWord':find(id);break;
 case 'search':find();break;
 case 'terms':termDialog();break;
 case 'help':help();break;
 case 'import':importDialog();break;
 case 'export':menu(el,[['lab-word','FilePenLine','原格式修订副本'],['studio','ClipboardCheck','投稿前检查','submit'],null,['download','Columns3','三栏对照稿 · Word','report'],['download','FileText','已确认正文 · Word','clean'],['download','FileJson','审阅备份 · JSON','backup']]);break;
 case 'download':
  if(id==='clean')confirmAct('导出正文稿','采用已采纳的修改，其余段落保留原文。Word 包含当前各章的文本，不含原版式、公式及图表。','导出 Word',()=>M.download(d,id));
  else M.download(d,id);break;
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');
 if(!el){if(!$menu.contains(e.target))closeMenu();return}
 handle(el.dataset.act,el.dataset.id||'',el);
});
document.addEventListener('keydown',e=>{
 if(single&&page==='edit'&&e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)&&!$dlg.open&&!$('#aiDlg').open&&$menu.hidden&&!Advisor.busy()&&!document.body.classList.contains('openSide')){
  e.preventDefault();stepParagraph(e.key==='ArrowDown'?1:-1);return;
 }
 if(e.key==='Escape'){if(!$dlg.open&&!$('#aiDlg').open&&$menu.hidden)Studio.leave();closeMenu();document.body.classList.remove('openSide')}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$dlg.open&&!$('#aiDlg').open){e.preventDefault();find()}
});
$dlg.addEventListener('change',e=>{
 if(e.target.id==='fieldChoice')$('#specialtyBox').hidden=e.target.value!=='custom';
 if(e.target.id==='roleChoice')$('#roleHint').textContent=e.target.value==='auto'?'按章名匹配，识别不到时使用自定义章节。':S.role(e.target.value)[1];
 if(e.target.id==='profileChoice'&&$('#profileHint'))$('#profileHint').textContent=E.profiles[e.target.value].focus});
$dlg.addEventListener('submit',e=>{e.preventDefault();try{actionForForm?.(new FormData(e.target))}catch(ex){err(ex.message)}});
$dlg.addEventListener('click',e=>{if(e.target===$dlg){const r=$dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
scrollBox.addEventListener('scroll',closeMenu,{passive:true});
window.addEventListener('resize',closeMenu);
Studio.bind();
load().then(()=>{Studio.restore();return Advisor.init()});
