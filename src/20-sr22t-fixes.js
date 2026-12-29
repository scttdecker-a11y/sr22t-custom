    // ===== Module 20: SR22T-specific fixes =====

    /**
     * TO/GA and LVL. The Autopilot instance lives on the MFD; patching the shared base prototype reaches it
     * whether it was built before or after this plugin loaded.
     */
    function installSr22tAutopilotFixes() {
        const proto = sdk.Autopilot && sdk.Autopilot.prototype;
        if (!proto || proto.__sr22tCustomPatched) return;
        proto.__sr22tCustomPatched = true;

        const LAT = sdk.APLateralModes;
        const VERT = sdk.APVerticalModes;
        const ARMED = sdk.DirectorState.Armed;

        if (SR22T_CFG.goAroundKeepsAutopilot && typeof proto.togaPressed === 'function') {
            const origToga = proto.togaPressed;
            proto.togaPressed = function () {
                // Stock: `if (config.deactivateAutopilotOnGa !== false) K:AUTOPILOT_OFF`
                if (this.config) this.config.deactivateAutopilotOnGa = false;
                return origToga.apply(this, arguments);
            };
        }

        if (SR22T_CFG.togaModes) installTogaModes(proto);

        if (SR22T_CFG.lvlKeyEngagesAutopilot && typeof proto.lateralPressed === 'function' && typeof proto.verticalPressed === 'function') {
            const origLateral = proto.lateralPressed;
            const origVertical = proto.verticalPressed;

            proto.lateralPressed = function (data) {
                const isLvl = !!data && data.mode === LAT.LEVEL && data.set !== false;
                const wasActive = isLvl && this.apValues.lateralActive.get() === LAT.LEVEL;
                if (isLvl && !wasActive && !Simplane.getIsGrounded() && this.isApproachModeOn && this.isApproachModeOn.get()
                    && typeof this.deactivateApproachMode === 'function') {
                    this.deactivateApproachMode(false);
                }
                const res = origLateral.apply(this, arguments);
                if (!isLvl || wasActive || Simplane.getIsGrounded()) return res;
                // GFC 700 supplement: LVL will not engage while the stall warning is active.
                if (SimVar.GetSimVarValue('STALL WARNING', 'bool')) {
                    this.deactivateArmedOrActiveLateralMode(LAT.LEVEL);
                    return res;
                }

                const lvl = this.lateralModes.get(LAT.LEVEL);
                if (!lvl || lvl.state === sdk.DirectorState.Inactive) return res;

                // Clear armed modes, other than LVL itself.
                this.lateralModes.forEach(function (d) { if (d !== lvl && d.state === ARMED) d.deactivate(); });
                this.verticalModes.forEach(function (d) { if (d.state === ARMED) d.deactivate(); });
                this.apValues.lateralArmed.set(LAT.NONE);
                this.apValues.verticalArmed.set(VERT.NONE);
                if (typeof this.setVerticalApproachArmed === 'function') this.setVerticalApproachArmed(VERT.NONE);
                else this.verticalApproachArmed = VERT.NONE;

                this.__sr22tLvlMs = Date.now();
                origVertical.call(this, { mode: VERT.LEVEL, set: true });
                if (!this.stateManager.apMasterOn.get()) {
                    SimVar.SetSimVarValue('K:AUTOPILOT_ON', 'number', 0);
                }
                return res;
            };

            proto.verticalPressed = function (data) {
                // If the panel also sends a pitch-leveler toggle for the same key press, it must not undo LVL.
                if (data && data.mode === VERT.LEVEL && data.set === undefined && Date.now() - (this.__sr22tLvlMs || 0) < 300) {
                    return undefined;
                }
                return origVertical.apply(this, arguments);
            };
        }
    }

    /**
     * Stabilized-approach annunciations. In the stock component any alert that clears hides whichever alert is
     * showing, COURSE can show on the ground, and GLIDEPATH/GLIDESLOPE can stay latched after a source change.
     */
    function patchStabilizedApproach(c) {
        if (!SR22T_CFG.stabilizedApproachFix || !c || c.__sr22tCustomPatched
            || !Array.isArray(c.annunicationTexts) || typeof c.updateAnnunciationPriority !== 'function'
            || !c.rootCssClass || !c.annunciationText || !c.isApproachActive || !c.isMissedApproach) {
            return;
        }
        c.__sr22tCustomPatched = true;

        const NONE = 0, WARNING = 2;
        // Tie-break order, by stock AnnunicationTypes index: course, glidepath, glideslope, flaps, tailwind, crosswind, baro
        const ORDER = [3, 5, 6, 2, 4, 1, 0];
        const active = c.annunicationTexts.map(function () { return NONE; });
        let shown = -1;

        const show = function () {
            let best = -1;
            ORDER.forEach(function (t) {
                if (active[t] !== NONE && (best < 0 || active[t] > active[best])) best = t;
            });
            // Do not swap between alerts of equal priority.
            if (best >= 0 && shown >= 0 && active[shown] === active[best]) best = shown;
            shown = best;
            if (best < 0) {
                c.rootCssClass.add('hidden');
                c.rootCssClass.delete('stab-appr-alert');
                c.rootCssClass.delete('stab-appr-warning');
                return;
            }
            const warn = active[best] === WARNING;
            c.annunciationText.set(c.annunicationTexts[best]);
            c.rootCssClass.delete(warn ? 'stab-appr-alert' : 'stab-appr-warning');
            c.rootCssClass.add(warn ? 'stab-appr-warning' : 'stab-appr-alert');
            c.rootCssClass.delete('hidden');
        };

        c.updateAnnunciationPriority = function (type, prio) {
            active[type] = (c.isApproachActive.get() && !c.isMissedApproach.get()) ? prio : NONE;
            show();
        };

        const PRIORITY_SUBJECTS = ['baroAnnunciationPriority', 'crossWindAnnunciationPriority', 'flapsAnnunciationPriority',
            'courseAnnunciationPriority', 'tailWindAnnunciationPriority', 'glidepathAnnunciationPriority', 'glideslopeAnnunciationPriority'];
        c.clearAnnunciation = function () {
            // Stock calls this when the approach ends. Reset every source so a later approach starts clean.
            PRIORITY_SUBJECTS.forEach(function (k) { if (c[k]) c[k].set(NONE); });
            active.fill(NONE);
            show();
        };

        const origGlide = c.updateGlidepathAnnunciations;
        if (typeof origGlide === 'function') {
            c.updateGlidepathAnnunciations = async function (source) {
                const garmin = window.garminsdk || {};
                const vnavNone = garmin.VNavDisplayMode ? garmin.VNavDisplayMode.NONE : 0;
                const gpNone = garmin.GPDisplayMode ? garmin.GPDisplayMode.NONE : 0;
                const nic = c.props.navIndicatorController;
                const inhibited = c.gearOnGround.get() || c.altitudeAboveGround.get() < 200 || nic.vnavDisplayMode.get() !== vnavNone;
                const onGs = source.source.type === sdk.NavSourceType.Nav && source.hasGlideslope && source.gsDeviation !== null;
                if (inhibited || !onGs) c.glideslopeAnnunciationPriority.set(NONE);
                if (inhibited || onGs || nic.gpDisplayMode.get() === gpNone) c.glidepathAnnunciationPriority.set(NONE);
                if (!inhibited) await origGlide.call(c, source);
            };
        }

        const origCourse = c.updateCourseAnnunciations;
        if (typeof origCourse === 'function') {
            c.updateCourseAnnunciations = async function (source) {
                if (c.gearOnGround.get() || source.toFrom === null || source.deviation === null) {
                    c.courseAnnunciationPriority.set(NONE);
                    return;
                }
                await origCourse.call(c, source);
            };
        }

        show();
    }

    /** The added MFD pages ship with a disabled Checklist softkey. Point it at the SR22T checklist page. */
    function wireSr22tChecklistSoftkey(menuSystem) {
        const root = menuSystem.getMenu('navmap-root');
        const rootItem = root && root.getItem(11);
        if (!rootItem || typeof rootItem.handler !== 'function') return;
        ['wpt-airport-info-menu', 'wt-fpl-catalog-menu', 'wt-user-wpt-menu', 'wt-gps-status-menu', 'wt-system-status-menu'].forEach(function (name) {
            const menu = menuSystem.getMenu(name);
            if (menu) menu.addItem(11, 'Checklist', rootItem.handler);
        });
    }
