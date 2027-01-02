// Joins the avionics and the aircraft into the one folder pilots install: Community2024/sr22t-custom. Run after build.mjs and build-aircraft.mjs.
import {fileURLToPath} from 'url'; import fs from 'fs'; import path from 'path';
const root=path.dirname(fileURLToPath(import.meta.url)), dist=path.join(root,'dist'), out=path.join(dist,'sr22t-custom');
fs.rmSync(dist,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
fs.cpSync(path.join(root,'package2024/sr22t-custom-aircraft'),out,{recursive:true});
fs.cpSync(path.join(root,'package/sr22t-custom-avionics/html_ui'),path.join(out,'html_ui'),{recursive:true});
fs.copyFileSync(path.join(root,'LICENSE.txt'),path.join(out,'LICENSE-SR22T-Custom.txt'));
fs.copyFileSync(path.join(root,'licenses/LICENSE-msfs-g1000nxi-enhancements.txt'),path.join(out,'LICENSE-msfs-g1000nxi-enhancements.txt'));
fs.copyFileSync(path.join(root,'licenses/NOTICE-tablet-app.txt'),path.join(out,'NOTICE-tablet-app.txt'));
const walk=(d,b='')=>fs.readdirSync(path.join(d,b),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d,b+e.name+'/'):[b+e.name]);
const content=walk(out).filter(f=>f!=='layout.json'&&f!=='manifest.json').sort().map(p=>{const s=fs.statSync(path.join(out,p));return{path:p,size:s.size,date:Number(BigInt(Math.floor(s.mtimeMs))*10000n+116444736000000000n)}});
fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify({content},null,2)+'\n');
const m=JSON.parse(fs.readFileSync(path.join(out,'manifest.json')));
m.title='SR22T Custom';m.creator='SR22T Custom; includes msfs-g1000nxi-enhancements by slavadon (MIT) and parts of SR20 Realism Mod by wazooda (CC BY-NC 4.0)';
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(m,null,2)+'\n');
fs.copyFileSync(path.join(root,'README.md'),path.join(dist,'README.txt'));
console.log('sr22t-custom',m.package_version,content.length,'files');
