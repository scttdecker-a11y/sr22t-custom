// Regression tests for the December 2026 audit: every defect it or the later review found must stay fixed (real simulator code throughout)
import {rig} from './t7.mjs';import {load,wait} from './lib.mjs';import assert from 'assert';import fs from 'fs';
const FT=.3048,plug=e=>e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin');
// 2. a mode switched off before 400 ft stays off
{ const make=async()=>{const r=await rig(true),{ap,S,V,L,sm}=r;let gnd=1,agl=0;const p0=r.push;const tick=n=>{for(let i=0;i<(n||3);i++){p0();S['SIM ON GROUND']=gnd;S['PLANE ALT ABOVE GROUND MINUS CG']=agl;ap.update();r.adv(.05)}};
   ap.isAltSelectInitialized.get=()=>true;S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;sm.isAnyFlightDirectorOn.get=()=>true;tick();
   return{...r,tick,m:()=>V[ap.apValues.verticalActive.get()]+'|'+L[ap.apValues.lateralActive.get()],lat:(x,set)=>{ap.lateralPressed({mode:x,set});tick()},ver:(x,set)=>{ap.verticalPressed({mode:x,set});tick()},fly:a=>{gnd=0;agl=a;tick()}}};
  for(const mode of ['HEADING','NAV']){const r=await make();r.ver(r.V.TO);r.lat(r.L[mode]);r.ver(r.V.FLC);r.fly(200);r.lat(r.L[mode],false);r.fly(405);assert.equal(r.m(),'FLC|TO',mode+' off stays off, FLC unaffected');}
  {const r=await make();r.ver(r.V.TO);r.lat(r.L.HEADING);r.ver(r.V.FLC);r.fly(200);r.ver(r.V.FLC,false);r.fly(405);assert.equal(r.m(),'TO|HEADING');}
  {const r=await make();r.ver(r.V.TO);r.lat(r.L.HEADING);r.ver(r.V.FLC);r.fly(200);r.lat(r.L.NAV,false);r.fly(405);assert.equal(r.m(),'FLC|HEADING','an off for another mode changes nothing');}
  // 5. LVL refused during the stall warning leaves everything alone, with the early warning as with the simulator's
  for(const how of ['sim','early']){const r=await make();r.fly(3000);r.sm.apMasterOn.set(true);r.lat(r.L.HEADING);r.ver(r.V.VS);r.ap.isApproachModeOn.set(true);const was=r.m();
   if(how==='sim'){const p=r.push;r.S['STALL WARNING']=1}else Object.assign(r.S,{'STALL WARNING':0,'STALL ALPHA':15,'ZERO LIFT ALPHA':-2,'INCIDENCE ALPHA':14.2,'AIRSPEED INDICATED':75});
   r.e.sets.length=0;r.ap.lateralPressed({mode:r.L.LEVEL});assert.equal(r.m(),was,how);assert.equal(r.ap.isApproachModeOn.get(),true);assert(!r.e.sets.some(x=>x[0]==='K:AUTOPILOT_ON'));
   Object.assign(r.S,{'STALL WARNING':0,'INCIDENCE ALPHA':3,'AIRSPEED INDICATED':120});r.ap.lateralPressed({mode:r.L.LEVEL});assert.equal(r.L[r.ap.apValues.lateralActive.get()],'LEVEL','works again when the warning stops');}
  console.log('PASS canceled takeoff modes stay canceled; LVL refused in a stall changes nothing');}
// 1. VNAV: a changed descent needs its own acknowledgement, an automatic re-arm does not
{ const e=load('MFD');const {msfssdk:s,garminsdk:g}=e.w;e.loadOurs();plug(e).onInstalled();const S=s.Subject,V=s.APVerticalModes,PM=s.VNavPathMode;let clock=Date.now();e.w.Date.now=()=>clock;
  const mk=()=>{const c=Object.create(g.GarminVNavComputer.prototype);return Object.assign(c,{bus:e.bus,pathMode:S.create(PM.PathArmed),currentGroundSpeed:180,todBodDetails:{todLegIndex:2,todConstraintIndex:3,distanceFromTod:0},apValues:{selectedAltitude:S.create(3000),verticalActive:S.create(V.ALT)}})};
  const tick=c=>{try{c.update()}catch(x){}},fly=(c,a,b,at={})=>{for(let t=a;t>=b;t-=5){c.todBodDetails.distanceFromTod=Math.max(1,t/3600*180*1852);tick(c);if(at[t])at[t](c),tick(c);clock+=5000}};
  const capt=c=>{let n=0;const o=c.pathMode.set.bind(c.pathMode);c.pathMode.set=v=>{if(v===PM.PathActive)n=1;o(v)};try{c.activatePath(0)}catch(x){n=1}return n};
  const alt=c=>c.apValues.selectedAltitude.set(c.apValues.selectedAltitude.get()-500),id=n=>c=>{c.todBodDetails.todConstraintIndex=n};
  let c=mk();fly(c,600,0);assert.equal(capt(c),0);
  c=mk();fly(c,600,0,{200:alt});assert.equal(capt(c),1,'ALT SEL');
  c=mk();fly(c,600,400);id(5)(c);fly(c,240,0);assert.equal(capt(c),0,'a new descent without a press');
  c=mk();fly(c,600,400);id(5)(c);fly(c,240,0,{100:alt});assert.equal(capt(c),1);
  c=mk();fly(c,600,0,{200:alt,150:id(4)});assert.equal(capt(c),1,'same descent renumbered keeps its acknowledgement');
  c=mk();fly(c,600,240,{250:alt});id(5)(c);fly(c,120,0);assert.equal(capt(c),0,'acknowledged, then a different descent');
  c=mk();c.pathMode.set(PM.PathActive);tick(c);c.pathMode.set(PM.PathArmed);id(6)(c);fly(c,180,0);assert.equal(capt(c),1,'re-armed by the autopilot after a level-off');
  console.log('PASS VNAV acknowledgement: changed descents need a press, re-arming after a level-off does not');}
// 9. TO/GA before the FAF; 7. go-around falls back to stock
{ const e=load('MFD');const {msfssdk:s,garminsdk:g}=e.w;e.loadOurs();plug(e).onInstalled();const M=g.GarminGoAroundManager.prototype,F=g.Fms.prototype,G=s.NavSourceType.Gps;
  const leg=(f,ma)=>({leg:{fixTypeFlags:f},flags:ma?s.LegDefinitionFlags.MissedApproach:0}),legs=[leg(s.FixTypeFlags.IAF),leg(s.FixTypeFlags.IF),leg(s.FixTypeFlags.FAF),leg(s.FixTypeFlags.MAP),leg(0,true)];
  const press=o=>{const pubs=[];const plan={activeLateralLeg:o.leg,length:8,segmentCount:3,getSegmentIndex:i=>i<3?1:2,getSegment:n=>n===1?{segmentType:s.FlightPlanSegmentType.Enroute,offset:0,legs:[leg(0)]}:{segmentType:s.FlightPlanSegmentType.Approach,offset:3,legs:o.noMissed?legs.slice(0,4):legs}};
   const fms=Object.assign(Object.create(F),{activateMaprState:{get:()=>!!o.already},getDirectToState:()=>o.dto??0,hasPrimaryFlightPlan:()=>true,getPrimaryFlightPlan:()=>plan,cdiSource:{type:o.src??G},publisher:{pub:(...a)=>pubs.push(a)},lnavControlTopicMap:{activate_missed_approach:'activate_missed_approach'}});
   M.onGpsNavSourceSelected.call({fms:{get:()=>fms}});assert.equal(F.canMissedApproachActivate.call(fms),!o.already&&o.leg>=5&&(o.src??G)===G&&!o.noMissed&&!o.dto,'the PROC page keeps the stock rule');return pubs.length};
  for(const l of [3,4,5,6])assert.equal(press({leg:l}),1,'leg '+l);assert.equal(press({leg:1}),0,'still enroute');assert.equal(press({leg:3,already:true}),0);assert.equal(press({leg:3,noMissed:true}),0);assert.equal(press({leg:3,dto:g.DirectToState.TORANDOM}),0);assert.equal(press({leg:3,src:s.NavSourceType.Nav}),0);
  e.sets.length=0;assert.throws(()=>M.onGpsNavSourceSelected.call({fms:{get:()=>null}}),/null/);assert(e.sets.some(x=>x[0]==='K:AP_NAV1_HOLD_ON'),'stock ran');
  console.log('PASS TO/GA starts the missed approach from any approach leg; an error gives the button back to stock');}
// 3. speed protection: an unknown SDK or a bad number never costs the pitch command
{ const r=await rig(true);r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;r.S.selvs=500;const d=r.ap.apDriver,item=d.apValues.dataProvider.getItem;d._sr22tProt=undefined;d.apValues.dataProvider.getItem=function(n){if(n==='inertial_acceleration_body_z')throw Error('gone');return item.apply(this,arguments)};
  r.mode(r.V.VS,r.L.ROLL);d.apValues.dataProvider.getItem=item;r.run(40);assert(Math.abs(r.S['VERTICAL SPEED']-500)<60,'stock guidance flies');
  const q=await rig(true);q.S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;q.S.selvs=500;q.mode(q.V.VS,q.L.ROLL);q.run(2);q.ap.apDriver._sr22tProt.prot.limit=()=>NaN;q.run(40);assert(Math.abs(q.S['VERTICAL SPEED']-500)<60);console.log('PASS speed protection fails to stock guidance');}
// 8 and AP DISC: ESP lets go while the button is held
{ const e=load('MFD');const {msfssdk:sdk}=e.w;const store={};e.w.GetStoredData=k=>store[k]??'';e.w.SetStoredData=(k,v)=>{store[k]=v};const trig=[];let ic=[];
  sdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey:k=>ic.push(k),triggerKey:(k,b,v)=>trig.push([k,v])});e.loadOurs();plug(e).onInstalled();await wait(20);
  const pub=e.bus.getPublisher();let clock=Date.now();e.w.Date.now=()=>clock;const F=()=>Math.abs((trig.filter(t=>t[0]==='AILERON_SET').at(-1)?.[1]??0)/16384),key=(k,v=0)=>pub.pub('key_intercept',{key:k,value0:v});
  const fly=(o,s,every)=>{Object.assign(e.sim,o);for(let i=0;i<s*20;i++){clock+=50;every&&i%4===0&&every();pub.pub('simTimeHiFreq',clock)}};
  const base={'CIRCUIT ON:39':1,'SIM ON GROUND':0,'AUTOPILOT MASTER':0,'PLANE PITCH DEGREES':0,'PLANE BANK DEGREES':0,'AIRSPEED INDICATED':150,'AIRSPEED MACH':.25,'PLANE ALT ABOVE GROUND MINUS CG':3000,'STALL WARNING':0,'PRESSURE ALTITUDE':5000};
  fly(base,1);fly({'PLANE BANK DEGREES':55},3);assert(F()>.5);key('AUTOPILOT_DISENGAGE_SET',1);fly({},3);assert(F()<.01,'held: released');assert.equal(e.sim['L:SR22T_ESP_STATE'],0,'the 45-degree marks go');
  key('AUTOPILOT_DISENGAGE_SET',0);fly({},3);assert(F()>.5,'let go: back');
  fly({},3,()=>key('AUTOPILOT_OFF'));assert(F()<.01,'a repeating command counts as held');fly({},3);assert(F()>.5);
  key('AUTOPILOT_OFF');fly({},2);assert(F()>.5,'a single press does not switch ESP off');
  key('AUTOPILOT_DISENGAGE_SET',1);fly({},1);assert(F()<.1);fly({'AUTOPILOT MASTER':1},1);fly({'AUTOPILOT MASTER':0},3);assert(F()>.5,'autopilot use clears a lost release');
  key('AUTOPILOT_DISENGAGE_SET',1);fly({},125);assert(F()>.5,'never longer than two minutes');key('AUTOPILOT_DISENGAGE_SET',0);
  // the early stall warning pushes too
  fly(base,3);const el=()=>(trig.filter(t=>t[0]==='ELEVATOR_SET').at(-1)?.[1]??0);assert(Math.abs(el())<50);fly({'STALL ALPHA':15,'ZERO LIFT ALPHA':-2,'INCIDENCE ALPHA':14.2,'AIRSPEED INDICATED':75},2);assert(Math.abs(el())>8000,'same signal as the STALL message');
  // direct controls: ESP left out, the axes never touched
  const d=load('MFD');const st={};d.w.GetStoredData=k=>/DIRECT_CONTROLS/.test(k)?'1':'';d.w.SetStoredData=()=>{};const got=[];d.w.msfssdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey:k=>got.push(k),triggerKey(){}});d.loadOurs();plug(d).onInstalled();await wait(20);
  assert(!got.some(k=>/ELEVATOR|AILERON/.test(k)),'direct');assert(ic.includes('AXIS_ELEVATOR_SET'));console.log('PASS AP DISC held releases ESP; one stall signal; direct controls leave the axes alone');}
// 11. an alert whose condition fails goes back to the airplane's own
{ const e=load('PFD');e.loadOurs();const s=e.w.msfssdk,T=s.CasAlertTransporter,A=s.AnnunciationType;const mk=()=>{const t=T.create(e.bus,'aero-stall',A.Warning);return t};
  const t=mk();let stock=false;const sub=s.Subject.create(0);t.bind(sub,()=>stock);const run=()=>{t.updateEntries.forEach(x=>x.func(0,x.state));return t.currentValue};
  Object.assign(e.sim,{'SIM ON GROUND':0,'STALL ALPHA':15,'ZERO LIFT ALPHA':-2,'INCIDENCE ALPHA':3,'AIRSPEED INDICATED':120,'STALL WARNING':0});assert.equal(run(),false);e.sim['INCIDENCE ALPHA']=14.5;e.sim['AIRSPEED INDICATED']=72;assert.equal(run(),true);
  e.sim['INCIDENCE ALPHA']=3;e.sim['STALL WARNING']=1;assert.equal(run(),true,'the simulator counts too');e.sim['STALL WARNING']=0;assert.equal(run(),false);
  const g=e.w.SimVar.GetSimVarValue;e.w.SimVar.GetSimVarValue=()=>{throw Error('x')};stock=true;assert.equal(run(),true,'stock takes over');e.w.SimVar.GetSimVarValue=g;stock=false;assert.equal(run(),false);console.log('PASS alerts fall back to the stock condition');}
// 14. COM: tune, swap, tune
{ const e=load('PFD');e.loadOurs();plug(e).onInstalled?.();const P=e.w.msfssdk.NavComInstrument.prototype;let out;const radio={radioType:'COM',index:1},me=Object.assign(Object.create(P),{freqSet:(r,i,f)=>{out=f}});
  const sb=v=>e.sim['COM STANDBY FREQUENCY:1']=v;e.sim['COM SPACING MODE:1']=0;sb(121);P.fractInc.call(me,radio);assert.equal(out,'121.025');P.fractInc.call(me,radio);assert.equal(out,'121.050','fast clicks add up');sb(121.025);P.fractInc.call(me,radio);assert.equal(out,'121.075','with one reported back');
  sb(125);P.fractInc.call(me,radio);assert.equal(out,'125.025','after a swap');console.log('PASS COM swap and tune');}
console.log('done');process.exit(0);
