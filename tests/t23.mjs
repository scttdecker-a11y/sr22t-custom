// TERRAIN AHEAD N/A: shown for two minutes without the Companion app, then gone; never shown once the app has been seen
import {load,wait} from './lib.mjs'; import assert from 'assert'; import fs from 'fs';
const src=fs.readFileSync('/home/claude/sr22t-custom/src/41-sr20-pfd-features.js','utf8');
const a=src.indexOf("'sr22t-taws-noahead', msfsSdk.AnnunciationType.Advisory).bindStateUpdate(")+"'sr22t-taws-noahead', msfsSdk.AnnunciationType.Advisory).bindStateUpdate(".length,b=src.indexOf('\n            });',a);
let now=1e6;const host={flta:{sr22tSeen:false,state:{grace:true}},taws:{operatingMode:{get:()=>'op'}}};
const pred=new Function('host','msfsGarminsdk','Date','return '+src.slice(a,b)+'\n            }')(host,{TerrainSystemOperatingMode:{Operating:'op'}},{now:()=>now});
assert.equal(pred(),false,'quiet while waiting for the app');host.flta.state.grace=false;assert.equal(pred(),true);now+=119e3;assert.equal(pred(),true);now+=2e3;assert.equal(pred(),false);now+=3600e3;assert.equal(pred(),false,'does not come back');
host.sr22tToldAt=0;host.flta.sr22tSeen=true;assert.equal(pred(),false);
// and the package still starts with it on the PFD
const e=load('PFD',{title:'Cirrus SR22T G6 Custom'});e.loadOurs();await wait(200);assert.deepEqual(e.errs,[]);
console.log('PASS terrain advisory');process.exit(0);
