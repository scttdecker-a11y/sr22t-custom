import {load,wait} from './lib.mjs'; import assert from 'assert';
process.on('unhandledRejection',e=>{console.log('UNHANDLED',e&&e.stack?e.stack.split('\n').slice(0,4).join(' | '):e)});
export async function boot(ours,pre){
 const e=load('MFD',{});pre&&pre(e); const {msfssdk:sdk,garminsdk:gs}=e.w,g=e.g,bus=e.bus,ps=e.ps;
 const loader=new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
 const calc=new sdk.FlightPathCalculator(loader,{defaultClimbRate:300,defaultSpeed:120,bankAngle:20,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},bus);
 const planner=sdk.FlightPlanner.getPlanner(bus,calc);
 const vc=new sdk.SmoothingPathCalculator(bus,planner,0,{defaultFpa:3,maxFpa:6,isLegEligible:()=>true,shouldUseConstraint:()=>true,invalidateClimbConstraint:()=>false,invalidateDescentConstraint:()=>false});
 const fms=new gs.Fms(true,bus,planner,vc);
 const sk=new g.SoftKeyMenuSystem(bus,'AS1000_MFD_SOFTKEYS_'); const rot=new g.PageSelectMenuSystem(); const views={};
 const viewService=new g.MFDViewService(bus); const rv=viewService.registerView.bind(viewService); viewService.registerView=(k,f)=>{views[k]=f;return rv(k,f)};
 ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}},fms,viewService,menuSystem:sk,pageSelectMenuSystem:rot};
 if(ours)e.loadOurs(); e.loadSr(); ps.callPlugins(p=>{try{p.onInstalled()}catch(x){e.errs.push(p.constructor.name+' '+x.stack.split('\n').slice(0,3).join('|'))}});
 const cp={publishEvent(){},publish(){}}; const gc={}; const add=(k,f)=>{try{sk.addMenu(k,f())}catch(x){console.log('menu',k,x.message)}};
 add('navmap-root',()=>new g.MFDNavMapRootMenu(sk));add('map-opt',()=>new g.MapOptMenu(sk,cp));add('traffic-root',()=>new g.MFDTrafficMapRootMenu(sk));
 add('engine-menu',()=>new g.EngineMenu(sk,gc,cp));add('fpln-menu',()=>new g.MFDFPLRootMenu(sk,cp));add('systemsetup-root',()=>new g.MFDSystemSetupRootMenu(sk));
 add('nearest-airports-menu',()=>new g.MFDNearestAirportRootMenu(sk,cp));
 for(const [k,c,...a] of [['empty','SoftKeyMenu'],['traffic-motion','MFDTrafficMapMotionMenu'],['traffic-motion-duration','MFDTrafficMapMotionDurationMenu'],['traffic-alt','MFDTrafficMapAltitudeMenu'],['wxr-root','MFDWeatherRadarRootMenu'],['wxr-mode','MFDWeatherRadarModeMenu',viewService],['selectproc-root','MFDSelectProcedureRootMenu',viewService,bus],['lean-menu','LeanMenu',gc,cp],['system-menu','SystemMenu',gc,cp],['fuel-rem-menu','FuelRemMenu',gc,cp],['inset-menu','InsetMenu',cp],['nearest-vors-menu','MFDNearestVorRootMenu',cp]])add(k,()=>new g[c](sk,...a));
 sk.pushMenu('navmap-root');
 ps.callPlugins(p=>p.onMenuSystemInitialized?.()); ps.callPlugins(p=>p.onViewServiceInitialized?.());
 let sel; try{const V=new g.MFDPageSelect({viewService,title:'x',showTitle:false,supportWeatherRadarPage:false,menuSystem:rot,pluginSystem:ps,bus}); sel=V; V.onAfterRender?.()}catch(x){console.log('pageselect:',x.message)}
 ps.callPlugins(p=>p.onPageSelectMenuSystemInitialized?.());
 await wait(700);
 return{e,sk,rot,views,fms,g,sdk,sel};
}
