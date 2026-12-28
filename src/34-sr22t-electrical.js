    // ===== Module 34: Electrical system =====
    // Bus layout and diodes: SR22T POH 7-46 to 7-52 and Cirrus Wiring Manual 91-00 figures 91-0010 and 91-0011.
    // Amps: Wiring Manual 91-00 figure 91-003, "Circuit Load Chart, 22-3026 & subs w/ Perspective Avionics, 22T-0001 & subs",
    // which Cirrus measured in the airplane at 28 VDC. Lines marked * are not in that chart and are worked out or estimated.
    // The simulator has one pool of power, so the buses are calculated here. A unit whose breaker is out or whose bus is dead is
    // then really switched off, through the simulator's own circuit breakers. The simulator's wiring is not changed.
    const ELEC = {
        alt1V: 28, alt2V: 28.75, diodeV: 0.7, liveV: 18,          // POH 7-46; the diode drop is an estimate *
        alt1Max: 100, alt2Max: 70, bat1Ah: 10, bat2Ah: 7,         // POH 7-46
        fieldA: 3.5, starterA: 120,                              // starter *
        landingA: 2.18,                                          // landing light and its relay, on a fuse, not a breaker
        pfdA: 3.28, pfdSmall: 0.44, mfdA: 3.19, mfdSmall: 0.08,   // the B feeds: chart bus totals less the other loads *
        standbyA: 0.65
    };
    /** Amps for each breaker, by state. Names as on the Breakers page. */
    const ELEC_LOADS = {
        'A/C COND': function (s) { return s.ac ? 10.25 : 0; },
        'ALT 1': function (s) { return s.altSw1 ? ELEC.fieldA : 0; },
        'A/C COMPR': function (s) { return s.ac ? 0.55 : 0; },
        'CABIN FAN': function (s) { return s.ac ? 9.15 : 0; },
        'STARTER': function (s) { return s.starter ? 0.1 : 0; },
        'AVIONICS FAN 1': function () { return 0.39; },
        'NAV LIGHTS': function (s) { return s.nav ? 3.72 : 0; },
        'STROBE LIGHTS': function (s) { return s.strobe ? 3.2 : 0; },
        'PITOT HEAT': function (s) { return s.pitot ? 3.6 : 0; },
        'FLAPS': function (s) { return s.flaps ? 6.5 : 0.07; },
        'LANDING LIGHTS': function (s) { return s.landing ? 1.04 : 0; },   // recognition lights, POH 7-57
        'YAW SERVO': function (s) { return s.yaw ? 1.4 : 0; },
        'AVIONICS FAN 2': function () { return 0.43; },
        'GPS NAV GIA 2': function () { return 0.68; },
        'COM 2': function () { return 0.3; },
        'ADAHRS 2': function () { return 0.54; },
        'FUEL PUMP': function (s) { return s.pump === 2 ? 2.5 : s.pump === 1 ? 1 : 0; },   // HIGH BOOST *
        'ICE PROTECT 2': function (s) { return s.tksBackup ? 1.5 : 0; },
        'ALT 2': function (s) { return s.altSw2 ? ELEC.fieldA : 0; },
        'ENGINE INSTR': function () { return 0.19; },
        'ROLL TRIM': function (s) { return s.rollTrim ? 0.75 : 0; },
        'PITCH TRIM': function (s) { return s.pitchTrim ? 0.3 : 0; },
        'GPS NAV GIA 1': function () { return 0.68; },
        'COM 1': function () { return 0.3; },
        'ADAHRS 1': function () { return 0.41; },
        'ICE PROTECT 1': function (s) { return s.tksPumps * 1.5; },
        'CABIN LIGHTS/OXY': function (s) { return (s.panelLights ? 0.42 : 0) + (s.cabinLights ? 0.14 : 0) + (s.floodLights ? 0.18 : 0); },
        'CABIN AIR CTRL': function () { return 0.78; },
        'FUEL QTY': function () { return 0.21; },
        'AP SERVOS': function (s) { return s.autopilot ? 1.97 : 0; },
        'KEYPADS/AP CTRL': function () { return 0.25; },
        'AUDIO PANEL': function () { return 0.35; },
        'DATA LINK/WX': function () { return 1.82; },
        'XPONDER': function () { return 0.47; },
        'TRAFFIC': function () { return 1.29; }
    };
    const ELEC_BUS_OF = {};
    CB_PANEL.forEach(function (col) { col.forEach(function (g) { g[1].forEach(function (b) { ELEC_BUS_OF[b[0]] = g[0]; }); }); });

    /** Resting battery voltage, 24 V lead-acid, and what is left of it while it supplies current. */
    const batteryVolts = function (charge, amps, ohms) {
        if (!(charge > 0)) return 0;
        const rest = 23 + 2.6 * charge - (charge < 0.1 ? (0.1 - charge) * 60 : 0);
        return Math.max(amps > 0.05 ? rest - 0.8 - amps * ohms : rest, 0);
    };

    function createElectricalModel() {
        const m = { charge1: NaN, charge2: NaN, amps: {}, busV: {}, busA: {}, alt1: 0, alt2: 0, batt1: 0, batt2: 0, m1: 0, m2: 0, ess: 0, out: function () { return false; }, shown: { alt1: 0, alt2: 0, batt1: 0 } };
        /** True when the breaker is in and its bus is live. */
        m.powered = function (name) { return !m.out(name) && (m.busV[ELEC_BUS_OF[name]] || 0) >= ELEC.liveV; };
        /** s.out(name): breaker pulled. s.gen1, s.gen2: the simulator's alternator is turning and healthy. */
        m.update = function (dt, s) {
            m.out = s.out;
            if (isNaN(m.charge1)) { m.charge1 = s.charge1; m.charge2 = s.charge2; }
            const D = ELEC.diodeV, on1 = s.bat1 && m.charge1 > 0, on2 = s.bat2 && !s.out('BAT 2') && m.charge2 > 0;
            // An alternator needs its switch, its breaker and field current from its bus. Both start from a battery.
            const field1 = (m.busV['A/C BUS 1'] || 0) >= ELEC.liveV || (on1 && batteryVolts(m.charge1, 0, 0) >= ELEC.liveV), field2 = (m.busV['ESSENTIAL BUS 2'] || 0) >= ELEC.liveV || (on1 && batteryVolts(m.charge1, 0, 0) >= ELEC.liveV) || (on2 && batteryVolts(m.charge2, 0, 0) >= ELEC.liveV);
            const alt1 = s.gen1 && s.altSw1 && !s.out('ALT 1') && field1, alt2 = s.gen2 && s.altSw2 && !s.out('ALT 2') && field2;
            const vb1 = on1 ? batteryVolts(m.charge1, Math.max(-m.batt1, 0), 0.025) : 0, vb2 = on2 ? batteryVolts(m.charge2, Math.max(-m.batt2, 0), 0.05) : 0;
            const d1 = s.external ? 28.3 : alt1 ? ELEC.alt1V : vb1, d2 = alt2 ? ELEC.alt2V : Math.max(d1 - D, 0);
            const mainFeed = Math.max(Math.max(d1, d2) - D, 0), tie = !s.out('ESSENTIAL POWER');
            const e1 = tie ? Math.max(mainFeed, vb2) : vb2, e2 = tie ? e1 : mainFeed;   // BAT 2 reaches ESS BUS 2 only through ESSENTIAL POWER
            const V = m.busV = {
                'CONV': vb1, 'A/C BUS 1': d1, 'A/C BUS 2': d1, 'MAIN BUS 3': d1, 'MAIN BUS 1': d2, 'MAIN BUS 2': d2, 'NON-ESSENTIAL': d2,
                'AVIONICS BUS': s.avionics && !s.out('AVIONICS') ? d2 : 0, 'ESSENTIAL BUS 1': e1, 'ESSENTIAL BUS 2': e2
            };
            const A = m.amps = {}, sum = m.busA = {};
            Object.keys(V).forEach(function (b) { sum[b] = 0; });
            const put = function (name, amps) { if (m.powered(name) && amps > 0) { A[name] = amps; sum[ELEC_BUS_OF[name]] += amps; } };
            Object.keys(ELEC_LOADS).forEach(function (n) { put(n, ELEC_LOADS[n](s)); });
            // Units with two feeds. Either one carries the whole unit when the other is gone.
            const pair = function (small, big, total, share) {
                const a = m.powered(small), b = m.powered(big);
                put(small, a && b ? share : total);
                put(big, a && b ? total - share : total);
            };
            pair('PFD A', 'PFD B', ELEC.pfdA, ELEC.pfdSmall);
            pair('MFD A', 'MFD B', ELEC.mfdA, ELEC.mfdSmall);
            pair('STDBY ATTD B', 'STDBY ATTD A', ELEC.standbyA, 0);
            if (V['AVIONICS BUS'] > 0) { A.AVIONICS = sum['AVIONICS BUS'] + 0.08; sum['MAIN BUS 1'] += A.AVIONICS; }
            const landing = s.landing && d1 >= ELEC.liveV ? ELEC.landingA : 0;

            const charging = function (charge, ah, v) { return v > 26 && charge < 1 ? Math.min((1 - charge) * ah * 30, 20) : 0; };
            let ess = sum['ESSENTIAL BUS 1'] + sum['ESSENTIAL BUS 2'], onBat2 = 0, chg2 = 0;
            if (!tie) { onBat2 = sum['ESSENTIAL BUS 1']; ess = sum['ESSENTIAL BUS 2']; }
            else if (vb2 > mainFeed) { onBat2 = ess; ess = 0; }
            else if (on2) { chg2 = charging(m.charge2, ELEC.bat2Ah, e1); ess += chg2; }
            A['ESSENTIAL POWER'] = tie && onBat2 === 0 ? sum['ESSENTIAL BUS 1'] + chg2 : 0;
            A['BAT 2'] = onBat2 || chg2;
            let i2 = sum['MAIN BUS 1'] + sum['MAIN BUS 2'] + sum['NON-ESSENTIAL'], i1 = sum['MAIN BUS 3'] + sum['A/C BUS 1'] + sum['A/C BUS 2'] + landing;
            if (d2 >= d1 && alt2) i2 += ess; else i1 += ess;
            if (!alt2) { i1 += i2; i2 = 0; }
            m.alt2 = alt2 ? Math.min(i2, ELEC.alt2Max) : 0;
            if (s.starter && s.bat1) { m.alt1 = 0; m.batt1 = -(ELEC.starterA + i1); }
            else if (alt1 || s.external) {
                const chg = s.bat1 ? charging(m.charge1, ELEC.bat1Ah, d1) : 0;
                m.alt1 = alt1 && !s.external ? Math.min(i1 + chg, ELEC.alt1Max) : 0;
                m.batt1 = alt1 && i1 > ELEC.alt1Max ? ELEC.alt1Max - i1 : chg;
            } else { m.alt1 = 0; m.batt1 = on1 ? -i1 : 0; }
            m.batt2 = onBat2 > 0 ? -onBat2 : chg2;
            m.charge1 = Math.min(Math.max(m.charge1 + m.batt1 * dt / 3600 / ELEC.bat1Ah, 0), 1);
            m.charge2 = Math.min(Math.max(m.charge2 + m.batt2 * dt / 3600 / ELEC.bat2Ah, 0), 1);
            m.m1 = d1; m.m2 = d2; m.ess = e1; m.alive1 = alt1; m.alive2 = alt2;
            const k = 1 - Math.exp(-dt / 0.5), z = m.shown;
            z.alt1 += (m.alt1 - z.alt1) * k; z.alt2 += (m.alt2 - z.alt2) * k; z.batt1 += (Math.max(Math.min(m.batt1, 59), -59) - z.batt1) * k;
            return m;
        };
        return m;
    }

    /**
     * Switches simulator circuits off and on through the simulator's breakers. The avionics cannot read which bus feeds a
     * circuit, or a breaker's position. They can read whether the circuit has power. So the breakers on buses 1 to 12 are
     * tried in turn until the circuit goes dead, and the same ones are pushed back in to restore it.
     */
    function createCircuitControl(io) {
        const N = 12, STEP = 350, st = {}, get = function (c) { return st[c] || (st[c] = { sent: io.load(c), last: 0, kills: [], failed: false, since: NaN }); };
        let job = null;
        const k = { st: st };
        k.update = function (now, dead, all) {
            if (job) {
                if (now - job.at < STEP) return;
                const s = get(job.c);
                if (job.undo) {
                    if (job.undo.length) { io.send(job.undo.shift(), job.c); job.at = now - STEP + 80; return; }
                    if (job.fail) { s.failed = true; }
                    s.sent = []; io.save(job.c, s.sent); job = null; return;
                }
                if (!io.isOn(job.c)) {
                    if (s.sent.length) s.last = s.sent[s.sent.length - 1];
                    io.save(job.c, s.sent); s.failed = false; job = null; return;
                }
                if (!job.order.length) { job.undo = s.sent.slice(); job.fail = true; return; }   // it would not switch off: put everything back
                const n = job.order.shift();
                s.sent.push(n); io.save(job.c, s.sent); io.send(n, job.c); job.at = now;
                return;
            }
            for (let i = 0; i < all.length; i++) {
                const c = all[i], s = get(c), want = dead.has(c), on = io.isOn(c);
                if (!want) { s.failed = false; s.since = NaN; if (s.sent.length) { job = { c: c, undo: s.sent.slice(), at: now }; return; } continue; }
                if (s.failed || !on) { s.since = NaN; continue; }
                if (isNaN(s.since)) { s.since = now; continue; }
                if (now - s.since < 1500) continue;                       // must stay dead for a moment, so a slow start does not count
                s.kills = s.kills.filter(function (t) { return now - t < 60000; });
                if (s.kills.length >= 3) { s.failed = true; continue; }    // something else keeps switching it on
                s.kills.push(now); s.since = NaN;
                s.sent = [];                                              // power is on, so any earlier breaker was reset by the simulator
                const order = []; if (s.last) order.push(s.last);
                for (let n = 1; n <= N; n++) if (n !== s.last) order.push(n);
                job = { c: c, order: order, at: now - STEP };
                return;
            }
        };
        k.failed = function (c) { return !!(st[c] && st[c].failed); };
        k.busy = function () { return !!job; };
        return k;
    }

    let electrical = null;   // the running model on the MFD
    /** Whether equipment behind a breaker has power. volts: the simulator's bus, used when the electrical system is switched off. */
    const breakerPower = function (name, volts) { return electrical && electrical.active ? electrical.powered(name) : simNum('ELECTRICAL MAIN BUS VOLTAGE:' + volts, 'volts') > 18 && !isBreakerPulled(name); };

    function installElectricalModel(binder) {
        if (!SR22T_CFG.electricalModel || !isMfdContext || !binder || !binder.bus) return;
        const bus = binder.bus, model = window.__sr22tElectrical = createElectricalModel(), pub = bus.getPublisher();
        electrical = model;
        model.active = false;
        model.real = SR22T_CFG.electricalBuses;   // softkey Sim Power switches it off for the flight
        model.ac = false;
        let last = NaN, stock = null, set = null, flap = NaN, trimP = NaN, trimR = NaN, beat = 0, control = null;
        const on = function (n) { return simNum(n, 'bool') > 0; };
        const save = function (n, v) { SimVar.SetSimVarValue(n, 'number', v); };
        sdk.KeyEventManager.getManager(bus).then(function (km) {
            control = model.control = createCircuitControl({
                isOn: function (c) { return on('CIRCUIT ON:' + c); },
                send: function (n, c) { km.triggerKey('ELECTRICAL_CIRCUIT_BREAKER_TOGGLE', false, n, c); },
                load: function (c) { const v = simNum('L:SR22T_EL_K' + c, 'number'), r = []; for (let n = 1; n <= 12; n++) if (v & (1 << n)) r.push(n); return r; },
                save: function (c, list) { save('L:SR22T_EL_K' + c, list.reduce(function (a, n) { return a | (1 << n); }, 0)); }
            });
        });
        const feeds = {};   // circuit -> breakers that feed it
        CB_PANEL.forEach(function (col) { col.forEach(function (g) { g[1].forEach(function (b) { ((b[2] && b[2].c) || []).forEach(function (c) { (feeds[c] = feeds[c] || []).push(b[0]); }); }); }); });
        const circuits = Object.keys(feeds).map(Number);
        model.circuitsOf = function (name) { return circuits.filter(function (c) { return feeds[c].indexOf(name) >= 0; }); };

        bus.getSubscriber().on('simTime').atFrequency(5).handle(function (t) {
            try {
                if (!stock) {
                    const e = findStockObject('electrical');
                    if (e && e.batt1AmpsOut && e.essBusVoltsOut) {
                        stock = e;
                        set = { batt: e.batt1AmpsOut.set.bind(e.batt1AmpsOut), ess: e.essBusVoltsOut.set.bind(e.essBusVoltsOut) };
                        e.batt1AmpsOut.set = e.essBusVoltsOut.set = function () {};   // the stock figures are replaced below
                    }
                }
                const dt = t > last ? Math.min((t - last) / 1000, 5) : 0;
                last = t;
                const rpm = simNum('GENERAL ENG RPM:1', 'rpm'), tks = window.__sr22tTks || {}, backup = on('L:SR22T_TKS_PUMP_BKUP');
                const flapNow = simNum('TRAILING EDGE FLAPS LEFT PERCENT', 'percent over 100'), tp = simNum('ELEVATOR TRIM POSITION', 'degrees'), tr = simNum('AILERON TRIM PCT', 'percent over 100');
                const moved = function (a, b, e) { return isFinite(b) && Math.abs(a - b) > e; };
                // The simulator decides whether an alternator works: it has to turn and make voltage.
                const gen = function (i) { return rpm > 500 && (simNum('ELECTRICAL GENALT BUS VOLTAGE:' + i, 'volts') > 20 || simNum('ELECTRICAL GENALT BUS AMPS:' + i, 'amperes') > 1); };
                const altSw = function (i) { return on('GENERAL ENG MASTER ALTERNATOR:' + i); };
                const pct = function (i) { const p = simNum('ELECTRICAL BATTERY ESTIMATED CAPACITY PCT:' + i, 'percent'); return p > 1 ? Math.min(p / 100, 1) : 1; };
                // Safeguards: if a reading above says no power while the simulator plainly has power, believe the simulator.
                const simVolts = simNum('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), external = on('EXTERNAL POWER ON:1');
                let g1 = gen(1), g2 = gen(2), b1 = on('ELECTRICAL MASTER BATTERY:1');
                const b2 = on('ELECTRICAL MASTER BATTERY:2');
                if (!g1 && !g2 && rpm > 500 && !external && simVolts > 27 && (altSw(1) || altSw(2))) g1 = g2 = true;
                if (!b1 && !b2 && !external && !g1 && !g2 && simVolts > ELEC.liveV) b1 = true;
                const avionics = on('AVIONICS MASTER SWITCH') || on('AVIONICS MASTER SWITCH:1') || on('CIRCUIT ON:25') || on('CIRCUIT ON:26') || on('CIRCUIT ON:34');
                model.update(dt, {
                    out: isBreakerPulled, gen1: g1, gen2: g2, altSw1: altSw(1), altSw2: altSw(2),
                    bat1: b1, bat2: b2, external: external, charge1: pct(1), charge2: pct(2),
                    starter: on('GENERAL ENG STARTER:1') && rpm < 500, avionics: avionics,
                    nav: on('LIGHT NAV'), strobe: on('LIGHT STROBE'), landing: on('LIGHT LANDING'), pitot: on('PITOT HEAT SWITCH:1'), ac: model.ac && rpm > 500,
                    pump: simNum('L:SR22T_FUEL_PUMP_STATE', 'number'), autopilot: on('AUTOPILOT MASTER'), yaw: on('AUTOPILOT YAW DAMPER') || on('AUTOPILOT MASTER'),
                    flaps: moved(flapNow, flap, 0.0005), pitchTrim: moved(tp, trimP, 0.001), rollTrim: moved(tr, trimR, 0.0005),
                    panelLights: on('LIGHT PANEL'), cabinLights: on('LIGHT CABIN'), floodLights: on('LIGHT GLARESHIELD'),
                    tksPumps: (tks.p1 ? 1 : 0) + (tks.p2 && !backup ? 1 : 0), tksBackup: !!tks.p2 && backup
                });
                flap = flapNow; trimP = tp; trimR = tr;
                model.active = true;
                pub.pub('sr22t_alt1_amps', model.shown.alt1, false, true);
                pub.pub('sr22t_alt2_amps', model.shown.alt2, false, true);
                pub.pub('sr22t_m1_volts', model.m1, false, true);
                pub.pub('sr22t_m2_volts', model.m2, false, true);
                if (set) { set.batt(model.shown.batt1); set.ess(model.ess); }
                // for the PFD's alerts
                const r = function (v) { return Math.round(v * 10) / 10; };
                save('L:SR22T_EL_A1', r(model.shown.alt1)); save('L:SR22T_EL_A2', r(model.shown.alt2)); save('L:SR22T_EL_B1', r(model.shown.batt1));
                save('L:SR22T_EL_M1', r(model.m1)); save('L:SR22T_EL_M2', r(model.m2)); save('L:SR22T_EL_ESS', r(model.ess));
                save('L:SR22T_EL_BEAT', beat = beat % 100000 + 1);

                if (control) {
                    const dead = new Set(circuits.filter(function (c) { return !feeds[c].some(function (n) { return model.real ? model.powered(n) : !isBreakerPulled(n); }); }));
                    if (simNum('L:SR22T_EL_KEEP_MFD', 'number') > 0) dead.delete(40);
                    control.update(Date.now(), dead, circuits);
                }
            } catch (e) {}
        });
    }

    /** PFD side. If the MFD's code stops while the MFD is switched off, nobody else could switch it on again. */
    function installElectricalGuard(binder) {
        if (!SR22T_CFG.electricalModel || !isPfdContext || !binder || !binder.bus) return;
        let beat = NaN, at = 0;
        sdk.KeyEventManager.getManager(binder.bus).then(function (km) {
            binder.bus.getSubscriber().on('simTime').atFrequency(1).handle(function () {
                const b = simNum('L:SR22T_EL_BEAT', 'number'), now = Date.now(), mask = simNum('L:SR22T_EL_K40', 'number');
                if (b !== beat) { beat = b; at = now; return; }
                if (!mask || now - at < 8000) return;
                SimVar.SetSimVarValue('L:SR22T_EL_KEEP_MFD', 'number', 1);
                SimVar.SetSimVarValue('L:SR22T_EL_K40', 'number', 0);
                for (let n = 1; n <= 12; n++) if (mask & (1 << n)) km.triggerKey('ELECTRICAL_CIRCUIT_BREAKER_TOGGLE', false, n, 40);
            });
        });
    }

    /** Figures for the PFD's electrical alerts, or null when the MFD is not supplying them. */
    const elecAlerts = (function () {
        let beat = NaN, at = 0;
        return function () {
            const b = simNum('L:SR22T_EL_BEAT', 'number'), now = Date.now();
            if (b !== beat) { beat = b; at = now; }
            return SR22T_CFG.electricalModel && b > 0 && now - at < 5000;
        };
    })();

    /** Engine page: alternator amps and bus volts come from the model. Battery amps and essential volts already do, on every display. */
    function patchElectricalPanel(c) {
        if (!SR22T_CFG.electricalModel || !isMfdContext || !c || c.__sr22tAmps || !c.alt1Subject || !c.alt2Subject || !c.essBusSubject || !c.props || !c.props.bus) return;
        c.__sr22tAmps = true;
        const sub = c.props.bus.getSubscriber();
        c.alt1Subject.setConsumer(sub.on('sr22t_alt1_amps').withPrecision(0));
        c.alt2Subject.setConsumer(sub.on('sr22t_alt2_amps').withPrecision(0));
        if (c.m1BusSubject && c.m2BusSubject) {
            c.m1BusSubject.setConsumer(sub.on('sr22t_m1_volts').withPrecision(1));
            c.m2BusSubject.setConsumer(sub.on('sr22t_m2_volts').withPrecision(1));
        }
    }
