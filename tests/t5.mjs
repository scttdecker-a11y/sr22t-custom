import {load,wait} from './lib.mjs';
process.on('unhandledRejection',e=>console.log('UNHANDLED',e?.stack?.split('\n').slice(0,4).join('|')));
const e=load('PFD',{});const {msfssdk:sdk,garminsdk:gs}=e.w,g=e.g,bus=e.bus,ps=e.ps;
const loader=new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));const calc=new sdk.FlightPathCalculator(loader,{defaultClimbRate:300,defaultSpeed:120,bankAngle:20,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},bus);
const planner=sdk.FlightPlanner.getPlanner(bus,{calculator:calc});const fms=new gs.Fms(false,bus,planner);
const sk=new g.SoftKeyMenuSystem(bus,'AS1000_PFD_SOFTKEYS_');const vs=new g.PFDViewService(bus);
ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}},fms,viewService:vs,menuSystem:sk,navIndicatorController:{}};
e.loadOurs();e.loadSr();ps.callPlugins(p=>{try{p.onInstalled()}catch(x){console.log(p.constructor.name,x.message)}});
for(const h of ['onMenuSystemInitialized','onViewServiceInitialized'])ps.callPlugins(p=>{try{p[h]?.()}catch(x){console.log(h,p.constructor.name,x.message)}});
await wait(3000);console.log('PFD plugins',ps.plugins.length,'errors',e.errs.length,e.errs.slice(0,3),'alive',e.sim['L:SR22T_CUSTOM_ALIVE'],'K events',e.sets.filter(s=>/^K:/.test(s[0])));process.exit(0)
