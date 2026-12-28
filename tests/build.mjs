import {build} from 'esbuild'; import path from 'path'; import fs from 'fs';
const S='/home/claude/microsoft/msfs-avionics-mirror/src';
const glob={'@microsoft/msfs-sdk':'msfssdk','@microsoft/msfs-garminsdk':'garminsdk'};
const ext=(map)=>({name:'g',setup(b){b.onResolve({filter:/^@microsoft\//},a=>map[a.path]?{path:a.path,namespace:'g'}:{path:a.path,namespace:'empty'});
 b.onResolve({filter:/^\.\/(Adc|Tcas)$/},a=>{const d=fs.readdirSync(a.resolveDir).find(f=>f.toLowerCase()===a.path.slice(2).toLowerCase()+'.ts');return d?{path:path.join(a.resolveDir,d)}:undefined});
 b.onLoad({filter:/.*/,namespace:'g'},a=>({contents:`module.exports=window.${map[a.path]}`,loader:'js'}));b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:'',loader:'js'}))}});
const base={bundle:true,format:'iife',target:'es2020',jsx:'transform',jsxFactory:'FSComponent.buildComponent',jsxFragment:'FSComponent.Fragment',loader:{'.css':'empty','.png':'dataurl','.svg':'dataurl'},logLevel:'error',tsconfigRaw:{compilerOptions:{useDefineForClassFields:false,experimentalDecorators:true}},keepNames:true};
const jobs=[['sdk/index.ts','msfssdk',{}],['garminsdk/index.ts','garminsdk',{'@microsoft/msfs-sdk':'msfssdk'}],
['workingtitle-instruments-g1000/html_ui/MFD/index.ts','g1000nximfd',glob],['workingtitle-instruments-g1000/html_ui/PFD/index.ts','g1000nxipfd',glob],
['workingtitle-aircraft-sr22t/src/PFD/index.ts','sr22tPfd',{...glob,'@microsoft/msfs-wtg1000':'g1000nxipfd'}],['workingtitle-aircraft-sr22t/src/MFD/index.ts','sr22tMfd',{...glob,'@microsoft/msfs-wtg1000':'g1000nximfd'}]];
for(const [i,g,m] of jobs){try{const f=path.join(S,i);await build({...base,entryPoints:[f],globalName:g,outfile:`out/${g}.js`,plugins:[ext(m)]});console.log(g,fs.statSync(`out/${g}.js`).size)}catch(e){console.log(g,'FAIL',String(e.message).slice(0,900))}}
