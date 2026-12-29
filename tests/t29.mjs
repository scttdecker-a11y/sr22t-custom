// MFD start pages, on the stock StartupLogo component made through the real component factory
import {load,wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
async function make({ours=['x'],abs=63934401600}={}){
 const e=load('MFD',{});const {msfssdk:sdk}=e.w;let now=1e6;e.w.Date.now=()=>now;e.sim['E:ABSOLUTE TIME']=abs;
 if(ours)e.loadOurs(ours[0]==='x'?undefined:ours);e.ps.callPlugins(p=>{p.onInstalled()});
 const made=c=>e.ps.callPlugins(p=>p.onComponentCreated?.(c));
 let ok=0;const F=sdk.FSComponent;const bus=e.bus;const div=e.w.document.createElement('div');e.w.document.body.appendChild(div);
 const node=F.buildComponent(e.g.StartupLogo,{bus,eventPrefix:'AS1000_MFD',onConfirmation:()=>ok++});if(!node.instance.__sr22tStart)made(node.instance);F.render(node,div);
 const st=(c,p)=>bus.getPublisher().pub('vc_screen_state',{current:c,previous:p});const h=x=>bus.getPublisher().pub('hEvent',x);const SS=e.w.ScreenState;
 return{e,div,st,h,SS,ok:()=>ok,adv:x=>now+=x,page:()=>{const q=div.querySelector('.sr22t-start');return q&&q.style.display!=='none'?q.querySelector('.hd').textContent:null},node};
}
{ const r=await make();r.st(r.SS.OFF);r.st(r.SS.INIT);r.st(r.SS.WAITING_VALIDATION);assert.equal(r.page(),'Databases');const t=r.div.querySelector('.sr22t-start').textContent;console.log(t);assert(/Cycle \d{4}, (expires|expired) \d\d-[A-Z]{3}-\d\d/.test(t));
  r.adv(1000);r.h('AS1000_MFD_SOFTKEYS_3');assert.equal(r.page(),'Databases');r.h('AS1000_CONTROL_PAD_ENT_Push');assert.equal(r.page(),'Envelope of Safety');assert.equal(r.ok(),0);r.h('AS1000_MFD_ENT_Push');assert.equal(r.ok(),0,'one press sent twice');
  r.adv(1000);r.h('AS1000_MFD_SOFTKEYS_12');assert.equal(r.ok(),1);r.st(r.SS.ON);
  r.st(r.SS.OFF);r.st(r.SS.INIT);r.st(r.SS.WAITING_VALIDATION);assert.equal(r.page(),'Databases','power cycle shows them again');r.adv(1000);r.h('AS1000_MFD_ENT_Push');r.adv(1000);r.h('AS1000_MFD_ENT_Push');assert.equal(r.ok(),2);
  const q=r.div.querySelector('.sr22t-start');const out={style:r.e.w.document.getElementById('sr22t-start-css').textContent};r.st(r.SS.ON);r.st(r.SS.WAITING_VALIDATION);out.a=q.outerHTML;r.adv(1000);r.h('AS1000_MFD_ENT_Push');out.b=q.outerHTML;fs.writeFileSync('/tmp/start.json',JSON.stringify(out));assert.deepEqual(r.e.errs,[]);console.log('PASS two pages, then the MFD starts');}
{ const r=await make({abs:63934401600+86400*365});r.st(r.SS.OFF);r.st(r.SS.WAITING_VALIDATION);assert(r.div.querySelector('.sr22t-start .old'),'expired data in yellow');console.log('PASS expired data');}
{ const r=await make({ours:['-startupPages']});r.st(r.SS.OFF);r.st(r.SS.WAITING_VALIDATION);assert.equal(r.page(),null);r.adv(1000);r.h('AS1000_MFD_ENT_Push');assert.equal(r.ok(),1);console.log('PASS switched off: stock page');}
{ const r=await make();r.e.w.document.createElement=()=>{throw Error('x')};r.st(r.SS.ON);assert.equal(r.page(),null);assert.equal(r.ok(),0);console.log('PASS loaded running: no pages');}
process.exit(0);
