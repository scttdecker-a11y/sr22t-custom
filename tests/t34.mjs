// Update notice on the Databases page
import {load,wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
const src=fs.readFileSync('/home/claude/sr22t-custom/src/53-sr22t-update-check.js','utf8');const VER=/const VERSION='([^']+)'/.exec(fs.readFileSync('/home/claude/sr22t-custom/build.mjs','utf8'))[1];
const later=new Function(src.slice(src.indexOf('    function isLaterVersion'),src.indexOf('    function checkForUpdate'))+';return isLaterVersion')();
for(const [a,b,x] of [['0.13.0','0.12.0',true],['0.12.0','0.12.0',false],['0.9.9','0.12.0',false],['0.12.10','0.12.9',true],['1.0.0','0.99.0',true]])assert.equal(later(a,b),x,a+' '+b);
async function run(reply,{ours,scr='MFD',late=false}={}){
 const e=load(scr,{});const {msfssdk:sdk}=e.w;e.sim['E:ABSOLUTE TIME']=63934401600;const asked=[];let go;const gate=new Promise(r=>go=r);
 const base=e.w.fetch;e.w.fetch=(u,o)=>{if(!/^https:/.test(u))return base?base(u,o):Promise.reject(Error('x'));asked.push([u,o]);return (late?gate:Promise.resolve()).then(reply)};
 e.loadOurs(ours);e.ps.callPlugins(p=>{p.onInstalled()});let q=null,show=()=>{};
 if(scr==='MFD'){const div=e.w.document.createElement('div');e.w.document.body.appendChild(div);const F=sdk.FSComponent;const n=F.buildComponent(e.g.StartupLogo,{bus:e.bus,eventPrefix:'AS1000_MFD',onConfirmation(){}});
  if(!n.instance.__sr22tStart)e.ps.callPlugins(p=>p.onComponentCreated?.(n.instance));F.render(n,div);show=()=>{e.bus.getPublisher().pub('vc_screen_state',{current:e.w.ScreenState.OFF});e.bus.getPublisher().pub('vc_screen_state',{current:e.w.ScreenState.WAITING_VALIDATION});q=div.querySelector('.sr22t-start')}}
 if(!late)await wait(40);show();const before=q&&q.textContent;go();await wait(40);return{asked,before,text:q&&q.textContent,html:q&&q.innerHTML,errs:e.errs};
}
const ok=v=>()=>({ok:true,status:200,json:async()=>({version:v})});let r;
r=await run(ok('99.1.0'));assert(r.text.includes(`SR22T Custom ${VER}, 99.1.0 is available`)&&/Get version 99\.1\.0/.test(r.text));assert.equal(r.asked.length,1);assert(r.asked[0][0].endsWith('/main/latest-version.json')&&!r.asked[0][0].includes('?')&&!r.asked[0][1].body&&!r.asked[0][1].headers);assert.deepEqual(r.errs,[]);console.log('PASS newer version shown, one plain request');
r=await run(ok('99.1.0'),{late:true});assert(!/available|up to date/.test(r.before.split('Airframe')[0])&&/99\.1\.0 is available/.test(r.text));console.log('PASS answer arriving late updates the page');
r=await run(ok(VER));assert(/, up to date/.test(r.text)&&!/Get version/.test(r.text));r=await run(ok('0.1.0'));assert(/, up to date/.test(r.text));console.log('PASS current version');
for(const bad of [()=>{throw Error('offline')},()=>({ok:false,status:404,json:async()=>({version:'99.0.0'})}),()=>({ok:true,json:async()=>{throw Error('not json')}}),ok('<img src=x onerror=1>'),ok(99),ok(undefined),()=>({ok:true,json:async()=>null}),()=>new Promise(()=>{})]){r=await run(bad);assert(!/up to date|Get version|is available|<img/.test(r.html));assert.deepEqual(r.errs,[])}console.log('PASS offline, missing, broken or hostile file: page as before');
r=await run(ok('99.1.0'),{ours:['-updateNotice']});assert.equal(r.asked.length,0);assert(!/99\.1/.test(r.text));r=await run(ok('99.1.0'),{scr:'PFD'});assert.equal(r.asked.length,0);console.log('PASS switched off, and never from the PFD: nothing is requested');
process.exit(0);
