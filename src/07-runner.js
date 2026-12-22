// ============================================================================
// 模块 07：章节任务执行器、媒体播放控制器与跨课程队列调度器
// ============================================================================

const CourseQueue = (() => {
    const RELAY_PREFIX = '[GuguRelay:';

    function getBaseDomain(host) {
        const h = String(host || '').toLowerCase();
        if (h === 'xuexitong.com' || h.endsWith('.xuexitong.com')) return 'chaoxing.com';
        const m = h.match(/([^.]+\.(?:com|net|org|edu)\.cn|[^.]+\.[^.]+)$/i);
        return m ? m[0] : h;
    }

    function isPortalHost(url) {
        return /^(?:i(?:\.mooc)?|www|passport)\.(?:chaoxing|xuexitong)\.com$/i.test(url.hostname);
    }

    function isMooc2Host(url) {
        return /^mooc2(?:-ans)?\.(?:chaoxing|xuexitong)\.com$/i.test(url?.hostname || '');
    }

    function isCourseHomePath(url) {
        return /\/(?:mycourse\/stu|fanyav3\/stu)\/?$/i.test(url.pathname) && !isPortalHost(url);
    }

    function isErrorPage(url, html = '') {
        return /\/(?:errorTips-404\.html|404(?:\.html)?)\/?$/i.test(url.pathname)
            || /<title[^>]*>\s*(?:错误提示\s*[-–]\s*404|404\b)|抱歉[，,]您(?:所浏览|访问)的页面不存在|页面不存在[！!]?\s*[（(]404[）)]/i.test(html);
    }

    function isLoginPage(url, html = '') {
        return /passport/i.test(url?.hostname || url?.href || '') || /<title>\s*用户登录/.test(html || '');
    }

    function isAllowedOrigin(url) {
        if (!url || /passport/i.test(url.hostname || '')) return false;
        return url.origin === location.origin
            || (url.protocol === 'https:' && /\.(chaoxing|xuexitong)\.com$/i.test(url.hostname))
            || (url.protocol === location.protocol && getBaseDomain(url.hostname) === getBaseDomain(location.hostname));
    }

    function courseBaseOrigin(url) {
        return isPortalHost(url) ? 'https://mooc1-1.chaoxing.com' : url.origin;
    }

    function parseCourseIds(url, root) {
        const params = url.searchParams;
        const readParam = (names) => {
            for (const [k, v] of params.entries()) {
                if (v && names.includes(k.toLowerCase())) return v;
            }
            return '';
        };
        const field = (names) => {
            for (const n of names) {
                const v = root?.querySelector?.(`#${n}, input[name="${n}"]`)?.value;
                if (v && String(v).trim()) return String(v).trim();
            }
            return readParam(names.map((n) => n.toLowerCase()));
        };
        const courseId = field(['courseid', 'courseId']) || root?.getAttribute?.('courseid') || '';
        const clazzId = field(['clazzid', 'clazzId', 'classid', 'classId']) || root?.getAttribute?.('clazzid') || '';
        const cpi = field(['cpi']) || root?.getAttribute?.('personid') || '';
        const key = /^[1-9]\d*$/.test(courseId) && /^[1-9]\d*$/.test(clazzId) ? `${courseId}_${clazzId}` : '';
        return { courseId, clazzId, key, cpi, enc: field(['stuenc', 'enc']), oldEnc: field(['oldenc']) };
    }

    function normalizeEntryUrl(href, base) {
        if (!href) return null;
        try {
            const raw = href.trim().replace(/&amp;/gi, '&');
            const isRel = !/^(?:[a-z][\w+.-]*:|\/\/)/i.test(raw);
            const url = new URL(raw, base);
            if (url.protocol === 'http:' && /\.(chaoxing|xuexitong)\.com$/i.test(url.hostname)) url.protocol = 'https:';
            if (!isAllowedOrigin(url) || !/^https?:$/.test(url.protocol) || url.username || url.password) return null;
            const isMiddle = /\/visit\/stucoursemiddle\/?$/i.test(url.pathname);
            if (isPortalHost(url) && (isRel || isMiddle)) {
                if (isMiddle) url.host = 'mooc1-1.chaoxing.com';
                else if (/^\/mooc2-ans(?:-vue)?\/(?:mycourse|fanyav3)\/stu\/?$/i.test(url.pathname)) url.host = 'mooc2-ans.chaoxing.com';
            }
            return isMiddle || (isCourseHomePath(url) && parseCourseIds(url).key) ? url : null;
        } catch {
            return null;
        }
    }

    function entryPriority(url) {
        return isCourseHomePath(url) ? (parseCourseIds(url).enc ? 3 : 1) : 2;
    }

    function resolveStudyOrigin(win, fallback, scriptText = '') {
        const candidates = [];
        try {
            const host = win?.ServerHost?.mooc1Domain;
            if (typeof host === 'string' && /^https?:\/\/[^/\s]+/i.test(host)) candidates.push(host);
        } catch {}
        if (scriptText) {
            const m = scriptText.match(/\bmooc1Domain\s*[:=]\s*['"](https?:\/\/[^"'\s/]+)/i);
            if (m) candidates.push(m[1]);
        }
        for (const raw of candidates) {
            try {
                const u = new URL(raw);
                if (u.protocol === 'http:' && /\.(chaoxing|xuexitong)\.com$/i.test(u.hostname)) u.protocol = 'https:';
                if (isAllowedOrigin(u) && !isPortalHost(u) && !isMooc2Host(u)) return u.origin;
            } catch {}
        }
        try {
            const u = new URL(fallback || win?.location?.origin || location.origin);
            if (isPortalHost(u) || isMooc2Host(u)) return 'https://mooc1.chaoxing.com';
            return u.origin;
        } catch {
            return 'https://mooc1.chaoxing.com';
        }
    }

    async function fetchHtml(url, form) {
        const method = form ? 'POST' : 'GET';
        const headers = form ? { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' } : {};
        let finalUrl = url;
        let html = '';

        if (url.origin === location.origin && !url.pathname.includes('/stucoursemiddle')) {
            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            const timer = ac ? setTimeout(() => ac.abort(), 10000) : 0;
            try {
                const resp = await fetch(url, { method, headers, body: form, credentials: 'include', signal: ac?.signal });
                if (!resp.ok) throw new Error(`请求失败 (${resp.status})`);
                finalUrl = new URL(resp.url || url.href);
                html = await resp.text();
            } finally {
                if (timer) clearTimeout(timer);
            }
        } else {
            const xhr = await HttpClient.send({ method, url: url.href, headers, data: form, timeout: 10000 });
            if (xhr.status < 200 || xhr.status >= 300) throw new Error(`请求失败 (${xhr.status})`);
            finalUrl = new URL(xhr.finalUrl || url.href);
            html = xhr.responseText || '';
        }

        if (isLoginPage(finalUrl, html)) {
            const err = new Error('登录状态已失效，请重新登录');
            err.loginExpired = true;
            throw err;
        }
        if (!isAllowedOrigin(finalUrl)) throw new Error('页面跳转超出允许域');
        if (isErrorPage(finalUrl, html)) throw new Error('课程页面返回 404');
        return { url: finalUrl, html, doc: new DOMParser().parseFromString(html, 'text/html') };
    }

    function parseCourseCards(page) {
        const { doc, url } = page;
        const map = new Map();
        const push = (info, entry, name, ended) => {
            if (!info.key || !entry) return;
            const prev = map.get(info.key);
            if (prev) {
                prev.ended = prev.ended || Boolean(ended);
                if (entryPriority(entry) > entryPriority(prev.entry)) prev.entry = entry;
                return;
            }
            map.set(info.key, {
                courseId: info.courseId,
                clazzId: info.clazzId,
                key: info.key,
                cpi: info.cpi,
                entry,
                name: (name || '').trim() || `课程 ${info.courseId}`,
                ended: Boolean(ended)
            });
        };

        for (const card of doc.querySelectorAll('div.course, li.course')) {
            const links = [card, ...card.querySelectorAll('a[href], [data-url]')]
                .flatMap((a) => [a.getAttribute('href'), a.getAttribute('data-url')])
                .map((h) => normalizeEntryUrl(h, url))
                .filter(Boolean);
            let entry = links.sort((a, b) => entryPriority(b) - entryPriority(a))[0];
            const info = parseCourseIds(entry || new URL(url.origin), card);
            if (entry && parseCourseIds(entry).key && parseCourseIds(entry).key !== info.key) continue;
            if (!entry && info.key && info.cpi) {
                const built = new URL('/mooc-ans/visit/stucoursemiddle', courseBaseOrigin(url));
                built.search = new URLSearchParams({ courseid: info.courseId, clazzid: info.clazzId, vc: 1, cpi: info.cpi, ismooc2: 1, v: 2 });
                entry = normalizeEntryUrl(built.href, url);
            }
            const nameEl = card.querySelector('.course-name');
            const cover = card.querySelector('.course-cover');
            const ended = Boolean(card.querySelector('.not-open-tip, .course-status-end')) || /已结课|已结束/.test(cover?.textContent || '');
            push(info, entry, nameEl?.getAttribute('title') || nameEl?.textContent || '', ended);
        }

        for (const link of doc.querySelectorAll('a[href*="stucoursemiddle"],a[href*="/mycourse/stu"],a[href*="/fanyav3/stu"],[data-url*="/mycourse/stu"],[data-url*="stucoursemiddle"],[data-url*="/fanyav3/stu"]')) {
            if (link.closest('div.course, li.course')) continue;
            const entry = normalizeEntryUrl(link.getAttribute('href'), url) || normalizeEntryUrl(link.getAttribute('data-url'), url);
            if (entry) push(parseCourseIds(entry), entry, link.title || link.textContent, false);
        }
        return [...map.values()];
    }

    async function fetchCourses(origin, isActive = () => true) {
        const form = 'courseType=1&courseFolderId=0&baseEducation=0&superstarClass=&courseFolderSize=0';
        const hosts = new Set([courseBaseOrigin(new URL(origin))]);
        if (/(?:^|\.)(?:chaoxing|xuexitong)\.com$/i.test(new URL(origin).hostname)) {
            hosts.add('https://mooc1-1.chaoxing.com');
            hosts.add('https://mooc2-ans.chaoxing.com');
        }
        for (const host of hosts) {
            for (const path of ['/mooc-ans/visit/courselistdata', '/mooc2-ans/visit/courselistdata', '/visit/interaction']) {
                if (!isActive()) return [];
                try {
                    const list = parseCourseCards(await fetchHtml(new URL(path, host), path === '/visit/interaction' ? undefined : form));
                    if (list.length) return list;
                } catch (err) {
                    if (err?.loginExpired) throw err;
                }
            }
        }
        throw new Error('未能读取课程列表，请确认已登录学习通');
    }

    // 队列持久化
    function planKey(uid) { return 'coursePlan.v1.' + uid; }

    function readPlan(uid) {
        if (!uid) return null;
        const raw = Store.getGlobal(planKey(uid), '');
        if (!raw) return null;
        try {
            const p = JSON.parse(raw);
            if (Array.isArray(p.keys) && p.keys.every((k) => /^\d+_\d+$/.test(k))
                && new Set(p.keys).size === p.keys.length
                && ['running', 'draft', 'stopped', 'done'].includes(p.state)
                && Number.isInteger(p.index) && p.index >= 0
                && (p.state === 'running' ? (p.index < p.keys.length && Boolean(p.id)) : p.index <= p.keys.length)) {
                return p;
            }
        } catch {}
        return { keys: [], index: 0, state: 'stopped' };
    }

    function writePlan(uid, plan) {
        if (!uid || uid !== Dom.getAccountUid()) return false;
        const raw = JSON.stringify(plan);
        if (!Store.setGlobal(planKey(uid), raw)) return false;
        Dom.getPanelDocument().dispatchEvent(new Event('gg-plan-change'));
        return true;
    }

    function deletePlan(uid) {
        if (!uid) return;
        Store.removeGlobal(planKey(uid));
        Dom.getPanelDocument().dispatchEvent(new Event('gg-plan-change'));
    }

    function canSwitchCourse() {
        return Store.isAutoNextCourse() && !Store.isPaused() && !Store.isReviewMode() && !Store.isRedoMode();
    }

    function clearRelay(win) {
        try {
            const name = String(win.name || '');
            const m = name.match(/\[GuguRelay:([a-z0-9-]+)\]/i);
            if (!m) return;
            Store.removeGlobal('courseRelay.' + m[1]);
            win.name = name.replace(/\[GuguRelay:[a-z0-9-]+\]/gi, '');
        } catch {}
    }

    function createRelay(win, payload) {
        clearRelay(win);
        const bytes = new Uint32Array(2);
        crypto.getRandomValues(bytes);
        const token = Array.from(bytes, (n) => n.toString(16)).join('-');
        Store.setGlobal('courseRelay.' + token, JSON.stringify({ ...payload, time: Date.now() }));
        win.name = `${RELAY_PREFIX}${token}]${String(win.name || '')}`;
        return token;
    }

    function getTabId(win) {
        try {
            let id = win.sessionStorage.getItem('GuguCourse.tabId');
            if (!id) {
                id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
                win.sessionStorage.setItem('GuguCourse.tabId', id);
            }
            return id;
        } catch {
            return 'default';
        }
    }

    function readRound(win, uid) {
        try {
            const raw = Store.getGlobal(`courseRound.${uid}.${getTabId(win)}`, '');
            const data = raw ? JSON.parse(raw) : null;
            if (data && Date.now() - data.time < 12 * 3600000 && Array.isArray(data.seen)) return new Set(data.seen);
        } catch {}
        return new Set();
    }

    function saveRound(win, uid, seen) {
        Store.setGlobal(`courseRound.${uid}.${getTabId(win)}`, JSON.stringify({ time: Date.now(), seen: [...seen] }));
    }

    function clearRound(win, uid) {
        Store.removeGlobal(`courseRound.${uid}.${getTabId(win)}`);
    }

    function isUnopenedStatus(s) { return /未开放|暂不开放|未解锁|暂未开启|即将开放|后开放/.test(s || ''); }
    function isPendingStatus(s) { return /待完成|未完成/.test(s || ''); }

    function findFirstPendingChapter(doc) {
        const rows = doc.querySelectorAll('.chapter_item, h3 a[href*="studentstudy"]');
        if (!rows.length) return /暂无章节|暂无目录|没有章节/.test(doc.body?.textContent || '') ? null : undefined;
        let unknown = false;
        const lockSel = '.closedlock, .lock, .icon_lock, .icon-lock, .catalog_lock';
        for (const row of rows) {
            const item = row.closest('.chapter_item, h3') || row.parentElement || row;
            const status = Array.from(item.querySelectorAll('.bntHoverTips, .prevHoverTips, .catalog_task'), (n) => n.textContent || '').join(' ');
            if (item.matches?.(lockSel) || item.querySelector(lockSel) || /闯关/.test(status) || isUnopenedStatus(status)) continue;
            if (item.querySelector('.icon_yiwanc, .openlock') || (/已完成/.test(status) && !isPendingStatus(status))) continue;
            const countRaw = item.querySelector('input.knowledgeJobCount')?.value ?? item.querySelector('.catalog_points_yi, .orange, .orange01, .orangeNew')?.textContent;
            const countText = String(countRaw ?? '').trim();
            const pickAction = (el) => {
                if (el.matches?.('a[href*="studentstudy"], [onclick*="toOld"]')) return el;
                const studyLink = el.querySelector?.('a[href*="studentstudy"]');
                if (studyLink) return studyLink;
                const toOldEl = el.querySelector?.('[onclick*="toOld"]');
                if (toOldEl) return toOldEl;
                const links = el.querySelectorAll ? Array.from(el.querySelectorAll('a[href]')) : [];
                const validLink = links.find((a) => !/^\s*javascript:/i.test(a.getAttribute('href') || ''));
                return validLink || el;
            };
            const action = pickAction(row);
            if (/^\d+$/.test(countText)) {
                if (Number(countText) === 0) continue;
                return action;
            }
            if (isPendingStatus(status)) return action;
            unknown = true;
        }
        return unknown ? undefined : null;
    }

    function buildStudyUrl(course, homeInfo, catalogPage, row, origin) {
        const info = parseCourseIds(catalogPage.url, catalogPage.doc);
        const args = (row?.getAttribute('onclick') || '').match(/toOld\(\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)/);
        const rawHrefAttr = row?.getAttribute('href') || '';
        const link = rawHrefAttr && !/^\s*javascript:/i.test(rawHrefAttr) ? rawHrefAttr : '';
        if ((info.key && info.key !== course.key) || (args && `${args[1]}_${args[3]}` !== course.key)) return { mismatch: true };

        let chapterId = args?.[2] || '';
        const scripts = Array.from(catalogPage.doc.querySelectorAll('script:not([src])'), (n) => n.textContent || '').join('\n');
        const studyOrigin = resolveStudyOrigin(null, origin, scripts);
        let cpi = scripts.match(/\bvar\s+cpi\s*=\s*['"]?(\d+)/)?.[1] || info.cpi || homeInfo.cpi || course.cpi;
        let enc = info.oldEnc || scripts.match(/\bvar\s+enc\s*=\s*["']([^"']+)["']/)?.[1] || homeInfo.oldEnc || catalogPage.doc.querySelector('#enc')?.value || '';

        if (link) {
            try {
                const target = new URL(link, catalogPage.url);
                if (!isAllowedOrigin(target) || isPortalHost(target) || isErrorPage(target)) return { mismatch: true };
                const ids = parseCourseIds(target);
                if ((ids.key && ids.key !== course.key) || (ids.courseId && ids.courseId !== course.courseId)) return { mismatch: true };
                const params = target.searchParams;
                chapterId = params.get('chapterId') || params.get('chapterid') || chapterId;
                enc = params.get('enc') || enc;
                cpi = params.get('cpi') || cpi;
                if (/\/mycourse\/studentstudy\/?$/i.test(target.pathname)) {
                    if (isMooc2Host(target)) target.host = new URL(studyOrigin).host;
                    return { url: target.href };
                }
            } catch {
                return { mismatch: true };
            }
        }
        if (/^\d+$/.test(chapterId) && enc && cpi) {
            const studyUrl = new URL('/mycourse/studentstudy', studyOrigin);
            const studyQs = new URLSearchParams();
            studyQs.set('chapterId', chapterId);
            studyQs.set('courseId', course.courseId);
            studyQs.set('clazzid', course.clazzId);
            studyQs.set('cpi', cpi);
            studyQs.set('enc', enc);
            studyQs.set('mooc2', '1');
            studyQs.set('hidetype', '0');
            studyQs.set('fanyaVersion', '0');
            studyUrl.search = studyQs;

            const transferUrl = new URL('/mycourse/transfer', studyOrigin);
            const transferQs = new URLSearchParams();
            transferQs.set('moocId', course.courseId);
            transferQs.set('clazzid', course.clazzId);
            transferQs.set('linkTime', String(Date.now()));
            transferQs.set('ut', 's');
            transferQs.set('refer', studyUrl.href);
            transferUrl.search = transferQs;
            return { url: transferUrl.href };
        }
        return { url: '' };
    }

    async function resolveCourseHome(course, isActive) {
        const entries = [course.entry];
        if (/\/visit\/stucoursemiddle\/?$/i.test(course.entry.pathname) && /\.chaoxing\.com$/i.test(course.entry.hostname)) {
            for (const host of ['mooc1-1.chaoxing.com', 'mooc1.chaoxing.com']) {
                const alt = new URL(course.entry.href);
                alt.host = host;
                if (!entries.some((e) => e.href === alt.href)) entries.push(alt);
            }
        }
        for (const entry of entries) {
            if (!isActive()) return null;
            try {
                const page = await fetchHtml(entry);
                if (!isActive()) return null;
                if (isPortalHost(page.url) || isErrorPage(page.url, page.html)) continue;
                const key = parseCourseIds(page.url).key;
                const info = parseCourseIds(page.url, page.doc);
                if ((key && key !== course.key) || (info.key && info.key !== course.key)) {
                    throw Object.assign(new Error('课程班级不一致'), { mismatch: true });
                }
                if (isCourseHomePath(page.url) && key === course.key) return page;
                if (info.key === course.key && (info.enc || page.doc.querySelector('iframe[src*="studentcourse"], [data-url*="studentcourse"]'))) return page;
            } catch (err) {
                if (err?.loginExpired || err?.mismatch) throw err;
            }
        }
        return null;
    }

    async function switchNextCourse(win = Dom.getStudyWindow(), studyOrigin = '', prevFails = 0, fallbackKey = '', fromStart = false) {
        if (!canSwitchCourse()) return false;
        const uid = Dom.getAccountUid();
        if (!uid) {
            LogBus.log('未能识别当前学习通账号，已取消自动切课', 'orange');
            return false;
        }
        const plan = readPlan(uid);
        if (plan && plan.state !== 'running') {
            if (plan.state === 'draft' && plan.keys.length) LogBus.log('已选课程队列尚未启动，本次不自动切课', 'blue');
            else LogBus.log(plan.state === 'done' ? '课程队列已完成' : '课程队列已停止', 'blue');
            return false;
        }

        const origin = resolveStudyOrigin(win, studyOrigin || win.location.origin);
        const startHref = win.location.href;
        const isActive = () => canSwitchCourse() && win.location.href === startHref && Dom.getAccountUid() === uid;
        const halt = (msg, state = 'stopped') => {
            if (plan) writePlan(uid, { ...plan, state });
            LogBus.log(msg, state === 'done' ? 'green' : 'orange');
            return false;
        };

        try {
            const courses = await fetchCourses(origin, isActive);
            if (!isActive()) return false;
            const curKey = parseCourseIds(new URL(win.location.href), win.document).key || fallbackKey;
            const byKey = new Map(courses.map((c) => [c.key, c]));

            let candidates = [];
            if (plan) {
                let idx = plan.index;
                if (!fromStart && curKey && plan.keys[idx] === curKey) idx++;
                candidates = plan.keys.slice(idx).map((k, offset) => ({ key: k, index: idx + offset, course: byKey.get(k) }));
                if (!candidates.length) return halt('所选课程队列已全部完成', 'done');
            } else {
                const seen = readRound(win, uid);
                if (curKey) { seen.add(curKey); saveRound(win, uid, seen); }
                candidates = courses.filter((c) => !c.ended && !seen.has(c.key)).map((c) => ({ key: c.key, course: c }));
                if (!candidates.length) {
                    clearRound(win, uid);
                    LogBus.log('所有可用课程本轮已检查完毕', 'green');
                    return false;
                }
            }

            let failures = prevFails;
            for (const cand of candidates) {
                if (!isActive()) return false;
                const course = cand.course;
                if (!course || course.ended) {
                    if (plan) {
                        if (++failures >= 3) return halt('连续多门课程不可用，已停止队列');
                        writePlan(uid, { ...plan, index: cand.index + 1 });
                    }
                    continue;
                }
                if (plan) writePlan(uid, { ...plan, index: cand.index });
                const home = await resolveCourseHome(course, isActive).catch((e) => { if (e?.loginExpired) throw e; return null; });
                if (!home) {
                    if (++failures >= 3) return halt('连续进入课程失败，已停止自动切课');
                    continue;
                }
                const homeInfo = parseCourseIds(home.url, home.doc);
                const catSrc = home.doc.querySelector('iframe[src*="/mycourse/studentcourse"]')?.getAttribute('src')
                    || home.doc.querySelector('[data-url*="/mycourse/studentcourse"]')?.getAttribute('data-url');
                let catUrl = null;
                if (catSrc) {
                    try { catUrl = new URL(catSrc, home.url); } catch { catUrl = null; }
                }
                if (!catUrl && homeInfo.enc && (homeInfo.cpi || course.cpi)) {
                    catUrl = new URL('/mooc2-ans/mycourse/studentcourse', home.url);
                    catUrl.search = new URLSearchParams({
                        courseid: course.courseId,
                        clazzid: course.clazzId,
                        cpi: homeInfo.cpi || course.cpi,
                        ut: 's',
                        t: Date.now(),
                        stuenc: homeInfo.enc,
                        enc: homeInfo.enc
                    });
                }

                let studyLink = '';
                if (catUrl) {
                    try {
                        const catPage = await fetchHtml(catUrl);
                        const row = findFirstPendingChapter(catPage.doc);
                        if (row === null) {
                            LogBus.log(`课程「${Dom.escapeHtml(course.name)}」已无未完成章节，跳过`, 'green');
                            if (!plan) { const s = readRound(win, uid); s.add(course.key); saveRound(win, uid, s); }
                            continue;
                        }
                        if (row) studyLink = buildStudyUrl(course, homeInfo, catPage, row, origin).url || '';
                    } catch (err) {
                        if (err?.loginExpired) throw err;
                    }
                }

                const targetUrl = studyLink || home.url.href;
                if (!studyLink) {
                    createRelay(win, { planId: plan?.id, uid, target: course.key, origin, fails: failures });
                }
                LogBus.log(`即将切换至课程：${Dom.escapeHtml(course.name)}`, 'green');
                await Dom.sleep(1000);
                if (!isActive()) { clearRelay(win); return false; }
                win.location.assign(targetUrl);
                return true;
            }
            if (plan) return halt('队列剩余课程均已完成或不可用，队列结束', 'done');
            clearRound(win, uid);
            LogBus.log('全部可用课程均已处理完毕', 'green');
            return false;
        } catch (err) {
            return halt(err?.loginExpired ? '登录已失效，请重新登录学习通' : `切课失败：${err?.message || '请检查网络'}`);
        }
    }

    async function resumeRelayedCourse() {
        const m = String(PAGE_WIN.name || '').match(/\[GuguRelay:([a-z0-9-]+)\]/i);
        if (!m) return;
        const token = m[1];
        const key = 'courseRelay.' + token;
        const raw = Store.getGlobal(key, '');
        if (!raw) { clearRelay(PAGE_WIN); return; }

        let relay;
        try { relay = JSON.parse(raw); } catch { clearRelay(PAGE_WIN); return; }
        const uid = Dom.getAccountUid();
        if (!relay || Date.now() - relay.time > 120000 || relay.uid !== uid) { clearRelay(PAGE_WIN); return; }
        const plan = readPlan(relay.uid);
        if (plan ? (plan.state !== 'running' || plan.id !== relay.planId || plan.keys[plan.index] !== relay.target) : relay.planId) {
            clearRelay(PAGE_WIN);
            return;
        }

        const studyOrigin = resolveStudyOrigin(PAGE_WIN, relay.origin || location.origin);
        let clickedNav = false;
        for (let i = 0; i < 20; i++) {
            const curUrl = new URL(location.href);
            const curInfo = parseCourseIds(curUrl, document);
            if (curInfo.key && curInfo.key !== relay.target) { clearRelay(PAGE_WIN); return; }

            let targetDoc = document;
            let targetUrl = curUrl;
            let row = findFirstPendingChapter(document);

            if (row === undefined && !curUrl.pathname.includes('/mycourse/studentcourse')) {
                const frame = Array.from(document.querySelectorAll('iframe')).find((f) => (f.getAttribute('src') || f.src || '').includes('studentcourse'));
                if (!frame && !clickedNav) {
                    const nav = document.querySelector('[data-url*="studentcourse"]');
                    if (nav && typeof nav.click === 'function') { clickedNav = true; nav.click(); }
                }
                if (frame) {
                    try {
                        const fDoc = Dom.frameDoc(frame);
                        if (fDoc && fDoc.readyState === 'complete') {
                            targetDoc = fDoc;
                            targetUrl = new URL(frame.contentWindow.location.href);
                            row = findFirstPendingChapter(fDoc);
                        }
                    } catch {}
                }
            }

            if (row === null) {
                clearRelay(PAGE_WIN);
                LogBus.log('当前课程无可学习章节，继续切换下一门...', 'orange');
                await switchNextCourse(PAGE_WIN, studyOrigin, 0, curInfo.key || relay.target);
                return;
            }
            if (row) {
                clearRelay(PAGE_WIN);
                const res = curInfo.key ? buildStudyUrl(curInfo, curInfo, { url: targetUrl, doc: targetDoc }, row, studyOrigin) : { url: '' };
                if (res.url && !isPortalHost(new URL(res.url))) {
                    LogBus.log('中转成功，正在进入首个未完成章节...', 'green');
                    PAGE_WIN.location.assign(res.url);
                } else {
                    LogBus.log('中转成功，正在点击首个未完成章节...', 'green');
                    row.click();
                }
                return;
            }
            if (i >= 6 && !relay.triedCatalog && !curUrl.pathname.includes('/mycourse/studentcourse') && curInfo.key && curInfo.enc && curInfo.cpi) {
                relay.triedCatalog = true;
                Store.setGlobal(key, JSON.stringify(relay));
                const cat = new URL('/mooc2-ans/mycourse/studentcourse', curUrl);
                cat.search = new URLSearchParams({
                    courseid: curInfo.courseId,
                    clazzid: curInfo.clazzId,
                    cpi: curInfo.cpi,
                    ut: 's',
                    t: Date.now(),
                    stuenc: curInfo.enc,
                    enc: curInfo.enc
                });
                PAGE_WIN.location.replace(cat.href);
                return;
            }
            await Dom.sleep(500);
        }

        clearRelay(PAGE_WIN);
        LogBus.log('读取课程目录超时，继续切换下一门...', 'orange');
        await switchNextCourse(PAGE_WIN, studyOrigin, (relay.fails || 0) + 1, relay.target);
    }

    return {
        isErrorPage,
        isLoginPage,
        isMooc2Host,
        parseCourseIds,
        resolveStudyOrigin,
        buildStudyUrl,
        parseCourseCards,
        fetchCourses,
        readPlan,
        writePlan,
        deletePlan,
        canSwitchCourse,
        clearRelay,
        clearRound,
        isUnopenedStatus,
        isPendingStatus,
        findFirstPendingChapter,
        switchNextCourse,
        resumeRelayedCourse
    };
})();

const ChapterRunner = (() => {
    let navigating = false;
    function visitedKey(uid, courseKey) {
        return `GuguCourse.visited.${uid || 'anon'}.${courseKey}`;
    }

    function readVisited(win, uid, courseKey) {
        try {
            const raw = win.sessionStorage.getItem(visitedKey(uid, courseKey));
            const arr = raw ? JSON.parse(raw) : null;
            if (Array.isArray(arr)) return new Set(arr);
        } catch {}
        return new Set();
    }

    function saveVisited(win, uid, courseKey, set) {
        try { win.sessionStorage.setItem(visitedKey(uid, courseKey), JSON.stringify([...set])); } catch {}
    }

    function clearVisited(win, uid, courseKey) {
        try { win.sessionStorage.removeItem(visitedKey(uid, courseKey)); } catch {}
    }

    function isPlaybackRateDisabled(doc) {
        const container = doc?.querySelector('.vjs-playback-rate');
        if (!container) return true;
        return container.classList.contains('vjs-hidden') || container.style.display === 'none';
    }

    function enforceRate(media, rate) {
        try {
            media._ggTargetRate = rate;
            if (!media._ggRateGuarded) {
                media._ggRateGuarded = true;
                media.addEventListener('ratechange', () => {
                    if (media._ggTargetRate && Math.abs(media.playbackRate - media._ggTargetRate) > 0.01) {
                        try { media.playbackRate = media._ggTargetRate; } catch {}
                    }
                });
            }
            media.playbackRate = rate;
        } catch {}
    }

    function findMediaInFrames(iframes) {
        for (const frame of iframes) {
            const doc = Dom.frameDoc(frame);
            if (!doc) continue;
            const media = doc.querySelector('video, audio');
            if (media) return { media, doc };
            const nested = doc.querySelectorAll('iframe');
            if (nested.length) {
                const hit = findMediaInFrames(nested);
                if (hit) return hit;
            }
        }
        return null;
    }

    async function runMediaTask(iframe, attachment) {
        const { isPassed, property = {} } = attachment;
        const { _jobid: jobId, name = '未命名媒体', objectid: objectId, module } = property;
        const isAudio = attachment.type === 'audio' || module === 'insertaudio';
        const label = isAudio ? '音频' : '视频';

        const review = Store.isReviewMode();
        if (!review && isPassed === true) {
            LogBus.log(`${label}「${Dom.escapeHtml(name)}」已完成，跳过`, 'green');
            return;
        }
        if (review && isPassed === true) {
            LogBus.log(`复习模式：从头重播「${Dom.escapeHtml(name)}」补挂时长`, 'blue');
        }

        const retryKey = `GuguCourse.mediaRetry:${location.search}:${jobId || objectId || name}`;
        if (sessionStorage.getItem(retryKey) === 'skip') {
            LogBus.log(`${label}「${Dom.escapeHtml(name)}」此前解析超时已标记跳过`, 'orange');
            return;
        }

        LogBus.log(`开始处理${label}：${Dom.escapeHtml(name)}`, 'purple');
        let found = null;
        const startAt = Date.now();
        while (Date.now() - startAt < 30000) {
            if (!(await Dom.waitWhilePaused())) return;
            found = iframe
                ? findMediaInFrames([iframe])
                : findMediaInFrames(document.querySelectorAll('.ans-attach-ct iframe'));
            if (found) break;
            await Dom.sleep(1000);
        }

        if (!found) {
            if (sessionStorage.getItem(retryKey) !== 'retried') {
                sessionStorage.setItem(retryKey, 'retried');
                LogBus.log(`${label}解析超时，刷新页面重试一次...`, 'orange');
                try { Dom.getStudyWindow().location.reload(); } catch { location.reload(); }
                await Dom.sleep(10000);
                return;
            }
            sessionStorage.setItem(retryKey, 'skip');
            LogBus.log(`${label}重试后仍未解析到播放器，自动跳过`, 'red');
            return;
        }

        try { sessionStorage.removeItem(retryKey); } catch {}
        const { media, doc } = found;
        const jobContainer = iframe?.closest?.('.ans-attach-ct') || iframe?.parentElement || null;
        let rateRestored = false;
        let curRate = Store.getRate();
        let reviewResetDone = false;

        if (!isAudio && isPlaybackRateDisabled(doc) && curRate > 1) {
            LogBus.log(`页面禁用了倍速菜单，将强制应用 ${curRate}×（高倍速可能被风控，建议 1×）`, 'orange');
        } else if (curRate > 1) {
            LogBus.log(`当前倍速：${curRate}×（高倍速可能导致进度重置，建议 1×）`, 'orange');
        }
        LogBus.log(`${Dom.escapeHtml(name)} - 启动播放（${curRate}×）`, 'blue');

        return new Promise((resolve) => {
            let finished = false;
            let lastTime = Number(media.currentTime) || 0;
            let lastProgressAt = Date.now();
            let wakeAttempts = 0;

            const liveRate = () => (rateRestored ? 1 : Store.getRate());
            const isBlocked = () => Store.isPaused() || (!isAudio && Array.from(doc.querySelectorAll('.ans-videoquiz')).some(Dom.isVisible));

            const tryPlay = async () => {
                if (finished || media.ended || isBlocked()) return;
                try {
                    media.muted = true;
                    await media.play();
                    if (!media.paused) enforceRate(media, liveRate());
                } catch {
                    try {
                        const bigPlay = doc.querySelector('.vjs-big-play-button, .vjs-play-control');
                        if (bigPlay && Dom.isVisible(bigPlay)) bigPlay.click();
                    } catch {}
                }
            };

            const resetForReview = () => {
                if (!review || reviewResetDone) return;
                if (media.currentTime > 1) {
                    try {
                        media.currentTime = 0;
                        reviewResetDone = true;
                    } catch {}
                }
            };

            const onPause = () => setTimeout(() => { if (!finished && media.paused) tryPlay(); }, 1000);
            const onTimeUpdate = () => {
                if (!rateRestored && Number.isFinite(media.duration) && media.duration > 0 && media.duration - media.currentTime < 10) {
                    rateRestored = true;
                    if (media._ggTargetRate !== 1) enforceRate(media, 1);
                    media.removeEventListener('timeupdate', onTimeUpdate);
                }
            };

            const unsubRate = EnvGuard.onRateChange(() => {
                const next = Store.getRate();
                if (rateRestored || next === curRate) return;
                curRate = next;
                enforceRate(media, next);
                LogBus.log(`倍速已实时切换为 ${next}×`, 'green');
            });

            const finish = (reason) => {
                if (finished) return;
                finished = true;
                clearInterval(monitorTimer);
                if (quizTimer) clearInterval(quizTimer);
                unsubRate();
                media.removeEventListener('pause', onPause);
                media.removeEventListener('timeupdate', onTimeUpdate);
                media.removeEventListener('ended', onEnded);
                media.removeEventListener('loadedmetadata', resetForReview);
                media.removeEventListener('playing', resetForReview);
                LogBus.log(`${label}「${Dom.escapeHtml(name)}」${reason}`, 'green');
                resolve();
            };

            const onEnded = () => finish('已播放完成');
            media.addEventListener('pause', onPause);
            media.addEventListener('timeupdate', onTimeUpdate);
            media.addEventListener('ended', onEnded);
            if (review) {
                media.addEventListener('loadedmetadata', resetForReview);
                media.addEventListener('playing', resetForReview);
            }

            const monitorTimer = setInterval(() => {
                if (!media.isConnected || !doc.defaultView) { finish('播放器已卸载'); return; }
                const errDlg = doc.querySelector('.vjs-modal-dialog-content');
                if (errDlg && /视频文件损坏|下载中途失败|格式不支持|无法加载|转码|不存在|未找到|无法播放/.test(errDlg.innerText || '')) {
                    finish('加载失败已跳过');
                    return;
                }
                if (isBlocked()) {
                    lastProgressAt = Date.now();
                    return;
                }
                if (!review && jobContainer?.classList.contains('ans-job-finished') && (media.ended || (Number.isFinite(media.duration) && media.duration > 0 && media.duration - media.currentTime < 2))) {
                    finish('任务点已完成');
                    return;
                }
                const cur = Number(media.currentTime) || 0;
                if (Math.abs(cur - lastTime) > 0.25) {
                    lastTime = cur;
                    lastProgressAt = Date.now();
                    wakeAttempts = 0;
                } else {
                    const stalledMs = Date.now() - lastProgressAt;
                    if (stalledMs >= 90000) {
                        finish('播放长期卡顿超时，已跳过');
                        return;
                    }
                    if (stalledMs >= 25000 && wakeAttempts < 3) {
                        wakeAttempts++;
                        LogBus.log(`${label}进度疑似卡顿，尝试唤醒播放器 (${wakeAttempts}/3)...`, 'orange');
                        tryPlay();
                    }
                }
                if (media.paused && !media.ended) tryPlay();
            }, 3000);

            const quizTimer = isAudio ? null : setInterval(() => {
                PageAdapters.tickVideoPopupQuiz(doc, media, name);
            }, 1500);

            resetForReview();
            tryPlay();
        });
    }

    async function reportSimpleJob(kind, attachment, defaults) {
        if (!(await Dom.waitWhilePaused())) return;
        const prop = attachment.property || {};
        const name = prop.name || prop.title || prop.bookname || kind;
        if (attachment.isPassed === true || attachment.job === false || attachment.job === undefined) {
            LogBus.log(`${kind}「${Dom.escapeHtml(name)}」已完成，跳过`, 'green');
            return;
        }
        const endpointMap = {
            文档: '/ananas/job/document',
            阅读: '/ananas/job/readv2',
            读书: '/ananas/job'
        };
        const url = new URL(endpointMap[kind], location.origin);
        url.search = new URLSearchParams({
            jobid: prop.jobid || prop._jobid || attachment.jobid || '',
            knowledgeid: defaults.knowledgeid || '',
            courseid: defaults.courseid || '',
            clazzid: defaults.clazzId || '',
            jtoken: attachment.jtoken || '',
            _dc: String(Date.now())
        });
        try {
            const resp = await fetch(url.href, { credentials: 'include' });
            const res = await resp.json();
            if (res?.status) LogBus.log(`${kind}「${Dom.escapeHtml(name)}」已完成`, 'green');
            else LogBus.log(`${kind}「${Dom.escapeHtml(name)}」汇报返回异常，跳过`, 'orange');
        } catch {
            LogBus.log(`${kind}「${Dom.escapeHtml(name)}」请求失败，跳过`, 'red');
        }
    }

    async function runKnowledgeGraphTask(attachment) {
        if (!(await Dom.waitWhilePaused())) return;
        const name = attachment.property?.name || '知识图谱';
        if (attachment.isPassed === true || attachment.job === false || attachment.job === undefined) {
            LogBus.log(`知识图谱「${Dom.escapeHtml(name)}」已完成，跳过`, 'green');
            return;
        }
        let clicked = false;
        for (const frame of document.querySelectorAll('iframe')) {
            const doc = Dom.frameDoc(frame);
            const btn = doc?.querySelector('#graphPackBtn');
            if (btn) {
                if (!btn.classList.contains('active')) btn.click();
                LogBus.log(`知识图谱「${Dom.escapeHtml(name)}」已展开完成`, 'green');
                clicked = true;
                break;
            }
        }
        if (!clicked) LogBus.log(`知识图谱「${Dom.escapeHtml(name)}」未找到按钮，跳过`, 'orange');
        await Dom.sleep(2500);
    }

    async function refreshCatalogHtml(studyWin) {
        const params = Dom.parseUrlParams(studyWin.location.search);
        const courseId = params.courseId || params.courseid || studyWin.document.getElementById('curCourseId')?.value || '';
        const clazzId = params.clazzid || params.clazzId || studyWin.document.getElementById('curClazzId')?.value || '';
        const cpi = params.cpi || studyWin.document.getElementById('curCpi')?.value || '';
        if (!courseId || !clazzId) return studyWin.document.getElementById('coursetree');

        const url = new URL('/mycourse/studentstudycourselist', studyWin.location.origin);
        url.search = new URLSearchParams({ courseId, clazzid: clazzId, cpi, ut: 's', mooc2: 1 });
        const resp = await fetch(url.href, { credentials: 'include' });
        if (!resp.ok) throw new Error(`目录刷新失败 (${resp.status})`);
        return resp.text();
    }

    function detectSubTabs(studyWin) {
        for (const sel of ['#prev_tab > li', '.prev_ul > li', '#prevTabBox > li']) {
            const tabs = Array.from(studyWin.document.querySelectorAll(sel));
            if (!tabs.length) continue;
            const active = tabs.findIndex((t) => t.classList.contains('active'));
            if (active >= 0) return { active, total: tabs.length, hasNext: active < tabs.length - 1, tabs };
        }
        const curSpan = studyWin.document.querySelector('span.currents');
        if (curSpan) {
            const sibs = [];
            let n = curSpan.nextElementSibling;
            while (n) { if (n.tagName === 'SPAN') sibs.push(n); n = n.nextElementSibling; }
            if (sibs.length) return { active: 0, total: sibs.length + 1, hasNext: true, tabs: [curSpan, ...sibs] };
        }
        return null;
    }

    function parseStudyChapters(catalogDoc) {
        const lockSel = '.closedlock, .lock, .icon_lock, .icon-lock, .catalog_lock';
        return Array.from(catalogDoc.querySelectorAll('.posCatalog_select'))
            .map((el) => {
                const status = Array.from(el.querySelectorAll('.prevHoverTips, .bntHoverTips, .catalog_task'), (n) => n.textContent || '').join(' ').trim();
                const countRaw = el.querySelector('input.knowledgeJobCount')?.value
                    ?? el.querySelector('.catalog_points_yi, .orange, .orange01, .orangeNew')?.textContent;
                const countStr = String(countRaw ?? '').trim();
                const jobCount = /^\d+$/.test(countStr) ? Number(countStr) : null;
                const doneIcon = Boolean(el.querySelector('.icon_yiwanc, .openlock'));
                const locked = Boolean(el.matches?.(lockSel) || el.querySelector(lockSel) || /闯关/.test(status));
                const pending = CourseQueue.isPendingStatus(status) || (jobCount !== null && jobCount > 0 && !doneIcon);
                const done = !pending && (doneIcon || (status.includes('已完成') && !CourseQueue.isPendingStatus(status)) || jobCount === 0);
                return {
                    id: el.id || '',
                    status,
                    jobCount,
                    locked,
                    pending,
                    done,
                    name: el.querySelector('.posCatalog_name')?.getAttribute('title') || el.id
                };
            })
            .filter((c) => c.id.includes('cur'));
    }

    function matchCardTasks(attachments, domCards) {
        const used = new Set();
        const assigned = new Array(attachments.length).fill(null);

        // 第一遍：按精确标识（mid/objectid/workid/jobid 等）优先绑定对应 iframe，防止无 iframe 任务抢占
        for (let aIdx = 0; aIdx < attachments.length; aIdx++) {
            const att = attachments[aIdx];
            const prop = att.property || {};
            const tokens = [prop.mid, prop.objectid, prop.workid, prop.jobid, prop._jobid, att.jobid, prop.id, prop.bookname]
                .map((v) => String(v || '').trim())
                .filter(Boolean);
            if (!tokens.length) continue;
            for (let i = 0; i < domCards.length; i++) {
                if (used.has(i) || !domCards[i].data) continue;
                if (tokens.some((tk) => domCards[i].data.includes(tk))) {
                    used.add(i);
                    assigned[aIdx] = domCards[i].iframe;
                    break;
                }
            }
        }

        // 第二遍：未精确命中的需要 iframe 的任务（如缺少标识的测验/音视频）按剩余卡位顺序补齐
        const tasks = [];
        for (let aIdx = 0; aIdx < attachments.length; aIdx++) {
            const att = attachments[aIdx];
            const kind = att.type || att.property?.module || '';
            let iframe = assigned[aIdx];
            if (!iframe && !['knowledgeGraph', 'document', 'read', 'insertbook'].includes(kind)) {
                for (let i = 0; i < domCards.length; i++) {
                    if (!used.has(i)) {
                        used.add(i);
                        iframe = domCards[i].iframe;
                        break;
                    }
                }
            }
            tasks.push({ att, iframe });
        }
        return tasks;
    }

    async function navigateNext(noTasks = false, retried = false) {
        if (!retried && navigating) return;
        const studyWin = Dom.getStudyWindow();
        if (location.pathname.includes('/knowledge/cards') && Dom.getCardsDocument(studyWin) !== document) return;
        if (!(await Dom.waitWhilePaused())) return;

        navigating = true;
        try {
            const sequential = Store.isReviewMode() || Store.isRedoMode();
            const clickNextPage = () => {
                LogBus.clear();
                studyWin._ggAllowAutoJump = true;
                const nextBtn = studyWin.document.querySelector('#mainid .prev_next.next');
                if (nextBtn) { nextBtn.click(); return true; }
                const sub = detectSubTabs(studyWin);
                if (sub?.hasNext) { sub.tabs[sub.active + 1].click(); return true; }
                return false;
            };
            const clickNextChapter = () => {
                LogBus.clear();
                studyWin._ggAllowAutoJump = true;
                const btn = studyWin.document.querySelector('#mainid .prev_next.next') || studyWin.document.querySelector('#prevNextFocusNext');
                if (btn) { btn.click(); return true; }
                return false;
            };
            const clickChapter = (curId) => {
                const node = studyWin.document.getElementById(curId);
                const target = node?.querySelector('.posCatalog_name') || node;
                if (!target) return clickNextChapter();
                LogBus.clear();
                studyWin._ggAllowAutoJump = true;
                target.click();
                return true;
            };

            const sub = detectSubTabs(studyWin);
            if (sequential && (sub?.hasNext || !CourseQueue.canSwitchCourse())) {
                LogBus.log(sub?.hasNext ? `切换到本节下一页 (${sub.active + 2}/${sub.total})` : (noTasks ? '无任务点，切换下一章节' : '切换到下一章节'), 'blue');
                await Dom.sleep(1500);
                if (!Store.isPaused()) (sub?.hasNext ? clickNextPage : clickNextChapter)();
                return;
            }

            let catalogRaw = null;
            if (!sequential) {
                catalogRaw = await refreshCatalogHtml(studyWin).catch(() => studyWin.document.getElementById('coursetree'));
            }
            const catalogDoc = typeof catalogRaw === 'string' ? new DOMParser().parseFromString(catalogRaw, 'text/html') : (catalogRaw || studyWin.document);
            if (typeof catalogRaw === 'string' && (CourseQueue.isErrorPage(new URL(studyWin.location.href), catalogRaw) || CourseQueue.isLoginPage(null, catalogRaw))) {
                LogBus.log('目录返回登录页或错误页，已取消跳转', 'orange');
                return;
            }

            const chapters = parseStudyChapters(catalogDoc);

            const urlParams = Dom.parseUrlParams();
            const curId = studyWin.document.querySelector('#coursetree .posCatalog_active')?.id
                || ((urlParams.knowledgeid || urlParams.chapterId) ? 'cur' + (urlParams.knowledgeid || urlParams.chapterId) : '');
            const curIdx = chapters.findIndex((c) => c.id === curId);

            const curDone = curIdx >= 0 && !Store.isRedoMode() && chapters[curIdx].done;
            if (!curDone && sub?.hasNext) {
                LogBus.log(`切换到本节下一页 (${sub.active + 2}/${sub.total})`, 'blue');
                await Dom.sleep(1500);
                if (!Store.isPaused()) clickNextPage();
                return;
            }
            if (curIdx < 0) {
                LogBus.log('未能核实当前章节位置，请检查目录', 'orange');
                return;
            }

            const uid = Dom.getAccountUid();
            const courseKey = CourseQueue.parseCourseIds(new URL(studyWin.location.href), studyWin.document).key;
            const visited = readVisited(studyWin, uid, courseKey);
            visited.add(chapters[curIdx].id);
            saveVisited(studyWin, uid, courseKey, visited);

            let blockedByGate = false;
            let skippedUnopened = false;
            for (let i = curIdx + 1; i < chapters.length; i++) {
                const ch = chapters[i];
                if (!sequential && visited.has(ch.id)) continue;
                if (ch.locked) { blockedByGate = true; break; }
                if (CourseQueue.isUnopenedStatus(ch.status)) { skippedUnopened = true; continue; }
                if (sequential || ch.pending) {
                    LogBus.log(`跳转到下一章节：${Dom.escapeHtml(ch.name)}`, 'blue');
                    await Dom.sleep(1500);
                    if (!Store.isPaused()) clickChapter(ch.id);
                    return;
                }
            }

            if (!sequential) {
                for (let i = 0; i < curIdx; i++) {
                    const ch = chapters[i];
                    if (visited.has(ch.id)) continue;
                    if (ch.locked) { blockedByGate = true; continue; }
                    if (CourseQueue.isUnopenedStatus(ch.status)) continue;
                    if (ch.pending) {
                        LogBus.log(`补学前序未完成章节：${Dom.escapeHtml(ch.name)}`, 'blue');
                        await Dom.sleep(1500);
                        if (!Store.isPaused()) clickChapter(ch.id);
                        return;
                    }
                }
                if (chapters[curIdx].pending) {
                    if (!retried) {
                        LogBus.log('章节进度同步中，3 秒后复检目录...', 'orange');
                        await Dom.sleep(3000);
                        return await navigateNext(noTasks, true);
                    }
                    if (CourseQueue.canSwitchCourse()) {
                        LogBus.log('当前章节存在需手动处理的任务，切换下一门课', 'orange');
                        return CourseQueue.switchNextCourse(studyWin);
                    }
                    LogBus.log('当前章节仍有未完成任务，请手动检查', 'orange');
                    return;
                }
            }

            if (blockedByGate) {
                if (!CourseQueue.canSwitchCourse()) {
                    LogBus.log('遇到闯关限制，已暂停自动跳转，请手动解锁', 'red');
                    return;
                }
                LogBus.log('遇到闯关限制，自动切换下一门课程', 'orange');
                return CourseQueue.switchNextCourse(studyWin);
            }

            clearVisited(studyWin, uid, courseKey);
            LogBus.log(skippedUnopened ? '可开放章节已全部完成' : '当前课程已全部完成', 'green');
            return CourseQueue.switchNextCourse(studyWin);
        } finally {
            if (!retried) navigating = false;
        }
    }

    async function runCardsPage() {
        EnvGuard.startAntiSleep();
        const params = Dom.parseUrlParams();
        const knowledgeId = params.knowledgeid;
        let chapterStatus = '';
        if (knowledgeId) {
            try {
                const node = Dom.getStudyWindow().document.getElementById('cur' + knowledgeId);
                chapterStatus = node?.querySelector('.prevHoverTips')?.textContent?.trim() || '';
            } catch {}
        }

        const alreadyDone = !Store.isReviewMode() && !Store.isRedoMode()
            && chapterStatus.includes('已完成') && !chapterStatus.includes('待完成');
        if (alreadyDone) {
            LogBus.log('当前章节已完成，查找下一未完成章节...', 'green');
            await Dom.sleep(1500);
            return navigateNext(false);
        }

        const mArg = Dom.extractMArgJson(document);
        if (!mArg || !Array.isArray(mArg.attachments)) {
            LogBus.log('未识别到章节任务参数，请检查页面是否加载完成', 'orange');
            return;
        }
        if (!mArg.attachments.length) {
            LogBus.log('本页无任务点，自动跳过', 'orange');
            await Dom.sleep(1800);
            return navigateNext(true);
        }

        const firstCard = await Dom.waitForSelector('.wrap .ans-cc .ans-attach-ct', 8000);
        if (!firstCard) {
            const any = document.querySelectorAll('.ans-attach-ct, .ans-job-ct, .chapter-item').length;
            LogBus.log(any ? '章节任务均已完成，准备跳转' : '页面无任务节点，自动跳过', any ? 'green' : 'orange');
            await Dom.sleep(1800);
            return navigateNext(any === 0);
        }

        EnvGuard.installStudyGuards(top);
        const defaults = mArg.defaults || {};
        const domCards = Array.from(document.querySelectorAll('.wrap .ans-cc .ans-attach-ct')).map((ct) => {
            const iframe = ct.querySelector('iframe');
            return { iframe, data: iframe?.getAttribute('data') || '' };
        });

        const tasks = matchCardTasks(mArg.attachments, domCards);

        for (const { att, iframe } of tasks) {
            if (!(await Dom.waitWhilePaused())) return;
            const kind = att.type || att.property?.module || '';
            try {
                if (kind === 'video' || kind === 'audio' || kind === 'insertaudio' || att.property?.module === 'insertaudio') {
                    await runMediaTask(iframe, att);
                } else if (kind === 'workid') {
                    if (iframe) {
                        LogBus.log('开始处理章节测验', 'purple');
                        await Dom.sleep(2000);
                        await PageAdapters.runChapterQuizFrame(iframe);
                    }
                } else if (kind === 'document') {
                    await reportSimpleJob('文档', att, defaults);
                } else if (kind === 'read') {
                    await reportSimpleJob('阅读', att, defaults);
                } else if (kind === 'insertbook') {
                    await reportSimpleJob('读书', att, defaults);
                } else if (kind === 'knowledgeGraph') {
                    await runKnowledgeGraphTask(att);
                } else {
                    LogBus.log(`跳过无需处理的组件（${Dom.escapeHtml(kind || '未知')}）`, 'gray');
                }
            } catch (err) {
                LogBus.log(`任务异常，已跳过：${Dom.escapeHtml(err?.message || String(err))}`, 'red');
                if (err?.fatal) return;
            }
            await Dom.sleep(2500);
        }

        LogBus.log('本页所有任务处理完毕，准备跳转', 'green');
        await navigateNext(false);
    }

    return {
        runCardsPage,
        navigateNext,
        isNavigating: () => navigating,
        parseStudyChapters,
        matchCardTasks
    };
})();
