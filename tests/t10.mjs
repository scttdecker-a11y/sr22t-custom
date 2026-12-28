// PFD: ported TAWS, voices, SurfaceWatch on the real library with a fake clock
import {load} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
async function rig(title){
 const e=load('PFD',{title});const {msfssdk:sdk,garminsdk:gs}=e.w,g=e.g,bus=e.bus,ps=e.ps,S=e.sim;
 let now=Date.now(),id=1;const q=new Map();e.w.Date.now=()=>now;
 e.w.setInterval=(f,ms=0)=>{q.set(++id,{f,ms:Math.max(ms,10),at:now+ms,rep:1});return id};e.w.setTimeout=(f,ms=0,...a)=>{q.set(++id,{f:()=>f(...a),ms,at:now+ms});return id};e.w.clearInterval=e.w.clearTimeout=i=>q.delete(i);
 const D=e.w.document;for(const i of ['warnings','InstrumentsContainer','CenterBarBottomMiddle']){const d=D.createElement('div');d.id=i;D.body.append(d)}
 const pfd=D.createElement('wtg1000-pfd');const src=sdk.Subject.create(null);
 pfd.airframeOptions={warningConfig:[{soundId:'aural_pull_up',shortText:'x'},{soundId:'aural_stall',shortText:'STALL'},{soundId:'aural_500ft',shortText:''}]};pfd.navIndicators={get:()=>({source:src,isLocalizer:sdk.Subject.create(false),glideSlopeDeviation:sdk.Subject.create(null),verticalDeviation:sdk.Subject.create(null),localizer:sdk.Subject.create(null)})};D.body.append(pfd);
 const loader=new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));const calc=new sdk.FlightPathCalculator(loader,{defaultClimbRate:300,defaultSpeed:120,bankAngle:20,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},bus);
 const planner=sdk.FlightPlanner.getPlanner(bus,calc);const fms=new gs.Fms(false,bus,planner);
 ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}},fms,viewService:new g.PFDViewService(bus),menuSystem:new g.SoftKeyMenuSystem(bus,'AS1000_PFD_SOFTKEYS_'),navIndicatorController:{}};
 Object.assign(S,{'CIRCUIT ON:39':1,'SIM ON GROUND':0,'SIMULATION RATE':1,'E:ABSOLUTE TIME':6.4e10,'E:SIMULATION TIME':100,'PLANE LATITUDE':40,'PLANE LONGITUDE':-115,'PLANE ALT ABOVE GROUND MINUS CG':4000,'PLANE ALT ABOVE GROUND':4000,'PLANE ALTITUDE':9000,'INDICATED ALTITUDE':9000,'AIRSPEED INDICATED':160,'GROUND VELOCITY':170,'VERTICAL SPEED':0});
 const pub=bus.getPublisher(),cas=new Set(),names={},snd=[];const sub=bus.getSubscriber();sub.on('cas_register_alert').handle(a=>names[a.uuid]=a.message);sub.on('cas_activate_alert').handle(a=>cas.add(names[a.key.uuid]));sub.on('cas_deactivate_alert').handle(a=>cas.delete(names[a.key.uuid]));
 for(const k of ['sound_server_play','sound_server_queue','sound_server_interrupt'])sub.on(k).handle(p=>{snd.push(p.sequence?.join('+'));e.w.setTimeout(()=>pub.pub('sound_server_packet_started',p.key),50);e.w.setTimeout(()=>pub.pub('sound_server_packet_ended',p.key),1200)});
 e.loadOurs();for(const p of ps.plugins)p.onInstalled();let cb=()=>{};
 const run=async(sec,o={})=>{Object.assign(S,o);for(let i=0;i<sec*20;i++){now+=50;S['E:SIMULATION TIME']+=.05;S['E:ABSOLUTE TIME']+=.05;cb();pub.pub('simTime',now);pub.pub('simTimeHiFreq',now);
   if(i%2===0){pub.pub('gps-position',new e.w.LatLongAlt(S['PLANE LATITUDE'],S['PLANE LONGITUDE'],S['PLANE ALTITUDE']*.3048));pub.pub('ground_speed',S['GROUND VELOCITY']);pub.pub('track_deg_true',S['GPS GROUND TRUE TRACK']??0);pub.pub('hdg_deg_true',S['PLANE HEADING DEGREES TRUE']??0);pub.pub('on_ground',!!S['SIM ON GROUND']);pub.pub('inertial_vertical_speed',S['VERTICAL SPEED']);pub.pub('ground_altitude',S['PLANE ALTITUDE']-S['PLANE ALT ABOVE GROUND']);pub.pub('above_ground_height',S['PLANE ALT ABOVE GROUND'])}
   for(const [k,t] of [...q])if(t.at<=now&&q.has(k)){t.rep?t.at=now+t.ms:q.delete(k);t.f()}if(i%10===0)await new Promise(r=>setImmediate(r))}};
 const voices=[];const set=e.w.SimVar.SetSimVarValue;e.w.SimVar.SetSimVarValue=(n,u,v)=>{if(/^L:SR20_(TAWS_)?VOICE_/.test(n)&&v===1)voices.push(n.replace(/^L:SR20_(TAWS_)?VOICE_/,''));return set(n,u,v)};
 return{e,S,run,cas,voices,snd,pfd,D,pub,setServer:f=>cb=f,ann:()=>D.getElementById('sr20-taws-annunc')?.textContent?.replace(/\s+/g,' ').trim(),host:()=>e.w.__sr20Taws,alert:()=>e.w.__sr20Taws.taws.prioritizedAlert.get()};
}
{ const r=await rig('Cirrus SR22T G6 Custom');const {S,run}=r;
 await run(3);assert(r.host(),r.e.w.__sr20TawsError||'taws not started '+r.e.errs.join('\n'));assert.deepEqual(r.pfd.airframeOptions.warningConfig.map(w=>w.soundId),['aural_stall'],'stock terrain sounds replaced, the rest kept');
 await run(22);assert.equal(S['L:SR20_TAWS_STATE'],2,'self test finished');
 await run(90);assert.equal(S['L:SR20_TAWS_STATUS'],0,'no TAWS FAIL without the Companion');assert(r.cas.has('TERRAIN AHEAD N/A'));assert(!r.voices.includes('TAWS_SYSTEM_FAILURE'));console.log('PASS TAWS without Companion: no fail flag, TERRAIN AHEAD N/A advisory');
 await run(12,{'VERTICAL SPEED':-3500,'PLANE ALT ABOVE GROUND MINUS CG':900,'PLANE ALT ABOVE GROUND':900,'PLANE ALTITUDE':5900});console.log('sink:',r.alert(),'|',r.ann(),'|',r.snd.slice(-2));assert.match(r.alert(),/EdrWarning/);assert.match(r.ann(),/PULL/);assert(r.snd.some(s=>/aural_pull_up/.test(s)));
 await run(12,{'VERTICAL SPEED':0,'PLANE ALT ABOVE GROUND MINUS CG':4000,'PLANE ALT ABOVE GROUND':4000,'PLANE ALTITUDE':9000});assert.equal(r.alert(),null);
 const srv={FLTA:0,FLTA_KIND:0,DEM:1,OBS_DB:1};r.setServer(()=>{for(const k in srv)S['L:SR20_TAWS_'+k]=srv[k];S['L:SR20_TAWS_FLTA_STAMP']=Math.floor(S['E:ABSOLUTE TIME'])});
 await run(8);assert(!r.cas.has('TERRAIN AHEAD N/A'));srv.FLTA=1;await run(3);assert.match(r.alert(),/RtcCaution/);assert(r.voices.includes('CAUTION_TERRAIN_CAUTION_TERRAIN'));srv.FLTA=2;srv.FLTA_KIND=1;await run(6);assert.match(r.alert(),/ItiWarning/);assert(r.voices.includes('TERRAIN_AHEAD_PULL_UP'));srv.FLTA_KIND=2;await run(6);assert.match(r.alert(),/RocWarning/);srv.FLTA=0;await run(5);assert.equal(r.alert(),null);
 r.setServer(()=>{});await run(40);assert.equal(S['L:SR20_TAWS_STATUS'],2,'a Companion that dies is a TAWS FAIL');console.log('PASS TAWS with Companion: caution, terrain and obstacle warnings with voices; TAWS FAIL when it stops |',r.ann());
 // voices
 r.voices.length=0;S['L:SR20_ESP_AUTO_LVL']=1;await run(4);S['AUTOPILOT MASTER']=1;for(let v=100;v>78;v-=1)await run(.5,{'AIRSPEED INDICATED':v});await run(3);
 assert.deepEqual(r.voices,['ENGAGING_AUTOPILOT','AIRSPEED']);S['AIRSPEED INDICATED']=140;S['L:WT_MINIMUMS_MODE']=1;await run(6,{'DECISION ALTITUDE MSL':8500});r.voices.length=0;for(let a=9000;a>8300;a-=20)await run(.5,{'INDICATED ALTITUDE':a});r.pub.pub('sr22t_tod_minute',1);await run(4);
 assert.deepEqual(r.voices,['MINIMUMS','VERTICAL_TRACK']);console.log('PASS voices: engaging autopilot, airspeed, minimums, vertical track; once each');
 assert.deepEqual(r.e.errs,[]);}
{ const r=await rig('Cirrus SR22T');await r.run(25);r.voices.length=0;await r.run(12,{'AUTOPILOT MASTER':1});for(let v=100;v>78;v-=1)await r.run(.5,{'AIRSPEED INDICATED':v});
 const S=r.S;r.setServer(()=>{Object.assign(S,{'L:SR20_TAWS_FLTA':2,'L:SR20_TAWS_FLTA_KIND':0,'L:SR20_TAWS_DEM':1,'L:SR20_TAWS_OBS_DB':1,'L:SR20_TAWS_FLTA_STAMP':Math.floor(S['E:ABSOLUTE TIME'])})});await r.run(5);
 assert.deepEqual(r.voices,[]);assert(r.snd.some(s=>/aural_pull_up/.test(s)));console.log('PASS stock SR22T: no silent recordings triggered, simulator sounds used');}
{ // SurfaceWatch at Las Vegas from the bundled map
 const r=await rig('Cirrus SR22T G6 Custom');const {S,run}=r;const map=JSON.parse(fs.readFileSync('/home/claude/sr22t-custom/assets/airports/KLAS.json'));const rw=map.runways.find(x=>x.lengthM>2500);
 const geo=(x,y)=>({'PLANE LATITUDE':map.ref.lat+y/6371000*180/Math.PI,'PLANE LONGITUDE':map.ref.lon+x/(6371000*Math.cos(map.ref.lat*Math.PI/180))*180/Math.PI});
 const c={x:(rw.lon-map.ref.lon)*Math.PI/180*6371000*Math.cos(map.ref.lat*Math.PI/180),y:(rw.lat-map.ref.lat)*Math.PI/180*6371000},u={x:Math.sin(rw.headingTrue*Math.PI/180),y:Math.cos(rw.headingTrue*Math.PI/180)};const at=s=>geo(c.x+u.x*s,c.y+u.y*s);
 const gnd={'SIM ON GROUND':1,'PLANE ALT ABOVE GROUND':0,'PLANE ALT ABOVE GROUND MINUS CG':0,'PLANE ALTITUDE':2114,'GROUND VELOCITY':0,'AIRSPEED INDICATED':0,'PLANE HEADING DEGREES TRUE':rw.headingTrue,'GPS GROUND TRUE TRACK':rw.headingTrue};
 await run(6,{...gnd,...at(-rw.lengthM/2+100)});const box=()=>r.D.querySelector('.sr20-sw-box')?.textContent;console.log('on runway:',box(),'| remaining',S['L:SR20_SW_RMNG_FT']);assert.match(box(),new RegExp(rw.primary));assert(Math.abs(S['L:SR20_SW_RMNG_FT']-(rw.lengthM-100)/.3048)<15);
 let s=-rw.lengthM/2+100;S['GENERAL ENG THROTTLE LEVER POSITION:1']=1;S['GENERAL ENG RPM:1']=2500;for(let v=0;v<60;v+=1){s+=v*.514*.5;await run(.5,{'GROUND VELOCITY':v,...at(s)})}assert.equal(S['L:SR20_SW_ALERT'],0,'normal takeoff is quiet');
 // a long straight named taxiway, takeoff power
 const pt=q=>(q.kind==='parking'?map.parkings:map.points)[q.i];const runs=map.paths.filter(p=>p.label&&(p.typeName==='PATH'||p.typeName==='TAXI')).map(p=>({a:pt(p.a),b:pt(p.b),l:p.label})).map(p=>({...p,L:Math.hypot(p.b.x-p.a.x,p.b.y-p.a.y)})).filter(p=>!map.runways.some(q=>{const cx=(q.lon-map.ref.lon)*Math.PI/180*6371000*Math.cos(map.ref.lat*Math.PI/180),cy=(q.lat-map.ref.lat)*Math.PI/180*6371000,h=q.headingTrue*Math.PI/180,mx=(p.a.x+p.b.x)/2-cx,my=(p.a.y+p.b.y)/2-cy;return Math.abs(mx*Math.cos(h)-my*Math.sin(h))<90&&Math.abs(mx*Math.sin(h)+my*Math.cos(h))<q.lengthM/2+90})).sort((a,b)=>b.L-a.L);const t=runs[0];const h=Math.atan2(t.b.x-t.a.x,t.b.y-t.a.y)*180/Math.PI;
 const tw=k=>geo(t.a.x+(t.b.x-t.a.x)*k,t.a.y+(t.b.y-t.a.y)*k);S['GENERAL ENG THROTTLE LEVER POSITION:1']=0;S['GENERAL ENG RPM:1']=700;await run(12,{...gnd,...tw(.1),'PLANE HEADING DEGREES TRUE':h,'GPS GROUND TRUE TRACK':h});console.log('on taxiway:',box(),t.l,Math.round(t.L)+'m');r.voices.length=0;
 S['GENERAL ENG THROTTLE LEVER POSITION:1']=1;S['GENERAL ENG RPM:1']=2500;for(let k=.1;k<.9&&!S['L:SR20_SW_ALERT'];k+=.02)await run(.5,{'GROUND VELOCITY':12+k*20,...tw(k)});await run(1);console.log('takeoff power on taxiway:',r.D.querySelector('.sr20-sw-alert')?.textContent,r.voices);assert.equal(S['L:SR20_SW_ALERT'],1);assert.deepEqual(r.voices,['TAXIWAY']);
 assert.deepEqual(r.e.errs,[]);console.log('PASS SurfaceWatch: runway and distance, quiet normal takeoff, taxiway takeoff alert with voice, bundled map');}
process.exit(0);
