# SR22T Custom

Free add-on for the Cirrus SR22T in Microsoft Flight Simulator 2024. It makes the G1000, the autopilot and the airplane's systems behave more like the real SR22T G6. It combines the best parts of two community mods with new work based on the SR22T POH and the Garmin Perspective+ Pilot's Guide.

**Status: 0.13.0, test build, not released.** It passes automated tests against the simulator's avionics code, and one pilot has flown the version before it through its flight checks in the simulator. VNAV descents and oxygen use have had the least testing. Expect things to fix, and not every report may be fixed.

**Tested with:** a RealSimGear Cirrus Perspective panel, a Thrustmaster T.16000M stick with Thrustmaster pedals, and a Logitech G Saitek Pro Flight Throttle Quadrant. Other hardware, or a mouse and keyboard, should work but hasn't been tried.

**For flight simulation only.** Do not use it for real-world flight, navigation or training credit.

**Contents:** [Install](#install) · [Controls](#set-up-your-controls) · [First start](#your-first-start) · [Fuel between flights](#fuel-tks-and-oxygen-between-flights) · [All features](#all-features) · [Alerts](#alerts) · [Settings](#settings) · [Companion app](#optional-companion-app) · [Limits](#known-limits) · [Report a problem](#reporting-a-problem) · [Contributors](#contributors) · [Credits](#credits-and-license)

## Install

You need MSFS 2024 with the stock Cirrus SR22T. It does not work in MSFS 2020.

**Fly the SR22T G6 Custom, not the stock SR22T.** This add-on is built on top of the simulator's own SR22T and uses its model, cockpit and engine, so the stock airplane must stay installed. It shows up as a second aircraft called **SR22T G6 Custom**. That is the one with everything on this page, and the one that has been tested. The stock SR22T is still there and still flies.

**Download** the zip named `SR22T-Custom-Avionics-...` from the [Releases page](https://github.com/scttdecker-a11y/sr22t-custom/releases), under Assets. Don't use the green Code button or the "Source code" files there: those are the parts it is built from and won't load in the simulator.

1. Close the simulator.
2. Open your packages folder. Paste one of these into the File Explorer address bar:
   - **Steam:** `%APPDATA%\Microsoft Flight Simulator 2024\Packages\`
   - **Microsoft Store:** `%LOCALAPPDATA%\Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\Packages\`
   - **Moved your packages?** Look for `InstalledPackagesPath` in `UserCfg.opt`, one level above `Packages`.
3. In both `Community` and `Community2024`, delete these if you have them:
   - `sr22t-custom-avionics` and `sr22t-custom-aircraft` (older versions of this add-on)
   - `wtg1000-nxi-enhancements` and `g1000-nxi-mod-e` (NXi Authentic), which change the same avionics
4. Unzip the download and copy the one folder `sr22t-custom` into **`Community2024`**. Create `Community2024` next to `Community` if it isn't there.
5. Check that `manifest.json` sits directly inside `Community2024\sr22t-custom`.
6. Start the simulator and choose the aircraft **SR22T G6 Custom**.

Use `Community2024`, not `Community`. The older folder is for add-ons that also run in MSFS 2020.

The avionics should also load in the stock SR22T, but without the ground handling, lower idle or recorded voices, and that hasn't had the same testing.

**Paint jobs:** keep your liveries where they are. Those made for the MSFS 2024 SR22T should also be selectable on the custom aircraft. Older ones made for MSFS 2020 may show only as their own aircraft, without the custom ground handling and voices.

**Uninstall:** delete the `sr22t-custom` folder. No simulator files are changed.

## Set up your controls

The simulator treats SR22T G6 Custom as a separate aircraft. Controls you set up only for the stock SR22T don't carry over, so check them here first.

In Settings, Controls, choose your device and search for these names:

| Control | Bind to |
|---|---|
| Left and right toe brakes (needed to steer) | LEFT BRAKE AXIS and RIGHT BRAKE AXIS |
| TO/GA button | AUTO THROTTLE TO GA |
| Autopilot disconnect | AUTOPILOT OFF |
| Trim switch | ELEVATOR TRIM UP and ELEVATOR TRIM DOWN |

**More than one device:** a stick such as the T.16000M has its own twist rudder and throttle lever. If you also use pedals or a throttle quadrant, clear those two axes on the stick, or both devices will move the same control.

**Cockpit hardware such as RealSimGear:** before your first start, open Engine, Breakers, Hardware on the MFD. Move each switch and check that the page shows the right position.

- **Fuel pump:** the page should say OFF, BOOST or HIGH BOOST/PRIME to match your switch.
- **Magnetos:** turn slowly from BOTH through L to R and back. If the page shows the wrong magneto or OFF, press **Mag Fix**. The RealSimGear panel it was tested with needs it on.
- **Pop Out Panel Manager:** you may need a new profile, because this is a separate aircraft.

## Your first start

With the avionics on, the MFD shows two pages: Databases, then Envelope of Safety. Press ENT or the rightmost softkey on each. If you load with the avionics already running, neither shows. Next comes the fuel page, then Weight and Balance: ENT accepts each, and the last ENT brings up the map. CLR or the Map softkey leaves the fuel page without saving.

1. Mixture full rich.
2. **Cold engine:** fuel pump to PRIME for 3 seconds, then BOOST. Near freezing hold PRIME about 6 seconds, and 15 at 20 °F. **Warm engine:** straight to BOOST.
3. Power lever open about 1/4 inch, start, and leave the pump on BOOST for the whole flight. You won't need PRIME again until the next cold start.

With no prime, a cold engine won't fire for about 12 seconds of cranking. Too much prime floods it. To clear it: mixture lean, power lever fully open, crank, then mixture up as it fires. The simulator's automatic start skips all this.

## Fuel, TKS and oxygen between flights

What you had left comes back the next time you load the airplane **parked with the engine stopped**, a few seconds after the avionics start. This includes the fuel computer's number. If you start on the runway or in the air, you get the simulator's fuel and TKS instead. Oxygen always carries over.

**To add fuel,** parked with the engine stopped:

1. Engine, Fuel-W&B.
2. Set the total you want on board with the FMS knob, or press Full (92 gal) or Tabs (60 gal).
3. Press **Load Tanks**. Fuel goes in the emptier side first, and neither side is drained unless you ask for less than you have.
4. Press ENT to give the fuel computer the same number. The Weight and Balance page opens.

You can also change fuel on the simulator's own weight page. Then press Sync on the Fuel Management page to update the fuel computer.

**To add TKS:** Engine, Anti-Ice, Fill TKS. **Oxygen:** Engine, Oxygen, Fill O2.

**To undo it:** Engine, Fuel, **Sim Fuel** goes back to the fuel and TKS the simulator loaded. To turn the feature off, set `keepFluids` to false in [Settings](#settings).

## All features

**From** shows whose work it is: **S** slavadon, **W** wazooda, **N** new in this package.

### Engine and fuel

| Feature | What it does | From |
|---|---|---|
| TIT and EGT | The stock airplane never calculates TIT. Now about 1,315 °F at full power and 1,715 °F at 30.2 in. and 19.3 GPH, matching readings published by Cirrus. The cyan target sits 50 to 75 °F below peak | N |
| Cylinder bar colors | On the engine page and the strip beside the map: CHT white below 240 °F, green to 420, yellow to 460, red above. TIT red above 1,750 °F. Stock bars are always green | N |
| Detonation limit | Starts at the 460 °F red line. Stock starts at 410 °F, below the yellow arc | N |
| Fuel pump, engine running | BOOST is the normal setting and gives the normal fuel flow. OFF takes away about 1 GPH. HIGH BOOST adds about 4, which also leaves the tank in use, but works only at 24 in. and above from 10,000 ft up; otherwise you get BOOST | N |
| Priming | With the engine stopped, PRIME shows 20 GPH on the gauge, wherever the power lever is. BOOST shows a quarter of that and never floods the engine | N |
| Fuel vapor | Hot and high with the pump off, fuel flow can surge and drop. Use BOOST, or HIGH BOOST above 18,000 ft | N |
| Priming and flooding | See [Your first start](#your-first-start) | N |
| Fuel Management page | Engine, Fuel: tank levels, tank in use, time on tank, imbalance and fuel at destination. Tank Timer restarts the clock; Sync sets the totalizer to the tanks | N |
| Initial Usable Fuel page | Engine, Fuel-W&B. Sets the fuel computer, not the tanks, as in the airplane. It now opens on the present fuel, ENT brings up the right softkeys, and the tank contents show below | N |
| Usable fuel | Gauges and fuel alerts leave out the fuel the engine can't use, about 1.25 gal a side. An empty tank reads 0, and FUEL LOW LEFT and RIGHT can come on | W |
| Adding fuel | See [Fuel, TKS and oxygen between flights](#fuel-tks-and-oxygen-between-flights) | N |
| Fuel range ring | Dashed green ring on the map: how far you can fly and still have 45 minutes of fuel. In flight only, and usually far out, so zoom out. Map page, MENU, Fuel Range changes it to 30 or 60 minutes or off | N |

### Ice protection, oxygen and brakes

| Feature | What it does | From |
|---|---|---|
| TKS fluid | The airplane can load with empty TKS tanks. On the ground, press Engine, Anti-Ice, Fill TKS for 8 gallons, or set TKS Fluid on the Weight and Balance page (Engine, Fuel-W&B, W&B) | N |
| TKS modes | NORM 30 seconds on, 90 off (2 h 30 min on full tanks). HIGH continuous (1 h 15 min). MAX 2 minutes, then back to your mode | N |
| Backup pump | Engine, Anti-Ice, Bkup Pump. The cockpit's own PUMP BKUP switch may not work it. Hardware can set `L:SR22T_TKS_PUMP_BKUP` to 1 or 0 | N |
| TKS tanks | Left, Auto and Right choose the tank used and counted. Auto shuts the lower tank above 0.25 gal difference | N |
| TKS power | Pumps stop without electrical power, fluid, or their breaker | N |
| Oxygen use | The bottle pressure falls with altitude, people on oxygen and delivery system. Stock is fixed at 1,750 PSI. A full 77 cu ft bottle lasts two people on an O2D2 about 24 hours at 18,000 ft, and about 7 with flowmeters. It is saved between flights | N |
| Oxygen page | Engine, Oxygen. Bottle pressure, flow and time left at each altitude. Softkeys: Oxygen On; Users, 1 to 4; delivery, Mountain High O2D2 in D10, D5 or N mode, Flowmeter or PreciseFlow; Fill O2, on the ground only | N |
| Brake temperature | Estimated from pedal use and speed. Riding the brakes on a long taxi sets off the caution | N |

### Electrical system

| Feature | What it does | From |
|---|---|---|
| Buses and loads | Both alternators, both batteries and the ten buses, connected as in the flight manual. Each switch adds its own load. The amps are from Cirrus's Circuit Load Chart for the SR22T with Perspective, measured in the airplane | N |
| Circuit breakers | Click them in the **SR22T Breakers** app on the simulator's tablet (EFB). Or on the MFD: Engine, Breakers, push the FMS knob, turn to select, ENT pulls or resets. Each breaker shows its amps and each bus its volts and amps. Pulling one switches the equipment off, unless a second breaker also feeds it | N |
| Breakers and the displays | ENGINE INSTR puts red X's on the engine, fuel and electrical readings. FUEL QTY does it to the tank gauges only. Pulling both ADAHRS fails attitude, heading, airspeed and altitude, and the autopilot drops off; one alone changes nothing | N, W, S |
| Failures | Lose ALT 2 and ALT 1 carries everything. Lose ALT 1 and Battery 1 carries its loads. Lose both and the batteries run down, main buses first and essential bus later. Equipment on a dead bus switches off | N |
| Alternator and battery gauges | Normal volts are about M1 28.0, M2 28.8 and ESS 28.1. In cruise with no landing light or pitot heat, expect about 5 A on ALT 1 and 25 to 30 A on ALT 2 | N |
| Electrical alerts | ALT 1 or ALT 2 after 20 seconds of low output. M BUS and ESS BUS follow the calculated volts | N |
| A/C softkey | Breakers page. Adds the air conditioner's load, about 20 A on ALT 1 | N |
| Sim Power softkey | Breakers page. A way out if something goes dark that shouldn't: only pulled breakers then switch equipment off | N |

### Ground handling (custom aircraft only)

| Feature | What it does | From |
|---|---|---|
| Free-castering nosewheel | Casters 85° each side. Steer with the left and right brakes; the rudder pedals no longer turn it | W |
| Softer toe brakes | Strength 0.30, stock 0.50, for smoother steering | W |
| Lower idle | Aims for the POH's 600 to 750 RPM. To adjust, see [Settings](#settings) | W, N |

Weights, engine power, propeller and aerodynamics are the stock SR22T's.

### Autopilot

| Feature | What it does | From |
|---|---|---|
| TO/GA on the ground | TO shows for both modes, wings level and 7° nose up. Then press HDG or NAV, and FLC: they show in white and take over at 400 ft AGL. An "off" command for a white mode clears it, in the air too; pressing its key again after takeoff selects it at once | N |
| TO/GA in the air | GA shows for both modes, wings level and 7° nose up, and the autopilot stays on. On any leg of the approach, before the final approach fix too, it also starts the missed approach and puts the CDI on GPS. Before the missed approach point the route runs on along the approach first. Press NAV once to follow it, then a climb mode. Be ready to fly by hand the first time | W, N |
| ROL and PIT after TO/GA | Turning the NOSE UP/DN wheel, the thumbwheel on the autopilot panel, returns you to pitch and roll hold. So does a second press of the button. Two signals within half a second count as one press | N |
| LVL | Engages the autopilot, levels both axes and clears armed modes. Won't engage during a stall warning | N |
| Underspeed protection | In VS, VNAV, PIT and FLC it holds MINSPD. In ALT, GS, GP and TO/GA it levels the wings and gives up altitude for airspeed at the stall warning until you add power | N |
| Overspeed protection | Raises the nose at 185 KIAS or Mach .42 | N |
| MINSPD | Flashes at 80 KIAS clean, 76 at 50% flaps, 70 at 100% (85 and 81 with ice protection on) | N |
| ESP | AUX, System Setup, ESP. Autopilot off, it pushes back past 45° bank, 17.5° up, 15.5° down, 200 KIAS or at the stall warning. White bars mark 45° on the roll scale while it is armed. Inactive below 150 ft AGL. On at every power-up; the softkey turns it off until the next one, for steep turns and stalls. Holding the autopilot disconnect button lets the force go; see [Known limits](#known-limits) | N, W |
| Automatic LVL | Engages if ESP has worked for 20 of the last 40 seconds | N |
| Hypoxia check | Autopilot on above 14,900 ft with no key pressed: ARE YOU ALERT?, then an alert, then a descent to 14,000 and 12,500 ft. Any softkey or knob resets it before the descent. It does not look at terrain | N |
| Disconnect colors | AP flashes yellow for 5 seconds if you did it, red and white until you press disconnect if the system did | W |
| Trim disconnect | Electric trim disconnects the autopilot | W |
| VNAV descent | As in the Perspective+ guide, page 441: in ALT, press VNV once or turn ALT SEL within 5 minutes of TOD, or the airplane stays level. VPTH flashes in the last minute until you do. The Cncl VNV softkey counts as VNV. A different descent, as after an amended clearance, needs its own press. After a level-off the autopilot arms VPTH again by itself, and a next descent within 5 minutes needs no press. Earlier than 5 minutes, or a second time, VNV turns VPTH off. There is no descent path before a hold; it starts after it | N |
| Heading bug sync | Push the HDG knob while flying a GPS, VOR or localizer course: the bug follows your heading, so changing to HDG doesn't turn you. Push again or turn the knob to stop. Pushed in a banked HDG turn, it rolls out on the present heading | W |
| Pathways after a missed approach | Past the missed approach point, the synthetic vision boxes go to the selected altitude. Stock keeps them on the old glidepath | W |
| GPS to localizer switching | Automatic, with reliable glideslope capture | S |
| Altitude knob on approach | Stops at step-down altitudes and your minimums | S |
| Capture and steering fixes | No capture while flying away from the altitude; VNAV and GPS steering drop out cleanly when guidance is lost | S |

### Terrain and runway

| Feature | What it does | From |
|---|---|---|
| TAWS-B | PULL UP, sink rate, don't sink, too low terrain, five hundred. Map group, TAWS-B page, with Inhibit and self-test | W |
| Look-ahead terrain and obstacles | Needs the Companion app. Without it you see TERRAIN AHEAD N/A | W |
| Obstacles | Towers 200 ft and higher on the maps and synthetic vision, United States only | W |
| SurfaceWatch | Runway, taxiway and distance remaining on the PFD; taxiway takeoff, wrong runway and short runway alerts. Setup is in the FPL page group | W |
| SafeTaxi | Taxiways and hold lines at 1.5 NM and closer. 50 airports included, mostly California, plus KLAS, KHND, KORD and KPWK | W |
| Glide range ring | Map page, MENU, Glide Range. A still-air circle; with the Companion app it follows the terrain | N, W |
| LOW ALT | Shows 164 ft below the final approach fix altitude, only when TAWS isn't working | N |
| Stabilized approach | Fixes stock alerts that showed on the ground, stuck on, or hid each other | N |

### Flight planning

| Feature | What it does | From |
|---|---|---|
| Wide flight plan | FPL page, View: adds fuel remaining, time, ETA and bearing, cumulative or leg by leg | S |
| Waypoint list | Turn the small FMS knob left on a waypoint field: Flight Plan, Nearest, Recent and User tabs | S |
| Flight plan catalog | Saves plans with their procedures; activate or invert them | S |
| User waypoints | Create, edit and delete; shared by both displays | S |
| Search by name or city | Finds airports without the identifier | S |
| Along-track offset | Creates a waypoint before or after a fix | S |
| Hold at present position | Also holds at the first waypoint | S |
| ACT Leg softkey | Activates the selected leg | S |
| Closest point of flight plan | Creates a waypoint abeam your position | S |
| Direct-To | Straight line from present position. Altitude and offset can be entered on the page | W, S |
| Activate Missed Approach | Works past the final approach fix | W |
| Loading an approach | Works with an empty flight plan, and without losing a hold you are flying | W, S |
| Typed minimums | Minimums entered on a keypad now arm the alert | W |
| Temperature compensation | Cold-weather altitudes. Not yet checked against the Garmin guide | S |
| ForeFlight route transfer | Needs the Companion app. A shared plan pops up on the MFD to preview and activate. Load procedures yourself | W |

### Maps and MFD pages

| Feature | What it does | From |
|---|---|---|
| Vertical Situation Display | Map Opt, Inset, VSD. Side view of the route; Auto, FPL and TRK modes. No terrain yet | N |
| Circuit Breakers page | See Electrical system above | N |
| Hardware Check page | Engine, Breakers, Hardware. Shows what your switches send, the fuel pump position, brake travel, the RPM drop on each magneto, whether AP DISC is seen as held, and how long the controls take to respond. **Direct** leaves ESP out from the next flight on, so your pitch and roll controls go straight to the simulator | N |
| Mag Fix | On the same page. The simulator treats left and right magneto as toggles, so some rotary switches stop the engine. With the fix on, L and R mean run on that magneto. Leave it off if you turn the key with the mouse | N |
| Power-up pages | Databases, with expired data in yellow, then personal minimums from Cirrus's 2011 Flight Operations Manual. For simulation only | N |
| Update notice | The Databases page shows **up to date**, or the newer version's number if there is one on GitHub. It only tells you; you download it yourself. See [What it contacts](#what-it-contacts) | N |
| HOME key | Always goes back to the map, even with a menu or pop-up open | W |
| Map pointer | Snaps to features; info, Direct-To, load and measure | S |
| Airport and Nearest pages | Softkeys for airport, runway, frequency, approach, departure and arrival; nearest frequencies and user waypoints | S |
| GPS Status page | Satellites and RAIM prediction. The satellite data is invented | S |
| System Status page | Unit health and database dates. Serial numbers are invented | S |

### PFD, radios and voices

| Feature | What it does | From |
|---|---|---|
| Center and approach names | The FAA's list names Center frequencies the simulator leaves blank, such as SEATTLE CENTER, and gives approach control its real name, such as PORTLAND APPROACH instead of KTTD. United States only | N |
| COM kHz knob | The simulator's own knob goes dead if the standby frequency is ever not a valid channel. Here it always steps to the next channel, and a bad standby is corrected | N |
| Active COM in green | Station name and type in a box below the frequency | S |
| 121.5 | Hold the COM swap key for 2 seconds | S |
| Navigation signals | No false centered needle, old station name or frozen glideslope when out of range | S |
| CDI at startup | Comes up on GPS when you load on the ground. Stock starts on NAV 1 | N |
| Status messages | Turns, hold entry type, arriving at waypoint, TOD within 1 minute | W |
| Barometer and arrival reminders | At 18,000 ft and within 1 NM of the destination | S |
| Altitude alerts | Re-arm after takeoff and work when hand-flying | S |
| Voices (custom aircraft only) | Airspeed, engaging autopilot, minimums, vertical track, altitude, terrain, runway and stabilized approach | W |

## Alerts

These are new, or corrected to match the POH. The messages from ALTITUDE SEL to SFC WATCH INHIB are wazooda's.

| Alert | When |
|---|---|
| STALL | About 5 knots before the stall. Stock shows it at the stall. ESP, LVL and underspeed protection use the same signal |
| MINSPD, MAXSPD, UNDERSPEED PROTECT ACTIVE | See Autopilot above |
| OIL PRESS caution | 10 to 30 psi, only at or above 1,000 RPM |
| FLAP OVERSPEED | Above 155 KIAS at 50%, 115 at 100%, for 5 seconds |
| FUEL FLOW | Above 41 GPH |
| OXYGEN RQD | Caution after 30 minutes above 12,500 ft; warning above 14,000 ft |
| OXYGEN QTY | Warning below 400 PSI, caution below 800. Only an advisory below 12,500 ft with the system off |
| OXYGEN FAULT | Switched on above 12,500 ft with too little pressure to flow |
| OXYGEN LEFT ON | Oxygen still on after shutdown |
| BRAKE TEMP | Caution from 270 °F, warning above 293 °F |
| ALTITUDE SEL | Autopilot on and moving away from the selected altitude: in VS for 3 seconds, or in PIT for 15 |
| COURSE SELECT | In ROL with GPS, VOR or LOC armed, on a track that won't meet the course, for 10 seconds |
| VNAV ALT SEL | Within a minute of TOD with the selected altitude less than 75 ft below you |
| VNAV NOT ARMED | Within a minute of TOD with VNV off |
| PITOT HEAT FAIL | Switched on without power, such as a pulled breaker |
| ESP OFF | You turned ESP off |
| PFD FAN FAIL, MFD FAN FAIL | The cooling fan's breaker is pulled or its bus is dead |
| TIMER EXPIRD | The PFD countdown reached zero, with a voice in the custom aircraft |
| SFC WATCH INHIB | SurfaceWatch alerts are inhibited |
| ANTI ICE QTY | Below 1.0 and 0.5 gal usable, or more than 1 gal difference between tanks |
| ANTI ICE FLOW | Pumps running but no fluid reaching the wing |
| ANTI ICE SPEED | Below 95 or above 177 KIAS, or above 204 KTAS |

## Settings

Open `Community2024\sr22t-custom\html_ui\SR22TCustom\sr22t-custom.js` in Notepad. The list near the top has one line per feature. Change `true` to `false`, or the other way round, and add or remove one space on that line so the file stays the same length. The simulator checks the size.

| Setting | Controls |
|---|---|
| `goAroundKeepsAutopilot` | TO/GA leaves the autopilot on |
| `earlyMissedApproach` | TO/GA starting the missed approach before the final approach fix |
| `togaModes` | Arming modes on the ground, the double-press guard, and pressing NAV yourself after a go-around |
| `reminderMessages` | ALTITUDE SEL to SFC WATCH INHIB in the table above |
| `headingSync` | Heading bug sync |
| `usableFuel` | Showing usable fuel only |
| `comTuning` | The COM kHz knob correction |
| `startupPages` | The two power-up pages, and going on to the fuel page. Off: the simulator's single page |
| `updateNotice` | Asking GitHub whether there is a newer version |
| `lvlKeyEngagesAutopilot` | LVL engages the autopilot |
| `stabilizedApproachFix` | Stabilized approach corrections |
| `esp` | ESP and its softkey |
| `vnavDescentAcknowledge` | Confirming a VNAV descent within 5 minutes of TOD. Off: it starts by itself |
| `sr20Features` | TAWS-B, SurfaceWatch, SafeTaxi, obstacles and iPad plans |
| `tawsAlerts` | Simple terrain alerts, used only if `sr20Features` is off |
| `sr20Fixes` | Direct-To, missed approach, status messages, typed minimums and disconnect colors |
| `trimDisconnectsAutopilot` | Electric trim disconnecting the autopilot |
| `minSpdAnnunciation`, `underspeedProtection`, `overspeedProtection` | Speed protection |
| `hypoxiaRecognition` | The hypoxia check |
| `mapOverlays` | Vertical display, fuel ring and glide ring |
| `systemPages`, `hardwarePage` | Breaker and fuel pages and the tablet's breaker panel; hardware page |
| `breakerEffects` | Red X's from the ENGINE INSTR, FUEL QTY and ADAHRS breakers |
| `lowAltAnnunciation` | LOW ALT |
| `alertCorrections` | The corrected stock alerts |
| `oxygenModel` | Oxygen use, the Oxygen page and OXYGEN QTY |
| `oxygenAlerts`, `brakeTempAlerts` | Those alerts |
| `engineTemps`, `cylinderColors` | TIT and EGT; bar colors |
| `fuelPumpModel`, `primeRequired` | The fuel pump; needing PRIME for a cold start |
| `tksModel` | The detailed TKS model |
| `keepFluids` | Fuel and TKS carrying over from the last flight |
| `electricalModel` | The electrical system, its gauges and alerts |
| `electricalBuses` | Equipment going off when its bus is dead. Off: only pulled breakers switch it off |
| `mfdDisplayBackup` | Full PFD on the MFD. Off, because it isn't verified on the SR22T |

**Idle speed:** in `Community2024\sr22t-custom\SimObjects\Airplanes\asobo_sr22\presets\microsoft\sr22t_custom\config\engines.cfg`, edit the first value in `manifold_efficiency_table`, now 0.44 and still on trial. Lower it by 0.02 if idle is too fast, raise it by 0.02 if the engine runs rough. Keep the same number of digits and restart the simulator.

## Optional: Companion app

**You don't need it.** Without it, the PFD shows TERRAIN AHEAD N/A for two minutes after the avionics start, then clears. That only means the look-ahead part of TAWS is off. The other TAWS alerts still work.

**To install it:**

1. Close the simulator.
2. Download **SR20RealismMod-Setup** from the [SR20 Realism Mod releases](https://github.com/wazooda/SR20-Realism-Mod/releases) and run it. It isn't signed, so Windows may warn you: More info, then Run anyway.
3. Keep the aircraft and **SR20 Companion** ticked. Untick **RealSimGear yoke feel** unless you own that yoke.
4. Check that it found your `Community2024` folder, and keep **Start with Windows** on.
5. If Windows asks about network access, allow Private networks only.
6. Look for the round aircraft icon by the clock. A green dot means it is working.
7. Start the simulator and fly **SR22T G6 Custom** as usual. The first flight in a new area downloads its terrain, which can take a minute or two.

wazooda's [SR20 Realism Mod](https://github.com/wazooda/SR20-Realism-Mod/releases) includes a Companion app that adds look-ahead terrain alerts, the terrain glide ring, more airport maps and ForeFlight route transfer. Install his SR20 aircraft with it, because its airport maps need that folder, and start the Companion before the simulator. It is his program, unchanged, and calls everything SR20.

## What it contacts

- **GitHub, once each time the MFD starts:** it reads a small file with the latest version number. It sends nothing about you, your airplane or your flight, and this project doesn't count or track anyone. As with any web page, GitHub itself sees your internet address. If you're offline, nothing shows. To turn it off, set `updateNotice` to false in [Settings](#settings).
- **The optional Companion app,** on your own PC only.

## Known limits

- **Estimates, not published figures:** ESP forces, fuel pump flow, vapor, flooding time, brake heating, idle setting, the extra stall margin with ice protection on, and engine temperatures between the published points.
- **Electrical loads:** the chart is from about 2014, so newer LED lights draw less than shown. High boost, starter current, the diode drop, battery run-down and how two-feed units share their load are estimates. Radio transmit current isn't modeled. The landing light has no breaker because the airplane puts it on a fuse.
- **Electrical switching:** breakers for the A/C, fans, trims, outlet and traffic change the amps only; the simulator has no circuit for them. A breaker shown in red is one the simulator kept on.
- **Power-up pages:** the order and layout are our own, and the simulator only supplies dates for navigation data. An add-on that presses ENT once for you will stop at the second page.
- **Reminder messages:** the texts are Garmin's, but the delays and margins are wazooda's choices. He says heading bug sync isn't fully flight-tested.
- **TO/GA:** arming modes on the ground follows the SR20's Perspective+ autopilot supplement, because the SR22T's was not available. The 7° takeoff pitch is from Cirrus's Flight Operations Manual, which gives about 7°; the simulator uses 10°. The 7° go-around pitch comes from the SR20 Realism Mod; one Cirrus training site gives 7.5°.
- **Fuel between flights:** there is one saved amount, whichever livery you fly. People and bags are not saved.
- **Oxygen:** Mountain High publishes O2D2 use from 10,000 ft up; lower down, in D5 or N mode, it is an estimate. Flowmeter and PreciseFlow figures were read off charts. OXYGEN FAULT below 200 PSI is an estimate.
- **TKS:** based on the SR22 supplement, because the SR22T's own was not available. Which breaker feeds which pump is an assumption.
- **ESP:** your pitch and roll controls pass through the avionics from the moment the flight loads, so do the full and free controls check before takeoff. Choose Direct on the Hardware page to avoid that, without ESP. Holding the disconnect button works only if your button reports being held: the Hardware page shows AP DISC held, YES. AUTOPILOT_DISENGAGE_SET with 1 for down and 0 for up does; a button that sends AUTOPILOT OFF once doesn't.
- **Early missed approach:** follows the Perspective+ guide, pages 260 and 389. How the simulator flies it has not been checked in flight.
- **Balked landing:** the handbook says to disconnect the autopilot first (page 4-25). The autopilot supplement allows a coupled go-around. Fly it the way you were taught.
- **Tablet breaker panel:** it needs the MFD running. The app icon also shows in other airplanes, where the panel stays grey. With the FUEL QTY or ENGINE INSTR breaker out, the low fuel alerts still work from the simulator's tanks.
- **Avionics failures:** slavadon's failure engine is included, but there is no panel here to trigger failures.
- **Glide ring:** assumes no wind and, without the Companion app, flat ground below you.

`CHANGES.md` has the technical detail and `GAPS.md` lists what the real airplane has that this doesn't. Both are in the source folder.

## Reporting a problem

Open an issue on this project's GitHub page and include:

- The version, such as 0.12.0
- Your hardware: yoke or stick, throttle, pedals and any panel, or mouse and keyboard
- What you did, what you expected and what happened
- A screenshot. For switch or magneto problems, open Engine, Breakers, Hardware first and include that page

Please don't report problems with this package to slavadon or wazooda.

## Contributors

| Who | What |
|---|---|
| [scttdecker-a11y](https://github.com/scttdecker-a11y) | Direction, real SR22T G6 knowledge, flight testing |
| [slavadon](https://github.com/slavadon/msfs-g1000nxi-enhancements) and contributors | Original author of the G1000 features marked **S** above: wide flight plan and catalog, waypoint tools, map pointer, holds, approach switching, nearest pages, station names |
| [wazooda](https://github.com/wazooda/SR20-Realism-Mod) | Original author of the features marked **W** above: TAWS-B, SurfaceWatch, SafeTaxi, obstacles, voices, typed minimums, Direct-To fixes, the go-around, reminder messages, heading bug sync, usable fuel, differential braking, and the circuit numbers behind the breakers |
| [Claude](https://claude.com) by Anthropic | Wrote the new code and tests, and adapted the code above to the SR22T |

slavadon and wazooda wrote their code for their own projects. They haven't reviewed or endorsed this one.

## Credits and license

This package is built on other people's work:

- **[msfs-g1000nxi-enhancements](https://github.com/slavadon/msfs-g1000nxi-enhancements)** 2.2.12 by slavadon and contributors, MIT license
- **[SR20 Realism Mod](https://github.com/wazooda/SR20-Realism-Mod)** 1.0.1 by wazooda, CC BY-NC 4.0
- The tablet app includes Microsoft and Asobo's EFB library and two small libraries, MIT license (see NOTICE-tablet-app.txt)
- Taxiway names © OpenStreetMap contributors, ODbL. Obstacles: FAA Digital Obstacle File. Center frequencies: FAA NASR subscription, December 24, 2026 cycle

References: Cirrus SR22T POH 13772-007 Reissue A, Cirrus SR22/SR22T Wiring Manual chapter 91, GFC 700 supplements 13772-135 and 11934-S57 Revision 2, Cirrus Flight Operations Manual 23020-002, SR22 TKS supplement 13772-150, Precise Flight oxygen supplement 102NMAN0001 Rev. F, Mountain High EDS 2G manual 5MD20-0003-00 Rev. 1, Cirrus SR22T Engine Operations briefing, Garmin Perspective+ Pilot's Guide 190-02183-01 Rev. A.

You may share and change this package for free under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Keep these credits and never sell it.

Not affiliated with or endorsed by Cirrus Aircraft, Garmin, RealSimGear, ForeFlight, Microsoft, Asobo or the authors above.
