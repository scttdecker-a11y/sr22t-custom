# Stock MSFS 2024 SR22T vs. real SR22T G6 (Perspective+)

Real side: Garmin Pilot's Guide 190-02183-01 Rev A (Dec 2017), read in part: about 700 of 1,117 thousand characters,
through summaries. Not read: data link weather and Stormscope (about pp. 315-381), FPL import/export, stored plans, RAIM,
part of the appendices. Cirrus GFC 700 supplement Rev 04 (Perspective, 2014).
SR22T POH 13772-007 Reissue A (serials 1460 and up): sections 2-4 and most of 7, through summaries; breaker and hypoxia figures checked 0.4.
Stock side: Microsoft avionics source, Apr 2026 (G1000 2.1.13, SR22T 2.1.9). The installed version may differ.

| Item | Guide page | Stock | Status / how |
|---|---|---|---|
| Descent acknowledgement | 441 | Missing | Done 0.2 |
| ESP roll / pitch / speed | 516-519 | Missing | Done 0.2 |
| Automatic LVL | 454 | Missing | Done 0.2.1 |
| ESP interrupt with AP DISC held | 516 | Missing | Avionics, if the sim reports the held switch |
| MINSPD annunciation | 452 | Missing | Done 0.2, speeds corrected 0.4 |
| Underspeed protection flies the airplane | 452-453 | Missing | Done 0.3 |
| Overspeed protection, MAXSPD | 453-454 | Missing | Done 0.3; trigger speed assumed 185 KIAS / M .42 |
| AP disconnect: yellow manual, red/white automatic | 450-451 | Always yellow | Done 0.5 |
| Hypoxia recognition and automatic descent | 520-522 | Missing (checklist text only) | Done 0.3; intervals corrected 0.4 |
| Vertical Situation Display | 280-284 | Softkey present, disabled | Done 0.3 without terrain |
| TAWS-B sink rate, premature descent, don't sink | 393-396 | Missing | Done 0.4 with voices |
| TAWS-B forward-looking terrain and obstacles | 394 | Missing | Done 0.4; needs the Companion app |
| TAWS-B page, inhibit, test | 385-398 | Listed, disabled | Done 0.4 |
| LOW ALT annunciation | 87 | Missing | Done 0.3, corrected 0.4 |
| SurfaceWatch | 489-497 | Missing | Done 0.4; 50 airports built in, others with the Companion app |
| SafeTaxi | 459-460 | Missing | Done 0.4; same airports |
| Fuel range ring | 192 | Missing | Done 0.3 |
| Circuit breakers | POH 7-50 | Cannot be pulled | Done 0.3, labels corrected 0.4 |
| Fuel management | POH 7-40 | Quantity and totalizer only | Done 0.3: tank timer, imbalance, fuel at destination |
| Parallel track | 262-265 | Menu item, disabled | Avionics |
| Along-track offset, ACT Leg, Wide view, stored plans | 229-266 | Disabled | Done 0.1 |
| Hold at present position, closest point of FPL | 268-271 | Missing/disabled | Done 0.1 |
| Temperature compensation | 301-303 | Disabled | Done 0.1 (upstream; not reviewed against the guide) |
| Waypoint submenu | 224 | Missing | Done 0.1 |
| GPS Status, System Status pages | 33-36 | Listed, disabled | Done 0.1; satellites and serial numbers are invented |
| Utility timers, trip statistics, scheduler | 48-53 | Listed, disabled | Avionics |
| Crew profiles | 40-44 | Missing | Avionics |
| Setup 2 page | 39 | Disabled | Softkey currently used for the ESP switch |
| Smart Airspace | 222 | Missing | Avionics |
| AOA indicator | 70-71 | Missing | Avionics |
| SVT unusual attitude cues | 107-108 | Missing by source search | Avionics |
| Sensor miscompare | 105-106 | Missing | Low value |
| Voice alerts | 541-542 | Missing | Done 0.4 in the custom aircraft; traffic and timer calls missing |
| IFR/VFR charts | 472-475 | Listed, disabled | Navigraph plugin instead |
| Connext, FlightStream | 477, 487-489 | Missing | ForeFlight routes done 0.4 with the Companion app; weather not |
| WireAware | 101 | Missing | No data source found |
| Free-castering nosewheel, 85 degrees each side, differential braking | POH 7-25 | Missing | Done 0.4 in the custom aircraft |
| TIT and EGT | POH 4-22 | TIT not computed by the airplane; reads low when leaned | Done 0.5 |
| CHT and TIT bar colours | POH 2-9 | Always green on the engine page | Done 0.5 |
| Fuel pump BOOST, HIGH BOOST/PRIME, lockout, vapor | POH 7-41, 4-11 | Not modelled | Done 0.5; flow amounts are estimates |
| Fuel starvation when switching tanks without BOOST; engine-driven pump failure | POH 3, 4 | Missing | Avionics |
| TKS pump cycles, backup pump, tank valves | 119-123 | Constant flow, no backup pump | Done 0.5 |
| TKS line priming time, high pressure, sensor and stall vane heat alerts | 536-538 | Missing | No failure behind them in the sim |
| Stall alert 5 kt early, oil pressure, flap overspeed, fuel flow limits | POH 3, 3A, 7-68 | Late or wrong limits | Done 0.5 |
| OXYGEN RQD, OXYGEN LEFT ON | POH 3-42, 3A-24 | Missing | Done 0.5 |
| Oxygen pressure and use | Oxygen supplement | Fixed at 1,750 psi | Avionics; supplement not read |
| BRAKE TEMP | POH 3-48, 3A-23, 10-3 | Missing | Done 0.5; heat model is an estimate |
| Status box turn, hold, arrival, TOD messages | 149 | Next DTK only | Done 0.5 |
| Heading bug sync mode | 399 | Single sync | Ready to port; depends on what the HDG knob hardware sends |
| Idle 600-750 RPM; taxi 1,000 RPM maximum continuous | POH 4-13, 4-15 | Reported too high | 0.4 first estimate; needs an RPM reading in the sim |

Stock already has: pathways, GPS LOI, marker beacons, HSI map, traffic motion vectors, baro transition alerts,
collapse airways, reversionary EIS, stabilized approach.

## SDK limits that matter
- Presets: numbered entries (point.N) replace the stock entry with the same number, per the SR20 mod author's in-sim tests. The
  SDK text says they are appended; an earlier version of this list repeated that.
- The avionics JavaScript documentation and source show no terrain elevation query and no taxiway data.
- Instrument sounds must exist in the aircraft's sound package.
- min_required_rpm defaults to 700: idle set below it can stop the engine. The SR20 mod ran at 680 and 402 without setting it.

## Compared with the SR20 Realism Mod 1.0.1

Every named feature unit in his PFD and MFD code (118) and every heading in his manual was checked, December 29, 2026. 71 units were
already used here. The rest, apart from what 0.10.0 added:

**Same job, own version here:** ESP, underspeed and overspeed protection, VNAV descent acknowledgement, LVL key, electrical system,
breakers, LOW ALT, fuel range ring.

**SR20 only, not wanted:** performance, weights, checklists and gauge ranges; no yaw damper, ADF, DME, radar, oxygen, TKS or TIT; two-position
boost pump; twelve-bus rewiring of the simulator.

**On hold:** the Instructor Station with its failures, scoring and approach setup.

**Not included, could be added:**
- Pushing the stick past a set force disconnects the autopilot
- ENGINE INSTR and FUEL QTY breakers blank their readings; both ADAHRS breakers fail the attitude and air data
- A clickable breaker panel in the simulator's toolbar
- ESP: white marks at 45 degrees on the roll scale, on at every power-up, ESP OFF, DEGRADE and FAIL messages
- Navigraph charts: the Full SCN softkey
- Voice control of softkeys through VoiceAttack

**Not compared:** the Companion program's own code, and his later releases.
