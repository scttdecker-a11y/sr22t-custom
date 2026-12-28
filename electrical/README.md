# Electrical system rebuild

Status: started December 27, 2026. Branch `electrical-system` only. Nothing here is in the installed package.

## Why

The stock airplane has one pool of power. Either alternator carries all of it, all buses read 28.3 V, and a failure takes nothing away.
Version 0.5.8 corrected the gauges. This branch corrects the wiring underneath, so a failure really costs you what the POH says.

## How the airplane works (POH 7-46 to 7-52)

| Failure | What should happen |
|---|---|
| None | ALT 2 carries the main, essential and non-essential buses. ALT 1 carries main bus 3, A/C, landing light and battery charging |
| ALT 2 | ALT 1 carries everything |
| ALT 1 | Battery 1 carries main bus 3, A/C and landing light. ALT 2 cannot help, because of the diode |
| Both | Battery 1 carries the main buses, battery 2 the essential bus |
| Both, then battery 1 | Battery 2 keeps the PFD, COM 1 and GPS 1. The MFD and pitot heat go dark |

## What is here

- `systems-electrical.cfg`: 12 buses, 2 batteries, 2 alternators and 47 circuits, in the simulator's format.
- `rules.js`: which links are open or closed in each state, and the displayed volts.
- `test.mjs`: walks through each failure above. Run `node electrical/test.mjs`.

Most of it is wazooda's work from the SR20 Realism Mod, which runs on this same airplane in the simulator. `tools/port-electrical.mjs` extracts it.

## Still to do

1. Port the controller that opens and closes the links, with its safety stop, and let it share the alternator breakers with the Breakers page.
2. Put the wiring in a separate test aircraft, "SR22T G6 Electrical Test", so a mistake cannot affect the normal one.
3. Replace the 0.5.8 estimated amps with real ones on that aircraft.
4. Measure loads in the simulator. The circuit watts are the SR20's.
5. Add TKS pump loads. The simulator's circuits for them are not known yet.
6. Test in the simulator: parked first, then in flight, one switch at a time.

## Risks

- A wrong link can turn off the PFD or MFD. That is why step 2 comes before any flight.
- The simulator's links conduct both ways, so the controller must open them in time. A reload in flight needs its own test.
