import {boot} from './boot3.mjs'; import {load,wait} from './lib.mjs'; import assert from 'assert';
// ---- real navigation map page
const calls=[];const ctx=(rec)=>new Proxy({},{get:(t,p)=>p in t?t[p]:p==='measureText'?s=>({width:s.length*8}):(...a)=>{if(rec)calls.push([p,...a]);return ctx()},set:(t,p,v)=>{t[p]=v;return true}});
const B=await boot(true,e=>{e.w.HTMLCanvasElement.prototype.getContext=function(){return ctx(this.className.startsWith('sr22t'))}});const {e,sk,g,sdk,fms}=B;const {garminsdk:gs}=e.w,S=e.sim,pub=e.bus.getPublisher();
let page;const vs=e.ps.binder.viewService;
await fms.initPrimaryFlightPlan?.();const plan=fms.hasPrimaryFlightPlan()?fms.getPrimaryFlightPlan():fms.flightPlanner.createFlightPlan(0);
const A=sdk.AltitudeRestrictionType,mk=(lat,name,alt,desc,flags=0)=>{const l=sdk.FlightPlan.createLeg({type:sdk.LegType.TF??7,lat,lon:-121,fixIcaoStruct:sdk.ICAO.value('W','','',name)});l.fixTypeFlags=flags;return [l,name,alt,desc]};
const seg=plan.addSegment?plan.addSegment(plan.segmentCount,sdk.FlightPlanSegmentType.Enroute):null;const si=plan.segmentCount-1;
for(const [l,name,alt,desc] of [mk(44,'AAAAA',0,A.Unused),mk(44.2,'BBBBB',0,A.Unused),mk(44.5,'CCCCC',7000,A.AtOrAbove),mk(44.7,'DDDDD',4000,A.At,sdk.FixTypeFlags.FAF)]){const d=plan.addLeg(si,l);d.name=name;if(alt)plan.setLegVerticalData(plan.length-1,{phase:sdk.VerticalFlightPhase.Descent,altDesc:desc,altitude1:alt*.3048})}
await plan.calculate(0);plan.setLateralLeg(1);fms.verticalPathCalculator.requestPathCompute?.(0);await wait(100);
const node=sdk.FSComponent.buildComponent(g.MFDNavMapPage,{viewService:vs,bus:e.bus,menuSystem:sk,flightPlanner:fms.flightPlanner,tas:{getEventSubscriber:()=>e.bus.getSubscriber(),getIntruders:()=>[],getOperatingMode:()=>0,adsb:null}});page=node.instance;
const items=()=>page.pageMenuItems.map(i=>{const n=i.renderContent();return (n.children?.map(c=>typeof c.instance==='string'?c.instance:c.instance?.textContent??'').join('')||'?')});
assert(page.pageMenuItems.some(i=>i.id==='sr22t-fuel-ring'),'plugin hook reached the page');console.log('page menu:',items().join(' | '));
const d=e.w.document.createElement('div');e.w.document.body.append(d);let rendered=true;try{sdk.FSComponent.render(node,d)}catch(x){rendered=false;console.log('render:',x.stack.split('\n').slice(0,5).join('|'))}
if(rendered){const vsd=d.querySelector('.sr22t-vsd'),rings=d.querySelector('.sr22t-rings');assert(vsd&&rings);assert.equal(vsd.style.display,'none');page.onViewOpened();
 const inset=sk.getMenu('inset-menu');assert.equal(inset.getItem(4).disabled.get(),true);inset.getItem(2).handler();assert.equal(vsd.style.display,'block');assert.equal(inset.getItem(4).disabled.get(),false);assert.equal(inset.getItem(2).value.get(),true);
 Object.assign(S,{'INDICATED ALTITUDE':12000,'GROUND VELOCITY':180,'AUTOPILOT ALTITUDE LOCK VAR:1':4000,'VERTICAL SPEED':0,'PLANE LATITUDE':44.05,'PLANE LONGITUDE':-121,'L:WT1000_Fuel_GalRemaining':50,'ENG FUEL FLOW GPH:1':17,'PLANE ALT ABOVE GROUND MINUS CG':8000,'AMBIENT DENSITY':.0017});
 pub.pub('lnavdata_waypoint_distance',9);pub.pub('lnavdata_xtk',.2);pub.pub('lnavdata_destination_distance',39);
 const mr=page.mapSettingManager.getSetting('mapRangeIndex');let clock=Date.now();e.w.Date.now=()=>clock;const tick=n=>{for(let i=0;i<n;i++){clock+=300;pub.pub('simTime',clock)}};
 page.mapRangeModule.setNominalRangeIndex(page.mapRangeModule.nominalRanges.get().findIndex(r=>r.asUnit(sdk.UnitType.NMILE)>=25));page.pageMenuItems.find(i=>i.id==='sr22t-fuel-ring').action();page.pageMenuItems.find(i=>i.id==='sr22t-glide-ring').action();calls.length=0;tick(3);
 const texts=calls.filter(c=>c[0]==='fillText').map(c=>c[1]);console.log('vsd text:',[...new Set(texts)].join(' | '));console.log('page menu now:',items().slice(-3).join(' | '),'| arcs',calls.filter(c=>c[0]==='arc').length);
 assert(texts.some(t=>/^VSD AUTO/.test(t)));assert(e.errs.length===0,JSON.stringify(e.errs));
 {const v=fms.verticalPathCalculator.getVerticalFlightPlan(0);const q=v.segments.flatMap(x=>x.legs).map(l=>[l.name,+l.fpa.toFixed(2),Math.round(l.altitude/.3048),(l.distance/1852).toFixed(1)]);console.log('vnav legs',JSON.stringify(q),'last descent',v.lastDescentConstraintLegIndex);
  const L=62+26,pw=876-62-14-26;const mv=calls.map((c,i)=>[c,calls[i+1]]).filter(([a,b])=>a[0]==='moveTo'&&b?.[0]==='lineTo'&&a[1]!==b[1]&&a[2]!==b[2]&&a[1]>L-1&&b[2]>a[2]);assert(mv.length>0,'descent path line drawn');console.log('path lines per frame',mv.length/3)}
 // an error clears the picture, says so if it lasts, and drawing comes back by itself
 {const nr=page.mapRangeModule.nominalRange,get=nr.get;nr.get=()=>{throw Error('x')};calls.length=0;tick(1);assert(calls.some(c=>c[0]==='clearRect'||c[0]==='fillRect')&&!calls.some(c=>/^VSD AUTO/.test(c[1])),'cleared');tick(5);assert(calls.some(c=>/NOT AVAILABLE/.test(c[1])));nr.get=get;clock+=6000;calls.length=0;tick(2);assert(calls.some(c=>/^VSD AUTO/.test(c[1])),'back');assert.equal(e.errs.length,1,'reported once');e.errs.length=0;console.log('PASS profile: never stale, recovers')}
 page.onViewClosed();calls.length=0;tick(3);assert.equal(calls.length,0,'nothing is drawn while the page is closed');inset.getItem(0).handler();assert.equal(vsd.style.display,'none');console.log('PASS map overlays on the real navigation map page');}
// ---- PFD
{const p=load('PFD');const {msfssdk:s}=p.w;let clock=Date.now();p.w.Date.now=()=>clock;const slot=p.w.document.createElement('div');slot.id='CenterBarBottomMiddle';p.w.document.body.append(slot);
 const cas=[];const sub=p.bus.getSubscriber();sub.on('cas_activate_alert').handle(a=>cas.push('+'+a.key.uuid+':'+a.priority));sub.on('cas_deactivate_alert').handle(a=>cas.push('-'+a.key.uuid));const reg=[];sub.on('cas_register_alert').handle(a=>reg.push(a.message));
 const legs=[{leg:{fixTypeFlags:0}},{leg:{fixTypeFlags:s.FixTypeFlags.FAF},verticalData:{altDesc:1,altitude1:2000*.3048}}];const fp={length:2,activeLateralLeg:0,tryGetLeg:i=>legs[i],procedureDetails:{},segments:()=>[]};
 p.ps.binder.fms={hasPrimaryFlightPlan:()=>true,getPrimaryFlightPlan:()=>fp,bus:p.bus,canApproachLoad:()=>false};p.loadOurs();p.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled();const P=p.bus.getPublisher(),D=p.w.document,on=id=>D.getElementById(id).className.includes('on');
 P.pub('sr22t_osp',true);assert(on('sr22t-maxspd'));P.pub('sr22t_osp',false);assert(!on('sr22t-maxspd'));P.pub('sr22t_usp',2);assert(D.body.classList.contains('sr22t-usp2'));P.pub('sr22t_usp',1);assert(!D.body.classList.contains('sr22t-usp2')&&D.body.classList.contains('sr22t-usp'));P.pub('sr22t_usp',0);
 for(const x of [1,2,3,4,5,6,7,0]){P.pub('sr22t_hypoxia',x);assert.equal(D.body.classList.contains('sr22t-edm'),x>=4)}
 console.log('alerts:',reg.join(', '));console.log(cas.join(' '));assert.equal(cas.filter(c=>c[0]==='+').length,cas.filter(c=>c[0]==='-').length);
 const t=o=>{Object.assign(p.sim,o);for(let i=0;i<4;i++){clock+=600;P.pub('simTime',clock)}};t({'SIM ON GROUND':0,'INDICATED ALTITUDE':3000});fp.activeLateralLeg=1;t({'INDICATED ALTITUDE':2500});assert(!on('sr22t-lowalt'));t({'INDICATED ALTITUDE':1850});assert(!on('sr22t-lowalt'));t({'INDICATED ALTITUDE':1830});assert(on('sr22t-lowalt'));fp.activeLateralLeg=0;t({});assert(!on('sr22t-lowalt'));
 assert.deepEqual(p.errs,[]);console.log('PASS PFD: MAXSPD, underspeed, hypoxia stages, EDM, LOW ALT at 164 ft');}
process.exit(0)
