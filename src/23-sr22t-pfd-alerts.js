    // ===== Module 23: PFD terrain (TAWS), MINSPD and VPTH annunciations =====
    // TAWS uses the alert engine and thresholds in the simulator's Garmin library: excessive descent rate, negative
    // climb rate after takeoff, premature descent. There is no forward-looking terrain alert: that needs terrain data.

    function buildTawsData(fms, state) {
        const get = function (name, unit) { return Number(SimVar.GetSimVarValue(name, unit)) || 0; };
        const d = state.data;
        const now = Date.now();
        const dt = state.last ? Math.min(now - state.last, 2000) : 0;
        state.last = now;
        d.realTime = now;
        d.simRate = get('SIMULATION RATE', 'number') || 1;
        d.simTime += dt * d.simRate;
        d.isOnGround = get('SIM ON GROUND', 'bool') > 0;
        d.isGpsPosValid = true;
        state.pos.set(get('PLANE LATITUDE', 'degrees'), get('PLANE LONGITUDE', 'degrees'));
        d.gpsAltitude = get('PLANE ALTITUDE', 'feet');
        d.gpsAgl = get('PLANE ALT ABOVE GROUND MINUS CG', 'feet');
        const vs = get('VERTICAL SPEED', 'feet per minute');
        d.gpsVerticalSpeed = state.vs = state.vs === undefined ? vs : state.vs + (vs - state.vs) * Math.min(dt / 1000, 1);
        d.isHeadingValid = true;
        d.headingTrue = get('PLANE HEADING DEGREES TRUE', 'degrees');
        let proc = null;
        try { proc = fms && fms.hasPrimaryFlightPlan() ? fms.getPrimaryFlightPlan().procedureDetails : null; } catch (e) {}
        d.departureRunway = (proc && proc.originRunway) || null;
        // The alert module needs only the position of the departure airport.
        d.departureAirport = d.departureRunway ? { lat: d.departureRunway.latitude, lon: d.departureRunway.longitude } : null;
        d.destinationRunway = (proc && proc.destinationRunway) || null;
        return d;
    }

    function createSr22tTaws(gs, bus) {
        const pos = new sdk.GeoPoint(0, 0);
        const state = { pos: pos, last: 0, vs: undefined, data: { simTime: 0, gpsPos: pos.readonly, isRadarAltitudeValid: false, isBaroAltitudeValid: false } };
        const taws = new gs.GarminTaws('sr22t', 'TawsB', bus, { data: state.data });
        taws.addModule(new gs.GarminExcessiveDescentRateModule());
        taws.addModule(new gs.GarminNegativeClimbRateModule());
        taws.addModule(new gs.GarminPrematureDescentModule());
        taws.init();
        return { taws: taws, state: state };
    }

    /** MINSPD table, SR22T GFC 700 supplement: [MINSPD annunciation, "Airspeed" voice]. */
    function minSpdLimits(flapsIndex, antiIce) {
        if (flapsIndex >= 2) return [70, 80];
        if (flapsIndex === 1) return antiIce ? [81, 85] : [76, 80];
        return antiIce ? [85, 90] : [80, 85];
    }

    function installPfdAlerts(binder) {
        if (!isPfdContext || !binder || !binder.bus || typeof document === 'undefined') return;
        const bus = binder.bus;
        const gs = window.garminsdk || {};

        const style = document.createElement('style');
        style.textContent =
            '.sr22t-ann{position:absolute;z-index:60;box-sizing:border-box;height:26px;line-height:24px;text-align:center;font-size:19px;border:1px solid #fff;border-radius:3px;display:none}' +
            '#sr22t-taws{left:590px;top:84px;width:104px}' +
            '#sr22t-taws.warning{background:#e00000;color:#fff;display:block}' +
            '#sr22t-taws.caution{background:#ffb900;color:#000;display:block}' +
            '#sr22t-minspd{left:155px;top:84px;width:88px;background:#1a1d21;color:#ffff00}' +
            '#sr22t-minspd.on{display:block;animation:sr22t-flash 1s step-end infinite}' +
            '.sr22t-flash{animation:sr22t-flash 1s step-end infinite}' +
            '@keyframes sr22t-flash{0%{opacity:1}50%{opacity:0.15}}';
        document.head.appendChild(style);
        const box = function (id) {
            const el = document.createElement('div');
            el.id = id;
            el.className = 'sr22t-ann';
            document.body.appendChild(el);
            return el;
        };

        const ticks = [];

        if (SR22T_CFG.tawsAlerts && !window.__sr22tPorted && gs.GarminTaws && gs.GarminExcessiveDescentRateModule && gs.GarminNegativeClimbRateModule && gs.GarminPrematureDescentModule) {
            const el = box('sr22t-taws');
            const t = createSr22tTaws(gs, bus);
            t.taws.prioritizedAlert.sub(function (alert) {
                const isWarning = /Warning$/.test(alert || '');
                el.textContent = alert ? (isWarning ? 'PULL UP' : 'TERRAIN') : '';
                el.className = 'sr22t-ann' + (alert ? (isWarning ? ' warning' : ' caution') : '');
            }, true);
            const start = Date.now();
            let lastPos = null;
            let holdUntil = 0;
            ticks.push(function () {
                buildTawsData(binder.fms, t.state);
                const p = t.state.pos;
                // Stay quiet after power-up and after the aircraft is moved.
                if (lastPos && p.distance(lastPos[0], lastPos[1]) * 3440 > 1) holdUntil = Date.now() + 5000;
                lastPos = [p.lat, p.lon];
                if (Date.now() - start < 15000 || Date.now() < holdUntil) t.taws.turnOff(); else t.taws.turnOn();
                t.taws.update();
            });
        }

        if (SR22T_CFG.minSpdAnnunciation) {
            const el = box('sr22t-minspd');
            el.textContent = 'MINSPD';
            let on = false, spoken = false, lastIas = NaN, lastT = 0, rate = 0;
            ticks.push(function () {
                const get = function (name, unit) { return Number(SimVar.GetSimVarValue(name, unit)) || 0; };
                const flying = get('SIM ON GROUND', 'bool') === 0 && get('AUTOPILOT MASTER', 'bool') > 0;
                const lim = minSpdLimits(get('FLAPS HANDLE INDEX', 'number'), get('STRUCTURAL DEICE SWITCH', 'bool') > 0);
                const ias = get('AIRSPEED INDICATED', 'knots'), t = Date.now(), dt = (t - lastT) / 1000;
                if (dt > 0 && dt < 2 && isFinite(lastIas)) rate += ((ias - lastIas) / dt - rate) * Math.min(dt, 1); else rate = 0;
                lastIas = ias; lastT = t;
                // "Airspeed" is spoken at the higher table speed, or as soon as the 6-second trend reaches MINSPD.
                if (flying && !spoken && rate < 0 && (ias <= lim[1] || ias + 6 * rate <= lim[0])) { spoken = true; speak('airspeed'); }
                else if (spoken && (!flying || (ias > lim[1] + 5 && ias + 6 * rate > lim[1]))) spoken = false;
                const next = flying && ias <= (on ? lim[0] + 2 : lim[0]);
                if (next !== on) { on = next; el.className = 'sr22t-ann' + (on ? ' on' : ''); }
            });
        }

        if (SR22T_CFG.vnavDescentAcknowledge) {
            // Checked continuously, because the armed-mode text can be redrawn while the acknowledgement is pending.
            let ackNeeded = false;
            const showFlash = function () {
                const needed = ackNeeded, els = document.querySelectorAll('.fma-ap-vertical-modes .right');
                for (let i = 0; i < els.length; i++) {
                    els[i].classList.toggle('sr22t-flash', !!needed && /VPTH/.test(els[i].textContent || ''));
                }
            };
            bus.getSubscriber().on('sr22t_vnav_ack_needed').handle(function (needed) { ackNeeded = !!needed; showFlash(); });
            ticks.push(showFlash);
        }

        if (ticks.length > 0) {
            bus.getSubscriber().on('simTime').atFrequency(5).handle(function () {
                for (let i = 0; i < ticks.length; i++) { try { ticks[i](); } catch (e) {} }
            });
        }
    }
