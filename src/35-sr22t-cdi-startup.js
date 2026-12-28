    // ===== Module 35: CDI comes up on GPS =====
    // Stock copies the CDI source from the simulator's saved flight, which starts on NAV 1. A flight that loads on the
    // ground now starts on GPS. A flight that loads in the air keeps its source. Nothing is changed after that one time.
    function installCdiStartup(binder) {
        if (!SR22T_CFG.cdiStartsOnGps || !isPfdContext || !binder || !binder.bus) return;
        const bus = binder.bus;
        let first = NaN, done = false;
        const sub = bus.getSubscriber();
        const stop = function () { done = true; };
        sub.on('cdi_src_switch').handle(stop);        // the pilot has already chosen
        sub.on('cdi_src_gps_toggle').handle(stop);
        const clock = sub.on('simTime').atFrequency(4).handle(function (t) {
            if (!done) {
                if (isNaN(first)) first = t;
                if (t - first < 1500) return;
                done = true;
                if (simNum('SIM ON GROUND', 'bool') > 0 && !(simNum('GPS DRIVES NAV1', 'bool') > 0)) {
                    bus.getPublisher().pub('cdi_src_set', { type: sdk.NavSourceType.Gps, index: 1 }, true, false);
                }
            }
            if (clock) clock.pause();
        });
    }
