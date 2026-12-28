// PFD: electrical alerts from the model's figures, and the guard that gives the MFD back
import {load,wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
const src=fs.readFileSync('/home/claude/sr22t-custom/src/34-sr22t-electrical.js','utf8'),al=fs.readFileSync('/home/claude/sr22t-custom/src/30-sr22t-alert-corrections.js','utf8');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
let now=1e6;const S={},keys=[];let h;const env=`const SR22T_CFG={electricalModel:true,alertCorrections:false},isPfdContext=true;const sdk={AnnunciationType:{Warning:'W',Caution:'C',Advisory:'A'},KeyEventManager:{getManager:()=>({then:f=>f({triggerKey:(...a)=>keys.push(a)})})}};const simNum=n=>S[n]||0;const SimVar={SetSimVarValue:(n,u,v)=>{S[n]=v}};const Date={now:()=>clock()};`;
const X=new Function('S','keys','clock',env+cut(src,'    /** PFD side.','    /** Engine page')+cut(al,'    const tksUsable','    const ALERT_FIXES')+al.slice(al.indexOf('    const ALERT_FIXES'),al.indexOf('return fixes;\n    };')+20)+';return {ALERT_FIXES,installElectricalGuard}')(S,keys,()=>now);
const F=X.ALERT_FIXES();const tick=(s,beat=true)=>{let r;for(let i=0;i<s*2;i++){now+=500;if(beat)S['L:SR22T_EL_BEAT']=(S['L:SR22T_EL_BEAT']||0)+1;r=Object.fromEntries(['elec-alt-1C','elec-alt-2C','m-bus-1C','m-bus-2C'].map(k=>[k,F[k]()]));h&&h()}return Object.values(r).map(Number).join('')};
Object.assign(S,{'L:SR22T_EL_A1':5,'L:SR22T_EL_A2':28,'L:SR22T_EL_M1':28,'L:SR22T_EL_M2':28.8});assert.equal(tick(30),'0000');
S['L:SR22T_EL_A2']=0;S['L:SR22T_EL_M2']=27.3;assert.equal(tick(15),'0000','not before 20 seconds');assert.equal(tick(10),'0100','ALT 2 alone: no other alert, as the flight manual says');
Object.assign(S,{'L:SR22T_EL_A2':28,'L:SR22T_EL_M2':28.8,'L:SR22T_EL_A1':0,'L:SR22T_EL_M1':24.3});assert.equal(tick(25),'1010','ALT 1 with M BUS 1');
Object.assign(S,{'L:SR22T_EL_A2':0,'L:SR22T_EL_M2':23.6});assert.equal(tick(25),'1111');
Object.assign(S,{'ELECTRICAL GENALT BUS AMPS:1':10,'ELECTRICAL GENALT BUS AMPS:2':10,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28});assert.equal(tick(10,false),'0000','stock figures when the MFD sends none');
X.installElectricalGuard({bus:{getSubscriber:()=>({on:()=>({atFrequency:()=>({handle:f=>{h=f}})})})}});
S['L:SR22T_EL_K40']=(1<<2)|(1<<6);tick(30);assert.equal(keys.length,0,'MFD code alive: leave it alone');tick(20,false);assert.deepEqual(keys.map(k=>[k[2],k[3]]),[[2,40],[6,40]]);tick(20,false);assert.equal(keys.length,2,'once');assert.equal(S['L:SR22T_EL_KEEP_MFD'],1);
console.log('PASS electrical alerts and MFD guard');process.exit(0);
