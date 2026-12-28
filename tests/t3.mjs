import {load,wait} from './lib.mjs'; import assert from 'assert';
process.on('unhandledRejection',e=>{console.log('UNHANDLED',e&&e.stack?e.stack.split('\n').slice(0,4).join(' | '):e)});
async function boot(ours){
 const e=load('MFD',{}); const {msfssdk:sdk,garminsdk:gs}=e.w,g=e.g,bus=e.bus,ps=e.ps;
 const loader=new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));
 const calc=new sdk.FlightPathCalculator(loader,{defaultClimbRate:300,defaultSpeed:120,bankAngle:20,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},bus);
 const planner=sdk.FlightPlanner.getPlanner(bus,{calculator:calc});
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
const lab=(sk,m)=>{const M=sk.getMenu(m);const o=[];for(let i=0;i<12;i++){const it=M&&M.getItem(i);o.push(it&&it.label?it.label.get()+(it.disabled&&it.disabled.get()?'*':''):'-')}return o.join(' ')};
const A=await boot(false),B=await boot(true);
for(const m of ['navmap-root','fpln-menu','map-opt','systemsetup-root','wpt-airport-info-menu'])console.log(m,'\n  stock ',lab(A.sk,m),'\n  custom',lab(B.sk,m));
for(const m of ['wt-gps-status-menu','wt-system-status-menu','wt-fpl-catalog-menu','wt-user-wpt-menu'])console.log(m,lab(B.sk,m));
{let opened=[];const vs=B.e.ps.binder.viewService;const o=vs.open.bind(vs);vs.open=(k,...a)=>{opened.push(k);try{return o(k,...a)}catch(x){return {onClose:{on(){}}}}};
for(const m of ['wt-gps-status-menu','wt-system-status-menu'])for(const i of [0,11]){try{B.sk.getMenu(m).getItem(i).handler(B.sk)}catch(x){console.log(m,i,x.message)}}console.log('Engine/Checklist keys open:',opened.join(','));}
console.log('views added:',Object.keys(B.views).filter(k=>!A.views[k]).join(', '));
const pages=r=>r.rot.getPageLists?r.rot.getPageLists().map(l=>l.label+': '+l.items.map(i=>i&&(i.name+(i.key?'':'(-)'))).join(', ')).join('\n   '):'n/a';
try{console.log('stock pages\n  ',pages(A),'\ncustom pages\n  ',pages(B))}catch(x){console.log(x.message)}
console.log('errors stock:',A.e.errs,'\nerrors custom:',B.e.errs);
console.log('sim writes to K: events at startup:',B.e.sets.filter(s=>/^K:/.test(s[0])));
for(const k of ['GPSStatusPage','SystemStatusPage','FPLCatalogPage','UserWptInfoPage'])try{const v=B.views[k]();const d=B.e.w.document.createElement('div');d.className='parent';B.e.w.document.body.append(d);B.sdk.FSComponent.render(v,d);const inst=v.instance;try{inst.onViewOpened?.();inst.open?.()}catch(x){}inst.refresh?.();inst.renderContent?.();await wait(1200);console.log(k,'rendered',d.textContent.replace(/\s+/g,' ').slice(0,420))}catch(x){console.log(k,'RENDER ERR',x.stack.split('\n').slice(0,3).join(' | '))}
process.exit(0)
