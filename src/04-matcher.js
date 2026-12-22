// ============================================================================
// 模块 04：题干清洗、多级答案匹配引擎与视觉题目卡片合成
// ============================================================================

const AnswerMatcher = (() => {
    const LEAD_IN_RE = /^(?:(?:参考|正确)?答案\s*[是为]?\s*[:：]?\s*|正确\s*(?:[是为]\s*[:：]?|[:：])\s*|选择?\s*[:：]?\s*)/;
    const JUDGE_LEAD_IN_RE = /^(?:(?:参考|正确)?答案|判断(?:结果)?|结论)\s*(?:[是为]\s*[:：]?|[:：])?\s*/;
    const PLACEHOLDER_RE = /^(?:\[(?:图片|公式图|公式)\]|图片|公式)+$/;

    function cleanHtmlText(html, keepEntities = false) {
        if (!html) return '';
        const str = String(html)
            .replace(/<(?!img)[\s\S]*?>/g, '')
            .replace(/^(?:\s|&nbsp;)*【.*?】\s*/, '')
            .replace(/\s*（\d+\.\d+分）$/, '')
            .replace(/&nbsp;/g, '')
            .trim();
        return keepEntities ? str : Dom.decodeHtml(str);
    }

    function cleanQuestionHtml(html) {
        if (!html) return '';
        const str = String(html)
            .replace(/<(?!img)[\s\S]*?>/g, '')
            .replace(/^(?:\s|&nbsp;)*【.*?】\s*/, '')
            .replace(/\s*（\d+\.\d+分）$/, '')
            .replace(/^(?:\s|&nbsp;)*\d+(?:\s|&nbsp;)*(?:[.．](?!\d)|、)/, '')
            .replace(/&nbsp;/g, '')
            .replace('javascript:void(0);', '')
            .split(/\r?\n/)
            .map((line) => line.replace(/[ \t]+$/, '').replace(/^[ \t]*\t+[ \t]*/, '').replace(/\t+/g, ' '))
            .join('\n')
            .trim();
        return Dom.decodeHtml(str);
    }

    function normalizeOption(text) {
        let s = String(text ?? '').trim().replace(LEAD_IN_RE, '').trim();
        s = s.replace(/^[A-Z]\s*[.、．:：)]\s*/i, '');
        if (/^[A-Z]\s+\S/i.test(s)) s = s.replace(/^[A-Z]\s+/i, '');
        return s.replace(/\s+/g, '').toLowerCase().trim();
    }

    function isPlaceholder(text) {
        const clean = normalizeOption(text);
        return !clean || PLACEHOLDER_RE.test(clean);
    }

    function similarity(a, b) {
        if (!a && !b) return 1;
        if (!a || !b) return 0;
        const s1 = a.toLowerCase().trim();
        const s2 = b.toLowerCase().trim();
        if (s1 === s2) return 1;
        if (!s1.length || !s2.length || s1.length * s2.length > 1000000) return 0;
        let prev = Array.from({ length: s2.length + 1 }, (_, j) => j);
        let curr = new Array(s2.length + 1);
        for (let i = 1; i <= s1.length; i++) {
            curr[0] = i;
            for (let j = 1; j <= s2.length; j++) {
                curr[j] = s1[i - 1] === s2[j - 1]
                    ? prev[j - 1]
                    : 1 + Math.min(prev[j], curr[j - 1], prev[j - 1]);
            }
            [prev, curr] = [curr, prev];
        }
        return 1 - prev[s2.length] / Math.max(s1.length, s2.length);
    }

    function splitAnswers(answer) {
        return String(answer ?? '')
            .split(ANSWER_SEP)
            .map((p) => p.trim())
            .filter(Boolean);
    }

    function splitMultiAnswers(answer) {
        const raw = String(answer ?? '').trim();
        if (!raw) return [];
        if (raw.includes(ANSWER_SEP)) return splitAnswers(raw);
        if (/[\r\n]/.test(raw)) {
            const lines = raw.split(/\r?\n+/).map((p) => p.trim()).filter(Boolean);
            if (lines.length > 1) return lines;
        }
        return [raw];
    }

    function parseLetterIndexes(answer, optionCount, isMultiple) {
        const raw = String(answer ?? '').trim().replace(LEAD_IN_RE, '').trim();
        if (!raw) return [];
        const parts = (isMultiple ? splitMultiAnswers(raw) : splitAnswers(raw)).filter(Boolean);
        const indexes = new Set();

        for (const part of parts) {
            const clean = part.replace(/^[(（\[【\s]+|[)）\]】.、．:：;\s]+$/g, '');
            if (/^[A-Za-z]$/.test(clean)) {
                const idx = clean.toUpperCase().charCodeAt(0) - 65;
                if (idx >= 0 && idx < optionCount) indexes.add(idx);
                continue;
            }
            if (isMultiple) {
                const tokens = clean.split(/[\s,，、;；/|&+和与及]+/).filter(Boolean);
                if (tokens.length > 1 && tokens.every((t) => /^[A-Za-z]$/.test(t))) {
                    for (const t of tokens) {
                        const idx = t.toUpperCase().charCodeAt(0) - 65;
                        if (idx >= 0 && idx < optionCount) indexes.add(idx);
                    }
                    continue;
                }
                if (/^[A-Za-z]{2,8}$/.test(clean) && new Set(clean.toUpperCase()).size === clean.length) {
                    const mapped = [...clean.toUpperCase()].map((c) => c.charCodeAt(0) - 65);
                    if (mapped.every((i) => i >= 0 && i < optionCount)) {
                        mapped.forEach((i) => indexes.add(i));
                    }
                    continue;
                }
                const prefixMatch = clean.match(/^([A-Za-z])\s*[.、．:：)]/);
                if (prefixMatch) {
                    const idx = prefixMatch[1].toUpperCase().charCodeAt(0) - 65;
                    if (idx >= 0 && idx < optionCount) indexes.add(idx);
                }
            } else {
                const prefixMatch = clean.match(/^([A-Za-z])\s*[.、．:：)]/);
                if (prefixMatch) {
                    const idx = prefixMatch[1].toUpperCase().charCodeAt(0) - 65;
                    if (idx >= 0 && idx < optionCount) indexes.add(idx);
                }
            }
        }
        return [...indexes].sort((a, b) => a - b);
    }

    function parseJudgeBool(answer) {
        const text = String(answer ?? '')
            .trim()
            .replace(JUDGE_LEAD_IN_RE, '')
            .replace(/^[A-Za-z]\s*[.、．:：)\s]+\s*/, '')
            .replace(/[。！!.，,；;()（）]/g, '')
            .trim();
        if (/^(?:正确|对|是|true|t|yes|y|√|✓|1)$/i.test(text)) return true;
        if (/^(?:错误|错|否|不对|不正确|false|f|no|n|×|✕|✗|0)$/i.test(text)) return false;
        if (/(?:正确|是对的|为真)/.test(text) && !/(?:错误|不正确|不对)/.test(text)) return true;
        if (/(?:错误|不对|不正确|为假)/.test(text)) return false;
        return null;
    }

    function normalizeJudgeOption(text) {
        return String(text ?? '')
            .trim()
            .replace(/^[A-Z](?:\s*[.、．:：)]\s*|\s+)/i, '')
            .replace(/\s+/g, '')
            .toLowerCase()
            .trim();
    }

    function matchJudge(options, answer, _hasPicture = false) {
        const bool = parseJudgeBool(answer);
        if (bool !== null) {
            for (let i = 0; i < options.length; i++) {
                const norm = normalizeJudgeOption(options[i]);
                if (bool && /^(?:正确|对|是|true|√|✓)$/i.test(norm)) return i;
                if (!bool && /^(?:错误|错|否|false|×|✕|✗)$/i.test(norm)) return i;
            }
        }
        const letters = parseLetterIndexes(answer, options.length, false);
        if (letters.length === 1) return letters[0];
        return -1;
    }

    function matchChoices(options, answer, isMultiple = false, hasPicture = false) {
        if (!options.length || !answer) return [];
        const normOpts = options.map(normalizeOption);
        const parts = isMultiple ? splitMultiAnswers(answer) : [String(answer).trim()];
        const normParts = parts.map(normalizeOption).filter(Boolean);
        const hasSingleLetterOpt = options.some((o) => /^[A-Za-z]$/.test(String(o || '').trim()));

        // 1. 精确文本匹配
        const exact = [];
        for (const p of normParts) {
            const idx = normOpts.findIndex((o, i) => !isPlaceholder(options[i]) && o === p);
            if (idx !== -1 && !exact.includes(idx)) exact.push(idx);
        }
        if (exact.length && (!isMultiple || exact.length === normParts.length)) {
            return exact.sort((a, b) => a - b);
        }

        // 2. 明确选项字母匹配（图片题或无单字母选项内容时）
        if (!hasSingleLetterOpt || hasPicture) {
            const letters = parseLetterIndexes(answer, options.length, isMultiple);
            if (letters.length && (isMultiple || letters.length === 1)) {
                return letters;
            }
        }

        // 3. 包含关系匹配
        const contained = [];
        for (const p of normParts) {
            if (p.length < 2) continue;
            const hits = [];
            normOpts.forEach((o, i) => {
                if (!isPlaceholder(options[i]) && o.length >= 2 && (o.includes(p) || p.includes(o))) hits.push(i);
            });
            if (hits.length === 1 && !contained.includes(hits[0])) contained.push(hits[0]);
        }
        if (contained.length) return isMultiple ? contained.sort((a, b) => a - b) : [contained[0]];

        // 4. 相似度匹配（Levenshtein）
        const threshold = 0.5;
        if (!isMultiple) {
            let bestIdx = -1;
            let bestScore = 0;
            for (let i = 0; i < options.length; i++) {
                if (isPlaceholder(options[i])) continue;
                const score = similarity(normOpts[i], normParts[0] || '');
                if (score > bestScore) { bestScore = score; bestIdx = i; }
            }
            return bestScore >= threshold ? [bestIdx] : [];
        }

        const fuzzy = [];
        for (const p of normParts) {
            let bestIdx = -1;
            let bestScore = 0;
            for (let i = 0; i < options.length; i++) {
                if (isPlaceholder(options[i])) continue;
                const score = similarity(normOpts[i], p);
                if (score > bestScore) { bestScore = score; bestIdx = i; }
            }
            if (bestScore >= threshold && !fuzzy.includes(bestIdx)) fuzzy.push(bestIdx);
        }
        return fuzzy.sort((a, b) => a - b);
    }

    function splitSequence(answer, expectedCount) {
        const text = String(answer || '').trim();
        if (/^\[[\s\S]*\]$/.test(text)) {
            try {
                const arr = JSON.parse(text);
                if (Array.isArray(arr) && arr.length === expectedCount) return arr.map((v) => String(v).trim());
            } catch {}
        }
        const bySep = splitAnswers(text);
        if (bySep.length === expectedCount) return bySep;
        if (expectedCount > 1) {
            const byPunct = text.split(/[,，、;；\s\r\n]+/).map((p) => p.trim()).filter(Boolean);
            if (byPunct.length === expectedCount) return byPunct;
            const letters = text.replace(/[^A-Za-z]/g, '');
            if (letters.length === expectedCount && /^[A-Za-z\s,，、;；\-]+$/.test(text)) {
                return letters.toUpperCase().split('');
            }
        }
        return bySep;
    }

    function splitTextAnswers(answer, expectedCount, isFillBlank) {
        const text = String(answer || '').trim();
        if (/^\[[\s\S]*\]$/.test(text)) {
            try {
                const arr = JSON.parse(text);
                if (Array.isArray(arr) && arr.length && arr.every((v) => typeof v === 'string' || typeof v === 'number')) {
                    const mapped = arr.map((v) => String(v).trim());
                    if (mapped.length === expectedCount) return mapped;
                    if (expectedCount === 1) return [mapped.join('\n')];
                }
            } catch {}
        }
        if (expectedCount === 1) {
            return [isFillBlank ? splitAnswers(text).join('、') : text];
        }
        if (text.includes(ANSWER_SEP)) return splitAnswers(text);
        if (isFillBlank) return text.split(/\r?\n+/).map((p) => p.trim()).filter(Boolean);
        return [text];
    }

    return {
        cleanHtmlText,
        cleanQuestionHtml,
        normalizeOption,
        isPlaceholder,
        similarity,
        splitAnswers,
        parseLetterIndexes,
        parseJudgeBool,
        matchJudge,
        matchChoices,
        splitSequence,
        splitTextAnswers
    };
})();

const VisualPacker = (() => {
    function collectImages(roots, excludedSelector) {
        const list = [];
        const items = Array.isArray(roots) ? roots : (roots ? [roots] : []);
        for (const node of items) {
            if (!node) continue;
            const imgs = node.tagName === 'IMG' ? [node] : Array.from(node.querySelectorAll('img'));
            for (const img of imgs) {
                if (excludedSelector && img.closest(excludedSelector)) continue;
                if (!list.includes(img)) list.push(img);
            }
        }
        return list;
    }

    function imageUrls(img) {
        const urls = [];
        const lazy = ['data-original', 'data-src'].filter((a) => img.hasAttribute(a));
        for (const attr of (lazy.length ? lazy : ['src'])) {
            const val = img.getAttribute(attr);
            if (!val?.trim()) continue;
            try {
                const u = new URL(val, img.baseURI);
                if (['https:', 'http:', 'data:', 'blob:'].includes(u.protocol) && !urls.includes(u.href)) {
                    urls.push(u.href);
                }
            } catch {}
        }
        if (!lazy.length && img.currentSrc && !urls.includes(img.currentSrc)) urls.push(img.currentSrc);
        return urls;
    }

    async function loadBitmap(img, cache) {
        const urls = imageUrls(img);
        const cur = img.currentSrc || img.src;
        if (urls.includes(cur) && img.complete && img.naturalWidth) {
            try {
                const testCanvas = img.ownerDocument.createElement('canvas');
                testCanvas.width = 2;
                testCanvas.height = 2;
                const testCtx = testCanvas.getContext('2d');
                if (testCtx) {
                    testCtx.drawImage(img, 0, 0, 1, 1);
                    testCtx.getImageData(0, 0, 1, 1);
                    return img;
                }
            } catch {}
        }
        for (const url of urls) {
            if (!cache.has(url)) {
                cache.set(url, fetchAsImage(url, img.ownerDocument).catch(() => null));
            }
            const loaded = await cache.get(url);
            if (loaded) return loaded;
        }
        return null;
    }

    async function fetchAsImage(url, doc) {
        let src = url;
        if (!/^(?:data|blob):/.test(url)) {
            const host = new URL(url).hostname;
            if (!['chaoxing.com', 'xuexitong.com', 'cldisk.com'].some((d) => host === d || host.endsWith('.' + d))) {
                return null;
            }
            const xhr = await HttpClient.send({ method: 'GET', url, responseType: 'blob', timeout: 6000 });
            if (xhr.status < 200 || xhr.status >= 300 || !xhr.response) return null;
            src = URL.createObjectURL(xhr.response);
        }
        return new Promise((resolve) => {
            const el = doc.createElement('img');
            const finish = (val) => {
                clearTimeout(timer);
                el.onload = el.onerror = null;
                if (src !== url) URL.revokeObjectURL(src);
                resolve(val);
            };
            const timer = setTimeout(() => finish(null), 4000);
            el.onload = () => finish(el.naturalWidth ? el : null);
            el.onerror = () => finish(null);
            el.src = src;
        });
    }

    async function renderCard(typeTitle, blocks) {
        const allImgs = Array.from(new Set(blocks.flatMap((b) => b.images || [])));
        if (!allImgs.length) return null;
        const cache = new Map();
        const loaded = await Promise.all(allImgs.map((img) => loadBitmap(img, cache)));
        if (loaded.some((x) => !x)) return null;
        const imgMap = new Map(allImgs.map((img, i) => [img, loaded[i]]));

        const canvas = allImgs[0].ownerDocument.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const width = 1000;
        const pad = 28;
        let y = pad;
        const ops = [];

        const pushText = (text, x, font, color, lh) => {
            ctx.font = font;
            for (const para of String(text).split('\n')) {
                let line = '';
                for (const ch of para) {
                    if (line && ctx.measureText(line + ch).width > width - pad - x) {
                        ops.push({ text: line, x, y, font, color });
                        y += lh;
                        line = '';
                    }
                    line += ch;
                }
                ops.push({ text: line, x, y, font, color });
                y += lh;
            }
        };

        pushText(`【${typeTitle || '题目'}】`, pad, 'bold 30px sans-serif', '#173b6c', 45);
        for (const block of blocks) {
            const x = pad + (block.label ? 48 : 0);
            if (block.label) pushText(block.label, pad, 'bold 27px sans-serif', '#173b6c', block.text ? 0 : 36);
            if (block.text) pushText(block.text, x, '25px sans-serif', '#151515', 36);
            for (const node of (block.images || [])) {
                const bmp = imgMap.get(node);
                const s = Math.min(2, (width - pad - x) / bmp.naturalWidth, 1800 / bmp.naturalHeight);
                const w = bmp.naturalWidth * s;
                const h = bmp.naturalHeight * s;
                ops.push({ bmp, x, y, w, h });
                y += h + 10;
            }
            y += 14;
        }

        const height = y + pad;
        let scale = Math.min(1, 4800 / height);
        for (let attempt = 0; attempt < 5; attempt++, scale *= 0.82) {
            const targetW = Math.max(1, Math.ceil(width * scale));
            const targetH = Math.max(1, Math.ceil(height * scale));
            canvas.width = targetW;
            canvas.height = targetH;
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, width + 2, height + 2);
            ctx.textBaseline = 'top';
            for (const op of ops) {
                if (op.bmp) ctx.drawImage(op.bmp, op.x, op.y, op.w, op.h);
                else {
                    ctx.font = op.font;
                    ctx.fillStyle = op.color;
                    ctx.fillText(op.text, op.x, op.y);
                }
            }
            for (const q of [0.82, 0.72, 0.62]) {
                const dataUrl = canvas.toDataURL('image/jpeg', q);
                if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= 200000) return dataUrl;
            }
        }
        return null;
    }

    function buildPrompt(opts, stemNodes, choiceNodes = []) {
        const stemImgs = Array.isArray(opts.stemImages) ? opts.stemImages : collectImages(stemNodes);
        const choiceImgs = choiceNodes.map((n) => collectImages(n));
        const extraBlocks = Array.isArray(opts.pictureBlocks) ? opts.pictureBlocks : [];
        const hasImages = stemImgs.length > 0 || choiceImgs.some((g) => g.length > 0) || extraBlocks.some((b) => b.images?.length > 0);
        const baseSpec = {
            type: opts.type,
            question: opts.question,
            options: opts.options || [],
            answerFormat: opts.answerFormat || '',
            preserveWhitespace: Boolean(opts.preserveWhitespace),
            display: opts.question || (hasImages ? '[图片题]' : '')
        };
        if (!hasImages) return baseSpec;

        const isMultiple = opts.multiple ?? /多选|多项|不定项/.test(opts.type || '');
        const imgFormat = choiceNodes.length
            ? (isMultiple ? `仅返回选项字母，多个字母用 '${ANSWER_SEP}' 分隔` : '仅返回一个选项字母')
            : opts.answerFormat;

        return {
            ...baseSpec,
            hasPicture: true,
            async prepareImage() {
                const blocks = [{ text: opts.question || '见附图', images: stemImgs }];
                choiceNodes.forEach((node, idx) => {
                    const label = String.fromCharCode(65 + idx) + '.';
                    const text = (opts.options?.[idx] || '').replace(/^[A-Z]\s*[.、．:：)]\s*/i, '').trim();
                    blocks.push({ label, text, images: choiceImgs[idx] || [] });
                });
                for (const b of extraBlocks) blocks.push(b);
                const dataUrl = await renderCard(opts.type, blocks);
                if (!dataUrl) return { ...baseSpec, hasPicture: false };
                return {
                    ...baseSpec,
                    hasPicture: true,
                    question: (opts.question || '请仔细阅读附图中的题目和选项') + '\n[已附题目图片]',
                    answerFormat: imgFormat,
                    image: dataUrl
                };
            }
        };
    }

    return { collectImages, imageUrls, renderCard, buildPrompt };
})();
