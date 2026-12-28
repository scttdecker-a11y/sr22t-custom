import {load,wait} from './lib.mjs'; import assert from 'assert';
function mkAp(patched){
 const e=load('MFD',{}); if(patched)e.loadOurs(); const {msfssdk:sdk,garminsdk:gs}=e.w; const g=e.g;
 if(patched){e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled(); }
 const calc=new sdk.FlightPathCalculator(new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(e.bus)),{defaultClimbRate:500,defaultSpeed:120,bankAngle:[[10,40],[40,100]],holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},e.bus);
 const planner=sdk.FlightPlanner.getPlanner(e.bus,{calculator:calc});
 const cfg=new gs.GarminAPConfig(e.bus,{flightDirectorCount:1}); const sm=new gs.GarminAPStateManager(e.bus,cfg);
 const G1000Autopilot=g.G1000Autopilot||gs.GarminAutopilot; const ap=new G1000Autopilot(e.bus,planner,cfg,sm,{});
 ap.autopilotInitialized=true; e.sets.length=0; return{e,ap,sm,sdk,cfg};
}
const L=(sdk)=>[sdk.APLateralModes,sdk.APVerticalModes];
const n=(E,v)=>E[v];
for(const patched of [false,true]){
 // go-around with AP on, coupled LOC/GS style modes
 let {e,ap,sm,sdk}=mkAp(patched); let [LA,VE]=L(sdk);
 sm.apMasterOn.set(true); sm.isAnyFlightDirectorOn.set?.(true);
 ap.lateralPressed({mode:LA.HEADING,set:true}); ap.verticalPressed({mode:VE.PITCH,set:true}); e.sets.length=0;
 ap.verticalPressed({mode:VE.TO});
 const off=e.sets.some(s=>s[0]==='K:AUTOPILOT_OFF');
 console.log(patched?'custom':'stock ','TO/GA: AP off sent =',off,'| modes',n(LA,ap.apValues.lateralActive.get()),n(VE,ap.apValues.verticalActive.get()));
 assert.equal(off,!patched); assert.equal(ap.apValues.verticalActive.get(),VE.GA);
 // on the ground -> TO modes, unaffected
 ({e,ap,sm,sdk}=mkAp(patched)); e.sim['SIM ON GROUND']=1; ap.verticalPressed({mode:VE.TO}); assert.equal(ap.apValues.verticalActive.get(),VE.TO);
 // LVL with AP off
 ({e,ap,sm,sdk}=mkAp(patched)); sm.isAnyFlightDirectorOn.set?.(true);
 ap.lateralPressed({mode:LA.HEADING,set:true}); ap.verticalPressed({mode:VE.VS,set:true}); ap.verticalModes.get(VE.CAP)?.arm?.(); e.sets.length=0;
 ap.lateralPressed({mode:LA.LEVEL});
 const on=e.sets.some(s=>s[0]==='K:AUTOPILOT_ON');
 console.log(patched?'custom':'stock ','LVL:   AP on sent  =',on,'| modes',n(LA,ap.apValues.lateralActive.get()),n(VE,ap.apValues.verticalActive.get()));
 assert.equal(on,patched);assert.equal(ap.apValues.lateralActive.get(),LA.LEVEL);assert.equal(ap.apValues.verticalActive.get(),patched?VE.LEVEL:VE.VS);
 if(patched){ap.verticalPressed({mode:VE.LEVEL});assert.equal(ap.apValues.verticalActive.get(),VE.LEVEL,'paired pitch leveler key must not undo');
  sm.apMasterOn.set(true);e.sets.length=0;ap.lateralPressed({mode:LA.LEVEL});assert.notEqual(ap.apValues.lateralActive.get(),LA.LEVEL,'second press releases');assert(!e.sets.some(s=>s[0]==='K:AUTOPILOT_ON'));
  const g=mkAp(true);g.e.sim['SIM ON GROUND']=1;g.sm.isAnyFlightDirectorOn.set?.(true);g.e.sets.length=0;g.ap.lateralPressed({mode:LA.LEVEL});assert(!g.e.sets.some(s=>s[0]==='K:AUTOPILOT_ON'),'no AP engage on ground');}
}
{const g=mkAp(true);g.sm.isAnyFlightDirectorOn.set?.(true);g.e.sim['STALL WARNING']=1;g.e.sets.length=0;g.ap.lateralPressed({mode:g.sdk.APLateralModes.LEVEL});assert(!g.e.sets.some(s=>s[0]==='K:AUTOPILOT_ON'));assert.notEqual(g.ap.apValues.lateralActive.get(),g.sdk.APLateralModes.LEVEL);}
console.log('PASS autopilot: stock behaviour reproduced, custom behaviour correct');process.exit(0)
