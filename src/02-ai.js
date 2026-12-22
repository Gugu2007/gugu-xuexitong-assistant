// ============================================================================
// 模块 02：多协议自定义 AI 网关（OpenAI / Anthropic / Gemini + Bocha 联网）
// ============================================================================

const AiGateway = (() => {
    let nextAllowedAt = 0;
    const compatCache = new Map();

    function protocolLabel(protocol) {
        if (protocol === 'anthropic') return 'Anthropic';
        if (protocol === 'gemini') return 'Gemini';
        return 'OpenAI';
    }

    function activeProtocol() {
        const p = Store.getGlobal('aiProtocol', 'openai');
        return ['anthropic', 'gemini'].includes(p) ? p : 'openai';
    }

    function profileKey(protocol, field) {
        return protocol === 'openai' ? field : `${protocol}.${field}`;
    }

    function getProfileFields(protocol) {
        return ['baseUrl', 'apiKey', 'model'].map((f) => Store.getGlobal(profileKey(protocol, f), '').trim());
    }

    function normalizeEffort(val) {
        const s = String(val || '').trim().toLowerCase();
        return ['low', 'high', 'max'].includes(s) ? s : 'low';
    }

    function getConfig() {
        const protocol = activeProtocol();
        const [baseUrl, apiKey, model] = getProfileFields(protocol);
        const rawProvider = Store.getGlobal('webSearchProvider', 'builtin').trim().toLowerCase();
        return {
            protocol,
            baseUrl,
            apiKey,
            model,
            reasoningEffort: normalizeEffort(Store.getGlobal('reasoningEffort', 'low')),
            webSearchEnabled: Store.getGlobal('webSearchEnabled', 'false') === 'true',
            webSearchProvider: rawProvider === 'bocha' ? 'bocha' : 'builtin',
            bochaApiKey: Store.getGlobal('bochaApiKey', '').trim()
        };
    }

    function isLocalEndpoint(rawUrl) {
        try {
            let u = String(rawUrl || '').trim();
            if (!u) return false;
            if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
            const host = new URL(u.replace(/#$/, '')).hostname.toLowerCase();
            return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
        } catch {
            return false;
        }
    }

    function normalizePrefix(rawBase) {
        let url = String(rawBase || '').trim();
        if (!url) return '';
        if (!/^https?:\/\//i.test(url)) {
            const isLan = /^(?:localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)(?::|\/|$)/i.test(url);
            url = (isLan ? 'http://' : 'https://') + url;
        }
        return url;
    }

    function buildEndpoint(base, protocol = 'openai', model = '', listing = false) {
        const raw = normalizePrefix(base);
        if (!raw) return '';
        const forceRaw = raw.endsWith('#');
        const cleaned = forceRaw ? raw.slice(0, -1) : raw;
        try {
            const url = new URL(cleaned);
            if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.hash) return '';
            if (forceRaw && !listing) return cleaned.replace(/\/+$/, '');
            let path = url.pathname.replace(/\/+$/, '');
            const root = path.replace(/\/(?:chat\/completions|messages|models(?:\/[^/]+:generateContent)?)$/i, '');
            const explicit = root !== path;
            path = root;
            if (!explicit && !/\/v\d+(?:(?:beta|alpha)\d*)?$/i.test(path) && !(protocol === 'openai' && /\/openai$/i.test(path))) {
                path += protocol === 'gemini' ? '/v1beta' : '/v1';
            }
            if (listing) {
                path += '/models';
            } else if (protocol === 'anthropic') {
                path += '/messages';
            } else if (protocol === 'gemini') {
                const id = String(model || '').trim().replace(/^models\//, '');
                if (!id) return '';
                path += '/models/' + encodeURIComponent(id) + ':generateContent';
            } else {
                path += '/chat/completions';
            }
            url.pathname = path;
            url.hash = '';
            return url.href;
        } catch {
            return '';
        }
    }

    function buildHeaders(protocol, key, listing = false) {
        const headers = { Accept: 'application/json' };
        if (!listing) headers['Content-Type'] = 'application/json';
        if (protocol === 'anthropic') {
            headers['anthropic-version'] = '2023-06-01';
            headers['anthropic-dangerous-direct-browser-access'] = 'true';
        }
        if (key) {
            if (protocol === 'anthropic') headers['x-api-key'] = key;
            else if (protocol === 'gemini') headers['x-goog-api-key'] = key;
            else headers.Authorization = 'Bearer ' + key;
        }
        return headers;
    }

    function parseModelIds(obj, protocol) {
        const rows = [
            obj?.data, obj?.models, obj?.data?.models, obj?.data?.items,
            obj?.data?.data, obj?.items, obj?.result?.models, obj?.result, obj
        ].find(Array.isArray);
        if (!rows) return [];
        const ids = [];
        for (const item of rows) {
            if (protocol === 'gemini' && Array.isArray(item?.supportedGenerationMethods) && !item.supportedGenerationMethods.includes('generateContent')) {
                continue;
            }
            let id = typeof item === 'string' ? item : (item?.id || item?.name || item?.model || '');
            id = String(id).trim();
            if (protocol === 'gemini') id = id.replace(/^models\//, '');
            if (id) ids.push(id);
        }
        return ids;
    }

    async function fetchModelPage(url, headers, timeout) {
        const xhr = await HttpClient.send({ method: 'GET', url: url.href, headers, timeout, redirect: 'error' });
        if (xhr.finalUrl && new URL(xhr.finalUrl, url).origin !== url.origin) {
            throw new Error('模型列表发生跨域重定向，请检查 Base URL');
        }
        let data = xhr.response;
        if (!data || typeof data !== 'object') {
            try { data = JSON.parse(String(xhr.responseText || data || '').replace(/^\uFEFF/, '')); } catch { data = null; }
        }
        return { status: xhr.status, data };
    }

    async function discoverModels(endpoint, protocol, key, isStillCurrent) {
        const native = protocol === 'anthropic';
        const official = native && new URL(endpoint).hostname === 'api.anthropic.com';
        const url = new URL(endpoint);
        const ids = new Set();
        const seen = new Set();
        let headers = buildHeaders(protocol, key, true);
        let more = false;

        if (native) url.searchParams.set('limit', '100');
        else if (protocol === 'gemini') url.searchParams.set('pageSize', '100');

        for (let page = 0; page < 5; page++) {
            const href = url.href;
            if (seen.has(href)) break;
            seen.add(href);
            let res = await fetchModelPage(url, headers, 15000);
            if (!isStillCurrent()) return null;

            if (!page && native && !official && key && !headers.Authorization && [401, 403].includes(res.status)) {
                headers = { ...headers, Authorization: 'Bearer ' + key };
                res = await fetchModelPage(url, headers, 15000);
                if (!isStillCurrent()) return null;
            }
            if (res.status < 200 || res.status >= 300) {
                if ([401, 403].includes(res.status)) throw new Error(`HTTP ${res.status}：请核对当前协议的 API Key 和权限`);
                if (res.status === 404) throw new Error('HTTP 404：未找到模型列表接口，请核对 Base URL 或手动填写模型名');
                throw new Error(`HTTP ${res.status}：拉取模型失败`);
            }
            if (!res.data || typeof res.data !== 'object') throw new Error('模型列表返回格式无效');

            for (const id of parseModelIds(res.data, protocol)) ids.add(id);
            const meta = res.data.data && !Array.isArray(res.data.data) ? res.data.data : res.data;
            const token = res.data.nextPageToken;
            const cursor = meta.last_id;
            more = Boolean(token) || meta.has_more === true;
            const next = token || cursor;
            if (!more || !next || (protocol !== 'gemini' && !native)) break;
            if (protocol === 'gemini' && !token) break;
            url.searchParams.set(token ? 'pageToken' : 'after_id', next);
        }

        const all = Array.from(ids);
        const claude = all.filter((id) => /claude/i.test(id));
        return {
            ids: native && claude.length ? [...claude, ...all.filter((id) => !/claude/i.test(id))] : all,
            claude: claude.length,
            more
        };
    }

    function buildNativeBody(cfg, messages, opts) {
        const isGemini = cfg.protocol === 'gemini';
        const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
        const convertParts = (content) => {
            const blocks = Array.isArray(content) ? content : [{ type: 'text', text: content }];
            return blocks.map((block) => {
                if (block.type === 'text') return isGemini ? { text: block.text } : block;
                const match = /^data:(image\/[\w.+-]+);base64,(.+)$/i.exec(block.image_url?.url || '');
                if (!match) throw new Error('图片编码无效');
                return isGemini
                    ? { inlineData: { mimeType: match[1], data: match[2] } }
                    : { type: 'image', source: { type: 'base64', media_type: match[1], data: match[2] } };
            });
        };
        const turns = messages.filter((m) => m.role !== 'system');
        if (isGemini) {
            const body = { contents: turns.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: convertParts(m.content) })) };
            if (system) body.systemInstruction = { parts: [{ text: system }] };
            if (opts.builtinSearch) body.tools = [{ google_search: {} }];
            return body;
        }
        const body = {
            model: cfg.model,
            max_tokens: 4096,
            messages: turns.map((m) => ({ role: m.role, content: convertParts(m.content) }))
        };
        if (system) body.system = system;
        if (opts.builtinSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 1 }];
        return body;
    }

    function buildChatBody(cfg, chatUrl, messages, reqOpts = {}) {
        if (cfg.protocol === 'anthropic' || cfg.protocol === 'gemini') {
            return buildNativeBody(cfg, messages, reqOpts);
        }
        let modelName = cfg.model;
        const lowerUrl = String(chatUrl || '').toLowerCase();
        const body = { messages, stream: false };
        if (reqOpts.builtinSearch) {
            if (lowerUrl.includes('openrouter.ai')) {
                if (!/:online$/i.test(modelName)) modelName += ':online';
            } else if (lowerUrl.includes('dashscope.aliyuncs.com') || /(?:^|\/)qwen/i.test(modelName)) {
                body.enable_search = true;
            } else if (lowerUrl.includes('open.bigmodel.cn') || /(?:^|\/)glm-/i.test(modelName)) {
                body.tools = [{ type: 'web_search', web_search: { enable: true } }];
            } else {
                body.web_search_options = { search_context_size: 'medium' };
            }
        }
        body.model = modelName;
        if (reqOpts.effort) body.reasoning_effort = reqOpts.effort;
        else body.temperature = 0.1;
        return body;
    }

    function nextCompatibleOpts(protocol, errDetail, curOpts) {
        const err = String(errDetail || '').toLowerCase();
        if (protocol !== 'openai') {
            if (curOpts.builtinSearch && /search|tool|搜索/i.test(err)) {
                return { builtinSearch: false, reason: '模型不支持原生联网，已切换常规模式' };
            }
            return null;
        }
        const effort = curOpts.effort || '';
        const search = Boolean(curOpts.builtinSearch);
        if (/web_search|enable_search|search_context|tools|:online|grounding/.test(err) && search) {
            return { effort, builtinSearch: false, reason: '接口不支持原生搜索参数，已回退常规请求' };
        }
        if (/reasoning_effort|reasoning|effort|thinking/.test(err) && effort) {
            if (effort === 'max') return { effort: 'xhigh', builtinSearch: search, reason: '降级思考强度 max → xhigh' };
            if (effort === 'xhigh') return { effort: 'high', builtinSearch: search, reason: '降级思考强度 xhigh → high' };
            return { effort: '', builtinSearch: search, reason: '接口不支持思考强度参数，已切回标准模式' };
        }
        if (effort === 'max') return { effort: 'high', builtinSearch: search, reason: '拒绝 max 参数，自动降级为 high' };
        if (search) return { effort, builtinSearch: false, reason: '拒绝扩展联网参数，已回退常规请求' };
        if (effort) return { effort: '', builtinSearch: false, reason: '拒绝思考强度参数，已回退标准请求' };
        return null;
    }

    function parseHttpError(xhr) {
        const text = String(xhr?.responseText || '').trim();
        if (!text) return '服务器未返回错误详情';
        try {
            const obj = JSON.parse(text);
            if (obj?.error) return typeof obj.error === 'string' ? obj.error : (obj.error.message || JSON.stringify(obj.error));
            if (obj?.message || obj?.msg || obj?.detail) return String(obj.message || obj.msg || obj.detail);
        } catch {}
        return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    }

    function extractContent(responseText, preserveWhitespace = false) {
        const raw = String(responseText ?? '');
        if (!raw.trim()) return { content: '', error: '接口返回内容为空' };
        let extracted = '';
        let json = null;
        try { json = JSON.parse(raw); } catch {}

        if (json && typeof json === 'object') {
            if (json.error) {
                return { content: '', error: typeof json.error === 'string' ? json.error : (json.error.message || JSON.stringify(json.error)) };
            }
            if (Array.isArray(json.candidates) || json.promptFeedback) {
                const cand = json.candidates?.[0];
                const reason = json.promptFeedback?.blockReason || cand?.finishReason;
                if (reason && String(reason).toUpperCase() !== 'STOP') return { content: '', error: 'Gemini 未完整返回：' + reason };
                extracted = (Array.isArray(cand?.content?.parts) ? cand.content.parts : [])
                    .filter((p) => !p?.thought && typeof p?.text === 'string')
                    .map((p) => p.text)
                    .join('');
            } else if (Array.isArray(json.content)) {
                if (json.stop_reason && !['end_turn', 'stop_sequence'].includes(String(json.stop_reason).toLowerCase())) {
                    return { content: '', error: 'Anthropic 未完整返回：' + json.stop_reason };
                }
                extracted = json.content.filter((p) => p?.type === 'text' && typeof p.text === 'string').map((p) => p.text).join('');
            } else {
                const choice = Array.isArray(json.choices) ? json.choices[0] : null;
                if (['length', 'content_filter'].includes(String(choice?.finish_reason || '').toLowerCase())) {
                    return { content: '', error: '响应被截断或过滤，请检查模型配置' };
                }
                const msg = choice && (choice.message || choice.delta);
                if (msg && typeof msg.content === 'string') extracted = msg.content;
                else if (msg && Array.isArray(msg.content)) {
                    extracted = msg.content.map((p) => (typeof p === 'string' ? p : (p?.type === 'text' && p.text ? p.text : ''))).join('');
                } else if (typeof choice?.text === 'string') extracted = choice.text;
                else if (typeof json.output_text === 'string') extracted = json.output_text;
                else if (typeof json.result === 'string') extracted = json.result;
            }
        } else if (/(?:^|\n)\s*data:\s*/.test(raw)) {
            const chunks = [];
            let complete = false;
            for (const line of raw.split(/\r?\n/)) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const payload = trimmed.slice(5).trim();
                if (payload === '[DONE]') { complete = true; break; }
                if (!payload || payload[0] !== '{') continue;
                try {
                    const chunk = JSON.parse(payload);
                    if (chunk?.error) return { content: '', error: chunk.error.message || JSON.stringify(chunk.error) };
                    const c0 = Array.isArray(chunk?.choices) ? chunk.choices[0] : null;
                    const fr = String(c0?.finish_reason || '').toLowerCase();
                    if (['length', 'content_filter'].includes(fr)) return { content: '', error: '流式响应被截断或过滤' };
                    if (fr === 'stop') complete = true;
                    const piece = c0?.delta?.content || c0?.message?.content || c0?.text || '';
                    if (typeof piece === 'string') chunks.push(piece);
                } catch {}
            }
            if (!complete && !chunks.length) return { content: '', error: '流式响应提前中断' };
            extracted = chunks.join('');
        } else {
            return { content: '', error: '响应不是有效的 JSON 格式：' + raw.slice(0, 100) };
        }

        let cleaned = String(extracted || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
        if (/<think>/i.test(cleaned) && !/<\/think>/i.test(cleaned)) {
            cleaned = cleaned.replace(/<think>[\s\S]*$/i, '');
        }
        if (!cleaned.trim()) return { content: '', error: '接口未返回有效正文' };

        if (preserveWhitespace) {
            cleaned = cleaned.replace(/^\s*```[^\n]*\r?\n/, '').replace(/\r?\n```\s*$/, '');
            return { content: cleaned, error: cleaned.trim() ? '' : '接口返回空代码' };
        }

        cleaned = cleaned.trim();
        if (/^```[^\n]*\r?\n[\s\S]*\r?\n```$/.test(cleaned)) {
            cleaned = cleaned.replace(/^```[^\n]*\r?\n/, '').replace(/\r?\n```$/, '').trim();
        }
        cleaned = cleaned.replace(/^(?:正确答案|标准答案|参考答案|最终答案|答案)\s*(?:是|为)?\s*[:：]\s*/i, '').trim();
        cleaned = cleaned.replace(/。$/, '');
        return { content: cleaned, error: cleaned.trim() ? '' : '接口返回空答案' };
    }

    function buildBochaQuery(payload) {
        let parsed = null;
        try { parsed = typeof payload === 'string' ? JSON.parse(payload) : payload; } catch {}
        const rawQ = parsed && typeof parsed === 'object' && parsed.question != null ? String(parsed.question) : String(payload || '');
        let cleaned = rawQ
            .replace(/\[(?:大题背景|小题\d+|图片|公式图|空\d+|已附题目图片)\]/g, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!cleaned || cleaned === '见附图') return '';
        if (cleaned.length < 64 && Array.isArray(parsed?.options) && parsed.options.length) {
            const words = parsed.options.slice(0, 4)
                .map((o) => String(o || '').replace(/^[A-Z]\s*[.、．:：)]\s*/i, '').replace(/\[(?:图片|公式图)\]/g, '').trim())
                .filter((s) => s.length > 1 && s.length <= 32);
            if (words.length) cleaned += ' ' + words.join(' ');
        }
        return cleaned.slice(0, 180).trim();
    }

    async function searchBocha(query, apiKey) {
        if (!query) return { ok: false, emptyQuery: true, context: '', error: '无有效搜索词' };
        if (!apiKey) return { ok: false, context: '', error: '未填写 Bocha API Key' };
        try {
            const xhr = await HttpClient.send({
                method: 'POST',
                url: 'https://api.bochaai.com/v1/web-search',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
                data: JSON.stringify({ query, summary: true, count: 5, freshness: 'noLimit' }),
                timeout: 12000
            });
            let obj = null;
            try { obj = JSON.parse(xhr.responseText); } catch {}
            if (xhr.status >= 200 && xhr.status < 300 && obj) {
                if (obj.code && Number(obj.code) !== 200 && !obj.data && !obj.webPages) {
                    return { ok: false, context: '', error: obj.message || obj.msg || `Bocha 错误码 ${obj.code}` };
                }
                const pages = Array.isArray(obj?.data?.webPages?.value)
                    ? obj.data.webPages.value
                    : (Array.isArray(obj?.webPages?.value) ? obj.webPages.value : []);
                const items = pages.slice(0, 5).map((item, idx) => {
                    const title = String(item?.name || '').replace(/\s+/g, ' ').trim();
                    const text = String(item?.summary || item?.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 340);
                    return (!title && !text) ? '' : `[${idx + 1}] ${title ? title + '：' : ''}${text}`;
                }).filter(Boolean);
                return { ok: true, count: items.length, context: items.join('\n') };
            }
            return { ok: false, context: '', error: String(obj?.message || obj?.msg || obj?.error?.message || `HTTP ${xhr.status}`) };
        } catch (err) {
            return { ok: false, context: '', error: err.message || 'Bocha 搜索失败' };
        }
    }

    function buildMessages(qTypeCode, promptObj, imageDataUrl, preserveWhitespace, searchContext) {
        const systemPrompt = preserveWhitespace
            ? '你是一个严谨的在线课程编程题自动作答助手。必须只输出符合题目语言要求的可执行完整代码，保留正确缩进和换行，严禁输出 Markdown 代码块围栏或任何额外解释。'
            : `你是一个精准的在线课程作业与考试答题助手。必须严格遵守【作答格式要求】，仅输出最终标准答案本身。严禁输出分析过程、解析说明、“答案：”前缀、引用链接或多余标点。多个答案必须严格使用字符 "${ANSWER_SEP}" 分隔。`;

        const qType = String(promptObj.type || '题目').trim();
        const qText = String(promptObj.question || '').trim();
        const options = Array.isArray(promptObj.options) ? promptObj.options : [];
        const lines = [`【题型】${qType}`, `【题目】\n${qText}`];

        const singleLetterOpt = options.some((o) => /^[A-Za-z]$/.test(String(o || '').trim()));
        if (options.length) {
            const formatted = options.map((o, idx) => {
                const clean = String(o ?? '').trim();
                if (singleLetterOpt || /^[A-Z]\s*[.、．:：)]\s*/i.test(clean) || /^\d+\s*:\s*/.test(clean)) return clean;
                return `${String.fromCharCode(65 + idx)}. ${clean}`;
            });
            lines.push('【选项】\n' + formatted.join('\n'));
        }
        if (searchContext) {
            lines.push('【联网搜索参考资料】\n（仅供核实事实，若与题目无关则以自身知识为准，最终答案严禁带引用编号）：\n' + searchContext);
        }

        let rule = String(promptObj.answerFormat || '').trim();
        if (!imageDataUrl) {
            if (qTypeCode === 0 || (!rule && /单[项选]*选/.test(qType))) {
                rule = singleLetterOpt
                    ? '单选题：选项本身为单个字母，请直接输出唯一正确的选项文本本身，不要输出解释或标点。'
                    : '单选题：请直接输出唯一正确选项的完整文本内容（不带“A.”前缀；若选项仅含图片占位符，则输出对应单个字母如 A），不要输出任何解释。';
            } else if (qTypeCode === 1 || /多[项选]*选|不定项/.test(qType)) {
                rule = singleLetterOpt
                    ? `多选题：直接输出所有正确选项内容文本，多个答案严格用 '${ANSWER_SEP}' 分隔，不要换行或解释。`
                    : `多选题：直接输出所有正确选项完整文本（不带“A.”前缀；若选项仅含图片占位符则输出选项字母），多个答案严格用 '${ANSWER_SEP}' 分隔，不要换行或解释。`;
            } else if (qTypeCode === 3 || /判断|是非/.test(qType)) {
                rule = '判断题：只回答“正确”或“错误”两个字，不要输出标点或解释。';
            } else if (qTypeCode === 2) {
                rule = `填空题：直接输出填空纯文本答案；多个空按顺序严格用 '${ANSWER_SEP}' 分隔，不要输出题号、JSON 中括号或解释。`;
            } else if (preserveWhitespace) {
                rule = '编程题：只返回完整代码，保留缩进换行，不要使用 Markdown 代码围栏或解释。';
            } else if (!rule) {
                rule = '请直接给出准确简洁的纯文本最终答案，不要输出“答案：”前缀或多余分析。';
            }
        }
        lines.push('【作答格式要求】' + rule);

        const userText = lines.join('\n\n');
        const userContent = imageDataUrl
            ? [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: imageDataUrl } }]
            : userText;

        return [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
        ];
    }

    function makeInterruptError(sourceHref) {
        const paused = Store.isPaused() && location.href === sourceHref;
        const err = new Error(paused ? '已暂停，等待恢复后重试本题' : '页面已变化，本次请求已取消');
        if (paused) err.paused = true;
        return err;
    }

    function getCompatCacheKey(cfg, chatUrl, useBuiltin) {
        return `${cfg.protocol}|${chatUrl}|${cfg.model}|${cfg.reasoningEffort}|${useBuiltin ? 1 : 0}`;
    }

    async function askQuestion(qTypeCode, promptSpec, meta = null) {
        const prepared = typeof promptSpec.prepareImage === 'function'
            ? await promptSpec.prepareImage()
            : promptSpec;
        if (promptSpec && typeof promptSpec === 'object') {
            promptSpec._usedPicture = Boolean(prepared?.image);
        }

        const preserveWhitespace = Boolean(prepared.preserveWhitespace);
        const display = prepared.display || prepared.question || '';
        const prefix = meta
            ? `${meta.index != null ? `第${meta.index + 1}${meta.total ? '/' + meta.total : ''}题 ` : ''}[${Dom.escapeHtml(meta.typeName || '题目')}] `
            : '';
        LogBus.log(`${prefix}题目: ${Dom.formatLogHtml(display)}`, 'pink');

        const cfg = getConfig();
        const chatUrl = buildEndpoint(cfg.baseUrl, cfg.protocol, cfg.model, false);
        const label = `${cfg.model || '未配置模型'} · ${protocolLabel(cfg.protocol)}`;
        const logRow = LogBus.log(
            `<span class="gg-spinner"></span>AI (${Dom.escapeHtml(label)}) 思考中`,
            'gray'
        );

        if (!chatUrl || !cfg.model || (!cfg.apiKey && !isLocalEndpoint(cfg.baseUrl))) {
            const msg = '未完成自定义 AI 配置，请在「AI 设置」填写 Base URL、API Key 与模型名称';
            LogBus.update(logRow, msg, 'red');
            const err = new Error(msg);
            err.fatal = true;
            throw err;
        }

        const sourceHref = location.href;
        const interrupted = () => location.href !== sourceHref || Store.isPaused();

        const intervalMs = Store.isDelayEnabled() ? Store.getIntervalMs(0) : 0;
        if (intervalMs <= 0) {
            nextAllowedAt = 0;
        } else {
            const now = Date.now();
            const waitMs = Math.max(0, nextAllowedAt - now);
            nextAllowedAt = Math.max(now, nextAllowedAt) + intervalMs;
            if (waitMs > 0) {
                LogBus.update(logRow, `答题节流等待 ${Math.round(waitMs / 1000)}s 后发起请求...`, 'gray');
                await Dom.sleep(waitMs);
            }
        }
        if (interrupted()) {
            const err = makeInterruptError(sourceHref);
            LogBus.update(logRow, err.message, 'orange');
            throw err;
        }

        let searchContext = '';
        const useBocha = cfg.webSearchEnabled && cfg.webSearchProvider === 'bocha';
        const useBuiltin = cfg.webSearchEnabled && cfg.webSearchProvider === 'builtin';
        if (useBocha) {
            const query = buildBochaQuery(prepared);
            if (!cfg.bochaApiKey) {
                LogBus.log('已开启 Bocha 搜索但未填 Bocha Key，本次直接作答', 'orange');
            } else if (query) {
                LogBus.update(logRow, '<span class="gg-spinner"></span>正在通过 Bocha 检索资料...', 'blue');
                const sRes = await searchBocha(query, cfg.bochaApiKey);
                if (interrupted()) {
                    const err = makeInterruptError(sourceHref);
                    LogBus.update(logRow, err.message, 'orange');
                    throw err;
                }
                if (sRes.ok && sRes.context) searchContext = sRes.context;
                else if (!sRes.ok && !sRes.emptyQuery) {
                    LogBus.log(`Bocha 检索未生效（${Dom.escapeHtml(sRes.error)}），回退直接作答`, 'orange');
                }
            }
        }

        const messages = buildMessages(qTypeCode, prepared, prepared.image || null, preserveWhitespace, searchContext);
        const headers = buildHeaders(cfg.protocol, cfg.apiKey, false);
        const cacheKey = getCompatCacheKey(cfg, chatUrl, useBuiltin);
        let reqOpts = compatCache.get(cacheKey)
            ? { ...compatCache.get(cacheKey) }
            : { effort: cfg.reasoningEffort, builtinSearch: useBuiltin };

        const tags = [cfg.model, protocolLabel(cfg.protocol)];
        if (cfg.protocol === 'openai' && reqOpts.effort) tags.push('思考:' + reqOpts.effort.toUpperCase());
        if (reqOpts.builtinSearch) tags.push('原生联网');
        else if (useBocha && searchContext) tags.push('Bocha已检索');

        let xhr = null;
        for (let attempt = 0; attempt <= 3; attempt++) {
            if (interrupted()) {
                const err = makeInterruptError(sourceHref);
                LogBus.update(logRow, err.message, 'orange');
                throw err;
            }
            LogBus.update(
                logRow,
                `<span class="gg-spinner"></span>AI (${Dom.escapeHtml(tags.join(' · '))}) 思考中${attempt > 0 ? `（第${attempt + 1}次）` : ''}`,
                'gray'
            );

            let netFailed = false;
            for (let compatStep = 0; compatStep < 4; compatStep++) {
                if (interrupted()) {
                    const err = makeInterruptError(sourceHref);
                    LogBus.update(logRow, err.message, 'orange');
                    throw err;
                }
                const body = buildChatBody(cfg, chatUrl, messages, reqOpts);
                try {
                    xhr = await HttpClient.send({
                        method: 'POST',
                        url: chatUrl,
                        headers,
                        data: JSON.stringify(body),
                        timeout: 135000
                    });
                } catch (netErr) {
                    if (attempt < 3 && !interrupted()) {
                        LogBus.update(logRow, `${Dom.escapeHtml(netErr.message)}，正在自动重试（第${attempt + 1}次）...`, 'orange');
                        await Dom.sleep(1500);
                        netFailed = true;
                        break;
                    }
                    const errMsg = `自定义 AI 连续重试失败：${netErr.message}`;
                    LogBus.update(logRow, Dom.escapeHtml(errMsg), 'red');
                    throw new Error(errMsg);
                }

                if ((xhr.status === 400 || xhr.status === 422) && compatStep < 3) {
                    const detail = parseHttpError(xhr);
                    const fallback = nextCompatibleOpts(cfg.protocol, detail, reqOpts);
                    if (fallback) {
                        console.warn('[Gugu] 自动适配 AI 参数:', fallback.reason, '| 原错误:', detail);
                        reqOpts = { effort: fallback.effort || '', builtinSearch: Boolean(fallback.builtinSearch) };
                        compatCache.set(cacheKey, { ...reqOpts });
                        continue;
                    }
                }
                break;
            }
            if (netFailed) continue;

            if (interrupted()) {
                const err = makeInterruptError(sourceHref);
                LogBus.update(logRow, err.message, 'orange');
                throw err;
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                const parsed = extractContent(xhr.responseText, preserveWhitespace);
                if (parsed.error) {
                    LogBus.update(logRow, 'AI 返回异常：' + Dom.escapeHtml(parsed.error), 'red');
                    throw new Error(parsed.error);
                }
                const answer = preserveWhitespace ? parsed.content : parsed.content.trim();
                if (!answer || /^(?:暂无答案|无答案)$/.test(answer.trim())) {
                    LogBus.update(logRow, '暂无答案', 'red');
                    throw new Error('暂无答案');
                }
                const ansHtml = '答案: ' + Dom.formatLogHtml(answer, preserveWhitespace);
                const delayMs = Store.getRandomDelayMs();
                if (delayMs > 50) {
                    LogBus.update(logRow, `${ansHtml}（等待 ${(delayMs / 1000).toFixed(1)} 秒）`, 'purple');
                    await Dom.sleep(delayMs);
                    if (interrupted()) {
                        const err = makeInterruptError(sourceHref);
                        LogBus.update(logRow, err.message, 'orange');
                        throw err;
                    }
                }
                LogBus.update(logRow, ansHtml, 'purple');
                return answer;
            }

            const errDetail = parseHttpError(xhr);
            if ((xhr.status === 429 || xhr.status >= 500) && attempt < 3) {
                LogBus.update(logRow, `接口返回 HTTP ${xhr.status}（${Dom.escapeHtml(errDetail)}），自动重试中...`, 'orange');
                await Dom.sleep(1500);
                continue;
            }

            const displayErr = `自定义 AI 请求失败 (HTTP ${xhr.status})：${errDetail}`;
            LogBus.update(logRow, Dom.escapeHtml(displayErr), 'red');
            const err = new Error(displayErr);
            if ([401, 402, 403, 404].includes(xhr.status)) err.fatal = true;
            throw err;
        }
        throw new Error('自定义 AI 请求未获得有效响应');
    }

    return {
        protocolLabel,
        activeProtocol,
        profileKey,
        getProfileFields,
        normalizeEffort,
        getConfig,
        isLocalEndpoint,
        buildEndpoint,
        buildHeaders,
        discoverModels,
        buildChatBody,
        nextCompatibleOpts,
        parseHttpError,
        extractContent,
        searchBocha,
        askQuestion,
        clearCompatCache: () => compatCache.clear()
    };
})();
