    const catalog = window.KSB_CATEGORIES || [];
    const groupStyles = [
      { category: 'tv', typeLabel: 'LIVE TV STREAM', icon: 'fa-tv' },
      { category: 'ftp', typeLabel: 'FTP MEDIA SERVER', icon: 'fa-film' },
      { category: 'bdix', typeLabel: 'BDIX TV', icon: 'fa-satellite-dish' },
      { category: 'apps', typeLabel: 'APP DOWNLOAD', icon: 'fa-download' }
    ];
    const palette = ['#f97316', '#ef4444', '#3b82f6', '#ec4899', '#22c55e', '#facc15', '#06b6d4', '#a78bfa'];
    const ALL_NODES = [1, 0, 2, 3].flatMap(index => (catalog[index]?.links || []).map((link, offset) => ({
      ...link, ...groupStyles[index],
      color: palette[offset % palette.length],
      initials: link.id === 117 ? 'BST' : getInitials(link.name)
    })));
    ALL_NODES.push({ name: 'XtremeX Speed Test', url: 'http://172.19.178.178/speedtest/index.html', category: 'tools', typeLabel: 'NETWORK TOOL', icon: 'fa-gauge-high', color: '#00f5ff', initials: 'XST' });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
    function safeUrl(value) {
      if (/^https?:\/\//i.test(value)) return value;
      return /^[a-z0-9][a-z0-9._/() -]*$/i.test(value) && !value.includes('..') ? value : '#';
    }
    function getInitials(name) {
      const words = name.match(/[\p{L}\p{N}]+/gu) || [];
      if (words.length < 2) return (words[0] || name).slice(0, 3).toUpperCase();
      return words.slice(0, 3).map(word => word[0]).join('').toUpperCase();
    }
    function getProtocol(url) {
      if (/^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(url)) return 'BDIX IP';
      if (/^https:\/\//i.test(url)) return 'SECURE';
      return /^http:\/\//i.test(url) ? 'DIRECT' : 'DOWNLOAD';
    }
    let currentCategory = 'all';
    let searchQuery = '';

    let audioEnabled = false;
    let audioCtx = null;

    /* ==========================================================
       SYNTHESIZED WEB AUDIO SFX (OPTIONAL/ZERO DEPENDENCY)
       ========================================================== */
    function initAudio() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
    }

    function playBeep(freq = 600, duration = 0.05, type = 'sine') {
      if (!audioEnabled) return;
      try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (e) {}
    }

    function toggleAudio() {
      audioEnabled = !audioEnabled;
      const icon = document.getElementById('soundIcon');
      document.getElementById('soundToggleBtn').setAttribute('aria-pressed', String(audioEnabled));
      if (audioEnabled) {
        try { initAudio(); } catch (error) { audioEnabled = false; return; }
        playBeep(880, 0.1);
        icon.className = 'fa-solid fa-volume-high text-cyberCyan';
        showToast('CYBER AUDIO ACTIVATED', 'Synthesized HUD chimes enabled');
      } else {
        icon.className = 'fa-solid fa-volume-xmark text-slate-400';
        showToast('AUDIO MUTED', 'Synthesized sound disabled');
      }
    }

    /* ==========================================================
       RENDER CARDS WITH 3D TILT PHYSICS & DYNAMIC GLOW
       ========================================================== */
    const cardsGrid = document.getElementById('cardsGrid');
    const noResults = document.getElementById('noResults');
    const visibleCount = document.getElementById('visibleCount');

    cardsGrid.addEventListener('click', event => {
      const card = event.target.closest('.tilt-card');
      if (!card) return;
      const copy = event.target.closest('[data-copy-url]');
      if (copy) copyLink(copy.dataset.copyUrl, card.dataset.name);
      else if (!event.target.closest('a, button')) handleCardClick(card.dataset.url);
    });

    function renderCards() {
      const q = searchQuery.trim().toLowerCase();
      const filtered = ALL_NODES.filter(item => {
        const matchesCategory = currentCategory === 'all' || item.category === currentCategory;
        if (!matchesCategory) return false;

        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.initials.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          getProtocol(item.url).toLowerCase().includes(q) ||
          item.typeLabel.toLowerCase().includes(q) ||
          (item.official_url || '').toLowerCase().includes(q) ||
          (item.badge || '').toLowerCase().includes(q) ||
          (item.direct_url || '').toLowerCase().includes(q)
        );
      });

      visibleCount.textContent = filtered.length;

      if (filtered.length === 0) {
        cardsGrid.innerHTML = '';
        noResults.classList.remove('hidden');
        return;
      }

      noResults.classList.add('hidden');

      cardsGrid.innerHTML = filtered.map(item => {
        const name = escapeHtml(item.name);
        const url = escapeHtml(safeUrl(item.url));
        const directUrl = escapeHtml(safeUrl(item.direct_url || item.url));
        const official = item.official_url ? escapeHtml(safeUrl(item.official_url)) : '';
        // Extract clean domain or IP from URL
        let displayHost = '';
        try {
          const u = new URL(item.url);
          displayHost = u.hostname + (u.port ? ':' + u.port : '');
        } catch (e) {
          displayHost = item.url.split('/').pop();
        }

        return `
          <div
            class="tilt-card cyber-glass rounded-2xl p-4 sm:p-5 flex flex-col justify-between group cursor-pointer relative overflow-hidden"
            data-url="${url}"
            data-name="${name}"
            style="--accent: ${item.color};"
          >
            <!-- HUD decorative corners -->
            <div class="hud-corner-tl opacity-40 group-hover:opacity-100 transition-opacity" style="border-color: ${item.color};"></div>
            <div class="hud-corner-br opacity-40 group-hover:opacity-100 transition-opacity" style="border-color: ${item.color};"></div>

            <!-- TOP SECTION -->
            <div>
              <div class="flex items-start justify-between gap-3 mb-3">

                <!-- Initials Badge with Dynamic Hex Glow -->
                <div
                  class="w-12 h-12 rounded-xl flex items-center justify-center font-orbitron font-extrabold text-sm tracking-wider shadow-lg transition-transform duration-300 group-hover:scale-105"
                  style="
                    background: ${item.color}15;
                    color: ${item.color};
                    border: 1px solid ${item.color}45;
                    box-shadow: 0 4px 18px ${item.color}25;
                  "
                >
                  ${item.initials}
                </div>

                <!-- Protocol Badges & Actions -->
                <div class="flex items-center gap-1.5">

                  <!-- Protocol pill -->
                  <span class="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-void/90 text-slate-400 border border-slate-800">
                    ${getProtocol(item.url)}
                  </span>

                  <!-- Dedicated Copy Link Button -->
                  <button
                    type="button" data-copy-url="${directUrl}" aria-label="Copy ${name} URL"
                    class="p-2 rounded-lg bg-void/80 hover:bg-slate-800 text-slate-400 hover:text-cyberCyan border border-slate-800 hover:border-cyan-500/40 transition-all text-xs cursor-pointer"
                    title="Copy direct link to clipboard"
                  >
                    <i class="fa-regular fa-copy"></i>
                  </button>

                  <!-- Direct Launch Icon -->
                  <a
                    href="${url}" aria-label="Open ${name}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="p-2 rounded-lg bg-void/80 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-all text-xs"
                    title="Open in new tab"
                  >
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                  </a>

                </div>

              </div>

              <!-- SERVER NAME & TYPE -->
              <div class="mt-2">
                <div class="flex items-center gap-2">
                  <span class="w-1.5 h-1.5 rounded-full bg-toxicLime"></span>
                  <h3 class="font-orbitron font-bold text-base sm:text-lg text-white group-hover:text-cyberCyan transition-colors truncate">
                    ${name}
                  </h3>
                </div>

                <div class="flex items-center gap-2 text-xs font-rajdhani font-semibold text-slate-400 mt-0.5">
                  <i class="fa-solid ${item.icon} text-[10px]" style="color: ${item.color};"></i>
                  <span class="tracking-wider uppercase text-[11px]">${item.typeLabel}</span>
                  ${item.badge ? `<span class="text-slate-300">${escapeHtml(item.badge)}</span>` : ''}
                </div>
              </div>
            </div>

            <!-- BOTTOM SECTION: HOST ADDRESS & TELEMETRY -->
            <div class="mt-4 pt-3 border-t border-cyan-500/10 flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span class="truncate max-w-[170px] text-slate-400 group-hover:text-slate-200 transition-colors" title="${directUrl}">
                ${escapeHtml(displayHost)}
              </span>

              <div class="flex items-center gap-1 text-toxicLime text-[10px] font-semibold shrink-0">
                <i class="fa-solid fa-circle text-[6px] animate-pulse"></i>
                ${official ? `<a class="text-cyberCyan" href="${official}" target="_blank" rel="noopener noreferrer">Official link</a>` : '<span>LISTED</span>'}
              </div>
            </div>

          </div>
        `;
      }).join('');

      if (!reducedMotion && window.matchMedia('(hover: hover)').matches) attach3DTiltPhysics();
    }

    /* ==========================================================
       3D TILT PHYSICS & DYNAMIC RADIAL SPOTLIGHT
       ========================================================== */
    function attach3DTiltPhysics() {
      const cards = document.querySelectorAll('.tilt-card');

      cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          const centerX = rect.width / 2;
          const centerY = rect.height / 2;

          const rotateX = ((y - centerY) / centerY) * -9; // Max 9 deg
          const rotateY = ((x - centerX) / centerX) * 9;

          card.style.setProperty('--mouse-x', `${(x / rect.width) * 100}%`);
          card.style.setProperty('--mouse-y', `${(y / rect.height) * 100}%`);

          card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });

        card.addEventListener('mouseenter', () => {
          playBeep(1200, 0.02, 'triangle');
        });

        card.addEventListener('mouseleave', () => {
          card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
        });
      });
    }

    function handleCardClick(url) {
      playBeep(900, 0.04);
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    /* ==========================================================
       CATEGORY FILTERING & SEARCH ENGINE
       ========================================================== */
    function setCategory(cat) {
      currentCategory = cat;
      playBeep(700, 0.03);

      document.querySelectorAll('.cat-tab').forEach(tab => {
        tab.setAttribute('aria-pressed', 'false');
        tab.className = 'cat-tab px-4 py-2 rounded-lg font-bold transition-all text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800 flex items-center gap-2 cursor-pointer';
      });

      const activeTab = document.getElementById(`tab-${cat}`);
      if (activeTab) {
        activeTab.setAttribute('aria-pressed', 'true');
        activeTab.className = 'cat-tab active px-4 py-2 rounded-lg font-bold transition-all text-void bg-cyberCyan shadow-lg shadow-cyan-500/25 flex items-center gap-2 cursor-pointer';
      }

      const titles = {
        all: 'ACTIVE CYBER-NODES CLUSTER',
        ftp: 'BDIX HIGH-SPEED MOVIE & MEDIA CLUSTER',
        tv: 'REAL-TIME CYBER IPTV STREAMS',
        tools: 'NETWORK TOOLS',
        bdix: 'BDIX TV',
        apps: 'APPS & APK DOWNLOADS'
      };
      document.getElementById('sectionTitle').textContent = titles[cat] || 'ACTIVE CYBER-NODES';

      renderCards();
    }

    function handleSearch(val) {
      searchQuery = val;
      const clearBtn = document.getElementById('clearSearchBtn');
      if (val.trim()) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
      }
      renderCards();
    }

    function clearSearch() {
      const input = document.getElementById('searchInput');
      input.value = '';
      searchQuery = '';
      document.getElementById('clearSearchBtn').classList.add('hidden');
      renderCards();
      input.focus();
    }

    /* ==========================================================
       CLIPBOARD COPY & TOAST NOTIFICATION
       ========================================================== */
    let toastTimer = null;
    async function copyLink(url, name) {
      try {
        if (!navigator.clipboard) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url);
      } catch (error) {
        const field = document.createElement('textarea');
        field.value = url;
        document.body.appendChild(field);
        field.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch (failure) {}
        field.remove();
        if (!copied) {
          showToast('COPY FAILED', url);
          return;
        }
      }
      playBeep(1400, 0.08);
      showToast(`NODE COPIED: ${name.toUpperCase()}`, url);
    }

    function showToast(title, msg) {
      const toast = document.getElementById('toast');
      document.getElementById('toastTitle').textContent = title;
      document.getElementById('toastMsg').textContent = msg;

      toast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.remove('show');
      }, 2500);
    }

    /* ==========================================================
       CYBER CLOCK & PING OSCILLATION SIMULATOR
       ========================================================== */
    function updateClock() {
      const dhaka = new Date(Date.now() + 6 * 60 * 60 * 1000);
      document.getElementById('cyberClock').textContent = dhaka.toISOString().slice(11, 19) + ' BST';
    }
    setInterval(updateClock, 1000);
    updateClock();

    const navigation = performance.getEntriesByType?.('navigation')[0];
    if (navigation?.requestStart > 0 && navigation.responseStart >= navigation.requestStart) {
      document.getElementById('dynamicPing').textContent = Math.round(navigation.responseStart - navigation.requestStart) + ' ms';
    }

    (function initCanvas() {
      const canvas = document.getElementById('neuralCanvas');
      if (reducedMotion) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      let width = 0;
      let height = 0;
      let particles = [];
      const particleCount = window.innerWidth < 768 ? 30 : 65;
      const connectionDist = 130;
      const mouseDist = 180;

      const mouse = { x: -1000, y: -1000 };

      function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
      }
      window.addEventListener('resize', resize);
      resize();

      window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      });

      window.addEventListener('mouseout', () => {
        mouse.x = -1000;
        mouse.y = -1000;
      });

      class Particle {
        constructor() {
          this.x = Math.random() * width;
          this.y = Math.random() * height;
          this.vx = (Math.random() - 0.5) * 0.6;
          this.vy = (Math.random() - 0.5) * 0.6;
          this.radius = Math.random() * 1.5 + 1;
          this.color = Math.random() > 0.6 ? '#00f5ff' : '#ff006e';
        }

        update() {
          this.x += this.vx;
          this.y += this.vy;

          if (this.x < 0 || this.x > width) this.vx *= -1;
          if (this.y < 0 || this.y > height) this.vy *= -1;

          // Gentle magnetic attraction to cursor
          const dx = mouse.x - this.x;
          const dy = mouse.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist < mouseDist && dist > 10) {
            this.x += (dx / dist) * 0.35;
            this.y += (dy / dist) * 0.35;
          }
        }

        draw() {
          ctx.beginPath();
          ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
          ctx.fillStyle = this.color;
          ctx.shadowBlur = 8;
          ctx.shadowColor = this.color;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
      }

      function loop() {
        ctx.clearRect(0, 0, width, height);

        // Draw connecting filaments
        for (let i = 0; i < particles.length; i++) {
          particles[i].update();
          particles[i].draw();

          for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.hypot(dx, dy);

            if (dist < connectionDist) {
              const alpha = (1 - dist / connectionDist) * 0.22;
              ctx.strokeStyle = `rgba(0, 245, 255, ${alpha})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.stroke();
            }
          }

          // Line to mouse cursor
          const mdx = mouse.x - particles[i].x;
          const mdy = mouse.y - particles[i].y;
          const mdist = Math.hypot(mdx, mdy);
          if (mdist < mouseDist) {
            const alpha = (1 - mdist / mouseDist) * 0.45;
            ctx.strokeStyle = `rgba(255, 0, 110, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }

        requestAnimationFrame(loop);
      }

      loop();
    })();

    /* ==========================================================
       AESTHETIC CYBERNETIC BOOT PRELOADER CONTROLLER
       ========================================================== */
    let preloaderDismissed = false;

    const bootLogs = [
      { at: 12, text: '>> LOADING XtremeX DIRECTORY...' },
      { at: 38, text: '>> BUILDING FTP AND LIVE TV CATEGORIES...' },
      { at: 64, text: '>> INDEXING SEARCH AND NETWORK TOOLS...' },
      { at: 98, text: '>> DIRECTORY READY.' }
    ];

    function startCyberBootSequence() {
      const preloader = document.getElementById('cyberPreloader');
      const percentEl = document.getElementById('loaderPercent');
      const barEl = document.getElementById('loaderBar');
      const logsEl = document.getElementById('loaderLogs');

      if (!preloader || reducedMotion) return;

      preloader.classList.remove('preloader-hidden');
      preloaderDismissed = false;

      percentEl.textContent = '00';
      barEl.style.width = '0%';
      logsEl.innerHTML = '<div class="text-slate-400 truncate">&gt;&gt; LOADING XTREMEX DIRECTORY...</div>';

      let loggedIndexes = new Set();

      const startTime = performance.now();
      const duration = 2200; // 2.2 seconds aesthetic loading experience

      function stepBoot(timestamp) {
        if (preloaderDismissed) return;

        const elapsed = timestamp - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Easing curve (accelerates then settles smoothly at end)
        const easedProgress = Math.min(100, Math.floor(progress * 100));

        percentEl.textContent = String(easedProgress).padStart(2, '0');
        barEl.style.width = `${easedProgress}%`;

        // Stream terminal log messages based on percentage milestones
        bootLogs.forEach((item, idx) => {
          if (easedProgress >= item.at && !loggedIndexes.has(idx)) {
            loggedIndexes.add(idx);
            const line = document.createElement('div');
            line.className = 'text-cyberCyan/90 truncate font-mono text-[11px] animate-pulse';
            line.textContent = item.text;
            logsEl.appendChild(line);
            logsEl.scrollTop = logsEl.scrollHeight;

            if (audioEnabled) {
              playBeep(900 + idx * 120, 0.02, 'sine');
            }
          }
        });

        if (progress < 1) {
          requestAnimationFrame(stepBoot);
        } else {
          // Finished 100%
          percentEl.textContent = '100';
          barEl.style.width = '100%';

          if (audioEnabled) {
            playBeep(1600, 0.1, 'triangle');
          }

          setTimeout(() => {
            dismissPreloader();
          }, 360);
        }
      }

      requestAnimationFrame(stepBoot);
    }

    function dismissPreloader() {
      preloaderDismissed = true;
      const preloader = document.getElementById('cyberPreloader');
      if (preloader) {
        preloader.classList.add('preloader-hidden');
      }
    }

    function triggerPreloaderBoot() {
      window.location.reload();
    }

    /* ==========================================================
       DYNAMIC SYSTEM HEALTH OSCILLATOR & CONTACT MODAL
       ========================================================== */
    function openContactModal() {
      const modal = document.getElementById('contactModal');
      if (modal) {
        modal.inert = false;
        modal.previousFocus = document.activeElement;
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modal.querySelector('button').focus();
        modal.classList.add('opacity-100');
        playBeep(980, 0.05, 'triangle');
      }
    }

    function closeContactModal() {
      const modal = document.getElementById('contactModal');
      if (modal && !modal.inert) {
        modal.inert = true;
        modal.previousFocus?.focus();
        modal.classList.add('opacity-0', 'pointer-events-none');
        modal.classList.remove('opacity-100');
        playBeep(650, 0.04);
      }
    }

    // Close on backdrop click
    document.addEventListener('click', (e) => {
      const modal = document.getElementById('contactModal');
      if (modal && e.target === modal) {
        closeContactModal();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeContactModal();
      }
    });

    /* ==========================================================
       INITIAL BOOT SEQUENCE
       ========================================================== */
    const counters = Object.fromEntries(['ftp', 'tv', 'tools', 'bdix', 'apps'].map(category =>
      [category, ALL_NODES.filter(item => item.category === category).length]));
    for (const [key, value] of Object.entries({ all: ALL_NODES.length, ...counters })) {
      document.getElementById('count-' + key).textContent = value;
    }
    document.getElementById('catalogTotal').textContent = ALL_NODES.length;
    document.getElementById('statTotalNodes').textContent = ALL_NODES.length;
    document.getElementById('statActivePeers').textContent = counters.tv + counters.bdix;
    const ftpShare = Math.round(counters.ftp * 100 / ALL_NODES.length);
    document.getElementById('systemHealthText').textContent = ftpShare + '%';
    document.getElementById('systemHealthPath').setAttribute('stroke-dashoffset', 100 - ftpShare);
    setCategory('all');
    startCyberBootSequence();

    const installButton = document.getElementById('installAppBtn');
    let installPrompt;
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      installPrompt = event;
      installButton.hidden = false;
    });
    installButton.addEventListener('click', async () => {
      if (!installPrompt) return;
      await installPrompt.prompt();
      installPrompt = null;
      installButton.hidden = true;
    });
    window.addEventListener('appinstalled', () => { installButton.hidden = true; });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

    const promotion = document.getElementById('autoCloseModal');
    function closePromotion() {
      promotion.hidden = true;
      try { sessionStorage.setItem('ksb_popup_session_4', 'seen'); } catch (error) {}
    }
    promotion.querySelector('.js-popup-close').addEventListener('click', closePromotion);
    promotion.addEventListener('click', event => { if (event.target === promotion) closePromotion(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !promotion.hidden) closePromotion();
    });
    let promoSeen = false;
    try { promoSeen = sessionStorage.getItem('ksb_popup_session_4') === 'seen'; } catch (error) {}
    if (!promoSeen) setTimeout(() => { promotion.hidden = false; }, reducedMotion ? 900 : 3100);
