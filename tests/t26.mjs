// Oxygen: use against the published charts, the page, filling, saving, the engine gauge
import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
const src=fs.readFileSync('/home/claude/sr22t-custom/src/39-sr22t-oxygen.js','utf8');
const X=new Function(src.slice(src.indexOf('const OXY ='),src.indexOf('let oxygen = null'))+';return {OXY,oxygenRate,createOxygenModel}')();
// fly a full bottle until empty and compare with the book
const last=(dev,users,ft,from=1800)=>{const m=X.createOxygenModel({psi:from,users,device:dev});let t=0;while(m.psi>m.dev().emptyPsi){m.update(60,true,ft);t+=60}return t/3600};
const near=(n,v,w,p=2)=>{console.log(n.padEnd(44),v.toFixed(1),'h, book',w.toFixed(1));assert(Math.abs(v/w-1)<p/100,n)};
const mh=(tr,n,p)=>tr/n*(p-300)/1550;   // Mountain High's own formula, p. 14
near('O2D2, 1 person, 10,000 ft',last('o2d2',1,10000),mh(133.6,1,1800));near('O2D2, 2 people, 18,000 ft',last('o2d2',2,18000),mh(50.3,2,1800));near('O2D2, 2 people, 25,000 ft masks',last('o2d2',2,25000),mh(22.5,2,1800));near('O2D2, 1 person, 15,000 ft, from 1,250',last('o2d2',1,15000,1250),mh(64.7,1,1250));
near('Flowmeter, 2 people, 18,000 ft',last('flow',2,18000),13.5/2/.95);near('Flowmeter, 4 people, 25,000 ft',last('flow',4,25000),8.5/4/.95);near('PreciseFlow, 2 active, 16,000 ft',last('pfoc',2,16000),17/.95);near('PreciseFlow, 1, 22,000 ft',last('pfoc',1,22000),12.5/.95);
for(const d of X.OXY.devices){let p=0;for(let f=0;f<=25000;f+=250){const r=X.oxygenRate(d,f);assert(r>=p-1e-9&&isFinite(r),d.id+' at '+f);p=r}assert.equal(X.oxygenRate(d,-500),0)}
const rate=(id,f)=>X.oxygenRate(X.OXY.devices.find(d=>d.id===id),f);assert.equal(rate('o2d2',9900),0,'D10 below 10,000');assert(rate('o2d2',10000)>11);assert.equal(rate('o2d2-d5',4900),0);assert(rate('o2d2-d5',5000)>5&&rate('o2d2-n',3000)>3);for(const f of [10000,14000,18000,22000])assert(rate('o2d2',f)===rate('o2d2-n',f)&&rate('o2d2',f)===rate('o2d2-d5',f));
{const m=X.createOxygenModel({psi:'x',users:9,device:'?'});assert(m.psi===1800&&m.users===1&&m.dev().id==='o2d2');m.update(3600,false,20000);assert.equal(m.psi,1800,'off uses nothing');m.psi=5;m.update(3600,true,25000);m.update(60,true,25000);assert.equal(m.psi,0)}
console.log('PASS oxygen use matches the charts');
const {e,sk,sdk,views,g}=await boot(true,e=>{Object.assign(e.sim,{'SIM ON GROUND':1,'PRESSURE ALTITUDE':0,'ELECTRICAL MAIN BUS VOLTAGE:1':28,'GENERAL ENG RPM:1':2400,'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28,'ELECTRICAL MASTER BATTERY:1':1,'AVIONICS MASTER SWITCH':1})});
const S=e.sim,w=e.w,pub=e.bus.getPublisher(),store=[];const M=w.__sr22tOxygen;assert(M,'installed');const set0=w.SetStoredData;w.SetStoredData=(k,v)=>{store.push([k,v]);return set0&&set0(k,v)};
let clock=w.Date.now()+5000;w.Date.now=()=>clock;const run=(s,step=.5)=>{for(let i=0;i<s/step;i++){clock+=step*1000;pub.pub('simTime',clock)}};run(3);
const vs=e.ps.binder.viewService,opened=[];vs.open=k=>opened.push(k);vs.clearPageHistory=()=>{};
sk.getMenu('engine-menu').getItem(6).handler();assert.deepEqual(opened,['Sr22tOxygenPage']);
const v=views['Sr22tOxygenPage'](),d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(v,d);v.instance.onViewOpened();const m=sk.getMenu('sr22t-oxygen'),T=()=>d.textContent.replace(/\s+/g,' ');
assert(/OFF/.test(T())&&/1800PSI/.test(T()),T());m.getItem(2).handler();assert.equal(S['L:SR22T_OXYGEN_ON'],1);run(2);assert.equal(m.getItem(2).value.get(),true);
m.getItem(4).handler();assert.equal(m.getItem(4).label.get(),'Users 2');Object.assign(S,{'SIM ON GROUND':0,'PRESSURE ALTITUDE':18000});run(3600,1);console.log('one hour, two people, 18,000 ft:',M.psi.toFixed(0),'PSI');assert(Math.abs(M.psi-(1800-2*1550/50.3))<2);assert.equal(S['L:SR22T_OXY_PSI'],Math.round(M.psi));
m.getItem(8).handler();assert(M.psi<1790&&/on the ground only/.test(T()));assert.equal(m.getItem(6).label.get(),'O2D2 D10');S['PRESSURE ALTITUDE']=8000;{const q=M.psi;run(600,1);assert.equal(M.psi,q);v.instance.draw();assert(/NO FLOW/.test(T()))}S['PRESSURE ALTITUDE']=18000;run(2);for(const n of ['O2D2 D5','O2D2 N','Flowmeter']){m.getItem(6).handler();assert.equal(m.getItem(6).label.get(),n)}run(2);assert(/Flowmeter/.test(T()));m.getItem(6).handler();m.getItem(6).handler();assert.equal(M.dev().id,'o2d2');
// engine gauge
const en=views['Sr22tEnginePage'](),ed=w.document.createElement('div');w.document.body.append(ed);sdk.FSComponent.render(en,ed);const all=[];const walk=n=>{if(!n)return;if(n.instance&&typeof n.instance==='object')all.push(n.instance);for(const c of n.children||[])walk(c);if(n.root)walk(n.root)};walk(en);const P=all.find(x=>x.oxygenMappedSubject);assert(P&&P.__sr22tOxy,'gauge hooked');P.oxygenSubject.resume(true);run(1);assert(Math.abs(P.oxygenMappedSubject.get()-M.psi)<1.5,'gauge '+P.oxygenMappedSubject.get());
const shot=()=>d.querySelector('.sr22t-page').outerHTML;v.instance.draw();const s1=shot();
// breaker out: the valve stays where it is
w.__sr22tElectrical.out;const bp=views['Sr22tBreakerPage'](),bd=w.document.createElement('div');w.document.body.append(bd);sdk.FSComponent.render(bp,bd);bp.instance.sel=[...bd.querySelectorAll('.sr22t-cb')].findIndex(x=>/OXY/.test(x.textContent));bp.instance.onViewOpened();bp.instance.sel=[...bd.querySelectorAll('.sr22t-cb')].findIndex(x=>/OXY/.test(x.textContent));bp.instance.processHEvent(g.FmsHEvent.UPPER_PUSH);bp.instance.processHEvent(g.FmsHEvent.ENT);run(3);
m.getItem(2).handler();assert.equal(S['L:SR22T_OXYGEN_ON'],1,'no power, no change');assert(/No power/.test(T()));const p0=M.psi;run(600,1);assert(M.psi<p0,'still flowing');bp.instance.processHEvent(g.FmsHEvent.ENT);run(3);m.getItem(2).handler();assert.equal(S['L:SR22T_OXYGEN_ON'],0);
// saved, filled
M.psi=350;v.instance.draw();const s2=shot();run(30);assert(store.some(x=>/OXYGEN/.test(x[0])&&/"psi":350/.test(x[1])&&/"users":2/.test(x[1])),JSON.stringify(store.slice(-3)));Object.assign(S,{'SIM ON GROUND':1});m.getItem(8).handler();assert.equal(M.psi,1800);assert(/Filled/.test(T()));
fs.writeFileSync('/tmp/oxy.json',JSON.stringify({s1,s2,style:[...w.document.head.querySelectorAll('style')].map(x=>x.textContent).join('\n')}));
assert.deepEqual(e.errs,[]);console.log('PASS oxygen page: switch, users, delivery, fill on the ground, saved, gauge, breaker');process.exit(0);
