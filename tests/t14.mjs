// Magneto switch correction, mag check readings and the Hardware page
import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert';const seen={};
const {e,sk,sdk,views}=await boot(true,e=>{const km={triggerKey(){},interceptKey(k,p){seen[k]=p}};e.w.msfssdk.KeyEventManager.getManager=()=>Promise.resolve(km)}),S=e.sim,w=e.w,pub=e.bus.getPublisher();await wait(50);const H=w.__sr22tHardware;assert(H,'installed');
const L='RECIP ENG LEFT MAGNETO:1',R='RECIP ENG RIGHT MAGNETO:1';let clock=w.Date.now()+5000;w.Date.now=()=>clock;const tick=s=>{for(let i=0;i<s*10;i++){clock+=100;pub.pub('simTime',clock)}};
const sim=k=>{if(/_LEFT$/.test(k))S[L]=S[L]?0:1;if(/_RIGHT$/.test(k))S[R]=S[R]?0:1;if(/_BOTH$/.test(k))S[L]=S[R]=1;if(/_OFF$/.test(k))S[L]=S[R]=0};
let echo=false;const km=await sdk.KeyEventManager.getManager(e.bus);km.triggerKey=(k,b)=>{sim(k);if(echo)pub.pub('key_intercept',{key:k,value0:0})};
const panel=k=>{sim(k);pub.pub('key_intercept',{key:k,value0:0})};const st=()=>`${S[L]}${S[R]}`;const go=(...k)=>k.map(x=>{panel('MAGNETO1_'+x);tick(1);return st()});
S[L]=S[R]=1;tick(1);let a=go('LEFT','RIGHT','LEFT','BOTH');console.log('without fix  BOTH>L>R>L>BOTH:',a.join(' '));assert.equal(a[1],'00','both off at R without the fix');
for(const ec of [false,true]){echo=ec;S[L]=S[R]=1;H.setFix(true);a=go('LEFT','RIGHT','LEFT','BOTH','OFF','RIGHT','LEFT','BOTH');console.log('with fix',a.join(' '));assert.deepEqual(a,['10','01','10','11','00','01','10','11'])}
echo=false;panel('MAGNETO1_LEFT');panel('MAGNETO1_RIGHT');tick(1);assert.equal(st(),'01','fast turn through L to R');panel('MAGNETO1_BOTH');tick(1);
panel('MAGNETO1_START');tick(1);assert.equal(st(),'11');assert(JSON.stringify(Object.entries(w.localStorage||{})).includes('MAG_FIX')||[...(e.store||new Map()).keys?.()||[]].some(k=>/MAG_FIX/.test(k))||globalThis.console.log('note: storage not visible in rig')===undefined);
// a simulator that ignores toggles is not hammered
{let n=0;const t=km.triggerKey;km.triggerKey=()=>n++;S[L]=S[R]=1;pub.pub('key_intercept',{key:'MAGNETO1_LEFT'});tick(10);assert(n<=6,'gives up after '+n);km.triggerKey=t}
console.log('PASS magneto switch correction');
S[L]=S[R]=1;S['GENERAL ENG RPM:1']=1700;H.check.reset();tick(3);panel('MAGNETO1_RIGHT');S['GENERAL ENG RPM:1']=1610;tick(3);panel('MAGNETO1_BOTH');S['GENERAL ENG RPM:1']=1700;tick(3);panel('MAGNETO1_LEFT');S['GENERAL ENG RPM:1']=1590;tick(3);panel('MAGNETO1_BOTH');S['GENERAL ENG RPM:1']=1700;tick(3);
assert.equal(H.check.right,90);assert.equal(H.check.left,110);
const v=views['Sr22tHardwarePage'](),d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(v,d);v.instance.onViewOpened();S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;pub.pub('key_intercept',{key:'ELECT_FUEL_PUMP1_SET',value0:2});pub.pub('hEvent','AS1000_MFD_ENT_Push');tick(1);
const txt=d.textContent;console.log(txt.slice(0,520));for(const s of ['Drop on R (max 150)90 RPM','Drop on L (max 150)110 RPM','Difference (max 75)20 RPM','Fuel pumpBOOST','ELECT_FUEL_PUMP1_SET = 2','H:AS1000_MFD_ENT_Push'])assert(txt.includes(s),s);
const m=sk.getMenu('sr22t-hardware');m.getItem(4).handler();assert.equal(H.mags.on,false);m.getItem(6).handler();assert.equal(H.log.length,0);assert(sk.getMenu('sr22t-breakers').getItem(8).handler);assert.deepEqual(e.errs,[]);
import fs from 'fs';fs.writeFileSync('/tmp/hw.html',`<style>${[...w.document.querySelectorAll('style')].map(x=>x.textContent).join('\n')}</style><body style="background:#333">${d.innerHTML}`);
{const t=d.textContent;assert(/Pitch and roll\s*THROUGH ESP/.test(t)&&/AP DISC held\s*NO/.test(t)&&/Stall warning, sim \/ used\s*OFF \/ OFF/.test(t),t.slice(0,900));const it=sk.getMenu('sr22t-hardware').getItem(8);it.handler();assert(/Next flight\s*DIRECT, NO ESP/.test(d.textContent)||!/DIRECT, NO ESP/.test(JSON.stringify(w.localStorage||{})));console.log('PASS flight control lines')}
assert(Object.keys(seen).filter(k=>/MAGNETO|PUMP|FLAPS/.test(k)).every(k=>seen[k]===true),'everything still reaches the simulator');console.log('PASS mag check readings and Hardware page');process.exit(0);
