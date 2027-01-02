// Builds the "SR22T G6 Custom" aircraft: a preset on the simulator's own SR22T. Goes in Community2024.
import {fileURLToPath} from 'url'; import fs from 'fs'; import path from 'path';
const root=path.dirname(fileURLToPath(import.meta.url)), out=path.join(root,'package2024','sr22t-custom-aircraft');
fs.rmSync(path.join(root,'package2024'),{recursive:true,force:true});
const SR='SimObjects/Airplanes/asobo_sr22', PRE=SR+'/presets/microsoft/sr22t_custom', ATT=SR+'/attachments/sr22tcustom';
const put=(f,t)=>{f=path.join(out,f);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t.replace(/\r?\n/g,'\r\n'))};
const HEAD='[MODULAR_MERGE]\nauto = true\n';
const CREDIT='; Values from SR20 Realism Mod 1.0.1 by wazooda, CC BY-NC 4.0, https://github.com/wazooda/SR20-Realism-Mod\n';
for(const c of ['ai','cameras','gameplay','reference_points'])put(`${PRE}/config/${c}.cfg`,`; Nothing changed\n\n${HEAD}`);
put(`${PRE}/config/aircraft.cfg`,`; SR22T G6 Custom: the simulator's SR22T with different ground handling and spoken alerts.\n; Weights, engine power, propeller, fuel and aerodynamics are not touched.\n\n${HEAD}
[FLTSIM.0]
title = "Cirrus SR22T G6 Custom"
description = "The simulator's SR22T with a free-castering nosewheel, softer toe brakes, a lower ground idle and Perspective+ voice alerts. Performance is unchanged."
ui_additional_information = "Private build. Includes parts of SR20 Realism Mod by wazooda (CC BY-NC 4.0)"
ui_manufacturer = "Cirrus"
ui_type = "SR22T G6"
ui_variation = "Custom"
ui_typerole = "Single Engine Prop"
ui_createdby = "Private build"
ui_certified_ceiling = 25000
ui_max_range = 934                    ; POH p.5-41, 75% power, 25,000 ft
ui_autonomy = 4.3
ui_fuel_burn_rate = 98                ; 16.4 GPH
capacity = 3
targeted_specializations = PRC-PSO
isUserSelectable = 1
`);
put(`${PRE}/config/flight_model.cfg`,`${CREDIT}\n${HEAD}
[CONTACT_POINTS]
; Free-castering nosewheel, steered with the brakes. SR22T POH p.7-25: 85 degrees either side.
; This replaces the stock nosewheel record (same index).
point.0 = 1, 6, 0.0, -4.2, 750, 0, 0.523, 180, 0.219, 1.5, 0.794, 0, 0, 0, 165, 165, 2
max_speed_full_steering_castering = 20
max_speed_decreasing_steering_castering = 40
min_castering_angle = 0.05236
max_castering_angle = 1.4835
`);
put(`${PRE}/config/engines.cfg`,`${CREDIT.replace('Values','Method')}\n${HEAD}
[PISTON_ENGINE]
; Air passing the closed throttle : at full throttle. Only the first number is changed; full throttle stays 0.98.
; SR22T POH p.4-15: idle 600 to 750 RPM. 0.44 is on trial. At 0.47: 650 RPM warm at Bend, 790 rich and 910 leaned at Portland, still warming up.
; Idle still too fast: lower it by 0.02. Engine runs rough or stops at idle: raise it by 0.02.
manifold_efficiency_table = 0:0.44, 1:0.98
`);
put(`${PRE}/config/systems.cfg`,`${CREDIT}\n${HEAD}
[BRAKES]
; Stock 0.5. At 0.5 one tap of a toe brake swings the nose too quickly for differential steering.
toe_brakes_scale = 0.30
`);
const STOCK=[['Function_Interior','interior','interior','cockpit'],['Part_Exterior_Fuselage','fuselage','exterior','fuselage'],['Part_Exterior_Wing_Left','wing_l','exterior','wing_l'],['Part_Exterior_Wing_Right','wing_r','exterior','wing_r'],['Part_Exterior_Engine','engine','exterior','engine'],['Part_Exterior_Gear','gear','exterior','gear'],['Part_Exterior_Tail','tail','exterior','tail'],['Part_Exterior_Extras','extras','exterior','extras']];
const SND=[['sr20_callouts','callouts','{0e7f5f0b-6b0a-4c0e-8d5b-51f3a7a9c101}'],['sr20_taws_voices','taws_voices','{0e7f5f0b-6b0a-4c0e-8d5b-51f3a7a9c102}'],['sr20_afcs_sounds','afcs_sounds','{0e7f5f0b-6b0a-4c0e-8d5b-51f3a7a9c103}']];
put(`${PRE}/config/attached_objects.cfg`,HEAD.replace('[MODULAR','; 0-7 are the simulator\'s own parts, listed again because a list replaces the stock one. 8-10 hold only sounds.\n[MODULAR')+
 STOCK.map((a,i)=>`\n[SIM_ATTACHMENT.${i}]\nattachment_root="SimObjects\\Airplanes\\Asobo_SR22\\attachments\\asobo\\${a[0]}"\nattachment_file="model\\${a[1]}.xml"\nattach_to_model="${a[2]}"\nattach_to_model_minsize=0\nalways_execute_associate_js=1\nalways_execute_model_behavior=1\nalias="${a[3]}"\n`).join('')+
 SND.map((a,i)=>`\n[SIM_ATTACHMENT.${i+8}]\nattachment_root="SimObjects\\Airplanes\\Asobo_SR22\\attachments\\sr22tcustom\\${a[1]}"\nattachment_file="model\\${a[1]}.xml"\nattach_to_model="interior"\nattach_to_model_minsize=0\nattach_offset=0,0,0\nattach_pbh=0,0,0\nattach_scale=1\nalias="sr22t_${a[1]}"\n`).join(''));
for(const [from,to,guid] of SND){const s=path.join(root,'assets/sounds',from),d=path.join(out,ATT,to);
 fs.cpSync(path.join(s,'sound'),path.join(d,'sound'),{recursive:true});fs.cpSync(path.join(s,'attachment.cfg'),path.join(d,'attachment.cfg'));fs.mkdirSync(path.join(d,'model'));
 fs.copyFileSync(path.join(s,'model',from+'_lod0.gltf'),path.join(d,'model',to+'_lod0.gltf'));
 put(`${ATT}/${to}/model/${to}.xml`,`<?xml version="1.0" encoding="utf-8"?>\n<!-- Sound only, nothing visible. From SR20 Realism Mod by wazooda, CC BY-NC 4.0 -->\n<ModelInfo guid="${guid}" version="1.1">\n  <LODS>\n    <LOD minSize="0" ModelFile="${to}_lod0.gltf"/>\n  </LODS>\n</ModelInfo>\n`)}
const P='coui://SimObjects/Airplanes/Asobo_SR22/common/panel/Instruments/G1000/Plugins/';
const OURS='coui://html_ui/SR22TCustom/sr22t-custom.js';
const inst=(id,name,circ,pfd,file)=>`\t<Instrument Id="${id}">\n\t\t<Name>${name}</Name>\n\t\t<Electric>\n\t\t\t<Simvar name="CIRCUIT ON:${circ}" unit="Boolean"/>\n\t\t</Electric>\n${pfd?'\t\t<SyntheticVision>True</SyntheticVision>\n\t\t<ReversionaryMode>True</ReversionaryMode>\n':''}\t\t<AltimeterIndex>1</AltimeterIndex>\n\t\t<Plugin>${OURS}</Plugin>\n\t\t<Plugin>${P}${file}</Plugin>\n\t</Instrument>\n`;
put(`${PRE}/panel/panel.xml`,`<PlaneHTMLConfig>\n\t<!-- Loads the simulator's own SR22T avionics plugins. They have to be named again: the merge collapses the stock entries. -->\n${inst('sr22t_custom_pfd','AS1000_PFD',39,true,'SR22TPfdPlugins.js')}\n${inst('sr22t_custom_mfd','AS1000_MFD',40,false,'SR22TMfdPlugins.js')}</PlaneHTMLConfig>\n`);
fs.cpSync(path.join(root,'aircraft-src/thumbnail'),path.join(out,PRE,'thumbnail'),{recursive:true});
fs.copyFileSync(path.join(root,'licenses/NOTICE-SR20-Realism-Mod.txt'),path.join(out,'NOTICE-SR20-Realism-Mod.txt'));
const walk=(d,b='')=>fs.readdirSync(path.join(d,b),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d,b+e.name+'/'):[b+e.name]);
const content=walk(out).sort().map(p=>{const s=fs.statSync(path.join(out,p));return{path:p,size:s.size,date:Number(BigInt(Math.floor(s.mtimeMs))*10000n+116444736000000000n)}});
fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify({content},null,2)+'\n');
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({dependencies:[],content_type:'AIRCRAFT',title:'SR22T G6 Custom',manufacturer:'Cirrus',creator:'Private build; includes parts of SR20 Realism Mod by wazooda (CC BY-NC 4.0)',package_version:'0.13.0',minimum_game_version:'1.7.17',minimum_compatibility_version:'7.17.0.204',builder:'Microsoft Flight Simulator 2024',package_order_hint:'SIMOBJECTS',release_notes:{neutral:{LastUpdate:'0.13.0 Aircraft and avionics in one package',OlderHistory:''}}},null,2)+'\n');
console.log('aircraft',content.length,'files');
