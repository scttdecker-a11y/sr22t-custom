// MFD: TIT/EGT, cylinder colours, fuel pump, prime, TKS on the real SR22T plugins
import {boot} from './boot3.mjs'; import {wait,load} from './lib.mjs'; import assert from 'assert';
const B=await boot(true,e=>{e.w.GameState={ingame:3,briefing:2,loading:1,mainmenu:0};Object.assign(e.sim,{'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28,'PAYLOAD STATION WEIGHT:7':8.5*9.125,'AMBIENT TEMPERATURE':59,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28,'AMBIENT PRESSURE':14.7,'RECIP ENG CYLINDER HEAD TEMPERATURE:1':59,'ENG CYLINDER HEAD TEMPERATURE:1':59})});
const {e,sk,sdk,g}=B,S=e.sim,w=e.w,pub=e.bus.getPublisher();const near=(a,b,t,m)=>assert(Math.abs(a-b)<=t,`${m}: ${a} expected ${b} +/- ${t}`);
const plug=f=>e.ps.plugins.find(p=>p[f]);const ecu=plug('ecu').ecu,calc=plug('antiIceCalculator').antiIceCalculator;
let clock=w.Date.now()+5000;const realNow=w.Date.now;const run=(sec,f,step=.1)=>{for(let i=0;i<sec/step;i++){clock+=step*1000;w.Date.now=()=>clock;f&&f();pub.pub('simTime',clock);pub.pub('simTimeHiFreq',clock);ecu.previousTimestamp<clock&&ecu.update(clock)}w.Date.now=realNow};
run(1);const P=w.__sr22tPump,K=w.__sr22tTks;assert(P&&K);assert.equal(e.errs.length,0,e.errs.join('\n'));
assert(ecu.__sr22tTable,'engine computer attached');
// Fuel flow with the pump, with a stand-in for the simulator's engine: flow = air x (0.049 at 21% mixture, 0.1045 at 100%)
const c=.487;let sim=(map,lever,air,secs,alt=8000)=>{ecu.inputMixture.set(Math.round(lever*16384));Object.assign(S,{'GENERAL ENG COMBUSTION:1':1,'GENERAL ENG RPM:1':2500,'RECIP ENG MANIFOLD PRESSURE:1':map,'AMBIENT TEMPERATURE':40,'PRESSURE ALTITUDE':alt,'AMBIENT PRESSURE':10.9});let ff=S['ENG FUEL FLOW GPH:1']||15;for(let i=0;i<secs*2;i++){const L=Math.min(ecu.mixtureMaxTable.get(map)*lever,1);S['ENG FUEL FLOW GPH:1']=air*(L+c);run(.5)}return S['ENG FUEL FLOW GPH:1']+(S['L:SR22T_FF_EXTRA']||0)};
P.fuelF=40;const SW='GENERAL ENG FUEL PUMP SWITCH EX1:1';
for(const [n,map,lever,air] of [['leaned cruise 30 in',30,.5,17.6],['leaned cruise 24 in',24,.45,15],['rich cruise 30 in',30,1,20],['takeoff 36 in, full rich',36,1,25.4],['36 in, lever 95%',36,.95,25.4],['idle',12,1,2.6]]){
 S[SW]=0;const a=sim(map,lever,air,20);S[SW]=2;const b=sim(map,lever,air,20);S[SW]=1;const p=sim(map,lever,air,20);S[SW]=0;const z=sim(map,lever,air,20);
 console.log(n.padEnd(26),'OFF',a.toFixed(1),'BOOST',b.toFixed(1),'PRIME',p.toFixed(1),'OFF',z.toFixed(1));
 assert(Math.abs(z-a)<.05);if(a>12)assert(Math.abs(b-a-1)<.12,'one more GPH');else assert(b>a&&b-a<.6);assert(Math.abs(p-b)<.05,'PRIME is locked out to BOOST');}
S[SW]=1;const hi=sim(30,.5,17.6,20,20000);S[SW]=0;const off=sim(30,.5,17.6,20,8000);console.log('HIGH BOOST at 20,000 ft: +',(hi-off).toFixed(1));assert(hi-off>3&&hi-off<5);
console.log('PASS pump flow in cruise');process.exit(0);
