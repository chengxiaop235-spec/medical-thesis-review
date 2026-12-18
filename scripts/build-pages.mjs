// Rebuild the local edition from the editor. It makes no API requests.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
const read=name=>readFileSync('web/'+name,'utf8').replace(/\r\n/g,'\n');
const svg=name=>'data:image/svg+xml;base64,'+Buffer.from(read(name)).toString('base64');
const hosted='https://medical-thesis-review.syrupytulip30.chatgpt.site/';
mkdirSync('docs',{recursive:true});
writeFileSync('docs/.nojekyll','');
copyFileSync('web/mark.svg','docs/mark.svg');
copyFileSync('web/lucide-license.txt','docs/lucide-license.txt');
const style=(read('styles.css')+'\n'+read('ai.css')).replace('progress.svg',svg('progress.svg'))+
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
 .replace(/点击 AI 审阅并确认后.*?第三方的数据处理以其服务条款为准。/,'')
 .replace('本地规则持续核对文字线索。AI 审阅后带有 AI 标记的问题会一同列出。','本地规则持续核对文字线索。已导入备份中的 AI 意见也会列出。');
const remote=read('ai.js');
const slice=(a,b)=>{assert(remote.includes(a)&&remote.includes(b));return remote.slice(remote.indexOf(a),remote.indexOf(b))};
// Retain AI report, version and evidence rendering for imported backups,
// while excluding credential handling, remote calls and online prompts.
let advisor='"use strict";\nconst Advisor=(()=>{\n const job=null;\n'+
 slice(' const dl=',' async function api(')+
 slice(' function refLines(',' async function act(')+
 ' async function act(action,id,el){switch(action){\n'+
 slice("    case 'copyReport':","  }catch(e){if(dl().open)")+
 ' }\n function settingButton(){return \'<a class="modelSettings" aria-label="在线 AI 版（新窗口）" title="在新窗口打开在线版，稿件不会自动传送" target="_blank" rel="noreferrer noopener" href="'+hosted+'">\'+ico("Sparkles",17)+\'<span>在线 AI 版</span></a>\'}\n'+
 ' const init=()=>{},drawStatus=()=>{};return {init,act,settingButton,drawStatus,paragraph,held,report,busy:()=>false};})();\n';
const scripts={'icons.js':read('icons.js'),'engine.js':read('engine.js'),'documents.js':read('documents.js'),'ai.js':advisor,'app.js':editor};
for(const [name,s] of Object.entries(scripts)){
 new Script(s,{filename:name});
 assert(!s.includes('fetch(')&&!s.includes('/api/'),name);
 assert(!/<\/script/i.test(s));
}
let html=read('index.html')
 .replace('<head>','<head>\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; base-uri \'none\'; object-src \'none\'; form-action \'none\'">')
 .replace('<title>研墨 · 医学学位论文审阅室</title>','<title>研墨 · 医学学位论文审阅室（本地版）</title>')
 .replace(/<link rel="stylesheet".*\n/g,'')
 .replace(/<script defer .*?\n/g,'')
 .replace('</head>',()=>'<style>'+style+'</style>\n</head>')
 .replace('</body>',()=>Object.values(scripts).map(s=>'<script>\n'+s+'\n</script>\n').join('')+'</body>')
 .replaceAll('mark.svg',svg('mark.svg'))
 .replace('<html lang="zh-CN">','<html lang="zh-CN">\n<!--\n'+read('lucide-license.txt').replaceAll('--','—')+'\n-->');
assert(!html.includes('ai-scope')&&!html.includes('ai-one')&&!html.includes('ai-logic'));
assert(html.includes('在线 AI 版')&&html.includes('本章润色'));
writeFileSync('docs/local.html',html);
console.log('Built standalone local editor with network access disabled.');
