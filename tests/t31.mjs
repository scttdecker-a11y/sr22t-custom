// Usable fuel variant: Initial Usable Fuel page: knobs, reopening, ENT, Load Tanks. Real page, real view service, real softkeys.
import {boot} from './boot3.mjs'; import assert from 'assert';
const B=await boot(true,e=>{Object.assign(e.sim,{'L:WT1000_Fuel_GalRemaining':70,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'FUEL TOTAL QUANTITY':70,'FUEL TOTAL CAPACITY':94.5,'UNUSABLE FUEL TOTAL QUANTITY':2.5,'FUEL TANK LEFT MAIN QUANTITY':35,'FUEL TANK RIGHT MAIN QUANTITY':35,'SIM ON GROUND':1});});
const {e,sk}=B,S=e.sim,w=e.w,pub=e.bus.getPublisher(),vs=e.ps.binder.viewService;
let c=w.document.getElementById('InstrumentsContainer');if(!c){c=w.document.createElement('div');c.id='InstrumentsContainer';w.document.body.append(c)}
// jsdom lacks SVG geometry, which the Weight and Balance page uses
for(const p of ['x1','x2','y1','y2','x','y','width','height','cx','cy'])if(!(p in w.SVGElement.prototype))Object.defineProperty(w.SVGElement.prototype,p,{get(){return this['_'+p]??={baseVal:{value:0}}}});
let sets=[];e.bus.getSubscriber().on('fuel_adjustment').handle(a=>{sets.push(a);S['L:WT1000_Fuel_GalRemaining']=a.amount});
const H=h=>pub.pub('hEvent',h),P=()=>vs.openPage.get(),press=i=>sk.currentMenu.getItem(i).handler(),name=()=>sk.currentMenu.constructor.name;
const open=()=>{vs.open('Sr22tFuelPage');sk.pushMenu('sr22t-fuel')};
vs.open('Sr22tEnginePage');sk.replaceMenu('engine-menu');open();assert.equal(P().temporaryUsableFuel,70);
for(const k of ['MFD','CONTROL_PAD']){H(`AS1000_${k}_FMS_Upper_INC`);assert.equal(P().temporaryUsableFuel,71);H(`AS1000_${k}_FMS_Lower_DEC`);assert.equal(P().temporaryUsableFuel,61);H(`AS1000_${k}_FMS_Lower_INC`);H(`AS1000_${k}_FMS_Upper_DEC`);assert.equal(P().temporaryUsableFuel,70)}
press(1);assert.equal(P().temporaryUsableFuel,92);H('AS1000_MFD_FMS_Upper_DEC');assert.equal(P().temporaryUsableFuel,91);press(2);assert.equal(P().temporaryUsableFuel,60);press(9);assert.equal(P().temporaryUsableFuel,70);
press(1);vs.open('Sr22tEnginePage');sk.replaceMenu('engine-menu');S['L:WT1000_Fuel_GalRemaining']=50;open();assert.equal(P().temporaryUsableFuel,50,'reopens on the present fuel');assert.equal(P().fuelDelta.get(),0);
console.log('PASS knobs, Full, Tabs, Undo, reopening');
press(2);H('AS1000_MFD_ENT_Push');assert.equal(sets.at(-1).amount,60);assert.equal(vs.openPageKey?.get?.()??vs.activeViewKey.get(),'Sr22tWeightBalancePage');assert.equal(name(),'Sr22tMfdWeightBalanceMenu','softkeys match the page after ENT');
press(6);assert.equal(vs.activeViewKey.get(),'Sr22tFuelPage');assert.equal(P().temporaryUsableFuel,60);
const line=()=>P().viewContainerRef.instance.querySelector('.sr22t-fuel-page-info').lastChild.textContent;assert.match(line(),/L 33.8  R 33.8/);
press(1);S['GENERAL ENG COMBUSTION:1']=1;press(5);assert.equal(S['FUEL TANK LEFT MAIN QUANTITY'],35);assert.match(line(),/stop the engine/);
S['GENERAL ENG COMBUSTION:1']=0;press(5);assert.equal(S['FUEL TANK LEFT MAIN QUANTITY'],47.25);assert.equal(S['FUEL TANK RIGHT MAIN QUANTITY'],47.25);
S['SIM ON GROUND']=0;press(2);press(5);assert.equal(S['FUEL TANK LEFT MAIN QUANTITY'],47.25,'never in flight');
assert.deepEqual(e.errs.filter(x=>!/MFDPageSelect|Instance was null/.test(x)),[]);console.log('PASS ENT, tank line, Load Tanks');process.exit(0);
