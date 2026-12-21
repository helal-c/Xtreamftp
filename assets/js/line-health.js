(function () {
    'use strict';

    const probeUrl = 'http://172.19.178.178/speedtest/xtremex-health.json';
    const staleAfterMs = 3 * 60 * 1000;
    const labels = {
        checking: 'Checking',
        online: 'Online',
        offline: 'Offline',
        limited: 'Restricted',
        responded: 'Responded',
        unknown: 'Unverified',
        stale: 'Stale',
        download: 'Download'
    };
    let snapshot = new Map();
    let nodes = [];
    let lastProbeTime = 0;
    let refreshTimer;

    function display(id, value) {
        document.getElementById(id).textContent = value;
    }

    function paintCards() {
        document.querySelectorAll('[data-health-id]').forEach(card => {
            const entry = snapshot.get(card.dataset.healthId) || {
                state: /^https?:\/\//i.test(card.dataset.url) ? 'unknown' : 'download'
            };
            const status = card.querySelector('[data-health-state]');
            status.dataset.healthState = entry.state;
            status.textContent = labels[entry.state];
            status.title = entry.code ? 'HTTP ' + entry.code : labels[entry.state];
            card.querySelector('[data-health-latency]').textContent =
                Number.isFinite(entry.latencyMs) ? entry.latencyMs + ' ms' : '— ms';
            const uptime = card.querySelector('[data-health-uptime]');
            uptime.textContent = Number.isFinite(entry.uptime) ? entry.uptime.toFixed(1) + '% uptime' : '— uptime';
            uptime.title = entry.samples ? entry.samples + ' checks in the last 24 hours' : 'Needs a line probe with history';
        });
    }

    let pendingPaint = false;
    function schedulePaint() {
        if (pendingPaint) return;
        pendingPaint = true;
        requestAnimationFrame(() => { pendingPaint = false; paintCards(); });
    }

    function paintSummary(source) {
        const entries = Array.from(snapshot.values());
        const answered = entries.filter(entry => entry.state === 'online' || entry.state === 'offline' || entry.state === 'limited');
        const online = answered.filter(entry => entry.state === 'online').length;
        const reachable = entries.filter(entry => entry.state === 'responded').length;
        const delays = entries.filter(entry => Number.isFinite(entry.latencyMs)).map(entry => entry.latencyMs).sort((a, b) => a - b);
        const center = Math.floor(delays.length / 2);
        const median = delays.length % 2 ? delays[center] : (delays[center - 1] + delays[center]) / 2;
        const totalChecks = answered.reduce((count, entry) => count + (entry.samples || 0), 0);
        const upChecks = answered.reduce((count, entry) => count + (entry.upSamples || 0), 0);
        const score = answered.length ? Math.round(100 * online / answered.length) : null;
        display('headerUptime', 'UPTIME (24H): ' + (totalChecks ? (100 * upChecks / totalChecks).toFixed(1) + '%' : '—'));
        display('dynamicPing', delays.length ? Math.round(median) + ' ms' : '—');
        display('systemHealthText', score === null ? '—' : score + '%');
        display('systemHealthStatus', answered.length ? online + ' / ' + answered.length + ' ONLINE' : reachable + ' RESPONDED');
        document.getElementById('systemHealthPath')?.setAttribute('stroke-dashoffset', score === null ? '100' : String(100 - score));
        display('lineHealthSource', source);
        paintCards();
    }

    async function request(url, options, timeoutMs) {
        const control = new AbortController();
        const timer = setTimeout(() => control.abort(), timeoutMs);
        try {
            return await fetch(url, { ...options, credentials: 'omit', cache: 'no-store', signal: control.signal });
        } finally {
            clearTimeout(timer);
        }
    }

    async function readProbe() {
        try {
            const response = await request(probeUrl, { mode: 'cors', redirect: 'error' }, 4500);
            if (!response.ok) return false;
            const payload = await response.json();
            const measuredAt = Date.parse(payload.checkedAt);
            const age = Date.now() - measuredAt;
            if (payload.version !== 1 || !Number.isFinite(age) || age < -60000 || age > staleAfterMs || !payload.results) return false;
            const next = new Map();
            for (const node of nodes) {
                const entry = payload.results[String(node.id)];
                if (!entry || entry.url !== node.url || !['online', 'offline', 'limited'].includes(entry.state)) continue;
                next.set(String(node.id), entry);
            }
            if (!next.size) return false;
            snapshot = next;
            lastProbeTime = measuredAt;
            const time = new Date(measuredAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka' });
            paintSummary('XtremeX line probe · checked at ' + time + ' Dhaka · uptime based on checks in the previous 24 hours');
            return true;
        } catch (error) {
            return false;
        }
    }

    async function measureLink(node) {
        const started = performance.now();
        try {
            const response = await request(node.url, { mode: 'no-cors', redirect: 'manual' }, 5500);
            const latencyMs = Math.round(performance.now() - started);
            if (response.body) response.body.cancel().catch(() => {});
            if (response.type === 'opaque' || response.type === 'opaqueredirect') return { state: 'responded', latencyMs };
            if (response.ok) return { state: 'online', latencyMs, code: response.status };
            return { state: response.status >= 500 ? 'offline' : 'limited', latencyMs, code: response.status };
        } catch (error) {
            return { state: 'unknown' };
        }
    }

    async function checkFromBrowser() {
        const endpoints = nodes.filter(node => /^https:\/\//i.test(node.url) && node.category !== 'apps');
        snapshot = new Map(nodes.map(node => [String(node.id), {
            state: node.category === 'apps' ? 'download' : /^https:\/\//i.test(node.url) ? 'checking' : 'unknown'
        }]));
        paintCards();
        display('lineHealthSource', 'Checking from this browser. Some BDIX links may require local-network access.');
        const grouped = new Map();
        endpoints.forEach(node => {
            if (!grouped.has(node.url)) grouped.set(node.url, []);
            grouped.get(node.url).push(node);
        });
        const queue = Array.from(grouped.values());
        let cursor = 0;
        async function worker() {
            while (cursor < queue.length) {
                const group = queue[cursor++];
                const result = await measureLink(group[0]);
                group.forEach(node => snapshot.set(String(node.id), result));
                schedulePaint();
            }
        }
        await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
        paintSummary('This connection · Responded means a server answered. HTTP/local servers require the XtremeX line probe or direct opening. Uptime requires probe history.');
    }

    function init(catalogNodes) {
        nodes = catalogNodes;
        const button = document.getElementById('lineHealthCheck');
        button.addEventListener('click', async () => {
            button.disabled = true;
            clearInterval(refreshTimer);
            display('lineHealthSource', 'Checking for the XtremeX line probe…');
            try {
                if (await readProbe()) {
                    refreshTimer = setInterval(async () => {
                        if (await readProbe() || Date.now() - lastProbeTime <= staleAfterMs) return;
                        snapshot = new Map(Array.from(snapshot.keys(), id => [id, { state: 'stale' }]));
                        paintSummary('The XtremeX line probe has stopped updating. Last results are stale.');
                    }, 60000);
                } else {
                    await checkFromBrowser();
                }
            } finally {
                button.disabled = false;
            }
        });
    }

    window.XtremeLineHealth = { init, paintCards };
})();

