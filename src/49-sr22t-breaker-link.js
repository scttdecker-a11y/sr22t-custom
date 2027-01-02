    // ===== Module 49: What pulled breakers do to the displays, the tablet's breaker panel, ESP roll marks =====
    // Which reading fails with which breaker: SR22T POH P/N 13772-007, Section 7. The Engine Airframe Unit (ENGINE INSTR, ESS BUS 2)
    // handles the engine, fuel gauging and electrical signals; FUEL QTY feeds only the tank senders.
    // The idea, the both-ADAHRS rule and the ESP marks are from the SR20 Realism Mod by wazooda (CC BY-NC 4.0). The red X's and the
    // failed-sensor behaviour are module 07, by slavadon (MIT).

    const FX = { ENGINE: 1, FUEL_QTY: 2, ADAHRS: 4 };

    /** MFD: which readings are lost. A bus that is merely switched off, as in a cold airplane, does not count; a pulled breaker does. */
    function breakerEffects() {
        const out = function (n) { return isBreakerPulled(n); };
        const lost = function (n) { return out(n) || !!(electrical && electrical.active && !electrical.powered(n)); };
        return (out('ENGINE INSTR') ? FX.ENGINE : 0) | (out('FUEL QTY') ? FX.FUEL_QTY : 0) |
            ((out('ADAHRS 1') || out('ADAHRS 2')) && lost('ADAHRS 1') && lost('ADAHRS 2') ? FX.ADAHRS : 0);
    }
    const shownEffects = function () { return SR22T_CFG.breakerEffects ? simNum('L:SR22T_CB_FX', 'number') | 0 : 0; };

    /** Module 07's failure bits for those effects. One ADAHRS alone changes nothing: the other unit carries the display. */
    function breakerLruMask() {
        const fx = shownEffects();
        return (fx & FX.ENGINE ? FAIL_LRU_BIT.GEA1 : 0) | (fx & FX.ADAHRS ? FAIL_LRU_BIT.GRS1 | FAIL_LRU_BIT.GDC1 | FAIL_LRU_BIT.GMU1 : 0);
    }

    const X_ENGINE = '.eis-gauge,.eis-engine-man-hg-row,.eis-engine-rpm-row,.eis-engine-power-display,.dial-gauge-parent,.dual-dial-gauge-parent';
    const X_FUEL = '.fuel-qty-gauge';

    /** Red X over each lost gauge, on the strip and on the engine page. The stock gauges keep running underneath. */
    function paintLostGauges(fx) {
        const all = function (q, root) { return Array.prototype.slice.call((root || document).querySelectorAll(q)); };
        const want = fx & FX.ENGINE ? all(X_ENGINE) : fx & FX.FUEL_QTY ? all(X_FUEL) : [];
        all('.sr22t-lost').forEach(function (x) { if (want.indexOf(x.parentNode) < 0) x.parentNode.removeChild(x); });
        want.forEach(function (el) {
            const marked = Array.prototype.some.call(el.children, function (c) { return c.className === 'sr22t-lost'; });
            if (marked || (fx & FX.ENGINE && el.parentNode.closest && el.parentNode.closest(X_ENGINE))) return;   // one X per gauge box
            if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
            const x = document.createElement('div');
            x.className = 'sr22t-lost';
            el.appendChild(x);
        });
        // The engine page draws these three blocks as full-page layers: first the frame, then each value.
        all('.electrical-panel,.eng-temp-panel,.fuel-panel').forEach(function (panel) {
            const fuel = panel.classList.contains('fuel-panel');
            Array.prototype.slice.call(panel.children, 1).forEach(function (layer) {
                const hide = fx & FX.ENGINE || (fuel && fx & FX.FUEL_QTY && !layer.querySelector('text'));   // the fuel layers without text are the two tank pointers
                layer.style.visibility = hide ? 'hidden' : '';
            });
        });
    }

    function installBreakerEffects(binder) {
        if (!SR22T_CFG.breakerEffects || !binder || !binder.bus) return;
        const style = document.createElement('style');
        style.textContent = '.sr22t-lost{position:absolute;left:0;top:0;right:0;bottom:0;z-index:170;box-sizing:border-box;border:1px solid rgba(255,255,255,.45);background-color:rgba(0,0,0,.9);' +
            'background-image:linear-gradient(to top right,transparent calc(50% - 1.4px),#ff1e1e,transparent calc(50% + 1.4px)),linear-gradient(to top left,transparent calc(50% - 1.4px),#ff1e1e,transparent calc(50% + 1.4px))}';
        document.head.appendChild(style);
        let last = 0;
        if (isMfdContext) SimVar.SetSimVarValue('L:SR22T_CB_FX', 'number', 0);   // the variable outlives a flight
        binder.bus.getSubscriber().on('simTime').atFrequency(4).handle(function () {
            try {
                let fx = shownEffects();
                if (isMfdContext) {
                    const now = breakerEffects();
                    if (now !== fx) SimVar.SetSimVarValue('L:SR22T_CB_FX', 'number', now);
                    fx = now;
                }
                if (fx || last) paintLostGauges(fx);   // repeated while failed: pages are built when first opened
                last = fx;
            } catch (e) {}
        });
    }

    // ---- The breaker panel on the tablet (efb/ in the source folder) ----
    // The tablet is a separate program, so the two talk through variables. The MFD does the switching and publishes the result.
    //   L:SR22T_CB_REQ      written by the tablet: a running number x 1000, plus 1 + breaker number, or 900 for Reset All; the MFD
    //                       sets it back to 0. The running number makes two clicks on one breaker two requests.
    //   L:SR22T_CB_P0/P1    pulled, D0/D1 bus dead, F0/F1 stuck: one bit per breaker, 30 in each
    //   L:SR22T_CB_COUNT    number of breakers, L:SR22T_CB_BEAT changes while the MFD is running
    const CB_WORD = 30, CB_RESET_ALL = 900;

    function installBreakerLink(binder) {
        if (!SR22T_CFG.systemPages || !isMfdContext || !binder || !binder.bus) return;
        const put = function (n, v) { SimVar.SetSimVarValue('L:SR22T_CB_' + n, 'number', v); };
        const sent = {};
        const send = function (n, v) { if (sent[n] !== v) { sent[n] = v; put(n, v); } };
        let handled = 0, tick = 0;
        put('REQ', 0);
        binder.bus.getSubscriber().on('simTime').atFrequency(10).handle(function () {
            try {
                const panel = sr22tBreakers;
                if (!panel) return;
                const req = Math.round(simNum('L:SR22T_CB_REQ', 'number'));
                if (req && req !== handled) {
                    const what = req % 1000;
                    handled = req;
                    if (what === CB_RESET_ALL) panel.resetAll();
                    else if (panel.breakers[what - 1]) panel.toggle(panel.breakers[what - 1]);
                }
                if (req) put('REQ', 0);
                const E = electrical && electrical.active ? electrical : null, w = { P: [0, 0], D: [0, 0], F: [0, 0] };
                panel.breakers.forEach(function (b, i) {
                    const k = Math.floor(i / CB_WORD), bit = 1 << (i % CB_WORD);
                    if (b.pulled) w.P[k] |= bit;
                    else if (E && (E.busV[b.bus] || 0) < ELEC.liveV) w.D[k] |= bit;
                    if (E && E.control && E.circuitsOf(b.name).some(E.control.failed)) w.F[k] |= bit;
                });
                Object.keys(w).forEach(function (n) { w[n].forEach(function (v, k) { send(n + k, v); }); });
                send('COUNT', panel.breakers.length);
                if (++tick % 5 === 0) put('BEAT', tick);
            } catch (e) {}
        });
    }

    // ---- ESP roll marks (Pilot's Guide Figures 8-73 and 8-74): white bars at 45 degrees while ESP is armed; the engaged side moves to 30 ----
    function installEspMarks(binder) {
        if (!SR22T_CFG.esp || !isPfdContext || !binder || !binder.bus) return;
        let bars = null, shown = -1;
        const NS = 'http://www.w3.org/2000/svg';
        const build = function () {
            const bank = document.querySelector('.attitude-bank');
            if (!bank) return;
            const svg = document.createElementNS(NS, 'svg');
            svg.setAttribute('width', '414'); svg.setAttribute('height', '315'); svg.setAttribute('class', 'sr22t-esp-marks');
            svg.style.position = 'absolute'; svg.style.left = '0'; svg.style.top = '0'; svg.style.overflow = 'visible'; svg.style.pointerEvents = 'none';
            const bar = function (color, width) { const l = document.createElementNS(NS, 'line'); l.setAttribute('stroke', color); l.setAttribute('stroke-width', width); svg.appendChild(l); return l; };
            bars = { svg: svg, left: [bar('black', 7), bar('white', 5)], right: [bar('black', 7), bar('white', 5)] };
            bank.appendChild(svg);
        };
        const place = function (lines, deg) {
            const a = deg * Math.PI / 180;
            lines.forEach(function (l) {
                l.setAttribute('x1', (207 + 181 * Math.sin(a)).toFixed(1)); l.setAttribute('y1', (214 - 181 * Math.cos(a)).toFixed(1));
                l.setAttribute('x2', (207 + 223 * Math.sin(a)).toFixed(1)); l.setAttribute('y2', (214 - 223 * Math.cos(a)).toFixed(1));
            });
        };
        binder.bus.getSubscriber().on('simTime').atFrequency(5).handle(function () {
            try {
                if (!bars) build();
                const state = simNum('L:SR22T_ESP_STATE', 'number') | 0;   // 0 not armed, 1 armed, 2 pushing out of a left bank, 3 a right bank
                if (!bars || state === shown) return;
                shown = state;
                bars.svg.style.display = state ? 'block' : 'none';
                place(bars.left, state === 2 ? -30 : -45);
                place(bars.right, state === 3 ? 30 : 45);
            } catch (e) {}
        });
    }
