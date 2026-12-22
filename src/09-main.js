// ============================================================================
// 模块 09：页面路由分发与启动入口
// ============================================================================

const KNOWN_CHAOXING_HOSTS = [
    'chaoxing.com', 'xuexitong.com', 'xueyinonline.com', 'sslibrary.com'
];

function isChaoxingSite(loc = location, doc = document, win = PAGE_WIN) {
    const host = String(loc?.hostname || '').toLowerCase();
    if (KNOWN_CHAOXING_HOSTS.some((d) => host === d || host.endsWith('.' + d))) return true;
    const path = String(loc?.pathname || '');
    if (/\/(?:mycourse\/|mooc-ans\/|mooc2-ans(?:-vue)?\/|knowledge\/cards|exam\/test\/|mooc2\/(?:work|exam)\/|page\/quiz\/stu\/|fanyav3\/|visit\/(?:interaction|stucoursemiddle|courses))/i.test(path)) {
        return true;
    }
    try {
        if (win?.ServerHost && (win.ServerHost.mooc1Domain || win.ServerHost.mooc2Domain || win.ServerHost.passportDomain)) {
            return true;
        }
    } catch {}
    try {
        if (doc?.querySelector?.('#coursetree, .ans-attach-ct, .font-cxsecret, script[src*="chaoxing.com"], script[src*="xuexitong.com"], link[href*="chaoxing.com"], link[href*="xuexitong.com"]')) {
            return true;
        }
    } catch {}
    return false;
}

function bootstrap() {
    if (!isChaoxingSite()) return;
    EnvGuard.initPageEnvironment();
    ControlPanel.bindShortcut(document);

    // 尝试点击体验新版入口
    const newVerLink = Array.from(document.querySelectorAll('.navshow a')).find((a) => (a.textContent || '').includes('体验新版'));
    if (newVerLink) try { newVerLink.click(); } catch {}

    if (window === top) ControlPanel.mount();

    const { hostname, pathname } = location;

    // 404 错误页：保护课程队列不死循环
    const pageTipText = `${document.title || ''} ${(document.body?.innerText || '').slice(0, 300)}`;
    if (window === top && CourseQueue.isErrorPage(location, pageTipText)) {
        const uid = Dom.getAccountUid();
        const plan = CourseQueue.readPlan(uid);
        if (plan?.state === 'running' && /\[GuguRelay:/.test(String(PAGE_WIN.name || ''))) {
            CourseQueue.clearRelay(PAGE_WIN);
            CourseQueue.writePlan(uid, { ...plan, state: 'stopped' });
            LogBus.log('课程链接返回 404，已自动停止队列', 'orange');
        }
        return;
    }

    // 空间门户页
    if (hostname.startsWith('i.mooc.') || hostname.startsWith('i.chaoxing.com')
        || (hostname === 'i.xuexitong.com' && (pathname === '/' || pathname.startsWith('/space/')))) {
        if (window === top) {
            LogBus.log(
                pathname.includes('/space/out_link.shtml')
                    ? '检测到外链嵌套页面，脚本将在内层框架自动运行'
                    : 'Gugu 刷课脚本已就绪，进入课程、作业或考试页面即可自动运行',
                'green'
            );
        }
        return;
    }

    // 登录页 / 考试列表页：仅保留面板
    if (pathname === '/login' || pathname.includes('/mooc2/exam/exam-list')) {
        return;
    }

    // 课程学习主框架页
    if (pathname.includes('/mycourse/studentstudy')) {
        CourseQueue.clearRelay(PAGE_WIN);
        ControlPanel.mount();
        LogBus.clear('初始化完毕！');
        EnvGuard.startAntiSleep();
        EnvGuard.installStudyGuards(PAGE_WIN);

        // 空白章节兜底检测
        let blankChecks = 0;
        let lastDoc = null;
        setInterval(() => {
            if (Store.isPaused() || ChapterRunner.isNavigating()) { blankChecks = 0; return; }
            const cardsDoc = Dom.getCardsDocument(PAGE_WIN);
            const mArg = cardsDoc && cardsDoc.readyState === 'complete' ? Dom.extractMArgJson(cardsDoc) : null;
            const isEmpty = Boolean(mArg && Array.isArray(mArg.attachments) && mArg.attachments.length === 0);
            if (!isEmpty) { blankChecks = 0; lastDoc = null; return; }
            if (cardsDoc !== lastDoc) { blankChecks = 0; lastDoc = cardsDoc; }
            if (++blankChecks >= 2) {
                blankChecks = 0;
                ChapterRunner.navigateNext(true);
            }
        }, 5000);
        return;
    }

    // 章节卡片任务页
    if (pathname.includes('/knowledge/cards')) {
        ChapterRunner.runCardsPage();
        return;
    }

    // 单题考试页
    if (pathname.includes('/exam/test/reVersionTestStartNew')) {
        ControlPanel.mount();
        PageAdapters.runSingleExamPage();
        return;
    }

    // 整卷预览考试页
    if (pathname.includes('/mooc2/exam/preview')) {
        ControlPanel.mount();
        PageAdapters.runPreviewExamPage();
        return;
    }

    // 课后作业页
    if (pathname.includes('/mooc2/work/dowork')) {
        ControlPanel.mount();
        PageAdapters.runHomeworkPage();
        return;
    }

    // 随堂练习页
    if (pathname.includes('/page/quiz/stu/answerQuestion')) {
        ControlPanel.mount();
        PageAdapters.runInClassQuizPage();
        return;
    }

    // 课程主页（中转接力恢复）
    if (/\/(?:mycourse\/(?:stu|studentcourse)|fanyav3\/stu)\/?$/i.test(pathname)) {
        CourseQueue.resumeRelayedCourse().catch(() => LogBus.log('未能自动进入章节，请手动选择', 'orange'));
        return;
    }

    if (window === top) {
        LogBus.log('Gugu 刷课脚本已就绪，进入课程视频、作业或考试页面即可自动运行', 'green');
    }
}

if (typeof globalThis.__GUGU_TEST_MODE__ === 'undefined') {
    bootstrap();
}
