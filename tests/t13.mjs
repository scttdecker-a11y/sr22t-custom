// PFD: corrected stock alerts, oxygen, brakes, TKS alerts, status messages, autopilot disconnect, flight plan fixes
import {load,wait} from './lib.mjs'; import {boot} from './boot3.mjs'; import assert from 'assert';
process.on('unhandledRejection',e=>{console.log('UNHANDLED',e&&e.stack?e.stack.split('\n').slice(0,4).join(' | '):e)});
async function rig(ours,first=true){
 const e=load('PFD',{title:'Cirrus SR22T G6 Custom'});const {msfssdk:sdk,garminsdk:gs}=e.w,g=e.g,bus=e.bus,ps=e.ps,S=e.sim;let now=Date.now(),id=1;const q=new Map();e.w.Date.now=()=>now;
 e.w.setInterval=(f,ms=0)=>{q.set(++id,{f,ms:Math.max(ms,10),at:now+ms,rep:1});return id};e.w.setTimeout=(f,ms=0,...a)=>{q.set(++id,{f:()=>f(...a),ms,at:now+ms});return id};e.w.clearInterval=e.w.clearTimeout=i=>q.delete(i);
 const D=e.w.document;for(const i of ['warnings','InstrumentsContainer','CenterBarBottomMiddle','CenterBarTopRight']){const d=D.createElement('div');d.id=i;D.body.append(d)}
 Object.assign(S,{'SIM ON GROUND':0,'STALL ALPHA':15,'ZERO LIFT ALPHA':-2,'INCIDENCE ALPHA':3,'AIRSPEED INDICATED':140,'AIRSPEED TRUE':150,'ENG OIL PRESSURE:1':45,'GENERAL ENG RPM:1':2400,'GENERAL ENG COMBUSTION:1':1,'ENG FUEL FLOW GPH:1':20,'L:WT1000_TKS_QtyLeft':4,'L:WT1000_TKS_QtyRight':4,'AMBIENT TEMPERATURE':59,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28,'CIRCUIT ON:39':1,'FUEL LEFT QUANTITY':40,'FUEL RIGHT QUANTITY':40});
 const loader=new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(bus));const calc=new sdk.FlightPathCalculator(loader,{defaultClimbRate:300,defaultSpeed:120,bankAngle:20,holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},bus);
 const fms=new gs.Fms(false,bus,sdk.FlightPlanner.getPlanner(bus,calc));const pubs=[];
 ps.binder={bus,backplane:{addPublisher(n,p){pubs.push(p);p.startPublish()},addInstrument(){}},fms,viewService:new g.PFDViewService(bus),menuSystem:new g.SoftKeyMenuSystem(bus,'AS1000_PFD_SOFTKEYS_'),navIndicatorController:{}};
 const cas=new Map(),names={},pub=bus.getPublisher(),sub=bus.getSubscriber();
 const casSys=new sdk.CasSystem(bus,true);const act=new Set();
 sub.on('cas_register_alert').handle(a=>names[a.uuid]=a);sub.on('cas_activate_alert').handle(a=>act.add(names[a.key.uuid].message+':'+a.priority+'|'+a.key.uuid));sub.on('cas_deactivate_alert').handle(a=>act.delete(names[a.key.uuid].message+':'+a.priority+'|'+a.key.uuid));
 if(ours&&first)e.loadOurs();e.loadSr();if(ours&&!first)e.loadOurs();for(const p of ps.plugins)try{p.onInstalled()}catch(x){e.errs.push(p.constructor.name+x.stack.split('\n').slice(0,2))}
 const P=['AdcPublisher','EISPublisher','ControlSurfacesPublisher','AntiIcePublisher'].filter(k=>sdk[k]).map(k=>{const p=new sdk[k](bus);p.startPublish();return p}).concat(pubs);
 const run=(sec,o={},step=.1)=>{Object.assign(S,o);for(let i=0;i<sec/step;i++){now+=step*1000;for(const p of P)p.onUpdate();pub.pub('ias',S['AIRSPEED INDICATED']||0);pub.pub('simTime',now);pub.pub('simTimeHiFreq',now);pub.pub('realTime',now);for(const [k,t] of [...q])if(t.at<=now&&q.has(k)){t.rep?t.at=now+t.ms:q.delete(k);t.f()}}};
 return{e,S,run,act,names,pub,D,sdk,gs,g,fms,ps};
}
const W=0,C=1,A=2;
const stock=await rig(false),R=await rig(true);console.log('priorities',R.sdk.AnnunciationType.Warning,R.sdk.AnnunciationType.Caution,R.sdk.AnnunciationType.Advisory,'| errs',stock.e.errs,R.e.errs);
const w=R.sdk.AnnunciationType.Warning,c=R.sdk.AnnunciationType.Caution,a=R.sdk.AnnunciationType.Advisory;
const both=(sec,o,step)=>{stock.run(sec,o,step);R.run(sec,o,step)};const has=(r,m,p)=>[...r.act].some(x=>x.startsWith(m+':'+p+'|'));
const row=(name,m,p,expS,expR)=>{const s=has(stock,m,p),r=has(R,m,p);console.log(`${name}: stock ${s?'ON':'off'}, custom ${r?'ON':'off'}`);assert.equal(s,expS,name+' stock');assert.equal(r,expR,name+' custom')};
both(2);
// 80 KIAS stall 72: alpha for V: frac=(Vs/V)^2
const alpha=(v,vs)=>-2+17*(vs/v)**2;
both(1,{'AIRSPEED INDICATED':80,'INCIDENCE ALPHA':alpha(80,65)});row('15 kt above the stall','STALL',w,false,false);both(1,{'AIRSPEED INDICATED':69.5,'INCIDENCE ALPHA':alpha(69.5,65)});row('4.5 kt above','STALL',w,false,true);both(1,{'AIRSPEED INDICATED':64,'INCIDENCE ALPHA':alpha(64,65)});row('stalled','STALL',w,true,true);both(1,{'AIRSPEED INDICATED':140,'INCIDENCE ALPHA':3});row('recovered','STALL',w,false,false);
both(1,{'ENG OIL PRESSURE:1':25,'GENERAL ENG RPM:1':700});row('25 psi at idle','OIL PRESS',c,true,false);both(1,{'GENERAL ENG RPM:1':1100});row('25 psi at 1,100 RPM','OIL PRESS',c,true,true);both(1,{'ENG OIL PRESSURE:1':45,'GENERAL ENG RPM:1':2400});
both(7,{'FLAPS HANDLE INDEX':1,'AIRSPEED INDICATED':153});row('flaps 50% at 153 KIAS','FLAP OVERSPEED',c,true,false);
assert(!has(R,'FLAP OVERSPEED',c));both(7,{'AIRSPEED INDICATED':157});assert(has(R,'FLAP OVERSPEED',c));both(7,{'FLAPS HANDLE INDEX':2,'AIRSPEED INDICATED':113});assert(!has(R,'FLAP OVERSPEED',c));both(1,{'FLAPS HANDLE INDEX':0,'AIRSPEED INDICATED':140});
both(1,{'ENG FUEL FLOW GPH:1':41.4});assert(has(R,'FUEL FLOW',w));both(1,{'ENG FUEL FLOW GPH:1':38,'L:SR22T_FF_EXTRA':4});assert(has(R,'FUEL FLOW',w));both(1,{'ENG FUEL FLOW GPH:1':20,'L:SR22T_FF_EXTRA':0});assert(!has(R,'FUEL FLOW',w));
both(1,{'L:WT1000_TKS_CurrentMode':1,'AIRSPEED INDICATED':160,'AIRSPEED TRUE':210});assert(has(R,'ANTI ICE SPEED',c));both(1,{'AIRSPEED TRUE':190});assert(!has(R,'ANTI ICE SPEED',c));
both(1,{'L:WT1000_TKS_QtyLeft':.7,'L:WT1000_TKS_QtyRight':3});assert(has(R,'ANTI ICE QTY',c),'imbalance over 1 gal');both(1,{'L:WT1000_TKS_TankMode':1,'L:WT1000_TKS_QtyRight':1.2});assert(has(R,'ANTI ICE QTY',c),'selected tank low');both(1,{'L:WT1000_TKS_TankMode':0});assert(!has(R,'ANTI ICE QTY',c));both(1,{'L:WT1000_TKS_QtyLeft':.2,'L:WT1000_TKS_QtyRight':.2});assert(has(R,'ANTI ICE QTY',w));
R.run(7,{'L:SR22T_TKS_LOWFLOW':1});console.log(R.names['sr22t-tks-flow'].debounceTime);assert(has(R,'ANTI ICE FLOW',w));R.run(1,{'L:SR22T_TKS_LOWFLOW':0});both(1,{'L:WT1000_TKS_CurrentMode':0,'L:WT1000_TKS_QtyLeft':4,'L:WT1000_TKS_QtyRight':4});
assert.deepEqual([...R.act].filter(x=>/STALL|OIL|FLAP|FUEL FLOW|ANTI/.test(x)),[]);
{const r2=await rig(true,true);assert(r2.sdk.CasAlertTransporter.__sr22tFixes)}
console.log('PASS corrected alerts against the stock alert plugin');
// oxygen
R.run(1700,{'PRESSURE ALTITUDE':13000},1);assert(!has(R,'OXYGEN RQD',c));R.run(120,{},1);assert(has(R,'OXYGEN RQD',c)&&!has(R,'OXYGEN RQD',w));R.run(2,{'PRESSURE ALTITUDE':14100});assert(has(R,'OXYGEN RQD',w));R.run(2,{'L:SR22T_OXYGEN_ON':1});assert(!has(R,'OXYGEN RQD',w)&&!has(R,'OXYGEN RQD',c));
R.run(2,{'PRESSURE ALTITUDE':0,'SIM ON GROUND':1,'GENERAL ENG COMBUSTION:1':0});assert(has(R,'OXYGEN LEFT ON',a));R.run(1,{'L:SR22T_OXYGEN_ON':0,'GENERAL ENG COMBUSTION:1':1});for(const [psi,alt,on,want] of [[1700,13000,1,''],[790,13000,1,'C'],[390,13000,1,'W'],[790,5000,0,'A'],[390,5000,0,'A'],[790,5000,1,'C'],[810,13000,0,''],[100,5000,1,'W']]){R.run(2,{'L:SR22T_OXY_LIVE':1,'L:SR22T_OXY_PSI':psi,'PRESSURE ALTITUDE':alt,'L:SR22T_OXYGEN_ON':on,'SIM ON GROUND':0});const got=(has(R,'OXYGEN QTY',w)?'W':'')+(has(R,'OXYGEN QTY',c)?'C':'')+(has(R,'OXYGEN QTY',a)?'A':'');assert.equal(got,want,`OXYGEN QTY ${psi} ${alt} ${on}`);assert(!has(R,'OXYGEN FAULT',w))}
R.run(8,{'L:SR22T_OXY_PSI':150,'PRESSURE ALTITUDE':15000,'L:SR22T_OXYGEN_ON':1});assert(has(R,'OXYGEN FAULT',w));R.run(2,{'L:SR22T_OXY_PSI':1800,'PRESSURE ALTITUDE':0,'L:SR22T_OXYGEN_ON':0,'SIM ON GROUND':1});assert(!has(R,'OXYGEN FAULT',w)&&!has(R,'OXYGEN QTY',w));
console.log('PASS oxygen alerts');
// brakes
const T=()=>Math.max(R.S['L:SR22T_BRAKE_TEMP_L'],R.S['L:SR22T_BRAKE_TEMP_R']);const stopFrom=(kt,p)=>{let v=kt;while(v>1){R.run(.5,{'GROUND VELOCITY':v,'BRAKE LEFT POSITION':p,'BRAKE RIGHT POSITION':p});v-=(p*3.9+.35)*.5/.5144}R.run(1,{'GROUND VELOCITY':0,'BRAKE LEFT POSITION':0,'BRAKE RIGHT POSITION':0})};
const t0=T();stopFrom(65,.4);console.log('normal landing',t0,'->',T());assert(T()<230&&!has(R,'BRAKE TEMP',c));R.run(1800,{},2);stopFrom(80,1);const t1=T();stopFrom(80,1);console.log('hard stop',t1,'second',T());R.run(8);assert(T()>=270&&(has(R,'BRAKE TEMP',c)||has(R,'BRAKE TEMP',w)));
R.run(3600,{},2);assert(!has(R,'BRAKE TEMP',c)&&!has(R,'BRAKE TEMP',w));let m=0;while(!has(R,'BRAKE TEMP',c)&&m<30){R.run(60,{'GROUND VELOCITY':22,'BRAKE LEFT POSITION':.1,'BRAKE RIGHT POSITION':.1});m++}console.log('riding 10% brake at 22 kt: caution after min',m,T());m=0;R.run(1800,{'BRAKE LEFT POSITION':0,'BRAKE RIGHT POSITION':0},2);for(let i=0;i<10;i++){R.run(8,{'GROUND VELOCITY':15,'BRAKE LEFT POSITION':.15,'BRAKE RIGHT POSITION':0});R.run(52,{'BRAKE LEFT POSITION':0})}console.log('10 min taxi with taps',T());assert(T()<200);{R.run(3600,{'GROUND VELOCITY':0,'BRAKE LEFT POSITION':0,'BRAKE RIGHT POSITION':0},2);const b=T();R.run(900,{'GROUND VELOCITY':20,'BRAKE LEFT POSITION':.02,'BRAKE RIGHT POSITION':.02},1);assert(T()<=b+1,'pedal noise adds no heat')}console.log('PASS brake temperature');
// status messages
R.ps.plugins.find(p=>p.constructor.name==="Sr20NavStatusPlugin").onViewServiceInitialized();const N=R.e.w.__sr20NavStatus;console.log("nav",!!N,R.e.errs,Object.keys(R.gs).filter(k=>/WaypointAlert/.test(k)));assert(N&&N.computer,'status computer runs');const X=R.gs.WaypointAlertingState;assert.equal(N.text({newState:X.RightTurnInSeconds,courseMag:21},8),'Turn right to 021° in 8 seconds');const el=R.D.createElement('div');el.className='waypoint-alerter';R.D.body.append(el);N.el=el;N.computer.state={get:()=>({newState:X.HoldTeardrop})};R.run(1);assert.equal(el.textContent,'Hold teardrop');
R.pub.pub('vnav_track_alert','TodOneMinute');const td=R.D.querySelector('.sr20-vertical-track-alert');assert.equal(td.textContent,'TOD within 1 minute');assert.equal(td.style.display,'flex');R.run(11);assert.equal(td.style.display,'none');console.log('PASS status messages');
// autopilot disconnect, PFD half
{const {S}=R;const slot=Object.create(R.g.FmaApSlot.prototype);const mk=()=>({instance:R.D.createElement('div')});slot.apEl=mk();slot.divEl=mk();const beat=()=>{S['E:SIMULATION TIME']=(S['E:SIMULATION TIME']||100)+.1;S['L:SR20_APD_HB']=S['E:SIMULATION TIME']};const go=s=>{for(let i=0;i<s*10;i++){beat();R.run(.1)}};
 slot.onApChanged(true);go(1);S['AUTOPILOT MASTER']=0;slot.onApChanged(false);const cl=()=>slot.apEl.instance.className;console.log('stock class',cl());S['L:SR20_APD_KIND']=1;S['L:SR20_APD_GEN']=1;S['L:SR20_APD_STATE']=1;go(1);assert(/fma-ap-yd-alert/.test(cl())&&!/auto/.test(cl()),'manual stays yellow');go(6);
 slot.onApChanged(true);go(1);slot.onApChanged(false);S['L:SR20_APD_KIND']=2;S['L:SR20_APD_GEN']=2;S['L:SR20_APD_STATE']=1;go(1);assert(/sr20-ap-auto-alert/.test(cl()));go(30);assert(/sr20-ap-auto-alert/.test(cl()),'until acknowledged');S['L:SR20_APD_STATE']=0;go(1);assert(!/sr20-ap-auto/.test(cl()));console.log('PASS PFD autopilot disconnect: yellow manual, red/white until acknowledged')}
// fms
{const F=R.gs.Fms.prototype;assert(F.__sr20DtoFix&&F.__sr20LoadFix&&F.__sr20MissedFix);const l=R.fms.createDTODirectLeg(R.sdk.ICAO.value('W','','','AAAAA'));assert.equal(l.course,0);
 R.fms.getFlightPlan;await R.fms.initPrimaryFlightPlan?.();assert.equal(R.fms.canApproachLoad(),true);assert(R.g.NumberInput.prototype.__sr20MinsEntry);console.log('PASS flight plan fixes in place')}
assert.deepEqual(R.e.errs.filter(x=>!/TAWS: could not start Error: not ready/.test(x)),[]);   // no PFD element in this rig; t10 covers TAWS
// MFD half of the disconnect logic, with real key events
{const {e,sk}=await boot(true);const S=e.sim,w=e.w,pub=e.bus.getPublisher(),D=w.__sr20ApDisc;assert(D);const host=w.document.createElement('wtg1000-mfd');host.bus=e.bus;host.pluginSystem=e.ps;w.document.body.append(host);await wait(700);assert(D.mfd,'installed on the MFD');
 const cyc=async(f,exp,name)=>{pub.pub('ap_master_status',true);await wait(300);f();await wait(400);console.log(name,'kind',S['L:SR20_APD_KIND'],'state',S['L:SR20_APD_STATE']);assert.equal(S['L:SR20_APD_KIND'],exp,name)};
 const key=(k,v)=>pub.pub('key_intercept',{key:k,value0:v});
 await cyc(()=>{key('AUTOPILOT_OFF');pub.pub('ap_master_status',false)},1,'AP DISC button');await cyc(()=>pub.pub('ap_master_status',false),2,'servo failure');assert.equal(S['L:SR20_APD_STATE'],1);key('AUTOPILOT_OFF');await wait(50);assert.equal(S['L:SR20_APD_STATE'],0,'acknowledged');
 await cyc(()=>{S['L:SR20_AP_OFF_INTENT']=2123;key('AUTOPILOT_OFF');pub.pub('ap_master_status',false)},2,'our failure module');key('ELEV_TRIM_UP');await wait(50);assert.equal(S['L:SR20_APD_STATE'],0);
 await cyc(()=>{key('ELEV_TRIM_UP');pub.pub('ap_master_status',false)},1,'electric trim');assert.deepEqual(e.errs,[]);console.log('PASS disconnect logic on the MFD')}
process.exit(0);
