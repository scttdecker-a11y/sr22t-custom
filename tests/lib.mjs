import {makeEnv} from './env.mjs'; import assert from 'assert'; import fs from 'fs'; import os from 'os';
const PKG='/home/claude/sr22t-custom/package/sr22t-custom-avionics/html_ui/SR22TCustom/sr22t-custom.js';
let n=0; const ok=m=>{n++;console.log('PASS',m)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function load(screen,{title,model,plugin=true,order='before'}={}){
 const e=makeEnv({title,model}); const errs=[];
 e.w.console.error=(...a)=>errs.push(a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,4).join(' | '):String(x)).join(' ')); e.w.console.warn=()=>{};
 e.run('out/msfssdk.js');e.fixSim();e.run('out/garminsdk.js');const g=screen=='MFD'?'g1000nximfd':'g1000nxipfd';e.run(`out/${g}.js`);
 const bus=new e.w.msfssdk.EventBus(); const ps=new e.w.msfssdk.PluginSystem(); ps.binder={bus,backplane:{addPublisher(){},addInstrument(){}}}; e.w._pluginSystem=ps;
 e.bus=bus;e.ps=ps;e.errs=errs;e.g=e.w[g];
 e.loadOurs=on=>{if(!on)return e.run(PKG);let s=fs.readFileSync(PKG,'utf8');for(const k of on){const n=k[0]==='-'?s.replace(k.slice(1)+': true',k.slice(1)+': false'):s.replace(k+': false',k+': true');assert(n!==s,k);s=n}const f=os.tmpdir()+'/variant-'+process.pid+'.js';fs.writeFileSync(f,s);e.run(f)}; e.loadSr=()=>e.run(`out/${screen=='MFD'?'sr22tMfd':'sr22tPfd'}.js`);
 return e;
}

export {load,wait,ok};