    // ===== Module 30: Alert corrections, oxygen and brake temperature =====
    // SR22T POH 13772-007 Reissue A. The stock alert is kept (name, text, sound); only its condition is replaced, by
    // wrapping CasAlertTransporter.create before the airplane's own alert plugin is built.

    const STALL_MARGIN_KT = 5;          // POH 7-68: about 5 knots above the stall
    const STALL_MARGIN_ICE_KT = 3;      // the TKS supplement gives a larger margin with ice protection on; the size is an estimate

    /** True within `margin` knots of the stall at the present load factor, from angle of attack: lift goes with speed squared. */
    function nearStall(ias, aoa, zeroLift, stall, margin) {
        if (!(stall > zeroLift) || !(ias > 20)) return stall > zeroLift && aoa >= stall;
        return ias * (1 - Math.sqrt(Math.max(aoa - zeroLift, 0) / (stall - zeroLift))) <= margin;
    }

    /** TKS fluid that can be used now: one tank when the pilot has selected it, otherwise both. */
    const tksUsable = function () {
        const l = simNum('L:WT1000_TKS_QtyLeft', 'gallons'), r = simNum('L:WT1000_TKS_QtyRight', 'gallons'), m = simNum('L:WT1000_TKS_TankMode', 'number');
        return m === 1 ? l : m === 2 ? r : l + r;
    };
    const tksOn = function () { return simNum('L:WT1000_TKS_CurrentMode', 'number') !== 0; };

    /**
     * The one stall signal. In the airplane a single switch drives the horn, the red STALL message, ESP, LVL and underspeed
     * protection (POH 7-68, GFC 700 supplement 11934-S57 Rev 2 pp. 18, 27-28), so everything here asks this function.
     * The simulator's own warning always counts too; with alertCorrections off it is the only source.
     */
    function stallWarning() {
        if (simNum('SIM ON GROUND', 'bool') > 0) return false;
        if (simNum('STALL WARNING', 'bool') > 0) return true;
        return SR22T_CFG.alertCorrections && nearStall(simNum('AIRSPEED INDICATED', 'knots'), simNum('INCIDENCE ALPHA', 'degrees'), simNum('ZERO LIFT ALPHA', 'degrees'),
            simNum('STALL ALPHA', 'degrees'), STALL_MARGIN_KT + (tksOn() ? STALL_MARGIN_ICE_KT : 0));
    }

    const ALERT_FIXES = function () {
        const W = sdk.AnnunciationType.Warning, C = sdk.AnnunciationType.Caution, A = sdk.AnnunciationType.Advisory;
        const ias = function () { return simNum('AIRSPEED INDICATED', 'knots'); };
        const fixes = {};
        if (SR22T_CFG.alertCorrections) {
            fixes['aero-stall' + W] = stallWarning;
            // POH 3A-8: 10 to 30 psi counts at or above 1,000 RPM. Below that it is normal at idle. The high side is as stock.
            fixes['oil-press' + C] = function () {
                const p = Math.round(simNum('ENG OIL PRESSURE:1', 'psi'));
                return (p >= 10 && p <= 30 && simNum('GENERAL ENG RPM:1', 'rpm') >= 1000) || (p >= 60 && p <= 100);
            };
            // POH 3A-21
            fixes['flap-overspeed' + C] = function () {
                const pos = simNum('FLAPS HANDLE INDEX', 'number');
                return (pos === 1 && ias() > 155) || (pos === 2 && ias() > 115);
            };
            fixes['fuel-flow' + W] = function () { return simNum('ENG FUEL FLOW GPH:1', 'gallons per hour') + simNum('L:SR22T_FF_EXTRA', 'number') > 41; };
            // TKS supplement: an airspeed or a true airspeed limit, whichever comes first
            fixes['ai-speed-high' + C] = function () { return tksOn() && (ias() > 177 || simNum('AIRSPEED TRUE', 'knots') > 204); };
            fixes['anti-ice-qty' + W] = function () { return tksOn() && tksUsable() < 0.5; };
            fixes['anti-ice-qty' + C] = function () { const q = tksUsable(); return tksOn() && q >= 0.5 && q < 1; };
            fixes['anti-ice-qty' + A] = function () { return !tksOn() && tksUsable() < 1; };
        }
        if (SR22T_CFG.electricalModel) {
            // Limits: POH 2-11. An alternator counts as low after 20 seconds below 2 amps (Cirrus maintenance manual, chapter 24).
            const v = function (name) { return simNum('L:SR22T_EL_' + name, 'number'); };
            const low = function (name, stock) {
                let since = NaN;
                return function () {
                    if (!elecAlerts()) { since = NaN; return simNum('ELECTRICAL GENALT BUS AMPS:' + stock, 'amperes') <= 1; }
                    if (v(name) >= 2) { since = NaN; return false; }
                    if (isNaN(since)) since = Date.now();
                    return Date.now() - since > 20000;
                };
            };
            const volts = function (name, stock) { return elecAlerts() ? v(name) : simNum('ELECTRICAL MAIN BUS VOLTAGE:' + stock, 'volts'); };
            fixes['elec-alt-1' + C] = low('A1', 1);
            fixes['elec-alt-2' + C] = low('A2', 2);
            fixes['m-bus-1' + C] = function () { return volts('M1', 1) <= 24.4; };
            fixes['m-bus-2' + C] = function () { return volts('M2', 2) <= 24.4; };
        }
        return fixes;
    };

    (function patchStockAlerts() {
        const T = sdk.CasAlertTransporter;
        if (!isPfdContext || !T || T.__sr22tFixes) return;
        T.__sr22tFixes = true;
        const fixes = ALERT_FIXES(), create = T.create;
        T.create = function (bus, a, priority) {
            const t = create.apply(this, arguments);
            const key = a && typeof a === 'object' ? a.uuid + a.priority : a + String(priority);
            const cond = fixes[key];
            if (!cond) return t;
            delete fixes[key];   // the first owner is the airplane's plugin
            // On an error the airplane's own condition takes over for good, so an alert can never go missing.
            const bindState = t.bindStateUpdate;
            let failed = false, started = false;
            const ours = function (stock) {
                started = true;
                return function () {
                    if (!failed) {
                        try { return !!cond(); } catch (e) { failed = true; console.error('SR22T Custom: alert ' + key + ' is back to stock', e); }
                    }
                    return !!stock.apply(this, arguments);
                };
            };
            t.bind = function (toWatch, predicate) {
                const readable = toWatch && typeof toWatch.get === 'function' && typeof predicate === 'function';
                return started ? t : bindState.call(t, ours(function () { return readable && predicate(toWatch.get()); }));
            };
            t.bindStateUpdate = function (predicate, state) { return started ? t : bindState.call(t, ours(predicate), state); };
            return t;
        };
    })();

    // ---- Brake temperature ----
    // No published figures for the heat capacity, so this is an estimate: one normal full-stop landing adds roughly 100 F,
    // one hard 80-knot stop comes close to the caution, a second passes the warning, and riding the brakes on a long taxi does too.
    const BRAKE = { massKg: 1633, peakDecel: 3.9, heatJPerK: 5800, coolGroundS: 600, coolAirS: 240, deadZone: 0.03 };   // dead zone: pedal axes that do not rest at exactly zero

    function createBrakeModel() {
        const m = { l: NaN, r: NaN };
        m.update = function (dt, pedalL, pedalR, speedMs, oatF, onGround) {
            if (!isFinite(m.l)) m.l = m.r = oatF;
            const tau = onGround ? BRAKE.coolGroundS : BRAKE.coolAirS;
            const one = function (t, pedal) {
                const watts = onGround ? (pedal > BRAKE.deadZone ? Math.min(pedal, 1) : 0) * BRAKE.peakDecel / 2 * BRAKE.massKg * Math.max(speedMs, 0) : 0;
                return t + watts * dt / BRAKE.heatJPerK * 1.8 - (t - oatF) * dt / tau;
            };
            m.l = one(m.l, pedalL);
            m.r = one(m.r, pedalR);
            return Math.max(m.l, m.r);
        };
        return m;
    }

    function installNewAlerts(binder) {
        if (!isPfdContext || !binder || !binder.bus) return;
        const bus = binder.bus, W = sdk.AnnunciationType.Warning, C = sdk.AnnunciationType.Caution, A = sdk.AnnunciationType.Advisory;
        const reg = new sdk.CasRegistrationManager(bus);
        const alert = function (uuid, title, text, levels, debounceTime) {
            reg.register({ uuid: uuid, message: title, debounceTime: debounceTime });
            bus.getPublisher().pub('cas_register_associated_message', { key: uuid, title: title, message: text });
            return levels.map(function (l) { return sdk.CasAlertTransporter.create(bus, uuid, l); });
        };
        const oxy = SR22T_CFG.oxygenAlerts ? alert('sr22t-oxy', 'OXYGEN RQD', 'Oxygen is required.', [W, C]) : null;
        const oxyLeft = SR22T_CFG.oxygenAlerts ? alert('sr22t-oxy-left', 'OXYGEN LEFT ON', 'Oxygen system is left on after shutdown.', [A])[0] : null;
        const oxyQty = SR22T_CFG.oxygenAlerts && SR22T_CFG.oxygenModel ? alert('sr22t-oxy-qty', 'OXYGEN QTY', 'Oxygen quantity is low.', [W, C, A]) : null;
        const oxyFault = oxyQty ? alert('sr22t-oxy-fault', 'OXYGEN FAULT', 'Oxygen system fault.', [W], 5000)[0] : null;
        const brake = SR22T_CFG.brakeTempAlerts ? alert('sr22t-brake', 'BRAKE TEMP', 'Brake temperature is high.', [W, C]) : null;
        const imbalance = SR22T_CFG.tksModel ? alert('sr22t-tks-imb', 'ANTI ICE QTY', 'Fluid quantity imbalance has been detected (TKS).', [C])[0] : null;
        const flow = SR22T_CFG.tksModel ? alert('sr22t-tks-flow', 'ANTI ICE FLOW', 'Flow rate is low (TKS).', [W], 5000)[0] : null;
        const brakes = createBrakeModel();
        let last = NaN, above = 0, hot = 0;
        bus.getSubscriber().on('simTime').atFrequency(4).handle(function (t) {
            try {
                const dt = t > last ? Math.min((t - last) / 1000, 2) : 0;
                last = t;
                const onGround = simNum('SIM ON GROUND', 'bool') > 0;
                if (oxy) {
                    const alt = simNum('PRESSURE ALTITUDE', 'feet'), on = simNum('L:SR22T_OXYGEN_ON', 'bool') > 0;
                    above = alt > 12500 && !on ? above + dt : 0;   // POH 3A-24: more than 30 minutes; POH 3-42: at once above 14,000 ft
                    oxy[0].set(alt > 14000 && !on);
                    oxy[1].set(above > 1800);
                    oxyLeft.set(on && onGround && !(simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0));
                }
                if (oxyQty && simNum('L:SR22T_OXY_LIVE', 'number') > 0) {
                    // POH 3-42, 3A-24, 3A-25: warning below 400 psi, caution 400 to 800. An advisory while below 12,500 ft with the
                    // system off. FAULT here means switched on with too little pressure to flow; under 200 psi is an estimate.
                    const psi = simNum('L:SR22T_OXY_PSI', 'number'), high = simNum('PRESSURE ALTITUDE', 'feet') > 12500, on = simNum('L:SR22T_OXYGEN_ON', 'bool') > 0, use = on || high;
                    oxyQty[0].set(use && psi < 400);
                    oxyQty[1].set(use && psi >= 400 && psi < 800);
                    oxyQty[2].set(!use && psi < 800);
                    oxyFault.set(on && high && psi < 200);
                }
                if (brake) {
                    const f = brakes.update(dt, simNum('BRAKE LEFT POSITION', 'percent over 100'), simNum('BRAKE RIGHT POSITION', 'percent over 100'),
                        simNum('GROUND VELOCITY', 'knots') * 0.5144, simNum('AMBIENT TEMPERATURE', 'fahrenheit'), onGround);
                    SimVar.SetSimVarValue('L:SR22T_BRAKE_TEMP_L', 'number', Math.round(brakes.l));
                    SimVar.SetSimVarValue('L:SR22T_BRAKE_TEMP_R', 'number', Math.round(brakes.r));
                    hot = f >= 270 ? hot + dt : 0;                 // POH 3A-23: 270 to 293 F for more than 5 seconds; POH 3-48: above 293 F
                    brake[0].set(f > 293);
                    brake[1].set(hot > 5);
                }
                if (imbalance) {
                    imbalance.set(tksOn() && Math.abs(simNum('L:WT1000_TKS_QtyLeft', 'gallons') - simNum('L:WT1000_TKS_QtyRight', 'gallons')) > 1);
                    flow.set(simNum('L:SR22T_TKS_LOWFLOW', 'bool') > 0);
                }
            } catch (e) {}
        });
    }

    /** Oxygen softkey on the engine page. The airplane has a panel switch; the simulator cockpit has none that works. */
    function wireOxygenSoftkey(menuSystem) {
        const menu = SR22T_CFG.oxygenAlerts && menuSystem.getMenu('engine-menu');
        if (!menu || menu.__sr22tOxy) return;
        menu.__sr22tOxy = true;
        const on = function () { return simNum('L:SR22T_OXYGEN_ON', 'bool') > 0; };
        menu.addItem(6, 'Oxygen', function () {
            const v = !on();
            SimVar.SetSimVarValue('L:SR22T_OXYGEN_ON', 'bool', v ? 1 : 0);
            menu.getItem(6).value.set(v);
        }, on());
    }
