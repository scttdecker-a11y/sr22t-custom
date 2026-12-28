// The package named twice (aircraft panel and shared list) must run once, ahead of the stock plugin
import {load} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
for(const k of ['MFD','PFD']){const e=load(k,{title:'Cirrus SR22T G6 Custom'});e.loadOurs();e.loadOurs();const n=e.ps.plugins.filter(p=>p.constructor.name==='Sr22tCustomPlugin').length;console.log(k,'copies',n);assert.equal(n,1)}
const x=fs.readFileSync('/home/claude/sr22t-custom/dist/sr22t-custom/SimObjects/Airplanes/asobo_sr22/presets/microsoft/sr22t_custom/panel/panel.xml','utf8');
for(const b of x.split('<Instrument ').slice(1)){const p=[...b.matchAll(/<Plugin>(.*?)<\/Plugin>/g)].map(m=>m[1]);assert.equal(p.length,2);assert(p[0].endsWith('SR22TCustom/sr22t-custom.js')&&/SR22T[PM]fdPlugins/.test(p[1]));assert(fs.existsSync('/home/claude/sr22t-custom/dist/sr22t-custom/'+p[0].replace('coui://','')))}
console.log('PASS runs once, ahead of the stock plugin');process.exit(0);
