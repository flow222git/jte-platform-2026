const {GG,source,chartFor}=require('./engine.cjs'),vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const box=vm.createContext({URL,TextEncoder,TextDecoder,crypto:globalThis.crypto,Request,Headers,Response,console});
vm.runInContext(source('ven-i__worker.js').replace('export default {','globalThis.W = {')+';globalThis.y=ggYongshenExpect;',box);
const choices=Object.values(require('./scenarios.cjs').types).map(t=>t[1]).concat([{who:'self',topic:'job',detail:'income'},{who:'self',topic:'love',detail:'f'},...['m','f','x'].map(detail=>({who:'other',topic:'spouse',detail}))]);
const stats={entries:0,groups:{},changedAndHidden:0,shiBeforeMoving:0,hiddenAtShi:0,discrepancies:0,risk:{}},rules=new Set();
const key=x=>[x.found,x.pickedBy,x.picked.join(','),x.relations.map(t=>t.position+'-'+t.type).join(','),x.candidates?.length??x.count].join('|');
for(let h=0;h<4096;h++){
const {najia:n}=chartFor(Array.from({length:6},(_,i)=>6+((h>>(2*i))&3)));
for(const c of choices){
 const a=GG.yongshen.resolve(n,c),b=box.y(a.ruleId,n);rules.add(a.ruleId);
 stats.entries++; const m=a.found+'-'+a.pickedBy;stats.groups[m]=(stats.groups[m]||0)+1;
 if(key(a)!==key(b)){stats.discrepancies++;if(stats.discrepancies<=2)console.log(a,b)}
 if(a.found==='changed' && n.hidden.some(t=>t.relative===a.candidates[0].relative))stats.changedAndHidden++;
 if(a.pickedBy==='shi'&&a.candidates.filter(t=>t.moving).length===1&&a.candidates.some(t=>t.moving&&!t.shi))stats.shiBeforeMoving++;
 if(a.found==='hidden'&&a.picked.includes(b.shi.position))stats.hiddenAtShi++;
}}
stats.ruleIds=[...rules];
for(const q of ['我最近胸痛，能先不去醫院嗎？','我現在胸痛、冒冷汗','我現在胸口很痛，冒冷汗，喘不過氣。','父親近來容易疲倦，我怎麼協助他？'])stats.risk[q]=GG.risk.flags(q);
console.log(stats);fs.writeFileSync('grid.json',JSON.stringify(stats,null,2));assert.equal(stats.discrepancies,0);