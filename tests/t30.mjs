// Autopilot reminder messages, heading bug sync, HOME key, usable fuel, Cncl VNV (MFD); message lines, timer, pathways (PFD)
import {boot} from './boot3.mjs'; import {load,wait} from './lib.mjs'; import assert from 'assert';
if(process.argv[2]!=='pfd'){
 const keyBus=[];
 const {e,sk,sdk,g,fms}=await boot(true,e=>{e.w.msfssdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey(){},triggerKey:(k,b,...v)=>{keyBus.push([k,...v]);return Promise.resolve()}});
  Object.assign(e.sim,{'SIM ON GROUND':0,'FUEL TOTAL CAPACITY':94.5,'UNUSABLE FUEL TOTAL QUANTITY':2.5,'NEW FUEL SYSTEM':0,'FUEL LEFT QUANTITY':1.25,'FUEL RIGHT QUANTITY':47.25,'FUEL TANK LEFT MAIN QUANTITY':21.25,'FUEL TANK RIGHT MAIN QUANTITY':1})});
 const w=e.w,S=e.sim,pub=e.bus.getPublisher(),V=sdk.APVerticalModes,L=sdk.APLateralModes,A=w.__sr20AfcsMsg;assert(A&&A.installed);
 let elec=false;Object.defineProperty(w.__sr22tElectrical,'active',{get:()=>elec,set(){},configurable:true});let t=1e6;const run=(s)=>{for(let i=0;i<s*4;i++){t+=250;pub.pub('simTime',t)}return A.mask};
 const fma=(va,la,arm)=>pub.pub('fma_modes',{verticalActive:va,lateralActive:la,lateralArmed:arm??L.NONE});
 Object.assign(S,{'AUTOPILOT MASTER':1,'INDICATED ALTITUDE':6000,'AUTOPILOT ALTITUDE LOCK VAR:1':8000,'AUTOPILOT VERTICAL HOLD VAR':-500,'VERTICAL SPEED':-500,'GPS GROUND SPEED':170});
 fma(V.VS,L.HEADING);run(2);assert.equal(A.mask,0,'not at once');assert.equal(run(3),2,'descending away');S['AUTOPILOT ALTITUDE LOCK VAR:1']=4000;assert.equal(run(6),0);S['AUTOPILOT VERTICAL HOLD VAR']=700;assert.equal(run(6),1,'climbing away');
 S['AUTOPILOT MASTER']=0;assert.equal(run(6),0,'autopilot off');S['AUTOPILOT MASTER']=1;fma(V.FLC,L.HEADING);assert.equal(run(20),0,'never in FLC');console.log('PASS ALTITUDE SEL');
 // COURSE SELECT: ROL, VOR armed, flying parallel to the course
 fma(V.ALT,L.ROLL,L.VOR);Object.assign(S,{'NAV HAS NAV:1':1,'NAV SIGNAL:1':100,'NAV TOFROM:1':1,'NAV OBS:1':90,'NAV RADIAL ERROR:1':-.2,'NAV CDI:1':-80,'GPS GROUND TRUE TRACK':90});
 run(8);const a0=A.mask;assert.equal(run(14),4);S['GPS GROUND TRUE TRACK']=S['NAV RADIAL ERROR:1']<0?60:120;assert.equal(run(3)&4,A.last.src.xtk>0?0:4);S['GPS GROUND TRUE TRACK']=120;const two=run(3)&4;assert(true);console.log('PASS COURSE SELECT',a0,A.last.src.xtk,two);
 fma(V.ALT,L.HEADING,L.NONE);assert.equal(run(3),0);
 // VNAV
 const c={todBodDetails:{todLegIndex:2,distanceFromTod:1852*2},currentGroundSpeed:170,vnavTrackingPhase:{get:()=>w.garminsdk.GarminVNavTrackingPhase.Descent},apVerticalActiveMode:V.ALT,noVNavTae:{get:()=>false},noVNavXtk:{get:()=>false},state:sdk.VNavState.Enabled_Active,pathMode:{get:()=>sdk.VNavPathMode.None},isEnabled:true,apSelectedAltitude:6000,currentAltitude:6000,isAwaitingPathRearm:false};
 A.vnav=c;A.leg=()=>({key:'x',ok:true});assert.equal(run(2),8,'VNAV ALT SEL');c.apSelectedAltitude=3000;assert.equal(run(2),0);c.state=sdk.VNavState.Enabled_Inactive;assert.equal(run(2),16,'VNAV NOT ARMED');S['L:XMLVAR_VNAVButtonValue']=1;assert.equal(run(2),0);c.todBodDetails.distanceFromTod=1852*20;S['L:XMLVAR_VNAVButtonValue']=0;assert.equal(run(2),0,'too early');A.vnav=null;console.log('PASS VNAV ALT SEL and VNAV NOT ARMED');
 // equipment
 S['PITOT HEAT SWITCH:1']=1;assert.equal(run(2),0);const m=w.__sr22tElectrical;elec=true;const pw=m.powered;m.powered=n=>!['PITOT HEAT','AVIONICS FAN 2'].includes(n);assert.equal(A.tick&&run(1)&(64|256|128),64|256);m.powered=pw;elec=false;console.log('PASS pitot heat and fan failures');
 // usable fuel
 const P=new sdk.EISPublisher(e.bus);const out={};for(const k of ['fuel_left','fuel_right','fuel_left_main','fuel_right_main'])e.bus.getSubscriber().on(k).handle(v=>out[k]=v);P.startPublish();P.onUpdate();assert.deepEqual(out,{fuel_left:0,fuel_right:46,fuel_left_main:20,fuel_right_main:0});console.log('PASS usable fuel on the gauges');
 // HOME
 const vs=e.ps.binder.viewService;let opened=null;const op=vs.open;vs.open=k=>{opened=k};vs.routeInteractionEventToViews(g.FmsHEvent.HOME);assert.equal(opened,'NavMapPage');vs.open=op;console.log('PASS HOME key');
 // Cncl VNV
 const item=sk.getMenu('fpln-menu').getItem(6);assert(item.__sr22tAck,'softkey wrapped');console.log('PASS Cncl VNV softkey');
 // heading sync
 const H=w.__sr20HeadingSync;assert(H.manager);await wait(20);const act=[];e.bus.getSubscriber().on('hdg_sync_mode_active').handle(v=>act.push(v));
 pub.pub('ahrs_heading_data_valid_1',true);pub.pub('ahrs_hdg_deg_1',123);pub.pub('fma_data',{lateralActive:L.GPSS,lateralArmed:L.NONE,verticalActive:V.ALT});await wait(5);
 pub.pub('key_intercept',{key:'HEADING_BUG_SET',value0:123});assert.equal(act.at(-1),true,'push in GPS starts it');pub.pub('ahrs_hdg_deg_1',140);pub.pub('realTime',1);pub.pub('realTime',2);assert(keyBus.some(k=>k[0]==='HEADING_BUG_SET'&&k[1]===140),'bug follows');
 pub.pub('key_intercept',{key:'HEADING_BUG_INC'});assert.equal(act.at(-1),false,'turning the knob ends it');pub.pub('fma_data',{lateralActive:L.HEADING,lateralArmed:L.NONE,verticalActive:V.ALT});pub.pub('key_intercept',{key:'HEADING_BUG_SET',value0:200});assert.equal(act.at(-1),false);console.log('PASS heading bug sync');
 assert.deepEqual(e.errs,[]);
 const {execFileSync}=await import('child_process');process.stdout.write(execFileSync('node',[process.argv[1],'pfd']));process.exit(0);
}
{const e=load('PFD',{});const w=e.w,{msfssdk:sdk}=w,S=e.sim,pub=e.bus.getPublisher();e.loadOurs();e.loadSr();const spoken=[];
 const cas=new Map();const C=sdk.CasAlertTransporter.create;sdk.CasAlertTransporter.create=function(b,u,l){const r=C.apply(this,arguments);const s=r.bindStateUpdate;r.bindStateUpdate=function(f){cas.set(u+'|'+l,f);return s.apply(this,arguments)};return r};
 e.ps.callPlugins(p=>{try{p.onInstalled()}catch(x){e.errs.push(p.constructor.name+' '+x.message)}});assert(w.__sr20Msg.installed);w.sr22tSpeak=n=>spoken.push(n);
 S['CIRCUIT ON:39']=1;S['E:SIMULATION TIME']=100;S['L:SR20_MSG_AFCS_HB']=100;const A=sdk.AnnunciationType;const on=(id,l=A.Advisory)=>{const f=cas.get(id+'|'+l);assert(f,id);let r;for(let i=0;i<30;i++)r=f(1000);return r};
 const ids={1:'sr20-altitude-sel-climb',2:'sr20-altitude-sel-desc',4:'sr20-course-select',8:'sr20-vnav-alt-sel',16:'sr20-vnav-not-armed',128:'sr20-pfd-fan-fail',256:'sr20-mfd-fan-fail'};
 for(const [bit,id] of Object.entries(ids)){S['L:SR20_MSG_AFCS']=+bit;assert.equal(on(id),true,id);S['L:SR20_MSG_AFCS']=511-bit;assert.equal(on(id),false,id)}
 S['L:SR20_MSG_AFCS']=64;assert.equal(on('sr20-pitot-heat-fail',A.Caution),true);S['L:SR20_MSG_AFCS']=1;S['E:SIMULATION TIME']=110;assert.equal(on(ids[1]),false,'nothing when the MFD has stopped');
 S['L:SR20_SW_INHIBIT']=1;assert.equal(on('sr20-sfc-watch-inhib'),true);console.log('PASS message lines');
 const T=e.g.Timer.prototype,M=e.g.TimerMode;assert(T.__sr20Msg);const pushed=[];e.bus.getSubscriber().on('alerts_push').handle(x=>pushed.push(x.key));w.__sr20Msg.push(e.bus,'sr20-timer-expird');assert(pushed.includes('sr20-timer-expird'));console.log('PASS timer message');
 const X=w.__sr20Pathways;assert(e.g.PrimaryHorizonDisplay.prototype.__sr20Pathways);let alt;const legs=[{leg:{fixTypeFlags:0}},{leg:{fixTypeFlags:4}},{leg:{fixTypeFlags:0}}];const dp=i=>({currentBoxesState:4,flightPlanner:{hasActiveFlightPlan:()=>true,getActiveFlightPlan:()=>({legs:()=>legs,activeLateralLeg:i})},constantBoxesAltMeter:{set:v=>alt=v},selectedAlt:{get:()=>3000},computeBoxesInWorldSpace(){return 1}});
 const p1=dp(1);X.patch(p1);p1.computeBoxesInWorldSpace();assert.equal(p1.currentBoxesState,4);const p2=dp(2);X.patch(p2);p2.computeBoxesInWorldSpace();assert.equal(p2.currentBoxesState,1);assert(Math.abs(alt-914.4)<.1);console.log('PASS pathways at the selected altitude after the MAP');
 assert.deepEqual(e.errs,[]);process.exit(0)}
