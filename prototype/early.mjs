import {execFileSync} from 'node:child_process'; import {readFileSync,statSync} from 'node:fs'; import {join} from 'node:path';
const STOP=new Set('the a an is are was of in on to for and or how what when which where does do it its this that with by from happens file explain whether be if as step not'.split(' '));
export const toks=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2&&!STOP.has(w)).map(w=>w.replace(/(ing|ed|es|s)$/,''));
export function index(repo){
  return execFileSync('git',['ls-files'],{cwd:repo,encoding:'utf8',maxBuffer:1e8}).split('\n').filter(f=>/\.(ts|tsx|js|py|rs|go)$/.test(f)&&!/test|\.d\.ts|examples\//.test(f)).flatMap(f=>{
    try{const p=join(repo,f); if(statSync(p).size>200000)return []; const t=readFileSync(p,'utf8');
      const sym=[...t.matchAll(/(?:export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class|type|interface)|^def|^class|^pub fn|^func)\s+(\w+)/gm)].map(m=>m[1]).slice(0,12);
      const tf=new Map(); for(const w of toks(t))tf.set(w,(tf.get(w)||0)+1);
      return [{f,t,sym,tf,len:t.length,head:new Set(toks(f+' '+sym.join(' ')))}]}catch{return []}});
}
export function lexical(ix,q){
  const N=ix.length,avg=ix.reduce((a,d)=>a+d.len,0)/N,qs=[...new Set(toks(q))];
  const idf=Object.fromEntries(qs.map(w=>{const n=ix.filter(d=>d.tf.has(w)).length;return[w,Math.log(1+(N-n+.5)/(n+.5))]}));
  return ix.map(d=>({d,s:qs.reduce((a,w)=>{const c=d.tf.get(w)||0;return a+idf[w]*(c*2.2/(c+1.2*(.25+.75*d.len/avg))+(d.head.has(w)?2:0))},0)})).sort((a,b)=>b.s-a.s);
}
export async function jev(ranked,q,key,n=150){
  const c=ranked.slice(0,n), questions=Object.fromEntries(c.map(({d},i)=>['f'+i,{type:'noul',instructions:`Must a programmer read this file to answer the request? ${d.f} (${d.sym.join(', ')})`}]));
  const t=performance.now();
  const r=await fetch('https://api.typesafe.ai/v1/systemone',{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({model:'jev-latest',state:{request_being_typed:q},questions})});
  const j=await r.json(); if(!r.ok)throw new Error(r.status+' '+JSON.stringify(j).slice(0,300));
  return {ms:performance.now()-t,usage:j.usage,ranked:c.map((x,i)=>({...x,p:j.answers['f'+i].noul})).sort((a,b)=>b.p-a.p)};
}
export const pack=(top,cap=24000)=>top.map(({d})=>`<file path="${d.f}">\n${d.t.slice(0,cap)}\n</file>`).join('\n');
