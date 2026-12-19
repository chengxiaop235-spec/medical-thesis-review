// Both editions are self-contained. Only the direct edition accepts model connections.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
const read=name=>readFileSync('web/'+name,'utf8').replace(/\r\n/g,'\n');
const svg=name=>'data:image/svg+xml;base64,'+Buffer.from(read(name)).toString('base64');
const hosted='https://yanmo-med.pages.dev/review';
mkdirSync('docs',{recursive:true});
writeFileSync('docs/.nojekyll','');
copyFileSync('web/mark.svg','docs/mark.svg');
copyFileSync('web/lucide-license.txt','docs/lucide-license.txt');
const landscape='data:image/webp;base64,'+readFileSync('web/landscape.webp').toString('base64');
const style=(read('styles.css')+'\n'+read('ai.css')+'\n'+read('studio.css')).replace('progress.svg',svg('progress.svg')).replace('landscape.webp',landscape)+
 '\n.modelSettings{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;font-weight:600;white-space:nowrap}';
let editor=read('app.js')
 .replaceAll('YanmoDesk','YanmoLocalDesk')
 .replaceAll('yanmo-prefs-1','yanmo-local-prefs-1')
 .replaceAll('yanmo-papers-1','yanmo-local-papers-1')
 .replace("if(act!=='ai-scope')closeMenu();","closeMenu();")
 .replace(/<button class="btn blue" data-act="ai-scope".*?<\/button>/,'<button class="btn blue" data-act="batch"><span>本章润色</span></button>')
 .replace(/!\s*finished\?button\('ai-one'.*?:''/g,"''")
 .replaceAll(/(?:\+button\('ai-logic'.*?'btn blue'\))/g,'')
 .replace(/<h3>AI 全文审阅<\/h3>.*?<\/p>/,'<h3>本地版</h3><p>本页使用本地规则，不调用大语言模型。使用在线 AI 审阅时请先导出 JSON 备份，在在线版中重新导入。两个版本独立保存。</p>')
 .replace(/AI 审阅前请对稿件脱敏。.*?不写入稿件或备份。/,'')
 .replace('本地规则持续核对文字线索。AI 审阅后带有 AI 标记的问题会一同列出。','本地规则持续核对文字线索。已导入备份中的 AI 意见也会列出。');
const remote=read('ai.js');
const slice=(a,b)=>{assert(remote.includes(a)&&remote.includes(b));return remote.slice(remote.indexOf(a),remote.indexOf(b))};
// Retain AI report, version and evidence rendering for imported backups,
// while excluding credential handling, remote calls and online prompts.
let advisor='"use strict";\nconst Advisor=(()=>{\n const job=null;\n'+
 slice(' const dl=',' function remember(')+
 slice(' function refLines(',' async function act(')+
 ' async function act(action,id,el){switch(action){\n'+
 slice("    case 'copyReport':","  }catch(e){if(dl().open)")+
 ' }\n function settingButton(){const address=typeof location!=="undefined"&&location.protocol==="file:"?"'+hosted+'":"./review.html";return \'<a class="modelSettings" aria-label="AI 直连版（新窗口）" title="在新窗口打开在线版，稿件不会自动传送" target="_blank" rel="noreferrer noopener" href="\'+address+\'">\'+ico("Sparkles",17)+\'<span>AI 直连版</span></a>\'}\n'+
 ' const init=()=>{},drawStatus=()=>{};return {init,act,settingButton,drawStatus,paragraph,held,report,busy:()=>false};})();\n';
const common=['icons.js','scholar.js','engine.js','documents.js','lab.js','revision.js','studio.js'];
function bundle(direct){
 const scripts=direct?[...common,'ai-core.js','usage.js','experts.js','llm.js','ai.js','app.js'].map(read):[...common.map(read),advisor,editor];
 for(const script of scripts){
  new Script(script);
  if(!direct)assert(!script.includes('fetch(')&&!script.includes('/api/'));
  assert(!/<\/script/i.test(script));
 }
 const tagged=scripts.map(code=>'\n'+code.replaceAll('mark.svg',svg('mark.svg'))+'\n');
 const sha=txt=>"'sha256-"+createHash('sha256').update(txt).digest('base64')+"'";
 const policy="default-src 'none'; script-src "+tagged.map(sha).join(' ')+"; style-src 'unsafe-inline'; img-src data:; connect-src "+(direct?'https:':"'none'")+"; base-uri 'none'; object-src 'none'; form-action 'none'";
 const html=read('index.html')
  .replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace('</title>',direct?'（AI 直连版）</title>':'（本地版）</title>')
  .replace(/<link rel="stylesheet".*\n/g,'')
  .replace(/<script defer .*?\n/g,'')
  .replace('</head>',()=>'<style>'+style+'</style>\n</head>')
  .replace('</body>',()=>tagged.map(text=>'<script>'+text+'</script>\n').join('')+'</body>')
  .replaceAll('mark.svg',svg('mark.svg'))
  .replace('</html>','<!--\n'+read('lucide-license.txt').replaceAll('--','—')+'\n-->\n</html>');
 assert(!/chatgpt\.site|signin-with-chatgpt|oai-authenticated-user|fetch\('\/api\//i.test(html));
 if(direct){
  assert(html.includes('浏览器直连')&&html.includes('AI 审阅本段'));
 }else{
  assert(!html.includes('ai-scope')&&!html.includes('ai-one')&&!html.includes('ai-logic'));
  assert(html.includes('AI 直连版')&&html.includes('本章润色'));
 }
 const name=direct?'review':'local';
 writeFileSync('docs/'+name+'.html',html);
 console.log('Single-file build:',name,Buffer.byteLength(html),'bytes');
}
bundle(true);
bundle(false);
