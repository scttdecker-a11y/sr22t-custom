// Alternator and battery amps, on the stock engine page
import {boot} from './boot3.mjs'; import assert from 'assert';
const B=await boot(true,e=>{Object.assign(e.sim,{'ELECTRICAL MAIN BUS VOLTAGE:1':28.3,'ELECTRICAL BATTERY VOLTAGE:1':25,'ELECTRICAL MAIN BUS VOLTAGE:2':28.3,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28.7,'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL MASTER BATTERY:1':1,'AVIONICS MASTER SWITCH':1,'GENERAL ENG RPM:1':1700,'ELECTRICAL GENALT BUS AMPS:1':44,'ELECTRICAL GENALT BUS AMPS:2':3});});
const {e,sdk}=B,S=e.sim,w=e.w,pub=e.bus.getPublisher();
const node=B.views['Sr22tEnginePage'](),d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(node,d);
const all=[];const walk=n=>{if(!n)return;if(n.instance&&typeof n.instance==='object')all.push(n.instance);for(const c of n.children||[])walk(c);if(n.root)walk(n.root)};walk(node);
const P=all.find(x=>x.__sr22tAmps);assert(P,'electrical panel hooked');
let clock=w.Date.now()+9000;w.Date.now=()=>clock;
const run=s=>{for(let i=0;i<s*5;i++){clock+=200;pub.pub('simTime',clock)}};
const read=()=>[P.alt1Subject.get(),P.alt2Subject.get(),P.batt1Subject.get()].map(Math.round);
const say=(n,s=6)=>{run(s);const r=read();console.log(n.padEnd(26),'ALT1',r[0],'ALT2',r[1],'BATT1',r[2]);return r};
const a=say('all off');assert(a[0]>=2&&a[1]>10&&a[2]===0);
let essPub;e.bus.getSubscriber().on('sr22_ess_bus_volts').handle(v=>essPub=v);const vread=()=>[P.m1BusSubject.get(),P.m2BusSubject.get(),essPub].map(x=>+x.toFixed(1));run(2);console.log('volts M1 M2 ESS',vread());assert.deepEqual(vread(),[28,28.8,28.1]);
const D=(x,y)=>x.map((v,i)=>v-y[i]);const near=(x,y)=>x.every((v,i)=>Math.abs(v-y[i])<=1);
const flip=(v,n)=>{S[v]=1;const r=say(n+' on');S[v]=0;assert.deepEqual(say(n+' off'),a,'returns exactly');return r};
let r=flip('PITOT HEAT SWITCH:1','pitot');assert(near(D(r,a),[0,3.6,0]));
r=flip('LIGHT NAV','nav');assert(near(D(r,a),[0,3.7,0]));
r=flip('LIGHT LANDING','landing');assert(near(D(r,a),[3.2,0,0]));
S['ELECTRICAL GENALT BUS AMPS:1']=2;S['ELECTRICAL GENALT BUS AMPS:2']=60;assert.deepEqual(say('sim split jumps'),a);
const alt=(i,on)=>{S['GENERAL ENG MASTER ALTERNATOR:'+i]=on;S['ELECTRICAL GENALT BUS AMPS:'+i]=on?10:0;S['ELECTRICAL GENALT BUS VOLTAGE:'+i]=on?28:0};
alt(2,0);r=say('ALT 2 off');console.log('  volts',vread());assert(vread()[0]===28&&vread()[1]===27.3);assert(near(r,[a[0]+a[1]-3.5,0,0]));
alt(2,1);alt(1,0);r=say('ALT 1 off');console.log('  volts',vread());assert(vread()[0]<26&&vread()[1]===28.8);assert(near(r,[0,a[1],-a[0]+3.5]));
alt(2,0);S['ELECTRICAL MAIN BUS VOLTAGE:1']=24;r=say('both off',60);console.log('  volts',vread());assert(r[0]===0&&r[1]===0&&r[2]<-10);
alt(1,1);alt(2,1);S['ELECTRICAL MAIN BUS VOLTAGE:1']=28.3;r=say('back on, charging',4);assert(r[2]>0&&r[0]>a[0]);r=say('30 minutes later',1800);assert(near(r,a));
// readings that cannot be right do not black out the airplane
const M=w.__sr22tElectrical;S['ELECTRICAL GENALT BUS VOLTAGE:1']=S['ELECTRICAL GENALT BUS VOLTAGE:2']=S['ELECTRICAL GENALT BUS AMPS:1']=S['ELECTRICAL GENALT BUS AMPS:2']=0;S['ELECTRICAL MASTER BATTERY:1']=0;run(5);assert(M.alive1&&M.powered('COM 2'),'alternator readings missing in flight');
S['GENERAL ENG RPM:1']=0;S['ELECTRICAL MAIN BUS VOLTAGE:1']=24.2;run(5);assert(M.powered('COM 2')&&M.batt1<0,'battery switch reading missing');
S['ELECTRICAL MAIN BUS VOLTAGE:1']=0;S['ELECTRICAL MAIN BUS VOLTAGE:2']=0;r=say('master off');assert(r.every(x=>x===0||Object.is(x,-0))&&!M.powered('COM 2'));
assert.deepEqual(e.errs,[]);console.log('PASS alternator and battery amps, alternator failures, safeguards');process.exit(0);
