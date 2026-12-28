// Electrical model against Cirrus's own bus totals (Wiring Manual figures 91-0010 and 91-0011), failures, and the circuit switching
import fs from 'fs'; import assert from 'assert';
const R='/home/claude/sr22t-custom/src/', cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const pages=fs.readFileSync(R+'27-sr22t-system-pages.js','utf8'), el=fs.readFileSync(R+'34-sr22t-electrical.js','utf8');
const X=new Function(cut(pages,'const CB_PANEL','let sr22tBreakers')+cut(el,'const ELEC =','let electrical = null')+';return {ELEC,CB_PANEL,ELEC_LOADS,ELEC_BUS_OF,createElectricalModel,createCircuitControl}')();
for(const n of Object.keys(X.ELEC_LOADS))assert(X.ELEC_BUS_OF[n],'load without a breaker: '+n);
const pulled=new Set(), base={out:n=>pulled.has(n),gen1:true,gen2:true,altSw1:true,altSw2:true,bat1:true,bat2:true,external:false,charge1:1,charge2:1,starter:false,avionics:true,pump:0,tksPumps:0};
const full={...base,nav:1,strobe:1,landing:1,pitot:1,ac:1,pump:1,autopilot:1,yaw:1,flaps:1,panelLights:1,cabinLights:1,floodLights:1,tksPumps:1,rollTrim:1,pitchTrim:1};
const run=(m,s,sec)=>{for(let i=0;i<sec*5;i++)m.update(.2,s);return m};
let m=run(X.createElectricalModel(),full,10);
const fig={'MAIN BUS 3':7.9,'A/C BUS 1':13.75,'A/C BUS 2':9.7,'ESSENTIAL BUS 1':3.79,'ESSENTIAL BUS 2':6.01,'MAIN BUS 1':14.09,'MAIN BUS 2':5.79,'NON-ESSENTIAL':23.54,'AVIONICS BUS':6.23};
for(const b in fig)console.log(b.padEnd(17),'Cirrus',String(fig[b]).padStart(6),' model',m.busA[b].toFixed(2).padStart(6));
console.log('everything on  ALT1',m.alt1.toFixed(1),'ALT2',m.alt2.toFixed(1),'volts',m.m1,m.m2,m.ess.toFixed(1));
m=run(X.createElectricalModel(),{...base,nav:1,strobe:1,autopilot:1,yaw:1,panelLights:1},10);const cr=[m.alt1,m.alt2];console.log('cruise         ALT1',cr[0].toFixed(1),'ALT2',cr[1].toFixed(1));
const c0=m.alt2;
const step=(k,v=1)=>run(m,{...base,nav:1,strobe:1,autopilot:1,yaw:1,panelLights:1,[k]:v},2);
step('pitot');assert(Math.abs(m.alt2-c0-3.6)<.01);step('landing');assert(Math.abs(m.alt1-cr[0]-3.22)<.01);
const cruise={...base,nav:1,strobe:1,autopilot:1,yaw:1,panelLights:1};
// failures
run(m,{...cruise,gen2:false},5);console.log('ALT 2 fails    ALT1',m.alt1.toFixed(1),'ALT2',m.alt2,'M2',m.m2,'ESS',m.ess.toFixed(1));assert(Math.abs(m.alt1-cr[0]-cr[1])<.5&&m.alt2===0&&m.batt1>=0);
run(m,{...cruise,gen1:false},5);console.log('ALT 1 fails    ALT2',m.alt2.toFixed(1),'BATT1',m.batt1.toFixed(1),'M1',m.m1.toFixed(1));assert(m.batt1<0&&m.m1<26&&m.m2>28&&Math.abs(m.alt2-cr[1])<.5);
const both={...cruise,gen1:false,gen2:false};let t=0;while(m.powered('NAV LIGHTS')&&t<36000){run(m,both,10);t+=10}console.log('both fail      main buses last',(t/60).toFixed(0),'min');
let t2=0;assert(m.powered('COM 1'),'essential bus outlives main');while(m.powered('COM 1')&&t2<36000){run(m,both,10);t2+=10}console.log('               essential lasts',(t2/60).toFixed(0),'min more');
assert(!m.powered('PFD A')&&!m.powered('STDBY ATTD A'));run(m,both,3*3600);run(m,cruise,5);assert(m.charge1<.02&&!m.alive1&&!m.alive2,'flat batteries cannot start the field');
// breakers
m=run(X.createElectricalModel(),cruise,5);const p=(...n)=>{pulled.clear();n.forEach(x=>pulled.add(x));run(m,cruise,3)};
p('ESSENTIAL POWER');console.log('ESS PWR pulled BATT2',m.batt2.toFixed(1),'ESS',m.ess.toFixed(1));assert(m.batt2<-1&&m.powered('COM 1')&&m.powered('ROLL TRIM'));
p('ESSENTIAL POWER','BAT 2');assert(!m.powered('COM 1')&&m.powered('COM 2')&&m.powered('PFD B'));
p('AVIONICS');assert(!m.powered('XPONDER')&&m.powered('AP SERVOS')&&m.busV['AVIONICS BUS']===0);
p('ALT 2');assert(m.alt2===0&&m.m2<28);p('PFD A');assert(Math.abs(m.amps['PFD B']-X.ELEC.pfdA)<1e-9);p();assert(Math.abs(m.alt2-cr[1])<.2);
const off=run(X.createElectricalModel(),{...base,gen1:false,gen2:false,bat1:false,bat2:false,avionics:false},2);assert(Object.values(off.busV).every(v=>v===0)&&off.batt1===0);
const only2=run(X.createElectricalModel(),{...base,gen1:false,gen2:false,bat1:false,avionics:false},2);assert(only2.powered('PFD A')&&!only2.powered('COM 2')&&only2.batt2<0);
console.log('PASS electrical model');
// circuit switching on a simulator with 5 stock buses
const conn={1:[3,4,5,7,8,9,12,44,45,29,42,30,33],2:[37,40],3:[27,28,38,39],4:[25,26]};const mk=(o={})=>{const out=new Set(),store={};let sent=0,now=0;
 const has=(n,c)=>(conn[n]||[]).includes(c),io={isOn:c=>o.stuck===c||!Object.keys(conn).some(n=>conn[n].includes(c)&&out.has(n+':'+c)),send:(n,c)=>{sent++;const k=n+':'+c;if(!has(n,c)&&!o.strict)return;out.has(k)?out.delete(k):out.add(k)},load:c=>store[c]||[],save:(c,l)=>{store[c]=l.slice()}};
 const k=X.createCircuitControl(io);return{k,io,out,store,n:()=>sent,go:(dead,sec,all=Object.values(conn).flat())=>{for(let i=0;i<sec*5;i++){now+=200;k.update(now,new Set(dead),all)}}}};
let s=mk();s.go([],20);assert(s.n()===0,'nothing is sent when nothing is dead');s.go([28],10);assert(!s.io.isOn(28)&&s.io.isOn(27)&&s.out.size===1);const n1=s.n();s.go([28],60);assert(s.n()===n1,'quiet once off');s.go([],5);assert(s.io.isOn(28)&&s.out.size===0);
s=mk();s.go([27,28,38,39],60);assert(s.out.size===4);s.go([],20);assert(s.out.size===0);
s=mk({stuck:37});s.go([37],120);assert(s.k.failed(37)&&s.out.size===0,'a circuit that will not switch off is put back');const n2=s.n();s.go([37],300);assert(s.n()===n2);
s=mk({strict:true});s.go([27,40],60);s.go([],30);assert(s.out.size===0,'no breaker left out, even ones on the wrong bus');
s=mk();s.go([28],10);const again=X.createCircuitControl(s.io);let nn=0;for(let i=0;i<50;i++)again.update(nn+=200,new Set(),[28]);assert(s.out.size===0,'restored after the page reloads');
// momentary drop-outs
s=mk();for(let i=0;i<50;i++){s.go([28],1);s.go([],1)}assert(s.n()===0,'a short dip switches nothing');
console.log('PASS circuit switching');
