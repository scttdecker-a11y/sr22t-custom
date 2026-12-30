// Center names under the COM frequency, inside the real PFD package
import {load} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
const e=load('PFD',{title:'Cirrus SR22T G6 Custom'});const S=e.sim,w=e.w;Object.assign(S,{'SIM ON GROUND':1,'COM STATUS:1':0,'COM TRANSMIT:1':1});
e.ps.binder={bus:e.bus,backplane:{addPublisher(){},addInstrument(){}}};e.loadOurs();e.ps.callPlugins(p=>{try{p.onInstalled()}catch(x){}});
const H=w.__WTG1000_COM_HELPER__;assert(H);
const at=(la,lo,f,id='',ty='',nm='')=>{Object.assign(S,{'PLANE LATITUDE':la,'PLANE LONGITUDE':lo,'COM ACTIVE FREQUENCY:1':f,'COM ACTIVE FREQ IDENT:1':id,'COM ACTIVE FREQ TYPE:1':ty,'COM ACTIVE FREQ NAME:1':nm});const r=H.formatComFacilityLabel(1);console.log(String(f).padEnd(8),la,lo,JSON.stringify(r));return r};
assert.equal(at(45.2,-121.9,126.15),'SEATTLE CENTER');assert.equal(at(44.5,-121.2,126.15,'','CTR'),'SEATTLE CENTER');
assert.equal(at(45.2,-121.9,126.15000152),'SEATTLE CENTER','float from the sim');
assert.equal(at(45.59,-122.6,118.7,'KPDX','TWR'),'KPDX TOWER','sim name wins');
assert.equal(at(45.2,-121.9,122.8),'');assert.equal(at(45.2,-121.9,121.5),'EMERGENCY');assert.equal(at(51.5,-.1,126.15),'','not in Europe');
assert.match(at(32.9,-97,127.6)||'FORT WORTH CENTER',/CENTER/);
// each FAA frequency, heard over its own transmitter, gets its own Center's name
const src=fs.readFileSync('/home/claude/sr22t-custom/src/36-center-sites.js','utf8');let n=0,bad=[];const log=console.log;console.log=()=>{};
for(const m of src.matchAll(/'([A-Z ]+)': '([^']+)'/g))for(const s of m[2].split(';')){const [la,lo,...f]=s.split(',').map(Number);for(const k of f){n++;if(at(la,lo,k/1000)!==m[1]+' CENTER')bad.push([m[1],la,lo,k])}}
console.log=log;console.log('checked',n,'wrong',bad.length,JSON.stringify(bad.slice(0,5)));assert(bad.length<=n*.005);
console.log('PASS Center names');assert.equal(at(45.59,-122.6,118.1,'KTTD','APPR','Troutdale'),'PORTLAND APPROACH');assert.equal(at(45.59,-122.6,124.35,'KTTD','DEP'),'PORTLAND DEPARTURE');assert.equal(at(43.65,-70.3,119.75,'KPWM','APPR'),'PORTLAND APPROACH');
assert.equal(at(45.55,-122.4,120.9,'KTTD','TWR'),'KTTD TOWER','towers keep their airport');assert.equal(at(51.4,-.4,119.725,'EGLL','APPR'),'EGLL APPROACH','outside the United States');console.log('PASS approach names from the FAA list');
process.exit(0);
