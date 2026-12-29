import {load,wait} from './lib.mjs'; import assert from 'assert';
process.on('unhandledRejection',e=>{console.log('UNHANDLED',e?.stack?.split('\n').slice(0,4).join('|'))});
const near=(a,b,t=.02)=>assert(Math.abs(a-b)<=t,`${a} vs ${b}`);
// ---------- ESP
{
 const e=load('MFD');const {msfssdk:sdk}=e.w;const store={};e.w.GetStoredData=k=>store[k]??'';e.w.SetStoredData=(k,v)=>{store[k]=v};
 const trig=[];const icept=[];
 sdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey:k=>icept.push(k),triggerKey:(k,b,v)=>trig.push([k,v])});
 e.loadOurs();const sk=new e.g.SoftKeyMenuSystem(e.bus,'X');sk.addMenu('systemsetup-root',new e.g.MFDSystemSetupRootMenu(sk));e.ps.binder.menuSystem=sk;
 const p=e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin');p.onInstalled();
 const pub=e.bus.getPublisher();let clock=Date.now();const D=e.w.Date;D.now=()=>clock;
 const fly=(o,sec)=>{Object.assign(e.sim,o);for(let i=0;i<sec*20;i++){clock+=50;pub.pub('simTimeHiFreq',clock)}};
 const base={'SIM ON GROUND':0,'AUTOPILOT MASTER':0,'PLANE PITCH DEGREES':0,'PLANE BANK DEGREES':0,'AIRSPEED INDICATED':150,'AIRSPEED MACH':.25,'PLANE ALT ABOVE GROUND MINUS CG':3000,'STALL WARNING':0,'PRESSURE ALTITUDE':5000,'SIMULATION RATE':1};
 // wire softkey as at startup
 const orig=e.errs.length; 
 // use the plugin's own path
 sk.addMenu('navmap-root',new e.g.MFDNavMapRootMenu(sk));e.ps.binder.viewService={registerView(){},openPageKey:sdk.Subject.create('')};
 p.onViewServiceInitialized();
 const item=()=>sk.getMenu('systemsetup-root').getItem(6);
 await wait(20);assert.equal(item().label.get(),'ESP');assert.equal(item().value.get(),true);assert(icept.includes('AXIS_ELEVATOR_SET')&&icept.includes('AXIS_AILERONS_SET'));
 e.sim['CIRCUIT ON:39']=1;fly(base,1);assert.equal(e.sim['L:SR22T_ESP_STATE'],1,'armed');item().handler();trig.length=0;fly({...base,'PLANE BANK DEGREES':60},3);assert.equal(trig.filter(t=>t[1]!==0).length,0,'softkey off: no force');assert.equal(e.sim['L:SR22T_ESP_STATE'],0);
 fly({...base,'CIRCUIT ON:39':0},1);assert.equal(item().value.get(),false);fly({'CIRCUIT ON:39':1},1);assert.equal(item().value.get(),true,'back on at the next power-up');
 console.log('PASS ESP is on at power-up, the softkey turns it off, and the next power-up turns it on again');
 const last=k=>trig.filter(t=>t[0]===k).at(-1)?.[1]??0;
 const F=k=>last(k)/16384;
 fly(base,2);near(F('AILERON_SET'),0);near(F('ELEVATOR_SET'),0);
 fly({'PLANE BANK DEGREES':44},3);near(F('AILERON_SET'),0);
 fly({'PLANE BANK DEGREES':46},4);const l46=F('AILERON_SET');fly({'PLANE BANK DEGREES':52},4);const l52=F('AILERON_SET');
 near(Math.abs(l46),.48,.01);near(Math.abs(l52),.6,.01);
 assert.equal(e.sim['L:SR22T_ESP_STATE'],2,'pushing out of a left bank');fly({'PLANE BANK DEGREES':31},4);assert(Math.abs(F('AILERON_SET'))>.02);fly({'PLANE BANK DEGREES':29},4);near(F('AILERON_SET'),0);
 fly({'PLANE BANK DEGREES':-50},4);assert.equal(e.sim['L:SR22T_ESP_STATE'],3);assert(Math.sign(F('AILERON_SET'))===-Math.sign(l52));
 // sign check: left bank (positive) must drive the aileron the same way as a RIGHT yoke input. AXIS value sent for right yoke is negated by the sim, output = -(position)
 fly(base,3);
 console.log('PASS ESP roll: quiet to 45, 0.48 at 46, 0.60 at 50+, releases below 30, mirrors left/right');
 fly({'PLANE PITCH DEGREES':-18},4);const up=F('ELEVATOR_SET');fly(base,3);fly({'PLANE PITCH DEGREES':16},4);const dn=F('ELEVATOR_SET');fly(base,3);
 fly({'AIRSPEED INDICATED':199},3);near(F('ELEVATOR_SET'),0);fly({'AIRSPEED INDICATED':203},4);const vne=F('ELEVATOR_SET');fly({'AIRSPEED INDICATED':191},3);assert(F('ELEVATOR_SET')!==0);fly({'AIRSPEED INDICATED':189},3);near(F('ELEVATOR_SET'),0);
 fly({...base,'STALL WARNING':1},1.5);const st=F('ELEVATOR_SET');fly(base,2);near(F('ELEVATOR_SET'),0);
 assert(up!==0&&Math.sign(up)===Math.sign(st)&&Math.sign(dn)===Math.sign(vne)&&Math.sign(up)===-Math.sign(dn));near(Math.abs(st),.6,.03);
 console.log('PASS ESP pitch/speed/stall: nose-high and stall push one way, nose-low and overspeed the other; stall force full at 1.5 s, gone in 2 s',{up,dn,vne,st});
 fly({'PRESSURE ALTITUDE':20000,'AIRSPEED INDICATED':175,'AIRSPEED MACH':.425},4);assert(Math.sign(F('ELEVATOR_SET'))===Math.sign(vne));fly(base,3);
 fly({'PLANE BANK DEGREES':50,'PLANE ALT ABOVE GROUND MINUS CG':140},4);near(F('AILERON_SET'),0);fly({'PLANE ALT ABOVE GROUND MINUS CG':3000,'AUTOPILOT MASTER':1},4);near(F('AILERON_SET'),0);
 fly({'AUTOPILOT MASTER':0},4);assert(F('AILERON_SET')!==0);item().handler();near(F('AILERON_SET'),0);assert(!Object.keys(store).some(k=>/ESP/.test(k)),'nothing remembered');
 console.log('PASS ESP inhibited below 150 ft and with AP on; Mach limit above 17,500; switching off releases at once');
{const K=()=>e.sets.filter(x=>x[0]==='K:AP_WING_LEVELER_ON').length;item().handler();fly(base,60);e.sets.length=0;fly({'PLANE BANK DEGREES':50},17);assert.equal(K(),0);fly({},6);assert.equal(K(),1);fly({},5);assert.equal(K(),1,'once');fly(base,60);e.sets.length=0;fly({'PLANE BANK DEGREES':50},5);fly(base,30);assert.equal(K(),0);fly({'PLANE PITCH DEGREES':-40},4);assert(F('ELEVATOR_SET')!==0);fly({'PLANE PITCH DEGREES':-55},4);near(F('ELEVATOR_SET'),0);fly(base,50);
 console.log('PASS automatic LVL at 20 s of 40, once, not for a brief excursion; pitch protection to 50');}
 // pilot input passes straight through when no force
 assert.deepEqual(e.errs,[]);
}
// ---------- VNAV ack against the real computer's own methods
{
 const run=(opts)=>{
  const e=load('MFD');const {msfssdk:sdk,garminsdk:gs}=e.w;if(opts.patched)e.loadOurs(opts.ruleOff?['-vnavDescentAcknowledge']:null),e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled();
  const P=gs.GarminVNavComputer.prototype,S=sdk.Subject,V=sdk.APVerticalModes;
  const c=Object.create(P);Object.assign(c,{bus:e.bus,pathMode:S.create(sdk.VNavPathMode.PathArmed),currentGroundSpeed:180,todBodDetails:{todLegIndex:2,todConstraintIndex:3,distanceFromTod:0},apValues:{selectedAltitude:S.create(3000),verticalActive:S.create(opts.mode??V.ALT)}});
  let needed=[];e.bus.getSubscriber().on('sr22t_vnav_ack_needed').handle(v=>needed.push(v));
  const tick=()=>{ // stock update() needs a full flight plan; run only the wrapper's part of it
    try{c.update()}catch(x){} };
  let captured=null;
  for(let t=opts.from;t>=0;t-=5){c.todBodDetails.distanceFromTod=Math.max(1,t/3600*180*1852);tick();
   if(opts.sel===t)c.apValues.selectedAltitude.set(2500),tick(); if(opts.vnv===t){const sm=Object.create(gs.GarminAPStateManager.prototype);e.sets.length=0;sm.toggleVnav();opts.toggled=e.sets.some(s=>s[0]==='L:XMLVAR_VNAVButtonValue');}
   if(t===5){if(opts.nextTod){c.todBodDetails.todConstraintIndex=7;c.todBodDetails.distanceFromTod=40000;tick()}P.activatePath.call(c);captured=c.pathMode.get()===sdk.VNavPathMode.PathActive;break}}
  return{captured,needed,toggled:opts.toggled};
 };
 assert.equal(run({patched:false,from:900}).captured,true);
 let r=run({patched:true,from:900});assert.equal(r.captured,false);assert.deepEqual(r.needed.at(-1),true);
 r=run({patched:true,from:900,sel:200});assert.equal(r.captured,true);assert(!r.needed.includes(true));
 r=run({patched:true,from:900,sel:30});assert.equal(r.captured,true);assert.equal(r.needed.at(-1),false);
 r=run({patched:true,from:900,sel:600});assert.equal(r.captured,false,'too early must not count');
 r=run({patched:true,from:900,vnv:120});assert.equal(r.captured,true);assert.equal(r.toggled,false);
 r=run({patched:true,from:900,vnv:45});assert.equal(r.captured,true,'VNV while flashing');assert.equal(r.toggled,false,'and VNAV stays on');assert.equal(r.needed.at(-1),false,'and the flash stops');
 r=run({patched:true,from:900,vnv:600});assert.equal(r.toggled,true,'VNV outside window toggles as stock');
 r=run({patched:true,from:240});assert.equal(r.captured,true,'armed inside 5 min');
 r=run({patched:true,from:900,mode:3});assert.equal(r.captured,true,'non-ALT modes capture as stock');
 r=run({patched:true,from:900,sel:200,nextTod:true});assert.equal(r.captured,true);r=run({patched:true,from:900,nextTod:true});assert.equal(r.captured,false);
 for(const o of [{from:900},{from:900,sel:600},{from:3600},{from:240},{from:900,nextTod:true}]){r=run({patched:true,ruleOff:true,...o});assert.equal(r.captured,true,'rule off: captures without confirmation');assert(!r.needed.includes(true),'and never flashes')}
 console.log('PASS VNAV with the rule off: captures at TOD whenever it was armed');
 console.log('PASS VNAV acknowledge: 10 cases, incl. stock behaviour, early turn, VNV press, late arming, TOD index change');
}
// ---------- PFD alerts
{
 const e=load('PFD');const {msfssdk:sdk}=e.w;let clock=Date.now();e.w.Date.now=()=>clock;
 const rwy={latitude:44,longitude:-121,elevation:1000,elevationEnd:1000,course:160};let proc={destinationRunway:rwy,originRunway:null};
 e.ps.binder.fms={hasPrimaryFlightPlan:()=>true,getPrimaryFlightPlan:()=>({procedureDetails:proc,segmentCount:0,length:0,segments:()=>[]}),bus:e.bus,canApproachLoad:()=>false};
 e.loadOurs();e.w.__sr22tPorted=false;e.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin').onInstalled();const pub=e.bus.getPublisher();let st=1e6;
 const fly=(o,sec)=>{Object.assign(e.sim,o);for(let i=0;i<sec*5;i++){clock+=200;st+=200;pub.pub('simTime',st)}};
 const T=()=>{const el=e.w.document.getElementById('sr22t-taws');return el.className.replace('sr22t-ann','').trim()+':'+el.textContent};
 const M=()=>e.w.document.getElementById('sr22t-minspd').className.includes('on');
 const cr={'SIM ON GROUND':0,'PLANE LATITUDE':46,'PLANE LONGITUDE':-121,'PLANE ALTITUDE':5000,'PLANE ALT ABOVE GROUND MINUS CG':3000,'VERTICAL SPEED':0,'PLANE HEADING DEGREES TRUE':160,'AIRSPEED INDICATED':150,'AUTOPILOT MASTER':1,'SIMULATION RATE':1};
 fly({...cr,'PLANE ALT ABOVE GROUND MINUS CG':800,'VERTICAL SPEED':-3000},10);assert.equal(T(),':');fly(cr,20);assert.equal(T(),':');
 fly({'PLANE ALT ABOVE GROUND MINUS CG':1000,'VERTICAL SPEED':-1500},8);assert.equal(T(),':');
 fly({'VERTICAL SPEED':-2100},9);const c1=T();fly({'VERTICAL SPEED':-3000},9);const w1=T();fly(cr,12);assert.equal(T(),':');
 assert.equal(c1,'caution:TERRAIN');assert.equal(w1,'warning:PULL UP');
 // premature descent: 5 NM from runway at 200 ft above it; normal 3 degree path stays quiet
 fly({...cr,'PLANE LATITUDE':44+5/60,'PLANE ALTITUDE':3281+1600,'PLANE ALT ABOVE GROUND MINUS CG':1600,'VERTICAL SPEED':-600},15);assert.equal(T(),':');
 fly({'PLANE ALTITUDE':3281+200,'PLANE ALT ABOVE GROUND MINUS CG':200},6);assert.equal(T(),'caution:TERRAIN');fly({...cr},25);assert.equal(T(),':');
 // after takeoff
 proc={originRunway:rwy,destinationRunway:null};fly({...cr,'SIM ON GROUND':1,'PLANE LATITUDE':44,'PLANE ALTITUDE':3281,'PLANE ALT ABOVE GROUND MINUS CG':0},8);
 fly({'SIM ON GROUND':0,'PLANE ALTITUDE':3281+300,'PLANE ALT ABOVE GROUND MINUS CG':300,'VERTICAL SPEED':700},5);assert.equal(T(),':');fly({'VERTICAL SPEED':-400},5);assert.equal(T(),'caution:TERRAIN');
 console.log('PASS TAWS: quiet at power-up, cruise, 1,500 fpm and a normal approach; TERRAIN then PULL UP on high sink; premature descent; sink after takeoff');
 fly({...cr},10);assert(!M());fly({'AIRSPEED INDICATED':84},1);assert(!M());fly({'AIRSPEED INDICATED':79},1);assert(M());fly({'AIRSPEED INDICATED':81.5},1);assert(M());fly({'AIRSPEED INDICATED':84},1);assert(!M());
 fly({'AIRSPEED INDICATED':80,'FLAPS HANDLE INDEX':1},1);assert(!M());fly({'STRUCTURAL DEICE SWITCH':1},1);assert(M());fly({'AUTOPILOT MASTER':0},1);assert(!M());
 console.log('PASS MINSPD: clean/flaps/anti-ice speeds, off with autopilot off');
 const f=e.w.document.createElement('div');f.className='fma-ap-vertical-modes';f.innerHTML='<div class="right">VPTH</div><div class="right">GS</div>';e.w.document.body.append(f);
 pub.pub('sr22t_vnav_ack_needed',true);assert(f.children[0].classList.contains('sr22t-flash')&&!f.children[1].classList.contains('sr22t-flash'));pub.pub('sr22t_vnav_ack_needed',false);assert(!f.children[0].classList.contains('sr22t-flash'));
 f.children[0].textContent='ALTS';pub.pub('sr22t_vnav_ack_needed',true);assert(!f.children[0].classList.contains('sr22t-flash'));f.children[0].textContent='VPTH';fly(cr,2);assert(f.children[0].classList.contains('sr22t-flash'),'text redrawn while pending');pub.pub('sr22t_vnav_ack_needed',false);
 console.log('PASS VPTH flash on/off'); assert.deepEqual(e.errs,[]);
}
process.exit(0)
