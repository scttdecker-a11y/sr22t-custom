    // ===== Module 38: Initial Usable Fuel page =====
    // Like the airplane's page, it sets the fuel computer, not the tanks. Three stock faults are corrected: the page kept an
    // unsaved entry from the last visit instead of the present fuel, ENT left the engine softkeys under the Weight and
    // Balance page, and nothing showed what is really in the tanks. Load Tanks does the work of the fuel truck.
    const FUEL_TANK_GAL = 46;   // usable, each side. POH 2-9

    /**
     * The simulator's tank quantities include fuel the engine cannot use; the engine stops there. The airplane's gauges read
     * usable fuel. From "SR20 Realism Mod" v1.0.1 by wazooda (Sr20UsableFuel), CC BY-NC 4.0. The simulator's newer fuel
     * system already leaves it out.
     */
    let unusableEach = NaN;
    function unusablePerTank() {
        if (!SR22T_CFG.usableFuel) return 0;
        if (isNaN(unusableEach)) {
            const total = simNum('UNUSABLE FUEL TOTAL QUANTITY', 'gallons');
            if (!(simNum('FUEL TOTAL CAPACITY', 'gallons') > 0)) return total > 0 ? total / 2 : 0;       // not loaded yet: ask again
            unusableEach = !(simNum('NEW FUEL SYSTEM', 'bool') > 0) && total > 0 && total < 10 ? total / 2 : 0;
        }
        return unusableEach;
    }
    const USABLE_TOPICS = { 'FUEL LEFT QUANTITY': 1, 'FUEL RIGHT QUANTITY': 1, 'FUEL TANK LEFT MAIN QUANTITY': 1, 'FUEL TANK RIGHT MAIN QUANTITY': 1 };

    /** Gauges and fuel alerts on both displays. */
    function installUsableFuel() {
        const proto = sdk.SimVarPublisher && sdk.SimVarPublisher.prototype;
        if (!SR22T_CFG.usableFuel || !proto || proto.__sr22tUsable || typeof proto.getValueFromEntry !== 'function') return;
        proto.__sr22tUsable = true;
        const orig = proto.getValueFromEntry;
        proto.getValueFromEntry = function (entry) {
            const v = orig.call(this, entry);
            return entry && USABLE_TOPICS[entry.name] && typeof v === 'number' ? Math.max(0, v - unusablePerTank()) : v;
        };
    }

    const rawTanks = function () { return [simNum('FUEL TANK LEFT MAIN QUANTITY', 'gallons'), simNum('FUEL TANK RIGHT MAIN QUANTITY', 'gallons')]; };
    /** Usable gallons, left and right. */
    function readTanks() { const u = unusablePerTank(); return rawTanks().map(function (v) { return Math.max(0, v - u); }); }

    /** Fuel for each side. Adding fuel never drains a side; the emptier one is filled first. A lower total goes half each side. */
    function splitFuel(total, q) {
        const t = Math.min(Math.max(total, 0), FUEL_TANK_GAL * 2), half = t / 2;
        if (t <= q[0] + q[1]) return [half, half];
        return q[0] > half ? [q[0], t - q[0]] : q[1] > half ? [t - q[1], q[1]] : [half, half];
    }

    /** Puts the entered fuel in the tanks. Parked with the engine stopped only. Returns a message. */
    function loadTanks(gallons) {
        if (!(simNum('SIM ON GROUND', 'bool') > 0) || simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0 || simNum('GROUND VELOCITY', 'knots') > 1) return 'Load Tanks: park and stop the engine first';
        const each = splitFuel(gallons, readTanks());
        SimVar.SetSimVarValue('FUEL TANK LEFT MAIN QUANTITY', 'gallons', each[0] + unusablePerTank());
        SimVar.SetSimVarValue('FUEL TANK RIGHT MAIN QUANTITY', 'gallons', each[1] + unusablePerTank());
        return 'Loaded. L ' + each[0].toFixed(1) + '  R ' + each[1].toFixed(1) + ' GAL. Press ENT';
    }

    let fuelEntryPage = null;

    function patchFuelEntryPage(c) {
        if (!SR22T_CFG.fuelPageFixes || !isMfdContext || !c || c.__sr22tFuel || typeof c.setTemporaryUsableFuel !== 'function' || typeof c.resetTemporaryUsableFuel !== 'function') return;
        c.__sr22tFuel = { message: '', until: 0, el: null };
        fuelEntryPage = c;
        const opened = c.onViewOpened, interact = c.onInteractionEvent, Evt = mfdFmsEvent();
        c.onViewOpened = function () {
            c.resetTemporaryUsableFuel();
            drawTankLine();
            if (opened) return opened.apply(c, arguments);
        };
        c.onInteractionEvent = function (evt) {
            if (Evt && evt === Evt.ENT) {
                const menu = c.props.menuSystem.currentMenu, item = menu && menu.getItem && menu.getItem(10);
                if (item && item.handler && c.props.viewService.openPage.get() === c) { item.handler(); return true; }   // the W&B softkey saves, opens the page and its softkeys
            }
            if (Evt && evt === Evt.CLR) { leaveToMap(); return true; }
            interact.call(c, evt);
            return !!Evt && [Evt.UPPER_INC, Evt.UPPER_DEC, Evt.LOWER_INC, Evt.LOWER_DEC, Evt.ENT].indexOf(evt) >= 0;
        };
    }

    let fuelMenus = null;
    /** Back to the map without saving. */
    function leaveToMap() {
        const c = fuelEntryPage, vs = c && c.props.viewService;
        if (!vs || !fuelMenus) return;
        c.resetTemporaryUsableFuel();
        vs.open('NavMapPage');
        fuelMenus.replaceMenu('navmap-root');
    }

    /** ENT confirms the page, as the Confirm softkey does. Cockpit Reference Guide 190-02184-03, Weight and Balance. */
    function patchWeightBalancePage(c) {
        if (!SR22T_CFG.fuelPageFixes || !isMfdContext || !c || c.__sr22tWb || typeof c.onConfirm !== 'function' || !c.stationVsWeightRef || typeof c.onInteractionEvent !== 'function') return;
        c.__sr22tWb = true;
        const interact = c.onInteractionEvent, Evt = mfdFmsEvent();
        c.onInteractionEvent = function (evt) {
            const res = interact.apply(c, arguments);
            const editing = c.scrollController && c.scrollController.getIsScrollEnabled && c.scrollController.getIsScrollEnabled();
            const menu = c.props.menuSystem && c.props.menuSystem.currentMenu, item = menu && menu.getItem && menu.getItem(10);
            if (Evt && evt === Evt.ENT && !editing && item && c.props.viewService.openPage.get() === c) { item.handler(); return true; }
            return res;
        };
    }

    const mfdFmsEvent = function () { const m = window.g1000nximfd; return m && m.FmsHEvent; };

    function drawTankLine() {
        const c = fuelEntryPage, s = c && c.__sr22tFuel, host = c && c.viewContainerRef && c.viewContainerRef.getOrDefault && c.viewContainerRef.getOrDefault();
        if (!host) return;
        if (!s.el) {
            const info = host.querySelector('.sr22t-fuel-page-info');
            if (!info) return;
            s.el = document.createElement('div');
            s.el.style.cssText = 'margin-top:10px;color:white;white-space:pre-line';
            info.appendChild(s.el);
        }
        const q = readTanks(), parked = simNum('SIM ON GROUND', 'bool') > 0 && !(simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0);
        const text = Date.now() < s.until ? s.message : 'In the tanks: L ' + q[0].toFixed(1) + '  R ' + q[1].toFixed(1) + ' GAL\n' +
            (parked ? 'To fuel: 1 set the total  2 Load Tanks  3 ENT\n' : '') + 'ENT: save, weight and balance   CLR or Map: leave';
        if (s.el.textContent !== text) s.el.textContent = text;
    }

    function wireFuelEntryMenu(menuSystem, bus) {
        if (!SR22T_CFG.fuelPageFixes || !isMfdContext || !menuSystem) return;
        const menu = menuSystem.getMenu('sr22t-fuel');
        if (!menu || menu.__sr22tLoad) return;
        fuelMenus = menuSystem;
        menu.addItem(11, 'Map', leaveToMap);
        menu.__sr22tLoad = true;
        menu.addItem(5, 'Load Tanks', function () {
            const c = fuelEntryPage;
            if (!c) return;
            c.__sr22tFuel.message = loadTanks(c.temporaryUsableFuel);
            c.__sr22tFuel.until = Date.now() + 4000;
            drawTankLine();
        });
        bus.getSubscriber().on('simTime').atFrequency(2).handle(function () { try { drawTankLine(); } catch (e) {} });
    }
