    // ===== Module 52: Approach control names under the COM frequency =====
    // The simulator names an approach frequency after one of the airports it serves, so Portland Approach came up as KTTD. The
    // FAA's radio name is used instead: the one whose airport with that frequency is closest, within 100 NM. United States only.
    let approachSites = null, approachCache = { key: '', name: '' };
    function approachNameFor(freqMHz, departure) {
        if (!SR22T_CFG.centerNames || !(freqMHz >= 118 && freqMHz < 137)) return '';
        const lat = simNum('PLANE LATITUDE', 'degrees'), lon = simNum('PLANE LONGITUDE', 'degrees'), khz = Math.round(freqMHz * 1000);
        const key = khz + '/' + lat.toFixed(1) + '/' + lon.toFixed(1);
        if (key !== approachCache.key) {
            if (!approachSites) {
                approachSites = [];
                Object.keys(APPROACH_SITES).forEach(function (name) {
                    APPROACH_SITES[name].split(';').forEach(function (s) { const v = s.split(',').map(Number); approachSites.push({ name: name, lat: v[0], lon: v[1], f: v.slice(2) }); });
                });
            }
            let best = 100, name = '';
            const cos = Math.cos(lat * Math.PI / 180);
            approachSites.forEach(function (s) {
                if (!s.f.some(function (f) { return Math.abs(f - khz) <= 5; })) return;
                const nm = 60 * Math.sqrt(Math.pow(s.lat - lat, 2) + Math.pow((s.lon - lon) * cos, 2));
                if (nm < best) { best = nm; name = s.name; }
            });
            approachCache = { key: key, name: name };
        }
        const n = approachCache.name, word = departure ? ' DEPARTURE' : ' APPROACH';
        return !n ? '' : (n + word).length <= 22 ? n + word : n.substr(0, 17) + (departure ? ' DEP' : ' APPR');
    }
