import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
// A simulated airplane: circuits on the stock buses. Bus and breaker look-ups read 0 from the avionics, as in the simulator.
const conn={1:[3,4,5,7,8,9,12,44,45,29,42,30,33],2:[13,14,17,18,19,20,21,43,37,40],3:[27,41,28,38,39],4:[25,26,34,36]};const pulled=new Set();let keys=[];const stuck=new Set();
const feeds=c=>Object.keys(conn).filter(n=>conn[n].includes(c));
const pre=e=>{const G=e.w.SimVar.GetSimVarValue;Object.assign(e.sim,{'ELECTRICAL MAIN BUS VOLTAGE:1':28.3,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28.7,'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL MASTER BATTERY:1':1,'ELECTRICAL MASTER BATTERY:2':1,'AVIONICS MASTER SWITCH':1,'GENERAL ENG RPM:1':2400});
 e.w.SimVar.GetSimVarValue=(n,u)=>{const m=/^CIRCUIT ON:(\d+)/.exec(n);if(m){const c=+m[1];return stuck.has(c)||feeds(c).some(n=>!pulled.has(n+':'+c))?1:0}return G(n,u)};
 e.w.msfssdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey(){},triggerKey:(k,b,x,y)=>{if(k.startsWith('ELECTRICAL'))keys.push([k,x,y]);if(k==='ELECTRICAL_CIRCUIT_BREAKER_TOGGLE'&&conn[x]?.includes(y)){const id=x+':'+y;pulled.has(id)?pulled.delete(id):pulled.add(id)}return Promise.resolve()}})};
const B=await boot(true,pre);const {e,sk,views,g,sdk}=B;const S=e.sim,E=g.FmsHEvent,pub=e.bus.getPublisher();
assert.deepEqual(e.errs,[]);
const vs=e.ps.binder.viewService;const opened=[];vs.open=k=>{opened.push(k)};vs.clearPageHistory=()=>{};
const mount=k=>{const v=views[k]();const d=e.w.document.createElement('div');e.w.document.body.append(d);sdk.FSComponent.render(v,d);v.instance.onViewOpened();return [v.instance,d]};
const em=sk.getMenu('engine-menu');assert.equal(em.getItem(7).label.get(),'Fuel');assert.equal(em.getItem(8).label.get(),'Breakers');em.getItem(7).handler();em.getItem(8).handler();assert.deepEqual(opened,['Sr22tFuelMgmtPage','Sr22tBreakerPage']);
const [bp,bd]=mount('Sr22tBreakerPage');
const all=[...bd.querySelectorAll('.sr22t-cb')];assert.equal(all.length,50);
const txt=()=>bd.querySelector('.sr22t-foot b').textContent;const idx=n=>all.findIndex(x=>x.textContent.replace(/^[\d.]+(?=[A-Z])/,'').replace(/^512V/,'12V')===n);
let now=e.w.Date.now(),sim=0;e.w.Date.now=()=>now;const go=n=>{bp.sel=all.findIndex(x=>x.querySelector('span').textContent===n);assert(bp.sel>=0,n);bp.draw()};
const run=s=>{for(let i=0;i<s*5;i++){now+=200;sim+=200;pub.pub('simTime',sim)}};const M=e.w.__sr22tElectrical,off=()=>[...pulled].map(x=>+x.split(':')[1]).sort((a,b)=>a-b);
await wait(50);run(20);assert.equal(keys.length,0,'nothing is switched while everything is powered');
const pull=(n,s=15)=>{go(n);bp.processHEvent(E.ENT);run(s)};
bp.processHEvent(E.UPPER_PUSH);bp.sel=0;bp.processHEvent(E.UPPER_INC);bp.processHEvent(E.UPPER_INC);assert.equal(bp.sel,2);bp.processHEvent(E.LOWER_INC);assert(bd.querySelector('.sel'));bp.processHEvent(E.LOWER_DEC);
pull('COM 1');assert.deepEqual(off(),[28]);assert.equal(txt(),'COM 1 pulled');pull('COM 1');assert.deepEqual(off(),[]);
pull('PFD A');assert.deepEqual(off(),[],'one feed of two leaves the unit alive');assert(/PFD B still feeds/.test(txt()));pull('PFD B');assert.deepEqual(off(),[39]);pull('PFD A');assert.deepEqual(off(),[]);pull('PFD B');
pull('AVIONICS',40);assert.deepEqual(off(),[25,26,34,36]);assert.equal(M.busV['AVIONICS BUS'],0);pull('XPONDER');pull('AVIONICS',40);assert.deepEqual(off(),[25],'XPONDER stays out');pull('XPONDER');assert.deepEqual(off(),[]);
pull('MFD A');go('MFD B');bp.processHEvent(E.ENT);assert(/would turn this page off/.test(txt()));run(10);assert.deepEqual(off(),[]);pull('MFD A');
stuck.add(5);pull('FLAPS',30);assert(bd.querySelector('.fail'),'a circuit that stays on is shown');stuck.clear();pull('FLAPS');
const shotDraw=()=>bd.querySelector('.sr22t-page').outerHTML;Object.assign(S,{'LIGHT NAV':1,'LIGHT STROBE':1,'AUTOPILOT MASTER':1,'PITOT HEAT SWITCH:1':1,'LIGHT LANDING':1});run(3);bp.draw();const shot=shotDraw();console.log(bd.querySelector('.sr22t-foot').textContent.slice(0,120));
assert(/NON-ESSENTIAL28\.8V \d/.test(bd.textContent)&&/PITOT HEAT3\.6/.test(bd.textContent));
// ALT 2, then ESSENTIAL POWER and BAT 2: essential bus 1 goes dead and its equipment really goes off
pull('ALT 2');assert(M.alt2===0&&M.m2===27.3);pull('ALT 2');pull('ESSENTIAL POWER');assert.deepEqual(off(),[]);pull('BAT 2',40);assert.deepEqual(off(),[27,28,41],'radio and GPS 1 off; displays and attitude have a second feed');
// both alternators and the switch-off: Sim Power turns the bus effects off
const cb=sk.getMenu('sr22t-breakers');cb.getItem(3).handler();run(30);assert.deepEqual(off(),[],'Sim Power gives the equipment back');cb.getItem(3).handler();
cb.getItem(5).handler();run(30);assert.deepEqual(off(),[]);
cb.getItem(2).handler();run(3);assert(M.busA['A/C BUS 1']>10);cb.getItem(2).handler();
// battery off with the engine stopped, then on again
Object.assign(S,{'GENERAL ENG RPM:1':0,'ELECTRICAL GENALT BUS VOLTAGE:1':0,'ELECTRICAL GENALT BUS VOLTAGE:2':0,'ELECTRICAL MAIN BUS VOLTAGE:1':0,'ELECTRICAL MASTER BATTERY:1':0});run(120);assert(!off().includes(39)&&off().includes(30),'BAT 2 alone runs the essential equipment');
Object.assign(S,{'ELECTRICAL MASTER BATTERY:1':1,'ELECTRICAL MAIN BUS VOLTAGE:1':24});run(120);assert.deepEqual(off(),[]);
Object.assign(S,{'GENERAL ENG RPM:1':2400,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28.7});run(5);
console.log('PASS breakers: 50 positions, loads on the page, dual feeds, dead buses, MFD lock-out, stuck circuits, Sim Power, battery off and on; key events',keys.length);
// fuel
let clock=now;e.w.Date.now=()=>clock;const fp=views['Sr22tFuelMgmtPage'];const [f,fd]=mount('Sr22tFuelMgmtPage');const p0=clock;
Object.assign(S,{'FUEL LEFT QUANTITY':38,'FUEL RIGHT QUANTITY':38,'L:WT1000_Fuel_GalRemaining':76,'L:WT1000_Fuel_GalBurned':16,'ENG FUEL FLOW GPH:1':17.5,'GROUND VELOCITY':200});pub.pub('lnavdata_destination_distance',300);
const burn=(tank,sec)=>{for(let i=0;i<sec;i++){clock+=1000;const u=17.5/3600;S['FUEL '+tank+' QUANTITY']-=u;S['L:WT1000_Fuel_GalRemaining']-=u;pub.pub('simTime',clock-p0)}};
const T=()=>fd.textContent.replace(/\s+/g,' ');burn('LEFT',1800);assert(/TankLEFT/.test(T())&&/Time on tank0:(29|30)/.test(T()),T());assert(/Imbalance \(max 10\)8.8 GAL/.test(T())&&/Switch to RIGHT/.test(T())&&/FUEL IMBALANCE(?! OVER)/.test(T()));
const fshot=fd.querySelector('.sr22t-page').outerHTML;burn('LEFT',600);assert(/OVER 10 GAL/.test(T()));burn('RIGHT',300);assert(/TankRIGHT/.test(T())&&/Correcting: feeding from RIGHT/.test(T()));assert(/Fuel at destination(\d+\.\d) GAL/.test(T()));
const want=S['L:WT1000_Fuel_GalRemaining']-300/200*17.5;assert(Math.abs(+/Fuel at destination(\d+\.\d) GAL/.exec(T())[1]-want)<.2);
let adj;e.bus.getSubscriber().on('fuel_adjustment').handle(v=>adj=v);S['L:WT1000_Fuel_GalRemaining']=90;sk.getMenu('sr22t-fuel-mgmt').getItem(4).handler();assert(Math.abs(adj.amount-(S['FUEL LEFT QUANTITY']+S['FUEL RIGHT QUANTITY']))<.06&&adj.direction==='set');
console.log('PASS fuel page: tank in use, timer, imbalance steps at 8 and 10, fuel at destination, sync');
const style=[...e.w.document.head.querySelectorAll('style')].map(x=>x.textContent).join('\n');fs.writeFileSync('/tmp/pages.json',JSON.stringify({shot,fshot,style}));
assert.deepEqual(e.errs,[]);process.exit(0)
