# 0.5.12
- TERRAIN AHEAD N/A clears itself after two minutes when the Companion app isn't installed. Readme: how to install the Companion.

# 0.5.11
- Initial Usable Fuel page: opens on the present fuel instead of an old unsaved entry, ENT brings up the Weight and Balance softkeys,
  tank contents shown, Load Tanks softkey (module 38).

# 0.5.10
- VNAV descent confirmation is on again, as in the Perspective+ guide, page 441. The VPTH flash is now rechecked 5 times a second.

# 0.5.9
- VNAV descent no longer needs a confirmation. vnavDescentAcknowledge is now off as delivered; the rule from the guide is still there.

# 0.5.8
- Bus volts follow the POH: ALT 1 28 V, ALT 2 28.75 V, essential bus one diode lower (module 34).

# 0.5.7
- Center names under the COM frequency when the simulator gives none (modules 36 and 37). FAA NASR data, 24 Dec 2026 cycle.

# 0.5.6
- BOOST adds a true 1 GPH while the engine runs, leaned or rich. Before, a leaned engine got about 0.3 GPH, because the simulator's
  fuel/air ratio does not follow the mixture command in proportion. 1 GPH is an estimate.
- Hardware page shows the pump speed really running, so the HIGH BOOST/PRIME lockout is visible.

# 0.5.5
- CDI comes up on GPS (magenta) when a flight loads on the ground. Stock copies the saved flight, which starts on NAV 1 (module 35).

# 0.5.4
- Breakers, Fuel and Hardware pages opened blank in the simulator. A field named open replaced the page's own open() method.
  Test t16 now opens every added page through the simulator's real view service.
- CHT bars on the engine strip beside the map are white below 240 F too.
- Alternator and battery amps follow the airplane's buses and switches (module 34). The load figures are estimates.
- Fill TKS softkey on the Anti-Ice menu, ground only. The TKS model waits 4 seconds after loading before it writes quantities.

# 0.5.3
- One package, sr22t-custom, for Community2024. It replaces sr22t-custom-avionics and sr22t-custom-aircraft.
- The custom aircraft names the avionics file in its own panel, ahead of the stock plugin. The shared plugin list stays for the stock
  SR22T, and the file runs once when both name it.

# 0.5.2
- 33: Hardware Check page, magneto check readings, and Mag Fix. MAGNETO1_LEFT and MAGNETO1_RIGHT are toggles in the simulator;
  with the fix on they select one magneto. Every signal still reaches the simulator, and the result is checked and corrected.

# 0.5.1
- 31: CHT bars are white below 240 F, the bottom of the green range (POH 2-9).
- 30: brake heat ignores pedal input of 3 percent or less, for pedal axes that do not rest at zero.

# 0.5.0
- 30: replaces the conditions of seven stock alerts by wrapping CasAlertTransporter.create before the airplane's plugin builds
  them. New: OXYGEN RQD, OXYGEN LEFT ON, BRAKE TEMP, ANTI ICE FLOW, ANTI ICE QTY imbalance.
- 31: TIT and EGT replace the stock engine computer's EGT and the simulator's own TIT. Calibrated on the engine page photos and
  the recorded flight in Cirrus "SR22T Engine Operations"; values between are interpolated. Detonation moved from 410 F CHT to 460.
  Fuel pump: POH 7-41 lockout, prime and flooding, vapor. Bar colours on the engine page (stock has one fixed green).
- 32: TKS model replaces the stock fluid arithmetic. Stock also stayed in MAX if MAX was pressed twice.
- 27: ICE PROTECT 1 and 2 now work: 1 feeds the pumps and timer, 2 the backup pump. Which breaker feeds which is an assumption.
- 07: a scripted autopilot failure is announced as an automatic disconnect.
- 42, 43 (SR20 Realism Mod, lifted by tools/port-sr20.mjs): Direct-To, approach Load? with an empty plan, Activate Missed
  Approach, typed minimums, autopilot disconnect, navigation status messages. His MFD HOME key, LVL and yaw damper changes are not used.
Estimates, not published figures: pump flow amounts, priming flow on the gauge, vapor thresholds, seconds before flooding,
brake heating, the 3 kt extra stall margin with ice protection on, temperatures between the recorded points.

# 0.4.0
From SR20 Realism Mod 1.0.1 (wazooda, CC BY-NC 4.0), lifted by tools/port-sr20.mjs:
- 40, 41: TAWS-B, SurfaceWatch, SafeTaxi, obstacles, glide range ring, iPad flight plans, voice queue. Edits: package paths;
  power test; glide ring scaled 0.955 (8.6:1 against 9:1); his fuel ring off (26 has one); TAWS FAIL only if the Companion
  ran and then stopped, otherwise a TERRAIN AHEAD N/A advisory; takeoff RPM 2,450; recorded voices only on the custom aircraft.
- Aircraft preset "SR22T G6 Custom" (build-aircraft.mjs): castering, toe brakes, idle, voices. No performance settings.
Corrected against the real documents (SR22T POH 13772-007 A, Pilot's Guide 190-02183-01 A):
- 25: inactivity intervals from Figure 8-51; the 0.3 estimates were about half the real times.
- 28: LOW ALT is black on amber, flashes then steady, and is off while TAWS works.
- 23: MINSPD shows at 80/76/70, not at the voice speeds 85/80/80. Voice also triggers on the 6-second trend.
- 27: ESSENTIAL POWER moved to Essential Bus 1, labels per Figure 7-11; 12V & USB has no circuit in the stock airplane.
New: 29 voices (minimums, vertical track). 22 announces one minute to top of descent.

# 0.3.0
- 24: underspeed and overspeed protection, wrapping AutopilotDriver. If it ever fails it hands back to stock guidance.
- 25: hypoxia recognition and automatic descent. The first inactivity interval by altitude is an estimate.
- 26: Vertical Situation Display, fuel range ring, glide ring.
- 27: Circuit Breakers and Fuel Management pages. Circuit numbers are facts taken from tools/probe_electrical.py in
  wazooda/SR20-Companion (AGPL-3.0); no code copied. Bus assignments are found at run time. Not confirmed on the stock SR22T.
- 28: MAXSPD, UNDERSPEED PROTECT ACTIVE, EDM and LOW ALT annunciations.

# 0.2.1
- 21: automatic LVL after ESP is active for half of 40 s; pitch protection now works to 50 degrees, not 30 (Perspective+ guide).

# 0.2.0
- 21: ESP, using the Esp engine in the simulator's Garmin library. Limits from the SR22T GFC 700 supplement Rev 04.
- 22: VNAV descent acknowledgement (wraps GarminVNavComputer.activatePath/update and toggleVnav).
- 23: PFD TERRAIN / PULL UP (library EDR, NCR, PDA modules), MINSPD, VPTH flash.
- 20: LVL does not engage while the stall warning is active.

# 0.1.0
Based on slavadon/msfs-g1000nxi-enhancements 5da5706 (v2.2.12, MIT).

Kept: modules 01-08. Removed: Baron G58, Skylane, Bonanza G36 modules (09-11).
Changed upstream code:
- 00: loads on the SR22T only; excludes the SR20 Realism Mod; stands down if the upstream mod is loaded.
- 02: removed the test-automation polling loop.
- 04: System Status shows the simulator's real navigation database dates instead of fixed text; five invented database entries removed.
- 07: removed the localhost flight-plan bridge; PFD-on-MFD display backup is off by default (SR22T_CFG.mfdDisplayBackup).
- 99: each feature installs separately, so one failure does not stop the rest.
New (module 20):
- TO/GA keeps the autopilot engaged. LVL engages the autopilot, levels both axes and clears armed modes.
- Stabilized-approach annunciation fixes. Checklist softkey works on the added MFD pages.
No code from the SR20 Realism Mod is used up to 0.3.0; TO/GA, LVL and the approach fixes were written from its public manual and the stock source.

Build: node build.mjs. Tests in tests/ need the SDK bundles built from microsoft/msfs-avionics-mirror (tests/build.mjs).
