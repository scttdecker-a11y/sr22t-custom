import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
let pending=null;const acks=[];
const B=await boot(true,e=>{e.w.__server=u=>{if(!u.startsWith('http://127.0.0.1:47822'))return null;if(u.includes('/pending'))return pending||{seq:0,plan:null};if(u.includes('/ack')){acks.push(u);return{ok:true}}return null}});
const {e,sk,rot,views,fms,g,sdk}=B,vs=e.ps.binder.viewService,S=e.sim,w=e.w,D=w.document;
const fuelRow=0;const w_=k=>k;
assert.deepEqual(e.errs,[],e.errs.join('\n'));
for(const k of ['Sr20TawsBPage','Sr20ConnextPreviewPage','Sr20SurfaceWatchSetupPage','SystemSetupPage'])assert(views[k],k+' registered');
const lists=[0,1,2,3,4,5].map(i=>rot.getPageList(i)?.items.filter(Boolean).map(i=>i.name)).filter(Boolean);console.log(JSON.stringify(lists));
assert(lists[0].includes('TAWS-B'));assert(lists.flat().includes('SurfaceWatch Setup'));
const mount=k=>{const n=views[k]();const d=D.createElement('div');D.body.append(d);sdk.FSComponent.render(n,d);return{n,d,i:n.instance}};
for(const k of ['Sr20SurfaceWatchSetupPage','SystemSetupPage','Sr20TawsBPage','Sr20ConnextPreviewPage']){let m;try{m=mount(k)}catch(x){console.log(k,'render failed:',x.stack.split('\n').slice(0,4).join('|'));continue}console.log(k,'->',m.d.textContent.replace(/\s+/g,' ').slice(0,260))}
// glide setting shared by Map Settings, page menu and rings
const gs=w.sr22tGlideSetting();assert(gs);assert.equal(S['L:SR20_GLIDE_RING_SHOW'],1);gs.value=false;assert.equal(S['L:SR20_GLIDE_RING_SHOW'],0);gs.value=true;
assert.equal(S['L:SR20_FUEL_RING_SHOW']||0,0);
const rows=mount0();function mount0(){const G=e.ps.plugins.map(p=>p.onComponentCreating?.(g.MFDMapSettingsMapGroup,{settingManager:w.g1000nximfd.MapUserSettings.getMfdManager(e.bus),viewService:vs,isolateScroll:true})).filter(Boolean);return G}
console.log('map settings replacement',rows.length,rows[0]?.constructor.name);
// ---- plan from the iPad
const C=w.__sr20Connext;assert(C,w.__sr20ConnextError);console.log('importer api',Object.getOwnPropertyNames(Object.getPrototypeOf(C.importer)));
const fac=(ident,type,lat,lon)=>({icao:(type==='A'?'A      ':type+'      ')+ident.padEnd(5),icaoStruct:sdk.ICAO.value(type,'','',ident),name:ident,lat,lon,region:'',city:'',runways:[],departures:[],arrivals:[],approaches:[],magvar:0});
const db={KSNA:fac('KSNA','A',33.675662,-117.868233),SLI:fac('SLI','V',33.7833,-118.054758),KLGB:fac('KLGB','A',33.81793,-118.151891)};
const L=fms.facLoader;L.searchByIdent=async(t,id)=>db[id]?[db[id].icao]:[];L.searchByIdentWithIcaoStructs=async(t,id)=>db[id]?[db[id].icaoStruct]:[];const find=x=>Object.values(db).find(f=>f.icao===x||f.icaoStruct.ident===(x?.ident));L.getFacility=async(t,x)=>find(x);L.tryGetFacility=async(t,x)=>find(x)??null;L.getFacilities=async a=>a.map(find);L.findNearestFacilitiesByIdent=async(t,id)=>db[id]?[db[id]]:[];
await fms.initPrimaryFlightPlan?.();S['SIM ON GROUND']=1;
pending={seq:7,plan:{name:'KSNA TO KLGB',file:'x.fpl',points:[{ident:'KSNA',type:'AIRPORT',lat:33.675662,lon:-117.868233},{ident:'SLI',type:'VOR',lat:33.7833,lon:-118.054758},{ident:'KLGB',type:'AIRPORT',lat:33.81793,lon:-118.151891}],dropped:{procedure:[],runway:[],hold:0}}};
vs.openPageKey.set?.('NavMapPage');
const opened=[];const page={isOpen:true,show(){},close(){this.isOpen=false},draw(){}};const openO=vs.open.bind(vs);vs.open=(k,s)=>{opened.push(k);return page};vs.activeViewKey?.set?.(vs.openPageKey.get());
await C.poll();assert.equal(opened.at(-1),'Sr20ConnextPending');await C.openPreview();assert.equal(opened.at(-1),'Sr20ConnextPreviewPage');console.log('resolve:',C.res.ok,C.res.why||'',C.res.items.map(i=>i.ident+(i.ok?'':'!')).join(' '));assert(C.res.ok);
await C.activate();const plan=fms.getPrimaryFlightPlan();const names=[];for(const s of plan.segments())for(const l of s.legs)names.push(l.name);console.log('active plan:',plan.originAirport,names.join(' '),plan.destinationAirport,'| trail',C.trail.slice(-2));assert(names.includes('SLI')&&/KSNA/.test(plan.originAirport)&&/KLGB/.test(plan.destinationAirport));assert(acks.some(a=>/activated/.test(a)));assert.equal(opened.at(-1),'FPLPage');
await wait(500);const errs=e.errs.filter(x=>!/facility could not be retrieved/.test(x));assert.deepEqual(errs,[],errs.join('\n'));console.log('PASS MFD: pages registered, glide setting, iPad plan offered, previewed and activated');process.exit(0)
