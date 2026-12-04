import {index,lexical,pack} from './early.mjs'; import {readFileSync,writeFileSync} from 'node:fs'; import {spawn} from 'node:child_process';
const ix=index('fc'), out=[];
const run=(p)=>new Promise(res=>{const t=performance.now();let o='',first=0;
 const c=spawn('claude',['-p','--model','sonnet','--output-format','stream-json','--verbose','--include-partial-messages','--tools','Read,Grep,Glob','--allowedTools','Read,Grep,Glob','--strict-mcp-config','--setting-sources','','--no-session-persistence'],{cwd:'fc',env:{...process.env,EVERETT_SEND:'1'}});
 c.stdout.on('data',d=>{o+=d}); c.stderr.on('data',d=>o+='\n#'+d);
 c.on('close',()=>{const l=o.split('\n').flatMap(x=>{try{return[JSON.parse(x)]}catch{return[]}}); const r=l.find(x=>x.type==='result')||{};
  const tools=l.filter(x=>x.type==='assistant').flatMap(x=>x.message.content).filter(x=>x.type==='tool_use').length;
  res({s:+((performance.now()-t)/1000).toFixed(1),tools,cost:r.total_cost_usd,ans:r.result||o.slice(-400)})});
 c.stdin.end(p)});
for(const k of JSON.parse(readFileSync('tasks.json'))){
 const q=k.q+' Answer in at most 3 sentences and name the file.';
 const ctx=pack(lexical(ix,k.q).slice(0,3));
 for(let rep=0;rep<2;rep++){ // alternate order, sequential, so load is equal
  for(const arm of rep?['early','normal']:['normal','early']){
   const r=await run(arm==='early'?`<files_read_ahead>\n${ctx}\n</files_read_ahead>\n\nThese files were read while the user typed. Only use tools if they are not enough.\n\n${q}`:q);
   out.push({id:k.id,arm,rep,...r}); console.log(k.id,arm,r.s+'s','tools',r.tools,'$'+(r.cost||0).toFixed(3)); }}}
writeFileSync('ab.json',JSON.stringify(out,null,1));
const med=a=>{a=[...a].sort((x,y)=>x-y);return (a[(a.length-1)>>1]+a[a.length>>1])/2};
for(const arm of ['normal','early']){const x=out.filter(o=>o.arm===arm);console.log(arm,'median s',med(x.map(o=>o.s)),'total tools',x.reduce((a,o)=>a+o.tools,0),'total $',x.reduce((a,o)=>a+(o.cost||0),0).toFixed(3))}
for(const o of out.filter(o=>o.rep===0))console.log('\n['+o.id+' '+o.arm+']',o.ans);
