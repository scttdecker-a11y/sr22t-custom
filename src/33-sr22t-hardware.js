    // ===== Module 33: Hardware page and magneto switch correction =====
    // The simulator's MAGNETO1_LEFT and MAGNETO1_RIGHT events toggle one magneto (MSFS 2024 SDK, Aircraft Engine Events). A
    // rotary switch that sends one event per position therefore stops both on the way from BOTH through L to R. With the
    // correction on, those events mean "run on this magneto only", like the airplane's key switch. It is off until the
    // pilot turns it on, because the cockpit's own key may use the same events as toggles.

    const MAG_FIX_KEY = 'SR22T_CUSTOM_MAG_FIX';
    const MAG_WANT = { LEFT: [1, 0], RIGHT: [0, 1], BOTH: [1, 1], OFF: [0, 0] };
    const MAG_KEY = /^MAGNETO1?_(LEFT|RIGHT|BOTH|OFF|START)$/;
    const MAG_KEYS = ['MAGNETO1_', 'MAGNETO_'].reduce(function (a, p) { return a.concat(['LEFT', 'RIGHT', 'BOTH', 'OFF', 'START'].map(function (s) { return p + s; })); }, []);
    // Listened to only once the page has been opened. Everything is passed on to the simulator.
    const WATCH_KEYS = ['MAGNETO', 'MAGNETO_SET', 'MAGNETO1_SET', 'MAGNETO_INCR', 'MAGNETO_DECR', 'MAGNETO1_INCR', 'MAGNETO1_DECR',
        'SET_STARTER1_HELD', 'STARTER1_SET', 'STARTER_SET', 'TOGGLE_STARTER1', 'TOGGLE_ALL_STARTERS', 'FUEL_PUMP', 'TOGGLE_ELECT_FUEL_PUMP', 'TOGGLE_ELECT_FUEL_PUMP1',
        'ELECT_FUEL_PUMP_SET', 'ELECT_FUEL_PUMP1_SET', 'FUEL_SELECTOR_LEFT', 'FUEL_SELECTOR_RIGHT', 'FUEL_SELECTOR_OFF', 'FUEL_SELECTOR_SET', 'PITOT_HEAT_TOGGLE', 'PITOT_HEAT_ON', 'PITOT_HEAT_OFF', 'PITOT_HEAT_SET',
        'FLAPS_INCR', 'FLAPS_DECR', 'FLAPS_UP', 'FLAPS_1', 'FLAPS_2', 'FLAPS_DOWN', 'FLAPS_SET', 'AUTO_THROTTLE_TO_GA', 'AUTOPILOT_OFF', 'AUTOPILOT_DISENGAGE_SET', 'AUTOPILOT_DISENGAGE_TOGGLE', 'ELEV_TRIM_UP', 'ELEV_TRIM_DN',
        'COM_RADIO_FRACT_INC', 'COM_RADIO_FRACT_DEC', 'COM_RADIO_FRACT_INC_CARRY', 'COM_RADIO_FRACT_DEC_CARRY', 'COM_RADIO_WHOLE_INC', 'COM_RADIO_WHOLE_DEC', 'COM2_RADIO_FRACT_INC', 'COM2_RADIO_FRACT_DEC', 'COM_STBY_RADIO_SET_HZ', 'COM2_STBY_RADIO_SET_HZ'];

    const magFixSaved = function () { try { return String(persistReadRaw(MAG_FIX_KEY)) === '1'; } catch (e) { return false; } };
    const magState = function () { return [simNum('RECIP ENG LEFT MAGNETO:1', 'bool') > 0 ? 1 : 0, simNum('RECIP ENG RIGHT MAGNETO:1', 'bool') > 0 ? 1 : 0]; };

    /** Brings the magnetos to the wanted state and checks that they got there. */
    function createMagSwitch(sendToggle) {
        const m = { on: false, want: null, tries: 0, wait: 0, own: {} };
        m.event = function (key, now) {
            const k = MAG_KEY.exec(key);
            if (!k || !m.on || now - (m.own[k[1]] || -1e9) < 80) return;
            m.want = MAG_WANT[k[1]] || null;   // START belongs to the simulator
            m.tries = 0;
            m.wait = now + 100;                // let the simulator act on the event first
        };
        m.update = function (now, state) {
            if (!m.want || now < m.wait) return;
            const l = state[0] !== m.want[0], r = state[1] !== m.want[1];
            if ((!l && !r) || ++m.tries > 6) { m.want = null; return; }
            if (l) { m.own.LEFT = now; sendToggle('MAGNETO1_LEFT'); }
            if (r) { m.own.RIGHT = now; sendToggle('MAGNETO1_RIGHT'); }
            m.wait = now + 200;
        };
        return m;
    }

    /** RPM drop on each magneto. POH 4-15: at most 150 RPM each and 75 RPM between them. */
    function createMagCheck() {
        const c = { both: NaN, left: NaN, right: NaN, since: 0, last: '' };
        c.update = function (now, state, rpm) {
            const s = state.join('');
            if (s !== c.last) { c.last = s; c.since = now; }
            if (rpm < 500 || now - c.since < 2000) return;
            if (s === '11') c.both = rpm;
            else if (isFinite(c.both) && s === '10') c.left = c.both - rpm;
            else if (isFinite(c.both) && s === '01') c.right = c.both - rpm;
        };
        c.reset = function () { c.both = c.left = c.right = NaN; };
        return c;
    }

    function installMagSwitch(binder) {
        if (!SR22T_CFG.hardwarePage || !isMfdContext || !binder || !binder.bus) return;
        const bus = binder.bus;
        sdk.KeyEventManager.getManager(bus).then(function (km) {
            const mags = createMagSwitch(function (key) { km.triggerKey(key, true, 0); }), check = createMagCheck(), log = [];
            const hw = window.__sr22tHardware = { mags: mags, check: check, log: log, watching: false };
            mags.on = magFixSaved();
            hw.setFix = function (on) { mags.on = !!on; mags.want = null; persistWriteRaw(MAG_FIX_KEY, mags.on ? '1' : '0'); };
            hw.add = function (name, value) { log.unshift({ at: Date.now(), name: name, value: value }); log.length = Math.min(log.length, 14); };
            hw.watch = function () { if (!hw.watching) { hw.watching = true; WATCH_KEYS.forEach(function (k) { km.interceptKey(k, true); }); } };
            MAG_KEYS.forEach(function (k) { km.interceptKey(k, true); });
            bus.getSubscriber().on('key_intercept').handle(function (d) {
                try {
                    const now = Date.now();
                    if (hw.watching && (MAG_KEY.test(d.key) || WATCH_KEYS.indexOf(d.key) >= 0)) hw.add(d.key, d.value0);
                    mags.event(d.key, now);
                } catch (e) {}
            });
            bus.getSubscriber().on('hEvent').handle(function (h) { if (hw.watching) hw.add('H:' + h); });
            bus.getSubscriber().on('simTime').atFrequency(10).handle(function () {
                try {
                    const now = Date.now(), s = magState();
                    mags.update(now, s);
                    check.update(now, s, simNum('GENERAL ENG RPM:1', 'rpm'));
                } catch (e) {}
            });
        });
    }

    /** AUX - Hardware. Called by registerSystemPages with its page class and menu helpers. */
    function registerHardwarePage(x) {
        if (!SR22T_CFG.hardwarePage) return;
        const hw = function () { return window.__sr22tHardware; };
        let page = null;
        class HardwarePage extends x.Page {
            constructor(props) { super(props); this.menuName = 'sr22t-hardware'; this._title.set('Aux \u2013 Hardware Check'); }
            onViewOpened() { if (hw()) hw().watch(); super.onViewOpened(); }
            draw() {
                const h = hw();
                if (!h) return;
                const line = function (l, v, cls) { return '<div class="sr22t-line"><span>' + l + '</span><span class="' + (cls || '') + '">' + v + '</span></div>'; };
                const box = function (t, inner) { return '<div class="sr22t-grp"><b>' + t + '</b>' + inner + '</div>'; };
                const esc = function (s) { return String(s).replace(/[<&]/g, ''); }, n = simNum, onOff = function (v) { return v > 0 ? 'ON' : 'OFF'; };
                const s = magState(), pump = n('GENERAL ENG FUEL PUMP SWITCH EX1:1', 'number'), tank = n('FUEL TANK SELECTOR:1', 'number'), c = h.check;
                const key = s[0] && s[1] ? 'BOTH' : s[0] ? 'L' : s[1] ? 'R' : 'OFF';
                const drop = function (v) { return isFinite(v) ? [Math.round(v) + ' RPM', v > 150 ? 'red' : v < 5 ? 'amber' : 'green'] : ['____', '']; };
                const l = drop(c.left), r = drop(c.right), diff = Math.abs(c.left - c.right);
                const now = Date.now();
                this.body.instance.innerHTML = '<div style="display:flex"><div style="width:50%;padding:0 5px;box-sizing:border-box">' +
                    box('Ignition', line('Engine is running on', key, s[0] || s[1] ? 'green' : 'amber') + line('Left / right magneto', onOff(s[0]) + ' / ' + onOff(s[1])) +
                        line('Starter', onOff(n('GENERAL ENG STARTER:1', 'bool'))) + line('Magneto fix', h.mags.on ? 'ON' : 'OFF', h.mags.on ? 'green' : '')) +
                    box('Magneto check', line('RPM', Math.round(n('GENERAL ENG RPM:1', 'rpm'))) + line('Drop on R (max 150)', r[0], r[1]) + line('Drop on L (max 150)', l[0], l[1]) +
                        line('Difference (max 75)', isFinite(diff) ? Math.round(diff) + ' RPM' : '____', isFinite(diff) ? (diff > 75 ? 'red' : 'green') : '')) +
                    box('Switches', line('Fuel pump', pump === 0 ? 'OFF' : pump === 1 ? 'HIGH BOOST/PRIME' : pump === 2 ? 'BOOST' : pump) +
                        line('Pump running', ['OFF', 'BOOST', 'HIGH BOOST'][n('L:SR22T_FUEL_PUMP_STATE', 'number')] || '____') + line('Fuel flow', (n('ENG FUEL FLOW GPH:1', 'gallons per hour') + n('L:SR22T_FF_EXTRA', 'number')).toFixed(1) + ' GPH') +
                        line('Fuel selector', tank === 2 ? 'LEFT' : tank === 3 ? 'RIGHT' : tank === 0 ? 'OFF' : tank) + line('Flaps', ['UP', '50%', '100%'][n('FLAPS HANDLE INDEX', 'number')] || '____') +
                        line('COM 1 / 2 standby', n('COM STANDBY FREQUENCY:1', 'MHz').toFixed(4) + ' / ' + n('COM STANDBY FREQUENCY:2', 'MHz').toFixed(4)) + line('Pitot heat', onOff(n('PITOT HEAT SWITCH:1', 'bool'))) + line('Ice protection', onOff(n('STRUCTURAL DEICE SWITCH', 'bool'))) +
                        line('Brakes left / right', Math.round(n('BRAKE LEFT POSITION', 'percent over 100') * 100) + ' / ' + Math.round(n('BRAKE RIGHT POSITION', 'percent over 100') * 100) + ' %')) +
                    '</div><div style="width:50%;padding:0 5px;box-sizing:border-box">' +
                    box('Flight controls', line('Pitch and roll', espDiag.direct ? 'DIRECT' : 'THROUGH ESP') + line('AP DISC held', espDiag.held ? 'YES' : 'NO', espDiag.held ? 'green' : '') +
                        line('Delay, last / worst', isFinite(espDiag.delay) ? espDiag.delay + ' / ' + espDiag.worst + ' ms' : '____') +
                        line('Stall warning, sim / used', onOff(n('STALL WARNING', 'bool')) + ' / ' + onOff(stallWarning() ? 1 : 0)) +
                        (espDirectSaved() !== espDiag.direct ? line('Next flight', espDirectSaved() ? 'DIRECT, NO ESP' : 'ESP ON', 'amber') : '')) +
                    box('Last signals received', h.log.length ? h.log.map(function (e) {
                        return line(esc(e.name) + (e.value === undefined ? '' : ' = ' + esc(e.value)), Math.round((now - e.at) / 1000) + ' s');
                    }).join('') : line('Move a switch', '')) + '</div></div>';
            }
        }
        const menu = new x.mod.SoftKeyMenu(x.menuSystem);
        x.common(menu);
        menu.addItem(4, 'Mag Fix', function () { const h = hw(); if (h) { h.setFix(!h.mags.on); menu.getItem(4).value.set(h.mags.on); if (page) page.draw(); } }, magFixSaved());
        menu.addItem(6, 'Clear', function () { const h = hw(); if (h) { h.log.length = 0; h.check.reset(); if (page) page.draw(); } });
        menu.addItem(8, 'Direct', function () { const on = !espDirectSaved(); persistWriteRaw(ESP_DIRECT_KEY, on ? '1' : '0'); menu.getItem(8).value.set(on); if (page) page.draw(); }, espDirectSaved());
        menu.addItem(10, 'Breakers', function () { x.viewService.open('Sr22tBreakerPage'); });
        x.menuSystem.addMenu('sr22t-hardware', menu);
        x.viewService.registerView('Sr22tHardwarePage', function () { const v = x.F.buildComponent(HardwarePage, x.props); page = v.instance; return v; });
        x.bus.getSubscriber().on('simTime').atFrequency(4).handle(function () { if (page && page.shown) { try { page.draw(); } catch (e) {} } });
    }
