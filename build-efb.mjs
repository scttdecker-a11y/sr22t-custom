// Bundles the tablet's breaker panel into the avionics package. Run after build.mjs. Needs "npm install" once.
// The breaker table comes from module 27, so the tablet and the MFD always number the breakers alike.
import {fileURLToPath} from 'url'; import fs from 'fs'; import path from 'path'; import esbuild from 'esbuild';
const root=path.dirname(fileURLToPath(import.meta.url)), out=path.join(root,'package/sr22t-custom-avionics/html_ui/efb_ui/efb_apps/SR22TBreakers');
const src=fs.readFileSync(path.join(root,'src/27-sr22t-system-pages.js'),'utf8'), a=src.indexOf('const CB_PANEL = ')+17, b=src.indexOf('];',a)+1;
const PANEL=new Function('return '+src.slice(a,b))().map(col=>col.map(([bus,rows])=>[bus,rows.map(r=>[r[0],r[1]])]));
fs.mkdirSync(out,{recursive:true});
await esbuild.build({entryPoints:[path.join(root,'efb/breakers-app.js')],bundle:true,format:'iife',globalName:'sr22tBreakersApp',target:'es2017',outfile:path.join(out,'SR22TBreakers.js'),loader:{'.css':'text'},legalComments:'none',
 banner:{js:'// SR22T Custom: breaker panel for the MSFS 2024 tablet. Includes @microsoft/msfs-efb-api 1.0.2 (MIT, Asobo Studio), resize-observer-polyfill (MIT, Denis Rul) and typescript-memoize (MIT, Darryl Hodgins).'},
 plugins:[{name:'sr22t',setup(b){
  b.onResolve({filter:/^@microsoft\/msfs-sdk$/},()=>({path:'sdk',namespace:'sim'}));b.onLoad({filter:/^sdk$/,namespace:'sim'},()=>({contents:'module.exports=window.msfssdk'}));   // the simulator supplies it
  b.onResolve({filter:/^sr22t-panel$/},()=>({path:'panel',namespace:'sim'}));b.onLoad({filter:/^panel$/,namespace:'sim'},()=>({contents:'export const PANEL='+JSON.stringify(PANEL)}));
 }}]});
fs.copyFileSync(path.join(root,'efb/icon.svg'),path.join(out,'icon.svg'));
console.log('tablet app',PANEL.flat().reduce((n,g)=>n+g[1].length,0),'breakers',fs.statSync(path.join(out,'SR22TBreakers.js')).size,'bytes');
