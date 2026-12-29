// TO/GA: guard, modes armed on the ground, pitch wheel, go-around display, on the real G1000 autopilot
import {rig} from './t7.mjs'; import {load,wait} from './lib.mjs'; import assert from 'assert';
const FT=.3048;
async function make(ours=true){
 const r=await rig(ours),{ap,S,V,L,sm,pub,sdk}=r;let gnd=1,agl=0;const p0=r.push;
 const fma=[];r.e.bus.getSubscriber().on('fma_modes').handle(x=>fma.push({...x}));
 const tick=n=>{for(let i=0;i<(n||3);i++){p0();S['SIM ON GROUND']=gnd;S['PLANE ALT ABOVE GROUND MINUS CG']=agl;ap.update();r.adv(.05)}};
 ap.isAltSelectInitialized.get=()=>true;S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;
 sm.isAnyFlightDirectorOn.get=()=>true;tick();
 const m=()=>V[ap.apValues.verticalActive.get()]+'|'+L[ap.apValues.lateralActive.get()];
 const shown=()=>({lat:L[ap.fmaData.get().lateralArmed],vert:V[ap.fmaData.get().verticalApproachArmed]});
 const toga=()=>{ap.verticalPressed({mode:V.TO});tick()},lat=(x,set)=>{ap.lateralPressed({mode:x,set});tick()},ver=(x,set)=>{ap.verticalPressed({mode:x,set});tick()};
 return{...r,tick,m,shown,toga,lat,ver,fma,fly:a=>{gnd=0;agl=a;tick()},wheel:()=>{pub.pub('key_intercept',{key:'AP_PITCH_REF_INC_UP'});tick()}};
}
{ const r=await make();r.toga();assert.equal(r.m(),'TO|TO');r.toga();assert.equal(r.m(),'TO|TO','a second signal within half a second is ignored');r.adv(1);r.toga();assert.equal(r.m(),'PITCH|ROLL','a deliberate second press cancels');r.adv(1);r.toga();assert.equal(r.m(),'TO|TO');
  const s=await make(false);s.toga();s.toga();assert.equal(s.m(),'PITCH|ROLL','stock cancels on the double signal');console.log('PASS double press');}
{ const r=await make();r.toga();r.lat(r.L.HEADING);r.ver(r.V.FLC);assert.equal(r.m(),'TO|TO');assert.deepEqual(r.shown(),{lat:'HEADING',vert:'FLC'});
  r.lat(r.L.HEADING);assert.equal(r.shown().lat,'NONE');r.lat(r.L.HEADING);r.fly(200);assert.equal(r.m(),'TO|TO');r.fly(399);assert.equal(r.m(),'TO|TO');r.fly(405);assert.equal(r.m(),'FLC|HEADING');assert.deepEqual(r.shown(),{lat:'NONE',vert:'NONE'});console.log('PASS HDG and FLC arm on the ground, fly at 400 ft');}
{ const r=await make();r.toga();r.lat(r.L.NAV);assert.equal(r.m(),'TO|TO');assert(['GPSS','VOR','LOC'].includes(r.shown().lat));r.adv(1);r.toga();assert.equal(r.m(),'PITCH|ROLL');assert.equal(r.shown().lat,'NONE','cancelling TO clears it');console.log('PASS NAV arms, and TO off clears it');}
{ const r=await make();r.toga();r.lat(r.L.HEADING);r.fly(150);r.lat(r.L.HEADING);assert.equal(r.m(),'TO|HEADING','chosen by hand after takeoff');r.fly(500);assert.equal(r.m(),'TO|HEADING');
  const g=await make();g.lat(g.L.HEADING);assert.equal(g.m(),'PITCH|HEADING','without TO, HDG selects at once as in stock');console.log('PASS hand selection and no-TO cases');}
{ const r=await make();r.fly(600);r.sm.apMasterOn.set(true);r.S['AUTOPILOT MASTER']=1;r.lat(r.L.HEADING);r.ver(r.V.VS);r.keys.length=0;r.e.sets.length=0;r.toga();assert.equal(r.m(),'GA|GA');assert(!r.e.sets.some(x=>x[0]==='K:AUTOPILOT_OFF'),'autopilot stays on');
  r.wheel();assert.equal(r.m(),'PITCH|ROLL','pitch wheel returns to PIT and ROL');r.adv(1);r.toga();assert.equal(r.m(),'GA|GA');r.lat(r.L.HEADING);assert.equal(r.m(),'GA|HEADING');r.wheel();assert.equal(r.m(),'PITCH|HEADING','a chosen roll mode is kept');
  const v=await make();v.fly(600);v.ver(v.V.VS);v.wheel();assert.equal(v.m(),'VS|ROLL','wheel leaves other modes alone');console.log('PASS go-around and pitch wheel');}
{ const run=async ours=>{const r=await make(ours);const {ap,L,V}=r,gs=r.e.w.garminsdk;r.fly(600);ap.apValues.cdiSource.set({type:r.sdk.NavSourceType.Gps,index:1});
   let pressed=0;ap.lateralModes.set(L.GPSS,{state:0,arm(){pressed++},deactivate(){},update(){}});ap.cdiSource={type:r.sdk.NavSourceType.Gps,index:1};let active=0;const n0=r.e.sets.length;
   ap.isApproachModeOn.set(true);ap.verticalPressed({mode:V.TO});const app=ap.isApproachModeOn.get();
   gs.GarminGoAroundManager.prototype.onGpsNavSourceSelected.call({fms:{get:()=>({canMissedApproachActivate:()=>true,activateMissedApproach(){active++}})}});
   const nav=r.e.sets.slice(n0).filter(x=>x[0]==='K:AP_NAV1_HOLD_ON').length;r.tick();assert.equal(r.m(),'GA|GA');const pitch=ap.verticalModes.get(V.GA).targetPitchAngleFunc();
   ap.isApproachModeOn.set(app);ap.lateralPressed({mode:L.NAV});const got=pressed>0;return{app,nav,pitch,active,got}};
  const o=await run(true),s=await run(false);console.log('custom',o,'stock',s);assert.deepEqual(o,{app:false,nav:0,pitch:7,active:1,got:true});assert.equal(s.nav,1);assert.equal(s.pitch,7.5);console.log('PASS go-around leaves NAV to the pilot, one press engages it');}
{ const e=load('PFD',{});e.loadOurs();e.loadSr();e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled();const f=e.g.Fma.prototype,V=e.w.msfssdk.APVerticalModes,o={autopilotModes:{}};
  assert.equal(f.getVerticalApproachArmedString.call(o,V.FLC),'FLC');assert.equal(f.getVerticalApproachArmedString.call(o,V.GP),'GP');assert.equal(f.getVerticalApproachArmedString.call(o,V.NONE).trim(),'');console.log('PASS armed FLC text');}
process.exit(0);
