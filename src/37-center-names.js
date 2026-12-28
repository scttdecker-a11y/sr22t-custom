    // ===== Module 37: Center names under the COM frequency =====
    // The simulator names airport stations but gives nothing for many Center frequencies. When it gives nothing, the name
    // comes from the FAA's list: the Center whose transmitter on that frequency is closest, within 250 NM. United States only.
    let centerSites = null, centerCache = { key: '', name: '' };
    function centerNameFor(freqMHz) {
        if (!SR22T_CFG.centerNames || !(freqMHz >= 118 && freqMHz < 137)) return '';
        const lat = simNum('PLANE LATITUDE', 'degrees'), lon = simNum('PLANE LONGITUDE', 'degrees'), khz = Math.round(freqMHz * 1000);
        const key = khz + '/' + lat.toFixed(1) + '/' + lon.toFixed(1);
        if (key === centerCache.key) return centerCache.name;
        if (!centerSites) {
            centerSites = [];
            Object.keys(CENTER_SITES).forEach(function (name) {
                CENTER_SITES[name].split(';').forEach(function (s) { const v = s.split(',').map(Number); centerSites.push({ name: name, lat: v[0], lon: v[1], f: v.slice(2) }); });
            });
        }
        let best = 250, name = '';
        const rad = Math.PI / 180;
        centerSites.forEach(function (s) {
            // Radios show 25 kHz channels without the last digit, such as 135.67 for 135.675.
            if (!s.f.some(function (f) { return Math.abs(f - khz) <= 5; })) return;
            const a = Math.pow(Math.sin((s.lat - lat) * rad / 2), 2) + Math.cos(lat * rad) * Math.cos(s.lat * rad) * Math.pow(Math.sin((s.lon - lon) * rad / 2), 2);
            const nm = 2 * 3440.065 * Math.asin(Math.min(Math.sqrt(a), 1));
            if (nm < best) { best = nm; name = s.name; }
        });
        centerCache = { key: key, name: name ? name + ' CENTER' : '' };
        return centerCache.name;
    }
