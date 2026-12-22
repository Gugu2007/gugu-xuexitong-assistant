// ============================================================================
// 模块 05：统一 async/await 答题引擎（全题型识别、编辑器读写、回填与复合大题）
// ============================================================================

const QuestionEngine = (() => {
    let autoSubmitBlocked = false;

    function resetSubmitGuard() {
        autoSubmitBlocked = false;
    }

    function blockAutoSubmit() {
        autoSubmitBlocked = true;
    }

    function mayAutoSubmit() {
        return Store.isAutoSubmit()
            && !Store.isHighlightOnly()
            && !Store.isPaused()
            && (!autoSubmitBlocked || Store.isForceSubmit());
    }

    function typeLabel(code) {
        return ({
            0: '单选题', 1: '多选题', 2: '填空题', 3: '判断题',
            4: '简答题', 5: '写作题', 6: '翻译题',
            11: '连线题', 13: '排序题', 15: '阅读理解',
            17: '编程题', 20: '共用选项题', 24: '选词填空'
        })[code] || '未知题型';
    }

    function parseIntStrict(val) {
        if (val == null) return Number.NaN;
        const s = String(val).trim();
        return /^\d+$/.test(s) ? Number.parseInt(s, 10) : Number.NaN;
    }

    function readTypeCode(container) {
        if (!container) return Number.NaN;
        let code = parseIntStrict(container.getAttribute('qtype') || container.getAttribute('data-qtype'));
        if (!Number.isNaN(code)) return code;

        if (container.matches('.readCompreHensionItem')) {
            code = parseIntStrict(container.querySelector('input[name="readCompreHension-childType"]')?.value);
            if (!Number.isNaN(code)) return code;
            code = parseIntStrict(container.querySelector('ul[qtype]')?.getAttribute('qtype'));
            if (!Number.isNaN(code)) return code;
        }

        for (const inp of container.querySelectorAll('input[id^="answertype"], input[name^="answertype"]')) {
            code = parseIntStrict(inp.value);
            if (!Number.isNaN(code)) return code;
        }

        let qid = container.getAttribute('data')
            || container.querySelector('input[name="questionId"], input#questionId, input.questionId, .questionId')?.value
            || (String(container.id || '').match(/(\d+)$/)?.[1] || '');
        if (/^\d+$/.test(String(qid).trim())) {
            const doc = container.ownerDocument || document;
            const id = String(qid).trim();
            for (const inp of doc.querySelectorAll(`input[name="answertype${id}"], input[id="answertype${id}"], input[name="type${id}"]`)) {
                code = parseIntStrict(inp.value);
                if (!Number.isNaN(code)) return code;
            }
        }

        for (const inp of container.querySelectorAll('input[name^="type"]')) {
            if (!/^type\d+$/i.test(inp.name || '')) continue;
            code = parseIntStrict(inp.value);
            if (!Number.isNaN(code)) return code;
        }

        const optTypeNode = container.querySelector('.stem_answer [qtype], .stem_answer [data-qtype], .answerBg[qtype], .answerBg[data-qtype], .answerList[qtype]');
        if (optTypeNode) {
            code = parseIntStrict(optTypeNode.getAttribute('qtype') || optTypeNode.getAttribute('data-qtype'));
            if (!Number.isNaN(code) && ![14, 15, 19].includes(code)) return code;
        }

        if (container.matches('.TiMu')) {
            code = parseIntStrict(container.getAttribute('data'));
            if (!Number.isNaN(code) && code <= 30) return code;
        }
        return Number.NaN;
    }

    function hasMultiDom(container) {
        return Boolean(container?.querySelector(
            '.num_option_dx, [role="checkbox"], [onclick*="addMultipleChoice"], .saveMultipleSelect, .saveMultiSelect, .answerList.multiChoice li, input[type="checkbox"]'
        ));
    }

    function detectQuestionType(container, explicitName = '') {
        let name = explicitName || container.getAttribute('typename')
            || container.querySelector('.newZy_TItle, .Zy_TItle, .Py-m1-title, .colorShallow, .read_type, .grey-text')?.textContent
            || '';
        name = String(name).replace(/\s+/g, '');
        const tagMatch = name.match(/[【\[（(]([^】\]）),，]+)[】\]）),，]/);
        if (tagMatch) name = tagMatch[1];

        if (/^(?:写作|作文)题?$/.test(name)) return { type: 5, typeName: name };
        if (/^翻译题?$/.test(name)) return { type: 6, typeName: name };
        if (container.querySelector('.CodeMirror, .ace_editor, .monaco-editor')) return { type: 17, typeName: name || '编程题' };

        const code = readTypeCode(container);
        const map = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 4, 11: 11, 13: 13, 14: 15, 15: 15, 17: 17, 19: 15, 20: 20, 24: 24 };
        if (map[code] !== undefined) {
            return { type: map[code], typeName: name || typeLabel(map[code]) };
        }

        if (container.querySelector('.fillBlanksChoose')) return { type: 24, typeName: name || '选词填空' };
        if (container.querySelector('.bTypeWrap')) return { type: 20, typeName: name || '共用选项题' };
        if (hasMultiDom(container)) return { type: 1, typeName: name || '多选题' };
        if (container.querySelector('.answerList.panduan li')) return { type: 3, typeName: name || '判断题' };

        const typeKeyGroups = [
            { type: 17, keys: ['编程', '程序', '代码'] },
            { type: 24, keys: ['选词填空'] },
            { type: 20, keys: ['共用选项'] },
            { type: 11, keys: ['连线', '匹配'] },
            { type: 13, keys: ['排序'] },
            { type: 15, keys: ['完型', '完形', '阅读', '听力', '综合', '组合'] },
            { type: 1, keys: ['多选', '多项选', '不定项'] },
            { type: 0, keys: ['单选', '单项选', '选择题'] },
            { type: 3, keys: ['判断', '是非'] },
            { type: 2, keys: ['填空', '思政元素'] },
            { type: 4, keys: ['简答', '问答', '名词解释', '论述', '计算', '分录', '材料', '资料', '写作', '作文', '翻译', '证明', '分析', '应用', '其它', '其他'] }
        ];
        for (const group of typeKeyGroups) {
            if (group.keys.some((k) => name.includes(k))) return { type: group.type, typeName: name };
        }

        if (container.querySelector('.saveSingleSelect, [class*="before-after"], .answerBg, .stem_answer .hoverDiv, .answerList li, input[type="radio"], [role="radio"], [onclick*="addChoice"], .stem_answer .answer_p')) {
            return { type: 0, typeName: name || '单选题' };
        }
        if (container.querySelector('.blankList2 input, .blankInp, .filling_answer input')) {
            return { type: 2, typeName: name || '填空题' };
        }
        if (container.querySelector('textarea[name^="answerEditor"], .subEditor textarea, .Answer .divText textarea, .edui-editor, textarea')) {
            return { type: 4, typeName: name || '简答题' };
        }
        return { type: undefined, typeName: name || '未知题型' };
    }

    function getSubQuestions(container) {
        const sel = '.reading_answer, .filling_answer, .reader_answer, .readCompreHensionItem, [class*="clozeTextItem"]';
        let subs = Array.from(container.querySelectorAll(sel));
        if (!subs.length) {
            subs = Array.from(container.querySelectorAll('[qtype], [data-qtype]')).filter((el) =>
                !el.matches('li, a, span, input')
                && el.querySelectorAll('.saveSingleSelect, .saveMultipleSelect, .answerBg, [role="radio"], input[type="radio"], textarea').length > 1
            );
        }
        return subs.filter((node) => !subs.some((other) => other !== node && other.contains(node)));
    }

    function stripMarkControls(cloneRoot) {
        const MARK_RE = /^(?:标记|取消标记|已标记)$/;
        const INLINE_SEL = 'b, strong, u, sub, sup, code, font, p';
        const CLASS_RE = /(?:mark|sign|flag|tag|btn|collect|star|biaoji)/i;
        const candidates = Array.from(cloneRoot.querySelectorAll('*')).filter((el) =>
            !el.querySelector('img') && MARK_RE.test((el.textContent || '').replace(/\s+/g, ''))
        );
        const top = candidates.filter((el) => !candidates.some((o) => o !== el && o.contains(el)));

        for (const el of top) {
            if (el.matches(INLINE_SEL)) continue;
            const beforeChunks = [];
            const afterChunks = [];
            let passedTarget = false;
            const stack = [cloneRoot];
            while (stack.length) {
                const node = stack.pop();
                if (node === el) {
                    passedTarget = true;
                    continue;
                }
                if (node.nodeType === 3) {
                    (passedTarget ? afterChunks : beforeChunks).push(node.nodeValue || '');
                    continue;
                }
                if (node.nodeType === 1) {
                    if (node.tagName === 'IMG') {
                        (passedTarget ? afterChunks : beforeChunks).push('[img]');
                        continue;
                    }
                    const children = node.childNodes;
                    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
                }
            }
            const bTrim = beforeChunks.join('').replace(/\s+/g, '');
            const aTrim = afterChunks.join('').replace(/\s+/g, '');
            if (!(bTrim + aTrim).replace(/^(?:\d+[.、．]|[（(]\d+[）)])+/, '')) continue;
            const interactive = el.matches('a, button, [onclick], [role="button"]')
                || Boolean(el.querySelector('a, button, [onclick], [role="button"]'))
                || CLASS_RE.test(el.getAttribute('class') || '');
            const atEdge = !bTrim || /^(?:\d+[.、．]|[（(]\d+[）)])+$/.test(bTrim) || !aTrim;
            if (interactive || atEdge) el.remove();
        }
    }

    function extractTitleText(titleEl) {
        if (!titleEl) return '';
        const clone = titleEl.cloneNode(true);
        for (const n of clone.querySelectorAll('.colorShallow, .read_type, .gg-ai-answer, script, style')) n.remove();
        stripMarkControls(clone);
        for (const img of clone.querySelectorAll('img')) img.remove();

        const html = clone.innerHTML || '';
        const typeTagRe = /^[（(](?:[^（()）]{1,20}[,，]\s*\d+(?:\.\d+)?\s*分|(?:单选|单项选择|多选|多项选择|判断|是非|填空|简答|问答|论述|名词解释|计算|分录|资料|作图|阅读理解|完形填空|综合|写作|翻译|排序|连线|匹配|材料|选词填空|听力|口语|程序|编程|代码|操作|客观|主观|其他|其它)题?)[）)]\s*/;
        const numRe = /^(?:\(\d+\)|（\d+）|\d+\s*[.、．](?!\d))\s*/;
        let numbered = /^\s*(?:【[^】]*】\s*)?\d+\s*(?:[.．](?!\d)|、)/.test(clone.textContent || '');
        let text = AnswerMatcher.cleanQuestionHtml(html.replace(/<br\s*\/?\s*>|<\/(?:p|div|pre|tr)>/gi, '\n'));

        if (!numbered && /^(?:\(\d+\)|（\d+）)/.test(text)) {
            numbered = true;
            text = text.replace(numRe, '');
        }
        const tagMatch = text.match(typeTagRe);
        if (tagMatch) {
            text = text.slice(tagMatch[0].length);
            if (!numbered) text = text.replace(numRe, '');
        }
        return text
            .split(/\r?\n/)
            .map((line) => line.replace(/[ \t]+$/, '').replace(/^[ \t]*\t+[ \t]*/, '').replace(/\t+/g, ' '))
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function findTitleNode(container) {
        if (container.matches('.readCompreHensionItem')) {
            const direct = container.querySelector(':scope > .clear > div');
            if (direct) return direct;
        }
        const subs = getSubQuestions(container);
        const candidates = Array.from(container.querySelectorAll('.fontLabel, .mark_name, .Zy_TItle > div, .Zy_TItle, .Py-m1-title, .reader_answer_tit, .sub_que_tit, .topic_title'));
        return candidates.find((el) => !subs.includes(el) && !subs.some((s) => s.contains(el))) || null;
    }

    function appendAnswerBanner(titleEl, answer) {
        if (!Store.isAppendAnswer() || !titleEl || answer == null) return;
        let p = titleEl.querySelector('.gg-ai-answer');
        if (!p) {
            p = titleEl.ownerDocument.createElement('p');
            p.className = 'gg-ai-answer';
            p.style.whiteSpace = 'pre-wrap';
            p.style.fontWeight = '600';
            p.style.color = '#2563eb';
            p.style.marginTop = '4px';
            titleEl.appendChild(p);
        }
        p.textContent = String(answer);
    }

    function findTextareas(container) {
        const selectors = [
            'textarea[name^="answerEditor"]',
            '.subEditor textarea',
            '.Answer .divText textarea',
            '.stem_answer textarea',
            'textarea'
        ];
        for (const sel of selectors) {
            const hits = Array.from(container.querySelectorAll(sel)).filter((el) => !el.disabled);
            if (hits.length) return hits;
        }
        return [];
    }

    function collectEditors(container, isCode = false) {
        const win = container.ownerDocument?.defaultView || PAGE_WIN;
        const editors = [];

        for (const node of container.querySelectorAll('.CodeMirror, .ace_editor, .monaco-editor')) {
            if (node.CodeMirror) {
                const cm = node.CodeMirror;
                editors.push({
                    get: () => cm.getValue(),
                    set: async (val) => { cm.setValue(val); cm.save?.(); return cm.getValue() === val; }
                });
            } else if (node.classList.contains('ace_editor') && win.ace) {
                const aceEd = win.ace.edit(node);
                editors.push({
                    get: () => aceEd.getValue(),
                    set: async (val) => { aceEd.setValue(val, -1); return aceEd.getValue() === val; }
                });
            } else if (win.monaco?.editor?.getEditors) {
                const monacoEd = win.monaco.editor.getEditors().find((e) => e.getDomNode() === node);
                if (monacoEd) {
                    editors.push({
                        get: () => monacoEd.getValue(),
                        set: async (val) => { monacoEd.setValue(val); return monacoEd.getValue() === val; }
                    });
                }
            }
        }
        if (editors.length) return editors;

        const textareas = findTextareas(container).filter((ta) => !ta.closest('.CodeMirror, .ace_editor, .monaco-editor'));
        for (const ta of textareas) {
            let ue = null;
            const ids = [ta.name, ta.id, ta.id ? 'ananas-editor-' + ta.id : ''].filter(Boolean);
            const ueRoot = win.UE || PAGE_WIN.UE;
            if (ueRoot) {
                for (const id of ids) {
                    if (ueRoot.instants?.[id]) { ue = ueRoot.instants[id]; break; }
                }
                if (!ue) {
                    ue = Object.values(ueRoot.instants || {}).find((ed) => ed.textarea === ta || ids.includes(ed.key) || ids.includes(ed.id)) || null;
                }
                if (!ue && /^answerEditor/.test(ta.name || '') && typeof ueRoot.getEditor === 'function') {
                    try { ue = ueRoot.getEditor(ta.name); } catch {}
                }
                if (!ue && ids[0] && typeof ueRoot.getEditor === 'function') {
                    try { ue = ueRoot.getEditor(ids[0]); } catch {}
                }
            }

            editors.push({
                get: () => {
                    try { if (ue?.getContentTxt) return ue.getContentTxt(); } catch {}
                    return ta.value || '';
                },
                set: async (val) => {
                    let usedUe = false;
                    if (ue && typeof ue.setContent === 'function') {
                        if (!ue.isReady && typeof ue.ready === 'function') {
                            await new Promise((resolve) => {
                                const timer = setTimeout(resolve, 6000);
                                ue.ready(() => { clearTimeout(timer); resolve(); });
                            });
                        }
                        const html = Dom.escapeHtml(val).replace(/\n/g, '<br>');
                        ue.setContent(`<p style="white-space:pre-wrap">${html}</p>`);
                        try { ue.sync?.(); } catch {}
                        usedUe = true;
                    }
                    if (!usedUe || !String(ta.value || '').trim()) {
                        Dom.setNativeValue(ta, val);
                    } else {
                        try {
                            const evWin = ta.ownerDocument?.defaultView || win;
                            ta.dispatchEvent(new evWin.Event('input', { bubbles: true }));
                            ta.dispatchEvent(new evWin.Event('change', { bubbles: true }));
                        } catch {}
                    }
                    return ue?.getContentTxt ? Boolean(ue.getContentTxt().trim()) : ta.value === val;
                }
            });
        }

        if (!editors.length && !isCode) {
            for (const inp of container.querySelectorAll('.blankList2 input, .blankInp, .filling_answer input')) {
                if (inp.disabled) continue;
                editors.push({
                    get: () => inp.value || '',
                    set: async (val) => { Dom.setNativeValue(inp, val); return inp.value === val; }
                });
            }
        }

        if (!editors.length && !isCode) {
            for (const ce of container.querySelectorAll('[contenteditable="true"]')) {
                editors.push({
                    get: () => ce.textContent || '',
                    set: async (val) => {
                        ce.textContent = val;
                        ce.dispatchEvent(new win.Event('input', { bubbles: true }));
                        return ce.textContent === val;
                    }
                });
            }
        }
        return editors;
    }

    function isOptionChecked(node) {
        if (!node) return false;
        const aria = node.getAttribute('aria-label') || '';
        return node.getAttribute('aria-checked') === 'true'
            || (aria && !/未选|未选择/.test(aria) && /已选/.test(aria))
            || node.matches(':checked, .cur, .check_answer, .check_answer_dx, .active, .selected')
            || Boolean(node.querySelector('input:checked, .check_answer, .check_answer_dx'));
    }

    function findChoiceNodes(container) {
        const groups = [
            '.saveSingleSelect, .saveMultipleSelect, .saveMultiSelect',
            '[class*="before-after"]',
            '.Zy_ulTop li, .answerBg, .stem_answer .hoverDiv, .answerList li, [role="radio"], [role="checkbox"], [onclick*="addChoice"], [onclick*="addMultipleChoice"]'
        ];
        for (const sel of groups) {
            const list = Array.from(container.querySelectorAll(sel));
            if (list.length) return list;
        }
        return [];
    }

    function readChoiceText(optionNode) {
        const inner = optionNode.querySelector('.fl.after, .answer_p, .optiontext') || optionNode;
        const imgs = VisualPacker.collectImages(inner);
        const text = (inner.textContent || '').replace(/\s+/g, ' ').trim();
        if (imgs.length) {
            const stripped = text.replace(/^[A-Z]\s*[.、．:：)]\s*/, '');
            return stripped ? text : '';
        }
        return AnswerMatcher.cleanHtmlText(inner.innerHTML) || text;
    }

    function buildPictureBlocks(nodes, label, excludedSelector) {
        const blocks = [];
        nodes.forEach((node, idx) => {
            const imgs = VisualPacker.collectImages(node, excludedSelector);
            if (!imgs.length) return;
            const clone = node.cloneNode(true);
            if (excludedSelector) clone.querySelectorAll(excludedSelector).forEach((n) => n.remove());
            blocks.push({ text: `${label}${idx + 1} ${(clone.textContent || '').trim()}`, images: imgs });
        });
        return blocks;
    }

    function highlightNode(node) {
        node.style.fontWeight = 'bold';
        node.querySelectorAll('*').forEach((child) => { child.style.fontWeight = 'bold'; });
    }

    function clickChoiceNode(node, wantChecked) {
        node.click();
        if (isOptionChecked(node) === wantChecked) return;
        const inner = node.querySelector('input[type="radio"], input[type="checkbox"], label, a, .num_option, .num_option_dx, .answer_p');
        if (inner && inner !== node) inner.click();
    }

    async function solveContainer(container, options = {}) {
        const { meta = null, parentQuestion = '', parentTitle = null, onSubDone = null } = options;
        const info = options.info || detectQuestionType(container);
        const titleEl = findTitleNode(container);
        const stemNodes = [titleEl, parentTitle].filter(Boolean);
        let question = extractTitleText(titleEl);
        if (parentQuestion) {
            question = `[大题背景]\n${parentQuestion}\n[小题]\n${question}`;
        }

        // 复合大题（递归子题）
        const subs = getSubQuestions(container);
        if (subs.length) {
            LogBus.log(`检测到复合大题（共 ${subs.length} 个小题），依次作答...`, 'blue');
            let allOk = true;
            for (let i = 0; i < subs.length; i++) {
                if (!(await Dom.waitWhilePaused())) return false;
                const sub = subs[i];
                const subInfo = detectQuestionType(sub);
                if (subInfo.type === undefined) {
                    const rawT = parseIntStrict(sub.getAttribute('qtype'));
                    if ([0, 1, 2, 3].includes(rawT)) subInfo.type = rawT;
                    else if ([4, 5, 6, 7, 8, 9, 10].includes(rawT)) subInfo.type = 4;
                    else if (sub.querySelector('.saveSingleSelect')) subInfo.type = 0;
                }
                    const ok = await solveContainer(sub, {
                        info: subInfo,
                        parentQuestion: question,
                        parentTitle: titleEl,
                        meta: { index: i, total: subs.length, typeName: subInfo.typeName }
                    }).catch((err) => {
                        if (err?.paused) throw err;
                        blockAutoSubmit();
                        LogBus.log(Dom.escapeHtml(err.message || '小题作答失败'), 'red');
                        if (err?.fatal) throw err;
                        return false;
                    });
                allOk = allOk && ok;
                if (typeof onSubDone === 'function') await onSubDone(sub, ok);
                await Dom.sleep(Store.getIntervalMs());
            }
            return allOk;
        }

        let type = info.type;
        if (type === 15 && findTextareas(container).length) type = 4;
        if (!question && type !== 24 && !container.querySelector('img')) {
            throw new Error('未能提取到有效题干');
        }

        // 单选 / 多选 / 判断
        if ([0, 1, 3].includes(type)) {
            const choices = findChoiceNodes(container);
            if (!choices.length) throw new Error('未找到可点击选项');
            const already = choices.some(isOptionChecked);
            if (!Store.isRedoMode() && already) {
                LogBus.log('此题已作答，跳过', 'green');
                return true;
            }
            const texts = choices.map(readChoiceText);
            const prompt = VisualPacker.buildPrompt({
                type: info.typeName,
                multiple: type === 1,
                question,
                options: texts,
                answerFormat: type === 3
                    ? '只回答正确或错误'
                    : type === 1
                        ? `多个答案用 '${ANSWER_SEP}' 分隔，或回答选项字母`
                        : '只回答一个选项字母或选项内容'
            }, stemNodes, choices);

            const answer = await AiGateway.askQuestion(type, prompt, meta);
            appendAnswerBanner(titleEl, answer);

            const usedPic = Boolean(prompt._usedPicture);
            let indexes = [];
            if (type === 3) {
                const idx = AnswerMatcher.matchJudge(texts, answer, usedPic);
                if (idx >= 0) indexes = [idx];
            } else {
                indexes = AnswerMatcher.matchChoices(texts, answer, type === 1, usedPic);
            }
            if (!indexes.length || (type !== 1 && indexes.length !== 1)) {
                throw new Error('AI 回答未能精准匹配选项，请手动核对');
            }

            if (Store.isHighlightOnly()) {
                indexes.forEach((i) => highlightNode(choices[i]));
                blockAutoSubmit();
                LogBus.log('好学生模式：答案已加粗，请手动勾选', 'blue');
                return true;
            }

            choices.forEach((node, idx) => {
                const checked = isOptionChecked(node);
                const want = indexes.includes(idx);
                if (want && !checked) clickChoiceNode(node, true);
                else if (type === 1 && checked && !want) clickChoiceNode(node, false);
            });
            return true;
        }

        // 共用选项题 (type 20)
        if (type === 20) {
            const wrap = container.querySelector('.bTypeWrap');
            const subCts = wrap ? Array.from(wrap.querySelectorAll('.B-answer-ct')) : [];
            if (!wrap || !subCts.length) throw new Error('未找到共用选项题控件');
            if (!Store.isRedoMode() && subCts.every((ct) => ct.querySelector('.B-answerCon span.check_answer'))) return true;

            const sharedNodes = Array.from(wrap.querySelectorAll(':scope > .stem_answer > .clearfix'));
            const sharedOpts = sharedNodes.map((row) => {
                const key = (row.querySelector('span')?.textContent || '').replace(/[.、．\s]+/g, '').trim().toUpperCase();
                const div = row.querySelector('div');
                const text = AnswerMatcher.cleanQuestionHtml(div?.innerHTML || '') || (div?.textContent || '').trim();
                return key ? { key, text } : null;
            }).filter(Boolean);

            const subLines = subCts.map((ct, idx) => {
                const clone = ct.cloneNode(true);
                clone.querySelectorAll('.B-answerCon').forEach((n) => n.remove());
                const t = AnswerMatcher.cleanQuestionHtml(clone.innerHTML || '') || (clone.textContent || '').replace(/\s+/g, ' ').trim();
                return `(${idx + 1}) ${t.replace(/^\(\d+\)\s*/, '')}`;
            });

            const fullQ = `${question}${sharedOpts.length ? '\n共用备选答案：\n' + sharedOpts.map((o) => `${o.key}. ${o.text}`).join('\n') : ''}\n小题：\n${subLines.join('\n')}`;
            const prompt = VisualPacker.buildPrompt({
                type: info.typeName,
                question: fullQ,
                pictureBlocks: buildPictureBlocks(sharedNodes, '备选项').concat(buildPictureBlocks(subCts, '小题', '.B-answerCon')),
                answerFormat: `共 ${subCts.length} 个小题，按顺序仅返回对应选项字母，用 '${ANSWER_SEP}' 分隔`
            }, stemNodes);

            const answer = await AiGateway.askQuestion(4, prompt, meta);
            appendAnswerBanner(titleEl, answer);
            const parts = AnswerMatcher.splitSequence(answer, subCts.length);
            if (parts.length !== subCts.length) throw new Error('共用选项题答案数量不匹配');

            const targets = subCts.map((ct, idx) => {
                const p = parts[idx].trim();
                const up = p.toUpperCase();
                const spans = Array.from(ct.querySelectorAll('.B-answerCon span[data]'));
                let hit = spans.find((s) => (s.getAttribute('data') || '').toUpperCase() === up);
                if (!hit) {
                    const matched = sharedOpts.find((o) => o.text === p);
                    if (matched) hit = spans.find((s) => (s.getAttribute('data') || '').toUpperCase() === matched.key);
                }
                if (!hit) {
                    const m = up.match(/^([A-Z])(?:[.、=:：\s]|$)/);
                    if (m) hit = spans.find((s) => (s.getAttribute('data') || '').toUpperCase() === m[1]);
                }
                return hit || null;
            });
            if (targets.some((t) => !t)) throw new Error('共用选项题匹配失败');
            if (Store.isHighlightOnly()) {
                targets.forEach(highlightNode);
                blockAutoSubmit();
                return true;
            }
            targets.forEach((node) => { if (!node.classList.contains('check_answer')) node.click(); });
            return true;
        }

        // 选词填空 (type 24)
        if (type === 24) {
            const wrap = container.querySelector('.fillBlanksChoose');
            const targets = wrap ? Array.from(wrap.querySelectorAll('.textTarget')) : [];
            const wordSpans = wrap ? Array.from(wrap.querySelectorAll('.blanksBox span[data-choose-name]')) : [];
            if (!wrap || !targets.length || !wordSpans.length) throw new Error('未找到选词填空控件');
            if (!Store.isRedoMode() && targets.every((el) => String(el.dataset?.chooseName || '').trim())) return true;

            const words = wordSpans.map((el) => {
                const key = String(el.dataset?.chooseName || el.getAttribute('data-choose-name') || '').trim().toUpperCase();
                const clone = el.cloneNode(true);
                clone.querySelectorAll('i').forEach((i) => i.remove());
                return { key, text: (clone.textContent || '').trim() };
            });

            const contentNode = wrap.querySelector('.textContent');
            const clone = contentNode ? contentNode.cloneNode(true) : null;
            if (clone) {
                clone.querySelectorAll('.textTarget').forEach((t, i) => t.replaceWith(` [空${i + 1}] `));
            }
            const body = clone ? (AnswerMatcher.cleanQuestionHtml(clone.innerHTML || '') || (clone.textContent || '').trim()) : '';
            const fullQ = `${question ? question + '\n' : ''}${body}\n备选词库：\n${words.map((w) => `${w.key}. ${w.text}`).join('\n')}`;
            const prompt = VisualPacker.buildPrompt({
                type: info.typeName,
                question: fullQ,
                pictureBlocks: (contentNode ? buildPictureBlocks([contentNode], '填空正文') : []).concat(buildPictureBlocks(wordSpans, '备选词')),
                answerFormat: `共 ${targets.length} 空，按顺序仅返回备选词字母，用 '${ANSWER_SEP}' 分隔`
            }, stemNodes);

            const answer = await AiGateway.askQuestion(4, prompt, meta);
            appendAnswerBanner(titleEl, answer);
            const parts = AnswerMatcher.splitSequence(answer, targets.length);
            if (parts.length !== targets.length) throw new Error('选词填空答案数量不匹配');

            const chosen = parts.map((raw) => {
                const p = raw.trim();
                const up = p.toUpperCase();
                return words.find((w) => w.key === up)
                    || words.find((w) => w.text === p)
                    || (() => { const m = up.match(/^([A-Z])(?:[.、=:：\s]|$)/); return m ? words.find((w) => w.key === m[1]) : null; })();
            });
            if (chosen.some((w) => !w)) throw new Error('选词填空答案匹配失败');
            if (Store.isHighlightOnly()) { blockAutoSubmit(); return true; }

            targets.forEach((el, idx) => {
                el.innerText = chosen[idx].text;
                el.dataset.chooseName = chosen[idx].key;
                el.setAttribute('draggable', 'true');
            });
            const qid = wrap.getAttribute('data') || container.getAttribute('data');
            const win = container.ownerDocument?.defaultView || PAGE_WIN;
            if (qid && typeof win.getFillinBlanksDataForQuestion === 'function') {
                win.getFillinBlanksDataForQuestion(qid);
            }
            return true;
        }

        // 连线 / 排序 (type 11 / 13)
        if (type === 11 || type === 13) {
            const boxes = Array.from(container.querySelectorAll('.line_answer_ct .selectBox, .orderSelect .selectBox, .order_box, .thirdUlList .dept_select, .line_answer select, .sort_answer select, .sortQuesSelect select'));
            if (!boxes.length) throw new Error('未找到连线或排序控件');
            const readBox = (box) => {
                if (box.tagName === 'SELECT') return String(box.value || '').trim();
                const v = String(box.querySelector('p span[value]')?.getAttribute('value') || '').trim();
                return v === '-' ? '' : v;
            };
            const curVals = boxes.map(readBox);
            const savedInp = Array.from(container.querySelectorAll('input[name^="answer"]')).find((i) => !/^answertype/i.test(i.name));
            if (!Store.isRedoMode() && (!savedInp || savedInp.value) && curVals.every(Boolean) && (type !== 13 || new Set(curVals).size === boxes.length)) {
                return true;
            }

            let fullQ = question;
            if (type === 13) {
                const sortRows = Array.from(container.querySelectorAll('.stem_answer > .clearfix')).map((r) => {
                    const k = (r.querySelector(':scope > span')?.textContent || '').replace(/[、.．\s]+/g, '');
                    const d = r.querySelector(':scope > div');
                    const t = AnswerMatcher.cleanQuestionHtml(d?.innerHTML || '');
                    return k && t ? `${k}=${t}` : '';
                }).filter(Boolean);
                if (sortRows.length) fullQ += '\n排序项目：\n' + sortRows.join('\n');
            }

            let groups = ['.firstUlList', '.secondUlList'].map((sel) =>
                Array.from(container.querySelectorAll(`${sel} > li:not(.groupTitile)`)).map((li) => ({
                    key: (li.querySelector('i')?.textContent || '').replace(/[、.．\s]+$/g, ''),
                    text: AnswerMatcher.cleanQuestionHtml(li.querySelector('div')?.innerHTML || '')
                }))
            );
            if (!groups[0].length || !groups[1].length) {
                const cols = container.querySelectorAll('.line_wid_400');
                if (cols.length >= 2) {
                    groups = [0, 1].map((idx) => Array.from(cols[idx].querySelectorAll('.lineCt')).map((ct) => ({
                        key: (ct.querySelector('span')?.textContent || '').replace(/[、.．\s]+$/g, ''),
                        text: AnswerMatcher.cleanQuestionHtml(ct.querySelector('div')?.innerHTML || '')
                    })));
                }
            }
            if (groups[0].length && groups[1].length) {
                fullQ += '\n第一组：\n' + groups[0].map((g) => `${g.key}=${g.text}`).join('\n');
                fullQ += '\n第二组：\n' + groups[1].map((g) => `${g.key}=${g.text}`).join('\n');
            }

            const optLines = boxes.map((box, idx) => {
                const vals = Array.from(box.querySelectorAll('li[data], option[value]')).map((n) => {
                    const key = n.getAttribute('data') || n.value;
                    if (!key || n.disabled) return '';
                    const item = groups[1].find((g) => g.key === key);
                    return `${key}=${item ? item.text.replace(/<img[^>]*>/gi, '[图片]') : (n.textContent || '').trim()}`;
                }).filter(Boolean);
                return `${idx + 1}: ${vals.join('; ')}`;
            });

            const prompt = VisualPacker.buildPrompt({
                type: info.typeName,
                question: fullQ,
                options: optLines,
                pictureBlocks: buildPictureBlocks(Array.from(container.querySelectorAll('.stem_answer > .clearfix, .firstUlList > li, .secondUlList > li, .lineCt')), '项目'),
                answerFormat: `按行仅返回对应选项值（字母或编号），用 '${ANSWER_SEP}' 分隔`
            }, stemNodes);

            const answer = await AiGateway.askQuestion(4, prompt, meta);
            appendAnswerBanner(titleEl, answer);
            const parts = AnswerMatcher.splitSequence(answer, boxes.length);
            if (parts.length !== boxes.length) throw new Error('连线或排序答案数量不匹配');

            const targets = boxes.map((box, idx) => {
                const p = parts[idx].trim();
                const up = p.toUpperCase();
                const cands = Array.from(box.querySelectorAll('li[data], option[value]')).filter((n) => !n.disabled && Boolean(n.getAttribute('data') || n.value));
                let hit = cands.find((n) => String(n.getAttribute('data') || n.value).toUpperCase() === up);
                if (!hit) {
                    const byText = cands.filter((n) => {
                        const k = n.getAttribute('data') || n.value;
                        const item = groups[1].find((g) => g.key === k);
                        return item && item.text === p;
                    });
                    if (byText.length === 1) hit = byText[0];
                }
                if (!hit) {
                    const m = up.match(/^([A-Z])(?:[.、=:：\s]|$)/);
                    if (m) hit = cands.find((n) => String(n.getAttribute('data') || n.value).toUpperCase() === m[1]);
                }
                return hit || null;
            });
            if (targets.some((t) => !t)) throw new Error('连线或排序匹配失败');
            if (type === 13 && new Set(targets.map((n) => n.value || n.getAttribute('data'))).size !== targets.length) {
                throw new Error('排序答案存在重复项');
            }
            if (Store.isHighlightOnly()) { blockAutoSubmit(); return true; }

            let usedSelect = false;
            for (const node of targets) {
                if (node.tagName === 'OPTION') {
                    usedSelect = true;
                    Dom.setNativeValue(node.parentElement, node.value);
                } else {
                    (node.querySelector('a') || node).click();
                }
            }
            if (usedSelect) {
                const win = container.ownerDocument?.defaultView || PAGE_WIN;
                const qid = container.getAttribute('data') || container.querySelector('.line_answer, .orderSelect')?.getAttribute('data');
                switch (type) {
                case 11:
                    if (typeof win.setConnLineAnswer === 'function') {
                        if (win.setConnLineAnswer.length > 0) { if (qid) win.setConnLineAnswer(qid); }
                        else win.setConnLineAnswer();
                    }
                    break;
                case 13:
                    if (typeof win.setSortQuesAnswer === 'function') win.setSortQuesAnswer();
                    else if (qid && typeof win.setSortAnswer === 'function') win.setSortAnswer(qid);
                    break;
                default:
                    break;
                }
            }
            return true;
        }

        // 填空 / 简答 / 写作 / 翻译 / 编程
        if (![2, 4, 5, 6, 17].includes(type)) throw new Error(`暂不支持题型（${info.typeName}），请手动作答`);
        const isCode = type === 17;
        const editors = collectEditors(container, isCode);
        if (!editors.length) throw new Error('未找到可写入的答案输入框');
        if (!Store.isRedoMode() && editors.every((ed) => String(ed.get() || '').trim())) {
            LogBus.log('此题已填写，跳过', 'green');
            return true;
        }

        const format = isCode
            ? '只返回符合题目语言要求的完整可执行代码，保留缩进换行，不要 Markdown 代码围栏'
            : type === 2
                ? (editors.length > 1 ? `共 ${editors.length} 空，按顺序用 '${ANSWER_SEP}' 分隔，只返回纯文本答案` : '只返回纯文本填空答案')
                : (editors.length > 1 ? `共 ${editors.length} 个答题区，按顺序用 '${ANSWER_SEP}' 分隔，只返回纯文本答案` : '请完整准确作答，直接返回纯文本答案');

        const prompt = VisualPacker.buildPrompt({
            type: info.typeName,
            question,
            answerFormat: format,
            preserveWhitespace: isCode
        }, stemNodes);

        const answer = await AiGateway.askQuestion(type === 2 ? 2 : 4, prompt, meta);
        appendAnswerBanner(titleEl, answer);

        if (Store.isHighlightOnly()) {
            blockAutoSubmit();
            LogBus.log('好学生模式：答案已展示在题干下，未自动写入输入框', 'blue');
            return true;
        }

        const values = isCode
            ? [answer.replace(/^\s*```[^\n]*\r?\n/, '').replace(/\r?\n```\s*$/, '')]
            : AnswerMatcher.splitTextAnswers(answer, editors.length, type === 2);

        if (!values.length || values.length !== editors.length || values.some((v) => !String(v).trim())) {
            throw new Error('答案段数与输入框数量不匹配');
        }
        for (let i = 0; i < editors.length; i++) {
            const ok = await editors[i].set(values[i]);
            if (!ok) throw new Error('答案写入编辑器失败');
        }
        return true;
    }

    return {
        resetSubmitGuard,
        blockAutoSubmit,
        mayAutoSubmit,
        typeLabel,
        detectQuestionType,
        getSubQuestions,
        extractTitleText,
        findTitleNode,
        appendAnswerBanner,
        collectEditors,
        solveContainer
    };
})();
