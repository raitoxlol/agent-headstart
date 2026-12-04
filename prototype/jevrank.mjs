import {index,lexical,jev} from './early.mjs'; import {readFileSync} from 'node:fs';
const key=process.env.TYPESAFE_API_KEY;
if(!key){console.log('no key');process.exit(1)}
const ix=index('fc'); let tok=0,ms=[];
for(const k of JSON.parse(readFileSync('tasks.json'))){const w=k.q.split(' ');
 for(const frac of [.35,.5,.75,1]){const q=w.slice(0,Math.ceil(w.length*frac)).join(' ');const lx=lexical(ix,q);
  try{const j=await jev(lx,q,key,401); tok+=j.usage.input_tokens; ms.push(j.ms);
  console.log(k.id.padEnd(8),(frac*100+'%').padEnd(5),'lexical',lx.findIndex(x=>x.d.f.endsWith(k.need))+1,'| jev',j.ranked.findIndex(x=>x.d.f.endsWith(k.need))+1,'p='+j.ranked.find(x=>x.d.f.endsWith(k.need)).p.toFixed(2),Math.round(j.ms)+'ms','|',q)}catch(e){console.log(k.id,frac,String(e).slice(0,250))}}}
ms.sort((a,b)=>a-b);console.log('median ms',Math.round(ms[ms.length>>1]),'tokens/call',Math.round(tok/ms.length),'$/call',(tok/ms.length*0.042e-6).toFixed(5));
