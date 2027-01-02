    // ===== Module 26: Vertical Situation Display, fuel range ring and glide ring on the navigation map =====
    // VSD: Perspective+ Pilot's Guide pp. 280-284. Fuel ring: pp. 192-193. Glide: SR22T POH P/N 13772-007 p. 3-20
    // (92 KIAS, 14.2 NM from 10,000 ft AGL). Terrain and obstacles are not drawn: the avionics cannot look terrain up.

    const VSD_H = 200, MAP_W = 876, MAP_H = 734;
    const GLIDE_NM_PER_FT = 14.2 / 10000, GLIDE_KIAS = 92;
    const OVERLAY_KEYS = { vsd: 'SR22T_CUSTOM_VSD', vsdMode: 'SR22T_CUSTOM_VSD_MODE', reserve: 'SR22T_CUSTOM_FUEL_RING', glide: 'SR22T_CUSTOM_GLIDE_RING' };
    const RESERVES = [0, 30, 45, 60];
    const overlay = { vsd: false, vsdMode: 'Auto', reserve: 0, glide: false, page: null, nav: {} };

    function overlaySave(name, value) { overlay[name] = value; persistWriteRaw(OVERLAY_KEYS[name], String(Number(value) === value ? value : value === true ? 1 : value === false ? 0 : value)); }

    /** Ring sizes in NM. reserveNm null = only reserve fuel left, so the full ring turns amber. */
    function fuelRing(gallons, gph, gs, reserveMin) {
        if (!(gph > 1) || !(gs > 30) || !(gallons > 0)) return null;
        const reserveGal = gph * reserveMin / 60;
        return { totalNm: gallons / gph * gs, reserveNm: gallons > reserveGal ? (gallons - reserveGal) / gph * gs : null };
    }

    function glideRing(aglFt, tasKt, windKt, windFromDeg) {
        if (!(aglFt > 200)) return null;
        const nm = aglFt * GLIDE_NM_PER_FT;
        return { nm: nm, driftNm: windKt * nm / Math.max(tasKt, 60), driftDeg: (windFromDeg + 180) % 360 };
    }

    /** The descent path and waypoints ahead, by distance from the airplane. */
    function buildVsdModel(d) {
        const s = { mode: 'TRK', message: '', waypoints: [], path: [], rangeNm: d.mapRangeNm };
        const legs = d.legs || [];
        if (d.vsdMode === 'FPL' && !legs.length) { s.mode = 'FPL'; s.message = 'Flight Plan Not Available'; }
        const onCourse = legs.length > 0 && Math.abs(d.xtk) <= d.swath;
        if (d.vsdMode === 'FPL' || (d.vsdMode === 'Auto' && onCourse)) s.mode = 'FPL';
        if (d.mapRangeNm < 1) s.message = 'VSD Not Available';
        if (s.mode !== 'FPL' || s.message) return s;

        const total = legs[legs.length - 1].end;
        s.rangeNm = Math.max(1, Math.min(2 * d.mapRangeNm, Math.ceil(total * 1.05)));
        for (let i = 0; i < legs.length; i++) {
            const leg = legs[i];
            if (leg.name) s.waypoints.push({ name: leg.name, dist: leg.end, active: i === 0, constraint: leg.constraint || null });
            if (leg.fpa > 0 && leg.altitude > 0) {
                const slope = Math.tan(leg.fpa * Math.PI / 180) * 6076.12;
                let startDist = Math.max(i ? legs[i - 1].end : 0, 0);
                let startAlt = leg.altitude + slope * (leg.end - startDist);
                const top = Math.max(d.altitude, leg.altitude);
                if (startAlt > top) { startDist = leg.end - (top - leg.altitude) / slope; startAlt = top; }
                s.path.push([startDist, startAlt, leg.end, leg.altitude]);
            } else if (leg.level && leg.altitude > 0 && leg.altitude < d.altitude) {
                s.path.push([i ? legs[i - 1].end : 0, leg.altitude, leg.end, leg.altitude]);
            }
        }
        return s;
    }

    function drawVsd(ctx, W, H, d, s) {
        const L = 62, R = 14, T = 22, B = 22, pw = W - L - R, ph = H - T - B;
        const altSpan = sdk.MathUtils.clamp(s.rangeNm * 600, 2000, 24000);
        const descending = d.vs < -300;
        const topAlt = Math.max(d.altitude + altSpan * (descending ? 0.2 : 0.5), altSpan - 500);
        const X = function (nm) { return L + 26 + (pw - 26) * nm / s.rangeNm; };
        const Y = function (ft) { return T + (topAlt - ft) / altSpan * ph; };
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(W, 1); ctx.stroke();
        ctx.font = '14px Roboto-Bold'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
        ctx.fillText('VSD ' + (d.vsdMode === 'Auto' ? 'AUTO ' : '') + s.mode, 8, 12);
        ctx.fillStyle = '#8a8a8a'; ctx.textAlign = 'right'; ctx.fillText('NO TERRAIN DATA', W - 8, 12);
        if (s.message) { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '18px Roboto-Bold'; ctx.fillText(s.message, W / 2, H / 2); return; }

        const nice = function (span, n) { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1) * p; };
        ctx.lineWidth = 1; ctx.textAlign = 'right';
        const as = nice(altSpan, 4);
        for (let a = Math.ceil((topAlt - altSpan) / as) * as; a <= topAlt; a += as) {
            ctx.strokeStyle = '#3a3a3a'; ctx.beginPath(); ctx.moveTo(L, Y(a)); ctx.lineTo(W - R, Y(a)); ctx.stroke();
            ctx.fillStyle = '#d0d0d0'; ctx.fillText(String(Math.round(a)), L - 6, Y(a));
        }
        ctx.textAlign = 'center';
        const ds = nice(s.rangeNm, 5);
        for (let n = 0; n <= s.rangeNm + 1e-6; n += ds) {
            ctx.strokeStyle = '#8a8a8a'; ctx.beginPath(); ctx.moveTo(X(n), H - B); ctx.lineTo(X(n), H - B + 5); ctx.stroke();
            ctx.fillStyle = '#d0d0d0'; ctx.fillText(+n.toFixed(1) + (n + ds > s.rangeNm ? ' NM' : ''), Math.min(X(n), W - 24), H - 8);
        }
        ctx.strokeStyle = '#8a8a8a'; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, H - B); ctx.lineTo(W - R, H - B); ctx.stroke();

        ctx.save(); ctx.beginPath(); ctx.rect(L, T, pw, ph); ctx.clip();
        // Selected altitude
        const ys = Y(d.selectedAltitude);
        if (ys >= T && ys <= H - B) {
            ctx.strokeStyle = '#00ffff'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(L, ys); ctx.lineTo(W - R, ys); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#00ffff'; ctx.textAlign = 'right'; ctx.fillText(Math.round(d.selectedAltitude) + 'FT', W - R - 4, ys + (ys < T + 14 ? 10 : -9));
        }
        // VNAV path
        ctx.strokeStyle = '#ff00ff'; ctx.lineWidth = 3;
        s.path.forEach(function (p) { ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[1])); ctx.lineTo(X(p[2]), Y(p[3])); ctx.stroke(); });
        // Waypoints. When labels collide the active one wins, then one with a constraint, then the nearer one.
        const shown = s.waypoints.filter(function (w) { return w.dist <= s.rangeNm; });
        const rank = function (w) { return (w.active ? 0 : w.constraint ? 1000 : 2000) + w.dist; };
        const kept = [];
        shown.slice().sort(function (a, b) { return rank(a) - rank(b); }).forEach(function (w) {
            const half = ctx.measureText(w.name).width / 2 + 5;
            w.half = Math.max(half, w.constraint ? 32 : 0);
            w.labelled = !kept.some(function (k) { return Math.abs(X(k.dist) - X(w.dist)) < k.half + w.half; });
            if (w.labelled) kept.push(w);
        });
        ctx.textAlign = 'center';
        shown.forEach(function (w) {
            const x = X(w.dist);
            ctx.strokeStyle = w.labelled ? (w.active ? '#ff00ff' : '#b0b0b0') : '#5a5a5a'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(x, T + (w.labelled ? 14 : 0)); ctx.lineTo(x, H - B); ctx.stroke(); ctx.setLineDash([]);
            const c = w.constraint;
            if (!w.labelled) return;
            const lx = sdk.MathUtils.clamp(x, L + w.half, W - R - w.half);
            ctx.fillStyle = w.active ? '#ff00ff' : '#fff'; ctx.fillText(w.name, lx, T + 7);
            if (!c) return;
            const y = Y(c.altitude);
            if (y < T + 14 || y > H - B) return;
            ctx.fillStyle = '#00ffff'; ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 2;
            const label = String(Math.round(c.altitude)), hw = ctx.measureText(label).width / 2, ty = y + 12 > H - B - 8 ? y - 12 : y + 12;
            ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(lx - hw - 2, ty - 10, 2 * hw + 4, 20); ctx.restore();
            ctx.fillText(label, lx, ty); ctx.beginPath();
            // Bar below = at or above, bar above = at or below, both = at.
            if (c.type !== 'below') { ctx.moveTo(lx - hw, ty + 9); ctx.lineTo(lx + hw, ty + 9); }
            if (c.type !== 'above') { ctx.moveTo(lx - hw, ty - 9); ctx.lineTo(lx + hw, ty - 9); }
            ctx.stroke();
        });
        // Vertical track vector: 60 seconds ahead
        const x0 = X(0), y0 = Y(d.altitude);
        if (d.gs > 30) {
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(X(d.gs / 60), Y(d.altitude + d.vs)); ctx.stroke();
        }
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.beginPath();
        ctx.moveTo(x0 + 2, y0); ctx.lineTo(x0 - 20, y0 - 7); ctx.lineTo(x0 - 15, y0); ctx.lineTo(x0 - 20, y0 + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    function drawRings(ctx, proj, d) {
        ctx.clearRect(0, 0, MAP_W, MAP_H);
        const p = proj.project({ lat: d.lat, lon: d.lon }, new Float64Array(2));
        const pxPerNm = 1 / (proj.getProjectedResolution() * 3440.065);
        const ring = function (x, y, nm, color, dash, label) {
            const r = nm * pxPerNm;
            if (!(r > 8) || r > 6000) return;
            ctx.beginPath(); ctx.setLineDash([]); ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
            ctx.beginPath(); ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
            if (label && y - r > 66 && x > 40 && x < MAP_W - 40) {
                ctx.font = '14px Roboto-Bold'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                const w = ctx.measureText(label).width + 8;
                ctx.fillStyle = '#000'; ctx.fillRect(x - w / 2, y - r - 9, w, 18); ctx.fillStyle = color; ctx.fillText(label, x, y - r);
            }
        };
        if (d.fuel) {
            if (d.fuel.reserveNm === null) ring(p[0], p[1], d.fuel.totalNm, '#ffbf00', [], 'RESERVE');
            else {
                ring(p[0], p[1], d.fuel.totalNm, '#00ff00', []);
                const h = Math.floor(d.toReserveMin / 60), m = Math.floor(d.toReserveMin % 60);
                ring(p[0], p[1], d.fuel.reserveNm, '#00ff00', [10, 7], h + ':' + (m < 10 ? '0' : '') + m);
            }
        }
        if (d.glide) {
            const a = (d.glide.driftDeg * Math.PI / 180) + proj.getRotation(), k = d.glide.driftNm * pxPerNm;
            ring(p[0] + Math.sin(a) * k, p[1] - Math.cos(a) * k, d.glide.nm, '#00ffff', [4, 5], 'GLIDE');
        }
    }

    /** Legs from the active one onward, with distances in NM and altitudes in feet. */
    function readVsdLegs(fms, waypointNm) {
        const out = [];
        if (!fms || !fms.hasPrimaryFlightPlan()) return out;
        const plan = fms.getPrimaryFlightPlan();
        const vplan = fms.verticalPathCalculator ? fms.verticalPathCalculator.getVerticalFlightPlan(plan.planIndex === undefined ? 0 : plan.planIndex) : undefined;
        const R = sdk.AltitudeRestrictionType || {}, MISSED = sdk.LegDefinitionFlags ? sdk.LegDefinitionFlags.MissedApproach : 2;
        let end = waypointNm;
        for (let i = Math.max(plan.activeLateralLeg, 0); i < plan.length && out.length < 40; i++) {
            const leg = plan.tryGetLeg(i);
            if (!leg || (leg.flags & MISSED)) break;
            if (out.length) end += leg.calculated ? leg.calculated.distanceWithTransitions / 1852 : 0;
            const v = leg.verticalData;
            let constraint = null;
            if (v && v.altDesc !== R.Unused && v.altitude1 > 0) {
                constraint = { altitude: v.altitude1 / 0.3048, type: v.altDesc === R.AtOrAbove ? 'above' : v.altDesc === R.AtOrBelow ? 'below' : 'at' };
            }
            let vl;
            try { vl = vplan && vplan.length > i ? sdk.VNavUtils.getVerticalLegFromPlan(vplan, i) : undefined; } catch (e) {}
            const last = vplan ? vplan.lastDescentConstraintLegIndex : undefined;
            const inDescent = !!vl && last !== undefined && i <= last;
            out.push({ name: leg.name, end: end, constraint: constraint, fpa: inDescent ? vl.fpa : 0, altitude: inDescent ? vl.altitude / 0.3048 : 0,
                level: inDescent && vplan.firstDescentConstraintLegIndex !== undefined && i > vplan.firstDescentConstraintLegIndex });
        }
        return out;
    }

    function overlaySyncLayout() {
        const p = overlay.page;
        if (!p) return;
        p.vsdCanvas.style.display = overlay.vsd ? 'block' : 'none';
        p.root.classList.toggle('sr22t-vsd-on', overlay.vsd);
        if (overlay.menu) overlay.menu();
    }

    function updateOverlays(fms) {
        const p = overlay.page;
        if (!p || !p.component.isAwake) return;
        const n = overlay.nav, gs = simNum('GROUND VELOCITY', 'knots');
        const altitude = simNum('INDICATED ALTITUDE', 'feet');
        if (overlay.vsd && p.vsdCtx) {
            const range = p.component.mapRangeModule.nominalRange.get();
            const dest = n.destination === undefined || n.destination < 0 ? Infinity : n.destination;
            const d = { altitude: altitude, vs: simNum('VERTICAL SPEED', 'feet per minute'), gs: gs, selectedAltitude: simNum('AUTOPILOT ALTITUDE LOCK VAR:1', 'feet'),
                mapRangeNm: range.asUnit(sdk.UnitType.NMILE), vsdMode: overlay.vsdMode, xtk: n.xtk || 0, swath: dest < 5 ? 0.6 : dest < 30 ? 2 : 4,
                legs: readVsdLegs(fms, Math.max(n.waypoint || 0, 0)) };
            drawVsd(p.vsdCtx, MAP_W, VSD_H, d, buildVsdModel(d));
        }
        if (!p.ringCtx) return;
        const seq = simNum('L:SR20_GLIDE_SEQ', 'number');
        if (seq !== overlay.glideSeq) { overlay.glideSeq = seq; overlay.glideSeqAt = Date.now(); }
        const terrainRing = window.__sr22tPorted && simNum('L:SR20_GLIDE_VALID', 'number') === 1 && Date.now() - (overlay.glideSeqAt || 0) < 3000;
        if (!overlay.reserve && !overlay.glide) { if (p.ringsDrawn) p.ringCtx.clearRect(0, 0, MAP_W, MAP_H); p.ringsDrawn = false; return; }
        const gph = simNum('ENG FUEL FLOW GPH:1', 'gallons per hour') + simNum('L:SR22T_FF_EXTRA', 'number'), gal = simNum('L:WT1000_Fuel_GalRemaining', 'gallons');
        const onGround = simNum('SIM ON GROUND', 'bool') > 0;
        const tasRatio = Math.sqrt(Math.max(simNum('AMBIENT DENSITY', 'slugs per cubic feet') / 0.0023769, 0.2));
        drawRings(p.ringCtx, p.component.compiledMap.context.projection, {
            lat: simNum('PLANE LATITUDE', 'degrees'), lon: simNum('PLANE LONGITUDE', 'degrees'),
            fuel: overlay.reserve && !onGround ? fuelRing(gal, gph, gs, overlay.reserve) : null,
            toReserveMin: gph > 0 ? Math.max(gal / gph * 60 - overlay.reserve, 0) : 0,
            glide: overlay.glide && !onGround && !terrainRing ? glideRing(simNum('PLANE ALT ABOVE GROUND MINUS CG', 'feet'), GLIDE_KIAS / tasRatio, simNum('AMBIENT WIND VELOCITY', 'knots'), simNum('AMBIENT WIND DIRECTION', 'degrees')) : null
        });
        p.ringsDrawn = true;
    }

    function clearOverlays(say) {
        const p = overlay.page;
        if (!p) return;
        try {
            if (p.ringCtx) p.ringCtx.clearRect(0, 0, MAP_W, MAP_H);
            p.ringsDrawn = false;
            const c = p.vsdCtx;
            if (!c) return;
            c.clearRect(0, 0, MAP_W, VSD_H);
            if (!say) return;
            c.fillStyle = '#000'; c.fillRect(0, 0, MAP_W, VSD_H);
            c.fillStyle = '#ffff00'; c.font = '18px Roboto, sans-serif'; c.textAlign = 'center'; c.fillText('VERTICAL PROFILE NOT AVAILABLE', MAP_W / 2, VSD_H / 2);
        } catch (e) {}
    }

    /** Called for every component: finds the navigation map page and adds the overlays to it. */
    function attachMapOverlays(component) {
        const mod = window.g1000nximfd;
        if (!SR22T_CFG.mapOverlays || !isMfdContext || !mod || !mod.MFDNavMapPage || !(component instanceof mod.MFDNavMapPage)) return;
        const text = function (s) { return sdk.FSComponent.buildComponent('span', null, s); };
        const items = component.pageMenuItems;
        const at = items.findIndex(function (i) { return i.id === 'hide-vsd'; });
        const added = [
            { id: 'hide-vsd', renderContent: function () { return text(overlay.vsd ? 'Hide VSD' : 'Show VSD'); }, action: function () { overlaySave('vsd', !overlay.vsd); overlaySyncLayout(); } },
            { id: 'sr22t-fuel-ring', renderContent: function () { return text('Fuel Range (Reserve): ' + (overlay.reserve ? '0' + Math.floor(overlay.reserve / 60) + ':' + (overlay.reserve % 60 || '00') : 'Off')); },
                action: function () { overlaySave('reserve', RESERVES[(RESERVES.indexOf(overlay.reserve) + 1) % RESERVES.length]); } },
            { id: 'sr22t-glide-ring', renderContent: function () { return text('Glide Range: ' + (overlay.glide ? 'On' : 'Off')); }, action: function () {
                const ported = window.sr22tGlideSetting && window.sr22tGlideSetting();
                if (ported) ported.value = !ported.value; else overlaySave('glide', !overlay.glide);
            } }
        ];
        if (at >= 0) items.splice.apply(items, [at, 1].concat(added)); else items.push.apply(items, added);

        const orig = component.onAfterRender;
        component.onAfterRender = function () {
            const r = orig.apply(this, arguments);
            try {
                const root = component.viewContainerRef.instance;
                const canvas = function (cls, h) { const c = document.createElement('canvas'); c.className = cls; c.width = MAP_W; c.height = h; root.appendChild(c); return c; };
                const rings = canvas('sr22t-rings', MAP_H), vsd = canvas('sr22t-vsd', VSD_H);
                overlay.page = { component: component, root: root, vsdCanvas: vsd, vsdCtx: vsd.getContext('2d'), ringCtx: rings.getContext('2d') };
                overlaySyncLayout();
            } catch (e) { console.error('SR22T Custom: map overlays failed', e); }
            return r;
        };
        ['onViewOpened', 'onViewClosed'].forEach(function (name, i) {
            const o = component[name];
            component[name] = function () { component.isAwake = i === 0; return o.apply(this, arguments); };
        });
    }

    function installMapOverlays(binder) {
        if (!SR22T_CFG.mapOverlays || !isMfdContext || !binder || !binder.bus) return;
        overlay.vsd = persistReadRaw(OVERLAY_KEYS.vsd) === '1';
        const mode = persistReadRaw(OVERLAY_KEYS.vsdMode);
        overlay.vsdMode = ['Auto', 'FPL', 'TRK'].indexOf(mode) >= 0 ? mode : 'Auto';
        const reserve = persistReadRaw(OVERLAY_KEYS.reserve);
        overlay.reserve = reserve && RESERVES.indexOf(Number(reserve)) >= 0 ? Number(reserve) : 45;   // on until the pilot turns it off
        // Glide range is one setting, on Map Settings; the still-air circle here is only the stand-in without the Companion app.
        const ported = window.sr22tGlideSetting && window.sr22tGlideSetting();
        if (ported) ported.sub(function (v) { overlay.glide = !!v; }, true);
        else overlay.glide = persistReadRaw(OVERLAY_KEYS.glide) === '1';
        const style = document.createElement('style');
        style.textContent = '.sr22t-rings,.sr22t-vsd{position:absolute;left:0;pointer-events:none}.sr22t-rings{top:0}.sr22t-vsd{top:' + (MAP_H - VSD_H) + 'px}' +
            '.sr22t-vsd-on .map-indicator-group-bottom-left,.sr22t-vsd-on .map-indicator-group-bottom-right{bottom:' + VSD_H + 'px !important}';
        document.head.appendChild(style);
        const sub = binder.bus.getSubscriber();
        sub.on('lnavdata_waypoint_distance').handle(function (v) { overlay.nav.waypoint = v; });
        sub.on('lnavdata_destination_distance').handle(function (v) { overlay.nav.destination = v; });
        sub.on('lnavdata_xtk').handle(function (v) { overlay.nav.xtk = v; });
        // An old picture must never look like a current one: after an error both drawings are cleared, then tried again.
        let errors = 0, retryAt = 0;
        sub.on('simTime').atFrequency(4).handle(function () {
            if (Date.now() < retryAt) return;
            try { updateOverlays(binder.fms); errors = 0; } catch (e) {
                if (++errors === 1) console.error('SR22T Custom: map overlays failed', e);
                if (errors >= 4) retryAt = Date.now() + 5000;
                clearOverlays(errors >= 4);
            }
        });
    }

    /** Map Opt - Inset: the stock Off / VSD / VSD Auto softkeys exist but do nothing. */
    function wireVsdSoftkeys(menuSystem) {
        const menu = menuSystem.getMenu('inset-menu');
        if (!SR22T_CFG.mapOverlays || !menu) return;
        const MODES = ['Auto', 'FPL', 'TRK'];
        menu.addItem(0, 'Off', function () { overlaySave('vsd', false); overlaySyncLayout(); });
        menu.addItem(2, 'VSD', function () { overlaySave('vsd', !overlay.vsd); overlaySyncLayout(); }, overlay.vsd);
        menu.addItem(4, 'VSD ' + overlay.vsdMode, function () {
            overlaySave('vsdMode', MODES[(MODES.indexOf(overlay.vsdMode) + 1) % 3]);
            overlaySyncLayout();
        }, undefined, !overlay.vsd);
        overlay.menu = function () {
            menu.getItem(2).value.set(overlay.vsd);
            menu.getItem(4).label.set('VSD ' + overlay.vsdMode);
            menu.getItem(4).disabled.set(!overlay.vsd);
        };
        overlay.menu();
    }
