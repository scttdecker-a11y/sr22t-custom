// Flight notes of December 29: COM kHz knob, start-up flow into fuel and W&B, leaving the fuel page, backup pump switch, PRIME on the gauge, takeoff pitch
import {boot} from './boot3.mjs'; import {load,wait} from './lib.mjs'; import {rig} from './t7.mjs'; import assert from 'assert';
// ---- a simulator radio that behaves like the reported one: the kHz command does nothing on an invalid standby
async function radio(ours,khz,spacing=0){
 const e=load('PFD');const {msfssdk:sdk}=e.w,S=e.sim;e.w.document.body.innerHTML='<div class="attitude-bank"></div>';
 Object.assign(S,{'COM STANDBY FREQUENCY:1':khz/1000,'COM STANDBY FREQUENCY:2':121.5,'COM ACTIVE FREQUENCY:1':118.1,'COM ACTIVE FREQUENCY:2':118.1,'COM SPACING MODE:1':spacing,'COM SPACING MODE:2':spacing});
 if(ours){e.loadOurs();e.ps.callPlugins(p=>{p.onInstalled()})}
 const set=e.w.SimVar.SetSimVarValue;e.w.SimVar.SetSimVarValue=(n,u,v)=>{const m=/^K:COM(2?)_(?:STBY_RADIO_SET_HZ|RADIO_(WHOLE|FRACT)_(INC|DEC))$/.exec(n);if(m){const i=m[1]||'1',k=`COM STANDBY FREQUENCY:${i}`;let f=Math.round(S[k]*1000);
   if(!m[2])f=v/1000;else{const d=m[3]==='INC'?1:-1;if(m[2]==='WHOLE')f+=d*1000;else{const ok=spacing?[0,5,10,15]:[0];if(!ok.includes(f%25))return Promise.resolve();f+=d*(spacing?5:25)}}S[k]=f/1000;return Promise.resolve()}return set(n,u,v)};
 const inst=new sdk.NavComInstrument(e.bus,e.w.g1000nxipfd?.G1000Config??cfg(sdk),2,2,true);inst.comRadios[0].selected=true;
 const h=x=>inst.eventHandler('AS1000_PFD_COM_'+x);let c=Date.now();const pub=e.bus.getPublisher();const real=e.w.Date.now;let t=real();e.w.Date.now=()=>t;
 return{e,h,f:(i=1)=>Math.round(S[`COM STANDBY FREQUENCY:${i}`]*1000),adv:async s=>{for(let i=0;i<s;i++){t+=1000;c+=1000;pub.pub('simTime',c);await wait(1050)}},late:x=>t+=x,S,inst};
}
const cfg=sdk=>{const c=new sdk.NavComConfig();for(const d of ['PFD','MFD']){c.comWholeIncEvents.set(`AS1000_${d}_COM_Large_INC`,d);c.comWholeDecEvents.set(`AS1000_${d}_COM_Large_DEC`,d);c.comFractionIncEvents.set(`AS1000_${d}_COM_Small_INC`,d);c.comFractionDecEvents.set(`AS1000_${d}_COM_Small_DEC`,d)}return c};
{const r=await radio(false,127320);r.h('Small_INC');assert.equal(r.f(),127320,'stock: dead');r.h('Large_INC');assert.equal(r.f(),128320,'stock: MHz knob still works');console.log('reproduced: inner knob dead, outer works, on standby 127.320')}
{const r=await radio(true,127320);r.h('Small_INC');assert.equal(r.f(),127350);r.late(1000);r.h('Small_DEC');r.late(1000);r.h('Small_DEC');assert.equal(r.f(),127300);
 r.S['COM STANDBY FREQUENCY:1']=127.975;r.late(1000);r.h('Small_INC');assert.equal(r.f(),127000,'MHz stay');r.late(1000);r.h('Small_DEC');assert.equal(r.f(),127975);
 r.late(1000);const set=r.S['COM STANDBY FREQUENCY:1'];for(let i=0;i<4;i++){r.h('Small_DEC');const now=r.S['COM STANDBY FREQUENCY:1'];r.S['COM STANDBY FREQUENCY:1']=set;r.last=now}assert.equal(Math.round(r.last*1000),127875,'quick clicks add up before the simulator reports back');
 r.inst.comRadios[0].selected=false;r.inst.comRadios[1].selected=true;r.h('Small_INC');assert.equal(r.f(2),121525,'COM 2');
 const all=new Set();let k=118000;r.S['COM STANDBY FREQUENCY:2']=118;for(let i=0;i<40;i++){r.late(1000);r.h('Small_INC');all.add(r.f(2))}assert.equal(all.size,40);assert.deepEqual(r.e.errs,[]);console.log('PASS COM kHz knob, 25 kHz')}
{const r=await radio(true,118000,1);const seen=[];for(let i=0;i<200;i++){r.late(1000);r.h('Small_INC');seen.push(r.f())}assert.deepEqual(seen.slice(0,6),[118005,118010,118015,118025,118030,118035]);assert.equal(new Set(seen).size,160,'every 8.33 channel in the MHz');
 r.S['COM STANDBY FREQUENCY:1']=118.008333;r.late(1000);r.h('Small_INC');assert.equal(r.f(),118015);console.log('PASS COM kHz knob, 8.33 kHz')}
{const r=await radio(true,127320);await r.adv(4);assert.equal(r.f(),127325,'bad standby repaired by itself');r.S['COM STANDBY FREQUENCY:1']=135.155;await r.adv(4);assert.equal(r.f(),135155,'a real 8.33 channel is left alone');console.log('PASS invalid standby is repaired')}
// ---- MFD: start pages, then fuel, W&B, map
const B=await boot(true,e=>{Object.assign(e.sim,{'L:WT1000_Fuel_GalRemaining':70,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28,'FUEL TOTAL QUANTITY':70,'FUEL TOTAL CAPACITY':94.5,'FUEL TANK LEFT MAIN QUANTITY':35,'FUEL TANK RIGHT MAIN QUANTITY':35,'SIM ON GROUND':1,'PAYLOAD STATION WEIGHT:7':8.5*9.125,'AMBIENT PRESSURE':14.7})});
const {e,sk,sdk,g}=B,S=e.sim,w=e.w,pub=e.bus.getPublisher(),vs=e.ps.binder.viewService;let c=w.document.createElement('div');c.id='InstrumentsContainer';if(!w.document.getElementById('InstrumentsContainer'))w.document.body.append(c);
for(const p of ['x1','x2','y1','y2','x','y','width','height','cx','cy'])if(!(p in w.SVGElement.prototype))Object.defineProperty(w.SVGElement.prototype,p,{get(){return this['_'+p]??={baseVal:{value:0}}}});
class MapStub extends g.MFDUiPage{render(){return sdk.FSComponent.buildComponent('div',{ref:this.viewContainerRef})}}
vs.registerView('NavMapPage',()=>sdk.FSComponent.buildComponent(MapStub,{bus:e.bus,viewService:vs,menuSystem:sk}));
const H=h=>pub.pub('hEvent',h),at=()=>vs.activeViewKey.get(),SS=w.ScreenState;
const node=sdk.FSComponent.buildComponent(g.StartupLogo,{bus:e.bus,eventPrefix:'AS1000_MFD',onConfirmation:()=>{}});if(!node.instance.__sr22tStart)e.ps.callPlugins(p=>p.onComponentCreated?.(node.instance));const d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(node,d);
const st=(x,p)=>pub.pub('vc_screen_state',{current:x,previous:p});
const start=async()=>{st(SS.OFF);st(SS.INIT);st(SS.WAITING_VALIDATION);await wait(450);node.instance.handleHEvent('AS1000_MFD_ENT_Push');await wait(450);node.instance.handleHEvent('AS1000_MFD_ENT_Push');st(SS.ON,SS.WAITING_VALIDATION);await wait(900)};
await start();assert.equal(at(),'Sr22tFuelPage');const info=()=>vs.openPage.get().viewContainerRef.instance.querySelector('.sr22t-fuel-page-info').lastChild.textContent;assert.match(info(),/1 set the total  2 Load Tanks  3 ENT/);
H('AS1000_MFD_ENT_Push');assert.equal(at(),'Sr22tWeightBalancePage');H('AS1000_MFD_ENT_Push');assert.equal(at(),'NavMapPage','ENT confirms W&B and shows the map');
console.log('PASS start pages, fuel, weight and balance, map: ENT all the way');
vs.open('Sr22tFuelPage');sk.pushMenu('sr22t-fuel');H('AS1000_MFD_FMS_Upper_INC');H('AS1000_MFD_CLR');assert.equal(at(),'NavMapPage');assert.equal(sk.currentMenu,sk.getMenu('navmap-root'));vs.open('Sr22tFuelPage');sk.pushMenu('sr22t-fuel');assert.equal(vs.openPage.get().temporaryUsableFuel,70,'nothing saved');sk.currentMenu.getItem(11).handler();assert.equal(at(),'NavMapPage');
console.log('PASS CLR and Map leave the fuel page');
S['GENERAL ENG COMBUSTION:1']=1;await start();assert.equal(at(),'NavMapPage','engine running: no fuel page');S['GENERAL ENG COMBUSTION:1']=0;
H('WT_SR22T_Deice_Pump_Bkup_On');assert.equal(S['L:SR22T_TKS_PUMP_BKUP'],1);H('WT_SR22T_Deice_Pump_Bkup_Off');assert.equal(S['L:SR22T_TKS_PUMP_BKUP'],0);H('AS1000_MIDCom_Display_Backup');assert(!S['L:SR22T_TKS_PUMP_BKUP']);console.log('PASS backup pump signal');
// gauge total: the simulator's own flow is not added to the priming flow
{let shown=null;const P=new sdk.SimVarPublisher(new Map([['fuel_flow_1',{name:'ENG FUEL FLOW GPH:1',type:'gph'}]]),e.bus);P.startPublish();e.bus.getSubscriber().on('fuel_flow_1').handle(v=>shown=v);let k=w.Date.now()+9e4;const run=async s=>{for(let i=0;i<s*10;i++){k+=100;pub.pub('simTime',k);if(i%5===0)await wait(60)}};
 const ecu=e.ps.plugins.find(p=>p.ecu).ecu;ecu.inputMixture.set(16384);Object.assign(S,{'GENERAL ENG RPM:1':0,'GENERAL ENG FUEL PUMP SWITCH EX1:1':1,'GENERAL ENG THROTTLE LEVER POSITION:1':1,'RECIP ENG CYLINDER HEAD TEMPERATURE:1':50,'ELECTRICAL MASTER BATTERY:1':1,'ELECTRICAL MASTER BATTERY:2':1});
 for(const own of [0,8,35]){shown=null;S['ENG FUEL FLOW GPH:1']=own;await run(3);P.publish('fuel_flow_1',own);assert(Math.abs(shown-20)<.2,`PRIME with ${own} GPH from the simulator shows ${shown} extra ${S["L:SR22T_FF_EXTRA"]} state ${S["L:SR22T_FUEL_PUMP_STATE"]}`)}
 S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=0;S['ENG FUEL FLOW GPH:1']=0;await run(3);P.publish('fuel_flow_1',0);assert.equal(shown,0);console.log('PASS PRIME shows 20 GPH whatever the simulator adds')}
assert.deepEqual(e.errs.filter(x=>!/MFDPageSelect|Instance was null/.test(x)),[]);
{const pitch=async ours=>{const r=await rig(ours);r.push();r.ap.update();return r.ap.verticalModes.get(r.V.TO).targetPitchAngleFunc()};assert.equal(await pitch(true),7);assert.equal(await pitch(false),10);console.log('PASS takeoff bars at 7 degrees, stock 10')}
process.exit(0);
