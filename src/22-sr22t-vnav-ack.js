    // ===== Module 22: VNAV descent acknowledgement =====
    // In ALT with VPTH armed more than 5 minutes before top of descent, the descent is captured only if acknowledged
    // within the last 5 minutes: turn ALT SEL, or press VNV. VPTH flashes for the last minute until then (190-02183-03 pp. 403-404).

    const ACK_WINDOW_S = 300;
    let vnavAckComputer = null;

    function vnavAckState(c) {
        return c.__sr22tAck || (c.__sr22tAck = { cur: null, prev: null, selAlt: NaN, armed: false, needed: false, bus: null });
    }

    function vnavAcknowledge(c) {
        const s = vnavAckState(c);
        let used = false;
        [s.cur, s.prev].forEach(function (t) {
            if (t && !t.acked && t.time <= ACK_WINDOW_S) { t.acked = true; used = true; }
        });
        return used;
    }

    function vnavAckUpdate(c) {
        const s = vnavAckState(c);
        const PM = sdk.VNavPathMode;
        const armed = c.pathMode.get() === PM.PathArmed;
        const tod = c.todBodDetails;
        const gs = Number(c.currentGroundSpeed) || 0;
        const valid = armed && tod && tod.todLegIndex >= 0 && tod.todConstraintIndex >= 0 && tod.distanceFromTod > 0 && gs > 30;

        if (valid) {
            const time = tod.distanceFromTod / 1852 / gs * 3600;
            if (!s.cur || s.cur.id !== tod.todConstraintIndex || !s.armed) {
                if (s.cur && s.cur.id !== tod.todConstraintIndex) s.prev = s.cur;
                // Arming inside the window counts as the acknowledgement, also when the autopilot arms VPTH again after a level-off.
                // A different descent while VPTH stays armed needs its own; only the same descent under a new number keeps it.
                const old = s.cur, same = s.armed && old && old.acked && old.time > 5 && Math.abs(old.time - time) < 20;
                s.cur = { id: tod.todConstraintIndex, time: time, acked: !!same || (!s.armed && time <= ACK_WINDOW_S), minute: false, at: Date.now() };
            }
            s.cur.time = time;
            s.cur.at = Date.now();
            if (time <= 60 && !s.cur.minute) {
                s.cur.minute = true;
                c.bus.getPublisher().pub('sr22t_tod_minute', tod.todConstraintIndex, true, false);
            }
        } else if (!armed) {
            s.cur = s.prev = null;
        }
        s.armed = armed;

        const sel = c.apValues.selectedAltitude.get();
        if (isFinite(s.selAlt) && Math.abs(sel - s.selAlt) >= 1) vnavAcknowledge(c);
        s.selAlt = sel;

        const needed = !!(valid && s.cur && !s.cur.acked && s.cur.time <= 60 && c.apValues.verticalActive.get() === sdk.APVerticalModes.ALT);
        if (needed !== s.needed) {
            s.needed = needed;
            c.bus.getPublisher().pub('sr22t_vnav_ack_needed', needed, true, true);
        }
    }

    function vnavMayCapture(c) {
        if (c.pathMode.get() === sdk.VNavPathMode.PathActive || c.apValues.verticalActive.get() !== sdk.APVerticalModes.ALT) return true;
        const s = vnavAckState(c);
        // The next TOD can already be showing at the moment of capture, so use whichever was closest and recent.
        const near = [s.cur, s.prev].filter(function (t) { return t && t.time <= 90 && Date.now() - t.at < 120000; });
        if (near.length === 0) return true; // no known TOD: behave as stock
        near.sort(function (a, b) { return a.time - b.time; });
        return near[0].acked;
    }

    function installVnavAcknowledge() {
        const gs = window.garminsdk;
        const proto = gs && gs.GarminVNavComputer && gs.GarminVNavComputer.prototype;
        if (!SR22T_CFG.vnavDescentAcknowledge || !isMfdContext || !proto || proto.__sr22tAckPatched
            || typeof proto.activatePath !== 'function' || typeof proto.update !== 'function' || !sdk.VNavPathMode) return;
        proto.__sr22tAckPatched = true;

        const origUpdate = proto.update;
        proto.update = function () {
            vnavAckComputer = this;
            try { vnavAckUpdate(this); } catch (e) {}
            return origUpdate.apply(this, arguments);
        };
        const origActivate = proto.activatePath;
        proto.activatePath = function () {
            let ok = true;
            try { ok = vnavMayCapture(this); } catch (e) {}
            return ok ? origActivate.apply(this, arguments) : undefined;
        };

        // VNV inside the window acknowledges instead of switching VNAV off. The Cncl VNV softkey does the same (wireCnclVnv).
        const smProto = gs.GarminAPStateManager && gs.GarminAPStateManager.prototype;
        if (smProto && typeof smProto.toggleVnav === 'function') {
            const origToggle = smProto.toggleVnav;
            smProto.toggleVnav = function () {
                const c = vnavAckComputer;
                try {
                    if (c && c.pathMode.get() === sdk.VNavPathMode.PathArmed && c.apValues.verticalActive.get() === sdk.APVerticalModes.ALT && vnavAcknowledge(c)) return undefined;
                } catch (e) {}
                return origToggle.apply(this, arguments);
            };
        }
    }

    /** Cncl VNV on the flight plan page acknowledges too, like the VNV key. Idea from the SR20 Realism Mod. */
    function wireCnclVnv(menuSystem) {
        const menu = SR22T_CFG.vnavDescentAcknowledge && menuSystem.getMenu('fpln-menu'), item = menu && menu.getItem && menu.getItem(6);
        if (!item || typeof item.handler !== 'function' || item.__sr22tAck || !/VNV/.test(String(item.label && item.label.get ? item.label.get() : item.label))) return;
        item.__sr22tAck = true;
        const orig = item.handler;
        item.handler = function () {
            const c = vnavAckComputer;
            try {
                if (c && c.pathMode.get() === sdk.VNavPathMode.PathArmed && c.apValues.verticalActive.get() === sdk.APVerticalModes.ALT && vnavAcknowledge(c)) return undefined;
            } catch (e) {}
            return orig.apply(this, arguments);
        };
    }
