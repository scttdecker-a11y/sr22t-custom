// Pulled breakers on the displays, and the tablet's breaker panel talking to the MFD
import {boot} from './boot3.mjs'; import {load,wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs'; import vm from 'vm';
const APP=fs.readFileSync('/home/claude/sr22t-custom/package/sr22t-custom-avionics/html_ui/efb_ui/efb_apps/SR22TBreakers/SR22TBreakers.js','utf8');
const B=await boot(true,e=>Object.assign(e.sim,{'ELECTRICAL MAIN BUS VOLTAGE:1':28,'ELECTRICAL MAIN BUS VOLTAGE:2':28,'ELECTRICAL MASTER BATTERY:1':1,'ELECTRICAL MASTER BATTERY:2':1,'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28,'GENERAL ENG RPM:1':2400,'AVIONICS MASTER SWITCH':1}));
const {e,views}=B,S=e.sim,w=e.w,doc=w.document,pub=e.bus.getPublisher();let clock=w.Date.now()+5000;
const run=s=>{for(let i=0;i<s*20;i++){clock+=50;pub.pub('simTime',clock)}};
const E=w.__sr22tElectrical;run(2);assert(E.active);assert.equal(S['L:SR22T_CB_FX'],0);assert.equal(S['L:SR22T_CB_COUNT'],50);
// ---- the tablet, with the same simulator variables
const host=doc.createElement('div');doc.body.appendChild(host);Object.defineProperty(host,'clientWidth',{value:800});Object.defineProperty(host,'clientHeight',{value:600});
w.ViewListener={ViewListener:class{}};let App=null;w.EFB_API={use:a=>{App=a}};w.eval(APP.replace('(() => {','(() => {').replace(/^var sr22tBreakersApp/m,'window.sr22tBreakersApp'));
const P=new w.sr22tBreakersApp.BreakerPanel(host);clearInterval(P.timer);let t0=Date.now();const D=w.Date.now;let real=t0;w.Date.now=()=>real;
const both=s=>{for(let i=0;i<s*10;i++){real+=100;run(.1);P.update()}};both(2);assert.equal(P.live,true,'panel sees the MFD');
assert(App,'registered with the tablet');const app=new App();assert.equal(app.name,'SR22T Breakers');assert.match(app.icon,/SR22TBreakers\/icon\.svg$/);
const row=n=>P.caps.find(c=>c.row.querySelector('.cbp-name').textContent===n).row,click=n=>row(n).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
assert.equal(P.caps.length,50);assert.match(P.status.textContent,/^All in/);assert.match(P.face.style.transform,/scale\(0\.80*\)/);
click('PITOT HEAT');both(1);assert(row('PITOT HEAT').className.includes('pulled'));assert.equal(E.powered('PITOT HEAT'),false,'really off');click('PITOT HEAT');both(1);assert.equal(E.powered('PITOT HEAT'),true);
for(const n of ['TRAFFIC','DME/ADF','CONV LIGHTS'])click(n);both(2);assert.match(P.status.textContent,/^3 pulled/,'three quick clicks all arrive');assert(row('TRAFFIC').className.includes('pulled'),'breaker 50');
P.face.querySelector('.cbp-reset').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));both(1);assert.match(P.status.textContent,/^All in/);
click('MFD A');both(1);click('MFD B');both(1);assert.match(P.status.textContent,/^1 pulled/,'the page cannot switch itself off');click('MFD A');both(1);
for(let i=0;i<40;i++){real+=100;P.update()}assert.equal(P.live,false,'MFD gone');assert.match(P.status.textContent,/^Waiting/);click('TRAFFIC');both(2);assert.match(P.status.textContent,/^All in/,'a click while waiting is not kept');
console.log('PASS tablet panel: 50 breakers, clicks switch the equipment, quick clicks queue, Reset all, waits when the MFD is not running');
// ---- mouse on the MFD page
{const v=views.Sr22tBreakerPage(),box=doc.createElement('div');doc.body.appendChild(box);w.msfssdk.FSComponent.render(v,box);v.instance.shown=true;v.instance.draw();const cap=[...box.querySelectorAll('[data-cb]')].find(x=>/FUEL PUMP/.test(x.textContent));
 cap.querySelector('span').dispatchEvent(new w.MouseEvent('mousedown',{bubbles:true}));run(1);assert.equal(E.powered('FUEL PUMP'),false);both(1);assert(row('FUEL PUMP').className.includes('pulled'),'and the tablet follows');click('FUEL PUMP');both(1);assert.equal(E.powered('FUEL PUMP'),true);box.remove()}
console.log('PASS mouse clicks on the MFD page');
// ---- displays
const dom=doc.createElement('div');dom.innerHTML='<div class="eis-gauge fuel-gauge"><div class="fuel-qty-gauge"></div><div class="fuel-flow-value">12</div></div><div class="eis-gauge oil-gauge"></div><div class="eis-engine-rpm-row"></div><div class="dial-gauge-parent"></div><div class="fuel-panel"><svg id=s></svg><svg id=ptr><path/></svg><svg id=num><text>9</text></svg></div><div class="electrical-panel"><svg></svg><svg id=el></svg></div>';doc.body.appendChild(dom);
const X=()=>[...dom.querySelectorAll('.sr22t-lost')].map(x=>x.parentNode.className).join(','),vis=id=>dom.querySelector('#'+id).style.visibility;
click('FUEL QTY');both(1);assert.equal(S['L:SR22T_CB_FX'],2);assert.equal(X(),'fuel-qty-gauge');assert.equal(vis('ptr'),'hidden');assert.equal(vis('num'),'');
click('ENGINE INSTR');both(1);assert.equal(X(),'eis-gauge fuel-gauge,eis-gauge oil-gauge,eis-engine-rpm-row,dial-gauge-parent');assert.equal(vis('num'),'hidden');assert.equal(vis('el'),'hidden');assert.equal(vis('s'),'');
click('ENGINE INSTR');both(1);assert.equal(X(),'fuel-qty-gauge');click('FUEL QTY');both(1);assert.equal(X(),'');assert.equal(vis('ptr'),'');assert.equal(S['L:SR22T_CB_FX'],0);
click('ADAHRS 1');both(1);assert.equal(S['L:SR22T_CB_FX'],0,'one ADAHRS alone changes nothing');click('ADAHRS 2');both(1);assert.equal(S['L:SR22T_CB_FX'],4);
// cold airplane: every bus dead, nothing pulled
P.click(900);both(1);Object.assign(S,{'ELECTRICAL MASTER BATTERY:1':0,'ELECTRICAL MASTER BATTERY:2':0,'GENERAL ENG RPM:1':0,'ELECTRICAL MAIN BUS VOLTAGE:1':0,'ELECTRICAL MAIN BUS VOLTAGE:2':0,'ELECTRICAL GENALT BUS VOLTAGE:1':0,'ELECTRICAL GENALT BUS VOLTAGE:2':0});both(3);assert.equal(E.powered('ENGINE INSTR'),false);assert.equal(S['L:SR22T_CB_FX'],0,'dark airplane is not a failure');assert(row('FUEL QTY').className.includes('dead'));
console.log('PASS ENGINE INSTR and FUEL QTY put red X on their gauges and come back; both ADAHRS needed; a dark airplane shows no failure');
assert.deepEqual(e.errs,[]);
// ---- PFD: attitude and air data fail, autopilot drops, all restored; ESP marks
{const p=load('PFD');const {msfssdk:sdk}=p.w;p.w.document.body.innerHTML='<div class="attitude-bank"></div>';p.loadOurs();const plug=p.ps.plugins.find(q=>q.constructor.name==='Sr22tCustomPlugin');plug.onInstalled();
 const last={};p.bus.getSubscriber().on('ahrs_state').handle(v=>last.ahrs=v.current);p.bus.getSubscriber().on('adc_state').handle(v=>last.adc=v.current);const al={};p.bus.getSubscriber().on('alerts_push').handle(v=>al[v.key]=1);p.bus.getSubscriber().on('alerts_remove').handle(k=>delete al[k]);
 const pp=p.bus.getPublisher();let c=Date.now();const go=async s=>{for(let i=0;i<s*10;i++){c+=100;pp.pub('simTime',c);await wait(12)}};
 await go(2);assert.equal(last.ahrs,undefined,'nothing published while all is well');
 p.sim['L:SR22T_CB_FX']=4;await go(6);console.log(last,Object.keys(al).join(' '));assert.deepEqual({...last},{ahrs:'Failed',adc:'Failed'});p.sim['L:SR22T_CB_FX']=0;await go(6);assert.deepEqual({...last},{ahrs:'On',adc:'On'});assert.deepEqual(Object.keys(al),[]);
 const M=()=>{const s=p.w.document.querySelector('.sr22t-esp-marks');return s.style.display+' '+[1,3].map(i=>Math.round(Number(s.children[i].getAttribute('x1')))).join(' ')};
 p.sim['L:SR22T_ESP_STATE']=0;await go(3);assert.match(M(),/^none/);p.sim['L:SR22T_ESP_STATE']=1;await go(3);assert.equal(M(),'block 79 335');p.sim['L:SR22T_ESP_STATE']=2;await go(3);assert.equal(M(),'block 117 335');p.sim['L:SR22T_ESP_STATE']=3;await go(3);assert.equal(M(),'block 79 298');
 assert.deepEqual(p.errs,[]);console.log('PASS PFD: both ADAHRS out fails attitude and air data, resetting restores them; ESP roll marks')}
process.exit(0);
