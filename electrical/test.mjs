// Walks the airplane through each failure in SR22T POH 7-46 to 7-52 and checks which source feeds which bus.
import {Sr22tElectricalRules as R,Sr22tVoltageRules as V} from './rules.js'; import fs from 'fs'; import assert from 'assert';
const cfg=fs.readFileSync(new URL('./systems-electrical.cfg',import.meta.url),'utf8');
const rec=k=>[...cfg.matchAll(new RegExp(`^${k}\\.(\\d+) *= *(.*)$`,'gm'))].map(m=>[+m[1],Object.fromEntries(m[2].split('#').map(p=>{const i=p.indexOf(':');return[p.slice(0,i),p.slice(i+1).trim()]}))]);
const conn=v=>(v||'').split(',').map(x=>/bus\.(\d+)/.exec(x)).filter(Boolean).map(m=>+m[1]);
const buses=rec('bus'),links=buses.flatMap(([n,r])=>conn(r.Connections).map(b=>[b,n]));
const ctl={'1-2':'l12','1-3':'l13','2-3':'l23','2-4':'l24','3-12':'l312'};
const cir=rec('circuit'),byName=n=>cir.find(([,r])=>r.Name===n)[1];
assert.deepEqual(buses.map(b=>b[0]),[1,2,3,4,5,6,7,8,9,10,11,12]);assert(links.some(([a,b])=>a===1&&b===2));
/** Buses reachable from each live source over the closed links. */
function feed(d,inp){const open=([a,b])=>{const k=ctl[a+'-'+b];return k&&!d[k]};const L=links.filter(l=>!open(l));
 const reach=s=>{const q=[s],seen=new Set(q);while(q.length){const x=q.pop();for(const[a,b]of L)for(const[y,z]of[[a,b],[b,a]])if(y===x&&!seen.has(z)){seen.add(z);q.push(z)}}return seen};
 const src={};if(d.alt1Alive)src.ALT1=reach(1);if(d.alt2Alive)src.ALT2=reach(2);if(inp.bat1Sw)src.BAT1=reach(1);if(inp.bat2Sw)src.BAT2=reach(12);
 // an alternator's voltage is higher than a battery's, so batteries on the same bus charge instead of feeding it
 return{on:b=>{const s=Object.keys(src).filter(k=>src[k].has(b)),a=s.filter(k=>/ALT/.test(k));return a.length?a:s},lit:n=>conn(byName(n).Connections).some(b=>Object.values(src).some(s=>s.has(b)))}}
const run=(o,secs=3)=>{const inp={bat1Sw:1,bat2Sw:1,alt1Sw:1,alt2Sw:1,rpm:2500,genV1:28,genV2:28.7,avSw:1,bat2Pct:90,...o};const st=R.initialState();let d;for(let i=0;i<secs*4;i++)d=R.step(inp,st,250);
 const f=feed(d,inp),v=V.volts({alt1Alive:d.alt1Alive,alt2Alive:d.alt2Alive,row:d.row,l312:d.l312,bat1On:inp.bat1Sw,bat2On:inp.bat2Sw,ocv1:25.5,ocv2:25.5,dis1:d.alt1Alive?0:20,dis2:0,live1:f.on(1).length,live2:f.on(2).length,live12:f.on(12).length},V.DEFAULTS);return{d,f,v}};
const show=(n,r)=>console.log(n.padEnd(34),'M1',r.v.m1.toFixed(1).padStart(4),'M2',r.v.m2.toFixed(1).padStart(4),'ESS',r.v.ess.toFixed(1).padStart(4),' PFD',r.f.lit('PFD')?'on ':'off',' MFD',r.f.lit('MFD')?'on ':'off',' pitot',r.f.lit('Pitot_Heat')?'on ':'off',' landing',r.f.lit('Landing_Lights')?'on':'off');
let r=run({});show('normal',r);assert.deepEqual(r.f.on(8),['ALT2']);assert.deepEqual(r.f.on(10),['ALT2']);assert(r.f.on(1).includes('ALT1')&&!r.f.on(1).includes('ALT2'),'the diode keeps ALT 2 off ALT 1\'s bus');assert(r.f.on(12).includes('ALT2'));
r=run({alt2Sw:0,genV2:0});show('ALT 2 off',r);assert(r.f.on(10).includes('ALT1')&&r.f.on(12).includes('ALT1'),'ALT 1 carries everything');
r=run({alt1Sw:0,genV1:0});show('ALT 1 off',r);assert.deepEqual(r.f.on(1),['BAT1'],'battery 1 alone carries main distribution 1');assert.deepEqual(r.f.on(6),['BAT1']);assert.deepEqual(r.f.on(8),['ALT2']);
r=run({alt1Sw:0,alt2Sw:0,genV1:0,genV2:0});show('both alternators off',r);assert(r.f.on(10).includes('BAT1'));assert(r.f.lit('PFD'));assert(!r.f.on(12).includes('BAT1')&&r.f.on(12).includes('BAT2'));
r=run({alt1Sw:0,alt2Sw:0,genV1:0,genV2:0,bat1Sw:0});show('both off, battery 1 dead',r);assert(r.f.lit('PFD')&&r.f.lit('COM1')&&!r.f.lit('MFD')&&!r.f.lit('Pitot_Heat'),'battery 2 keeps the essential bus only');
r=run({alt1Sw:0,alt2Sw:0,genV1:0,genV2:0,bat2Sw:0});show('both off, battery 2 off',r);assert(r.f.on(12).includes('BAT1'));
r=run({rpm:0,genV1:0,genV2:0,alt1Sw:0,alt2Sw:0,avSw:0});show('before start, avionics off',r);assert.equal(r.f.on(4).length,0,'avionics bus dark');
r=run({bat1Sw:0,bat2Sw:0,alt1Sw:0,alt2Sw:0,rpm:0,genV1:0,genV2:0});show('all switches off',r);assert.equal(r.v.ess,0);assert(!r.f.lit('PFD'));
// links close before they open, so no bus goes dark while the source changes
const ok=c=>({pulled:!c,conn:true}),p=R.plan({l12:ok(0),l13:ok(0),l23:ok(1),l24:ok(1),l312:ok(1)},{l12:1,l13:1,l23:0,l24:1,l312:1});assert.deepEqual(p.map(e=>[e.a,e.b]),[[1,2],[1,3]]);
console.log('PASS bus rules, 8 cases');
