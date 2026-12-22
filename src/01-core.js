// ============================================================================
// 模块 01：核心配置、隔离存储、HTTP 封装、DOM 工具与运行守护
// ============================================================================

const ANSWER_SEP = '¦';
const PAGE_WIN = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

const DEFAULTS = Object.freeze({
    rate: 1,
    intervalSec: 2.5,
    delayEnabled: true,
    autoSubmit: true,
    forceSubmit: false,
    autoNextCourse: true,
    reviewMode: false,
    redoMode: false,
    examAutoNext: false,
    highlightOnly: false,
    appendAnswer: true
});

const SWITCH_KEYS = [
    'delayEnabled', 'reviewMode', 'autoNextCourse',
    'autoSubmit', 'forceSubmit', 'examAutoNext',
    'highlightOnly', 'appendAnswer', 'redoMode'
];

const LOG_COLORS = Object.freeze({
    red: '#dc2626',
    green: '#059669',
    blue: '#2563eb',
    yellow: '#ca8a04',
    orange: '#ea580c',
    purple: '#7c3aed',
    pink: '#db2777',
    gray: '#64748b'
});

const Store = (() => {
    const PREFIX = 'GuguCourse.';

    function siteNamespace() {
        try {
            let host = location.hostname.toLowerCase();
            if (host === 'xuexitong.com' || host.endsWith('.xuexitong.com')) host = 'chaoxing.com';
            const match = host.match(/([^.]+\.(?:com|net|org|edu)\.cn|[^.]+\.[^.]+)$/i);
            return (match ? match[0] : host) + ':';
        } catch {
            return '';
        }
    }

    function isSensitive(key) {
        return key === 'apiKey' || key.endsWith('.apiKey') || key === 'bochaApiKey';
    }

    function isGmOnly(key) {
        return isSensitive(key)
            || key === 'fontTableJson'
            || key === 'cachedModels'
            || key.endsWith('.cachedModels')
            || key.startsWith('courseRelay.');
    }

    function getSite(name, fallback = null) {
        const fullKey = siteNamespace() + PREFIX + name;
        try {
            const val = GM_getValue(fullKey);
            if (val !== undefined && val !== null) return String(val);
        } catch {}
        try {
            const localVal = window.localStorage.getItem(PREFIX + name);
            if (localVal !== null) {
                try { GM_setValue(fullKey, localVal); } catch {}
                return localVal;
            }
        } catch {}
        return fallback;
    }

    function setSite(name, value) {
        const str = String(value ?? '');
        const fullKey = siteNamespace() + PREFIX + name;
        try { GM_setValue(fullKey, str); } catch {}
        try { window.localStorage.setItem(PREFIX + name, str); } catch {}
    }

    function removeSite(name) {
        const fullKey = siteNamespace() + PREFIX + name;
        try { GM_deleteValue(fullKey); } catch {}
        try { window.localStorage.removeItem(PREFIX + name); } catch {}
    }

    function getGlobal(name, fallback = '') {
        const fullKey = PREFIX + name;
        try {
            const val = GM_getValue(fullKey);
            if (val !== undefined && val !== null) return String(val);
        } catch {}
        if (isGmOnly(name)) return fallback;
        try {
            const localVal = window.localStorage.getItem(fullKey);
            if (localVal !== null) return localVal;
        } catch {}
        return fallback;
    }

    function setGlobal(name, value) {
        const str = String(value ?? '');
        const fullKey = PREFIX + name;
        const secret = isSensitive(name);
        const gmOnly = isGmOnly(name);
        try {
            GM_setValue(fullKey, str);
        } catch {
            if (secret) return false;
        }
        if (gmOnly) {
            if (secret && getGlobal(name, '') !== str) return false;
            try { window.localStorage.removeItem(fullKey); } catch {}
        } else {
            try { window.localStorage.setItem(fullKey, str); } catch {}
        }
        return true;
    }

    function removeGlobal(name) {
        const fullKey = PREFIX + name;
        try { GM_deleteValue(fullKey); } catch {}
        try { window.localStorage.removeItem(fullKey); } catch {}
    }

    function getBool(name, fallback) {
        const raw = getSite(name, null);
        return raw === null ? Boolean(fallback) : raw === 'true';
    }

    function getNumber(name, fallback, min = -Infinity, max = Infinity) {
        const raw = parseFloat(getSite(name, ''));
        if (!Number.isFinite(raw)) return fallback;
        return Math.min(max, Math.max(min, raw));
    }

    function watchSite(name, callback) {
        try {
            if (typeof GM_addValueChangeListener === 'function') {
                GM_addValueChangeListener(siteNamespace() + PREFIX + name, (_k, _oldVal, nextVal) => {
                    try { callback(nextVal === undefined ? null : String(nextVal)); } catch (err) {
                        console.error('[Gugu] 配置同步失败:', name, err);
                    }
                });
            }
        } catch {}
    }

    function watchGlobal(name, callback) {
        try {
            if (typeof GM_addValueChangeListener === 'function') {
                GM_addValueChangeListener(PREFIX + name, (_k, _oldVal, nextVal) => {
                    try { callback(nextVal === undefined ? null : String(nextVal)); } catch (err) {
                        console.error('[Gugu] 全局配置同步失败:', name, err);
                    }
                });
            }
        } catch {}
    }

    function ensureDefaults() {
        for (const key of SWITCH_KEYS) {
            if (getSite(key, null) === null) setSite(key, DEFAULTS[key] ? 'true' : 'false');
        }
    }

    return {
        PREFIX,
        getSite,
        setSite,
        removeSite,
        getGlobal,
        setGlobal,
        removeGlobal,
        getBool,
        getNumber,
        watchSite,
        watchGlobal,
        ensureDefaults,
        isPaused: () => getBool('isPaused', false),
        isDelayEnabled: () => getBool('delayEnabled', DEFAULTS.delayEnabled),
        isReviewMode: () => getBool('reviewMode', DEFAULTS.reviewMode),
        isRedoMode: () => getBool('redoMode', DEFAULTS.redoMode),
        isHighlightOnly: () => getBool('highlightOnly', DEFAULTS.highlightOnly),
        isAppendAnswer: () => getBool('appendAnswer', DEFAULTS.appendAnswer),
        isAutoSubmit: () => getBool('autoSubmit', DEFAULTS.autoSubmit),
        isForceSubmit: () => getBool('forceSubmit', DEFAULTS.forceSubmit),
        isAutoNextCourse: () => getBool('autoNextCourse', DEFAULTS.autoNextCourse),
        isExamAutoNext: () => getBool('examAutoNext', DEFAULTS.examAutoNext),
        getRate: () => {
            const n = getNumber('rate', DEFAULTS.rate, 0.25, 16);
            return n > 0 ? n : 1;
        },
        getIntervalMs: (extraMs = 0) => {
            const extra = Number.isFinite(extraMs) && extraMs > 0 ? extraMs : 0;
            if (!getBool('delayEnabled', DEFAULTS.delayEnabled)) {
                return 150 + (extra ? Math.min(extra, 400) : 0);
            }
            return Math.round(getNumber('intervalSec', DEFAULTS.intervalSec, 0, 60) * 1000) + extra;
        },
        getRandomDelayMs: () => (getBool('delayEnabled', DEFAULTS.delayEnabled) ? Math.floor(Math.random() * 3001) : 0)
    };
})();

const HttpClient = (() => {
    function request(options) {
        let settled = false;
        let handle = null;
        let timer = null;

        function finish(kind, payload) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            const fn = options[kind] || options.onerror;
            if (typeof fn === 'function') fn(payload);
        }

        const req = { ...options };
        for (const kind of ['onload', 'onerror', 'onabort', 'ontimeout']) {
            req[kind] = (event) => finish(kind, event);
        }

        timer = setTimeout(() => {
            finish('ontimeout', new Error('请求超时'));
            try { handle?.abort?.(); } catch {}
        }, (Number(options.timeout) || 15000) + 1000);

        try {
            handle = GM_xmlhttpRequest(req);
        } catch (err) {
            finish('onerror', err);
        }

        return {
            abort() {
                if (settled) return;
                finish('onabort', new Error('请求已取消'));
                try { handle?.abort?.(); } catch {}
            }
        };
    }

    function send(options) {
        return new Promise((resolve, reject) => {
            request({
                ...options,
                onload: resolve,
                onerror: (err) => reject(err instanceof Error ? err : new Error('网络请求失败')),
                ontimeout: () => reject(new Error('请求超时')),
                onabort: () => reject(new Error('请求已取消'))
            });
        });
    }

    return { request, send };
})();

const Dom = (() => {
    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    async function waitWhilePaused(checkAbort) {
        while (Store.isPaused()) {
            if (checkAbort && checkAbort()) return false;
            await sleep(1000);
        }
        return !(checkAbort && checkAbort());
    }

    function qs(selector, root = document) {
        return root ? root.querySelector(selector) : null;
    }

    function qsa(selector, root = document) {
        return root ? Array.from(root.querySelectorAll(selector)) : [];
    }

    function getCookie(name) {
        const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
        return match ? match[1] : '';
    }

    function getAccountUid() {
        return [getCookie('_uid'), getCookie('UID')].find((v) => /^\d+$/.test(v || '') && Number(v) > 0 && Number(v) <= 2147483647) || '';
    }

    function escapeHtml(text) {
        return String(text ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function decodeHtml(text) {
        return String(text ?? '')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&amp;/g, '&');
    }

    function formatLogHtml(text, plain = false) {
        if (plain) return escapeHtml(text);
        return String(text ?? '').split(/(<img\b[^>]*>)/i).map((part, idx) => {
            if (idx % 2 === 0) return escapeHtml(part);
            const m = part.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
            const url = m ? (m[1] || m[2] || m[3] || '') : '';
            return url ? `<img src="${escapeHtml(url)}" style="max-width:100%">` : '[图片]';
        }).join('');
    }

    function isVisible(node) {
        if (!node || !node.isConnected) return false;
        const win = node.ownerDocument?.defaultView || window;
        const style = win.getComputedStyle ? win.getComputedStyle(node) : null;
        if (style && (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)) {
            return false;
        }
        const rect = node.getBoundingClientRect ? node.getBoundingClientRect() : null;
        return Boolean(rect && (rect.width > 0 || rect.height > 0));
    }

    function frameDoc(frame) {
        if (!frame) return null;
        try {
            return frame.contentDocument || frame.contentWindow?.document || null;
        } catch {
            return null;
        }
    }

    function isCrossOriginError(err) {
        return Boolean(err && (err.name === 'SecurityError' || /Blocked a frame|cross-origin frame|Permission denied/i.test(err.message || '')));
    }

    function waitForSelector(selector, timeoutMs = 30000, root = document) {
        const limit = Number(timeoutMs) > 0 ? Number(timeoutMs) : 30000;
        return new Promise((resolve) => {
            const existing = root.querySelector(selector);
            if (existing) return resolve(existing);
            const start = Date.now();
            const timer = setInterval(() => {
                const hit = root.querySelector(selector);
                if (hit) {
                    clearInterval(timer);
                    resolve(hit);
                } else if (Date.now() - start >= limit) {
                    clearInterval(timer);
                    resolve(null);
                }
            }, 400);
        });
    }

    async function waitInFrame(iframe, selector, intervalMs = 1000, maxAttempts = 30, onSlow) {
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const doc = frameDoc(iframe);
            const el = doc?.querySelector(selector);
            if (el) return el;
            if (attempt % 15 === 0 && typeof onSlow === 'function') onSlow(Math.round((attempt * intervalMs) / 1000));
            await sleep(intervalMs);
        }
        return null;
    }

    function setNativeValue(element, value) {
        if (!element) return;
        const text = value == null ? '' : String(value);
        try {
            const win = element.ownerDocument?.defaultView || window;
            const proto = element.tagName === 'SELECT'
                ? win.HTMLSelectElement?.prototype
                : element.tagName === 'TEXTAREA'
                    ? win.HTMLTextAreaElement?.prototype
                    : win.HTMLInputElement?.prototype;
            const setter = proto && Object.getOwnPropertyDescriptor(proto, 'value')?.set;
            if (setter) setter.call(element, text);
            else element.value = text;
        } catch {
            element.value = text;
        }
        try {
            const win = element.ownerDocument?.defaultView || window;
            element.dispatchEvent(new win.Event('input', { bubbles: true }));
            element.dispatchEvent(new win.Event('change', { bubbles: true }));
            element.dispatchEvent(new win.Event('blur', { bubbles: true }));
        } catch {}
        if (element.tagName === 'SELECT') {
            element.setAttribute('value', text);
            try {
                const pageJq = element.ownerDocument?.defaultView?.jQuery || element.ownerDocument?.defaultView?.$;
                if (pageJq) pageJq(element).trigger('chosen:updated').trigger('liszt:updated');
            } catch {}
        }
    }

    function parseUrlParams(search = location.search) {
        const result = {};
        const params = new URLSearchParams(search);
        for (const [k, v] of params.entries()) result[k] = v;
        return result;
    }

    function getPanelDocument() {
        let cur = window;
        try {
            while (true) {
                if (cur.document.getElementById('gg-panel')) return cur.document;
                if (cur === cur.parent) break;
                cur = cur.parent;
            }
        } catch {}
        return document;
    }

    function getStudyWindow() {
        let cur = PAGE_WIN;
        try {
            while (cur) {
                if (cur.location.pathname.includes('/mycourse/studentstudy')) return cur;
                if (cur === cur.parent) break;
                cur = cur.parent;
            }
        } catch {}
        return PAGE_WIN.top;
    }

    function getCardsDocument(studyWin) {
        try {
            if (studyWin.location.pathname.includes('/knowledge/cards')) return studyWin.document;
            for (let i = 0; i < studyWin.frames.length; i++) {
                const doc = getCardsDocument(studyWin.frames[i]);
                if (doc) return doc;
            }
        } catch {}
        return null;
    }

    function extractMArgJson(doc = PAGE_WIN.document) {
        for (const script of doc.scripts) {
            if (script.src) continue;
            const src = script.textContent || '';
            if (!src.includes('mArg') || src.includes('==UserScript==')) continue;
            for (const m of src.matchAll(/\bmArg\s*=\s*(?=\{)/g)) {
                const start = m.index + m[0].length;
                let depth = 0;
                let inString = false;
                for (let i = start; i < src.length; i++) {
                    const ch = src[i];
                    if (inString && ch === '\\') { i++; continue; }
                    if (ch === '"') inString = !inString;
                    if (inString) continue;
                    if (ch === '{') depth++;
                    if (ch === '}' && --depth === 0) {
                        const raw = src.slice(start, i + 1);
                        try {
                            const parsed = JSON.parse(raw);
                            if (Array.isArray(parsed.attachments)) return parsed;
                        } catch {}
                        break;
                    }
                }
            }
        }
        return null;
    }

    return {
        sleep,
        waitWhilePaused,
        qs,
        qsa,
        getCookie,
        getAccountUid,
        escapeHtml,
        decodeHtml,
        formatLogHtml,
        isVisible,
        frameDoc,
        isCrossOriginError,
        waitForSelector,
        waitInFrame,
        setNativeValue,
        parseUrlParams,
        getPanelDocument,
        getStudyWindow,
        getCardsDocument,
        extractMArgJson
    };
})();

const LogBus = (() => {
    function getScrollState(logEl) {
        if (logEl._ggScroll) return logEl._ggScroll;
        const state = { follow: true, hasNew: false, lastTop: logEl.scrollTop, latest: null };
        logEl._ggScroll = state;

        const refreshBtn = () => {
            const btn = logEl.ownerDocument.getElementById('gg-log-latest');
            if (!btn) return;
            btn.hidden = state.follow;
            btn.textContent = state.hasNew ? '有新提示 · 回到最新' : '回到最新';
        };
        const pauseFollow = () => {
            if (!state.follow) return;
            state.follow = false;
            refreshBtn();
        };

        state.refreshBtn = refreshBtn;
        state.resume = () => {
            state.follow = true;
            state.hasNew = false;
            if (state.latest && state.latest.parentNode === logEl && state.latest !== logEl.lastChild) {
                logEl.appendChild(state.latest);
            }
            if (logEl.clientHeight > 0) logEl.scrollTop = logEl.scrollHeight;
            state.lastTop = logEl.scrollTop;
            refreshBtn();
        };

        logEl.addEventListener('wheel', (e) => {
            if (e.deltaY < 0 && logEl.scrollHeight > logEl.clientHeight) pauseFollow();
        }, { passive: true });

        logEl.addEventListener('scroll', () => {
            const top = logEl.scrollTop;
            if (logEl.clientHeight === 0 || top === state.lastTop) return;
            const prev = state.lastTop;
            state.lastTop = top;
            if (top < prev - 1) {
                pauseFollow();
                return;
            }
            if (top > prev && logEl.scrollHeight - logEl.clientHeight - top <= 12) {
                if (!state.follow || state.hasNew) {
                    state.follow = true;
                    state.hasNew = false;
                    refreshBtn();
                }
            }
        }, { passive: true });

        const btn = logEl.ownerDocument.getElementById('gg-log-latest');
        if (btn) btn.addEventListener('click', state.resume);

        const view = logEl.ownerDocument.defaultView;
        if (view?.ResizeObserver) {
            new view.ResizeObserver(() => {
                if (state.follow && logEl.clientHeight > 0) state.resume();
            }).observe(logEl);
        }
        return state;
    }

    function follow(logEl, row) {
        const state = getScrollState(logEl);
        state.latest = row;
        if (state.follow) state.resume();
        else {
            state.hasNew = true;
            state.refreshBtn();
        }
    }

    function clear(initialMsg = '') {
        const logEl = Dom.getPanelDocument().getElementById('gg-log');
        if (!logEl) return;
        logEl.replaceChildren();
        const state = getScrollState(logEl);
        state.latest = null;
        state.resume();
        if (initialMsg) log(Dom.escapeHtml(initialMsg), 'gray');
    }

    function log(htmlMsg, color = 'gray') {
        const time = new Date().toLocaleTimeString();
        const hex = LOG_COLORS[color] || color || '#334155';
        const doc = Dom.getPanelDocument();
        const row = doc.createElement('p');
        row.innerHTML = `<span class="gg-time">[${time}]</span><span class="gg-msg" style="color:${hex};">${htmlMsg}</span>`;
        const logEl = doc.getElementById('gg-log');
        if (logEl) {
            getScrollState(logEl);
            logEl.appendChild(row);
            while (logEl.childElementCount > 300) logEl.firstElementChild.remove();
            follow(logEl, row);
        }
        return row;
    }

    function update(row, htmlMsg, color = 'gray') {
        if (!row) return;
        const logEl = row.parentNode;
        if (logEl && logEl.id === 'gg-log') getScrollState(logEl);
        const hex = LOG_COLORS[color] || color || '#334155';
        const msgSpan = row.querySelector('.gg-msg');
        if (msgSpan) {
            msgSpan.style.color = hex;
            msgSpan.innerHTML = htmlMsg;
        }
        if (logEl && logEl.id === 'gg-log') follow(logEl, row);
    }

    return { log, update, clear };
})();

const EnvGuard = (() => {
    let antiSleepActive = false;
    const rateListeners = new Set();

    function initPageEnvironment() {
        try {
            Object.defineProperty(PAGE_WIN, 'onblur', {
                get: () => () => {},
                set: () => {}
            });
            document.hasFocus = () => true;
            Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
            Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
        } catch {}
    }

    function startAntiSleep() {
        if (antiSleepActive) return;
        try {
            if (window !== top && top._ggAntiSleepActive) return;
        } catch {}
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        let ctx;
        try {
            ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            gain.gain.value = 0;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
        } catch {
            return;
        }
        antiSleepActive = true;
        try { if (window === top) top._ggAntiSleepActive = true; } catch {}
        const resume = () => { try { if (ctx.state === 'suspended') ctx.resume(); } catch {} };
        for (const ev of ['visibilitychange', 'click', 'keydown', 'touchstart']) {
            document.addEventListener(ev, resume, true);
        }
    }

    function installStudyGuards(win = PAGE_WIN) {
        if (!win) return null;
        try {
            if (win._ggGuardInstalled) return win._ggGuardTimer || null;
            win._ggGuardInstalled = true;
        } catch {}
        const patch = () => {
            try {
                if (typeof win.checkJob === 'function' && !win._ggCheckJobPatched) {
                    win._ggCheckJobPatched = true;
                    win.checkJob = () => false;
                }
            } catch {}
            try {
                if (win.PCount && typeof win.PCount.next === 'function' && !win.PCount._ggPatched) {
                    const orig = win.PCount.next;
                    win.PCount.next = function () {
                        if (win._ggAllowAutoJump) {
                            win._ggAllowAutoJump = false;
                            return orig.apply(this, arguments);
                        }
                        return false;
                    };
                    win.PCount._ggPatched = true;
                }
            } catch {}
        };
        patch();
        const timer = setInterval(patch, 1500);
        try { win._ggGuardTimer = timer; } catch {}
        return timer;
    }

    function onRateChange(fn) {
        rateListeners.add(fn);
        return () => rateListeners.delete(fn);
    }

    function notifyRateChange() {
        for (const fn of [...rateListeners]) {
            try { fn(); } catch (err) { console.error('[Gugu] 应用倍速失败:', err); }
        }
    }

    return { initPageEnvironment, startAntiSleep, installStudyGuards, onRateChange, notifyRateChange };
})();
