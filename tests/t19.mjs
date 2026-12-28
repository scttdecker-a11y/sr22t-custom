// CDI source at startup, through the real NavProcessor
import {load} from './lib.mjs'; import assert from 'assert';
function start(name,sim){
 const e=load('PFD',{title:'Cirrus SR22T G6 Custom'});const {msfssdk:sdk}=e.w,bus=e.bus,S=e.sim;Object.assign(S,sim);
 const cfg=new sdk.NavProcessorConfig();cfg.numGps=0;cfg.numAdf=1;cfg.additionalSources.push({srcId:{type:sdk.NavSourceType.Gps,index:1},hasCdi:true,hasDme:true,hasGlideslope:false,hasLocalizer:false,valid:true,activeBrg:false,activeCdi:false,bearing:null,distance:null,obs:null,toFrom:null,ident:null,deviation:null,init(){}});
 const np=new sdk.NavProcessor(bus,cfg);let shown;bus.getSubscriber().on('cdi_select').handle(v=>shown=v.type===sdk.NavSourceType.Gps?'GPS':'NAV'+v.index);
 e.ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}},fms:undefined,viewService:undefined,menuSystem:undefined};
 e.loadOurs();e.ps.callPlugins(p=>{try{p.onInstalled()}catch(x){}});np.init();bus.getPublisher().pub('init_cdi',true);
 let now=e.w.Date.now()+1000;e.w.Date.now=()=>now;const run=s=>{for(let i=0;i<s*10;i++){now+=100;bus.getPublisher().pub('simTime',now)}};
 const before=shown;run(.5);return {run,bus,get:()=>shown,before,S,name};
}
let a=start('ground',{'SIM ON GROUND':1,'GPS DRIVES NAV1':0});console.log('stock start:',a.before);assert.equal(a.before,'NAV1');a.run(4);console.log('after ours:',a.get());assert.equal(a.get(),'GPS');assert(a.S['GPS DRIVES NAV1']);
a.bus.getPublisher().pub('cdi_src_switch',true);const p=a.get();assert.notEqual(p,'GPS');a.run(30);assert.equal(a.get(),p,'pilot choice stays');
a=start('air',{'SIM ON GROUND':0,'GPS DRIVES NAV1':0});a.run(5);assert.equal(a.get(),'NAV1','air start untouched');a.S['SIM ON GROUND']=1;a.run(10);assert.equal(a.get(),'NAV1','not changed after landing');
a=start('gps',{'SIM ON GROUND':1,'GPS DRIVES NAV1':1});a.run(5);assert.equal(a.get(),'GPS');
console.log('PASS CDI startup');process.exit(0);
