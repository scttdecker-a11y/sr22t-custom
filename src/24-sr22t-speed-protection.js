    // ===== Module 24: Autopilot underspeed (USP) and overspeed protection =====
    // Sources: GFC 700 supplements 13772-135 Rev 04 (SR22T, Perspective) and 11934-S57 Rev 2 pp. 27-29 (SR20, Perspective+), which
    // agree on USP modes, speeds and recovery, and the Perspective+ Pilot's Guide
    // 190-02183-01 Rev A, pp. 451-454 (annunciations, overspeed modes). The supplement and the guide disagree on
    // FLC/IAS; the supplement is airplane-specific, so FLC holds MINSPD here. The guide gives no overspeed trigger
    // speed, so the airplane's 185 KIAS / Mach .42 autopilot limit is used.

    const AP_MAX_KIAS = 185;
    const AP_MAX_MACH = 0.42;
    let sr22tAutopilot = null;   // set from the running autopilot, used by the automatic descent

    const simNum = function (name, unit) { return Number(SimVar.GetSimVarValue(name, unit)) || 0; };

    /** Pitch (positive = nose down) that brings the airplane to a target speed. Same control law as the stock FLC mode. */
    function createSpeedHold(apValues) {
        const item = function (n) { return apValues.dataProvider.getItem(n); };
        const ias = item('ias'), pitch = item('pitch'), aoa = item('aoa'), accel = item('inertial_acceleration_body_z');
        const filter = new sdk.ExpSmoother(2.5);
        let last;
        return function (target, time) {
            const want = sdk.MathUtils.clamp((target - ias.getActualValue()) / 5, -2, 2);           // knots per second
            const err = accel.getActualValue() * 1.943844 - want;
            const path = -pitch.getActualValue() - aoa.getActualValue() + 2 * err;
            const dt = last === undefined ? 0 : (time - last) / 1000;
            const reset = last === undefined || dt < 0 || dt > 2;
            last = time;
            return -((reset ? filter.reset(path) : filter.next(path, dt)) + aoa.getActualValue());
        };
    }

    function createSpeedProtection(driver, bus) {
        const ap = driver.apValues;
        const M = sdk.APVerticalModes;
        const ALTITUDE_CRITICAL = [M.ALT, M.GS, M.GP, M.TO, M.GA];
        const OVERSPEED_MODES = [M.PITCH, M.VS, M.FLC, M.PATH, M.CAP, M.FPA, M.LEVEL];
        const lowHold = createSpeedHold(ap);
        const highHold = createSpeedHold(ap);
        const pub = bus.getPublisher();
        const s = { usp: 0, osp: false, target: 0, cleared: false, exitTime: 0, last: undefined };

        const publish = function (usp, osp) {
            if (usp !== s.usp) { s.usp = usp; pub.pub('sr22t_usp', usp, true, true); }
            if (osp !== s.osp) { s.osp = osp; pub.pub('sr22t_osp', osp, true, true); }
        };

        return {
            state: s,
            levelWings: function () { return s.usp === 2; },
            reset: function () { s.last = undefined; publish(0, false); },
            /** cmd: commanded pitch, positive = nose down. Returns the limited command. */
            limit: function (cmd) {
                const time = ap.activeSimDuration.get();
                const dt = s.last === undefined ? 0 : Math.min(Math.max(time - s.last, 0), 1000) / 1000;
                s.last = time;
                if (simNum('SIM ON GROUND', 'bool') > 0) { publish(0, false); return cmd; }
                const mode = ap.verticalActive.get();
                const ias = ap.dataProvider.getItem('ias').getActualValue();
                let out = cmd;

                const mach = simNum('AIRSPEED MACH', 'mach');
                const maxSpeed = Math.min(AP_MAX_KIAS, mach > 0.1 ? ias * AP_MAX_MACH / mach : AP_MAX_KIAS);
                const high = highHold(maxSpeed, time);
                let osp = false;
                if (SR22T_CFG.overspeedProtection && OVERSPEED_MODES.indexOf(mode) >= 0 && ias > maxSpeed - 10) {
                    out = Math.min(out, high);
                    osp = cmd > high + (s.osp ? 0.1 : 0.5) && ias > maxSpeed - 3;
                }

                const stall = stallWarning();
                const minSpd = minSpdLimits(simNum('FLAPS HANDLE INDEX', 'number'), simNum('STRUCTURAL DEICE SWITCH', 'bool') > 0)[0];
                const critical = ALTITUDE_CRITICAL.indexOf(mode) >= 0;
                let usp = 0;
                if (!SR22T_CFG.underspeedProtection || !ap.apMasterOn.get() || mode === M.NONE) {
                    lowHold(minSpd, time);
                } else if (critical) {
                    // Nothing happens until the stall warning. Then: wings level, trade altitude for airspeed at 1 kt per
                    // second until the warning stops, add 2 kt, and hold that until the original mode can be flown.
                    if (s.usp !== 2 && stall) { s.target = ias; s.cleared = false; s.exitTime = 0; usp = 2; }
                    else usp = s.usp === 2 ? 2 : 0;
                    if (usp === 2) {
                        if (stall) { if (s.cleared) s.target = Math.max(s.target, ias); s.cleared = false; s.target += dt; }
                        else if (!s.cleared) { s.cleared = true; s.target += 2; }
                    }
                    const low = lowHold(usp === 2 ? s.target : ias, time);
                    if (usp === 2) {
                        out = Math.max(out, low);
                        s.exitTime = !stall && cmd > low + 0.3 ? s.exitTime + dt : 0;
                        if (s.exitTime >= 2) usp = 0;
                    }
                } else {
                    const low = lowHold(minSpd, time);
                    if (ias < minSpd + 10) {
                        out = Math.max(out, low);
                        if (cmd < low - (s.usp === 1 ? 0.1 : 0.5) && ias < minSpd + 3) usp = 1;
                    }
                }
                publish(usp, osp);
                return out;
            }
        };
    }

    function installSpeedProtection(binder) {
        const D = sdk.AutopilotDriver && sdk.AutopilotDriver.prototype;
        const A = sdk.Autopilot && sdk.Autopilot.prototype;
        if (!isMfdContext || !binder || !binder.bus || !D || !A || !sdk.ExpSmoother || A._sr22tSpeedProt) return;
        A._sr22tSpeedProt = true;

        const apUpdate = A.update;
        A.update = function () { sr22tAutopilot = this; return apUpdate.apply(this, arguments); };
        if (!SR22T_CFG.underspeedProtection && !SR22T_CFG.overspeedProtection) return;

        const stock = { update: D.update, drivePitch: D.drivePitch, setPitch: D.setPitch, driveBank: D.driveBank, setBank: D.setBank };
        const get = function (driver) {
            let c = driver._sr22tProt;
            if (!c) {
                c = driver._sr22tProt = { prot: createSpeedProtection(driver, binder.bus), driven: false, managed: false, ref: undefined, failed: false };
                // Modes like PIT set their pitch once and then stay silent, so remember that reference per mode.
                driver.apValues.verticalActive.sub(function () { c.managed = false; c.ref = undefined; });
            }
            return c;
        };
        const guard = function (driver, fn, fallback) {
            let c = driver._sr22tProt;
            if (c && c.failed) return fallback();
            try { c = get(driver); return fn(c); } catch (e) {
                if (c) c.failed = true; else driver._sr22tProt = { failed: true };   // never leave the autopilot without a pitch command
                console.error('SR22T Custom: speed protection stopped', e);
                return fallback();
            }
        };
        const finite = function (v, otherwise) { return isFinite(v) ? v : otherwise; };
        const commandedPitch = function () { return simNum('AUTOPILOT PITCH HOLD REF', 'degrees'); };

        D.update = function () {
            stock.update.apply(this, arguments);
            const self = this;
            guard(this, function (c) {
                const idle = self.apValues.verticalActive.get() === sdk.APVerticalModes.NONE;
                if (idle) { c.managed = false; c.ref = undefined; c.prot.reset(); }
                else if (!c.driven && c.ref !== undefined) {
                    const out = finite(c.prot.limit(c.ref), c.ref);
                    if (Math.abs(out - c.ref) > 0.05) {
                        c.managed = true;
                        stock.drivePitch.call(self, out);
                    } else if (c.managed) {
                        stock.drivePitch.call(self, c.ref);
                        if (Math.abs(commandedPitch() - c.ref) < 0.05) { stock.setPitch.call(self, c.ref); c.managed = false; }
                    }
                }
                c.driven = false;
            }, function () {});
        };
        D.drivePitch = function (pitch, adjustAoa, adjustWind, rate, maxDown, maxUp) {
            const self = this, args = arguments;
            return guard(this, function (c) {
                c.driven = true;
                c.managed = false;
                const down = maxDown === undefined ? self.apValues.maxNoseDownPitchAngle.get() : maxDown;
                const up = maxUp === undefined ? self.apValues.maxNoseUpPitchAngle.get() : maxUp;
                const cmd = sdk.MathUtils.clamp(self.getAdjustedPitch(pitch, adjustAoa, adjustWind), -up, down);
                if (!isFinite(cmd)) return stock.drivePitch.apply(self, args);
                const out = finite(c.prot.limit(cmd), cmd);
                return out === cmd ? stock.drivePitch.apply(self, args) : stock.drivePitch.call(self, out, false, false, rate, maxDown, maxUp);
            }, function () { return stock.drivePitch.apply(self, args); });
        };
        D.setPitch = function (pitch) {
            const self = this, args = arguments;
            return guard(this, function (c) {
                if (c.managed) {
                    // While limiting, the stock PIT mode echoes our own output back. Only a real wheel turn moves the reference.
                    const delta = pitch - commandedPitch();
                    if (Math.abs(delta) >= 0.4) c.ref = sdk.MathUtils.clamp(c.ref + delta, -20, 15);
                    return undefined;
                }
                c.ref = pitch;
                return stock.setPitch.apply(self, args);
            }, function () { return stock.setPitch.apply(self, args); });
        };
        const bank = function (name) {
            D[name] = function (value) {
                const c = this._sr22tProt;
                if (c && !c.failed && c.prot.levelWings()) return stock.driveBank.call(this, 0);
                return stock[name].apply(this, arguments);
            };
        };
        bank('driveBank');
        bank('setBank');
    }
