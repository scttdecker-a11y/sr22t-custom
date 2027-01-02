    // ===== Module 46: Takeoff and go-around modes =====
    // GFC 700 supplement for Perspective+ (11934-S57 Rev 2, p. 22, software 2647.N1 or later):
    // - on the ground with TO active, HDG or NAV and FLC can be armed; they become active at 400 ft AGL
    // - the NOSE UP/DN wheel in TO or GA returns to pitch hold. Other GFC 700 guides say pitch and roll hold, so both change here.
    // Stock selects HDG, NAV and FLC at once on the ground, and in TO or GA the wheel moves the bars but leaves the mode showing.
    const TO_ARM_AGL_FT = 400;
    const TO_PITCH_DEG = 7;     // Cirrus Flight Operations Manual, normal takeoff: about 7 degrees; stock 10
    const GA_PITCH_DEG = 7;     // SR20 Realism Mod, citing Pilot's Guide 190-02183-03 table 7-5; stock 7.5

    // installGoAround is adapted from "SR20 Realism Mod" v1.0.1 by wazooda (Sr20GoAround), CC BY-NC 4.0, non-commercial use only,
    // https://github.com/wazooda/SR20-Realism-Mod. In the airplane the pilot presses NAV after the go-around button; stock presses
    // it by itself, which takes GA off the roll side. The missed approach and the CDI change to GPS stay as in stock.
    function installGoAround(proto) {
        const GA = sdk.APVerticalModes.GA;
        const orig = proto.togaPressed;
        if (typeof orig === 'function') {
            /** Approach mode left on would make the first NAV press only cancel the approach. */
            const clearApproach = function (ap) {
                try {
                    if (ap.apValues.verticalActive.get() === GA && ap.isApproachModeOn && ap.isApproachModeOn.get()
                        && typeof ap.deactivateApproachMode === 'function') ap.deactivateApproachMode(true);
                } catch (e) {}
            };
            proto.togaPressed = function () {
                const ap = this, ga = this.verticalModes && this.verticalModes.get(GA);
                if (ga && !ga.__sr22tPitch) { ga.targetPitchAngleFunc = function () { return GA_PITCH_DEG; }; ga.__sr22tPitch = true; }
                const res = orig.apply(this, arguments);
                clearApproach(ap);
                setTimeout(function () { clearApproach(ap); }, 500);     // the GA mode can come on at the next update
                return res;
            };
        }
        const manager = window.garminsdk && window.garminsdk.GarminGoAroundManager && window.garminsdk.GarminGoAroundManager.prototype;
        if (manager && typeof manager.onGpsNavSourceSelected === 'function') {
            const stock = manager.onGpsNavSourceSelected;
            manager.onGpsNavSourceSelected = function () {
                try {
                    const fms = this.fms.get();
                    if (fms.canMissedApproachActivate()) fms.activateMissedApproach();
                    else if (canMissEarly(fms)) fms.publisher.pub(fms.lnavControlTopicMap.activate_missed_approach, true, true, true);
                } catch (e) {
                    console.error('SR22T Custom: go-around is back to stock', e);
                    manager.onGpsNavSourceSelected = stock;
                    return stock.apply(this, arguments);
                }
            };
        }
    }

    /**
     * The go-around button before the final approach fix. Stock starts the missed approach only from the FAF on. In the airplane a
     * loaded approach is enough (190-02183-03 p. 389), and waypoints then run on along the approach into the missed (p. 260).
     * Only this button does it; "Activate Missed Approach" on the PROC page keeps the stock rule. The active leg must be in the approach.
     */
    function canMissEarly(fms) {
        if (!SR22T_CFG.earlyMissedApproach || !fms.publisher || !fms.lnavControlTopicMap || !fms.lnavControlTopicMap.activate_missed_approach) return false;
        if (fms.activateMaprState && fms.activateMaprState.get()) return false;
        const DTO = window.garminsdk.DirectToState;
        if (DTO && fms.getDirectToState() === DTO.TORANDOM) return false;
        const plan = fms.hasPrimaryFlightPlan() && fms.getPrimaryFlightPlan();
        if (!plan || fms.cdiSource.type !== sdk.NavSourceType.Gps || plan.segmentCount <= 0 || plan.activeLateralLeg >= plan.length - 1) return false;
        const at = plan.getSegmentIndex(plan.activeLateralLeg), segment = at > 0 && plan.getSegment(at);
        if (!segment || segment.segmentType !== sdk.FlightPlanSegmentType.Approach || !segment.legs.length) return false;
        return sdk.BitFlags.isAll(segment.legs[segment.legs.length - 1].flags, sdk.LegDefinitionFlags.MissedApproach);
    }

    function installTogaModes(proto) {
        const LAT = sdk.APLateralModes, VERT = sdk.APVerticalModes;
        const agl = function () { return simNum('PLANE ALT ABOVE GROUND MINUS CG', 'feet'); };
        const isToGa = function (v, modes) { return v === modes.TO || v === modes.GA; };

        installGoAround(proto);

        // Two signals for one press (a button assigned twice, or a bouncing switch) must not switch TO or GA straight off again.
        const origToga = proto.togaPressed;
        if (typeof origToga === 'function') {
            proto.togaPressed = function () {
                const now = Date.now();
                if (now - this.__sr22tTogaMs < 500) return undefined;
                this.__sr22tTogaMs = now;
                return origToga.apply(this, arguments);
            };
        }

        /** Wraps one autopilot, whatever class it is, the first time it updates. */
        const setUp = function (ap) {
            const arm = ap.__sr22tToArm = { lat: LAT.NONE, vert: VERT.NONE };
            const to = ap.verticalModes && ap.verticalModes.get(VERT.TO);
            if (to) to.targetPitchAngleFunc = function () { return TO_PITCH_DEG; };
            const lateral = ap.lateralPressed, vertical = ap.verticalPressed;
            const latActive = function () { return ap.apValues.lateralActive.get(); };
            const vertActive = function () { return ap.apValues.verticalActive.get(); };
            const grounded = function () { return !!Simplane.getIsGrounded(); };
            /** Arms, or disarms on a second press. */
            const toggle = function (current, mode, none, set) {
                if (set === false) return current === mode ? none : current;
                return set === undefined && current === mode ? none : mode;
            };

            ap.lateralPressed = function (data) {
                if (data && data.set === false && arm.lat !== LAT.NONE && data.mode === arm.lat) { arm.lat = LAT.NONE; return undefined; }   // off means off, in the air too
                if (data && (data.mode === LAT.HEADING || data.mode === LAT.NAV) && latActive() === LAT.TO && grounded()) {
                    arm.lat = toggle(arm.lat, data.mode, LAT.NONE, data.set);
                    return undefined;
                }
                if (data && data.set !== false) arm.lat = LAT.NONE;      // chosen by hand after takeoff
                return lateral.apply(this, arguments);
            };
            ap.verticalPressed = function (data) {
                if (data && data.set === false && arm.vert !== VERT.NONE && data.mode === arm.vert) { arm.vert = VERT.NONE; return undefined; }
                if (data && data.mode === VERT.FLC && vertActive() === VERT.TO && grounded()) {
                    arm.vert = toggle(arm.vert, data.mode, VERT.NONE, data.set);
                    return undefined;
                }
                if (data && data.set !== false) arm.vert = VERT.NONE;
                return vertical.apply(this, arguments);
            };

            // Show the armed modes in white. The autopilot's own armed mode stays empty, so nothing can capture on the runway.
            const data = ap.fmaData;
            if (data && typeof data.set === 'function') {
                const set = data.set;
                data.set = function (key, value) {
                    if (key === 'lateralArmed' && arm.lat !== LAT.NONE && value === LAT.NONE) {
                        const src = ap.apValues.cdiSource && ap.apValues.cdiSource.get();
                        value = arm.lat !== LAT.NAV ? arm.lat
                            : src && src.type === sdk.NavSourceType.Gps ? LAT.GPSS
                                : src && ap.apValues['nav' + src.index + 'HasGs'] && ap.apValues['nav' + src.index + 'HasGs'].get() ? LAT.LOC : LAT.VOR;
                    } else if (key === 'verticalApproachArmed' && arm.vert !== VERT.NONE && value === VERT.NONE) {
                        value = arm.vert;
                    }
                    return set.call(this, key, value);
                };
            }

            // Pitch wheel. The stock pitch director has already moved the bars; going to PIT captures the present pitch.
            if (ap.bus && ap.bus.getSubscriber) {
                ap.bus.getSubscriber().on('key_intercept').handle(function (k) {
                    if (!k || (k.key !== 'AP_PITCH_REF_INC_UP' && k.key !== 'AP_PITCH_REF_INC_DN') || !isToGa(vertActive(), VERT)) return;
                    ap.verticalPressed({ mode: VERT.PITCH, set: true });
                    if (isToGa(latActive(), LAT)) ap.lateralPressed({ mode: LAT.ROLL, set: true });
                });
            }

            ap.__sr22tToTick = function () {
                if (arm.lat === LAT.NONE && arm.vert === VERT.NONE) return;
                if (latActive() !== LAT.TO) arm.lat = LAT.NONE;           // TO cancelled, or another mode is flying
                if (vertActive() !== VERT.TO) arm.vert = VERT.NONE;
                if (grounded() || !(agl() >= TO_ARM_AGL_FT)) return;
                const l = arm.lat, v = arm.vert;
                arm.lat = LAT.NONE; arm.vert = VERT.NONE;
                if (l !== LAT.NONE) ap.lateralPressed({ mode: l, set: true });
                if (v !== VERT.NONE) ap.verticalPressed({ mode: v, set: true });
            };
        };

        const origUpdate = proto.update;
        proto.update = function () {
            if (this.autopilotInitialized) {
                try {
                    if (!this.__sr22tToArm) setUp(this);
                    if (this.__sr22tToTick) this.__sr22tToTick();
                } catch (e) { this.__sr22tToArm = this.__sr22tToArm || {}; }
            }
            return origUpdate.apply(this, arguments);
        };
    }

    /** The stock mode bar has no text for an armed FLC. */
    function installTakeoffArmDisplay() {
        const pfd = window.g1000nxipfd;
        const proto = SR22T_CFG.togaModes && pfd && pfd.Fma && pfd.Fma.prototype;
        if (!proto || typeof proto.getVerticalApproachArmedString !== 'function') return;
        const orig = proto.getVerticalApproachArmedString;
        proto.getVerticalApproachArmedString = function (v) {
            return v === sdk.APVerticalModes.FLC ? 'FLC' : orig.apply(this, arguments);
        };
    }
