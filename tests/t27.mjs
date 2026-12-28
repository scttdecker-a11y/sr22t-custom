// Fuel and TKS carry over between flights
import {boot} from './boot3.mjs'; import assert from 'assert'; import fs from 'fs';
const mode=process.argv[2];
if(!mode){const s=fs.readFileSync('/home/claude/sr22t-custom/src/38-sr22t-fuel-page.js','utf8'),i=s.indexOf('    function splitFuel'),split=new Function('const FUEL_TANK_GAL=46;'+s.slice(i,s.indexOf('    /** Puts the entered fuel'))+';return splitFuel')();
for(const [t,q,w] of [[60,[40,10],[40,20]],[60,[20,20],[30,30]],[92,[44,3],[46,46]],[80,[10,44],[36,44]],[30,[40,20],[15,15]],[200,[10,10],[46,46]],[0,[10,10],[0,0]]])assert.deepEqual(split(t,q),w,'fuel truck '+t+' '+q);
const {execFileSync}=await import('child_process');for(const m of ['first','parked','fights','refused','runway','air','bad','engine']){process.stdout.write(execFileSync('node',[process.argv[1],m]).toString().split('\n').filter(x=>/^ok/.test(x)).join('\n')+'\n')}console.log('PASS fuel and TKS carry over: first use, parked, sim resets, runway, air, bad data, added fuel');process.exit(0)}
const store={},K='SR22T_CUSTOM_FLUIDS';const saved={l:31.2,r:22.4,tl:2.1,tr:1.6,comp:53.9};
if(mode!=='first')store[K]=mode==='bad'?'{"l":"x","r":900}':JSON.stringify(saved);
const {e,sk,views,sdk}=await boot(true,e=>{e.w.GetDataStorage=()=>({});e.w.GetStoredData=k=>store[k]??'';e.w.SetStoredData=(k,v)=>{store[k]=v};
 Object.assign(e.sim,{'SIM ON GROUND':mode==='air'?0:1,'GENERAL ENG COMBUSTION:1':['runway','air'].includes(mode)?1:0,'GENERAL ENG RPM:1':['runway','air'].includes(mode)?2300:0,'FUEL TOTAL CAPACITY':94.5,'FUEL TOTAL QUANTITY':70,'FUEL TANK LEFT MAIN QUANTITY':35,'FUEL TANK RIGHT MAIN QUANTITY':35,'FUEL LEFT QUANTITY':35,'FUEL RIGHT QUANTITY':35,'L:WT1000_Fuel_GalRemaining':70,'PAYLOAD STATION WEIGHT:7':.5*9.125,'ELECTRICAL MAIN BUS VOLTAGE:1':24,'ELECTRICAL MASTER BATTERY:1':1})});
const S=e.sim,w=e.w,pub=e.bus.getPublisher(),F=w.__sr22tFluids,T=w.__sr22tTks;assert(F&&T);e.bus.getSubscriber().on('fuel_adjustment').handle(a=>{S['L:WT1000_Fuel_GalRemaining']=a.amount});
let clock=w.Date.now()+5000;w.Date.now=()=>clock;const run=(s,f)=>{for(let i=0;i<s*2;i++){clock+=500;f&&f(i/2);pub.pub('simTime',clock)}};const q=()=>[S['FUEL TANK LEFT MAIN QUANTITY'],S['FUEL TANK RIGHT MAIN QUANTITY']];const near=(a,b)=>assert(Math.abs(a-b)<.02,a+' vs '+b);
const reset=()=>{S['FUEL TANK LEFT MAIN QUANTITY']=S['FUEL TANK RIGHT MAIN QUANTITY']=35};
if(mode==='first'){run(40);assert.deepEqual(q(),[35,35]);assert.equal(JSON.parse(store[K]).l,35);S['FUEL TANK LEFT MAIN QUANTITY']=20;S['GENERAL ENG COMBUSTION:1']=1;S['GENERAL ENG RPM:1']=2400;run(5);S['GENERAL ENG COMBUSTION:1']=0;S['GENERAL ENG RPM:1']=0;S['GROUND VELOCITY']=0;run(1);assert.equal(JSON.parse(store[K]).l,20,'saved at shutdown')}
if(mode==='parked'){run(5);assert.deepEqual(q(),[35,35]);assert.equal(store[K],JSON.stringify(saved),'nothing is overwritten first');run(20);assert.deepEqual(q(),[31.2,22.4]);near(T.left,2.1);near(T.right,1.6);near(S['PAYLOAD STATION WEIGHT:7']/9.125-.5,3.7);near(S['L:WT1000_Fuel_GalRemaining'],53.9);
 run(30);near(T.left,2.1);const vs=e.ps.binder.viewService;vs.open=()=>{};vs.clearPageHistory=()=>{};const v=views['Sr22tFuelMgmtPage'](),d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(v,d);v.instance.onViewOpened();assert(/restored from last flight/.test(d.textContent));const u=sk.getMenu('sr22t-fuel-mgmt').getItem(8);assert.equal(u.disabled.get(),false);
 // fuel truck: 80 gallons, neither side is drained
 S['FUEL TANK LEFT MAIN QUANTITY']=44;S['FUEL TANK RIGHT MAIN QUANTITY']=10;run(1);reset();S['FUEL TANK LEFT MAIN QUANTITY']=31.2;S['FUEL TANK RIGHT MAIN QUANTITY']=22.4;u.handler();run(2);assert.deepEqual(q(),[35,35]);near(T.left+T.right,0);near(S['L:WT1000_Fuel_GalRemaining'],70);assert(/simulator/.test(d.textContent));assert.equal(u.disabled.get(),true);
 fs.writeFileSync('/tmp/keep.html',d.innerHTML)}
if(mode==='fights'){run(12);assert.deepEqual(q(),[31.2,22.4]);run(1);reset();run(12);assert.deepEqual(q(),[31.2,22.4],'put back after the simulator reset it');near(S['L:WT1000_Fuel_GalRemaining'],53.9)}
if(mode==='refused'){run(60,()=>reset());assert.deepEqual(q(),[35,35]);assert(/kept its own/.test(F.note));near(S['L:WT1000_Fuel_GalRemaining'],70)}
if(mode==='runway'||mode==='air'){run(60);assert.deepEqual(q(),[35,35]);assert.equal(F.restored,false);assert.equal(JSON.parse(store[K]).l,35)}
if(mode==='bad'){run(60);assert.deepEqual(q(),[35,35]);assert.equal(JSON.parse(store[K]).l,35)}
if(mode==='engine'){run(12);S['FUEL TANK LEFT MAIN QUANTITY']=46;S['FUEL TANK RIGHT MAIN QUANTITY']=46;run(12);assert.deepEqual(q(),[46,46],'fuel the pilot adds stays');assert.equal(S['FUEL TANK LEFT MAIN QUANTITY'],46)}
assert.deepEqual(e.errs,[]);console.log('ok',mode);process.exit(0);
