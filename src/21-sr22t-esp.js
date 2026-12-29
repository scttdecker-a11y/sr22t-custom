    // ===== Module 21: Electronic Stability and Protection =====
    // Uses the ESP engine that ships in the simulator's Garmin library. Limits: SR22T GFC 700 supplement, Rev 04;
    // force ranges and automatic LVL: Perspective+ Pilot's Guide 190-02183-01 Rev A, pp. 454 and 516-519.
    // Force levels are not in the supplement; 0.6 of full control travel at the maximum-force point is an estimate.

    const ESP_MAX_FORCE = 0.6;
    let espSystem = null;
    let espEnabled = false;     // set at every power-up; the softkey holds only until the next one
    let espItem = null;         // the softkey
    let espInputManager = null;

    function espReadData(data) {
        const get = function (name, unit) { return Number(SimVar.GetSimVarValue(name, unit)) || 0; };
        data.realTime = Date.now();
        data.simRate = get('SIMULATION RATE', 'number') || 1;
        data.isOnGround = get('SIM ON GROUND', 'bool') > 0;
        data.isApOn = get('AUTOPILOT MASTER', 'bool') > 0;
        data.isAttitudeValid = true;
        data.pitch = get('PLANE PITCH DEGREES', 'degrees');   // positive = nose down
        data.roll = get('PLANE BANK DEGREES', 'degrees');     // positive = left
        data.isAirspeedValid = true;
        data.ias = get('AIRSPEED INDICATED', 'knots');
        data.mach = get('AIRSPEED MACH', 'mach');
        data.isAglValid = true;
        data.agl = get('PLANE ALT ABOVE GROUND MINUS CG', 'feet');
        data.stallWarning = get('STALL WARNING', 'bool') > 0;
        data.isAboveMachAltitude = get('PRESSURE ALTITUDE', 'feet') > 17500;
        return data;
    }

    function createSr22tEsp(gs, provider) {
        const ramp = function (x, zero, max) { return sdk.MathUtils.lerp(x, zero, max, 0, ESP_MAX_FORCE, true, true); };
        const esp = new gs.Esp(provider, {
            armAglThreshold: 200, disarmAglThreshold: 150,
            armMinPitchLimit: -50, armMaxPitchLimit: 50, armRollLimit: 75,
            pitchAxisMaxForceUp: ESP_MAX_FORCE, pitchAxisMaxForceDown: ESP_MAX_FORCE, rollAxisMaxForce: ESP_MAX_FORCE,
            pitchAxisForceRate: 0.4, rollAxisForceRate: 0.4,
            engagementTimeWindow: 40
        });
        const roll = new gs.EspRollModule('roll', {
            engageRoll: 45, engageRollLimit: 75, disengageRoll: 30,
            getForceToApply: function (d) { return -Math.sign(d.roll) * ramp(Math.abs(d.roll), 30, 50); }
        });
        esp.addModule(roll);
        esp.sr22tRoll = roll;
        esp.addModule(new gs.EspPitchModule('pitch-up', {
            exceedDirection: 'up', engagePitch: -17.5, disengagePitch: -12.5,
            getForceToApply: function (d) { return ramp(-d.pitch, 12.5, 22.5); }
        }));
        esp.addModule(new gs.EspPitchModule('pitch-down', {
            exceedDirection: 'down', engagePitch: 15.5, disengagePitch: 10.5,
            getForceToApply: function (d) { return -ramp(d.pitch, 10.5, 20.5); }
        }));

        // One small module covers the speed cases: IAS limits to 17,500 ft, Mach limits above, and the stall warning.
        let highSpeed = false, lowSpeed = false;
        esp.addModule({
            id: 'airspeed',
            isEngaged: function () { return highSpeed || lowSpeed; },
            onInit: function () {}, onPause: function () { highSpeed = lowSpeed = false; }, onDestroy: function () {},
            onUpdate: function (mode, d, controller) {
                if (mode !== gs.EspOperatingMode.Armed || !d.isAirspeedValid) { highSpeed = lowSpeed = false; return; }
                const speed = d.isAboveMachAltitude ? d.mach : d.ias;
                const lim = d.isAboveMachAltitude ? [0.399, 0.419, 0.430] : [190, 200, 205];
                highSpeed = speed >= (highSpeed ? lim[0] : lim[1]);
                lowSpeed = d.stallWarning;
                if (lowSpeed) controller.applyPitchForce(ESP_MAX_FORCE);
                else if (highSpeed) controller.applyPitchForce(-ramp(speed, lim[0], lim[2]));
            }
        });
        return esp;
    }

    function installSr22tEsp(binder) {
        const gs = window.garminsdk;
        if (!SR22T_CFG.esp || !isMfdContext || espSystem || !binder || !binder.bus || !gs
            || !gs.Esp || !gs.EspRollModule || !gs.EspPitchModule || !gs.EspControlInputManager) return;

        const provider = { data: espReadData({ pitchRate: 0, rollRate: 0, isArmingInhibited: false, isTasValid: false, isAoaValid: false }) };
        const esp = createSr22tEsp(gs, provider);
        esp.init();
        espSystem = esp;

        const sub = binder.bus.getSubscriber();
        let autoLvlDone = false, powered = true, state = -1;
        const publishState = function (v) { if (v !== state) { state = v; safeSetSimVar('L:SR22T_ESP_STATE', 'Number', v); } };
        sub.on('simTimeHiFreq').handle(function (t) {
            // GFC 700 supplement: ESP comes back on at the next system power-up.
            const on = simNum('CIRCUIT ON:39', 'bool') > 0;
            if (on && !powered && !espEnabled) setEsp(binder.bus, true);
            powered = on;
            if (!espEnabled) { publishState(0); return; }
            espReadData(provider.data);
            // No servos, or no attitude and air data: nothing to push with or go by.
            provider.data.isArmingInhibited = isBreakerPulled('AP SERVOS') || !!(electrical && electrical.active && !electrical.powered('AP SERVOS'));
            if (shownEffects() & FX.ADAHRS) provider.data.isAttitudeValid = provider.data.isAirspeedValid = false;
            provider.data.simTime = t;
            esp.update();
            // Guide p. 454: LVL engages by itself once ESP has been active for half of the last 40 seconds.
            const spent = esp.engagementTimeFraction.get();
            if (spent < 0.25) autoLvlDone = false;
            if (spent >= 0.5 && !autoLvlDone && !provider.data.stallWarning) {
                autoLvlDone = true;
                safeSetSimVar('L:SR20_ESP_AUTO_LVL', 'Number', simNum('L:SR20_ESP_AUTO_LVL', 'number') + 1);   // "Engaging autopilot"
                SimVar.SetSimVarValue('K:AP_WING_LEVELER_ON', 'number', 0);
            }
            publishState(esp.operatingMode.get() !== gs.EspOperatingMode.Armed ? 0 : !esp.sr22tRoll.isEngaged() ? 1 : provider.data.roll > 0 ? 2 : 3);
            safeSetSimVar('L:SR22T_CUSTOM_ESP_ACTIVE', 'Number', Math.abs(esp.pitchAxisForce.get()) + Math.abs(esp.rollAxisForce.get()) > 0.01 ? 1 : 0);
        });

        setEsp(binder.bus, true);
    }

    function setEsp(bus, on) {
        espEnabled = on;
        applyEspEnabled(bus);
        if (espItem) espItem.value.set(on);
    }

    function applyEspEnabled(bus) {
        if (!espSystem) return;
        espSystem.setMaster(espEnabled);
        if (!espEnabled) {
            espReleaseControls();
        } else if (!espInputManager) {
            // From here on the simulator's pitch and roll inputs pass through this object, which adds the ESP force.
            espInputManager = new window.garminsdk.EspControlInputManager(bus, { pitchAxisForce: espSystem.pitchAxisForce, rollAxisForce: espSystem.rollAxisForce });
            espInputManager.init();
        }
    }

    function espReleaseControls() {
        // update() no longer runs once ESP is off, so take any remaining force out immediately.
        if (espSystem._pitchAxisForce) espSystem._pitchAxisForce.set(0);
        if (espSystem._rollAxisForce) espSystem._rollAxisForce.set(0);
        safeSetSimVar('L:SR22T_CUSTOM_ESP_ACTIVE', 'Number', 0);
    }

    /** AUX - System Setup: the unused Setup 2 softkey becomes the ESP switch. */
    function wireEspSoftkey(menuSystem, bus) {
        const menu = menuSystem.getMenu('systemsetup-root');
        if (!espSystem || !menu) return;
        menu.addItem(6, 'ESP', function () { setEsp(bus, !espEnabled); }, espEnabled);
        espItem = menu.getItem(6);
    }
