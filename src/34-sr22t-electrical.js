    // ===== Module 34: Alternator and battery amps =====
    // Stock shows the simulator's own split between the alternators, which moves the wrong meter or both, and works out
    // battery amps with one formula while charging and another while discharging, so the figure jumps. Here the amps follow
    // the airplane's buses (SR22T POH 7-46 to 7-52): ALT 2 is regulated 0.75 V higher, so it carries the main, essential
    // and non-essential buses. ALT 1 carries main bus 3, the landing light and battery 1. If ALT 2 stops, ALT 1 takes over.
    // If ALT 1 stops, battery 1 carries the ALT 1 loads, because the diode keeps ALT 2 away from them.
    // The POH gives breaker sizes but no loads. The amps below are estimates; change them to match your airplane.
    const SR22T_LOADS = {
        mainBus3: 2, landingLights: 6,                                   // ALT 1 side
        displays: 6, essentials: 7.5, avionicsBus: 3.7, fans: 1.2,        // ALT 2 side, always on
        navLights: 2, strobes: 3, pitotHeat: 5, fuelPumpBoost: 3, fuelPumpHigh: 4.5,
        autopilot: 1.5, flapMotor: 6, cabinLights: 1, tks: 2, tksMax: 4,
        starter: 120
    };

    /** Splits the loads between the sources. Battery amps are positive while charging. */
    function createElectricalModel() {
        const m = { alt1: 0, alt2: 0, batt1: 0, deficit: NaN };   // deficit: amp-hours owed to battery 1
        m.update = function (dt, s) {
            const L = SR22T_LOADS;
            if (isNaN(m.deficit)) m.deficit = s.starter ? 0.2 : 0;
            let one = 0, two = 0;
            if (s.power) {
                one = L.mainBus3 + (s.landing ? L.landingLights : 0);
                two = L.displays + L.essentials + L.fans + (s.avionics ? L.avionicsBus : 0) + (s.nav ? L.navLights : 0) + (s.strobe ? L.strobes : 0) +
                    (s.pitot ? L.pitotHeat : 0) + (s.pump === 1 ? L.fuelPumpHigh : s.pump === 2 ? L.fuelPumpBoost : 0) + (s.autopilot ? L.autopilot : 0) +
                    (s.flaps ? L.flapMotor : 0) + (s.cabin ? L.cabinLights : 0) + (s.tks === 3 ? L.tksMax : s.tks > 0 ? L.tks : 0);
            }
            if (!s.alt2) { one += two; two = 0; }
            let batt;
            if (s.starter) { batt = -(L.starter + (s.alt1 ? 0 : one)); }
            else if (s.alt1) { batt = Math.min(m.deficit * 30, 20); one += batt; }
            else { batt = s.batt1 ? -one : 0; one = 0; }
            if (s.starter && !s.alt1) one = 0;
            m.deficit = Math.min(Math.max(m.deficit - batt * dt / 3600, 0), 10);
            const k = 1 - Math.exp(-dt / 0.5);
            m.alt1 += (Math.min(one, 100) - m.alt1) * k;
            m.alt2 += (Math.min(two, 70) - m.alt2) * k;
            m.batt1 += (Math.max(batt, -59) - m.batt1) * k;
        };
        return m;
    }

    /**
     * Bus voltages. The simulator runs both alternators at 28.3 V. POH 7-46: ALT 1 is regulated to 28 V and ALT 2 to 28.75 V.
     * The essential bus is fed through diodes, taken as a 0.7 V drop. With no alternator the simulator's figures stand.
     */
    function busVolts(alt1, alt2, raw1, raw2, rawEss, battery) {
        if (!alt1 && !alt2) return [raw1, raw2, rawEss];
        const v1 = alt1 ? raw1 - 0.3 : battery > 10 ? Math.min(battery, raw1) : raw1;
        const v2 = alt2 ? raw2 + 0.45 : v1 - 0.7;
        return [v1, v2, Math.max(v1, v2) - 0.7];
    }

    function installElectricalModel(binder) {
        if (!SR22T_CFG.electricalModel || !isMfdContext || !binder || !binder.bus) return;
        const bus = binder.bus, model = createElectricalModel(), pub = bus.getPublisher();
        window.__sr22tElectrical = model;
        let last = NaN, stock = null, setBatt = null, setEss = null, ess = NaN, flap = NaN;
        const on = function (n) { return simNum(n, 'bool') > 0; };
        bus.getSubscriber().on('simTime').atFrequency(5).handle(function (t) {
            try {
                if (!stock) {
                    const e = findStockObject('electrical');
                    if (e && e.batt1AmpsOut && typeof e.batt1AmpsOut.set === 'function') {
                        stock = e;
                        setBatt = e.batt1AmpsOut.set.bind(e.batt1AmpsOut);
                        e.batt1AmpsOut.set = function () { setBatt(model.batt1); };
                        setEss = e.essBusVoltsOut.set.bind(e.essBusVoltsOut);
                        e.essBusVoltsOut.set = function (raw) { setEss(isFinite(ess) ? ess : raw); };
                    }
                }
                const dt = t > last ? Math.min((t - last) / 1000, 5) : 0;
                last = t;
                const rpm = simNum('GENERAL ENG RPM:1', 'rpm'), flapNow = simNum('TRAILING EDGE FLAPS LEFT PERCENT', 'percent over 100');
                // The simulator still decides whether an alternator works: its bus has to be live.
                const alt = function (i) {
                    return rpm > 500 && !isBreakerPulled('ALT ' + i) && simNum('ELECTRICAL GENALT BUS VOLTAGE:' + i, 'volts') > 20 &&
                        (on('GENERAL ENG MASTER ALTERNATOR:' + i) || simNum('ELECTRICAL GENALT BUS AMPS:' + i, 'amperes') > 1);
                };
                const a1 = alt(1), a2 = alt(2), raw1 = simNum('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), raw2 = simNum('ELECTRICAL MAIN BUS VOLTAGE:2', 'volts');
                const battery = simNum('ELECTRICAL BATTERY VOLTAGE:1', 'volts');
                const volts = busVolts(a1, a2, raw1, raw2, Math.max(raw1, raw2, battery), battery);   // stock's own rule for the essential bus
                ess = volts[2];
                pub.pub('sr22t_m1_volts', volts[0], false, true);
                pub.pub('sr22t_m2_volts', volts[1], false, true);
                if (setEss) setEss(ess);
                const lit = function (n, breaker) { return on(n) && !isBreakerPulled(breaker); };
                const fed = !isBreakerPulled('AVIONICS');
                model.update(dt, {
                    power: simNum('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts') > 18 || simNum('ELECTRICAL MAIN BUS VOLTAGE:2', 'volts') > 18,
                    alt1: a1, alt2: a2, batt1: on('ELECTRICAL MASTER BATTERY:1'), starter: on('GENERAL ENG STARTER:1') && rpm < 500,
                    avionics: fed && (on('AVIONICS MASTER SWITCH') || on('CIRCUIT AVIONICS ON')), nav: lit('LIGHT NAV', 'NAV LIGHTS'), strobe: lit('LIGHT STROBE', 'STROBE LIGHTS'),
                    landing: lit('LIGHT LANDING', 'LANDING LIGHTS'), pitot: lit('PITOT HEAT SWITCH:1', 'PITOT HEAT'),
                    pump: isBreakerPulled('FUEL PUMP') ? 0 : simNum('GENERAL ENG FUEL PUMP SWITCH EX1:1', 'number'), autopilot: lit('AUTOPILOT MASTER', 'AP SERVOS'),
                    flaps: isFinite(flap) && Math.abs(flapNow - flap) > 0.0005 && !isBreakerPulled('FLAPS'), cabin: on('LIGHT PANEL') || on('LIGHT CABIN'),
                    tks: simNum('L:WT1000_TKS_CurrentMode', 'number')
                });
                flap = flapNow;
                pub.pub('sr22t_alt1_amps', model.alt1, false, true);
                pub.pub('sr22t_alt2_amps', model.alt2, false, true);
                if (setBatt) setBatt(model.batt1);
            } catch (e) {}
        });
    }

    /** Engine page: the two alternator readings come from the model. Battery amps already do, on every display. */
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
