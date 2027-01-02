/**
 * SR22T Custom Avionics v@@VERSION@@ for MSFS 2024 (Working Title G1000 NXi / Cirrus SR22T only).
 *
 * Modules 01-08 are derived from msfs-g1000nxi-enhancements v2.2.12 by slavadon and contributors
 * (MIT licence, see licenses/ in the source folder). Changes to those modules are listed in CHANGES.md.
 * Modules 20-39, 44-46 and 49-53 are new code. Modules 40-43, 47 and 48 come from the SR20 Realism Mod by wazooda (CC BY-NC 4.0, non-commercial).
 * No simulator files are modified or redistributed.
 */
(function () {
    // The custom aircraft names this file in its panel, and the shared plugin list names it too. Run it once.
    if (window.__sr22tCustomLoaded) return;
    window.__sr22tCustomLoaded = true;

    // ---- Feature switches. true = on, false = stock behaviour. ----
    const SR22T_CFG = {
        goAroundKeepsAutopilot: true,   // TO/GA in the air leaves the autopilot engaged
        earlyMissedApproach: true,      // TO/GA before the final approach fix starts the missed approach too, if the active leg is in the approach
        togaModes: true,                // TO/GA: double-press guard, modes armed on the ground, pitch wheel returns to PIT
        reminderMessages: true,         // ALTITUDE SEL, COURSE SELECT, VNAV ALT SEL, VNAV NOT ARMED, PITOT HEAT FAIL, fans, TIMER EXPIRD
        headingSync: true,              // HDG knob pushed while flying a NAV course: the bug follows the heading
        usableFuel: true,               // gauges and fuel alerts leave out the fuel the engine cannot use
        startupPages: true,             // the two MFD pages to acknowledge at power-up
        updateNotice: true,             // the Databases page says when a newer version is on GitHub
        lvlKeyEngagesAutopilot: true,   // LVL levels both axes, clears armed modes and engages the autopilot
        stabilizedApproachFix: true,    // corrects stock stabilized-approach annunciation bugs
        esp: true,                      // stability and protection, on at every power-up; softkey on AUX - System Setup
        vnavDescentAcknowledge: true,    // true: descent from ALT needs an ALT SEL turn or VNV press within 5 minutes of TOD
        sr20Features: true,             // TAWS-B, SurfaceWatch, SafeTaxi, obstacles, iPad flight plans (modules 40-41)
        tawsAlerts: true,               // simple PULL UP / TERRAIN, used only if sr20Features is off
        minSpdAnnunciation: true,       // MINSPD above the airspeed tape with the autopilot on
        underspeedProtection: true,     // autopilot holds MINSPD, or trades altitude for speed at the stall warning
        overspeedProtection: true,      // autopilot limits pitch at 185 KIAS / Mach .42, MAXSPD on the PFD
        hypoxiaRecognition: true,       // ARE YOU ALERT? above 14,900 ft, then automatic descent
        mapOverlays: true,              // Vertical Situation Display, fuel range ring, glide ring
        systemPages: true,              // Circuit Breakers and Fuel Management pages, and the tablet's breaker panel
        comTuning: true,                // COM kHz knob keeps working when the standby frequency is not a valid channel
        breakerEffects: true,           // ENGINE INSTR, FUEL QTY or both ADAHRS pulled: those readings fail on the displays
        lowAltAnnunciation: true,       // LOW ALT below the final approach fix altitude
        alertCorrections: true,         // stall, oil pressure, flap overspeed, fuel flow and TKS alert limits per the POH
        oxygenAlerts: true,             // OXYGEN RQD, with an Oxygen softkey on the engine page
        brakeTempAlerts: true,          // BRAKE TEMP from an estimated heat model
        engineTemps: true,              // TIT and EGT model, detonation from red line instead of 410 F
        cylinderColors: true,           // CHT and TIT bars turn yellow and red on the engine page
        fuelPumpModel: true,            // BOOST and HIGH BOOST/PRIME change fuel flow, lockout, vapor above 18,000 ft
        primeRequired: true,            // a cold engine needs PRIME; over-priming floods it
        tksModel: true,                 // pump cycles, backup pump, tank valves and alerts
        electricalBuses: true,          // a dead bus really switches its equipment off; false: only pulled breakers do
        oxygenModel: true,              // oxygen use, bottle pressure, the Oxygen page and OXYGEN QTY
        keepFluids: true,               // fuel and TKS carry over from the last flight when loaded parked, engine stopped
        electricalModel: true,          // alternator and battery amps follow the airplane's buses and switches
        cdiStartsOnGps: true,           // CDI comes up on GPS when a flight loads on the ground
        centerNames: true,              // names US Center frequencies the simulator leaves blank
        fuelPageFixes: true,            // Initial Usable Fuel page starts from the present fuel; Load Tanks softkey
        sr20Fixes: true,                // Direct-To, missed approach, status messages, typed minimums, autopilot disconnect colours
        trimDisconnectsAutopilot: true, // electric trim disconnects the autopilot, as in the airplane
        hardwarePage: true,             // AUX - Hardware Check: what the panel sends, magneto check, magneto switch fix
        mfdDisplayBackup: false         // full PFD on the MFD via DISPLAY BACKUP; not verified on the SR22T
    };

    const sdk = window.msfssdk;
    if (!sdk || typeof sdk.registerPlugin !== 'function') {
        return;
    }

    // Load on the SR22T only. The SR20 Realism Mod reuses the SR22T plugins, so SR20 is excluded explicitly.
    const isTargetAircraft = (function () {
        let ident = '';
        try {
            ident = String(SimVar.GetSimVarValue('TITLE', 'string') || '') + ' ' + String(SimVar.GetSimVarValue('ATC MODEL', 'string') || '');
        } catch (e) {}
        if (/SR-?20/i.test(ident)) return false;
        if (/SR-?22/i.test(ident)) return true;
        try {
            // Liveries can rename TITLE, so also look for the SR22T's own avionics plugin.
            // PluginSystem adds every script tag before any of them runs.
            const scripts = document.getElementsByTagName('script');
            let found = false;
            for (let i = 0; i < scripts.length; i++) {
                const src = String(scripts[i].src || '');
                if (/sr20/i.test(src)) return false;
                if (/SR22T(Pfd|Mfd)Plugins/i.test(src)) found = true;
            }
            return found;
        } catch (e) {}
        return false;
    })();
    if (!isTargetAircraft) {
        return;
    }

    // The recorded voices are part of the "SR22T G6 Custom" aircraft. On the stock SR22T the simulator's own sounds are used.
    let hasCustomVoices = false;
    try { hasCustomVoices = /SR22T G6 Custom/i.test(String(SimVar.GetSimVarValue('TITLE', 'string') || '')); } catch (e) {}
    try { SimVar.SetSimVarValue('L:SR22T_CUSTOM_NO_CLIPS', 'number', hasCustomVoices ? 0 : 1); } catch (e) {}

    const g1000Mod = window.g1000nxipfd || window.g1000nximfd || {};
    const BasePlugin = g1000Mod.G1000AvionicsPlugin || sdk.AvionicsPlugin;
    if (!BasePlugin) {
        return;
    }

    // The original mod sets the same marker, so the two can never both install.
    if (window.__WTG1000_NXI_ENHANCEMENTS_VER__) {
        console.warn('SR22T Custom: another G1000 NXi enhancement mod is already loaded. Standing down.');
        return;
    }
    const shouldInstallG1000Enhancements = true;
    window.__WTG1000_NXI_ENHANCEMENTS_VER__ = 832;
    window.__SR22T_CUSTOM_VER__ = '0.5.4';
