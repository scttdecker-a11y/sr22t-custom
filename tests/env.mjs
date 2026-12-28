import {JSDOM} from 'jsdom'; import fs from 'fs'; import vm from 'vm';
export function makeEnv({title='Cirrus SR22T',model='TT:ATCCOM.AC_MODEL SR22.0.text',screen='MFD'}={}){
 const dom=new JSDOM('<!doctype html><html><head><script src="x/WTG1000v2/x.js" type="none"></script></head><body></body></html>',{runScripts:'outside-only',url:'http://localhost/'});
 const w=dom.window; const sim={'TITLE':title,'ATC MODEL':model,'NUMBER OF ENGINES':1,'SIM ON GROUND':0}; const sets=[]; const reg=[];
 const get=n=>n in sim?sim[n]:0;
 w.SimVar={GetSimVarValue:(n)=>get(n),SetSimVarValue:(n,u,v)=>{sets.push([n,v]);sim[n]=v;return Promise.resolve()},GetRegisteredId:(n)=>{reg.push(n);return reg.length-1},GetSimVarValueFastReg:id=>get(reg[id]),GetSimVarValueFast:id=>get(reg[id]),SetSimVarValueFastReg(id,a,b){const v=b===undefined?a:b;sets.push([reg[id],v]);sim[reg[id]]=v},GetGameVarValue:()=>'NOV19DEC16/26',GetGlobalVarValue:()=>0};
 w.Simplane={getIsGrounded:()=>!!sim['SIM ON GROUND']};
 w.Coherent={call:(n,id,v)=>{if(/^setValueReg_/.test(n)){sets.push([reg[id],v]);sim[reg[id]]=v}return Promise.resolve()},on:()=>({clear(){}}),trigger(){},off(){}};
 w.RegisterViewListener=(n,cb)=>{const l={on(){},off(){},call:()=>Promise.resolve(),trigger(){},unregister(){},triggerToAllSubscribers(){}};if(cb)setTimeout(cb,0);return l};
 w.LatLongAlt=class{constructor(a,b,c){this.lat=a;this.long=b;this.alt=c}}; w.LatLong=w.LatLongAlt;
 w.BaseInstrument=class extends w.HTMLElement{}; w.BaseInstrument.allInstrumentsLoaded=true; w.registerInstrument=()=>{};w.registerLivery=()=>{};
 const enumProxy=o=>o;
 w.ApproachType=enumProxy({APPROACH_TYPE_UNKNOWN:0,APPROACH_TYPE_GPS:1,APPROACH_TYPE_VOR:2,APPROACH_TYPE_NDB:3,APPROACH_TYPE_ILS:4,APPROACH_TYPE_LOCALIZER:5,APPROACH_TYPE_SDF:6,APPROACH_TYPE_LDA:7,APPROACH_TYPE_VORDME:8,APPROACH_TYPE_NDBDME:9,APPROACH_TYPE_RNAV:10,APPROACH_TYPE_LOCALIZER_BACK_COURSE:11});
 w.RunwayDesignator={RUNWAY_DESIGNATOR_NONE:0,RUNWAY_DESIGNATOR_LEFT:1,RUNWAY_DESIGNATOR_RIGHT:2,RUNWAY_DESIGNATOR_CENTER:3,RUNWAY_DESIGNATOR_WATER:4,RUNWAY_DESIGNATOR_A:5,RUNWAY_DESIGNATOR_B:6};
 const stub=()=>new Proxy({}, {get:(t,p)=>p in t?t[p]:0}); for(const n of ['BingMapsFlags','BingMapsBinder','EBingMode','EBingReference','EWeatherRadar','GameState','TurbEngineIndex','EmpennageType','EngineType','GPSApproachType','Avionics','TCASIntruder','NavSourceType'])w[n]??=stub();

 w.Avionics={Curve:class{constructor(){this.k=[]}set interpolationFunction(f){}add(a,b){this.k.push([a,b])}evaluate(){return '#102030'}},CurveTool:{NumberInterpolation(){},StringColorRGBInterpolation(){}},Utils:{DEG2RAD:Math.PI/180,RAD2DEG:180/Math.PI,computeGreatCircleDistance:()=>0}};
 w.RegisterGenericDataListener=cb=>{setTimeout(()=>cb&&cb(),0);return{onDataReceived(){},send(){}}};w.RegisterCommBusListener=w.RegisterGenericDataListener;w.requestAnimationFrame=f=>0;w.LaunchFlowEvent=()=>{};w.Utils={Clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),RemoveAllChildren(){},leadingZeros:(v,n)=>String(v).padStart(n,'0')};
 w.ScreenState={OFF:0,INIT:1,WAITING_VALIDATION:2,ON:3,REVERSIONARY:4};w.simvar={getValueReg:id=>get(reg[id]),getValueReg_String:id=>String(get(reg[id])),setValueReg_Number(id,v){sets.push([reg[id],v]);sim[reg[id]]=v},setValueReg_Bool(id,v){sets.push([reg[id],v]);sim[reg[id]]=v},setValueReg_String(id,v){sim[reg[id]]=v},getValue_LatLongAlt:()=>({lat:0,long:0,alt:0})};
 w.APController={apGetAutopilotModeActive:()=>false};
 w.GetStoredData=()=>'';w.SetStoredData=()=>{};w.DeleteStoredData=()=>{};w.ResizeObserver??=class{observe(){}disconnect(){}};
 const PKGROOT='/home/claude/sr22t-custom/package/sr22t-custom-avionics/';w.__fetches=[];w.fetch=async u=>{w.__fetches.push(u);if(w.__server){const r=w.__server(u);if(r)return{ok:true,status:200,json:async()=>w.JSON.parse(JSON.stringify(r)),text:async()=>JSON.stringify(r)}}if(!u.startsWith('coui://'))throw new Error('refused '+u);const t=fs.readFileSync(PKGROOT+u.slice(7),'utf8');return{ok:true,status:200,json:async()=>w.JSON.parse(t),text:async()=>t}};
 const ctx=()=>new Proxy({},{get:(t,p)=>p in t?t[p]:p==='measureText'?s=>({width:s.length*8}):()=>ctx(),set:(t,p,v)=>{t[p]=v;return true}}); w.HTMLCanvasElement.prototype.getContext=()=>ctx();
 const run=f=>vm.runInContext(fs.readFileSync(f,'utf8').replace(/^"use strict";\s*/,''),dom.getInternalVMContext(),{filename:f});
 const G=w.SimVar.GetSimVarValue,S=w.SimVar.SetSimVarValue; const fixSim=()=>{w.SimVar.GetSimVarValue=G;w.SimVar.SetSimVarValue=S};
 return{w,sim,sets,run,dom,fixSim};
}
