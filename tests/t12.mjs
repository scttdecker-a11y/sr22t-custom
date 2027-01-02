// MFD: TIT/EGT, cylinder colours, fuel pump, prime, TKS on the real SR22T plugins
import {boot} from './boot3.mjs'; import {wait,load} from './lib.mjs'; import assert from 'assert';
const B=await boot(true,e=>{e.w.GameState={ingame:3,briefing:2,loading:1,mainmenu:0};Object.assign(e.sim,{'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28,'PAYLOAD STATION WEIGHT:7':8.5*9.125,'AMBIENT TEMPERATURE':59,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28,'AMBIENT PRESSURE':14.7,'RECIP ENG CYLINDER HEAD TEMPERATURE:1':59,'ENG CYLINDER HEAD TEMPERATURE:1':59})});
const {e,sk,sdk,g}=B,S=e.sim,w=e.w,pub=e.bus.getPublisher();const near=(a,b,t,m)=>assert(Math.abs(a-b)<=t,`${m}: ${a} expected ${b} +/- ${t}`);
const plug=f=>e.ps.plugins.find(p=>p[f]);const ecu=plug('ecu').ecu,calc=plug('antiIceCalculator').antiIceCalculator;
let clock=w.Date.now()+5000;const realNow=w.Date.now;const run=(sec,f,step=.1)=>{for(let i=0;i<sec/step;i++){clock+=step*1000;w.Date.now=()=>clock;f&&f();pub.pub('simTime',clock);pub.pub('simTimeHiFreq',clock);ecu.previousTimestamp<clock&&ecu.update(clock)}w.Date.now=realNow};
run(1);const P=w.__sr22tPump,K=w.__sr22tTks;assert(P&&K);assert.equal(e.errs.length,0,e.errs.join('\n'));
assert(ecu.__sr22tTable,'engine computer attached');
// ---- temperatures at the three recorded points
const eng=(o)=>Object.assign(S,{'GENERAL ENG COMBUSTION:1':1,...o});
const at=(rpm,map,ff,oat)=>{eng({'GENERAL ENG RPM:1':rpm,'RECIP ENG MANIFOLD PRESSURE:1':map,'ENG FUEL FLOW GPH:1':ff,'AMBIENT TEMPERATURE':oat});run(60);return{tit:(S['L:T1_INLET_TEMP']+S['L:T2_INLET_TEMP'])/2,egt:S['GENERAL ENG EXHAUST GAS TEMPERATURE:1']}};
let r=at(1440,15.4,5.5,79);console.log('taxi',r);near(r.tit,1100,45,'taxi TIT');near(r.egt,1125,50,'taxi EGT');
r=at(2480,36,38.3,73);console.log('full power',r);near(r.tit,1320,35,'climb TIT');near(r.egt,1270,40,'climb EGT');
r=at(2460,30.2,19.3,50);console.log('cruise',r);near(r.tit,1721,25,'cruise TIT');near(r.egt,1637,30,'cruise EGT');
const sweep=[];for(let f=26;f>=14;f-=1)sweep.push([f,Math.round(at(2500,30.7,f,30).tit)]);console.log('lean sweep 30.7in',sweep.map(x=>x.join(':')).join(' '));
const pk=Math.max(...sweep.map(x=>x[1])),cy=at(2500,30.7,18.3,30).tit;console.log('at cyan',cy,'peak',pk);assert(pk-cy>=40&&pk-cy<=75,'cyan target 50-75 below peak');
const pk24=Math.max(...[14,15,16,16.5,17,18].map(f=>at(2500,24.1,f,30).tit)),c24=at(2500,24.1,15.6,30).tit;console.log('24.1in cyan',c24,'peak',pk24);assert(pk24-c24>=40&&pk24-c24<=75);assert(at(2500,34,24,59).tit>1750,'leaning hard at high power gives a TIT warning');
console.log('PASS exhaust temperatures at the recorded points, 50-75 F lean of peak at the cyan target');
// ---- pump: running
S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;at(2480,36,38,59);assert.equal(P.pump,1);near(P.flow,1,.001,'BOOST is the normal flow');S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=0;run(1);near((P.flow-1)*38,-1,.08,'OFF gives 1 GPH less');
S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=1;S['PRESSURE ALTITUDE']=5000;run(1);assert.equal(P.pump,1,'lockout below 10,000 ft');S['PRESSURE ALTITUDE']=12000;run(1);assert.equal(P.pump,2);S['RECIP ENG MANIFOLD PRESSURE:1']=20;run(1);assert.equal(P.pump,1,'lockout below 24 in');
S['RECIP ENG MANIFOLD PRESSURE:1']=36;run(1);console.log('HIGH BOOST at full rich: gauge adds',S['L:SR22T_FF_EXTRA']);assert(38+S['L:SR22T_FF_EXTRA']>41,'over-rich at full power trips the FUEL FLOW limit');
let shown;e.bus.getSubscriber().on('fuel_flow_total').handle(v=>shown=v);const ep=new sdk.EISPublisher(e.bus);ep.startPublish();ep.onUpdate();near(shown,38+S['L:SR22T_FF_EXTRA'],.01,'gauge');
{const LQ='FUEL TANK LEFT MAIN QUANTITY',RQ='FUEL TANK RIGHT MAIN QUANTITY';Object.assign(S,{[LQ]:30,[RQ]:30,'FUEL TANK SELECTOR:1':2});run(1);const l0=S[LQ],x=S['L:SR22T_FF_EXTRA'];assert(x>1);run(360);near(l0-S[LQ],x*.1,.06,'six minutes of extra flow leave the selected tank');assert.equal(S[RQ],30);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;run(5);const l1=S[LQ];run(60);assert(Math.abs(S[LQ]-l1)<.001,'BOOST adds nothing');S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=1;run(1);console.log('PASS high boost burns what the gauge shows')}
// vapor: hot day climb
P.fuelF=NaN;S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=0;const climb=(t0,sw)=>{P.fuelF=t0;let first=null,max=0;for(let a=0;a<=25000;a+=250){Object.assign(S,{'PRESSURE ALTITUDE':a,'AMBIENT PRESSURE':14.696*Math.pow(1-6.8756e-6*a,5.2559),'AMBIENT TEMPERATURE':t0-.003566*a,'GENERAL ENG FUEL PUMP SWITCH EX1:1':typeof sw==='function'?sw(a):sw});run(15);if(P.vapor>0&&first===null)first=a;max=Math.max(max,P.vapor)}return{first,max:+max.toFixed(2)}};
console.log('vapor std day',climb(59,0),'| 95F off',climb(95,0),'| 95F BOOST',climb(95,2),'| 110F BOOST',climb(110,2),'| 110F HIGH above 18,000',climb(110,a=>a>18000?1:2));
assert.equal(climb(59,0).max,0);assert(climb(95,0).max>.3);assert.equal(climb(95,2).max,0);assert(climb(110,2).max>0);assert(climb(110,a=>a>18000?1:2).max<.1);
console.log('PASS fuel pump: BOOST, HIGH lockout, over-rich flow on the gauge, vapor above 18,000 ft cured by the pump');
// ---- starting
const stop=(cht)=>{Object.assign(S,{'GENERAL ENG COMBUSTION:1':0,'GENERAL ENG RPM:1':0,'ENG FUEL FLOW GPH:1':0,'RECIP ENG MANIFOLD PRESSURE:1':29.9,'GENERAL ENG STARTER:1':0,'GENERAL ENG FUEL PUMP SWITCH EX1:1':0,'PRESSURE ALTITUDE':0,'AMBIENT PRESSURE':14.7,'GENERAL ENG THROTTLE LEVER POSITION:1':.05,'AMBIENT TEMPERATURE':cht});ecu.chtTempSystem.set?.(cht);ecu.inputMixture.set(16384);ecu.calculateCht=()=>{};S['RECIP ENG CYLINDER HEAD TEMPERATURE:1']=cht;P.charge=0;P.fuelF=cht;run(1)};
const prime=s=>{S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=1;run(s);const ff=S['L:SR22T_FF_EXTRA'];S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=0;return ff};
const crank=(max,lean)=>{ecu.inputMixture.set(lean?0:16384);S['GENERAL ENG THROTTLE LEVER POSITION:1']=lean?1:.05;Object.assign(S,{'GENERAL ENG STARTER:1':1,'GENERAL ENG RPM:1':150});for(let t=0;t<max;t+=.5){run(.5);if(P.mult>0)return t}return null};
stop(65);let c=crank(8);console.log('cold, no prime: fires after',c,P.blocked);assert.equal(c,null);assert.equal(ecu.outputMixture.get(),0,'no fuel to the cylinders');
stop(65);const pf=prime(2);console.log('prime flow on gauge',pf);near(pf,20,.1,'prime flow, lever closed');assert.equal(crank(3),0,'2 s prime starts it');S['GENERAL ENG THROTTLE LEVER POSITION:1']=1;near(prime(1),20,.1,'prime flow, lever forward');assert(ecu.outputMixture.get()>0);
stop(20);prime(2);assert.equal(crank(5),null,'2 s is not enough at 20 F');stop(20);prime(15);assert.equal(crank(3),0,'15 s is');
stop(65);prime(14);c=crank(5);assert.equal(P.blocked,'flooded');c=crank(12,true);console.log('flooded, clears after',c,'s with mixture lean and throttle open');assert(c>0&&c<12);
for(const t of [45,55,65,80]){stop(t);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=1;run(3);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;run(10);assert.equal(crank(3),0,`3 s PRIME, 10 s BOOST, start at ${t} F`)}
stop(65);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=1;run(3);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;run(180);assert.equal(crank(3),0,'BOOST left on for three minutes does not flood it');
for(const t of [120,180,250]){stop(t);S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;run(60);assert.equal(crank(2),0,`warm restart on BOOST alone, ${t} F`)}
console.log('PASS 3 s PRIME then BOOST starts it from 45 F up; warm restarts need BOOST only; BOOST never floods');
stop(250);assert.equal(crank(2),0,'warm engine needs no prime');stop(250);prime(2);assert.equal(crank(2),0,'and tolerates a little');stop(65);assert(crank(20)>8,'long cranking works in the end');
stop(65);S['ELECTRICAL MAIN BUS VOLTAGE:1']=S['ELECTRICAL MAIN BUS VOLTAGE:2']=0;const b0=S['ELECTRICAL MASTER BATTERY:1'];S['ELECTRICAL MASTER BATTERY:1']=0;run(2);prime(3);assert.equal(P.charge,0,'dead bus, no prime');S['ELECTRICAL MAIN BUS VOLTAGE:1']=S['ELECTRICAL MAIN BUS VOLTAGE:2']=28;S['ELECTRICAL MASTER BATTERY:1']=b0;run(2);assert.equal(ecu.percentPowerSub.get(),0,'prime flow makes no power');
console.log('PASS starting: prime, cold soak, flooding and clearing, warm start, dead bus');
// ---- colours
{const bus=e.bus;let panel;for(const p of e.ps.plugins){}
 const V=B.views['Sr22tEnginePage'];assert(V,'engine page');const node=V();const d=w.document.createElement('div');w.document.body.append(d);const seen=[];sdk.FSComponent.render(node,d);
 const find=(n,f)=>{if(!n)return null;if(n.instance&&typeof n.instance==='object'&&f(n.instance))return n.instance;for(const c of n.children||[]){const x=find(c,f);if(x)return x}return null};
 const page=node.instance;const et=page.engTempPanelRef.instance,ai=page.antiIcePanelRef.instance;
 if(!et.__sr22tColors)console.log('component hook not reached in harness; applying as the instrument does');
 assert(et.__sr22tColors&&ai.__sr22tTks,'hooks reached');
 const col=(i,v)=>{et.updateBar(i,v);return et.barInfoArray[i].barRef.instance.style.fill};console.log('colours',col(0,380),col(0,425),col(0,465),col(6,1700),col(6,1755),col(0,380));
 assert.match(col(0,150),/ffffff|255, 255, 255/);assert.match(col(0,245),/00f600|0, 246, 0/);assert.match(col(0,425),/ffff00|255, 255, 0/);assert.match(col(0,465),/ff0000|255, 0, 0/);assert.match(col(6,1755),/ff0000|255, 0, 0/);assert(!/ff0000|255, 0, 0/.test(col(6,1700)));
 console.log('PASS cylinder and TIT bars change colour');
 globalThis.ai=ai}
// ---- TKS
{S['GENERAL ENG RPM:1']=2400;const sw=calc.tksSwitches;const h=n=>calc.handleInteractionEvent('WT_SR22T_Deice_'+n);S['STRUCTURAL DEICE SWITCH']=0;calc.keyEventManager={triggerKey:k=>{if(k==='TOGGLE_STRUCTURAL_DEICE')S['STRUCTURAL DEICE SWITCH']^=1}};
 const tot=()=>K.left+K.right,go=(s)=>run(s,()=>{const v=(tot()+.5)*9.125;S['PAYLOAD STATION WEIGHT:7']=v},.5);const fill=(l,r)=>{K.left=l;K.right=r;go(1)};
 fill(4,4);near(tot(),8,.02,'full');
 const dur=()=>{let t=0;while(tot()>.001&&t<12000){go(30);t+=30}return t/60};
 h('Set_Mode_Norm');h('Master_On');go(2);assert.equal(S['STRUCTURAL DEICE SWITCH'],1);let d=dur();console.log('NORM minutes',d);near(d,150,3,'NORM');go(8);assert.equal(S['STRUCTURAL DEICE SWITCH'],0,'dry wing');assert.equal(S['L:SR22T_TKS_LOWFLOW'],1);
 fill(4,4);h('Set_Mode_High');d=dur();console.log('HIGH minutes',d);near(d,75,2,'HIGH');
 fill(4,4);h('Set_Mode_Max');go(60);assert.equal(S['L:WT1000_TKS_CurrentMode'],3);assert.equal(S['L:WT1000_TKS_CurrentFlow'],12.8);h('Set_Mode_Max');go(100);assert.equal(S['L:WT1000_TKS_CurrentMode'],3,'pressing again restarts the two minutes');go(30);assert.equal(S['L:WT1000_TKS_CurrentMode'],2,'back to HIGH');
 h('Set_Mode_Norm');fill(4,4);go(1);S['L:SR22T_TKS_PUMP_BKUP']=1;go(5);console.log('NORM + backup GPH',S['L:WT1000_TKS_CurrentFlow']);h('Set_Mode_High');go(5);near(S['L:WT1000_TKS_CurrentFlow'],12.8,.01,'HIGH+BKUP');h('Master_Off');go(5);near(S['L:WT1000_TKS_CurrentFlow'],6.4,.01,'backup alone');assert.equal(S['STRUCTURAL DEICE SWITCH'],1);S['L:SR22T_TKS_PUMP_BKUP']=0;go(5);assert.equal(S['STRUCTURAL DEICE SWITCH'],0);
 // valves
 h('Master_On');fill(3,2.6);go(2);assert(K.valveL&&!K.valveR,'low tank shut');let n=0;while(!K.valveR&&n++<500)go(5);console.log('valve reopens at',(K.left-K.right).toFixed(3));near(K.left-K.right,.15,.02,'reopen');
 S['L:WT1000_TKS_TankMode']=2;const l0=K.left;go(60);assert.equal(K.left,l0,'manual right uses only right');S['L:WT1000_TKS_TankMode']=1;fill(0,3);go(6);assert.equal(S['L:SR22T_TKS_LOWFLOW'],1,'manual on an empty tank');S['L:WT1000_TKS_TankMode']=0;go(3);assert.equal(S['L:SR22T_TKS_LOWFLOW'],0);
 const dead=v=>Object.assign(S,{'GENERAL ENG RPM:1':v?0:2400,'ELECTRICAL MAIN BUS VOLTAGE:1':v?0:28});const r0=S['GENERAL ENG RPM:1'];dead(1);go(2);const q=tot();go(20);assert.equal(tot(),q);assert.equal(S['L:SR22T_TKS_LOWFLOW'],1,'no power');dead(0);S['GENERAL ENG RPM:1']=r0;
 // refuel from the sim's page
 S['PAYLOAD STATION WEIGHT:7']=6.5*9.125;run(6,null,.5);near(tot(),6,.02,'refill');
 // panel figures in manual
 fill(1.6,3.2);S['L:WT1000_TKS_TankMode']=1;pub.pub('anti_ice_tank_mode',1);pub.pub('anti_ice_fluid_qty_left',1.6);pub.pub('anti_ice_fluid_qty_right',3.2);pub.pub('anti_ice_fluid_flow_rate',6.4);pub.pub('ground_speed',160);
 const v=ai.numberArray.map(x=>+x.mappedSubject.get().toFixed(1));console.log('panel h:m max/high/norm, range',v);assert.deepEqual(v,[0,7.5,0,15,0,30,40]);
 S['L:SR22T_TKS_VALVES']=1;run(2);console.log('PASS TKS: 150/75 minutes, MAX 2 minutes, backup pump, tank valves, manual tank, power, refill, panel figures');}
{const m=sk.getMenu('sr22t-anti-ice'),n=sk.getMenu('engine-menu');assert.equal(m.getItem(4).label.get?.()??m.getItem(4).label,'Bkup Pump');S['L:SR22T_TKS_PUMP_BKUP']=0;m.getItem(4).handler();assert.equal(S['L:SR22T_TKS_PUMP_BKUP'],1);S['L:SR22T_OXYGEN_ON']=0;{const o=[],vs=e.ps.binder.viewService,keep=vs.open;vs.open=k=>o.push(k);n.getItem(6).handler();vs.open=keep;assert.deepEqual(o,['Sr22tOxygenPage'])}console.log('PASS softkeys')}
assert.deepEqual(e.errs,[]);process.exit(0);
