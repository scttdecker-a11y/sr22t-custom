    // ===== Module 28: PFD annunciations for speed protection, automatic descent and LOW ALT =====

    const LOW_ALT_MARGIN_FT = 164;   // Perspective+ Pilot's Guide p. 87

    /** Altitude (feet) of the final approach fix while the airplane is flying to it, otherwise null. */
    function activeFafAltitude(fms) {
        if (!fms || !fms.hasPrimaryFlightPlan()) return null;
        const plan = fms.getPrimaryFlightPlan();
        if (!(plan.length > 0) || plan.activeLateralLeg < 0) return null;
        const leg = plan.tryGetLeg(plan.activeLateralLeg);
        const flags = sdk.FixTypeFlags ? sdk.FixTypeFlags.FAF : 8;
        const v = leg && leg.verticalData;
        return leg && leg.leg && (leg.leg.fixTypeFlags & flags) && v && v.altDesc && v.altitude1 > 0 ? v.altitude1 / 0.3048 : null;
    }

    function installPfdAnnunciations(binder) {
        if (!isPfdContext || !binder || !binder.bus) return;
        const bus = binder.bus;
        const style = document.createElement('style');
        style.textContent = '#sr22t-maxspd{left:155px;top:84px;width:88px;background:#1a1d21;color:#ffff00}' +
            '#sr22t-lowalt{left:700px;top:84px;width:96px;background:#ffb900;color:#000}' +
            '#sr22t-maxspd.on,#sr22t-lowalt.on{display:block}#sr22t-maxspd.on{animation:sr22t-flash 1s step-end infinite}#sr22t-lowalt.on{animation:sr22t-flash 1s step-end 6}' +
            '.sr22t-usp .activeVerticalMode,.sr22t-usp .activeVerticalMode span,.sr22t-usp2 .lateral-active-mode,.sr22t-usp2 .lateral-active-mode span{color:#fff !important}' +
            '.sr22t-edm-label{position:absolute;left:0;top:0;width:100%;height:100%;background:#1a1d21;color:#ff3030;text-align:center;font-size:20px;line-height:26px;display:none}.sr22t-edm .sr22t-edm-label{display:block}';
        document.head.appendChild(style);
        const box = function (id, text) {
            const el = document.createElement('div');
            el.id = id; el.className = 'sr22t-ann'; el.textContent = text;
            document.body.appendChild(el);
            return function (on) { el.className = 'sr22t-ann' + (on ? ' on' : ''); };
        };
        const maxSpd = box('sr22t-maxspd', 'MAXSPD');
        const sub = bus.getSubscriber();
        sub.on('sr22t_osp').handle(maxSpd);

        const reg = new sdk.CasRegistrationManager(bus);
        reg.register({ uuid: 'sr22t-usp', message: 'UNDERSPEED PROTECT ACTIVE' });
        const usp = sdk.CasAlertTransporter.create(bus, 'sr22t-usp', sdk.AnnunciationType.Warning);
        sub.on('sr22t_usp').handle(function (s) {
            usp.set(s === 2);
            document.body.classList.toggle('sr22t-usp', s > 0);
            document.body.classList.toggle('sr22t-usp2', s === 2);
        });

        sub.on('sr22t_hypoxia').handle(function (s) {
            const slot = document.getElementById('CenterBarBottomMiddle');
            if (slot && !slot.querySelector('.sr22t-edm-label')) {
                const el = document.createElement('span');
                el.className = 'sr22t-edm-label'; el.textContent = 'EDM';
                slot.appendChild(el);
            }
            document.body.classList.toggle('sr22t-edm', s >= HYP.Descend1);
        });

        // Guide p. 87: no LOW ALT while TAWS-B is installed and working.
        const tawsWorks = function () { return !!window.__sr22tPorted && simNum('L:SR20_TAWS_STATE', 'number') === 2 && simNum('L:SR20_TAWS_STATUS', 'number') === 0; };
        if (SR22T_CFG.lowAltAnnunciation) {
            const lowAlt = box('sr22t-lowalt', 'LOW ALT');
            let wasAbove = false;
            sub.on('simTime').atFrequency(2).handle(function () {
                try {
                    const faf = simNum('SIM ON GROUND', 'bool') > 0 ? null : activeFafAltitude(binder.fms);
                    const alt = simNum('INDICATED ALTITUDE', 'feet');
                    if (faf === null) wasAbove = false; else if (alt >= faf) wasAbove = true;
                    lowAlt(faf !== null && wasAbove && !tawsWorks() && alt < faf - LOW_ALT_MARGIN_FT);
                } catch (e) { lowAlt(false); }
            });
        }
    }
