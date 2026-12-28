    // ===== Module 38: Initial Usable Fuel page =====
    // Like the airplane's page, it sets the fuel computer, not the tanks. Three stock faults are corrected: the page kept an
    // unsaved entry from the last visit instead of the present fuel, ENT left the engine softkeys under the Weight and
    // Balance page, and nothing showed what is really in the tanks. Load Tanks does the work of the fuel truck.
    const FUEL_TANK_GAL = 46;   // usable, each side. POH 2-9

    function readTanks() { return [simNum('FUEL TANK LEFT MAIN QUANTITY', 'gallons'), simNum('FUEL TANK RIGHT MAIN QUANTITY', 'gallons')]; }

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
        SimVar.SetSimVarValue('FUEL TANK LEFT MAIN QUANTITY', 'gallons', each[0]);
        SimVar.SetSimVarValue('FUEL TANK RIGHT MAIN QUANTITY', 'gallons', each[1]);
        return 'Loading ' + Math.round(each[0] + each[1]) + ' gallons';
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
            interact.call(c, evt);
            return !!Evt && [Evt.UPPER_INC, Evt.UPPER_DEC, Evt.LOWER_INC, Evt.LOWER_DEC, Evt.ENT].indexOf(evt) >= 0;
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
            s.el.style.cssText = 'margin-top:10px;color:white';
            info.appendChild(s.el);
        }
        const q = readTanks(), text = Date.now() < s.until ? s.message : 'In the tanks: L ' + q[0].toFixed(1) + '  R ' + q[1].toFixed(1) + ' GAL';
        if (s.el.textContent !== text) s.el.textContent = text;
    }

    function wireFuelEntryMenu(menuSystem, bus) {
        if (!SR22T_CFG.fuelPageFixes || !isMfdContext || !menuSystem) return;
        const menu = menuSystem.getMenu('sr22t-fuel');
        if (!menu || menu.__sr22tLoad) return;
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
