    // ===== Module 53: update notice =====
    // Reads one small file from this project's GitHub page when the MFD starts. If it names a newer version, the Databases page says so.
    // Nothing about the pilot, the airplane or the flight is sent, and nothing is downloaded or installed. Any failure shows nothing.
    const UPDATE_URL = 'https://raw.githubusercontent.com/scttdecker-a11y/sr22t-custom/main/latest-version.json';
    const UPDATE_TIMEOUT_MS = 8000;
    let updateState = '', updateVersion = '';       // '', 'current' or 'newer'
    let onUpdateState = null;

    /** True if version a, such as 0.13.0, is later than b. */
    function isLaterVersion(a, b) {
        const x = a.split('.').map(Number), y = b.split('.').map(Number);
        for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
        return false;
    }

    function checkForUpdate() {
        if (!SR22T_CFG.updateNotice || !isMfdContext || typeof fetch !== 'function') return;
        const stop = typeof AbortController === 'function' ? new AbortController() : null, options = { cache: 'no-store' };
        if (stop) options.signal = stop.signal;
        let timer;
        const timeout = new Promise(function (resolve, reject) { timer = setTimeout(function () { reject(new Error('timeout')); if (stop) stop.abort(); }, UPDATE_TIMEOUT_MS); });
        Promise.race([fetch(UPDATE_URL, options).then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); }), timeout])
            .then(function (d) {
                // Only three plain numbers are accepted, so nothing else in the file can reach the display.
                const v = d && d.version;
                if (typeof v !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)) return;
                updateVersion = v;
                updateState = isLaterVersion(v, '@@VERSION@@') ? 'newer' : 'current';
                if (onUpdateState) onUpdateState();
            })
            .catch(function () {})
            .then(function () { clearTimeout(timer); });
    }
