    // ===== Module 29: Spoken alerts =====
    // Perspective+ Pilot's Guide, Appendix A. Module 41 plays them; the recordings are part of the "SR22T G6 Custom" aircraft.

    function speak(name) {
        if (hasCustomVoices && typeof window.sr22tSpeak === 'function') { try { window.sr22tSpeak(name); } catch (e) {} }
    }

    function installVoices(binder) {
        if (!isPfdContext || !binder || !binder.bus) return;
        const sub = binder.bus.getSubscriber();
        sub.on('sr22t_tod_minute').handle(function () { speak('vertical_track'); });

        // "Minimums, minimums", once per descent through a barometric minimum that was not just changed.
        let armed = false, lastMin = NaN, changedAt = 0;
        sub.on('simTime').atFrequency(4).handle(function () {
            const now = Date.now(), baro = simNum('L:WT_MINIMUMS_MODE', 'number') === 1, min = simNum('DECISION ALTITUDE MSL', 'feet');
            if (min !== lastMin) { lastMin = min; changedAt = now; armed = false; }
            if (!baro || !(min > 0) || simNum('SIM ON GROUND', 'bool') > 0) { armed = false; return; }
            const alt = simNum('INDICATED ALTITUDE', 'feet');
            if (alt > min + 50) armed = true;
            else if (armed && alt <= min) { armed = false; if (now - changedAt > 3000) speak('minimums'); }
        });
    }
