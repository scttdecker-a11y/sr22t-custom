// Every page this package adds, opened, closed and reopened through the simulator's real view service
import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert';
const {e,sk,views,g,sdk}=await boot(true,e=>{e.w.msfssdk.KeyEventManager.getManager=()=>Promise.resolve({interceptKey(){},triggerKey:()=>Promise.resolve()})});
const D=e.w.document,vs=e.ps.binder.viewService,pub=e.bus.getPublisher();if(!D.getElementById('InstrumentsContainer')){const d=D.createElement('div');d.id='InstrumentsContainer';D.body.append(d)}
await wait(50);const S=e.sim;Object.assign(S,{'FUEL LEFT QUANTITY':40,'FUEL RIGHT QUANTITY':38});
const label=(m,i)=>{const x=m.getItem(i);return x&&x.label&&(x.label.get?x.label.get():x.label)};const cur=()=>sk.currentMenu||sk.menuStack?.[sk.menuStack.length-1];
// our classes must not hide anything the base page needs
for(const k of ['Sr22tBreakerPage','Sr22tFuelMgmtPage','Sr22tHardwarePage']){assert(views[k],k+' registered');const v=views[k]().instance;
 for(const o of Object.getOwnPropertyNames(v)){let p=Object.getPrototypeOf(v),n=null;while(p&&p!==Object.prototype){if(typeof Object.getOwnPropertyDescriptor(p,o)?.value==='function')n=o;p=Object.getPrototypeOf(p)}assert(!n,`${k}: field ${o} hides a method`)}}
const press=(menu,i)=>{const it=sk.getMenu(menu).getItem(i);assert(it&&it.handler,menu+' '+i);it.handler()};
const shown=(k,re)=>{assert.equal(vs.openPageKey.get(),k);const el=vs.openPage.get().viewContainerRef.instance;assert(el.classList.contains('open')&&!el.classList.contains('quickclosed'),k+' visible');assert(re.test(el.textContent),k+' has content');return el.textContent.length};
press('engine-menu',8);console.log('Breakers chars',shown('Sr22tBreakerPage',/COM 1/));
for(let round=0;round<2;round++){
 press('sr22t-breakers',8);console.log('Hardware chars',shown('Sr22tHardwarePage',/Magneto check/));
 press('sr22t-hardware',10);shown('Sr22tBreakerPage',/PITOT HEAT/);
 press('sr22t-breakers',10);console.log('Fuel chars',shown('Sr22tFuelMgmtPage',/Totalizer/));
 press('sr22t-fuel-mgmt',10);shown('Sr22tBreakerPage',/AP SERVOS/);
}
// the softkey labels on screen follow the page
const menuName=()=>{for(const n of ['sr22t-breakers','sr22t-hardware','sr22t-fuel-mgmt'])if(sk.getMenu(n)===cur())return n;return null};console.log('menu now',menuName());
assert.equal(label(sk.getMenu('sr22t-breakers'),8),'Hardware');
// knob, ENT and live updates through real hardware events
const page=vs.openPage.get();pub.pub('hEvent','AS1000_MFD_FMS_Upper_PUSH');pub.pub('hEvent','AS1000_MFD_FMS_Upper_INC');assert.equal(page.sel,1,'FMS knob moves the cursor');assert(page.viewContainerRef.instance.querySelector('.sel'));
press('sr22t-breakers',8);let clock=e.w.Date.now()+5000;e.w.Date.now=()=>clock;S['GENERAL ENG FUEL PUMP SWITCH EX1:1']=2;for(let i=0;i<10;i++){clock+=300;pub.pub('simTime',clock)}assert(/Fuel pumpBOOST/.test(vs.openPage.get().viewContainerRef.instance.textContent),'live update');
assert.deepEqual(e.errs.filter(x=>!/_MFDPageSelect.setActiveGroup|error in handler: Error: Instance was null/.test(x)),[]);   // the rig never draws the page selector
console.log('PASS added pages open, close, reopen and update in the real view service');process.exit(0);
