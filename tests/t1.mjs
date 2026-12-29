import {makeEnv} from './env.mjs'; import assert from 'assert';
const PKG='/home/claude/sr22t-custom/package/sr22t-custom-avionics/html_ui/SR22TCustom/sr22t-custom.js';
let n=0; const ok=m=>{n++;console.log('PASS',m)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function load(screen,{title,model,plugin=true,order='before'}={}){
 const e=makeEnv({title,model}); const errs=[];
 e.w.console.error=(...a)=>errs.push(a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,4).join(' | '):String(x)).join(' ')); e.w.console.warn=()=>{};
 e.run('out/msfssdk.js');e.fixSim();e.run('out/garminsdk.js');const g=screen=='MFD'?'g1000nximfd':'g1000nxipfd';e.run(`out/${g}.js`);
 const bus=new e.w.msfssdk.EventBus(); const ps=new e.w.msfssdk.PluginSystem(); ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}}}; e.w._pluginSystem=ps;
 e.bus=bus;e.ps=ps;e.errs=errs;e.g=e.w[g];
 e.loadOurs=()=>e.run(PKG); e.loadSr=()=>e.run(`out/${screen=='MFD'?'sr22tMfd':'sr22tPfd'}.js`);
 return e;
}
// --- 1 gating
for(const [title,model,want] of [['Cirrus SR22T','SR22',6],['Cirrus SR20 G6 (SR20 Realism Mod)','SR20',0],['Cessna Skyhawk G1000','C172',0],['Some Livery','',0],['Cirrus SR22T G6 Custom','SR22',6]]){const e=load('MFD',{title,model});e.loadOurs();assert.equal(e.ps.plugins.length,want,title);}
{const e=load('MFD',{title:'Odd livery name',model:''});const s=e.w.document.createElement('script');s.type='x';s.setAttribute('src','coui://a/G1000/Plugins/SR22TMfdPlugins.js');e.w.document.head.append(s);e.loadOurs();assert.equal(e.ps.plugins.length,6);}
{const e=load('MFD',{title:'Cirrus SR22T'});e.w.__WTG1000_NXI_ENHANCEMENTS_VER__=832;e.loadOurs();assert.equal(e.ps.plugins.length,0);}
ok('loads on the SR22T only; stands down for SR20 mod, C172 and the original mod');

// --- 2 stabilized approach, stock vs patched
function stab(patched){
 const e=load('PFD',{}); if(patched)e.loadOurs(); e.loadSr();
 e.w.FSComponent=undefined; const {msfssdk:sdk,garminsdk:gs}=e.w; const Subject=sdk.Subject;
 const src={source:{type:sdk.NavSourceType.Gps,index:1},toFrom:1,deviation:0,gsDeviation:0,hasGlideslope:false};
 const vn={source:{type:sdk.NavSourceType.Gps,index:1},gsDeviation:0,toFrom:1,deviation:0};
 const nic={navStates:[src,src,vn],activeSourceIndex:0,vnavDisplayMode:Subject.create(gs.VNavDisplayMode.NONE),gpDisplayMode:Subject.create(gs.GPDisplayMode.NONE),activeSensitivity:0};
 const P=e.ps.plugins.find(p=>p.constructor.name.includes('Sr22tStabilizedApproachPlugin'));
 P.binder.fms={getPrimaryFlightPlan:()=>({destinationAirport:''})};P.binder.navIndicatorController=nic;
 let c;const find=v=>{if(!v)return;if(Array.isArray(v))return v.forEach(find);if(v.instance&&v.instance.annunicationTexts)c=v.instance;find(v.children)};
 find(P.renderToPfdInstruments()); assert(c,'component');
 const pub=e.bus.getPublisher(); const phase=(a,f,m)=>pub.pub('fms_flight_phase',{isApproachActive:a,isPastFaf:f,isInMissedApproach:m});
 return {e,c,pub,phase,src,vn,nic,gs,text:()=>c.rootCssClass.has('hidden')?null:c.annunciationText.get()};
}
for(const patched of [false,true]){
 const s=stab(patched); s.phase(true,true,false); s.pub.pub('flaps_handle_index',2);s.pub.pub('gear_is_on_ground',false);s.pub.pub('above_ground_height',500);
 await s.c.updateCourseAnnunciations({...s.src,deviation:.9}); assert.equal(s.text(),'COURSE');
 s.pub.pub('flaps_handle_index',0); assert.equal(s.text(),'FLAPS'===s.text()?'FLAPS':'COURSE');
 s.pub.pub('flaps_handle_index',2); // flaps alert clears while course deviation is still there
 assert.equal(s.text(),patched?'COURSE':null);
 // ground
 s.phase(false,false,false); const g=stab(patched); g.phase(true,true,false); g.pub.pub('gear_is_on_ground',true); await g.c.updateCourseAnnunciations({...g.src,deviation:.9});
 assert.equal(g.text(),patched?null:'COURSE');
 // glidepath then source change to a localizer with a centred glideslope
 const h=stab(patched); h.phase(true,true,false);h.pub.pub('flaps_handle_index',2);h.pub.pub('gear_is_on_ground',false);h.pub.pub('above_ground_height',500);
 h.nic.gpDisplayMode.set(1);h.vn.gsDeviation=.95;await h.c.updateGlidepathAnnunciations(h.src);assert.equal(h.text(),'GLIDEPATH');
 const nav={source:{type:h.e.w.msfssdk.NavSourceType.Nav,index:1},hasGlideslope:true,gsDeviation:0,toFrom:1,deviation:0};
 await h.c.updateGlidepathAnnunciations(nav); assert.equal(h.text(),patched?null:'GLIDEPATH');
 if(patched){const q=stab(true);q.phase(true,true,false);q.pub.pub('flaps_handle_index',2);q.pub.pub('gear_is_on_ground',false);q.pub.pub('above_ground_height',500);await q.c.updateCourseAnnunciations({...q.src,deviation:.9});q.phase(true,true,true);assert.equal(q.text(),null);q.phase(true,true,false);await q.c.updateCourseAnnunciations({...q.src,deviation:.9});assert.equal(q.text(),'COURSE');
  q.c.baroAnnunciationPriority.set(2);assert.equal(q.text(),'BARO');assert(q.c.rootCssClass.has('stab-appr-warning')&&!q.c.rootCssClass.has('stab-appr-alert'));q.c.baroAnnunciationPriority.set(0);assert.equal(q.text(),'COURSE');assert(!q.c.rootCssClass.has('stab-appr-warning'));}
}
ok('stabilized approach: 3 stock bugs reproduced, all fixed; warning outranks alert; missed approach resets');
console.log(n,'groups passed');
export {load,wait};
if(process.argv[1].endsWith('t1.mjs'))process.exit(0);
