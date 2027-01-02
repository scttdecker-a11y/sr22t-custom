    // ===== Module 44: Fuel and TKS fluid carry over from the last flight =====
    // The simulator gives a fresh load every time. This saves what is left and puts it back, once, when the airplane is loaded
    // parked with the engine stopped. A start on the runway or in the air keeps the simulator's load. Oxygen has its own (39).
    const KEEP_KEY = 'SR22T_CUSTOM_FLUIDS';
    let fluids = null;

    /** io: read() -> {l, r, tl, tr, comp}, write(values, fuel, tks), parked() -> bool, ready() -> bool, load() -> text, save(text) */
    function createFluidKeeper(io) {
        const k = { phase: 'wait', note: '', restored: false, loaded: null, saved: null };
        let since = 0, tries = 0, lastText = '', savedAt = 0, wasParked = false;
        const ok = function (v, max) { return typeof v === 'number' && v >= 0 && v <= max; };
        const parse = function () {
            try { const s = JSON.parse(io.load() || 'null'); return s && ok(s.l, 60) && ok(s.r, 60) && ok(s.tl, 4.5) && ok(s.tr, 4.5) && ok(s.comp, 120) ? s : null; } catch (e) { return null; }
        };
        const fuelOff = function (a, b) { return Math.max(Math.abs(a.l - b.l), Math.abs(a.r - b.r)) > 0.5; };
        const tksOff = function (a, b) { return Math.abs(a.tl + a.tr - b.tl - b.tr) > 0.3; };
        /** The simulator has gone back to its own load, rather than the pilot adding something. Fuel and TKS are judged apart. */
        const fuelBack = function (c) { return fuelOff(c, k.saved) && !fuelOff(c, k.loaded); }, tksBack = function (c) { return tksOff(c, k.saved) && !tksOff(c, k.loaded); };
        const round = function (v) { return Math.round(v * 100) / 100; };
        const keep = function (now) {
            const c = io.read(), text = JSON.stringify({ l: round(c.l), r: round(c.r), tl: round(c.tl), tr: round(c.tr), comp: round(Math.max(c.comp, 0)) });
            if (text !== lastText) { lastText = text; io.save(text); }
            savedAt = now;
        };
        k.update = function (now) {
            if (k.phase === 'wait') {
                if (!io.ready()) { since = 0; return; }
                if (!since) since = now;
                if (now - since < 6000) return;                        // the simulator can still change the load just after the start
                k.loaded = io.read(); k.saved = parse();
                if (k.saved && io.parked()) {
                    io.write(k.saved, true, true); k.restored = true; tries = 1; since = now; k.phase = 'hold';
                    k.note = 'Fuel and TKS restored from last flight';
                } else { k.phase = 'run'; wasParked = io.parked(); }
                return;
            }
            if (k.phase === 'hold') {
                const c = io.read(), parked = io.parked();
                // Put back again only what the simulator has gone back on, so fuel the pilot has added is left alone.
                const fuel = fuelBack(c), tks = tksBack(c);
                if (parked && tries < 5 && now - since > 1500 && (fuel || tks)) { io.write(k.saved, fuel, tks); tries++; since = now; }
                if (!parked || now - since > 6000) {
                    if (fuelOff(c, k.saved) && !fuelOff(c, k.loaded)) { k.note = 'The simulator kept its own fuel load'; k.restored = false; }
                    else if (!fuelOff(c, k.saved)) io.computer(k.saved.comp);                    // last, because lowering the tanks counts as fuel burned
                    k.phase = 'run'; wasParked = parked;
                }
                return;
            }
            const parked = io.parked();
            if (!parked) k.note = '';
            if (!(now - savedAt < 20000) || (parked && !wasParked)) keep(now);
            wasParked = parked;
        };
        k.canUndo = function () { return k.phase === 'run' && k.restored && io.parked(); };
        /** Back to what the simulator loaded. */
        k.undo = function (now) {
            if (!k.canUndo()) return;
            io.write(k.loaded, true, true); io.computer(io.usable ? io.usable(k.loaded.l, k.loaded.r) : k.loaded.l + k.loaded.r);
            k.restored = false; k.note = 'Using the simulator\u2019s fuel and TKS'; savedAt = now;
        };
        return k;
    }

    function installFluidKeeper(binder) {
        if (!SR22T_CFG.keepFluids || !isMfdContext || !binder || !binder.bus) return;
        const bus = binder.bus, tks = function () { return SR22T_CFG.tksModel ? window.__sr22tTks : null; };
        const comp = function (gal) { bus.getPublisher().pub('fuel_adjustment', { amount: Math.round(gal * 10) / 10, direction: 'set' }); };
        fluids = window.__sr22tFluids = createFluidKeeper({
            read: function () { const q = rawTanks(), t = tks(); return { l: q[0], r: q[1], tl: t ? t.left : 0, tr: t ? t.right : 0, comp: simNum('L:WT1000_Fuel_GalRemaining', 'gallons') }; },
            write: function (v, fuel, anti) {
                if (fuel) {
                    SimVar.SetSimVarValue('FUEL TANK LEFT MAIN QUANTITY', 'gallons', v.l);
                    SimVar.SetSimVarValue('FUEL TANK RIGHT MAIN QUANTITY', 'gallons', v.r);
                }
                const t = tks();
                if (anti && t && t.restore) t.restore(v.tl, v.tr);
            },
            computer: comp,
            usable: function (l, r) { const u = unusablePerTank(); return Math.max(0, l - u) + Math.max(0, r - u); },
            parked: function () { return simNum('SIM ON GROUND', 'bool') > 0 && !(simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0) && simNum('GENERAL ENG RPM:1', 'rpm') < 50 && simNum('GROUND VELOCITY', 'knots') < 1; },
            ready: function () { const t = tks(); return simNum('FUEL TOTAL CAPACITY', 'gallons') > 0 && (!SR22T_CFG.tksModel || !!(t && t.ready)); },
            load: function () { return persistReadRaw(KEEP_KEY); },
            save: function (text) { persistWriteRaw(KEEP_KEY, text); }
        });
        bus.getSubscriber().on('simTime').atFrequency(2).handle(function (t) { try { fluids.update(t); } catch (e) {} });
    }
