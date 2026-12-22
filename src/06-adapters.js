// ============================================================================
// 模块 06：六大学习通页面原生 DOM 适配器（零 jQuery）
// 1. 章节测验 iframe  2. 课后作业  3. 单题考试  4. 整卷预览  5. 随堂练习  6. 视频弹题
// ============================================================================

const PageAdapters = (() => {
    async function ensureFontReadyForAnswer(doc, sceneLabel = '自动答题') {
        try {
            await FontDecryptor.ensureTableReady();
            await FontDecryptor.decryptDocument(doc);
            return true;
        } catch (err) {
            QuestionEngine.blockAutoSubmit();
            const reason = err?.message || '字体映射表加载失败';
            LogBus.log(`${sceneLabel}已禁止自动答题：${Dom.escapeHtml(reason)}`, 'red');
            return false;
        }
    }

    // --- 1. 章节测验 iframe 适配器 ---
    async function waitTempSaveAjax(doc, triggerSave) {
        return new Promise((resolve, reject) => {
            const win = doc.defaultView;
            const pageJq = win?.jQuery || win?.$;
            if (!pageJq) {
                Promise.resolve(triggerSave()).then(() => setTimeout(resolve, 1500)).catch(reject);
                return;
            }
            const $doc = pageJq(doc);
            let done = false;
            const finish = (err) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                try { $doc.off('.ggWorkSave'); } catch {}
                if (err) reject(err);
                else resolve();
            };
            $doc.on('ajaxSuccess.ggWorkSave ajaxError.ggWorkSave', (ev, xhr, settings, data) => {
                if (!settings || !/\/work\/(?:addStudentWork|save|tempSave)/i.test(settings.url || '')) return;
                if (ev.type === 'ajaxError') return finish(new Error('测验暂存请求失败'));
                try {
                    const res = data || xhr.responseJSON || JSON.parse(xhr.responseText);
                    if (res.status === true || res.status === 1) finish();
                    else finish(new Error(res.msg || '测验暂存失败'));
                } catch (err) {
                    finish(err);
                }
            });
            const timer = setTimeout(() => finish(new Error('暂存确认超时')), 20000);
            try { Promise.resolve(triggerSave()).catch(finish); } catch (err) { finish(err); }
        });
    }

    function collectConfirmPopups(doc) {
        const popups = [];
        let cur = doc?.defaultView;
        while (cur) {
            try {
                cur.document.querySelectorAll('#workpop, #confirmSubWin').forEach((el) => {
                    if (/确认提交/.test(el.textContent || '')) popups.push(el);
                });
                if (cur === cur.parent) break;
                cur = cur.parent;
            } catch {
                break;
            }
        }
        return popups;
    }

    async function runChapterQuizFrame(outerIframe) {
        const workIframe = await Dom.waitInFrame(outerIframe, 'iframe', 1000, 20, (s) => LogBus.log(`等待测验框架加载 (${s}s)...`, 'orange'));
        if (!workIframe) {
            LogBus.log('未找到测验内层框架，自动跳过', 'orange');
            return;
        }
        const ready = await Dom.waitInFrame(workIframe, '.TiMu, .questionLi, .testTit_status', 1000, 20);
        if (!ready) {
            LogBus.log('测验内容加载超时或无题目，自动跳过', 'orange');
            return;
        }
        const doc = Dom.frameDoc(workIframe);
        if (!doc) {
            LogBus.log('测验框架受跨域限制无法访问，跳过', 'orange');
            return;
        }

        const statusText = (doc.querySelector('.testTit_status')?.textContent || '').trim();
        if (/待批阅|已完成/.test(statusText) && !(Store.isRedoMode() && /已完成/.test(statusText))) {
            LogBus.log(`测验：${statusText}，跳过`, 'green');
            return;
        }
        const hasQuestions = () => Boolean(doc.querySelector('.TiMu, .questionLi'));
        if (/未创建|已截止|已过期|已结束|已关闭|未开放|未开始|无权限|不允许|仅限|客户端|APP|次数已用完|上限/i.test(statusText) && !hasQuestions()) {
            LogBus.log(`测验：${statusText}，无法作答，跳过`, 'orange');
            return;
        }
        if (!hasQuestions()) {
            const late = await Dom.waitInFrame(workIframe, '.TiMu, .questionLi', 1000, 15);
            if (!late) {
                LogBus.log(`测验无题可做（${statusText || '空页面'}），跳过`, 'orange');
                return;
            }
        }

        if (!(await ensureFontReadyForAnswer(doc, '章节测验'))) return;

        const allItems = Array.from(doc.querySelectorAll('.TiMu, .questionLi'));
        const topItems = allItems.filter((el) => !el.parentElement?.closest('.TiMu, .questionLi'));
        if (!topItems.length) {
            LogBus.log('未解析到测验题目，跳过', 'orange');
            return;
        }

        QuestionEngine.resetSubmitGuard();
        const subBtn = doc.querySelector('.ZY_sub .btnSubmit, .btnBlueSubmit, #btnBlueSubmit');
        const saveBtn = doc.querySelector('.ZY_sub .btnSave, .btnGraySave, #btnGraySave');

        for (let i = 0; i < topItems.length; i++) {
            if (!(await Dom.waitWhilePaused(() => !workIframe.isConnected || Dom.frameDoc(workIframe) !== doc))) {
                QuestionEngine.blockAutoSubmit();
                LogBus.log('测验页面已变化，停止当前作答', 'orange');
                return;
            }
            const item = topItems[i];
            if (!item.isConnected) {
                QuestionEngine.blockAutoSubmit();
                return;
            }
            const info = QuestionEngine.detectQuestionType(item);
            let pausedRetry = false;
            await QuestionEngine.solveContainer(item, {
                info,
                meta: { index: i, total: topItems.length, typeName: info.typeName }
            }).catch((err) => {
                if (err?.paused) {
                    pausedRetry = true;
                    return;
                }
                QuestionEngine.blockAutoSubmit();
                LogBus.log(Dom.escapeHtml(err.message || '答题失败，请手动检查'), 'red');
                if (err.fatal) throw err;
            });
            if (pausedRetry) {
                i--;
                continue;
            }
            await Dom.sleep(Store.getIntervalMs());
        }

        // 提交或暂存
        const win = doc.defaultView;
        if (!win || !workIframe.isConnected || Dom.frameDoc(workIframe) !== doc) return;
        const jobBox = outerIframe?.closest?.('.ans-attach-ct') || outerIframe?.parentElement;
        const isJobFinished = () => Boolean(jobBox?.classList.contains('ans-job-finished') || workIframe.parentElement?.classList.contains('ans-job-finished'));
        const initStatus = doc.querySelector('.testTit_status')?.textContent || '';
        const initDone = isJobFinished();

        if (!QuestionEngine.mayAutoSubmit()) {
            try {
                await waitTempSaveAjax(doc, () => {
                    if (typeof win.noSubmit === 'function') return win.noSubmit();
                    if (saveBtn) return saveBtn.click();
                    throw new Error('未找到暂存按钮');
                });
                LogBus.log('测验已暂存，继续后续任务（本测验仍待提交）', 'orange');
            } catch (err) {
                LogBus.log(`测验暂存失败：${Dom.escapeHtml(err.message || '请手动保存')}`, 'red');
            }
            return;
        }

        try {
            if (typeof win.btnBlueSubmit === 'function') await win.btnBlueSubmit();
            else if (subBtn) subBtn.click();
            else throw new Error('未找到测验提交按钮');

            await Dom.sleep(1500);
            if (!QuestionEngine.mayAutoSubmit() || !workIframe.isConnected || Dom.frameDoc(workIframe) !== doc) {
                LogBus.log('提交前设置或页面变化，已取消自动确认', 'orange');
                return;
            }

            const popups = collectConfirmPopups(doc);
            const confirmBtn = doc.querySelector('#confirmSubWin a.bluebtn, #submitCheckTimes, .submitCheckTimes');
            try {
                if (typeof win.submitCheckTimes === 'function') await win.submitCheckTimes();
                else if (confirmBtn) confirmBtn.click();
                else throw new Error('未找到确认提交按钮');
            } catch (err) {
                if (!Dom.isCrossOriginError(err)) throw err;
            }

            for (let attempt = 0; attempt < 20; attempt++) {
                const curDoc = Dom.frameDoc(workIframe);
                const curStatus = curDoc?.querySelector('.testTit_status')?.textContent || '';
                const curDone = isJobFinished();
                const changed = (curDoc && curDoc !== doc) || (curDoc && curStatus !== initStatus) || curDone !== initDone;
                if (changed && (/已完成|待批阅/.test(curStatus) || curDone)) {
                    popups.concat(collectConfirmPopups(curDoc)).forEach((p) => {
                        try { if (/确认提交/.test(p.textContent || '')) p.style.display = 'none'; } catch {}
                    });
                    LogBus.log(`测验已提交：${curStatus || '任务点已完成'}`, 'green');
                    return;
                }
                await Dom.sleep(1000);
            }
            LogBus.log('未能在超时内确认测验提交结果，请手动核查', 'orange');
        } catch (err) {
            LogBus.log(`测验提交异常：${Dom.escapeHtml(err.message || '请手动提交')}`, 'red');
        }
    }

    // --- 2. 课后作业适配器 (/mooc2/work/dowork) ---
    async function runHomeworkPage() {
        const form = await Dom.waitForSelector('.mark_table form', 30000);
        if (!form) { LogBus.log('作业页加载超时，未找到表单', 'red'); return; }
        if (!(await ensureFontReadyForAnswer(document, '课后作业'))) return;

        const items = Array.from(document.querySelectorAll('.mark_table .questionLi'))
            .filter((el) => !el.parentElement?.closest('.questionLi'));
        if (!items.length) { LogBus.log('未在作业页找到题目', 'orange'); return; }
        LogBus.log(`进入课后作业，共 ${items.length} 道题`, 'green');

        for (let i = 0; i < items.length; i++) {
            if (!(await Dom.waitWhilePaused())) return;
            const item = items[i];
            const info = QuestionEngine.detectQuestionType(item);
            try {
                await QuestionEngine.solveContainer(item, {
                    info,
                    meta: { index: i, total: items.length, typeName: info.typeName }
                });
            } catch (err) {
                if (err?.paused) {
                    i--;
                    continue;
                }
                LogBus.log(Dom.escapeHtml(err.message || '此题作答失败'), 'red');
                if (err.fatal) return;
            }
            await Dom.sleep(Store.getIntervalMs());
        }
        LogBus.log('作业全部处理完成，请人工核对后提交', 'green');
    }

    // --- 3. 单题考试适配器 (/exam/test/reVersionTestStartNew) ---
    async function runSingleExamPage() {
        const panel = await Dom.waitForSelector('.mark_table .whiteDiv', 30000);
        if (!panel) { LogBus.log('考试页加载超时，未找到题目容器', 'red'); return; }
        if (!(await ensureFontReadyForAnswer(document, '单题考试'))) return;
        if (!(await Dom.waitWhilePaused())) return;

        let curIdx = null;
        const activeLi = document.querySelector('.mark_table .mark_li_list li.active, .mark_table .mark_li_list li.current');
        if (activeLi) {
            const parsed = Number.parseInt(activeLi.textContent.trim(), 10) - 1;
            if (Number.isFinite(parsed)) curIdx = parsed;
        }
        if (curIdx === null) {
            const m = (panel.querySelector('h3.mark_name')?.textContent || '').trim().match(/^(\d+)\s*[.、．]/);
            if (m) curIdx = Number.parseInt(m[1], 10) - 1;
        }

        const info = QuestionEngine.detectQuestionType(panel);
        while (true) {
            if (!(await Dom.waitWhilePaused())) return;
            try {
                await QuestionEngine.solveContainer(panel, {
                    info,
                    meta: { index: curIdx, total: null, typeName: info.typeName }
                });
                break;
            } catch (err) {
                if (err?.paused) {
                    if (!(await Dom.waitWhilePaused())) return;
                    continue;
                }
                LogBus.log(Dom.escapeHtml(err.message || '考试题作答失败'), 'red');
                if (err.fatal) return;
                break;
            }
        }

        if (Store.isExamAutoNext()) {
            const nextBtn = panel.querySelector('.nextDiv a.jb_btn');
            if (nextBtn) {
                const wait = Store.isDelayEnabled() ? Math.max(1200, Store.getIntervalMs()) : 350;
                await Dom.sleep(wait);
                if (!Store.isPaused()) nextBtn.click();
            }
        } else {
            LogBus.log('未开启考试自动跳题，请核对后手动翻题', 'blue');
        }
    }

    // --- 4. 整卷考试预览适配器 (/mooc2/exam/preview) ---
    function getPreviewQid(item) {
        const raw = item.getAttribute('data')
            || item.querySelector('input[name="questionId"], input.questionId, .questionId')?.value
            || (String(item.id || '').match(/(\d+)$/)?.[1] || '');
        return String(raw || '').trim();
    }

    async function waitPreviewIdle(limitMs = 6000) {
        const start = Date.now();
        while (PAGE_WIN.submitOnce && Date.now() - start < limitMs) {
            await Dom.sleep(100);
        }
    }

    async function savePreviewQuestion(item) {
        await waitPreviewIdle(6000);
        const modeVal = document.getElementById('answerMode')?.value;
        if (modeVal != '1' || typeof PAGE_WIN.submitForm !== 'function') return false;
        const qid = getPreviewQid(item);
        const targetEl = (qid && document.getElementById('sigleQuestionDiv_' + qid)) || item;
        const pageArg = PAGE_WIN.jQuery ? PAGE_WIN.jQuery(targetEl) : targetEl;

        return new Promise((resolve) => {
            let done = false;
            const finish = (ok) => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve(ok);
            };
            const timer = setTimeout(() => waitPreviewIdle(3000).then(() => finish(false)), 8000);
            try {
                PAGE_WIN.submitForm(true, pageArg, () => {
                    try {
                        targetEl.querySelectorAll('.saveButtonClass').forEach((b) => { b.style.display = 'none'; });
                        PAGE_WIN.clearUnSaveBtn?.();
                        if (qid) PAGE_WIN.changeQuestionCardColor?.(qid);
                        document.querySelectorAll('.sub_que_div').forEach((d) => { d.style.pointerEvents = 'auto'; });
                    } catch {}
                    finish(true);
                });
            } catch {
                finish(false);
            }
        });
    }

    async function runPreviewExamPage() {
        const firstQ = await Dom.waitForSelector('.mark_table .questionLi', 30000);
        if (!firstQ) { LogBus.log('整卷预览加载超时，未找到题目列表', 'red'); return; }
        if (!(await ensureFontReadyForAnswer(document, '整卷考试'))) return;

        const items = Array.from(document.querySelectorAll('.mark_table .questionLi'))
            .filter((el) => !el.parentElement?.closest('.questionLi'));
        LogBus.log(`进入整卷预览考试，共 ${items.length} 道题`, 'green');

        for (let i = 0; i < items.length; i++) {
            if (!(await Dom.waitWhilePaused())) return;
            const item = items[i];
            const qid = getPreviewQid(item);
            const sheet = qid ? document.getElementById('answerSheet' + qid) : null;
            const cardDone = !sheet || sheet.classList.contains('active');
            const info = QuestionEngine.detectQuestionType(item);

            if (!Store.isRedoMode() && cardDone && sheet) {
                LogBus.log(`第 ${i + 1} 题已保存，跳过`, 'blue');
                continue;
            }
            try {
                await QuestionEngine.solveContainer(item, {
                    info,
                    meta: { index: i, total: items.length, typeName: info.typeName }
                });
                if (!Store.isHighlightOnly()) await savePreviewQuestion(item);
            } catch (err) {
                if (err?.paused) {
                    i--;
                    continue;
                }
                LogBus.log(Dom.escapeHtml(err.message || `第 ${i + 1} 题作答失败`), 'red');
                if (err.fatal) return;
            }
            await Dom.sleep(Store.getIntervalMs());
        }
        LogBus.log('整卷预览处理完毕，请人工核对后手动交卷', 'green');
    }

    // --- 5. 随堂练习适配器 (/page/quiz/stu/answerQuestion) ---
    function detectQuizPracticeType(item) {
        const label = (item.querySelector('.grey-text')?.textContent || '').replace(/\s+/g, '');
        const cls = item.className || '';
        if (label.includes('多选') || cls.includes('multiple-choice')) return { type: 1, typeName: '多选题' };
        if (label.includes('判断')) return { type: 3, typeName: '判断题' };
        if (label.includes('填空') || item.querySelector('.option-fill-list')) return { type: 2, typeName: '填空题' };
        if (/(简答|问答|论述|名词解释|计算题|材料题|写作|翻译)/.test(label) || item.querySelector('.short-answer-textarea')) {
            return { type: 4, typeName: label.replace(/^\[|\]$/g, '') || '简答题' };
        }
        if (label.includes('单选') || cls.includes('single-choice')) return { type: 0, typeName: '单选题' };
        return { type: -1, typeName: label || '未知题型' };
    }

    async function runInClassQuizPage() {
        const first = await Dom.waitForSelector('.question-item', 30000);
        if (!first) { LogBus.log('随堂练习加载超时，未找到题目', 'red'); return; }
        if (document.documentElement.dataset.ggQuizRunning === '1') return;
        document.documentElement.dataset.ggQuizRunning = '1';

        try {
            if (!(await ensureFontReadyForAnswer(document, '随堂练习'))) return;

            const startHref = location.href;
            const items = Array.from(document.querySelectorAll('.question-item'));
            let answered = 0;
            let failed = 0;

            for (let i = 0; i < items.length; i++) {
                if (!(await Dom.waitWhilePaused(() => location.href !== startHref || items.some((el) => !el.isConnected)))) {
                    LogBus.log('随堂练习页面已变化，停止作答', 'orange');
                    return;
                }
                const item = items[i];
                const info = detectQuizPracticeType(item);
                if (info.type < 0) {
                    failed++;
                    LogBus.log(`第 ${i + 1} 题题型未识别，跳过`, 'red');
                    continue;
                }

                const optLis = Array.from(item.querySelectorAll('.option-list > li'));
                const fillInputs = Array.from(item.querySelectorAll('input.ofl-ipt, .option-fill-list input, .option-fill-list textarea')).filter((el) => !el.disabled);
                const textarea = item.querySelector('.short-answer-textarea textarea') || item.querySelector('textarea');

                const isDone = [0, 1, 3].includes(info.type)
                    ? optLis.some((li) => li.matches('.active, .selected, .checked'))
                    : info.type === 2
                        ? (fillInputs.length > 0 && fillInputs.every((el) => el.value.trim()))
                        : Boolean(textarea?.value.trim());

                if (!Store.isRedoMode() && info.type === 2 && !isDone && fillInputs.some((el) => el.value.trim())) {
                    failed++;
                    LogBus.log(`第 ${i + 1} 题填空已有部分答案，已保留`, 'orange');
                    continue;
                }
                if (!Store.isRedoMode() && isDone) {
                    answered++;
                    LogBus.log(`第 ${i + 1} 题已作答，跳过`, 'blue');
                    continue;
                }

                const nameEl = item.querySelector('.question-name');
                const nameClone = nameEl ? nameEl.cloneNode(true) : null;
                nameClone?.querySelectorAll('.grey-text').forEach((n) => n.remove());
                const question = AnswerMatcher.cleanQuestionHtml(Dom.escapeHtml((nameClone?.textContent || '').replace(/\s+/g, ' ').trim())) || '随堂练习题';

                const optTexts = optLis.map((li) => {
                    const c = li.cloneNode(true);
                    c.querySelectorAll('.option-letter').forEach((n) => n.remove());
                    return AnswerMatcher.cleanHtmlText(Dom.escapeHtml(c.textContent || ''));
                });

                const prompt = VisualPacker.buildPrompt({
                    type: info.typeName,
                    multiple: info.type === 1,
                    question,
                    options: [0, 1, 3].includes(info.type) ? optTexts : [],
                    answerFormat: info.type === 3
                        ? '只回答正确或错误，或回答选项字母'
                        : info.type === 1
                            ? `多个答案用 '${ANSWER_SEP}' 分隔，或回答选项字母`
                            : info.type === 2
                                ? `多个空用 '${ANSWER_SEP}' 分隔`
                                : info.type === 0
                                    ? '只回答一个选项字母或选项内容'
                                    : ''
                }, nameEl, [0, 1, 3].includes(info.type) ? optLis : []);

                try {
                    const answer = await AiGateway.askQuestion(info.type, prompt, { index: i, total: items.length, typeName: info.typeName });
                    if (!item.isConnected || location.href !== startHref) return;
                    if (Store.isPaused()) { i--; continue; }
                    QuestionEngine.appendAnswerBanner(nameEl, answer);

                    const usedPic = Boolean(prompt._usedPicture);
                    if ([0, 1, 3].includes(info.type)) {
                        let indexes = [];
                        if (info.type === 3) {
                            const j = AnswerMatcher.matchJudge(optTexts, answer, usedPic);
                            if (j >= 0) indexes = [j];
                        }
                        if (!indexes.length) {
                            indexes = AnswerMatcher.matchChoices(optTexts, answer, info.type === 1, usedPic);
                        }
                        if (info.type !== 1) indexes = indexes.slice(0, 1);
                        if (!indexes.length) { failed++; LogBus.log(`第 ${i + 1} 题未匹配到选项`, 'red'); }
                        else {
                            optLis.forEach((li, idx) => {
                                const want = indexes.includes(idx);
                                if (Store.isHighlightOnly()) {
                                    if (want) li.querySelectorAll('.option-letter, .option-result').forEach((n) => { n.style.fontWeight = 'bold'; });
                                    return;
                                }
                                const sel = li.matches('.active, .selected, .checked');
                                if (want !== sel) li.click();
                            });
                            answered++;
                        }
                    } else if (Store.isHighlightOnly()) {
                        LogBus.log('好学生模式：仅显示答案，未写入输入框', 'blue');
                    } else if (info.type === 2) {
                        const parts = fillInputs.length === 1 ? [answer.trim()] : AnswerMatcher.splitAnswers(answer);
                        if (fillInputs.length && parts.length === fillInputs.length && parts.every((v) => v.trim())) {
                            fillInputs.forEach((inp, idx) => Dom.setNativeValue(inp, parts[idx]));
                            answered++;
                        } else {
                            failed++;
                            LogBus.log(`第 ${i + 1} 题填空答案数量不符，未写入`, 'orange');
                        }
                    } else if (textarea) {
                        Dom.setNativeValue(textarea, answer);
                        answered++;
                    } else {
                        failed++;
                    }
                } catch (err) {
                    if (err?.paused) {
                        i--;
                        continue;
                    }
                    failed++;
                    if (err.fatal) return;
                }
                await Dom.sleep(Store.getIntervalMs());
            }

            if (location.href !== startHref || items.some((el) => !el.isConnected)) return;
            LogBus.log(`随堂练习完成：共 ${items.length} 题，已答 ${answered} 题，失败 ${failed} 题`, failed ? 'orange' : 'green');

            if (!Store.isAutoSubmit() || Store.isHighlightOnly()) return;
            if (failed > 0 && !Store.isForceSubmit()) {
                LogBus.log('存在未完成题目，已暂停自动提交', 'orange');
                return;
            }
            const submitBtns = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], .van-button, .submit-btn, .submit, [role="button"]'))
                .filter((el) => !el.disabled && !el.closest('#gg-panel') && el.getAttribute('aria-disabled') !== 'true' && Dom.isVisible(el))
                .filter((el) => /^(?:确认提交|提交|提交答案|提交练习|交卷|提交测验)$/.test((el.textContent || el.value || '').replace(/\s+/g, '')));
            if (submitBtns.length === 1) {
                submitBtns[0].click();
                LogBus.log('已点击随堂练习提交按钮', 'blue');
            } else {
                LogBus.log('未定位到唯一提交按钮，请手动提交', 'orange');
            }
        } finally {
            delete document.documentElement.dataset.ggQuizRunning;
        }
    }

    // --- 6. 视频内嵌弹题适配器 (.ans-videoquiz) ---
    function getVideoQuizResult(container) {
        const span = Array.from(container.querySelectorAll('.ans-videoquiz-tip, .tkTopic_result, span, p, div')).find((n) => {
            if (!Dom.isVisible(n) || n.children.length > 2) return false;
            return /回答正确|答对了|回答错误|答错了|答案错误/.test(n.textContent || '');
        });
        if (!span) return '';
        if (/回答正确|答对了/.test(span.textContent)) return 'correct';
        if (/回答错误|答错了|答案错误/.test(span.textContent)) return 'wrong';
        return '';
    }

    function nextFallbackCombination(record, count, isMultiple) {
        const tried = new Set(record.triedAnswers);
        if (tried.size >= 16 || count <= 0) return [];
        if (!isMultiple) {
            for (let i = 0; i < count; i++) {
                if (!tried.has(String(i))) return [i];
            }
            return [];
        }
        const totalMasks = Math.min(1 << Math.min(count, 8), 256);
        for (let mask = 1; mask < totalMasks; mask++) {
            const combo = [];
            for (let bit = 0; bit < count; bit++) {
                if (mask & (1 << bit)) combo.push(bit);
            }
            const key = combo.join(',');
            if (!tried.has(key)) return combo;
        }
        return [];
    }

    function tickVideoPopupQuiz(doc, media, taskName) {
        if (Store.isPaused() || !media) return false;
        const container = Array.from(doc.querySelectorAll('.ans-videoquiz')).find(Dom.isVisible);
        if (!container) return false;

        const result = getVideoQuizResult(container);
        let optLabels = Array.from(container.querySelectorAll('.ans-videoquiz-opt label'));
        if (!optLabels.length) optLabels = Array.from(container.querySelectorAll('label'));
        const optTexts = optLabels.map((l) => (l.innerText || l.textContent || '').trim());
        const inputs = optLabels.map((l) => l.querySelector('input') || (l.htmlFor ? doc.getElementById(l.htmlFor) : null));
        const typeText = container.querySelector('.tkTopic_title')?.textContent || '';
        const isMulti = /多选|多项/.test(typeText) || inputs.some((inp) => inp?.type === 'checkbox');
        const isJudge = !isMulti && (/判断/.test(typeText) || (optTexts.length === 2 && optTexts.every((t) => /^(?:正确|错误|对|错|是|否|true|false|√|×)$/i.test(AnswerMatcher.normalizeOption(t)))));
        const typeName = isMulti ? '多选题' : (isJudge ? '判断题' : '单选题');

        const titleEl = container.querySelector('.tkItem_title, .ans-videoquiz-title, .ans-videoquiz-subject, .ans-videoquiz-question');
        const qText = (titleEl?.innerText || titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
        const stemImgs = titleEl ? VisualPacker.collectImages(titleEl) : VisualPacker.collectImages(container, '.ans-videoquiz-opt, .tkTopic_numbar, .tkTopic_title, .tkTopic_opt');
        const quizKey = JSON.stringify([media.currentSrc || media.src || taskName, typeName, qText, optTexts]);

        media._ggQuizRecords = media._ggQuizRecords || Object.create(null);
        const rec = media._ggQuizRecords[quizKey] || (media._ggQuizRecords[quizKey] = { phase: 'idle', triedAnswers: [], pending: [], solved: [] });

        if (result === 'correct') {
            rec.phase = 'solved';
            rec.solved = inputs.map((inp, idx) => (inp?.checked ? idx : -1)).filter((i) => i >= 0);
            if (!rec.solved.length) rec.solved = rec.pending.slice();
            if (container.dataset.ggDoneKey === quizKey) return true;
            container.dataset.ggDoneKey = quizKey;
            LogBus.log('视频弹题已答对，继续播放', 'green');
            const contBtn = Array.from(container.querySelectorAll('#videoquiz-continue, .ans-videoquiz-continue')).find(Dom.isVisible);
            try { contBtn?.click(); } catch {}
            setTimeout(() => {
                try {
                    if (container.isConnected && getVideoQuizResult(container) === 'correct') container.remove();
                    if (!Array.from(doc.querySelectorAll('.ans-videoquiz')).some(Dom.isVisible) && media.isConnected && media.paused && !media.ended && !Store.isPaused()) {
                        media.play()?.catch?.(() => {});
                    }
                } catch {}
            }, 800);
            return true;
        }

        if (!optLabels.length) return false;
        try { media.pause(); } catch {}

        const stopManual = (msg) => {
            rec.phase = 'manual';
            LogBus.log(`${msg}，请手动处理视频弹题`, 'orange');
        };
        if (['manual', 'requesting', 'selecting'].includes(rec.phase)) return true;

        const submitBtn = Array.from(container.querySelectorAll('#videoquiz-submit')).find(Dom.isVisible);
        if (rec.phase === 'submitted') {
            if (result === 'wrong') rec.phase = 'retry';
            else if (Date.now() - rec.submittedAt >= 15000) stopManual('视频弹题结果确认超时');
            return true;
        }
        if (result === 'wrong' && !submitBtn) {
            if (!rec.replayAt) {
                const backBtn = Array.from(container.querySelectorAll('#knowledgeBack, .ans-videoquiz-back')).find(Dom.isVisible);
                if (!backBtn) { stopManual('弹题答错后无法回看'); return true; }
                rec.replayAt = Date.now();
                LogBus.log('视频弹题答错，回看知识点后重试', 'orange');
                try { backBtn.click(); } catch { stopManual('回看点击失败'); }
            } else if (Date.now() - rec.replayAt >= 15000) {
                stopManual('回看恢复答题超时');
            }
            return true;
        }
        if (!submitBtn || submitBtn.disabled) return true;
        rec.replayAt = 0;

        const applyAndSubmit = (indexes, skipDelay = false) => {
            rec.pending = [...indexes].sort((a, b) => a - b);
            const run = () => {
                if (Store.isPaused() || !media.isConnected || !Dom.isVisible(container)) { rec.phase = 'ready'; return; }
                indexes.forEach((i) => {
                    if (optLabels[i]) { optLabels[i].style.fontWeight = 'bold'; optLabels[i].style.color = '#dc2626'; }
                });
                if (Store.isHighlightOnly()) { stopManual('好学生模式已标红弹题答案'); return; }
                optLabels.forEach((lbl, idx) => {
                    const want = indexes.includes(idx);
                    const inp = inputs[idx];
                    if (inp ? (inp.checked !== want && (isMulti || want)) : want) lbl.click();
                });
                rec.phase = 'selecting';
                setTimeout(() => {
                    if (Store.isPaused() || !Dom.isVisible(submitBtn) || submitBtn.disabled) { rec.phase = 'ready'; return; }
                    rec.phase = 'submitted';
                    rec.submittedAt = Date.now();
                    rec.triedAnswers.push(rec.pending.join(','));
                    try { submitBtn.click(); LogBus.log('视频弹题已提交', 'green'); } catch { stopManual('提交按钮点击失败'); }
                }, 600);
            };
            const delay = skipDelay ? 0 : Store.getRandomDelayMs();
            if (delay <= 50) run();
            else { rec.phase = 'selecting'; setTimeout(run, delay); }
        };

        if (rec.phase === 'solved') {
            if (!rec.solved.length || rec.triedAnswers.length >= 16) { stopManual('弹题重复次数超限'); return true; }
            applyAndSubmit(rec.solved);
        } else if (rec.phase === 'retry') {
            const next = nextFallbackCombination(rec, optTexts.length, isMulti);
            if (!next.length) { stopManual('视频弹题所有可用组合已试完'); return true; }
            LogBus.log('视频弹题重试备选组合...', 'orange');
            applyAndSubmit(next);
        } else {
            rec.phase = 'requesting';
            const prompt = VisualPacker.buildPrompt({
                type: typeName,
                multiple: isMulti,
                question: qText,
                stemImages: stemImgs,
                options: optTexts,
                answerFormat: isMulti ? `用 '${ANSWER_SEP}' 分隔多个答案` : (isJudge ? '只回答正确或错误' : '只回答一个选项字母或内容')
            }, titleEl, optLabels);

            LogBus.log(`检测到视频弹题：${Dom.escapeHtml(taskName || '')}`, 'purple');
            FontDecryptor.ensureTableReady().then(() => {
                if (rec.phase !== 'requesting') return null;
                return AiGateway.askQuestion(isMulti ? 1 : (isJudge ? 3 : 0), prompt, { index: null, total: null, typeName });
            }).then((answer) => {
                if (rec.phase !== 'requesting') return;
                if (!answer) { stopManual('视频弹题未获取到有效答案'); return; }
                const usedPic = Boolean(prompt._usedPicture);
                let indexes = [];
                if (isJudge) {
                    const j = AnswerMatcher.matchJudge(optTexts, answer, usedPic);
                    if (j >= 0) indexes = [j];
                }
                if (!indexes.length) indexes = AnswerMatcher.matchChoices(optTexts, answer, isMulti, usedPic);
                if (!indexes.length) { stopManual('视频弹题未匹配到选项'); return; }
                applyAndSubmit(indexes, true);
            }).catch((err) => {
                if (rec.phase !== 'requesting') return;
                if (err?.fontBlocked) {
                    stopManual('字体映射表加载失败，无法开启自动答题');
                    return;
                }
                if (err?.paused || Store.isPaused()) {
                    rec.phase = 'idle';
                    return;
                }
                stopManual('视频弹题 AI 作答失败');
            });
        }
        return true;
    }

    return {
        ensureFontReadyForAnswer,
        runChapterQuizFrame,
        runHomeworkPage,
        runSingleExamPage,
        runPreviewExamPage,
        runInClassQuizPage,
        tickVideoPopupQuiz
    };
})();
