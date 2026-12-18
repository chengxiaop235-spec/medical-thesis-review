"use strict";
const Manuscript=(()=>{
const E=Engine, enc=new TextEncoder(),dec=new TextDecoder();
function backup(d){return JSON.stringify({format:'yanmo1',paper:d},null,2)}
function restore(text){
 const obj=JSON.parse(text),d=obj.paper;
 const bad=()=>{throw Error('无法识别此备份，请使用研墨导出的 JSON。')};
 if(!d||obj.format!=='yanmo1'||!Array.isArray(d.sections)||!d.sections.length||d.sections.length>300)bad();
 const safe=new Set(),id=x=>{if(typeof x!=='string'||!/^[\w-]{1,90}$/.test(x)||safe.has(x))bad();safe.add(x);return x};
 function str(v,max=100000){if(typeof v!=='string'||v.length>max)bad();return v}
 const notes=n=>(n||[]).map(x=>({tag:str(x.tag,40),detail:str(x.detail)}));
 const refs=a=>(Array.isArray(a)?a:[]).slice(0,5).map(v=>({id:str(v.id,90),quote:str(v.quote,200)})).filter(v=>/^[\w-]+$/.test(v.id));
 const ai=v=>!v?null:{
  model:str(v.model,230),stamp:str(v.stamp,60),time:Number(v.time)||Date.now(),mode:str(v.mode||'',80),refs:refs(v.refs),held:str(v.held||'',18000),
  issues:(v.issues||[]).slice(0,16).filter(x=>/^c[a-z0-9]+$/.test(x.id)).map(x=>({id:str(x.id,90),cat:str(x.cat,40),label:str(x.label,200),detail:str(x.detail,1600),level:x.level==='重点'?'重点':'提醒',refs:refs(x.refs)})),
  overview:(v.overview||[]).slice(0,10).map(x=>({label:str(x.label,60),text:str(x.text,1500),refs:refs(x.refs)}))
 };
 const stage=v=>({...(v.ai?{ai:ai(v.ai)}:{}),raw:str(v.raw),sub:str(v.sub||'',500),draft:str(v.draft||''),notes:notes(v.notes),status:Object.hasOwn(E.states,v.status)&&(v.draft||v.status==='kept')?v.status:'pending'});
 const paper=E.create(str(d.name,180));
 paper.demo=!!d.demo;paper.profile=Object.hasOwn(E.profiles,d.profile)?d.profile:"auto";
 paper.sections=d.sections.map(s=>({
  id:id(s.id),kind:str(s.kind,40),name:str(s.name,120),
  items:s.items.map(p=>{
   const item={...stage(p),id:id(p.id),history:(p.history||[]).map(x=>({...stage(x),action:str(x.action,90),time:+x.time||Date.now()})),
   flags:(p.flags||[]).map(f=>({id:id(f.id),label:str(f.label,200),detail:str(f.detail),done:!!f.done}))};
   if(p.seed)item.seed={raw:str(p.seed.raw),draft:str(p.seed.draft),notes:notes(p.seed.notes)};
   return item;
  })
 }));
 paper.current=paper.sections.find(s=>s.id===d.current)?.id||paper.sections[0].id;
 paper.terms=(d.terms||[]).slice(0,300).map(v=>str(v,100));
 if(d.aiReport)paper.aiReport=ai(d.aiReport);
 if(d.aiArchive)paper.aiArchive=d.aiArchive.slice(0,5).map(ai).filter(Boolean);
 paper.checks=Object.fromEntries(Object.entries(d.checks||{}).filter(([k,v])=>/^c[a-z0-9]+$/.test(k)&&v===true));
 return paper;
}
async function wordLines(bytes){
 const buf=new Uint8Array(bytes),dv=new DataView(buf.buffer);
 const u16=n=>dv.getUint16(n,true),u32=n=>dv.getUint32(n,true);
 let end=buf.length-22;
 for(;end>=0&&end>=buf.length-65557;end--)if(u32(end)===0x06054b50)break;
 if(end<0||u32(end)!==0x06054b50)throw Error('无法读取 DOCX，请检查文件是否加密或已损坏。');
 let cursor=u32(end+16),xml;
 for(let i=0;i<u16(end+10);i++){
  if(u32(cursor)!==0x02014b50)throw Error('Word 压缩包结构异常。');
  const n=u16(cursor+28);
  if(dec.decode(buf.subarray(cursor+46,cursor+46+n))==='word/document.xml'){
   const local=u32(cursor+42),start=local+30+u16(local+26)+u16(local+28),size=u32(cursor+20),method=u16(cursor+10);
   if(u32(cursor+24)>24e6||size>24e6)throw Error('正文过大，请按章节导入。');
   const data=buf.subarray(start,start+size);
   if(method===0)xml=dec.decode(data);
   else if(method===8){
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks=[];let total=0;
    while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>24e6){reader.cancel();throw Error('正文过大，请按章节导入。')}chunks.push(value)}
    xml=await new Blob(chunks).text();
   }
   break;
  }
  cursor+=46+n+u16(cursor+30)+u16(cursor+32);
 }
 if(!xml||/<!DOCTYPE/i.test(xml))throw Error('无法解析 Word 正文，请另存为标准 DOCX。');
 const doc=new DOMParser().parseFromString(xml,'application/xml'),w=doc.documentElement.namespaceURI;
 const lines=[],body=doc.getElementsByTagNameNS(w,'body')[0];
 if(!body)throw Error('未检测到 Word 正文。');
 for(const node of body.children){
  if(node.localName!=='p')continue;
  const style=node.getElementsByTagNameNS(w,'pStyle')[0]?.getAttributeNS(w,'val')||'';
  if(/toc|目录/i.test(style))continue;
  const text=Array.from(node.getElementsByTagNameNS(w,'t'),n=>n.textContent).join('').trim();
  if(text)lines.push(text);
 }
 return lines;
}
const names={讨论与展望:'discussion',总结与展望:'conclusion',总结与结论:'conclusion',结论与展望:'conclusion',引论:'intro',研究背景:'intro',研究对象及方法:'methods',研究设计与方法:'methods',资料及方法:'methods',对象和方法:'methods',方法与对象:'methods',实验材料与方法:'methods',实验方法:'methods',调查对象与方法:'methods',检索与筛选方法:'methods',病例资料:'methods',实验结果:'results',研究发现:'results',调查结果:'results',诊断结果:'results',评价结果:'results',诊疗经过与随访:'results',研究现状:'methods',研究进展:'results',争议与展望:'discussion',结果分析:'results',introduction:'intro',results:'results',methods:'methods',discussion:'discussion',conclusion:'conclusion',references:'refs',标题:'title',题目:'title',论文题目:'title',中文摘要:'zh',摘要:'zh',英文摘要:'en',abstract:'en',前言:'intro',引言:'intro',绪论:'intro',材料与方法:'methods',资料与方法:'methods',对象与方法:'methods',研究对象与方法:'methods',研究方法:'methods',方法:'methods',结果:'results',研究结果:'results',讨论:'discussion',结论:'conclusion',小结:'conclusion',总结:'conclusion',参考文献:'refs',文献综述:'review',致谢:'thanks',附录:'appendix'};
function heading(t){
 const raw=t.replace(/^#+\s*/,'').replace(/^第[\d一二三四五六七八九十]+章\s*/,'').replace(/^[一二三四五六七八九十\d]+[、.．\s]*/,'').replace(/[：:\s]/g,'').toLowerCase();
 return Object.hasOwn(names,raw)?names[raw]:/^附录[A-Za-z]/.test(t)?'appendix':'';
}
function parse(lines,name){
 const d=E.create(name),clean=lines.map(t=>t.trim()).filter(Boolean),h=clean.map(heading);
 if(!clean.length)throw Error('未找到可导入的正文。');
 if(clean.length>8000||clean.some(t=>t.length>100000))throw Error('请拆分较长的章节或段落后再导入。');
 const front=h.findIndex(k=>['title','zh','en','intro'].includes(k));
 const first=front>=0?front:h.findIndex(Boolean);
 let sec=d.sections[0],sub='',started=false,extra=false;
 function put(t){sec.items.push(E.para(t,sub));sub=''}
 const known=new Set();
 if(first>0){
  const candidates=clean.slice(0,first).filter(t=>!(/声明|签名|导师|专业|授权|学号|目录|学位论文$|^学校|^中图|大学|^第|^本人|日期/.test(t))&&t.length>=5&&t.length<170);
  const t=candidates.find(t=>/题名|题目|论文标题/.test(t))||candidates.find(t=>/研究|分析|调查|评估|评价|影响|关联|相关性|进展|机制|诊断|病例|疗效|预测|比较/.test(t))||candidates.find(t=>/[\u4e00-\u9fff]/.test(t))||candidates[0];
  if(t)put(t);
 }
 for(let i=Math.max(0,first);i<clean.length;i++){
  const text=clean[i],kind=h[i];
  if(/^缩\s*略\s*语\s*表$|^攻读.{0,9}学位|^个\s*人\s*简\s*历|学位论文原创性声明/.test(text)&&started)break;
  if((!extra&&kind&&!(kind==='review'&&(!started||!d.sections.find(s=>s.kind==='refs').items.length)))||(extra&&['appendix','thanks','review'].includes(kind))){
   if(sub)put(sub);
   started=true;
   if(['review','appendix','thanks'].includes(kind)){
    extra=true;
    sec=E.section(kind,text);d.sections.push(sec);
   }else{
    sec=d.sections.find(s=>s.kind===kind);
    if(known.has(kind)&&kind!=='title'){sec=E.section(kind,text);d.sections.push(sec)}
    if(text.length<42&&['methods','results','discussion','conclusion'].includes(kind))sec.name=text.replace(/^第[一二三四五六七八九十\d]+章\s*/,'').replace(/^[\d一二三四五六七八九十]+[、.．\s]*/,'').replace(/\s+/g,'');known.add(kind);
   }
   continue;
  }
  if(first<0&&i===0&&text.length>110)sec=d.sections[3];
  if(sec.kind==='zh'&&/^【?(?:目的|方法|结果|结论|关键词)】?[：:]/.test(text)&&/(?:[。；]|\s)【?(?:方法|结果|结论|关键词)】?[：:]/.test(text)){
   const chunks=text.split(/(?<=[。；\s])(?=【?(?:方法|结果|结论|关键词)】?[：:])/);for(const chunk of chunks)if(chunk.trim())put(chunk.trim());continue;
  }
  if(first<0&&i===1&&sec.kind==='title')sec=d.sections[3];
  if(sec.kind!=='title'&&d.sections[0].items.some(p=>p.raw===text))continue;
  if(sec.kind==='zh'&&h[i+1]==='en'&&/^[A-Za-z]/.test(text)){d.sections[2].items.push(E.para(text));continue}
  if(!extra&&/^\d+\.\d+(\.\d+)*\s+[^\d]/.test(text)&&text.length<110){if(sub)put(sub);sub=text;continue}
  put(text);
 }
 if(sub)put(sub);
 d.current=(d.sections.find(s=>s.items.length)||d.sections[0]).id;
 if(!E.all(d).length)throw Error('只识别到目录标题，请检查正文内容。');
 return d;
}
async function readFile(file){
 if(!file||file.size>70*1024*1024)throw Error('请选择 70 MB 以内的 DOCX、TXT、MD 或 JSON。');
 const name=file.name.replace(/\.[^.]+$/,'').slice(0,150);
 if(/\.json$/i.test(file.name))return restore(await file.text());
 if(/\.docx$/i.test(file.name))return parse(await wordLines(await file.arrayBuffer()),name);
 if(/\.(txt|md)$/i.test(file.name))return parse((await file.text()).split(/[\r\n]+/),name);
 throw Error('请选择 DOCX、TXT、MD 或研墨 JSON 备份。');
}

// Small stored-entry ZIP writer for self-contained, editable Office Open XML exports.
function zip(entries){
 const pieces=[],cd=[];let pos=0,bytes=0;
 function header(n){const a=new Uint8Array(n),v=new DataView(a.buffer);return [a,(o,b)=>v.setUint16(o,b,true),(o,b)=>v.setUint32(o,b,true)]}
 const table=Array.from({length:256},(_,c)=>{for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 for(const [path,data]of Object.entries(entries)){
  const n=enc.encode(path),b=enc.encode(data);let crc=0xffffffff;
  for(const v of b)crc=(crc>>>8)^table[(crc^v)&255];
  crc=(crc^0xffffffff)>>>0;
  const [h,u,w]=header(30);w(0,0x04034b50);u(4,20);u(12,0x5a21);w(14,crc);w(18,b.length);w(22,b.length);u(26,n.length);
  const [q,j,k]=header(46);k(0,0x02014b50);j(4,20);q.set(h.subarray(4),6);k(42,pos);
  pieces.push(h,n,b);cd.push(q,n);pos+=30+n.length+b.length;bytes+=46+n.length;
 }
 const [tail,j,k]=header(22);k(0,0x06054b50);j(8,cd.length/2);j(10,cd.length/2);k(12,bytes);k(16,pos);
 return new Blob([...pieces,...cd,tail],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function word(d,report){
 const xml=t=>String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function P(t,size=22,color='172B47',bold=false,keep=false){
  return '<w:p><w:pPr>'+(keep?'<w:keepNext/>':'')+'<w:spacing w:after="120" w:before="70" w:line="350" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="'+(bold?'微软雅黑':'宋体')+'"/>'+(bold?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(t).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>';
 }
 const H=t=>P(t,28,'214DAD',true,true);
 const row=(values,head)=>'<w:tr>'+(head?'<w:trPr><w:tblHeader/></w:trPr>':'')+values.map((v,i)=>'<w:tc><w:tcPr><w:tcW w:w="4940" w:type="dxa"/><w:shd w:fill="'+(head?'E6EFFF':i===1?'F4F8FF':'FFFFFF')+'"/></w:tcPr>'+P(v,21,head?'184EB9':'1F2D42',head)+'</w:tc>').join('')+'</w:tr>';
 const borders=['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="5" w:color="D0DCEA"/>').join('');
 const start='<w:tbl><w:tblPr><w:tblW w:w="14820" w:type="dxa"/><w:tblBorders>'+borders+'</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="135" w:type="dxa"/><w:right w:w="135" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+'<w:gridCol w:w="4940"/>'.repeat(3)+'</w:tblGrid>';
 const all=E.all(d);
 let body=report?P(d.name+' · 逐段审阅记录',34,'142D5A',true)+P(E.profiles[E.profile(d)].name+' · 已确认 '+all.filter(({p})=>E.done(p)).length+' / '+all.length+' 段。未采纳的建议仅供审阅。'): '';
 for(const s of d.sections){
  if(!s.items.length)continue;
  if(report||s.kind!=='title')body+=H(s.name);
  s.items.forEach((p,i)=>{
   if(p.sub)body+=P(p.sub,24,'223B62',true,true);
   if(report){
    body+=P('第 '+(i+1)+' 段   ·   '+E.states[p.status]+(p.ai?'  ·  '+p.ai.model:'')+'    '+E.len(p.raw)+' 字'+(p.draft?'  /  修改后 '+E.len(p.draft)+' 字':''),22,'3B506E',true,true);
    body+=start+row(['原文','建议修改稿','修改理由'],true)+row([p.raw,p.draft||'待润色',p.notes.map(n=>'【'+n.tag+'】'+n.detail).join('\n')||'待润色'],false)+'</w:tbl>';
   }else body+=s.kind==='title'?P(E.out(p),32,'142D5A',true,true):P(E.out(p),24,'111111');
  });
 }
 if(report){
  if(d.aiReport){
   body+=H('AI 全文提炼 · '+d.aiReport.model);
   if(d.aiReport.stamp!==E.stamp(d))body+=P('正文或审阅设置已有改动，此报告需更新。');
   for(const item of d.aiReport.overview)body+=P('【'+item.label+'】'+item.text+' '+item.refs.map(x=>all.find(y=>y.p.id===x.id)).filter(Boolean).map(E.place).join('、'));
  }
  body+=H('中心内容提炼');
  for(const x of E.extract(d).items)if(x.text)body+=P('【'+x.label+'】'+x.text+'（'+E.place(x.ref)+'）');
  body+=H('全文核查与问题记录');
  const issues=E.issues(d);
  if(!issues.length)body+=P('暂无标记。');
  for(const x of issues)body+=P((x.done?'[已解决] ':'[待处理] ')+(x.stale?'[正文有变动] ':'')+x.label+' · '+x.refs.map(E.place).join('、')+'\n'+x.detail+(x.quotes?.length?'\n原句　'+x.quotes.map(r=>'“'+r.quote+'”').join('　'):''));
 }
 const doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz '+(report?'w:w="16838" w:h="11906" w:orient="landscape"':'w:w="11906" w:h="16838"')+'/><w:pgMar w:top="1080" w:right="1000" w:bottom="1080" w:left="1000" w:header="480" w:footer="480" w:gutter="0"/></w:sectPr></w:body></w:document>';
 return zip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':doc});
}
function download(d,kind){
 const json=kind==='backup',report=kind==='report',name=d.name.replace(/[<>:"/\\|?*]/g,'_').slice(0,80);
 const blob=json?new Blob([backup(d)],{type:'application/json'}):word(d,report);
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+(json?'_审阅备份.json':report?'_三栏对照稿.docx':'_正文稿.docx');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
return {backup,restore,readFile,word,parse,wordLines,download};
})();
if(typeof module!=='undefined')module.exports=Manuscript;
