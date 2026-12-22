// node test/check-native.cjs  (Node 18+, Windows x64)
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path');
let seed=1903;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const integer=n=>Math.floor(random()*n);
function native(input){
 return spawnSync(path.join(__dirname,'../build/arbitrage_lab.exe'),[],{input,encoding:'utf8',windowsHide:true,timeout:4000});
}
let cycles=0;
for(let sample=0;sample<120;sample++){
 const n=2+integer(4),k=1+integer(6),s=integer(n),fee=integer(7)/2;
 const nodes=Array.from({length:n},(_,i)=>'C'+i);
 let adj=nodes.map(()=>[]),edges=[];
 for(let u=0;u<n;u++)for(let v=0;v<n;v++){
  if(random()>.48)continue;
  let r=(35+integer(185))/100,c=integer(9)/4;
  edges.push([nodes[u],nodes[v],r,c].join(' '));adj[u].push([v,r*(1-c/100)*(1-fee/100)])
 }
 let best=0;
 function brute(u,capital,t){
  if(u===s&&t)best=Math.max(best,capital);
  if(t<k)for(let [v,f] of adj[u])brute(v,capital*f,t+1)
 }
 brute(s,100,0);
 let data=[n+' '+edges.length,...nodes,...edges,nodes[s]+' 100 '+k+' '+fee].join('\n');
 let run=native(data);assert.equal(run.status,0,run.stderr);let result=JSON.parse(run.stdout);
 if(best===0){assert.equal(result.logGain,null);continue}
 cycles++;assert(Math.abs(Number(result.amount)-best)<1e-10*Math.max(1,best),data);
 assert.equal(result.profitable,best>100*(1+1e-10))
}
for(let text of ['0 0','2 1 AA BB AA BB -1 0 AA 1 3 0','2 0 AA AA AA 1 3 0','2 0 AA BB AA 0 3 0','2 0 AA BB AA 1 3 100','2 2 AA BB AA BB 1 0 AA BB 2 0 AA 1 3 0']){
 let bad=native(text);assert.equal(bad.status,2,text)
}
console.log('Native solver passed 120 deterministic brute-force comparisons, '+cycles+' with returns, and 6 invalid inputs.')

