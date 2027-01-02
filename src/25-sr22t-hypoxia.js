    // ===== Module 25: Hypoxia recognition and automatic descent =====
    // Perspective+ Pilot's Guide pp. 520-522 and GFC 700 supplement 11934-S57 Rev 2 p. 30. Active above 14,900 ft pressure altitude
    // with the autopilot on. The first inactivity interval is read from the guide's Figure 8-51.

    const HYPOXIA_INTERVAL_MIN = [[15000, 30], [18000, 20], [20000, 14.7], [21000, 12.2], [22000, 10], [23000, 8],
        [24000, 6.5], [25000, 5], [26000, 3.5], [27000, 2], [28000, 1], [30000, 0.2]];
    const HYP = { Monitor: 0, Alert: 1, Caution: 2, Warning: 3, Descend1: 4, Hold1: 5, Descend2: 6, Hold2: 7 };

    function hypoxiaInterval(altitude) {
        const t = HYPOXIA_INTERVAL_MIN;
        for (let i = 1; i < t.length; i++) {
            if (altitude <= t[i][0]) return 60 * sdk.MathUtils.lerp(altitude, t[i - 1][0], t[i][0], t[i - 1][1], t[i][1], true, true);
        }
        return 60 * t[t.length - 1][1];
    }

    /**
     * Watches for pilot activity on both displays: softkeys, knobs, autopilot keys and the settings a knob changes. Cirrus counts
     * key presses and knob turns (supplement p. 30); Garmin's guide leaves knob turns out (p. 494). The course is not watched,
     * and the heading bug only while nothing but a knob can move it, because the avionics also set those by themselves.
     */
    function watchPilotActivity(bus, onActivity) {
        const sub = bus.getSubscriber();
        sub.on('hEvent').handle(function (name) {
            if (!/^AS1000_(PFD|MFD|CONTROL_PAD)/.test(name) && !/(SOFTKEY|FMS|NAV|COM|CRS|HEADING|ALTITUDE|BARO|RANGE|JOYSTICK|ENT|CLR|MENU)/i.test(name)) return;
            if (/_MID_|AUDIO|_PTT/i.test(name)) return;    // the audio panel and push-to-talk do not count
            onActivity();
        });
        const KEYS = /^(AP_(MASTER|PANEL_\w+|HDG_HOLD|NAV1_HOLD|APR_HOLD|BC_HOLD|VS_HOLD|ALT_HOLD|N1_HOLD|WING_LEVELER|VS_VAR_(INC|DEC)|SPD_VAR_(INC|DEC)|PITCH_REF_INC_(UP|DN))|AUTOPILOT_\w+|FLIGHT_LEVEL_CHANGE|TOGGLE_FLIGHT_DIRECTOR|YAW_DAMPER_TOGGLE|AUTO_THROTTLE_TO_GA|HEADING_BUG_(INC|DEC)|VOR[12]_OBI_(INC|DEC))$/;
        sub.on('key_intercept').handle(function (d) { if (d && KEYS.test(d.key)) onActivity(); });
        const syncing = function () {
            const s = window.__sr20HeadingSync;
            return !!(s && s.manager && s.manager.isHeadingSyncModeActive);
        };
        const vars = [['KOHLSMAN SETTING MB:1', 'millibars'], ['TRANSPONDER CODE:1', 'number'],
            ['COM STANDBY FREQUENCY:1', 'MHz'], ['COM STANDBY FREQUENCY:2', 'MHz'], ['COM ACTIVE FREQUENCY:1', 'MHz'], ['COM ACTIVE FREQUENCY:2', 'MHz'],
            ['NAV STANDBY FREQUENCY:1', 'MHz'], ['NAV STANDBY FREQUENCY:2', 'MHz']];
        let last = null, heading = NaN;
        return function poll() {
            const now = vars.map(function (v) { return simNum(v[0], v[1]).toFixed(3); }).join();
            if (last !== null && now !== last) onActivity();
            last = now;
            const bug = simNum('AUTOPILOT HEADING LOCK DIR', 'degrees');
            if (isFinite(heading) && Math.abs(bug - heading) > 0.5 && !syncing()) onActivity();
            heading = bug;
        };
    }

    function installHypoxiaRecognition(binder) {
        if (!SR22T_CFG.hypoxiaRecognition || !binder || !binder.bus || !(isMfdContext || isPfdContext)) return;
        const bus = binder.bus;
        const pub = bus.getPublisher();
        if (isPfdContext) { installHypoxiaAlerts(bus); return; }

        let state = HYP.Monitor, idle = 0, phase = 0, last;
        const setState = function (next) {
            phase = 0;
            if (next === state) return;
            state = next;
            pub.pub('sr22t_hypoxia', next, true, true);
        };
        const acknowledge = function () {
            idle = 0;
            // Once a descent has started only an autopilot disconnect cancels it, but activity at 14,000 ft stops the second one.
            if (state < HYP.Descend1) setState(HYP.Monitor); else if (state === HYP.Hold1) phase = 0;
        };
        const poll = watchPilotActivity(bus, acknowledge);

        const ALT_VAR = 'AUTOPILOT ALTITUDE LOCK VAR:1';
        const commandDescent = function (target) {
            if (Math.abs(simNum(ALT_VAR, 'feet') - target) > 1) SimVar.SetSimVarValue(ALT_VAR, 'feet', target);
            const mode = sr22tAutopilot.apValues.verticalActive.get();
            const M = sdk.APVerticalModes;
            // Also restarts the descent if a VNAV constraint above the target levels the airplane off.
            const capturing = mode === M.CAP && Math.abs(sr22tAutopilot.apValues.capturedAltitude.get() - target) < 50;
            if (mode !== M.FLC && !capturing && simNum('INDICATED ALTITUDE', 'feet') - target > 300) {
                const flc = sr22tAutopilot.verticalModes.get(M.FLC);
                if (flc) flc.activate(); else return false;
            }
            const mach = simNum('AIRSPEED MACH', 'mach'), ias = simNum('AIRSPEED INDICATED', 'knots');
            const speed = Math.round(Math.min(AP_MAX_KIAS, mach > 0.1 ? ias * AP_MAX_MACH / mach : AP_MAX_KIAS));
            if (Math.abs(simNum('AUTOPILOT AIRSPEED HOLD VAR', 'knots') - speed) >= 1) SimVar.SetSimVarValue('K:AP_SPD_VAR_SET', 'number', speed);
            return true;
        };
        /** Level at the target: the autopilot is holding an altitude there. Passing through it is not enough. */
        const holding = function (target, indicated) {
            const M = sdk.APVerticalModes;
            if (sr22tAutopilot.apValues.verticalActive.get() === M.ALT) return indicated < target + 100;
            // Below the target without a capture: have the autopilot hold here rather than go on down.
            if (sr22tAutopilot.apValues.verticalActive.get() !== M.CAP && indicated < target - 150) sr22tAutopilot.verticalPressed({ mode: M.ALT, set: true });
            return false;
        };

        bus.getSubscriber().on('simTime').atFrequency(2).handle(function (time) {
            const dt = last === undefined ? 0 : Math.min(Math.max(time - last, 0), 5000) / 1000;
            last = time;
            poll();
            const apOn = simNum('AUTOPILOT MASTER', 'bool') > 0;
            const altitude = simNum('PRESSURE ALTITUDE', 'feet');
            if (!apOn || !sr22tAutopilot || (state < HYP.Descend1 && altitude <= 14900)) { idle = 0; setState(HYP.Monitor); return; }
            idle += dt;
            phase += dt;
            const indicated = simNum('INDICATED ALTITUDE', 'feet');
            switch (state) {
                case HYP.Monitor: if (idle >= hypoxiaInterval(altitude)) setState(HYP.Alert); break;
                case HYP.Alert: if (phase >= 60) setState(HYP.Caution); break;
                case HYP.Caution: if (phase >= 60) setState(HYP.Warning); break;
                case HYP.Warning: if (phase >= 60 && commandDescent(14000)) setState(HYP.Descend1); break;
                case HYP.Descend1: commandDescent(14000); if (holding(14000, indicated)) setState(HYP.Hold1); break;
                case HYP.Hold1: if (phase >= 240) { setState(HYP.Descend2); commandDescent(12500); } break;
                case HYP.Descend2: commandDescent(12500); if (holding(12500, indicated)) setState(HYP.Hold2); break;
            }
        });
    }

    /** PFD side: annunciations through the stock alerting system, which also gives the chimes and the flashing softkey. */
    function installHypoxiaAlerts(bus) {
        const T = sdk.AnnunciationType;
        const reg = new sdk.CasRegistrationManager(bus);
        const pub = bus.getPublisher();
        const add = function (uuid, message, text, level) {
            reg.register({ uuid: uuid, message: message });
            pub.pub('cas_register_associated_message', { key: uuid, title: message, message: text });
            return sdk.CasAlertTransporter.create(bus, uuid, level);
        };
        const alerts = [
            [add('sr22t-alert', 'ARE YOU ALERT?', 'No pilot activity detected.', T.Advisory), function (s) { return s === HYP.Alert; }],
            [add('sr22t-hypoxia', 'HYPOXIA ALERT', 'No pilot activity detected.', T.Caution), function (s) { return s === HYP.Caution; }],
            [add('sr22t-edm-0', 'AUTO DESCENT', 'Automatic descent to 14,000FT in 60 seconds.', T.Warning), function (s) { return s === HYP.Warning; }],
            [add('sr22t-edm-1', 'AUTO DESCENT', 'Aircraft descending to 14,000FT.', T.Warning), function (s) { return s === HYP.Descend1 || s === HYP.Hold1; }],
            [add('sr22t-edm-2', 'AUTO DESCENT', 'Aircraft descending to 12,500FT.', T.Warning), function (s) { return s >= HYP.Descend2; }]
        ];
        bus.getSubscriber().on('sr22t_hypoxia').handle(function (s) {
            alerts.forEach(function (a) { a[0].set(a[1](s)); });
        });
    }
