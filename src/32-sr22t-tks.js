    // ===== Module 32: TKS ice protection =====
    // Garmin Pilot's Guide 190-02183 pp. 119-123 and the SR22 TKS supplement 13772-150 (the SR22T's own is 13772-151, not
    // read). NORM: both pumps 30 s on, 90 s off. HIGH: pump 1 all the time. MAX: both pumps for 2 minutes. PUMP BKUP: pump 2
    // all the time, past the timer box. Auto tank: the low tank's valve closes above 0.25 gal difference, opens at 0.15.

    const TKS = { pumpGph: 6.4, onS: 30, cycleS: 120, maxS: 120, closeGal: 0.25, openGal: 0.15, tankGal: 4, lbPerGal: 9.125 };

    function createTksModel() {
        const m = { left: 0, right: 0, mode: 0, clock: 0, maxLeft: 0, valveL: true, valveR: true, p1: false, p2: false, flow: 0, range: 0, lowFlow: false };
        /** s: selected 0 off / 1 NORM / 2 HIGH, backup, tank 0 auto / 1 left / 2 right, power1, power2, windshield */
        m.update = function (dt, s) {
            if (s.selected === 0) { m.maxLeft = 0; m.clock = 0; }
            m.maxLeft = Math.max(m.maxLeft - dt, 0);
            m.mode = s.selected === 0 ? 0 : m.maxLeft > 0 ? 3 : s.selected;
            m.clock = m.mode === 1 ? (m.clock + dt) % TKS.cycleS : 0;
            const pulse = m.mode === 1 && m.clock < TKS.onS;
            const want1 = m.mode >= 2 || pulse, want2 = m.mode === 3 || pulse;
            m.p1 = s.power1 && want1;
            m.p2 = (s.power1 && want2) || (s.power2 && s.backup);

            const d = m.left - m.right;
            if (s.tank === 0) {
                if (Math.abs(d) > TKS.closeGal) { m.valveL = d > 0; m.valveR = d < 0; }
                else if (Math.abs(d) <= TKS.openGal) { m.valveL = m.valveR = true; }
            } else { m.valveL = s.tank === 1; m.valveR = s.tank === 2; }
            if (s.tank === 0) {   // an empty tank is shut so it cannot feed air
                if (m.left <= 0) { m.valveL = false; m.valveR = true; }
                if (m.right <= 0) { m.valveR = false; m.valveL = m.left > 0; }
            }
            const fromL = m.valveL && m.left > 0, fromR = m.valveR && m.right > 0, sources = (fromL ? 1 : 0) + (fromR ? 1 : 0);
            m.flow = sources ? ((m.p1 ? 1 : 0) + (m.p2 ? 1 : 0)) * TKS.pumpGph + (s.windshield ? 1 : 0) : 0;
            const used = m.flow * dt / 3600;
            if (fromL) m.left = Math.max(m.left - used / sources, 0);
            if (fromR) m.right = Math.max(m.right - used / sources, 0);

            const wanted = m.mode > 0 || s.backup;
            m.lowFlow = wanted && (!sources || (m.mode > 0 && !s.power1) || (s.backup && !s.power2));
            m.active = wanted && sources > 0 && ((m.mode > 0 && s.power1) || (s.backup && s.power2));
            // Average flow, for the time and range figures.
            m.range = !m.active ? 0 : Math.min((m.mode > 0 && s.power1 ? [0, 3.2, 6.4, 12.8][m.mode] : 0) + (s.backup && s.power2 && m.mode !== 3 ? (m.mode === 1 ? 4.8 : 6.4) : 0), 12.8);
            m.shown = m.mode || (s.backup ? 2 : 0);
            return m;
        };
        m.max = function () { m.maxLeft = TKS.maxS; };
        return m;
    }

    function installTksModel(binder) {
        if (!SR22T_CFG.tksModel || !isMfdContext || !binder || !binder.bus) return;
        const bus = binder.bus, model = createTksModel();
        window.__sr22tTks = model;
        let calc = null, last = NaN, toggleAt = -1e9, mismatch = 0, settle = 8;
        const num = function (n, v) { SimVar.SetSimVarValue(n, 'number', v); };
        const weightGal = function () { return simNum('PAYLOAD STATION WEIGHT:7', 'pounds') / TKS.lbPerGal - 0.5; };
        const fill = function (gal) { model.left = model.right = Math.min(Math.max(gal / 2, 0), TKS.tankGal); };
        const power = function (index, breaker) { return breakerPower(breaker, index); };

        /** Full tanks, 8 gallons usable. On the ground only. */
        model.service = function () {
            if (!(simNum('SIM ON GROUND', 'bool') > 0)) return false;
            SimVar.SetSimVarValue('PAYLOAD STATION WEIGHT:7', 'pounds', 8.5 * TKS.lbPerGal);
            model.left = model.right = TKS.tankGal;
            mismatch = -20;   // give the simulator time to take the new weight
            return true;
        };

        /** Puts back a saved amount in each tank. */
        model.restore = function (left, right) {
            model.left = Math.min(Math.max(left, 0), TKS.tankGal); model.right = Math.min(Math.max(right, 0), TKS.tankGal);
            SimVar.SetSimVarValue('PAYLOAD STATION WEIGHT:7', 'pounds', (model.left + model.right + 0.5) * TKS.lbPerGal);
            mismatch = -20;
        };

        const attach = function () {
            calc = findStockObject('antiIceCalculator');
            if (!calc || typeof calc.setOperatingMode !== 'function' || !calc.tksSwitches) { calc = null; return; }
            // The stock timer returns early whenever it has no previous time, which keeps its fluid arithmetic out of the way.
            Object.defineProperty(calc, 'previousTimestamp', { get: function () { return undefined; }, set: function () {}, configurable: true });
            const wasOn = calc.operatingMode;
            calc.setOperatingMode = function (mode) { if (mode === 3) model.max(); };
            calc.operatingMode = 0;
            if (wasOn === 3) model.max();
            const windshield = calc.triggerWindshieldDeice;
            calc.triggerWindshieldDeice = function () {
                if (power(1, 'ICE PROTECT 1') && tksUsable() > 0) windshield.call(calc);
            };
            fill(weightGal());
        };

        // The airplane has a PUMP BKUP switch. If the cockpit's or a panel's sends a signal with that name, it works the backup pump.
        bus.getSubscriber().on('hEvent').handle(function (h) {
            if (!/B(AC)?KU?P/i.test(h) || !/PUMP|DEICE|TKS/i.test(h) || /DISPLAY/i.test(h)) return;
            const on = /_ON$/i.test(h) ? true : /_OFF$/i.test(h) ? false : !(simNum('L:SR22T_TKS_PUMP_BKUP', 'bool') > 0);
            SimVar.SetSimVarValue('L:SR22T_TKS_PUMP_BKUP', 'bool', on ? 1 : 0);
        });

        bus.getSubscriber().on('simTime').atFrequency(2).handle(function (t) {
            try {
                if (!calc) { attach(); if (!calc) return; }
                const dt = t > last ? Math.min((t - last) / 1000, 5) : 0;
                last = t;
                // The simulator may still be loading the airplane. Writing an empty tank now would also erase the loaded fluid.
                if (settle > 0) { settle--; fill(weightGal()); return; }
                model.ready = true;
                // Fluid added from the simulator's own weight page: accept it once it has stayed different.
                mismatch = mismatch < 0 ? mismatch + 1 : Math.abs(weightGal() - model.left - model.right) > 0.087 ? mismatch + 1 : 0;
                if (mismatch >= 6) {
                    if (weightGal() > 8.01) SimVar.SetSimVarValue('PAYLOAD STATION WEIGHT:7', 'pounds', 8.5 * TKS.lbPerGal);
                    fill(weightGal());
                    mismatch = 0;
                }
                model.update(dt, {
                    selected: calc.tksSwitches.master.get() ? (calc.tksSwitches.mode.get() === 2 ? 2 : 1) : 0, backup: simNum('L:SR22T_TKS_PUMP_BKUP', 'bool') > 0,
                    tank: simNum('L:WT1000_TKS_TankMode', 'number'), power1: power(1, 'ICE PROTECT 1'), power2: power(1, 'ICE PROTECT 2'), windshield: !!calc.windshieldDeiceActive
                });
                SimVar.SetSimVarValue('L:WT1000_TKS_QtyLeft', 'gallons', model.left);
                SimVar.SetSimVarValue('L:WT1000_TKS_QtyRight', 'gallons', model.right);
                num('L:WT1000_TKS_CurrentMode', model.shown);
                SimVar.SetSimVarValue('L:WT1000_TKS_CurrentFlow', 'gallons per hour', model.range);
                num('L:SR22T_TKS_VALVES', (model.valveL ? 1 : 0) + (model.valveR ? 2 : 0));
                num('L:SR22T_TKS_LOWFLOW', model.lowFlow ? 1 : 0);
                // The simulator's ice protection is on or off; it follows whether fluid is really reaching the wing.
                if (calc.keyEventManager && (simNum('STRUCTURAL DEICE SWITCH', 'bool') > 0) !== model.active && t - toggleAt > 2000) {
                    toggleAt = t;
                    calc.keyEventManager.triggerKey('TOGGLE_STRUCTURAL_DEICE', true);
                }
            } catch (e) {}
        });
    }

    /** Backup pump softkey on the Anti-Ice menu. The L variable can also be bound to a hardware switch. */
    function wireTksSoftkey(menuSystem) {
        const menu = SR22T_CFG.tksModel && menuSystem.getMenu('sr22t-anti-ice');
        if (!menu || menu.__sr22tBkup) return;
        menu.__sr22tBkup = true;
        const on = function () { return simNum('L:SR22T_TKS_PUMP_BKUP', 'bool') > 0; };
        menu.addItem(4, 'Bkup Pump', function () {
            const v = !on();
            SimVar.SetSimVarValue('L:SR22T_TKS_PUMP_BKUP', 'bool', v ? 1 : 0);
            menu.getItem(4).value.set(v);
        }, on());
        menu.addItem(6, 'Fill TKS', function () { if (window.__sr22tTks && window.__sr22tTks.service) window.__sr22tTks.service(); });
    }

    /** Runs fn when the simulator takes a component away. */
    function onDestroyed(c, fn) {
        const destroy = c.destroy;
        if (typeof destroy !== 'function') return;
        c.destroy = function () { try { fn(); } catch (e) {} return destroy.apply(c, arguments); };
    }

    /** Anti-Ice panel: time and range use the selected tank only; L and R boxes show which valves are open. */
    function patchAntiIcePanel(c) {
        if (!SR22T_CFG.tksModel || !c || c.__sr22tTks || !c.leftFluidSubject || !c.rightFluidSubject || !Array.isArray(c.numberArray) || c.numberArray.length !== 7 || !c.leftLabelBoxRef) return;
        c.__sr22tTks = true;
        const usable = sdk.MappedSubject.create(function (v) { return v[2] === 1 ? v[0] : v[2] === 2 ? v[1] : v[0] + v[1]; }, c.leftFluidSubject, c.rightFluidSubject, c.currentTksTank);
        [c.maxFlow, c.highFlow, c.normFlow].forEach(function (flow, i) {
            c.numberArray[i * 2].mappedSubject = usable.map(function (g) { return Math.floor(g / flow) % 1000; });
            c.numberArray[i * 2 + 1].mappedSubject = usable.map(function (g) { return g / flow * 60 % 60; });
        });
        c.numberArray[6].mappedSubject = sdk.MappedSubject.create(function (v) { return v[1] > 0 ? v[0] / v[1] * v[2] : NaN; }, usable, c.tksFlowRateSubject, c.groundSpeedSubject);
        const after = c.onAfterRender;
        c.onAfterRender = function () {
            after.apply(c, arguments);
            const paint = function () {
                const tank = simNum('L:WT1000_TKS_TankMode', 'number'), v = simNum('L:SR22T_TKS_VALVES', 'number');
                [[c.leftLabelBoxRef, c.leftValueBoxRef, 1], [c.rightLabelBoxRef, c.rightValueBoxRef, 2]].forEach(function (x) {
                    const open = (v & x[2]) > 0, color = !open ? 'none' : tank === x[2] ? 'cyan' : '#fff';
                    x[0].instance.style.stroke = color;
                    x[1].instance.style.stroke = tank === x[2] ? 'cyan' : 'none';
                });
            };
            const painting = c.props.bus.getSubscriber().on('simTime').atFrequency(2).handle(function () { try { paint(); } catch (e) {} });
            onDestroyed(c, function () { painting.destroy(); usable.destroy(); });
        };
    }
