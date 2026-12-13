// Xtreme'x portal frontend. Catalog data is loaded from assets/js/catalog.js.
// Rewritten in plain ES5 (no let/const, arrow functions, template literals,
// nullish coalescing, NodeList.forEach, Array.from, etc.) so it keeps working
// on old / Smart TV browsers with outdated JS engines.

(function () {
    'use strict';

    var categories = Array.isArray(window.KSB_CATEGORIES) ? window.KSB_CATEGORIES : [];

    function escapeHtml(value) {
        var str = (value === null || value === undefined) ? '' : String(value);
        return str.replace(/[&<>'"]/g, function (ch) {
            var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' };
            return map[ch];
        });
    }

    function toArray(nodeList) {
        var arr = [];
        for (var i = 0; i < nodeList.length; i++) { arr.push(nodeList[i]); }
        return arr;
    }

    function forEachNode(nodeList, fn) {
        for (var i = 0; i < nodeList.length; i++) { fn(nodeList[i], i); }
    }

    function toggleClass(el, cls, force) {
        if (!el) { return; }
        if (force) { el.classList.add(cls); } else { el.classList.remove(cls); }
    }

    function safeStorage(storage) {
        return {
            get: function (key) {
                try { return storage && storage.getItem ? storage.getItem(key) : null; } catch (e) { return null; }
            },
            set: function (key, value) {
                try { if (storage && storage.setItem) { storage.setItem(key, value); } } catch (e) { /* ignore */ }
            }
        };
    }
    function browserStorage(name) {
        try { return window[name]; } catch (e) { return null; }
    }
    var localSafe = safeStorage(browserStorage('localStorage'));
    var sessionSafe = safeStorage(browserStorage('sessionStorage'));

    function safeUrl(value) {
        var url = String(value || '').replace(/^\s+|\s+$/g, '');
        if (/^https?:\/\//i.test(url)) { return url; }
        if (/^(?:\.\/)?[a-z0-9][a-z0-9._/() -]*$/i.test(url) && url.indexOf('..') === -1) { return url; }
        return '#';
    }

    function buildCards(sites) {
        var html = '';
        for (var i = 0; i < sites.length; i++) {
            var site = sites[i];
            var cleanUrl = safeUrl(site.url);
            var cleanDirectUrl = safeUrl(site.direct_url || site.url);
            var url = escapeHtml(cleanUrl);
            var directUrl = escapeHtml(cleanDirectUrl);
            var name = escapeHtml(site.name);
            var icon = escapeHtml(site.icon || 'globe');
            var badgeText = String(site.badge || '').trim();
            var badgeLabel = badgeText || (site.is_new ? 'NEW' : '');
            var badge = badgeLabel ? '<span class="directory-badge">' + escapeHtml(badgeLabel) + '</span>' : '';
            var officialUrl = site.official_url ? safeUrl(site.official_url) : '#';
            var officialLink = officialUrl === '#' ? '' :
                '<a class="card-official" href="' + escapeHtml(officialUrl) + '" target="_blank" rel="noopener noreferrer">Official link</a>';
            var webLink = /^https?:\/\//i.test(cleanDirectUrl);
            var host = webLink ? cleanDirectUrl.replace(/^https?:\/\//i, '').split(/[/?#]/)[0] : cleanDirectUrl.split('/').pop();
            var protocol = webLink ? cleanDirectUrl.split(':')[0].toUpperCase() : 'Download';
            if (/^(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}(?::\d+)?$/.test(host)) { protocol = 'Private IP'; }

            // Note: the copy URL is stored in a data-* attribute (read as plain
            // text via getAttribute) rather than an inline onclick="" handler.
            // Inline event-handler attributes are HTML-entity-decoded by the
            // browser before being run as JS, so embedding untrusted data
            // (e.g. a saved link URL containing a quote character) inside
            // onclick="" can break out of the JS string and execute arbitrary
            // script. Using a data attribute avoids that risk entirely.
            html +=
                '<article class="site-card" data-search="' + escapeHtml([site.name, cleanUrl, cleanDirectUrl, site.official_url, badgeLabel, protocol].join(' ')) + '">' +
                    '<div class="directory-card-top">' +
                    '<div class="card-icon"><i data-lucide="' + icon + '" style="width:20px;height:20px;"></i></div>' +
                    '<span class="card-protocol font-mono">' + protocol + '</span>' +
                    '<button type="button" class="card-copy" title="Copy URL" aria-label="Copy ' + name + ' URL" data-copy-url="' + directUrl + '"><i class="fas fa-copy" aria-hidden="true"></i></button>' +
                    '</div>' +
                    '<h3 class="card-name"><a class="card-open" href="' + url + '" target="_blank" rel="noopener noreferrer">' + name + '<span class="card-open-icon" title="Open link"><i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></span></a></h3>' +
                    badge +
                    '<div class="directory-card-bottom"><span class="card-host" title="' + directUrl + '">' + escapeHtml(host) + '</span>' + officialLink + '</div>' +
                '</article>';
        }
        return html;
    }

    function buildSection(category, index) {
        var title = escapeHtml(category.name);
        var newBadge = category.is_new ? '<span class="new-badge">NEW</span>' : '';
        var sites = Array.isArray(category.links) ? category.links : [];
        return (
            '<section class="category-section" data-category="' + index + '">' +
                '<div class="category-header">' +
                    '<div class="category-bar"></div>' +
                    '<h2 class="category-title">' + title + '</h2>' + newBadge +
                    '<span class="category-count font-mono">' + sites.length + '</span>' +
                '</div>' +
                '<div class="cards-grid">' + buildCards(sites) + '</div>' +
            '</section>'
        );
    }

    var mainContent = document.getElementById('main-content');
    if (mainContent) {
        var sectionsHtml = '';
        for (var ci = 0; ci < categories.length; ci++) {
            sectionsHtml += buildSection(categories[ci], ci);
        }
        mainContent.innerHTML = categories.length ? sectionsHtml :
            '<p class="font-bengali" style="text-align:center;color:var(--text-secondary);padding:3rem 0;">কোনো লিংক এখনো যোগ করা হয়নি।</p>';
    }
    if (mainContent) {
        forEachNode(mainContent.querySelectorAll('.card-copy'), function (btn) {
            btn.addEventListener('click', function (e) {
                copyUrl(e, btn, btn.getAttribute('data-copy-url') || '');
            });
        });
    }
    if (typeof lucide !== 'undefined' && lucide.createIcons) { lucide.createIcons(); }
    var footerYearEl = document.getElementById('footerYear');
    if (footerYearEl) { footerYearEl.textContent = String(new Date().getFullYear()); }

    var searchInput = document.getElementById('searchInput');
    var searchClear = document.getElementById('searchClear');
    var noResults = document.getElementById('noResults');
    var categoryFilters = document.getElementById('categoryFilters');
    var resultCount = document.getElementById('resultCount');
    var activeCategory = 'all';
    var total = 0;
    var filterButtons = '';
    for (var index = 0; index < categories.length; index++) {
        var category = categories[index];
        var count = Array.isArray(category.links) ? category.links.length : 0;
        total += count;
        filterButtons += buildFilter(String(index), category.name, count);
    }

    function buildFilter(value, label, count) {
        return '<button type="button" class="directory-filter" data-filter="' + value + '" aria-pressed="' + (value === 'all') + '">' +
            escapeHtml(label) + ' <span>' + count + '</span></button>';
    }

    if (categoryFilters && categories.length) {
        categoryFilters.innerHTML = buildFilter('all', 'All', total) + filterButtons;
        var filters = categoryFilters.querySelectorAll('.directory-filter');
        forEachNode(filters, function (filter) {
            filter.addEventListener('click', function () {
                activeCategory = filter.getAttribute('data-filter');
                forEachNode(filters, function (button) {
                    button.setAttribute('aria-pressed', String(button === filter));
                });
                runSearch();
            });
        });
    }

    function normalize(str) {
        return String(str || '').replace(/\s+/g, '').toLowerCase();
    }

    function runSearch() {
        var nq = normalize(searchInput ? searchInput.value : '');
        toggleClass(searchClear, 'visible', nq.length > 0);
        var visible = 0;

        forEachNode(document.querySelectorAll('.category-section'), function (section) {
            var matchingCategory = activeCategory === 'all' || section.getAttribute('data-category') === activeCategory;
            var sectionCount = 0;
            forEachNode(section.querySelectorAll('.site-card'), function (card) {
                var show = matchingCategory && normalize(card.getAttribute('data-search')).indexOf(nq) !== -1;
                toggleClass(card, 'hidden', !show);
                if (show) { sectionCount++; }
            });
            section.querySelector('.category-count').textContent = String(sectionCount);
            toggleClass(section, 'hidden', sectionCount === 0);
            visible += sectionCount;
        });

        if (resultCount) { resultCount.textContent = 'Showing ' + visible + ' of ' + total + ' links'; }
        toggleClass(noResults, 'visible', visible === 0 && total > 0);
    }

    if (searchInput) {
        searchInput.addEventListener('input', runSearch);
    }
    runSearch();

    var refreshDirectory = document.getElementById('refreshDirectory');
    if (refreshDirectory) {
        refreshDirectory.addEventListener('click', function () { window.location.reload(); });
    }

    var directoryClock = document.getElementById('directoryClock');
    if (directoryClock) {
        var updateClock = function () {
            var dhakaTime = new Date(Date.now() + 6 * 60 * 60 * 1000);
            directoryClock.textContent = dhakaTime.toISOString().slice(11, 19) + ' Dhaka';
        };
        updateClock();
        window.setInterval(updateClock, 1000);
    }

    var soundButton = document.getElementById('directorySound');
    var AudioContext = window.AudioContext || window.webkitAudioContext;
    var directoryAudio;
    var soundEnabled = false;
    if (soundButton && AudioContext) {
        soundButton.hidden = false;
        soundButton.addEventListener('click', function () {
            if (!directoryAudio) {
                try { directoryAudio = new AudioContext(); } catch (error) { return; }
            }
            soundEnabled = !soundEnabled;
            soundButton.setAttribute('aria-pressed', String(soundEnabled));
            soundButton.querySelector('i').className = soundEnabled ? 'fas fa-volume-high' : 'fas fa-volume-xmark';
            if (soundEnabled && directoryAudio.resume) { directoryAudio.resume().then(playDirectorySound, function () {}); }
        });
    }

    function playDirectorySound() {
        if (!soundEnabled) { return; }
        var now = directoryAudio.currentTime;
        var tone = directoryAudio.createOscillator();
        var volume = directoryAudio.createGain();
        tone.frequency.value = 540;
        volume.gain.setValueAtTime(0.05, now);
        volume.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        tone.connect(volume);
        volume.connect(directoryAudio.destination);
        tone.onended = function () { tone.disconnect(); volume.disconnect(); };
        tone.start(now);
        tone.stop(now + 0.11);
    }
    if (categoryFilters) { categoryFilters.addEventListener('click', playDirectorySound); }
    if (searchClear && searchInput) {
        searchClear.addEventListener('click', function () {
            searchInput.value = '';
            runSearch();
            searchInput.focus();
        });
    }

    function showToast(msg) {
        var t = document.getElementById('toast');
        if (!t) { return; }
        t.textContent = msg;
        t.classList.add('show');
        setTimeout(function () { t.classList.remove('show'); }, 2000);
    }

    // No longer needs to be exposed globally — it's wired up via
    // addEventListener on the copy buttons after they're rendered.
    function copyUrl(e, btn, url) {
        e.preventDefault();
        e.stopPropagation();

        function done() {
            playDirectorySound();
            btn.classList.add('copied');
            btn.innerHTML = '<i class="fas fa-check"></i>';
            showToast('লিংক কপি হয়েছে !');
            setTimeout(function () {
                btn.classList.remove('copied');
                btn.innerHTML = '<i class="fas fa-copy"></i>';
            }, 1800);
        }
        function fail() { showToast('Copy failed'); }

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done, fail);
            return;
        }

        // Fallback for browsers without the Clipboard API (common on old TVs).
        try {
            var temp = document.createElement('textarea');
            temp.value = url;
            temp.style.position = 'fixed';
            temp.style.opacity = '0';
            document.body.appendChild(temp);
            temp.focus();
            temp.select();
            var ok = document.execCommand && document.execCommand('copy');
            document.body.removeChild(temp);
            if (ok) { done(); } else { fail(); }
        } catch (err) {
            fail();
        }
    }

    var themeToggle = document.getElementById('customThemeToggle');
    var themeIcon = document.getElementById('customThemeIcon');
    var currentTheme = localSafe.get('xtreme_theme') || 'dark';

    function applyTheme(theme) {
        var isLight = theme === 'light';
        document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
        toggleClass(document.body, 'light-theme', isLight);
        toggleClass(document.body, 'dark-theme', !isLight);
        toggleClass(document.body, 'dark', !isLight);
        if (themeIcon) { themeIcon.className = theme === 'light' ? 'fas fa-sun' : 'fas fa-moon'; }
        localSafe.set('xtreme_theme', theme);
        currentTheme = theme;
    }
    applyTheme(currentTheme);
    if (themeToggle) {
        themeToggle.addEventListener('click', function () {
            applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
        });
    }

    var hamburger = document.getElementById('hamburger');
    var mobileDrawer = document.getElementById('mobileDrawer');
    var drawerOverlay = document.getElementById('drawerOverlay');
    var drawerClose = document.getElementById('drawerClose');

    function openDrawer() {
        if (mobileDrawer) { mobileDrawer.classList.add('open'); }
        if (drawerOverlay) { drawerOverlay.classList.add('open'); }
        if (mobileDrawer) { mobileDrawer.setAttribute('aria-hidden', 'false'); }
        if (hamburger) { hamburger.setAttribute('aria-expanded', 'true'); }
        document.body.style.overflow = 'hidden';
        if (drawerClose) { drawerClose.focus(); }
    }
    function closeDrawer() {
        if (mobileDrawer) { mobileDrawer.classList.remove('open'); }
        if (drawerOverlay) { drawerOverlay.classList.remove('open'); }
        if (mobileDrawer) { mobileDrawer.setAttribute('aria-hidden', 'true'); }
        if (hamburger) { hamburger.setAttribute('aria-expanded', 'false'); }
        document.body.style.overflow = '';
    }
    if (hamburger) { hamburger.addEventListener('click', openDrawer); }
    if (drawerClose) { drawerClose.addEventListener('click', closeDrawer); }
    if (drawerOverlay) { drawerOverlay.addEventListener('click', closeDrawer); }
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' || e.keyCode === 27) { closeDrawer(); }
    });

    var fabToggle = document.getElementById('fabToggle');
    var fabOptions = document.getElementById('fabOptions');
    if (fabToggle && fabOptions) {
        fabToggle.addEventListener('click', function (e) {
            e.stopPropagation();
            if (fabOptions.classList.contains('active')) {
                fabOptions.classList.remove('active');
            } else {
                fabOptions.classList.add('active');
            }
        });
        document.addEventListener('click', function (e) {
            if (!fabOptions.contains(e.target) && e.target !== fabToggle) {
                fabOptions.classList.remove('active');
            }
        });
    }

    var scrollBtn = document.getElementById('scrollToTop');
    if (scrollBtn) {
        window.addEventListener('scroll', function () {
            toggleClass(scrollBtn, 'visible', window.scrollY > 150);
        });
        scrollBtn.addEventListener('click', function () {
            try {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } catch (e) {
                window.scrollTo(0, 0);
            }
        });
    }

    function showModal(m) {
        m._previousFocus = document.activeElement;
        m.classList.add('show');
        m.setAttribute('aria-hidden', 'false');
        var closeButton = m.querySelector('.js-popup-close');
        if (closeButton) { closeButton.focus(); }
    }
    function hideModal(m) {
        m.classList.remove('show');
        m.setAttribute('aria-hidden', 'true');
        if (m._previousFocus && m._previousFocus.focus) { m._previousFocus.focus(); }
    }

    var supportButton = document.getElementById('directorySupport');
    var supportDialog = document.getElementById('supportDialog');
    if (supportButton && supportDialog) {
        var supportClose = supportDialog.querySelector('.js-popup-close');
        supportButton.addEventListener('click', function () { showModal(supportDialog); });
        supportClose.addEventListener('click', function () { hideModal(supportDialog); });
        supportDialog.addEventListener('click', function (event) {
            if (event.target === supportDialog) { hideModal(supportDialog); }
        });
        supportDialog.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' || event.keyCode === 27) { hideModal(supportDialog); }
            if (event.key !== 'Tab' && event.keyCode !== 9) { return; }
            var links = supportDialog.querySelectorAll('a');
            var last = links[links.length - 1];
            if (event.shiftKey && document.activeElement === supportClose) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                supportClose.focus();
            }
        });
    }

    function popupStorageKey(popup) {
        var today = new Date().toISOString().split('T')[0];
        var frequency = popup.getAttribute('data-frequency') || 'daily';
        var popupId = popup.getAttribute('data-popup-id');
        if (frequency === 'daily') { return 'ksb_popup_daily_' + popupId + '_' + today; }
        if (frequency === 'once') { return 'ksb_popup_once_' + popupId; }
        if (frequency === 'session') { return 'ksb_popup_session_' + popupId; }
        return '';
    }
    function popupSeen(popup) {
        var key = popupStorageKey(popup);
        if (!key) { return false; }
        var store = popup.getAttribute('data-frequency') === 'session' ? sessionSafe : localSafe;
        return store.get(key) === 'seen';
    }
    function markPopupSeen(popup) {
        var key = popupStorageKey(popup);
        if (!key) { return; }
        var store = popup.getAttribute('data-frequency') === 'session' ? sessionSafe : localSafe;
        store.set(key, 'seen');
    }

    var dynamicPopups = toArray(document.querySelectorAll('.dynamic-popup'));
    var popupQueue = [];

    function showNextPopup(delayOverride) {
        if (!popupQueue.length) { return; }
        var nextPopup = popupQueue.shift();
        var delay = (typeof delayOverride === 'number') ? delayOverride : Number(nextPopup.getAttribute('data-delay') || 900);
        setTimeout(function () { showModal(nextPopup); }, delay);
    }

    window.addEventListener('load', function () {
        var queue = [];
        for (var i = 0; i < dynamicPopups.length; i++) {
            if (!popupSeen(dynamicPopups[i])) { queue.push(dynamicPopups[i]); }
        }
        popupQueue = queue;
        showNextPopup();
    });

    forEachNode(dynamicPopups, function (popup) {
        function close() {
            markPopupSeen(popup);
            hideModal(popup);
            showNextPopup(250);
        }
        var closeBtn = popup.querySelector('.js-popup-close');
        if (closeBtn) { closeBtn.addEventListener('click', close); }
        forEachNode(popup.querySelectorAll('a.contact-btn'), function (link) {
            link.addEventListener('click', function () { markPopupSeen(popup); });
        });
        popup.addEventListener('click', function (e) {
            if (e.target === popup) { close(); }
        });
        popup.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' || e.keyCode === 27) { close(); }
        });
    });

    var installBtn = document.getElementById('installAppBtn');
    var deferredInstallPrompt = null;
    window.addEventListener('beforeinstallprompt', function (event) {
        event.preventDefault();
        deferredInstallPrompt = event;
        if (installBtn) { installBtn.hidden = false; }
    });
    if (installBtn) {
        installBtn.addEventListener('click', function () {
            if (!deferredInstallPrompt) { return; }
            deferredInstallPrompt.prompt();
            deferredInstallPrompt.userChoice.then(function () {
                deferredInstallPrompt = null;
                installBtn.hidden = true;
            });
        });
    }
    window.addEventListener('appinstalled', function () {
        deferredInstallPrompt = null;
        if (installBtn) { installBtn.hidden = true; }
        showToast('App installed successfully');
    });

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
            if (document.documentElement.getAttribute('data-pwa') === 'enabled') {
                navigator.serviceWorker.register('./sw.js')['catch'](function () {
                    showToast('Offline mode could not be enabled');
                });
            } else {
                navigator.serviceWorker.getRegistrations().then(function (registrations) {
                    for (var i = 0; i < registrations.length; i++) { registrations[i].unregister(); }
                })['catch'](function () {});
            }
        });
    }

})();
