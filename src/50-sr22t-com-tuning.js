    // ===== Module 50: COM kHz knob =====
    // The inner knob sends the simulator COM_RADIO_FRACT_INC or _DEC. The simulator ignores them when the standby frequency is not
    // a channel it knows, such as 127.32 left by a cut-off 127.325, so the knob goes dead while the MHz knob still works
    // (forums.flightsimulator.com/t/608313). Here the next channel is worked out and set directly, and a bad standby is repaired.
    const COM_STEPS_833 = [0, 5, 10, 15];

    /** The channel meant by a frequency in kHz. 8.33 kHz carriers (118.0083) and cut-off names (127.32) are recognized. */
    function comChannel(khz) {
        const r = khz % 25, base = khz - r;
        return base + (r < 3 ? 0 : r < 8 ? 5 : r < 13 ? 10 : r < 18 ? 15 : 25);
    }
    const isComCarrier = function (khz) { const r = khz % 25; return COM_STEPS_833.indexOf(r) >= 0 || r === 8 || r === 16 || r === 17; };

    /** One click. The MHz never change, as with the airplane's knob. */
    function comStep(khz, dir, spacing833) {
        const mhz = Math.floor(khz / 1000) * 1000;
        let k = comChannel(khz) - mhz;
        do { k = (k + dir * 5 + 1000) % 1000; } while (spacing833 ? k % 25 > 15 : k % 25 !== 0);
        return mhz + k;
    }

    function installComTuning(binder) {
        const proto = sdk.NavComInstrument && sdk.NavComInstrument.prototype;
        if (!SR22T_CFG.comTuning || !isPfdContext || !proto || proto.__sr22tCom || typeof proto.freqSet !== 'function') return;
        proto.__sr22tCom = true;
        const standby = function (i) { return Math.round(simNum('COM STANDBY FREQUENCY:' + i, 'MHz') * 1000); };
        const inBand = function (khz) { return khz >= 118000 && khz < 137000; };
        const sent = {};
        const click = function (dir, stock) {
            return function (radio) {
                if (!radio || radio.radioType !== 'COM') return stock.apply(this, arguments);
                // Several clicks can come before the simulator reports the first one back.
                // A standby that is none of those values was swapped or set some other way, and counts from there.
                const now = Date.now(), p = sent[radio.index], shown = standby(radio.index);
                const waiting = p && now - p.at < 400 && p.steps.indexOf(shown) >= 0, khz = waiting ? p.khz : shown;
                if (!inBand(khz)) return stock.apply(this, arguments);
                const next = comStep(khz, dir, simNum('COM SPACING MODE:' + radio.index, 'enum') === 1);
                sent[radio.index] = { khz: next, at: now, steps: (waiting ? p.steps : [khz]).concat(next) };
                this.freqSet(radio, 1, (next / 1000).toFixed(3));
                return undefined;
            };
        };
        proto.fractInc = click(1, proto.fractInc);
        proto.fractDec = click(-1, proto.fractDec);

        // Hardware and the cockpit knob may send the simulator's own command. A repaired standby lets that work too.
        const bad = {};
        binder.bus.getSubscriber().on('simTime').atFrequency(1).handle(function () {
            try {
                [1, 2].forEach(function (i) {
                    const khz = standby(i);
                    if (!inBand(khz) || isComCarrier(khz)) { bad[i] = 0; return; }
                    bad[i] = bad[i] && bad[i].khz === khz ? { khz: khz, n: bad[i].n + 1 } : { khz: khz, n: 1 };
                    if (bad[i].n === 2) SimVar.SetSimVarValue('K:COM' + (i === 1 ? '' : i) + '_STBY_RADIO_SET_HZ', 'Hz', comChannel(khz) * 1000);
                });
            } catch (e) {}
        });
    }
