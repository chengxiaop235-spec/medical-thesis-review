"use strict";
// Per-tab accounting. No model keys, content or endpoint URLs are kept in the ledger.
const Usage=(()=>{
 const entries=[],rates=new Map();let cap=0,reserved=0;
 const rate=model=>rates.get(model)||[1,2];
 const price=([a,b],x,y)=>(x*a+y*b)/1e6;
 const currency=n=>'¥'+(Number(n)||0).toFixed(5);
 const spent=()=>entries.reduce((n,x)=>n+x.cost,0);
 const stats=()=>({cap,entries:entries.slice(),spent:spent(),total:entries.reduce((n,x)=>n+x.total,0)});
 function set(model,input,output,budget){
  if(![input,output,budget].every(n=>Number.isFinite(n)&&n>=0&&n<=1000000)||!input||!output)throw Error('请填写大于零的输入和输出单价。预算填 0 表示不限。');
  rates.set(model,[input,output]);cap=budget;
 }
 function forecast(model,calls,chars,work=1200){
  const input=Math.ceil((chars+1800)*.8*calls),output=work*calls;
  return '约 '+(input+output).toLocaleString()+' tokens · 估算 '+currency(price(rate(model),input,output))+(rates.has(model)?'':'（示例费率）');
 }
 function reserve(profile,task,body){
  const model=profile.model,r=rate(model);
  const max=body.max_tokens||body.max_output_tokens||body.generationConfig?.maxOutputTokens||7600;
  const raw=JSON.stringify(body);
  const estimate=Math.ceil(raw.length*.8);
  const hold=price(r,new TextEncoder().encode(raw).length+256,max);
  if(cap>0&&spent()+reserved+hold>cap)throw new Error('本次请求按输入字节数与最大输出量预留 '+currency(hold)+'，将超过本页预算，已在发送前停止。请检查用量与单价。');
  reserved+=hold;
  let recorded=false;
  return (usage,ok=false)=>{
   if(recorded)return;recorded=true;reserved=Math.max(0,reserved-hold);
   const at=k=>Math.max(0,Number.isFinite(+k)?+k:0);
   const input=at(usage?.prompt_tokens??usage?.input_tokens??usage?.promptTokenCount);
   const output=at(usage?.completion_tokens??usage?.output_tokens??usage?.candidatesTokenCount);
   const total=at(usage?.total_tokens??usage?.totalTokenCount)||input+output;
   const cost=total?price(r,input,output)+Math.max(0,total-input-output)*Math.max(...r)/1e6:hold;
   entries.unshift({time:Date.now(),model,task,input,output,total,ok,cost,estimate,provided:rates.has(model)});
  };
 }
 return {stats,set,rate,forecast,currency,reserve,configured:model=>rates.has(model)};
})();
