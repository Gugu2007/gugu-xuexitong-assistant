// ============================================================================
// 模块 03：学习通加密字体 (.font-cxsecret) 四重容灾解密器
// 容灾顺序：永久本地缓存 → 阿里云自托管主源 → 双开源公开源 → 面板手动导入
// ============================================================================

const FontDecryptor = (() => {
    const CACHE_KEY = 'fontTableJson';
    const SOURCE_KEY = 'fontSourceId';
    const SOURCE_PRESETS = Object.freeze([
        { id: 'auto', label: '自动容灾（依次尝试）', url: '' },
        { id: 'gugu', label: '线路 1 · Gugu 自托管（阿里云）', url: 'https://font.gugucloud.top/cx-font-table.json' },
        { id: 'ocsjs', label: '线路 2 · OCSJS CDN（备用）', url: 'https://cdn.ocsjs.com/resources/font/table.json' },
        { id: 'forest', label: '线路 3 · ForestPolice（备用）', url: 'https://www.forestpolice.org/ttf/2.0/table.json' }
    ]);
    const SOURCES = SOURCE_PRESETS.filter((s) => s.url).map((s) => s.url);

    let vendor = null;
    let memTable = null;
    let inflight = null;
    const fontMapCache = new Map();

    function getVendor() {
        if (!vendor) vendor = initFontVendorLibs();
        return vendor;
    }

    function getSelectedSourceId() {
        const saved = Store.getGlobal(SOURCE_KEY, 'auto').trim();
        return SOURCE_PRESETS.some((s) => s.id === saved) ? saved : 'auto';
    }

    function setSelectedSourceId(id) {
        const next = SOURCE_PRESETS.some((s) => s.id === id) ? id : 'auto';
        Store.setGlobal(SOURCE_KEY, next);
        return next;
    }

    function resolveCandidates(sourceId = getSelectedSourceId()) {
        const chosen = SOURCE_PRESETS.find((s) => s.id === sourceId);
        if (chosen && chosen.url) return [chosen];
        return SOURCE_PRESETS.filter((s) => s.url);
    }

    function isValidTable(table) {
        return Boolean(table && typeof table === 'object' && table['6e820cc1'] === 19968 && Object.keys(table).length >= 20000);
    }

    function readCachedTable() {
        if (memTable) return memTable;
        try {
            const raw = Store.getGlobal(CACHE_KEY, '');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (isValidTable(parsed)) {
                memTable = parsed;
                return memTable;
            }
            Store.removeGlobal(CACHE_KEY);
        } catch {
            Store.removeGlobal(CACHE_KEY);
        }
        return null;
    }

    function clearCache() {
        memTable = null;
        fontMapCache.clear();
        Store.removeGlobal(CACHE_KEY);
    }

    function importTableJson(rawText) {
        const parsed = JSON.parse(String(rawText || ''));
        if (!isValidTable(parsed)) {
            throw new Error('字体映射表校验失败：内容不完整或格式不匹配');
        }
        memTable = parsed;
        fontMapCache.clear();
        Store.setGlobal(CACHE_KEY, JSON.stringify(parsed));
        return Object.keys(parsed).length;
    }

    function getCacheStatus() {
        const cached = readCachedTable();
        return cached ? { ready: true, count: Object.keys(cached).length } : { ready: false, count: 0 };
    }

    async function fetchFromSource(url) {
        const xhr = await HttpClient.send({ method: 'GET', url, timeout: 15000 });
        if (xhr.status < 200 || xhr.status >= 300) throw new Error(`HTTP ${xhr.status}`);
        let parsed;
        try {
            parsed = JSON.parse(xhr.responseText);
        } catch {
            throw new Error('返回内容不是有效 JSON');
        }
        if (!isValidTable(parsed)) throw new Error('字体表内容不完整');
        return { parsed, raw: xhr.responseText, count: Object.keys(parsed).length };
    }

    async function testConnectivity(sourceId = getSelectedSourceId()) {
        const candidates = resolveCandidates(sourceId);
        let lastErr = null;
        for (const item of candidates) {
            const start = Date.now();
            try {
                const { parsed, raw, count } = await fetchFromSource(item.url);
                memTable = parsed;
                fontMapCache.clear();
                Store.setGlobal(CACHE_KEY, raw);
                return {
                    ok: true,
                    sourceId: item.id,
                    label: item.label,
                    url: item.url,
                    count,
                    latencyMs: Date.now() - start
                };
            } catch (err) {
                lastErr = err;
            }
        }
        return {
            ok: false,
            sourceId,
            error: lastErr?.message || '所有线路均无法连通'
        };
    }

    async function loadTable(sourceId = getSelectedSourceId()) {
        const cached = readCachedTable();
        if (cached) return cached;
        if (inflight) return inflight;

        inflight = (async () => {
            const candidates = resolveCandidates(sourceId);
            let lastErr = null;
            for (const item of candidates) {
                try {
                    const { parsed, raw } = await fetchFromSource(item.url);
                    memTable = parsed;
                    Store.setGlobal(CACHE_KEY, raw);
                    return memTable;
                } catch (err) {
                    lastErr = err;
                }
            }
            const err = new Error(lastErr?.message
                ? `字体映射表加载失败（${lastErr.message}），请在「播放与系统」切换线路或导入本地 JSON`
                : '字体映射表加载失败，请在「播放与系统」切换线路或导入本地 JSON');
            err.fatal = true;
            err.fontBlocked = true;
            throw err;
        })().finally(() => {
            inflight = null;
        });

        return inflight;
    }

    async function ensureTableReady() {
        const cached = readCachedTable();
        if (cached) return cached;
        return loadTable();
    }

    function base64ToBytes(b64) {
        const bin = window.atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    function extractEmbeddedFont(doc) {
        const { Typr } = getVendor();
        for (const styleEl of doc.querySelectorAll('style')) {
            const css = styleEl.textContent || '';
            if (!css.includes('font-cxsecret')) continue;
            const blocks = (css.match(/@font-face\s*\{[^}]*\}/gi) || []).filter((b) => b.includes('font-cxsecret'));
            const candidates = blocks.length ? blocks : [css];
            for (const block of candidates) {
                const match = block.match(/data:(?!image\/)[^,'"()\s]*;base64,([A-Za-z0-9+/=\s]+)/i);
                if (!match?.[1]) continue;
                try {
                    const b64 = match[1].replace(/\s+/g, '');
                    const parsed = Typr.parse(base64ToBytes(b64));
                    if (parsed?.[0]?.cmap) return { font: parsed[0], sig: `${b64.length}:${b64.slice(0, 48)}:${b64.slice(-48)}` };
                } catch {}
            }
        }
        return null;
    }

    async function decryptDocument(targetDoc = document) {
        const nodes = Array.from(targetDoc.querySelectorAll('.font-cxsecret'));
        if (!nodes.length) return false;

        const extracted = extractEmbeddedFont(targetDoc);
        if (!extracted) return false;

        let cachedMap = fontMapCache.get(extracted.sig);
        if (!cachedMap) {
            const table = await loadTable();
            const { Typr, md5 } = getVendor();
            const charMap = Object.create(null);
            let mappedChars = '';

            for (let code = 19968; code < 40870; code++) {
                const gid = Typr.U.codeToGlyph(extracted.font, code);
                if (!gid) continue;
                const path = Typr.U.glyphToPath(extracted.font, gid);
                const hash = md5(JSON.stringify(path)).slice(24);
                if (typeof table[hash] === 'number') {
                    const src = String.fromCharCode(code);
                    charMap[src] = String.fromCharCode(table[hash]);
                    mappedChars += src;
                }
            }
            if (!mappedChars) return false;
            const escaped = mappedChars.replace(/[\\\]^-]/g, '\\$&');
            cachedMap = { charMap, re: new RegExp(`[${escaped}]`, 'g') };
            if (fontMapCache.size >= 8) {
                const firstKey = fontMapCache.keys().next().value;
                fontMapCache.delete(firstKey);
            }
            fontMapCache.set(extracted.sig, cachedMap);
        }

        const { charMap, re } = cachedMap;
        const active = Array.from(targetDoc.querySelectorAll('.font-cxsecret'));
        const topNodes = active.filter((el) => !active.some((other) => other !== el && other.contains(el)));

        for (const root of topNodes) {
            const walker = targetDoc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            let textNode;
            while ((textNode = walker.nextNode())) {
                const tag = textNode.parentNode?.tagName;
                if (tag === 'SCRIPT' || tag === 'STYLE') continue;
                const before = textNode.nodeValue;
                if (before) {
                    const after = before.replace(re, (ch) => charMap[ch] || ch);
                    if (after !== before) textNode.nodeValue = after;
                }
            }
        }

        for (const el of active) el.classList.remove('font-cxsecret');
        return true;
    }

    return {
        SOURCE_PRESETS,
        SOURCES,
        getSelectedSourceId,
        setSelectedSourceId,
        isValidTable,
        getCacheStatus,
        clearCache,
        importTableJson,
        testConnectivity,
        loadTable,
        ensureTableReady,
        decryptDocument
    };
})();
