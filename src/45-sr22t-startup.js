    // ===== Module 45: MFD pages at power-up =====
    // Stock shows one page: a logo, its software version and the navigation data dates. The airplane lists its databases
    // (Perspective+ Pilot's Guide p. 10) and Cirrus adds a personal minimums page to acknowledge (Flight Operations Manual fig. 2-2).
    // The layout here is our own. Stock still decides when the screen appears and when the MFD starts, so a fault here leaves stock's page.
    const STARTUP_CSS = `
.sr22t-start { position: absolute; left: 0; top: 0; width: 100%; height: 100%; background: #000; color: #fff; z-index: 2; font-size: 18px; line-height: 24px; }
.sr22t-start .hd { position: absolute; left: 40px; top: 28px; font-size: 28px; line-height: 32px; }
.sr22t-start .sub { position: absolute; left: 40px; top: 64px; color: #bbb; font-size: 16px; }
.sr22t-start table { position: absolute; left: 40px; right: 40px; top: 104px; width: calc(100% - 80px); border-collapse: collapse; }
.sr22t-start td, .sr22t-start th { text-align: left; font-weight: inherit; padding: 5px 10px 5px 0; border-bottom: 1px solid #333; vertical-align: top; }
.sr22t-start th { color: cyan; }
.sr22t-start table.tall td, .sr22t-start table.tall th { font-size: 20px; padding: 18px 10px 18px 0; }
.sr22t-start .old { color: yellow; }
.sr22t-start .foot { position: absolute; left: 40px; right: 40px; bottom: 74px; font-size: 16px; line-height: 21px; color: #bbb; }
.sr22t-start .go { position: absolute; right: 20px; bottom: 20px; }`;

    // Flight Operations Manual fig. 2-2 (P/N 23020-002, Feb 2011): wind, crosswind, gust; day; night; instrument.
    const PERSONAL_MINIMUMS = [
        ['Infrequent', '15 / 5 / 5', '5,000 ft, 10 SM', '5,000 ft, 10 SM', '1,500 ft, 3 SM reported'],
        ['Average', '20 / 10 / 10', '3,000 ft, 10 SM', '5,000 ft, 10 SM', 'Published + 500 ft, + 1 SM'],
        ['Elite', '35 / 20 / 15', '3,000 ft, 5 SM', '5,000 ft, 10 SM', 'Published minimums']
    ];

    /** What the power-up page lists. Each row: name, detail, true if out of date. */
    function startupDatabaseRows() {
        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const day = function (t) { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '-' + months[d.getUTCMonth()] + '-' + String(d.getUTCFullYear()).slice(2); };
        let dates = 'Dates not available', old = false;
        try {
            const c = sdk.AiracUtils.parseFacilitiesCycle(String(SimVar.GetGameVarValue('FLIGHT_NAVDATA_DATE_RANGE', 'string') || ''));
            if (c) {
                // SimVar ABSOLUTE TIME counts seconds from year 1; 62135596800 of them is 1970.
                const abs = SimVar.GetSimVarValue('E:ABSOLUTE TIME', 'seconds');
                const now = abs > 62135596800 ? (abs - 62135596800) * 1000 : NaN;
                old = now >= c.expirationTimestamp;
                dates = 'Cycle ' + c.ident + ', ' + (old ? 'expired ' : 'expires ') + day(c.expirationTimestamp);
            }
        } catch (e) {}
        const rows = [
            ['System', 'SR22T Custom @@VERSION@@' + (updateState === 'newer' ? ', ' + updateVersion + ' is available' : updateState === 'current' ? ', up to date' : ''), updateState === 'newer'],
            ['Airframe', 'Cirrus SR22T'],
            ['Navigation', dates, old],
            ['Airport Directory', dates, old],
            ['Basemap Land and Terrain', 'Simulator world data']
        ];
        if (SR22T_CFG.sr20Features) rows.push(['SafeTaxi', '50 airports included'], ['Obstacle', 'FAA, United States']);
        rows.push(['Checklist File', 'SR22T']);
        return rows;
    }

    function startupPageHtml(page) {
        const go = '<div class="go">Press ENT or rightmost softkey to ' + (page ? 'acknowledge' : 'continue') + '</div>';
        if (!page) {
            return '<div class="hd">Databases</div><div class="sub">Check that nothing has expired</div><table>'
                + startupDatabaseRows().map(function (r) { return '<tr><td>' + r[0] + '</td><td' + (r[2] ? ' class="old"' : '') + '>' + r[1] + '</td></tr>'; }).join('')
                + '</table><div class="foot">' + (updateState === 'newer' ? 'Get version ' + updateVersion + ' from the SR22T Custom Releases page on GitHub.<br>' : '') + 'For flight simulation only.</div>' + go;
        }
        return '<div class="hd">Envelope of Safety</div><div class="sub">Personal minimums by how current you are</div><table class="tall">'
            + '<tr><th>Pilot</th><th>Wind / crosswind / gust, kt</th><th>VFR day</th><th>VFR night</th><th>IFR</th></tr>'
            + PERSONAL_MINIMUMS.map(function (r) { return '<tr><td>' + r.join('</td><td>') + '</td></tr>'; }).join('')
            + '</table><div class="foot">Night: take 5 kt off the wind limits.<br><span class="old">Flight into icing is hazardous. See the flight manual limitations.</span>'
            + '<br>Simulation only, from a 2011 manual. Use your own current minimums in a real airplane.</div>' + go;
    }

    let startViews = null;
    /** After the start pages come fuel, then weight and balance, then the map. Parked with the engine stopped only. */
    function openFuelAtStart() {
        const b = startViews;
        if (!b || !(simNum('SIM ON GROUND', 'bool') > 0) || simNum('GENERAL ENG COMBUSTION:1', 'bool') > 0) return;
        try { b.viewService.open('Sr22tFuelPage'); b.menuSystem.pushMenu('sr22t-fuel'); } catch (e) { console.error('SR22T Custom: fuel page at start', e); }
    }

    /** Called for every component made. Only the MFD's start screen has a confirmation to give. */
    function patchStartupScreen(component) {
        if (!SR22T_CFG.startupPages || !isMfdContext || !component || !component.props || !component.mfdScreen
            || typeof component.handleHEvent !== 'function' || typeof component.props.onConfirmation !== 'function' || component.__sr22tStart) return;
        component.__sr22tStart = true;
        let el = null, page = -1, shownAt = 0, fuelNext = false;
        const show = function (n) {
            try { el.innerHTML = startupPageHtml(n); page = n; shownAt = Date.now(); el.style.display = 'block'; }
            catch (e) { page = -1; if (el) el.style.display = 'none'; }
        };

        // The answer from GitHub can arrive while the first page is up.
        onUpdateState = function () { if (page === 0) { try { el.innerHTML = startupPageHtml(0); } catch (e) {} } };

        const stock = component.handleHEvent;
        const prefix = component.props.eventPrefix;
        component.handleHEvent = function (evt) {
            if (page >= 0 && (evt === prefix + '_ENT_Push' || evt === prefix + '_SOFTKEYS_12' || evt === 'AS1000_CONTROL_PAD_ENT_Push')) {
                if (Date.now() - shownAt < 400) return undefined;      // one press can send two signals
                if (page === 0) { show(1); if (page === 1) return undefined; }
                fuelNext = page === 1;
            }
            return stock.apply(this, arguments);
        };

        const after = component.onAfterRender;
        component.onAfterRender = function () {
            const res = after.apply(this, arguments);
            step('start pages', function () {
                const host = component.mfdScreen.instance;
                if (!document.getElementById('sr22t-start-css')) {
                    const css = document.createElement('style');
                    css.id = 'sr22t-start-css'; css.textContent = STARTUP_CSS; document.head.appendChild(css);
                }
                el = document.createElement('div');
                el.className = 'sr22t-start'; el.style.display = 'none';
                host.appendChild(el);
                component.props.bus.getSubscriber().on('vc_screen_state').handle(function (s) {
                    if (s.current === window.ScreenState.WAITING_VALIDATION) show(0);
                    else {
                        page = -1;
                        if (s.current === window.ScreenState.ON && fuelNext) setTimeout(openFuelAtStart, 700);   // later, so the same ENT press cannot also leave the fuel page
                        if (s.current !== window.ScreenState.INIT) fuelNext = false;
                    }
                });
            });
            return res;
        };
    }
