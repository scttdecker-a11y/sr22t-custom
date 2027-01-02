    // ===== Module 31: TIT, EGT, cylinder colours, fuel pump and prime =====
    // The stock engine computer calculates EGT and CHT but not TIT, which it takes from the simulator's generic engine.
    // Calibration, from Cirrus "SR22T Engine Operations" (engine page photos and a recorded flight):
    //   taxi 1,440 RPM, 15.4 in, 5.5 GPH      TIT 1080/1120  EGT 1110-1210
    //   full power, 36.0 in, 38.3 GPH         TIT 1310/1310  EGT 1245-1300
    //   cruise 2,460 RPM, 30.2 in, 19.3 GPH   TIT 1718/1724  EGT 1609-1673
    // and POH 4-22: the cyan target is 50-75 F lean of peak TIT. Values between those points are interpolated.

    const lerpTable = function (rows, x) {
        if (x <= rows[0][0]) return rows[0][1];
        for (let i = 1; i < rows.length; i++) {
            if (x <= rows[i][0]) return rows[i - 1][1] + (rows[i][1] - rows[i - 1][1]) * (x - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]);
        }
        return rows[rows.length - 1][1];
    };
    const PEAK_FLOW = [[0, 0], [10, 3.6], [15, 7.6], [24.1, 16.9], [30.7, 19.8], [36, 23.5]];             // GPH at peak TIT, by manifold pressure, 2,500 RPM
    const PEAK_TIT = [[0, 700], [1.5, 1000], [3, 1120], [4.5, 1200], [10, 1480], [16.9, 1655], [19.8, 1730], [23.5, 1830]]; // F, by that flow
    const TIT_DROP = [[0.5, 800], [0.6, 550], [0.7, 350], [0.8, 200], [0.85, 135], [0.925, 60], [0.97, 10], [1, 0], [1.05, 10], [1.1, 35], [1.2, 100],
        [1.3, 180], [1.45, 320], [1.63, 510], [2, 650]];                                                   // F below peak, by flow / peak flow
    const TIT_OVER_EGT = [[1100, -20], [1310, 45], [1720, 84]];

    /** Steady TIT and average EGT in Fahrenheit. */
    function exhaustTemps(mapInHg, rpm, ff, oatF) {
        const peak = lerpTable(PEAK_FLOW, mapInHg) * Math.min(Math.max(rpm, 400), 2700) / 2500;
        if (!(ff > 0.3) || !(peak > 0)) return { tit: oatF, egt: oatF };
        const tit = Math.max(lerpTable(PEAK_TIT, peak) - lerpTable(TIT_DROP, ff / peak) + (oatF - 59) * 0.25, 500);
        return { tit: tit, egt: tit - lerpTable(TIT_OVER_EGT, tit) };
    }

    // ---- Fuel pump ----
    // POH 7-41, 4-11, 4-12, and the vapor notes in section 4; NTSB AIR-22-04. Flow amounts and vapor thresholds are estimates, except primeGph.
    // BOOST is the normal setting, on from start to shutdown: the simulator's own flow is taken as the flow with BOOST on, OFF gives a little
    // less and HIGH more. primeGph: about 20 on the gauge in the pilot's own airplane, and 21.4 in NTSB data for N821SG.
    const PUMP = { offGph: -1, highGph: 4, boostPsi: 1.3, highPsi: 4, primeGph: 20, boostDry: 0.25 };

    /** Pump speed, 0 off / 1 BOOST / 2 HIGH BOOST, from the switch (0 off, 1 HIGH BOOST/PRIME, 2 BOOST). The lockout relay limits HIGH to BOOST. */
    function pumpOutput(sw, powered, rpm, mapInHg, pressAlt) {
        if (!powered || sw === 0) return 0;
        if (sw === 2) return 1;
        return rpm < 500 || (mapInHg >= 24 && pressAlt >= 10000) ? 2 : 1;
    }
    /** Vapor in the fuel lines, 0 to 1: avgas vapor pressure against what the pump inlet has left. */
    function vaporSeverity(fuelF, ambientPsi, pump) {
        const margin = ambientPsi - 3.7 * Math.exp(0.0175 * (fuelF - 70)) - 2.5 + (pump === 2 ? PUMP.highPsi : pump === 1 ? PUMP.boostPsi : 0);
        return Math.min(Math.max(-margin / 1.5, 0), 1);
    }
    /** Seconds of PRIME before the engine will fire, by cylinder temperature. POH: 2 s normally, 15 s at 20 F; it fires a little before that. */
    const primeNeeded = function (chtF) { return lerpTable([[0, 12], [20, 9], [32, 5], [45, 2.5], [70, 1.2], [100, 0.3], [120, 0]], chtF); };

    /**
     * Mixture change that gives a wanted fuel flow change. The simulator's fuel/air ratio is a line that does not pass
     * through zero (0.049 at 21% mixture, 0.1045 at 100%), so 4% more mixture gives only about 2% more flow when leaned.
     */
    const RATIO_OFFSET = 0.487;
    const mixtureFor = function (flowFactor, lever) {
        if (!(flowFactor > 0)) return 0;
        return lever > 0.21 ? Math.max((flowFactor * (lever + RATIO_OFFSET) - RATIO_OFFSET) / lever, 0) : flowFactor;
    };

    function createFuelPumpModel() {
        const m = { pump: 0, charge: 0, fuelF: NaN, mult: 1, vapor: 0, dryFlow: 0, blocked: '', bypass: 0, flow: 1 };
        m.update = function (dt, s) {
            m.pump = pumpOutput(s.sw, s.powered, s.rpm, s.map, s.pressAlt);
            if (!isFinite(m.fuelF)) m.fuelF = s.oatF;
            m.fuelF += (s.oatF - m.fuelF) * dt / 3000;
            m.bypass = Math.max(m.bypass - dt, 0);
            m.mult = m.flow = 1; m.dryFlow = 0; m.vapor = 0; m.blocked = '';
            if (s.running) {
                m.charge = 0;
                m.vapor = s.rpm > 500 ? vaporSeverity(m.fuelF, s.ambientPsi, m.pump) : 0;
                const add = (m.pump === 2 ? PUMP.highGph : m.pump === 1 ? 0 : PUMP.offGph) * Math.min(s.ff / 12, 1);
                const wave = 0.5 + 0.25 * Math.sin(s.time * 1.9) + 0.25 * Math.sin(s.time * 0.73 + 1);
                m.flow = (s.ff > 1 ? s.ff / (s.ff - add) : 1) * (1 - m.vapor * (0.2 + 0.25 * wave));   // s.ff already includes the added flow
                m.mult = mixtureFor(m.flow, Math.min(s.command || s.mixture, 1));
                return m;
            }
            // Engine stopped or cranking: count the fuel that reaches the intake.
            const cranking = s.starter && s.rpm < 600;
            if (m.pump && s.mixture > 0.05) {
                m.charge += dt * s.mixture * (m.pump === 2 ? 1 : 0.06);   // BOOST left on never floods it
                m.dryFlow = s.mixture * PUMP.primeGph * (m.pump === 2 ? 1 : PUMP.boostDry);
            }
            const need = primeNeeded(s.chtF), flood = need * 2 + 6;
            if (cranking) m.charge += dt * (s.mixture > 0.05 ? 0.1 : s.throttle > 0.5 ? -1.5 : -0.3);
            m.charge = Math.min(Math.max(m.charge * Math.exp(-dt / 90), 0), flood + 15);
            if (cranking && s.requirePrime && !m.bypass) {
                m.blocked = m.charge < need ? 'prime' : m.charge > flood ? 'flooded' : '';
                if (m.blocked) m.mult = 0;
            }
            return m;
        };
        return m;
    }

    /** The airplane's own plugin objects, found by the fields they hold. */
    function findStockObject(field) {
        const host = document.querySelector(isMfdContext ? 'wtg1000-mfd' : 'wtg1000-pfd');
        const sys = (host && host.pluginSystem) || window._pluginSystem;
        const list = (sys && sys.plugins) || [];
        for (let i = 0; i < list.length; i++) if (list[i] && list[i][field]) return list[i][field];
        return null;
    }

    /** Fuel flow shown on every gauge includes flow the simulated engine does not know about, such as priming. */
    function installIndicatedFuelFlow(bus) {
        const proto = sdk.BasePublisher && sdk.BasePublisher.prototype;
        if (!proto || proto.__sr22tFuelFlow) return;
        proto.__sr22tFuelFlow = true;
        let extra = 0;
        const publish = proto.publish;
        proto.publish = function (topic, data) {
            if (extra && typeof data === 'number' && (topic === 'fuel_flow_1' || topic === 'fuel_flow_total' || topic === 'fuel_flow')) {
                return publish.call(this, topic, Math.max(data + extra, 0), arguments[2], arguments[3]);
            }
            return publish.apply(this, arguments);
        };
        bus.getSubscriber().on('simTime').atFrequency(5).handle(function () { extra = simNum('L:SR22T_FF_EXTRA', 'number'); });
    }

    function installEngineModel(binder) {
        if (!binder || !binder.bus || !(SR22T_CFG.engineTemps || SR22T_CFG.fuelPumpModel)) return;
        const bus = binder.bus;
        if (SR22T_CFG.fuelPumpModel) installIndicatedFuelFlow(bus);
        if (!isMfdContext) return;
        const pump = createFuelPumpModel(), P = window.__sr22tPump = pump;
        let ecu = null, temps = null, last = NaN, tit = NaN, egt = NaN, extra = 0;
        const nativeFf = function () { return simNum('ENG FUEL FLOW GPH:1', 'gallons per hour'); };

        const attach = function () {
            if (!ecu && (ecu = findStockObject('ecu'))) {
                if (SR22T_CFG.engineTemps) {
                    ecu.calculateEgt = function () {};
                    const combustionErrors = ecu.simulateCombustionErrors;
                    // Stock detonation starts at 410 F, below the yellow arc. Moved to the red line, 460 F.
                    if (combustionErrors) ecu.simulateCombustionErrors = function () {
                        const real = ecu.chtTempSystem;
                        ecu.chtTempSystem = { value: { get: function () { return real.value.get() - 50; } } };
                        try { return combustionErrors.apply(ecu, arguments); } finally { ecu.chtTempSystem = real; }
                    };
                }
                if (SR22T_CFG.fuelPumpModel && ecu.mixtureMaxTable) {
                    const table = ecu.mixtureMaxTable;
                    ecu.mixtureMaxTable = { get: function (map) { return Math.min(table.get(map) * P.mult, 1 / Math.max(ecu.inputMixture.get() / 16384, 0.05)); } };
                    ecu.ff = { get: function () { return nativeFf() + (P.dryFlow ? 0 : extra); } };   // prime flow makes no power
                    ecu.__sr22tTable = table;
                }
            }
            if (!temps && SR22T_CFG.engineTemps && (temps = findStockObject('engineTempInstrument'))) {
                if (temps.TIT_Subject) temps.TIT_Subject.pause();
            }
        };
        if (SR22T_CFG.fuelPumpModel) sdk.KeyEventManager.getManager(bus).then(function (km) {
            // The simulator's automatic start does not prime, so it is let through.
            km.interceptKey('ENGINE_AUTO_START', true);
            bus.getSubscriber().on('key_intercept').handle(function (d) { if (d.key === 'ENGINE_AUTO_START') pump.bypass = 120; });
        });

        // The simulator burns only its own flow. The rest leaves the selected tank in small steps, which the fuel computer sees as fuel used.
        let owed = 0;
        const burnExtra = function (gph, dt) {
            owed = gph > 0 ? owed + gph * dt / 3600 : 0;
            if (owed < 0.02) return;
            const name = { 2: 'FUEL TANK LEFT MAIN QUANTITY', 3: 'FUEL TANK RIGHT MAIN QUANTITY' }[simNum('FUEL TANK SELECTOR:1', 'number')];
            const now = name ? simNum(name, 'gallons') : 0;
            if (now > owed) SimVar.SetSimVarValue(name, 'gallons', now - owed);
            owed = 0;
        };

        bus.getSubscriber().on('simTime').atFrequency(10).handle(function (t) {
            try {
                if (!ecu || !temps) attach();
                const dt = t > last ? Math.min((t - last) / 1000, 1) : 0;
                last = t;
                const running = simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0, rpm = simNum('GENERAL ENG RPM:1', 'rpm');
                const map = simNum('RECIP ENG MANIFOLD PRESSURE:1', 'inches of mercury'), oatF = simNum('AMBIENT TEMPERATURE', 'fahrenheit'), ff = nativeFf();
                if (SR22T_CFG.fuelPumpModel) {
                    const lever = ecu && ecu.inputMixture ? ecu.inputMixture.get() / 16384 : simNum('L:WT_SR22T_MIXTURE_LEVER_POS', 'number') / 16384;
                    pump.update(dt, {
                        time: t / 1000, sw: simNum('GENERAL ENG FUEL PUMP SWITCH EX1:1', 'number'), running: running, rpm: rpm, map: map, ff: ff, oatF: oatF,
                        powered: breakerPower('FUEL PUMP', 2),
                        pressAlt: simNum('PRESSURE ALTITUDE', 'feet'), ambientPsi: simNum('AMBIENT PRESSURE', 'psi'), mixture: lever, command: lever * (ecu && ecu.__sr22tTable ? ecu.__sr22tTable.get(map) : 1),
                        throttle: simNum('GENERAL ENG THROTTLE LEVER POSITION:1', 'percent over 100'), starter: simNum('GENERAL ENG STARTER:1', 'bool') > 0,
                        chtF: simNum('RECIP ENG CYLINDER HEAD TEMPERATURE:1', 'fahrenheit'), requirePrime: SR22T_CFG.primeRequired
                    });
                    // The mixture control cannot go past full rich, so any flow above that is added to the gauge and taken from the tank here.
                    const command = ecu && ecu.__sr22tTable ? ecu.__sr22tTable.get(map) * lever * pump.mult : 0;
                    extra = running ? (command > 1 ? ff * ((command + RATIO_OFFSET) / (1 + RATIO_OFFSET) - 1) : 0) : pump.dryFlow ? pump.dryFlow - ff : 0;   // the gauge shows dryFlow, whatever the simulator reports
                    SimVar.SetSimVarValue('L:SR22T_FF_EXTRA', 'number', Math.round(extra * 100) / 100);
                    burnExtra(extra, dt);
                    SimVar.SetSimVarValue('L:SR22T_FUEL_PUMP_STATE', 'number', pump.pump);
                    SimVar.SetSimVarValue('L:SR22T_FUEL_VAPOR', 'number', Math.round(pump.vapor * 100) / 100);
                }
                if (SR22T_CFG.engineTemps && ecu) {
                    const want = running ? exhaustTemps(map, rpm, ff + (running ? extra : 0), oatF) : { tit: oatF, egt: oatF };
                    if (!isFinite(tit)) { tit = running ? want.tit : oatF; egt = running ? want.egt : oatF; }
                    const k = 1 - Math.exp(-dt / (running ? 5 : 90));
                    tit += (want.tit - tit) * k;
                    egt += (want.egt - egt) * k;
                    SimVar.SetSimVarValue('GENERAL ENG EXHAUST GAS TEMPERATURE:1', 'Fahrenheit', egt);
                    if (temps) {
                        SimVar.SetSimVarValue('L:T1_INLET_TEMP', 'Fahrenheit', Math.round(tit - 3));
                        SimVar.SetSimVarValue('L:T2_INLET_TEMP', 'Fahrenheit', Math.round(tit + 3));
                    }
                }
            } catch (e) {}
        });
    }

    // ---- Engine page colours (POH 2-9): CHT white below 240, green to 420, yellow to 460, red above; TIT green 1000-1750, red above ----
    function patchEngineTempPanel(c) {
        if (!SR22T_CFG.cylinderColors || !c || c.__sr22tColors || !Array.isArray(c.barInfoArray) || c.barInfoArray.length !== 8 || !Array.isArray(c.egtBarInfoArray) || typeof c.updateBar !== 'function') return;
        c.__sr22tColors = true;
        const orig = c.updateBar;
        c.updateBar = function (i, value) {
            orig.call(c, i, value);
            const ref = c.barInfoArray[i].barRef, el = ref && ref.instance;
            if (el) el.style.fill = value > (i < 6 ? 460 : 1750) ? '#ff0000' : i < 6 && value > 420 ? '#ffff00' : value < (i < 6 ? 240 : 1000) ? '#ffffff' : c.barColor;
        };
    }

    /** The engine strip beside the map: stock turns its CHT bars yellow and red, but leaves them green when cold. */
    function patchEngineStrip(c) {
        if (!SR22T_CFG.cylinderColors || !c || c.__sr22tColors || !c.props || c.props.diagramClass !== 'cht-diagram' || !Array.isArray(c.cylinderRefs) || typeof c.updateCylinderTempColumn !== 'function') return;
        c.__sr22tColors = true;
        const orig = c.updateCylinderTempColumn;
        c.updateCylinderTempColumn = function (value, i) {
            orig.call(c, value, i);
            const ref = c.cylinderRefs[i], el = ref && ref.instance;
            if (el) el.style.background = value < 240 ? 'linear-gradient(90deg, #a0a0a0 0, #ffffff 3px, #ffffff 7px, #a0a0a0 100%)' : '';
        };
    }
