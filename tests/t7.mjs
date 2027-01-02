// Closed-loop autopilot test: the real G1000 autopilot flying a point-mass SR22T-like airplane.
import {load,wait} from './lib.mjs'; import assert from 'assert';
process.on('unhandledRejection',e=>console.log('UNHANDLED',e?.stack?.split('\n').slice(0,4).join('|')));
const R=Math.PI/180,KT=.514444,FT=.3048;
export async function rig(patched,cfgPatch){
 const e=load('MFD',{});const {msfssdk:sdk,garminsdk:gs}=e.w;
 let t=1000;e.w.Date.now=()=>t*1000;const keys=[];sdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey(){},triggerKey:(k,b,...v)=>{keys.push([k,...v]);return Promise.resolve()}});
 if(patched){e.loadOurs();e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled()}
 Object.defineProperty(e.w.performance,'now',{value:()=>t*1000,configurable:true});
 const calc=new sdk.FlightPathCalculator(new sdk.FacilityLoader(sdk.FacilityRepository.getRepository(e.bus)),{defaultClimbRate:500,defaultSpeed:120,bankAngle:[[10,40],[40,100]],holdBankAngle:null,courseReversalBankAngle:null,turnAnticipationBankAngle:null,maxBankAngle:25,airplaneSpeedMode:0},e.bus);
 const planner=sdk.FlightPlanner.getPlanner(e.bus,{calculator:calc});const cfg=new gs.GarminAPConfig(e.bus,{flightDirectorCount:1});const sm=new gs.GarminAPStateManager(e.bus,cfg);
 const ap=new e.g.G1000Autopilot(e.bus,planner,cfg,sm,{});await wait(5);ap.autopilotInitialized=true;
 const S=e.sim,pub=e.bus.getPublisher(),V=sdk.APVerticalModes,L=sdk.APLateralModes;
 const events=[];const usp=[],osp=[];e.bus.getSubscriber().on('sr22t_usp').handle(v=>usp.push([+(t-1000).toFixed(1),v]));e.bus.getSubscriber().on('sr22t_osp').handle(v=>osp.push([+(t-1000).toFixed(1),v]));
 const m=1633,Sw=13.5;const st={v:150*KT,gam:0,alt:6000*FT,pitch:3*R,bank:0,power:.6,a:0,stallAoa:13};
 const rho=h=>1.225*Math.pow(1-2.25577e-5*h,4.2559);
 const push=()=>{const r=rho(st.alt),ias=st.v*Math.sqrt(r/1.225)/KT,al=st.pitch-st.gam,hf=st.alt/FT,c=340.3*Math.sqrt(Math.max(.75,1-2.25577e-5*st.alt));
  Object.assign(S,{'E:SIMULATION TIME':t,'E:ABSOLUTE TIME':t,'E:SIMULATION RATE':1,'AIRSPEED INDICATED':ias,'AIRSPEED TRUE':st.v/KT,'AIRSPEED MACH':st.v/c,'INDICATED ALTITUDE':hf,'PRESSURE ALTITUDE':hf,'PLANE ALTITUDE':hf,'RADIO HEIGHT':hf-1000,
   'VERTICAL SPEED':st.v*Math.sin(st.gam)/FT*60,'VELOCITY WORLD Y':st.v*Math.sin(st.gam)/FT*60,'PLANE PITCH DEGREES':-st.pitch/R,'ATTITUDE INDICATOR PITCH DEGREES':-st.pitch/R,'PLANE BANK DEGREES':st.bank,'ATTITUDE INDICATOR BANK DEGREES':st.bank,
   'INCIDENCE ALPHA':al/R,'ACCELERATION BODY Z':st.a,'VELOCITY BODY Z':st.v,'GROUND VELOCITY':st.v/KT,'STALL WARNING':al/R>st.stallAoa?1:0,'SIM ON GROUND':0,'AMBIENT PRESSURE':1013.25*Math.pow(1-2.25577e-5*st.alt,5.2559)});
  pub.pub('ap_altitude_selected_1',S['AUTOPILOT ALTITUDE LOCK VAR:1']??0);pub.pub('ap_ias_selected',S['K:AP_SPD_VAR_SET']??S.selias??0);pub.pub('ap_vs_selected',S.selvs??0);pub.pub('ap_pitch_selected',S['AUTOPILOT PITCH HOLD REF']??0);S['AUTOPILOT AIRSPEED HOLD VAR']=S['K:AP_SPD_VAR_SET']??S.selias??0;};
 const step=dt=>{push();ap.update();
  const pr=-(S['AUTOPILOT PITCH HOLD REF']??0)*R,br=S['AUTOPILOT BANK HOLD REF']??0;st.pitch+=Math.max(-5*R,Math.min(5*R,(pr-st.pitch)*1.5))*dt;st.bank+=Math.max(-10,Math.min(10,(br-st.bank)*1.5))*dt;
  const q=.5*rho(st.alt)*st.v*st.v,al=st.pitch-st.gam;let cl=.25+5*al;if(al>16*R)cl=Math.max(.6,1.65-4*(al-16*R));const cd=.026+.055*cl*cl+(al>16*R?.15:0),T=Math.min(315*745.7*.8*st.power/Math.max(st.v,30),3200);
  st.a=T/m*Math.cos(al)-q*Sw*cd/m-9.81*Math.sin(st.gam);st.gam+=(q*Sw*cl*Math.cos(st.bank*R)+T*Math.sin(al)-m*9.81*Math.cos(st.gam))/(m*st.v)*dt;st.v=Math.max(20,st.v+st.a*dt);st.alt+=st.v*Math.sin(st.gam)*dt;t+=dt};
 const run=(sec,each)=>{for(let i=0;i<sec*20;i++){step(.05);each&&each(S,t-1000)}};
 const mode=(v,l)=>{sm.apMasterOn.set(true);sm.isAnyFlightDirectorOn.set?.(true);pub.pub('ap_master_status',true);S['AUTOPILOT MASTER']=1;push();ap.update();if(l!==undefined)ap.lateralModes.get(l).activate();ap.verticalModes.get(v).activate()};
 return{e,ap,sm,sdk,S,st,run,mode,V,L,usp,osp,keys,pub,time:()=>t,adv:x=>{t+=x},push,events};
}
const f=x=>x.toFixed(0);
if(process.argv[1].endsWith('t7.mjs')){
 const sum=async(name,patched,setup,phases)=>{const r=await rig(patched);setup(r);let min=1e9,max=0,stallT=0,maxBankUsp=0,maxD=0,lp;
  const each=S=>{const i=S['AIRSPEED INDICATED'];min=Math.min(min,i);max=Math.max(max,i);if(S['STALL WARNING'])stallT+=.05;const p=S['AUTOPILOT PITCH HOLD REF'];if(lp!==undefined)maxD=Math.max(maxD,Math.abs(p-lp));lp=p};
  const out=[];for(const [sec,fn] of phases){fn&&fn(r);r.run(sec,each);out.push(`${f(r.S['AIRSPEED INDICATED'])}kt ${f(r.S['INDICATED ALTITUDE'])}ft vs${f(r.S['VERTICAL SPEED'])} ${r.V[r.ap.apValues.verticalActive.get()]} bank${f(r.st.bank)}`)}
  console.log((patched?'custom ':'stock  ')+name,'| min',f(min),'max',f(max),'stall s',stallT.toFixed(1),'| step',maxD.toFixed(2),'|',out.join(' -> '),'| usp',JSON.stringify(r.usp),'osp',JSON.stringify(r.osp));return{r,min,max,stallT,out}};
 const res={};
 for(const p of [false,true]){
  res['alt'+p]=await sum('ALT, power idle then full',p,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=6000;r.S.selhdg=0;r.ap.apValues.capturedAltitude.set(6000);r.mode(r.V.ALT,r.L.ROLL)},[[20],[60,r=>r.st.power=.08],[60],[90,r=>r.st.power=1]]);
  res['vs'+p]=await sum('VS +700, low power then full',p,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=14000;r.S.selvs=700;r.mode(r.V.VS,r.L.ROLL)},[[100,r=>r.st.power=.25],[60,r=>r.st.power=1]]);
  res['pit'+p]=await sum('PIT 9 up, low power then full',p,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=14000;r.st.pitch=9*R;r.mode(r.V.PITCH,r.L.ROLL)},[[100,r=>r.st.power=.2],[60,r=>r.st.power=1]]);
  res['dive'+p]=await sum('VS -2500 with power',p,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=2000;r.st.alt=15000*FT;r.S.selvs=-2500;r.mode(r.V.VS,r.L.ROLL)},[[90,r=>r.st.power=.85],[60,r=>r.st.power=.2]]);
  res['cruise'+p]=await sum('normal cruise and climb',p,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=6000;r.ap.apValues.capturedAltitude.set(6000);r.mode(r.V.ALT,r.L.ROLL)},[[60],[60,r=>{r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;r.st.power=1;r.S.selvs=800;r.push();r.ap.verticalModes.get(r.V.VS).activate()}],[120]]);
 }
 const T=k=>res[k+'true'],F=k=>res[k+'false'];
 assert.deepEqual(T('cruise').out,F('cruise').out,'normal flight must be identical to stock');assert.equal(T('cruise').r.usp.length,0);
 assert(F('alt').stallT>60&&T('alt').stallT<6,'stock stalls, custom recovers');assert(T('vs').min>=77&&T('pit').min>=78&&T('dive').max<=188&&F('dive').max>200);
 assert(Math.abs(T('alt').r.S['INDICATED ALTITUDE']-6000)<30,'recaptures altitude');assert.deepEqual(T('alt').r.usp.map(x=>x[1]),[2,0]);
 { // stall while banked in heading mode: wings level, then the turn resumes
  const r=await rig(true);r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=6000;r.ap.apValues.capturedAltitude.set(6000);r.mode(r.V.ALT,r.L.ROLL);const d=r.ap.apDriver;let want=20;const lat=r.ap.lateralModes.get(r.L.ROLL);const u=lat.update;lat.update=function(){this.driveBank(want)};
  r.st.power=.08;r.run(45);const b0=r.st.bank;let seen=false,lev=99;r.run(85,()=>{if(r.usp.at(-1)?.[1]===2){seen=true;lev=Math.min(lev,Math.abs(r.st.bank))}});r.st.power=1;r.run(90);
  assert(b0>15&&seen&&lev<1.5&&r.st.bank>18&&r.usp.at(-1)[1]===0);console.log('PASS wings level during altitude-critical protection, turn resumes after');}
 { // PIT wheel while protected
  const r=await rig(true);r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=14000;r.st.pitch=9*R;r.st.power=.2;r.mode(r.V.PITCH,r.L.ROLL);r.run(80);const c=r.ap.apDriver._sr22tProt;assert.equal(c.managed,true);const ref=c.ref;const cur=r.S['AUTOPILOT PITCH HOLD REF'];
  r.ap.apDriver.setPitch(cur+.5);assert(Math.abs(c.ref-(ref+.5))<.06);r.run(5);assert(Math.abs(c.ref-(ref+.5))<.06,'echo must not move the reference');
  r.ap.verticalModes.get(r.V.VS).activate();r.run(2);assert.equal(c.managed,false);console.log('PASS PIT reference: wheel moves it, echo does not, mode change clears it');}
 { // failure inside the module falls back to stock
  const r=await rig(true);r.S['AUTOPILOT ALTITUDE LOCK VAR:1']=9000;r.S.selvs=500;r.mode(r.V.VS,r.L.ROLL);r.run(5);r.ap.apDriver._sr22tProt.prot.limit=()=>{throw Error('x')};r.run(40);assert(Math.abs(r.S['VERTICAL SPEED']-500)<60);console.log('PASS internal failure leaves stock guidance flying');}
 { // hypoxia from FL220 with no pilot
  const r=await rig(true);const S=r.S;const states=[];r.e.bus.getSubscriber().on('sr22t_hypoxia').handle(v=>states.push([Math.round(r.time()-1000),v,Math.round(S['INDICATED ALTITUDE'])]));
  S['AUTOPILOT ALTITUDE LOCK VAR:1']=22000;r.st.alt=22000*FT;r.st.v=190*KT;r.st.power=.85;r.ap.apValues.capturedAltitude.set(22000);r.mode(r.V.ALT,r.L.ROLL);
  const tick=()=>r.pub.pub('simTime',r.time()*1000);let seen=0;const go=async(s,w)=>{for(let i=0;i<s;i++){r.run(1,()=>{tick()});if(states.length!==seen){seen=states.length;r.run(1,tick);await wait(1200)}if(w&&w())return}};
  await go(580);assert.equal(states.length,0);r.pub.pub('hEvent','AS1000_MFD_SOFTKEYS_3');await go(590);assert.equal(states.length,0,'softkey resets');
  r.pub.pub('hEvent','AS1000_MID_COM_1_Push');await go(15);assert.equal(states.at(-1)?.[1],1,'audio panel does not count');
  S['AUTOPILOT HEADING LOCK DIR']=77;await go(2);assert.equal(states.at(-1)[1],0,'heading knob resets');
  states.length=0;seen=0;const t0=r.time();let vmax=0;await go(2400,()=>{vmax=Math.max(vmax,S['AIRSPEED INDICATED']);return states.at(-1)?.[1]===7});
  console.log('descent log [s, state, ft]',JSON.stringify(states),'max',f(vmax),'KIAS mode',r.V[r.ap.apValues.verticalActive.get()]);
  assert.deepEqual(states.map(x=>x[1]),[1,2,3,4,5,6,7]);const s=k=>states.find(x=>x[1]===k);assert(Math.abs(s(2)[0]-s(1)[0]-60)<=2&&Math.abs(s(4)[0]-s(3)[0]-60)<=2&&Math.abs(s(6)[0]-s(5)[0]-240)<=2);
  await go(60);assert(Math.abs(S['INDICATED ALTITUDE']-12500)<60);assert.equal(r.V[r.ap.apValues.verticalActive.get()],'ALT');
  r.pub.pub('hEvent','AS1000_MFD_SOFTKEYS_3');await go(2);assert.equal(states.at(-1)[1],7,'softkeys do not cancel a descent');S['AUTOPILOT MASTER']=0;await go(2);assert.equal(states.at(-1)[1],0);
  // VNAV constraint capture on the way down must not stop it
  assert(vmax<189);assert.deepEqual(r.e.errs,[]);console.log('PASS hypoxia: timing, resets, both level-offs, only autopilot disconnect cancels');}
 console.log('done');process.exit(0)}
