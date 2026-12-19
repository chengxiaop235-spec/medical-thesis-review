"use strict";
// Work from a reselected DOCX in memory. Never serialize the source package into a backup.
const Revision=(()=>{
 const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',R='http://schemas.openxmlformats.org/package/2006/relationships',type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments';
 const parse=(text,part)=>{
  if(/<!DOCTYPE/i.test(text))throw Error('不支持含外部实体的 Word 文件。');
  const xml=new DOMParser().parseFromString(text,'application/xml');
  if(xml.querySelector('parsererror'))throw Error('无法读取 '+part+'，请另存为 DOCX 后重试。');
  return xml;
 };
 async function unpack(file){
  if(!/\.docx$/i.test(file.name)||file.size>70*1024*1024)throw Error('请选择 70 MB 以内的原始 DOCX 文件。');
  const b=new Uint8Array(await file.arrayBuffer()),v=new DataView(b.buffer);
  const u=i=>v.getUint16(i,true),n=i=>v.getUint32(i,true),dec=new TextDecoder();
  const parts=Object.create(null);
  let end=b.length-22;
  for(;end>=0&&end>=b.length-65557;end--)if(n(end)===0x06054b50)break;
  if(end<0||n(end)!==0x06054b50||u(end+10)>5000)throw Error('文件损坏或条目过多，请另存为 DOCX。');
  let pos=n(end+16),total=0;
  for(let i=0;i<u(end+10);i++){
   if(n(pos)!==0x02014b50||u(pos+8)&1)throw Error('无法处理加密的 Word 文件。');
   const len=u(pos+28),path=dec.decode(b.subarray(pos+46,pos+46+len)),offset=n(pos+42);
   const method=u(pos+10),size=n(pos+20),expected=n(pos+24),start=offset+30+u(offset+26)+u(offset+28);
   if(n(offset)!==0x04034b50||!path||path.startsWith('/')||path.includes('\\')||path.split('/').includes('..')||Object.hasOwn(parts,path)||start+size>b.length||![0,8].includes(method)||/vbaProject|_xmlsignatures/i.test(path))throw Error('不支持该压缩格式、签名或宏。请使用标准 DOCX 副本。');
   if(expected>80000000||(total+=expected)>145000000)throw Error('文档解压后过大，请精简图片后重试。');
   const data=b.subarray(start,start+size);
   if(method===0)parts[path]=data;
   else{
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const result=new Uint8Array(expected);let count=0;
    for(;;){
     const {value,done}=await reader.read();if(done)break;
     if(count+value.length>expected){await reader.cancel();throw Error('文档压缩长度异常。')}
     result.set(value,count);count+=value.length;
    }
    if(count!==expected)throw Error('压缩包不完整。');
    parts[path]=result;
   }
   if(parts[path].length!==expected)throw Error('文档条目不完整。');
   pos+=46+len+u(pos+30)+u(pos+32);
  }
  return parts;
 }
 const norm=t=>t.replace(/\u00a0/g,' ').trim();
 const text=p=>[...p.getElementsByTagNameNS(W,'t')].map(t=>t.textContent).join('');
 const simple=p=>[...p.children].every(n=>n.namespaceURI===W&&(n.localName==='pPr'||n.localName==='r'&&[...n.children].every(t=>t.namespaceURI===W&&['rPr','t'].includes(t.localName))));
 function modify(parts,paper,options={}){
  const dec=new TextDecoder(),read=k=>parts[k]?parse(dec.decode(parts[k]),k):null;
  const dp='word/document.xml',rp='word/_rels/document.xml.rels',ct='[Content_Types].xml';
  const doc=read(dp),body=doc?.getElementsByTagNameNS(W,'body')[0];
  if(!body)throw Error('未检测到标准 Word 正文。');
  const rel=read(rp)||parse('<Relationships xmlns="'+R+'"/>','关系'),types=read(ct);
  if(!types)throw Error('缺少文档类型信息。');
  const links=Array.from(rel.documentElement.children);
  const prev=links.find(x=>x.getAttribute('Type')===type);
  if(prev&&!['comments.xml','/word/comments.xml'].includes(prev.getAttribute('Target')))throw Error('批注存放在自定义位置，请先另存副本。');
  const cp='word/comments.xml',comments=read(cp)||parse('<w:comments xmlns:w="'+W+'"/>','批注');
  let next=1;
  for(const root of [doc,comments])for(const el of root.getElementsByTagNameNS(W,'*')){
   const id=el.getAttributeNS(W,'id');if(id&&/^\d+$/.test(id))next=Math.max(next,Number(id)+1);
  }
  const now=new Date().toISOString().split('.')[0]+'Z';
  const w=(parent,key,attrs={})=>{
   const e=parent.ownerDocument.createElementNS(W,'w:'+key);
   for(const [k,v]of Object.entries(attrs))e.setAttributeNS(W,'w:'+k,v);
   parent.append(e);return e;
  };
  const txt=(run,t,removed=false)=>{
   const leaf=w(run,removed?'delText':'t');leaf.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');leaf.textContent=t;
  };
  const candidates=new Map(),counts=new Map(),rows=Engine.all(paper);
  for(const el of body.children)if(el.namespaceURI===W&&el.localName==='p'){
   const k=norm(text(el));if(!k)continue;
   if(!candidates.has(k))candidates.set(k,[]);candidates.get(k).push(el);
  }
  for(const {p} of rows){const k=norm(p.sourceRaw||p.raw);counts.set(k,(counts.get(k)||0)+1)}
  let revisions=0,notes=0;const skipped=[],changed=[];
  for(const r of rows){
   const {p}=r;
   const source=p.sourceRaw||p.raw,k=norm(source),list=candidates.get(k)||[];
   const suggestion=options.pending&&p.status==='ready'&&!p.ai?.held&&p.draft;
   const target=suggestion||Engine.out(p);
   const remarks=[...(p.flags||[]).filter(x=>!x.done).map(x=>x.label+' '+x.detail),
    ...(target!==source?p.notes.map(x=>x.tag+' · '+x.detail):[])].join('\n').slice(0,2200);
   const comment=options.comments!==false&&remarks;
   if(target===source&&!comment)continue;
   const el=list[0],why=!list.length?'原文未精确匹配':list.length>1||counts.get(k)>1?'有重复段落':!simple(el)?'含域、书签、公式、现有批注或其他复杂结构':/[\r\n\t]/.test(target)?'修改稿含换行或制表符':'';
   if(why){skipped.push(Engine.place(r)+' · '+why);continue}
   changed.push(Engine.place(r));
   const identity=()=>({id:next++,author:'研墨',date:now});
   if(target!==source){
    const old=text(el),leading=old.match(/^\s*/)[0],trailing=old.match(/\s*$/)[0];
    const formatted=leading+target+trailing;
    const runs=[...el.children].filter(n=>n.localName==='r').map(n=>({node:n,t:text(n),style:[...n.children].find(x=>x.localName==='rPr')}));
    // Keep all unchanged runs' formatting, use adjacent formatting for insertions.
    runs.forEach(x=>x.node.remove());
    let ri=0,offset=0;
    const emit=(parent,str,removed,style)=>{
     const run=w(parent,'r');if(style)run.append(style.cloneNode(true));txt(run,str,removed);
    };
    for(const v of Lab.diff(old,formatted)){
     let size=v.a.length;
     const style=runs[Math.min(runs.length-1,ri)]?.style;
     const parent=v.changed&&size?w(el,'del',identity()):el;
     while(size&&ri<runs.length){
      const run=runs[ri],part=run.t.slice(offset,offset+size);
      if(part)emit(parent,part,v.changed,run.style);
      size-=part.length;offset+=part.length;if(offset===run.t.length){ri++;offset=0}
     }
     if(v.changed&&v.b)emit(w(el,'ins',identity()),v.b,false,style);
    }
    revisions++;
   }
   if(comment){
    const attrs=identity(),id=attrs.id;
    const c=w(comments.documentElement,'comment',attrs);
    for(const line of remarks.split('\n'))txt(w(w(c,'p'),'r'),line);
    const first=[...el.children].find(n=>n.localName!=='pPr');
    const start=w(el,'commentRangeStart',{id});if(first)el.insertBefore(start,first);
    w(el,'commentRangeEnd',{id});w(w(el,'r'),'commentReference',{id});notes++;
   }
  }
  const put=(k,tree)=>parts[k]=new TextEncoder().encode(new XMLSerializer().serializeToString(tree));
  if(notes){
   if(!prev){
    let id=1;while(links.some(x=>x.getAttribute('Id')==='rId'+id))id++;
    const edge=rel.createElementNS(R,'Relationship');edge.setAttribute('Id','rId'+id);edge.setAttribute('Type',type);edge.setAttribute('Target','comments.xml');rel.documentElement.append(edge);put(rp,rel);
   }
   if(![...types.documentElement.children].some(n=>n.getAttribute('PartName')==='/'+cp)){
    const def=types.createElementNS(types.documentElement.namespaceURI,'Override');
    def.setAttribute('PartName','/'+cp);def.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml');
    types.documentElement.append(def);put(ct,types);
   }
   put(cp,comments);
  }
  put(dp,doc);
  return {revisions,notes,changed,skipped,blob:changed.length?Manuscript.zip(parts):null};
 }
 return {unpack,modify};
})();
