    // ===== Module 27: Circuit breaker and fuel pages on the MFD =====
    // Breaker panel: SR22T POH P/N 13772-007 Reissue A, Section 7 (Figure 7-11 area, pp. 7-38 to 7-94). The real panel is
    // on the left side of the console; the airplane has no such MFD page. Fuel limits and colours: POH pp. 2-9 to 2-18.

    // Simulator circuit numbers behind each breaker, from the SR20 Realism Mod, which is built on this SR22T.
    // c: circuits, pair: the equipment has a second feed and only goes dead when both are pulled.
    // LANDING LIGHTS feeds the recognition lights only. The landing light itself is on a fuse in the engine bay (POH 7-57).
    const CB_PANEL = [
        [['CONV', [['CONV LIGHTS', 5]]],
            ['A/C BUS 1', [['A/C COND', 15], ['ALT 1', 5, { alt: 1 }]]],
            ['A/C BUS 2', [['A/C COMPR', 5], ['CABIN FAN', 15]]],
            ['NON-ESSENTIAL', [['STARTER', 2, { c: [3] }], ['AVIONICS FAN 1', 5], ['NAV LIGHTS', 5, { c: [8] }], ['STROBE LIGHTS', 5, { c: [9, 12] }], ['PITOT HEAT', 7.5, { c: [7] }], ['FLAPS', 10, { c: [5] }], ['STALL VANE HEAT', null]]]],
        [['MAIN BUS 3', [['LANDING LIGHTS', 15, { c: [44, 45] }], ['YAW SERVO', null], ['EVS CAMERA', 5], ['12V & USB POWER', 5], ['MFD A', 5, { c: [40], pair: 'MFD B' }]]],
            ['MAIN BUS 2', [['AVIONICS FAN 2', 5], ['GPS NAV GIA 2', 5, { c: [29, 42] }], ['COM 2', 7.5, { c: [30] }], ['ADAHRS 2', 5, { c: [33], pair: 'ADAHRS 1' }], ['FUEL PUMP', 5, { c: [4] }], ['PFD B', 5, { c: [39], pair: 'PFD A' }]]]],
        [['ESSENTIAL BUS 2', [['ICE PROTECT 2', null, { own: 1 }], ['ALT 2', 5, { alt: 2 }], ['ENGINE INSTR', 3], ['STALL WARNING', 2], ['ROLL TRIM', 2], ['PITCH TRIM', 2]]],
            ['ESSENTIAL BUS 1', [['ESSENTIAL POWER', null], ['BAT 2', 20, { bat: 2 }], ['GPS NAV GIA 1', 5, { c: [27, 41] }], ['COM 1', 7.5, { c: [28] }], ['ADAHRS 1', 5, { c: [33], pair: 'ADAHRS 2' }], ['STDBY ATTD A', 5, { c: [38], pair: 'STDBY ATTD B' }], ['PFD A', 5, { c: [39], pair: 'PFD B' }]]]],
        [['MAIN BUS 1', [['AVIONICS', 10], ['ICE PROTECT 1', null, { own: 1 }], ['STDBY ATTD B', 5, { c: [38], pair: 'STDBY ATTD A' }], ['MFD B', 5, { c: [40], pair: 'MFD A' }], ['CABIN LIGHTS/OXY', 5, { c: [13, 14, 17, 18, 19, 20, 21, 43] }], ['FUEL QTY', 5], ['AP SERVOS', null, { c: [37] }], ['KEYPADS/AP CTRL', 5], ['CABIN AIR CTRL', 2]]],
            ['AVIONICS BUS', [['DME/ADF', 3], ['AUDIO PANEL', 5, { c: [26, 36] }], ['DATA LINK/WX', 5, { c: [34] }], ['XPONDER', 2, { c: [25] }], ['TRAFFIC', 5]]]]
    ];
    const CB_MAX_BUS = 12;
    let sr22tBreakers = null;   // the panel, once the MFD has built it; the pump and TKS models read it
    const isBreakerPulled = function (name) { return !!sr22tBreakers && sr22tBreakers.breakers.some(function (b) { return b.name === name && b.pulled; }); };

    function createBreakerPanel(bus) {
        const breakers = [];
        CB_PANEL.forEach(function (col, ci) {
            col.forEach(function (group, gi) {
                group[1].forEach(function (b) { breakers.push({ name: b[0], amps: b[1], link: b[2] || null, col: ci, group: gi, bus: group[0], pulled: false, status: '' }); });
            });
        });
        const by = {};
        breakers.forEach(function (b) { by[b.name] = b; });
        const panel = { breakers: breakers, message: '', onChange: function () {} };
        /** Moves the breaker. The electrical model switches the equipment off and on. */
        panel.toggle = function (b) {
            const other = b.link && b.link.pair && by[b.link.pair];
            if (!b.pulled && b.name.indexOf('MFD ') === 0 && other.pulled) {
                panel.message = 'Pulling both MFD breakers would turn this page off. Reset ' + other.name + ' first.';
                panel.onChange();
                return;
            }
            b.pulled = !b.pulled;
            panel.message = b.pulled && other && !other.pulled ? b.name + ' pulled. ' + other.name + ' still feeds the unit.' : b.name + (b.pulled ? ' pulled' : ' reset');
            panel.onChange();
        };
        panel.resetAll = function () { breakers.filter(function (b) { return b.pulled; }).forEach(panel.toggle); panel.message = 'All in'; panel.onChange(); };
        return panel;
    }

    // ---- Fuel ----
    const FUEL = { usablePerTank: 46, tabs: 30, lowTank: 14, totalCaution: 14, totalWarning: 9, imbalance: [8, 10, 12] };

    /** Works out which tank feeds the engine from the quantities themselves, so it does not depend on selector numbering. */
    function createTankMonitor() {
        const m = { tank: null, seconds: 0, startGal: 0, used: 0 };
        let hist = [];
        m.update = function (time, left, right) {
            const prev = hist[hist.length - 1];
            if (prev && (time - prev[0] < 0 || time - prev[0] > 60000 || Math.abs(left - prev[1]) > 0.5 || Math.abs(right - prev[2]) > 0.5)) { hist = []; m.tank = null; m.seconds = 0; m.used = 0; }
            hist.push([time, left, right]);
            while (hist.length > 2 && time - hist[0][0] > 20000) hist.shift();
            const h = hist[0], dl = h[1] - left, dr = h[2] - right;
            if (time - h[0] >= 8000 && Math.max(dl, dr) > 0.004 && Math.abs(dl - dr) > 0.6 * Math.max(dl, dr)) {
                const tank = dl > dr ? 'L' : 'R';
                if (tank !== m.tank) { m.tank = tank; m.seconds = 0; m.startGal = tank === 'L' ? h[1] : h[2]; }
            }
            if (m.tank) { if (prev) m.seconds += Math.max(time - prev[0], 0) / 1000; m.used = Math.max(m.startGal - (m.tank === 'L' ? left : right), 0); }
        };
        m.restart = function (left, right) { m.seconds = 0; m.startGal = m.tank === 'L' ? left : right; m.used = 0; };
        return m;
    }

    function fuelAdvice(left, right, tank) {
        const diff = Math.abs(left - right), heavy = left > right ? 'LEFT' : 'RIGHT';
        const i = FUEL.imbalance;
        if (diff <= i[0]) return null;
        const onHeavy = tank && (tank === 'L') === (left > right);
        return { level: diff > i[2] ? 'red' : diff > i[1] ? 'amber' : 'white', text: diff > i[1] ? 'FUEL IMBALANCE OVER 10 GAL LIMIT' : 'FUEL IMBALANCE',
            action: onHeavy ? 'Correcting: feeding from ' + heavy : 'Switch to ' + heavy + ' tank, BOOST pump on to switch' };
    }

    function registerSystemPages(viewService, menuSystem, bus) {
        const mod = window.g1000nximfd;
        if (!SR22T_CFG.systemPages || !isMfdContext || !mod || !mod.MFDUiPage || !mod.SoftKeyMenu || viewService._sr22tPages) return;
        viewService._sr22tPages = true;
        const E = mod.FmsHEvent, F = sdk.FSComponent;
        const style = document.createElement('style');
        style.textContent = '.sr22t-page{position:absolute;left:0;top:56px;width:876px;height:678px;background:#1a1d21;color:#fff;font:16px Roboto-Bold;box-sizing:border-box;padding:8px 10px}' +
            '.sr22t-cols{display:flex;height:600px}.sr22t-col{width:25%;padding:0 5px;box-sizing:border-box}' +
            '.sr22t-grp{border:1px solid #777;border-radius:6px;background:#000;margin:0 0 9px;padding:3px 5px 5px}.sr22t-grp>b{display:block;color:#00ffff;font-size:14px;text-align:center;margin-bottom:2px;font-weight:normal}' +
            '.sr22t-cb{display:flex;align-items:center;height:30px;padding:0 3px;border-radius:4px;border:2px solid transparent;box-sizing:border-box;font-size:15px;white-space:nowrap}' +
            '.sr22t-cb i{width:22px;height:22px;border-radius:50%;background:#2b2b2b;border:2px solid #666;box-sizing:border-box;font:11px/18px Roboto-Bold;font-style:normal;text-align:center;margin-right:7px;flex:none}' +
            '.sr22t-cb.pulled i{background:#fff;color:#000;border-color:#fff;box-shadow:0 0 0 2px #ffbf00}.sr22t-cb.pulled{color:#ffbf00}.sr22t-cb.none{color:#7d7d7d}.sr22t-cb.busy{opacity:.55}.sr22t-cb.fail{color:#ff5050}.sr22t-cb.sel{border-color:#00ffff;background:#123}' +
            '.sr22t-cb span{flex:1;overflow:hidden}.sr22t-cb em{font-style:normal;font-size:13px;color:#00ff00;padding-left:3px}.sr22t-grp>b.sr22t-bus{display:flex;justify-content:space-between;font-size:12px}.sr22t-bus span:last-child{color:#fff}.sr22t-grp>b.dead,.sr22t-grp>b.dead span:last-child{color:#ff5050}.sr22t-foot{height:44px;font-size:15px;color:#d0d0d0;padding:4px 6px}.sr22t-foot b{color:#fff;font-weight:normal}' +
            '.sr22t-fuel{display:flex;height:100%}.sr22t-tanks{width:400px;display:flex;justify-content:space-around;padding-top:6px}.sr22t-tank{width:150px;text-align:center}' +
            '.sr22t-bar{position:relative;width:74px;height:430px;margin:8px auto;border:2px solid #ccc;background:#000}.sr22t-bar div{position:absolute;left:0;right:0;bottom:0}.sr22t-bar span{position:absolute;left:-30px;font-size:13px;color:#ccc;transform:translateY(50%)}' +
            '.sr22t-tank .q{font-size:30px}.sr22t-tank .s{font-size:14px;color:#00ffff;height:20px}.sr22t-fr{flex:1}.sr22t-line{display:flex;justify-content:space-between;height:27px;align-items:center;padding:0 6px;font-size:17px}.sr22t-line span:last-child{color:#fff}' +
            '.red{color:#ff3030 !important}.amber{color:#ffbf00 !important}.green{color:#00ff00 !important}.white{color:#fff}.sr22t-adv{margin-top:6px;padding:6px;font-size:16px;min-height:44px}';
        document.head.appendChild(style);

        class Sr22tPage extends mod.MFDUiPage {
            constructor(props) { super(props); this.body = F.createRef(); this.shown = false; }
            render() { return F.buildComponent('div', { ref: this.viewContainerRef, class: 'mfd-page' }, F.buildComponent('div', { ref: this.body, class: 'sr22t-page' })); }
            onViewOpened() {
                super.onViewOpened();
                this.shown = true;
                this.props.viewService.clearPageHistory();
                this.props.menuSystem.clear();
                this.props.menuSystem.pushMenu(this.menuName);
                this.draw();
            }
            onViewClosed() { super.onViewClosed(); this.shown = false; }
        }

        const panel = sr22tBreakers = createBreakerPanel(bus);
        const elecSummary = function () {
            const m = electrical;
            if (!m || !m.active) return '';
            const b = function (n, a, c) { return n + ' ' + (Math.abs(a) < 0.05 ? '0.0' : a.toFixed(1)) + ' A ' + Math.round(c * 100) + '%'; };
            return 'ALT 1 ' + m.alt1.toFixed(1) + ' A &nbsp; ALT 2 ' + m.alt2.toFixed(1) + ' A &nbsp; ' + b('BATT 1', m.batt1, m.charge1) + ' &nbsp; ' + b('BATT 2', m.batt2, m.charge2) + (m.real ? '' : ' &nbsp; SIM POWER');
        };
        class BreakerPage extends Sr22tPage {
            constructor(props) {
                super(props);
                this.menuName = 'sr22t-breakers';
                this._title.set('Aux \u2013 Circuit Breakers');
                this.sel = 0;
                const self = this;
                panel.onChange = panel.refresh = function () { if (self.shown) self.draw(); };
            }
            draw() {
                const cursor = this.scrollController.getIsScrollEnabled();
                const cols = CB_PANEL.map(function (col, ci) {
                    return '<div class="sr22t-col">' + col.map(function (g, gi) {
                        const E1 = electrical && electrical.active ? electrical : null, bv = E1 ? E1.busV[g[0]] || 0 : 0;
                        return '<div class="sr22t-grp"><b class="sr22t-bus' + (E1 && bv < ELEC.liveV ? ' dead' : '') + '"><span>' + g[0] + '</span><span>' + (E1 ? bv.toFixed(1) + 'V ' + (E1.busA[g[0]] || 0).toFixed(1) + 'A' : '') + '</span></b>' + panel.breakers.map(function (b, i) {
                            if (b.col !== ci || b.group !== gi) return '';
                            const amps = E1 && E1.amps[b.name], dark = E1 && !b.pulled && bv < ELEC.liveV, stuck = E1 && E1.control && E1.circuitsOf(b.name).some(E1.control.failed);
                            return '<div class="sr22t-cb ' + (stuck ? 'fail' : dark ? 'none' : '') + (b.pulled ? ' pulled' : '') + (cursor && i === this.sel ? ' sel' : '') + '" data-cb="' + i + '"><i>' + (b.amps === null ? '' : b.amps) + '</i>' + '<span>' + b.name.replace('&', '&amp;') + '</span><em>' + (amps >= 0.05 ? amps.toFixed(1) : '') + '</em></div>';
                        }, this).join('') + '</div>';
                    }, this).join('') + '</div>';
                }, this).join('');
                const n = panel.breakers.filter(function (b) { return b.pulled; }).length;
                this.body.instance.innerHTML = '<div class="sr22t-cols">' + cols + '</div><div class="sr22t-foot"><b>' + (panel.message || (n ? n + ' pulled' : 'All in')) +
                    '</b> &nbsp; ' + elecSummary() + '<br>Pull or reset: Breakers app on the tablet, or FMS CRSR and ENT &nbsp; Grey: bus is dead &nbsp; Red: the simulator kept it on</div>';
            }
            onAfterRender() {
                super.onAfterRender.apply(this, arguments);
                // The page is redrawn every second, so the click is caught on the page itself and on the way down.
                this.body.instance.addEventListener('mousedown', function (e) {
                    const cap = e.target && e.target.closest && e.target.closest('[data-cb]');
                    if (cap) panel.toggle(panel.breakers[Number(cap.getAttribute('data-cb'))]);
                });
            }
            move(step, column) {
                const list = panel.breakers;
                if (!column) this.sel = (this.sel + step + list.length) % list.length;
                else {
                    const cur = list[this.sel], target = (cur.col + step + 4) % 4;
                    const row = list.filter(function (b) { return b.col === cur.col; }).indexOf(cur), dest = list.filter(function (b) { return b.col === target; });
                    this.sel = list.indexOf(dest[Math.min(row, dest.length - 1)]);
                }
                this.draw();
            }
            processHEvent(evt) {
                if (evt === E.UPPER_PUSH) { this.toggleScroll(); this.draw(); return true; }
                if (this.scrollController.getIsScrollEnabled()) {
                    switch (evt) {
                        case E.UPPER_INC: this.move(1); return true;
                        case E.UPPER_DEC: this.move(-1); return true;
                        case E.LOWER_INC: this.move(1, true); return true;
                        case E.LOWER_DEC: this.move(-1, true); return true;
                        case E.ENT: panel.toggle(panel.breakers[this.sel]); return true;
                    }
                }
                return super.processHEvent(evt);
            }
        }

        const tanks = createTankMonitor();
        const tankQty = function () { const u = unusablePerTank(); return [Math.max(0, simNum('FUEL LEFT QUANTITY', 'gallons') - u), Math.max(0, simNum('FUEL RIGHT QUANTITY', 'gallons') - u)]; };
        class FuelPage extends Sr22tPage {
            constructor(props) { super(props); this.menuName = 'sr22t-fuel-mgmt'; this._title.set('Aux \u2013 Fuel Management'); }
            draw() {
                const lost = shownEffects(), noQty = lost & (FX.ENGINE | FX.FUEL_QTY), gal = function (v) { return noQty ? '__._' : v.toFixed(1); };
                const q = tankQty(), total = q[0] + q[1], rem = simNum('L:WT1000_Fuel_GalRemaining', 'gallons'), used = simNum('L:WT1000_Fuel_GalBurned', 'gallons');
                const gph = simNum('ENG FUEL FLOW GPH:1', 'gallons per hour'), gs = simNum('GROUND VELOCITY', 'knots');
                const hm = function (h) { return !isFinite(h) || h < 0 ? '__:__' : Math.floor(h + 1e-6) + ':' + String(Math.floor((h + 1e-6) % 1 * 60)).padStart(2, '0'); };
                const dest = overlay.nav.destination, toDest = dest > 0 && gs > 30 ? dest / gs : NaN, atDest = rem - toDest * gph;
                const band = function (v) { return v < FUEL.totalWarning ? 'red' : v <= FUEL.totalCaution ? 'amber' : 'green'; };
                const line = function (l, v, cls) { return '<div class="sr22t-line"><span>' + l + '</span><span class="' + (cls || '') + '">' + v + '</span></div>'; };
                const tank = function (name, v, on) {
                    const c = v < 1 ? '#ff3030' : v <= FUEL.lowTank ? '#ffff00' : '#00c000', pct = function (g) { return 100 * Math.min(g, FUEL.usablePerTank) / FUEL.usablePerTank; };
                    return '<div class="sr22t-tank"><div>' + name + '</div><div class="s">' + (on ? 'FEEDING ENGINE' : '') + '</div><div class="sr22t-bar"><div style="height:' + (noQty ? 0 : pct(Math.max(v, 0))).toFixed(1) + '%;background:' + c + '"></div>' +
                        [0, 14, 30, 46].map(function (g) { return '<span style="bottom:' + pct(g) + '%">' + g + '</span>'; }).join('') + '</div><div class="q">' + gal(v) + '</div><div>GAL</div></div>';
                };
                const box = function (t, inner) { return '<div class="sr22t-grp"><b>' + t + '</b>' + inner + '</div>'; };
                const adv = noQty ? null : fuelAdvice(q[0], q[1], tanks.tank), gap = noQty ? 0 : rem - total;
                this.body.instance.innerHTML = '<div class="sr22t-fuel"><div class="sr22t-tanks">' + tank('LEFT', q[0], tanks.tank === 'L') + tank('RIGHT', q[1], tanks.tank === 'R') + '</div><div class="sr22t-fr">' +
                    box('Tanks (sensed)', line('Total', gal(total) + ' GAL', noQty ? '' : band(total)) + line('Imbalance (max 10)', gal(Math.abs(q[0] - q[1])) + ' GAL', noQty ? '' : adv ? adv.level : 'green')) +
                    box('Current tank', line('Tank', tanks.tank ? (tanks.tank === 'L' ? 'LEFT' : 'RIGHT') : '____') + line('Time on tank', tanks.tank ? hm(tanks.seconds / 3600) : '__:__') + line('Used from tank', tanks.tank ? tanks.used.toFixed(1) + ' GAL' : '__._ GAL')) +
                    box('Totalizer', line('Flow', (lost & FX.ENGINE ? '__._' : gph.toFixed(1)) + ' GPH') + line('Used', used.toFixed(1) + ' GAL') + line('Remaining', rem.toFixed(1) + ' GAL', band(rem)) + line('Time remaining', hm(gph > 1 ? rem / gph : NaN)) +
                        line('Range', gph > 1 && gs > 30 ? Math.round(rem / gph * gs) + ' NM' : '____ NM') + line('Fuel at destination', isFinite(atDest) && gph > 1 ? atDest.toFixed(1) + ' GAL' : '__._ GAL', isFinite(atDest) && gph > 1 ? band(atDest) : '')) +
                    '<div class="sr22t-adv">' + (adv ? '<div class="' + adv.level + '">' + adv.text + '</div><div>' + adv.action + '</div>' : fluids && fluids.note ? '<div>' + fluids.note + '</div>' + (fluids.canUndo() ? '<div>Sim Fuel goes back to the simulator\u2019s load</div>' : '') : Math.abs(gap) > 3 ? '<div class="amber">Totalizer and tanks differ by ' + Math.abs(gap).toFixed(1) + ' GAL</div><div>Sync sets the totalizer to the tanks</div>' : '') + '</div></div></div>';
            }
        }

        const engine = function (menu) {
            const h = function () { triggerAircraftEngineSoftkey(menuSystem, h); };
            menu.addItem(0, 'Engine', h);
        };
        const checklist = menuSystem.getMenu('navmap-root') && menuSystem.getMenu('navmap-root').getItem(11);
        const common = function (menu) { engine(menu); if (checklist && checklist.handler) menu.addItem(11, 'Checklist', checklist.handler); };
        const cb = new mod.SoftKeyMenu(menuSystem);
        common(cb);
        cb.addItem(5, 'Reset All', function () { panel.resetAll(); });
        cb.addItem(2, 'A/C', function () { if (electrical) { electrical.ac = !electrical.ac; cb.getItem(2).value.set(electrical.ac); panel.onChange(); } }, false);
        cb.addItem(3, 'Sim Power', function () { if (electrical) { electrical.real = !electrical.real; cb.getItem(3).value.set(!electrical.real); panel.onChange(); } }, !SR22T_CFG.electricalBuses);
        cb.addItem(10, 'Fuel', function () { viewService.open('Sr22tFuelMgmtPage'); });
        if (SR22T_CFG.hardwarePage) cb.addItem(8, 'Hardware', function () { viewService.open('Sr22tHardwarePage'); });
        menuSystem.addMenu('sr22t-breakers', cb);
        const fuel = new mod.SoftKeyMenu(menuSystem);
        common(fuel);
        fuel.addItem(2, 'Tank Timer', function () { const q = tankQty(); tanks.restart(q[0], q[1]); });
        fuel.addItem(4, 'Sync', function () { const q = tankQty(); bus.getPublisher().pub('fuel_adjustment', { amount: Math.round((q[0] + q[1]) * 10) / 10, direction: 'set' }); });
        fuel.addItem(6, 'Init Fuel', function () { viewService.open('Sr22tFuelPage'); menuSystem.pushMenu('sr22t-fuel'); });
        if (SR22T_CFG.keepFluids) fuel.addItem(8, 'Sim Fuel', function () { if (fluids) { fluids.undo(NaN); if (fuelPage) fuelPage.draw(); } }, undefined, true);
        fuel.addItem(10, 'Breakers', function () { viewService.open('Sr22tBreakerPage'); });
        menuSystem.addMenu('sr22t-fuel-mgmt', fuel);
        const em = menuSystem.getMenu('engine-menu');
        if (em) {
            em.addItem(7, 'Fuel', function () { viewService.open('Sr22tFuelMgmtPage'); });
            em.addItem(8, 'Breakers', function () { viewService.open('Sr22tBreakerPage'); });
        }

        const props = { viewService: viewService, bus: bus, menuSystem: menuSystem };
        let fuelPage = null;
        const shared = { mod: mod, F: F, Page: Sr22tPage, menuSystem: menuSystem, viewService: viewService, bus: bus, props: props, common: common };
        registerHardwarePage(shared);
        registerOxygenPage(shared);
        viewService.registerView('Sr22tBreakerPage', function () { return F.buildComponent(BreakerPage, props); });
        viewService.registerView('Sr22tFuelMgmtPage', function () { const v = F.buildComponent(FuelPage, props); fuelPage = v.instance; return v; });
        bus.getSubscriber().on('simTime').atFrequency(1).handle(function (t) {
            const q = tankQty();
            tanks.update(t, q[0], q[1]);
            if (fluids && fuel.getItem(8)) fuel.getItem(8).disabled.set(!fluids.canUndo());
            if (panel.refresh) { try { panel.refresh(); } catch (e) {} }
            if (fuelPage && fuelPage.shown) { try { fuelPage.draw(); } catch (e) {} }
        });
    }

    /** Adds both pages to the end of the AUX group on the page selector. */
    function addSystemPagesToSelector(sys) {
        const add = function () {
            const list = SR22T_CFG.systemPages && isMfdContext && sys.getPageList && sys.getPageList(2);
            if (!list || list.items.some(function (i) { return i && i.key === 'Sr22tBreakerPage'; })) return;
            list.items.push({ name: 'Fuel Management', key: 'Sr22tFuelMgmtPage' }, { name: 'Circuit Breakers', key: 'Sr22tBreakerPage' });
            if (SR22T_CFG.oxygenModel) list.items.push({ name: 'Oxygen', key: 'Sr22tOxygenPage' });
            if (SR22T_CFG.hardwarePage) list.items.push({ name: 'Hardware Check', key: 'Sr22tHardwarePage' });
            sys.setPageList(2, list);
            sys.compute();
        };
        add();
        setTimeout(function () { try { add(); } catch (e) {} }, 0);
    }
