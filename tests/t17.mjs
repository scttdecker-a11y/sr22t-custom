// Engine strip colours and TKS loading
import {boot} from './boot3.mjs'; import {wait} from './lib.mjs'; import assert from 'assert';
let writes=[];const {e,sk,sdk}=await boot(true,e=>{Object.assign(e.sim,{'GENERAL ENG MASTER ALTERNATOR:1':1,'GENERAL ENG MASTER ALTERNATOR:2':1,'ELECTRICAL GENALT BUS VOLTAGE:1':28,'ELECTRICAL GENALT BUS VOLTAGE:2':28,'PAYLOAD STATION WEIGHT:7':0,'SIM ON GROUND':1,'ELECTRICAL MAIN BUS VOLTAGE:1':28});});
const S=e.sim,w=e.w,pub=e.bus.getPublisher();
// strip: the real EIS drawn by the airplane's plugin
const list=[];e.ps.callPlugins(p=>list.push(p));const node=list.filter(p=>typeof p.renderEIS==='function').map(p=>p.renderEIS()).find(n=>n);assert(node,'EIS plugin');const d=w.document.createElement('div');w.document.body.append(d);sdk.FSComponent.render(node,d);
const all=[];const walk=n=>{if(!n)return;if(n.instance&&typeof n.instance==='object')all.push(n.instance);for(const c of n.children||[])walk(c);if(n.root)walk(n.root)};walk(node);
const hooked=all.filter(x=>x.props&&x.props.diagramClass);console.log('diagrams found',hooked.map(x=>x.props.diagramClass+(x.__sr22tColors?' hooked':'')));
const cht=hooked.find(x=>x.props.diagramClass==='cht-diagram');assert(cht.__sr22tColors,'reached through the component hook');assert(!hooked.find(x=>x.props.diagramClass!=='cht-diagram'&&x.__sr22tColors));
const st=v=>{cht.updateCylinderTempColumn(v,2);const el=cht.cylinderRefs[2].instance;return [/fff|255, 255, 255/.test(el.style.background)?'white':'',el.classList.contains('caution')?'yellow':'',el.classList.contains('warning')?'red':''].join('')||'green'};
const got=[150,239,240,380,425,465,380,200].map(st);console.log('strip at 150..200:',got.join(' '));assert.deepEqual(got,['white','white','green','green','yellow','red','green','white']);
console.log('PASS engine strip colours');
// loading: the sim reports the fluid late; it must not be wiped
const K=w.__sr22tTks;let clock=w.Date.now()+5000;w.Date.now=()=>clock;const run=s=>{for(let i=0;i<s*2;i++){clock+=500;pub.pub('simTime',clock)}};
S['L:WT1000_TKS_QtyLeft']='untouched';run(1);assert.equal(S['L:WT1000_TKS_QtyLeft'],'untouched','nothing written while loading');S['PAYLOAD STATION WEIGHT:7']=6.5*9.125;run(8);assert(Math.abs(K.left+K.right-6)<.01,'late fluid kept: '+(K.left+K.right));
// fill softkey
const m=sk.getMenu('sr22t-anti-ice');assert(m.getItem(6)&&m.getItem(4)&&m.getItem(0)&&m.getItem(1)&&m.getItem(2)&&m.getItem(10));
S['PAYLOAD STATION WEIGHT:7']=.5*9.125;run(6);assert(K.left+K.right<.01);m.getItem(6).handler();assert.equal(S['PAYLOAD STATION WEIGHT:7'],8.5*9.125);run(20);assert(Math.abs(K.left+K.right-8)<.01&&S['L:WT1000_TKS_QtyLeft']===4);
S['PAYLOAD STATION WEIGHT:7']=.5*9.125;run(20);S['SIM ON GROUND']=0;m.getItem(6).handler();run(3);assert(K.left+K.right<.01,'not in flight');
console.log('PASS TKS loading and Fill TKS');process.exit(0);
