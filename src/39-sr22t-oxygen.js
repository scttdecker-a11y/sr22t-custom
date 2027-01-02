    // ===== Module 39: Oxygen quantity and use =====
    // Bottle: 77 cu ft at 1,800 psi, Precise Flight AFM supplement 102NMAN0001 Rev F (STC SA01708SE). Pressure falls in
    // proportion to the oxygen used (its section 5.1). Alerts at 800 and 400 psi: SR22T POH 3-42, 3A-24 and 3A-25.
    // Every device is a list of [thousand feet, hours for one person on a full bottle].
    // o2d2: Mountain High EDS 2G manual 5MD20-0003-00 Rev 1 p. 14, cylinder KF-077 (also 77 cu ft, 1,850 psi, empty at 300).
    //       Normal pulse mode to 18,000 ft, face mask mode F above. D10 and D5 give nothing below 10,000 and 5,000 ft, N always does.
    // flow: supplement figure 25, A4 flowmeter with standard cannula or mask. pfoc: figure 27, one active person, constant flow
    //       above 18,000 ft. Both read off the charts, which end at 200 psi and hold back 5 percent.
    const OXY = {
        fullPsi: 1800, liters: 2180, keepKey: 'SR22T_CUSTOM_OXYGEN', maskFt: 18000,
        devices: [
            { id: 'o2d2', name: 'O2D2 D10', pulse: true, startFt: 10000, emptyPsi: 300, span: 1850 - 300, low: [[10, 133.6], [15, 64.7], [18, 50.3]], high: [[20, 34.5], [25, 22.5]] },
            { id: 'o2d2-d5', name: 'O2D2 D5', pulse: true, startFt: 5000, emptyPsi: 300, span: 1850 - 300, low: [[10, 133.6], [15, 64.7], [18, 50.3]], high: [[20, 34.5], [25, 22.5]] },
            { id: 'o2d2-n', name: 'O2D2 N', pulse: true, startFt: 0, emptyPsi: 300, span: 1850 - 300, low: [[10, 133.6], [15, 64.7], [18, 50.3]], high: [[20, 34.5], [25, 22.5]] },
            { id: 'flow', name: 'Flowmeter', emptyPsi: 200, span: 0.95 * 1600, low: [[10, 31.3], [15, 17.5], [18, 13.5]], high: [[18, 13.5], [20, 12], [25, 8.5]] },
            { id: 'pfoc', name: 'PreciseFlow', emptyPsi: 200, span: 0.95 * 1600, low: [[6, 78], [8, 66], [10, 56], [12, 40], [14, 37], [16, 34], [18, 31]], high: [[18, 15.5], [20, 14], [22, 12.5], [25, 11]] }
        ]
    };

    /** Pressure lost per hour by one person. Below the first published altitude it falls off in proportion to altitude (estimate). */
    function oxygenRate(device, feet) {
        if (device.startFt && feet < device.startFt) return 0;
        const h = Math.max(feet, 0) / 1000, list = feet > OXY.maskFt ? device.high : device.low;
        const pts = list.map(function (p) { return [p[0], device.span / p[1]]; });
        if (feet <= OXY.maskFt && h <= pts[0][0]) return pts[0][1] * h / pts[0][0];
        let i = 1;
        while (i < pts.length - 1 && h > pts[i][0]) i++;
        const a = pts[i - 1], b = pts[i];
        return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]);
    }

    function createOxygenModel(saved) {
        const s = saved || {}, num = function (v, lo, hi, d) { return typeof v === 'number' && v >= lo && v <= hi ? v : d; };
        const m = { psi: num(s.psi, 0, OXY.fullPsi, OXY.fullPsi), users: num(s.users, 1, 4, 1), device: Math.max(OXY.devices.findIndex(function (d) { return d.id === s.device; }), 0), rate: 0, on: false, feet: 0 };
        m.dev = function () { return OXY.devices[m.device]; };
        m.rateAt = function (feet) { return oxygenRate(m.dev(), feet) * m.users; };
        /** Hours until the delivery system no longer works properly. */
        m.hoursAt = function (feet) { const r = m.rateAt(feet); return r > 0 ? Math.max(m.psi - m.dev().emptyPsi, 0) / r : Infinity; };
        m.update = function (dt, on, feet) {
            m.on = on; m.feet = feet;
            m.rate = on && m.psi > 0 ? m.rateAt(feet) : 0;
            m.psi = Math.max(m.psi - m.rate * dt / 3600, 0);
        };
        m.save = function () { return JSON.stringify({ psi: Math.round(m.psi * 10) / 10, users: m.users, device: m.dev().id }); };
        return m;
    }

    let oxygen = null;

    function installOxygenModel(binder) {
        if (!SR22T_CFG.oxygenModel || !binder || !binder.bus) return;
        const bus = binder.bus;
        if (isPfdContext) {
            // The engine display the PFD shows when the MFD is off has a fixed 1750 in the stock airplane.
            bus.getSubscriber().on('simTime').atFrequency(1).handle(function () {
                const psi = simNum('L:SR22T_OXY_PSI', 'number');
                if (simNum('L:SR22T_OXY_LIVE', 'number') > 0) oxygenRows.forEach(function (s) { s.set(String(Math.round(psi / 10) * 10)); });
            });
            return;
        }
        if (!isMfdContext) return;
        let saved = null;
        try { saved = JSON.parse(persistReadRaw(OXY.keepKey) || 'null'); } catch (e) {}
        const model = oxygen = window.__sr22tOxygen = createOxygenModel(saved), pub = bus.getPublisher();
        let last = NaN, kept = model.save(), keptAt = 0;
        model.keep = function () { const s = model.save(); if (s !== kept) { kept = s; persistWriteRaw(OXY.keepKey, s); } keptAt = Date.now(); };
        const publish = function () {
            pub.pub('sr22t_oxy_psi', model.psi, false, true);
            SimVar.SetSimVarValue('L:SR22T_OXY_PSI', 'number', Math.round(model.psi));
            SimVar.SetSimVarValue('L:SR22T_OXY_LIVE', 'number', 1);
        };
        /** Full bottle. On the ground only, as with TKS. */
        model.fill = function () {
            if (!(simNum('SIM ON GROUND', 'bool') > 0)) { model.note = 'Fill on the ground only'; return false; }
            model.psi = OXY.fullPsi; model.note = 'Filled to ' + OXY.fullPsi + ' PSI';
            publish(); model.keep();
            return true;
        };
        /** The valve needs power to move, and stays where it is without it (supplement section 1). */
        model.toggle = function () {
            const on = simNum('L:SR22T_OXYGEN_ON', 'bool') > 0;
            if (!breakerPower('CABIN LIGHTS/OXY', 1)) { model.note = 'No power to the oxygen valve'; return on; }
            model.note = '';
            SimVar.SetSimVarValue('L:SR22T_OXYGEN_ON', 'bool', on ? 0 : 1);
            return !on;
        };
        bus.getSubscriber().on('simTime').atFrequency(2).handle(function (t) {
            try {
                const dt = t > last ? Math.min((t - last) / 1000, 60) : 0;   // the simulator may run faster than real time
                last = t;
                model.update(dt, simNum('L:SR22T_OXYGEN_ON', 'bool') > 0, simNum('PRESSURE ALTITUDE', 'feet'));
                publish();
                if (Date.now() - keptAt > 20000) model.keep();
            } catch (e) {}
        });
    }

    const oxygenRows = [];
    /** Engine page gauge, and the oxygen row on the PFD's engine display. */
    function patchOxygenDisplays(c) {
        if (!SR22T_CFG.oxygenModel || !c || c.__sr22tOxy) return;
        if (isMfdContext && c.oxygenSubject && c.oxygenMappedSubject && c.props && c.props.bus && typeof c.oxygenSubject.setConsumer === 'function') {
            c.__sr22tOxy = true;
            c.oxygenSubject.setConsumer(c.props.bus.getSubscriber().on('sr22t_oxy_psi').withPrecision(0));
        } else if (isPfdContext && c.props && c.props.id === '2nd-eis-oxy-psi' && c.props.value && typeof c.props.value.set === 'function') {
            c.__sr22tOxy = true;
            const row = c.props.value;
            oxygenRows.push(row);
            onDestroyed(c, function () { const i = oxygenRows.indexOf(row); if (i >= 0) oxygenRows.splice(i, 1); });
        }
    }

    /** AUX - Oxygen. Called by registerSystemPages with its page class and menu helpers. */
    function registerOxygenPage(x) {
        if (!SR22T_CFG.oxygenModel) return;
        let page = null;
        const hm = function (h) { if (!isFinite(h)) return '__:__'; const n = Math.floor(h * 60 + 1e-6); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
        const level = function (psi) { return psi < 400 ? 'red' : psi < 800 ? 'amber' : 'green'; };
        class OxygenPage extends x.Page {
            constructor(props) { super(props); this.menuName = 'sr22t-oxygen'; this._title.set('Aux \u2013 Oxygen'); }
            draw() {
                const m = oxygen;
                if (!m) return;
                const line = function (l, v, cls) { return '<div class="sr22t-line"><span>' + l + '</span><span class="' + (cls || '') + '">' + v + '</span></div>'; };
                const box = function (t, inner) { return '<div class="sr22t-grp"><b>' + t + '</b>' + inner + '</div>'; };
                const pct = function (p) { return (100 * p / OXY.fullPsi).toFixed(1); }, color = { red: '#ff3030', amber: '#ffff00', green: '#00c000' }[level(m.psi)];
                const d = m.dev(), rate = m.rateAt(m.feet), empty = m.psi <= d.emptyPsi, above = m.feet > OXY.maskFt;
                const adv = empty ? '<div class="red">Bottle empty for this system. Descend below 12,500 FT</div>' :
                    m.note ? '<div class="amber">' + m.note + '</div>' : d.startFt && m.feet < d.startFt ? '<div>' + d.name + ' starts at ' + d.startFt.toLocaleString('en-US') + ' FT</div>' : above ? '<div class="amber">Above 18,000 FT: masks, not cannulas</div>' :
                    d.pulse && m.users > 2 ? '<div>One O2D2 serves two people. This assumes two units</div>' : '';
                this.body.instance.innerHTML = '<div class="sr22t-fuel"><div class="sr22t-tanks"><div class="sr22t-tank"><div>BOTTLE</div><div class="s">' + (m.on ? 'ON' : 'OFF') + '</div><div class="sr22t-bar"><div style="height:' + pct(m.psi) + '%;background:' + color + '"></div>' +
                    [0, 400, 800, 1800].map(function (p) { return '<span style="bottom:' + pct(p) + '%;left:-42px">' + p + '</span>'; }).join('') + '</div><div class="q">' + Math.round(m.psi / 10) * 10 + '</div><div>PSI</div></div></div><div class="sr22t-fr">' +
                    box('System', line('Oxygen', m.on ? 'ON' : 'OFF', m.on ? 'green' : '') + line('People using oxygen', m.users) + line('Delivery', d.name)) +
                    box('At this altitude' + (m.on ? '' : ', if on'), line('Pressure altitude', Math.round(m.feet / 100) * 100 + ' FT') + line('Flow, all users', (rate * OXY.liters / OXY.fullPsi / 60).toFixed(2) + ' L/MIN') +
                        line('Pressure used', Math.round(rate) + ' PSI/HR') + line('Time to ' + d.emptyPsi + ' PSI', rate > 0 ? hm(m.hoursAt(m.feet)) : 'NO FLOW', rate > 0 ? level(m.psi) : '')) +
                    box('Time left if you cruise at', [10000, 12000, 14000, 16000, 18000, 20000, 25000].map(function (f) { return line(f.toLocaleString('en-US') + ' FT', hm(m.hoursAt(f))); }).join('')) +
                    '<div class="sr22t-adv">' + adv + '</div></div></div>';
            }
        }
        const menu = new x.mod.SoftKeyMenu(x.menuSystem), isOn = function () { return simNum('L:SR22T_OXYGEN_ON', 'bool') > 0; };
        const act = function (fn) { return function () { if (oxygen) { fn(oxygen); oxygen.keep(); refresh(); } }; };
        x.common(menu);
        menu.addItem(2, 'Oxygen On', function () { if (oxygen) { oxygen.toggle(); refresh(); } }, isOn());
        menu.addItem(4, 'Users 1', act(function (m) { m.note = ''; m.users = m.users % 4 + 1; }));
        menu.addItem(6, 'O2D2 D10', act(function (m) { m.note = ''; m.device = (m.device + 1) % OXY.devices.length; }));
        menu.addItem(8, 'Fill O2', act(function (m) { m.fill(); }));
        x.menuSystem.addMenu('sr22t-oxygen', menu);
        x.viewService.registerView('Sr22tOxygenPage', function () { const v = x.F.buildComponent(OxygenPage, x.props); page = v.instance; return v; });
        const em = x.menuSystem.getMenu('engine-menu');
        if (em) em.addItem(6, 'Oxygen', function () { x.viewService.open('Sr22tOxygenPage'); }, isOn());
        function refresh() {
            const m = oxygen;
            if (!m) return;
            menu.getItem(2).value.set(isOn());
            menu.getItem(4).label.set('Users ' + m.users);
            menu.getItem(6).label.set(m.dev().name);
            if (em && em.getItem(6)) em.getItem(6).value.set(isOn());
            if (page && page.shown) page.draw();
        }
        x.bus.getSubscriber().on('simTime').atFrequency(1).handle(function () { try { refresh(); } catch (e) {} });
    }
