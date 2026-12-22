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
    let refreshTimer, busy=false, auto=false, alerts=false;
    let history={};
    try{history=JSON.parse(localStorage.getItem('xtremex.v7.health')||'{}')||{}}catch{}
    const $=id=>document.getElementById(id);
    function recordHistory(source,time){
        const cutoff=Date.now()-86400000;
        for(const [id,entry] of snapshot){
            if(!['online','offline','limited','responded'].includes(entry.state))continue;
            const series=(history[id]||[]).filter(p=>p.t>=cutoff);
            const prior=series.at(-1);
            if(prior&&prior.t===time&&prior.source===source)continue;
            if(alerts&&source==='line'&&prior?.source==='line'&&prior.state==='online'&&entry.state==='offline'){
                const name=nodes.find(n=>String(n.id)===id)?.name||id;
                try{if(Notification.permission==='granted')new Notification('XtremeX server offline',{body:name+' · Line probe confirmed downtime'})}catch{}
            }
            series.push({t:time,source,state:entry.state,ms:Number.isFinite(entry.latencyMs)?entry.latencyMs:null});
            history[id]=series.slice(-96);
        }
        for(const id of Object.keys(history)){history[id]=history[id].filter(p=>p.t>=cutoff);if(!history[id].length)delete history[id]}
        try{localStorage.setItem('xtremex.v7.health',JSON.stringify(history))}catch{}
        drawHistory();
    }
    function drawHistory(){
        if(!$('healthDialog')?.open)return;
        const id=$('historyServer').value, all=history[id]||[], source=all.at(-1)?.source;
        const points=all.filter(p=>p.source===source&&Number.isFinite(p.ms));
        const box=$('historyChart'), stats=$('historyStats');box.replaceChildren();
        if(!all.length){box.textContent='No measured history yet. Run a connection check.';stats.textContent='';return}
        if(!points.length)box.textContent='No response-time measurements for this service.';
        else{
            const max=Math.max(1,...points.map(p=>p.ms)), min=points[0].t, span=Math.max(1,points.at(-1).t-min);
            const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
            svg.setAttribute('viewBox','0 0 540 160');svg.setAttribute('aria-hidden','true');
            const make=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;svg.append(el);return el};
            const coords=points.map(p=>[46+((p.t-min)/span)*480,132-p.ms/max*110]);
            make('line',{x1:46,x2:526,y1:132,y2:132,class:'chart-axis'});
            make('text',{x:3,y:22},Math.round(max)+' ms');make('text',{x:10,y:137},'0 ms');
            make('polyline',{points:coords.map(p=>p.join(',')).join(' '),class:'chart-line'});
            for(const [x,y] of coords)make('circle',{cx:x,cy:y,r:3,class:'chart-dot'});
            make('text',{x:46,y:153},new Date(min).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));
            if(points.length>1)make('text',{x:526,y:153,'text-anchor':'end'},new Date(points.at(-1).t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));
            box.append(svg);
        }
        const entry=snapshot.get(id)||{};
        stats.textContent=(source==='line'?'XtremeX line probe':'This browser')+' · '+all.filter(p=>p.source===source).length+' recorded checks · '+(Number.isFinite(entry.uptime)?entry.uptime.toFixed(1)+'% shared 24-hour uptime':'Shared uptime unavailable');
    }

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
        window.dispatchEvent(new Event('xtreme-health-update'));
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
            recordHistory('line',measuredAt);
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
        recordHistory('browser',Date.now());
        paintSummary('This connection · Responded means a server answered. HTTP/local servers require the XtremeX line probe or direct opening. Uptime requires probe history.');
    }

    async function check(allowBrowser){
        if(busy)return;
        busy=true;const button=$('lineHealthCheck');button.disabled=true;
        display('lineHealthSource','Checking for the XtremeX line probe…');
        try{
            if(await readProbe())return;
            if(allowBrowser)await checkFromBrowser();
            else if(lastProbeTime&&Date.now()-lastProbeTime>staleAfterMs){
                snapshot=new Map(Array.from(snapshot.keys(),id=>[id,{state:'stale'}]));
                paintSummary('Line probe unavailable. Last results are stale.');
            }else display('lineHealthSource','Line probe unavailable. Use Check connection for a browser check.');
        }finally{busy=false;button.disabled=false;drawHistory()}
    }
    function init(catalogNodes){
        nodes=catalogNodes;
        $('lineHealthCheck').addEventListener('click',()=>check(true));
        if($('healthDetails')){
            for(const n of nodes.filter(n=>n.category!=='apps'&&/^https?:/i.test(n.url))){
                const opt=document.createElement('option');opt.value=String(n.id);opt.textContent=n.name;$('historyServer').append(opt);
            }
            $('healthDetails').addEventListener('click',()=>{$('healthDialog').showModal();drawHistory()});
            $('historyServer').addEventListener('change',drawHistory);
            $('monitorToggle').addEventListener('click',()=>{
                auto=!auto;$('monitorToggle').setAttribute('aria-pressed',String(auto));$('monitorToggle').textContent=auto?'Disable auto checks':'Enable auto checks';
                clearInterval(refreshTimer);
                if(auto){check(false);refreshTimer=setInterval(()=>{if(!document.hidden)check(false)},60000)}
            });
            $('alertsToggle').addEventListener('click',async()=>{
                if(!('Notification' in window)){$('alertsToggle').textContent='Notifications not supported';return}
                if(alerts)alerts=false;
                else try{alerts=(await Notification.requestPermission())==='granted'}catch{alerts=false}
                $('alertsToggle').setAttribute('aria-pressed',String(alerts));$('alertsToggle').textContent=alerts?'Disable downtime alerts':Notification.permission==='denied'?'Notifications blocked':'Enable downtime alerts';
            });
        }
    }
    window.XtremeLineHealth = {init,paintCards,getStatus:id=>snapshot.get(String(id))};
})();
