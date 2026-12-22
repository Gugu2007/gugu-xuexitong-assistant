import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const BUNDLE_PATH = resolve(ROOT, '../dist/Gugu刷课脚本-v5.user.js');
const code = readFileSync(BUNDLE_PATH, 'utf8');

// 1. 静态合规扫描（脚本猫审核规则）
const header = code.slice(0, code.indexOf('// ==/UserScript=='));
assert.match(header, /@namespace\s+https:\/\/scriptcat\.org\/users\/MagicGugu/);
assert.match(header, /@version\s+5\.2\.7/);
assert.match(header, /@license\s+MIT/);
assert.match(header, /@tag\s+学习通/);
assert.match(header, /@connect\s+font\.gugucloud\.top/);
assert.match(header, /@connect\s+cdn\.ocsjs\.com/);
assert.match(header, /@connect\s+www\.forestpolice\.org/);

const mainOnly = code.slice(0, code.indexOf('function initFontVendorLibs()'));
for (const forbidden of [/\bne21\b/i, /\bne-21/i, /\bGPTJs/i, /\bmissonDoucument\b/, /\bmissonStart\b/, /\beval\s*\(/, /new\s+Function\b/, /jQuery v3\.7\.1/]) {
    assert.equal(forbidden.test(mainOnly), false, `Found forbidden legacy/unsafe pattern: ${forbidden}`);
}
console.log('[PASS] 1. 脚本猫元数据与零旧痕静态合规扫描通过');

// 2. 在隔离 VM 沙箱中加载脚本并暴露核心模块进行行为单测
const gmStore = new Map();
const lsStore = new Map();

let mockXhrHandler = null;
const sandbox = {
    __GUGU_TEST_MODE__: true,
    console,
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    crypto: globalThis.crypto,
    location: new URL('https://mooc1.chaoxing.com/mycourse/studentstudy?courseId=1001&clazzid=2002&cpi=3003'),
    document: {
        cookie: '_uid=123456',
        scripts: [],
        createElement: () => ({ style: {}, querySelector: () => null }),
        querySelector: () => null,
        querySelectorAll: () => [],
        getElementById: () => null,
        addEventListener: () => {},
        dispatchEvent: () => {}
    },
    localStorage: {
        getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
        setItem: (k, v) => lsStore.set(k, String(v)),
        removeItem: (k) => lsStore.delete(k)
    },
    sessionStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {}
    },
    Event: class Event { constructor(type) { this.type = type; } },
    GM_getValue: (k, d) => (gmStore.has(k) ? gmStore.get(k) : d),
    GM_setValue: (k, v) => gmStore.set(k, v),
    GM_deleteValue: (k) => gmStore.delete(k),
    GM_xmlhttpRequest: (opts) => {
        if (typeof mockXhrHandler === 'function') mockXhrHandler(opts);
        return { abort() {} };
    },
    GM_info: { script: { version: '5.2.7' } }
};
sandbox.window = sandbox;
sandbox.top = sandbox;
sandbox.parent = sandbox;
sandbox.unsafeWindow = sandbox;
sandbox.globalThis = sandbox;

// 把 IIFE 结尾前导出内部模块到 sandbox.__exported 供单测调用
const instrumented = code.replace(
    'if (typeof globalThis.__GUGU_TEST_MODE__ === \'undefined\') {',
    'globalThis.__exported = { Store, Dom, AiGateway, FontDecryptor, AnswerMatcher, QuestionEngine, PageAdapters, CourseQueue, ChapterRunner, isChaoxingSite };\nif (typeof globalThis.__GUGU_TEST_MODE__ === \'undefined\') {'
);
vm.runInNewContext(instrumented, sandbox);
const { Store, AiGateway, FontDecryptor, AnswerMatcher, PageAdapters, CourseQueue, ChapterRunner, isChaoxingSite } = sandbox.__exported;

// 3. 测试 Store 隔离安全特性（OpenAI/Anthropic/Gemini/Bocha API Key 严禁写入 window.localStorage）
assert.equal(Store.setGlobal('apiKey', 'sk-openai-secret'), true);
assert.equal(Store.getGlobal('apiKey'), 'sk-openai-secret');
assert.equal(lsStore.has('GuguCourse.apiKey'), false, 'OpenAI API key must not be written to localStorage');
assert.equal(Store.setGlobal('anthropic.apiKey', 'sk-ant-123'), true);
assert.equal(Store.getGlobal('anthropic.apiKey'), 'sk-ant-123');
assert.equal(lsStore.has('GuguCourse.anthropic.apiKey'), false, 'Anthropic API key must not be written to localStorage');
assert.equal(Store.setGlobal('bochaApiKey', 'bocha-999'), true);
assert.equal(Store.getGlobal('bochaApiKey'), 'bocha-999');
assert.equal(lsStore.has('GuguCourse.bochaApiKey'), false, 'Bocha API key must not be written to localStorage');
assert.equal(Store.setGlobal('fontTableJson', '{"6e820cc1":19968}'), true);
assert.equal(lsStore.has('GuguCourse.fontTableJson'), false, 'Large font table must not pollute window.localStorage');
assert.equal(Store.setGlobal('cachedModels', '["gpt-4o"]'), true);
assert.equal(lsStore.has('GuguCourse.cachedModels'), false, 'cachedModels must not pollute window.localStorage');
console.log('[PASS] 2. Store 敏感密钥与大缓存隔离存储测试通过');

// 4. 测试三协议 AI 端点构建、请求体与响应解析
assert.equal(AiGateway.buildEndpoint('https://api.deepseek.com', 'openai', 'deepseek-chat'), 'https://api.deepseek.com/v1/chat/completions');
assert.equal(AiGateway.buildEndpoint('https://api.deepseek.com/v1', 'openai', 'deepseek-chat'), 'https://api.deepseek.com/v1/chat/completions');
assert.equal(AiGateway.buildEndpoint('https://custom.proxy/my-chat#', 'openai', 'gpt-4o'), 'https://custom.proxy/my-chat');
assert.equal(AiGateway.buildEndpoint('https://api.anthropic.com', 'anthropic', 'claude-sonnet-4-5'), 'https://api.anthropic.com/v1/messages');
assert.equal(AiGateway.buildEndpoint('https://generativelanguage.googleapis.com', 'gemini', 'gemini-2.5-flash'), 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
assert.equal(AiGateway.buildEndpoint('https://generativelanguage.googleapis.com', 'gemini', '', true), 'https://generativelanguage.googleapis.com/v1beta/models');

const geminiResp = JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: '思考...' }, { text: '正确。' }] } }] });
assert.equal(AiGateway.extractContent(geminiResp).content, '正确');
const geminiLower = JSON.stringify({ candidates: [{ finishReason: 'stop', content: { parts: [{ text: 'B' }] } }] });
assert.equal(AiGateway.extractContent(geminiLower).content, 'B');

const claudeResp = JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '<think>推理过程</think>答案：A¦C' }] });
assert.equal(AiGateway.extractContent(claudeResp).content, 'A¦C');

const openaiSse = 'data: {"choices":[{"delta":{"content":"北京"}}]}\ndata: {"choices":[{"delta":{"content":"¦上海"},"finish_reason":"stop"}]}\ndata: [DONE]\n';
assert.equal(AiGateway.extractContent(openaiSse).content, '北京¦上海');

const codeResp = JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '```python\ndef add(a, b):\n    return a + b\n```' } }] });
assert.equal(AiGateway.extractContent(codeResp, true).content, 'def add(a, b):\n    return a + b');
console.log('[PASS] 3. OpenAI / Anthropic / Gemini 三协议端点与解析测试通过');

// 5. 测试多级答案匹配器
const arr = (x) => Array.from(x);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['A. 苹果', 'B. 香蕉', 'C. 橘子'], '香蕉', false)), [1]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['苹果', '香蕉', '橘子'], '答案：C', false)), [2]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['操作系统', '编译原理', '数据结构', '计算机网络'], '操作系统¦数据结构', true)), [0, 2]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['操作系统', '编译原理', '数据结构', '计算机网络'], 'ACD', true)), [0, 2, 3]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['A', 'B', 'C', 'D'], 'C', false)), [2]);
assert.equal(AnswerMatcher.matchJudge(['正确', '错误'], '对'), 0);
assert.equal(AnswerMatcher.matchJudge(['对', '错'], '正确'), 0);
assert.equal(AnswerMatcher.matchJudge(['对', '错'], '正确。'), 0);
assert.equal(AnswerMatcher.matchJudge(['A 对', 'B 错'], '正确答案：正确'), 0);
assert.equal(AnswerMatcher.matchJudge(['A. 对', 'B. 错'], 'A. 对'), 0);
assert.equal(AnswerMatcher.matchJudge(['对', '错'], '错误'), 1);
assert.equal(AnswerMatcher.matchJudge(['A 对', 'B 错'], '答案：B'), 1);
assert.equal(AnswerMatcher.matchJudge(['×', '√'], 'true'), 1);
assert.equal(AnswerMatcher.matchJudge(['True', 'False'], '正确'), 0);
assert.equal(AnswerMatcher.matchJudge(['对', '错'], 'A', true), 0, 'Picture judge question must allow letter answer A');
assert.equal(AnswerMatcher.matchJudge(['对', '错'], 'B', true), 1, 'Picture judge question must allow letter answer B');
assert.deepEqual(arr(AnswerMatcher.matchChoices(['A 苹果', 'B 香蕉', 'C 橘子'], '香蕉', false)), [1]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['A. 苹果', 'B. 香蕉', 'C. 橘子'], 'A. 苹果\nC. 橘子', true)), [0, 2]);
assert.deepEqual(arr(AnswerMatcher.matchChoices(['操作系统', '编译原理', '数据结构'], '操作系统\n数据结构', true)), [0, 2]);
assert.match(code, /class="gg-select-shell gg-rate-shell"><select id="gg-rate-select"/);
assert.deepEqual(arr(AnswerMatcher.splitSequence('A, C, B', 3)), ['A', 'C', 'B']);
assert.deepEqual(arr(AnswerMatcher.splitTextAnswers('["空一", "空二"]', 2, true)), ['空一', '空二']);
console.log('[PASS] 4. 多级答案匹配与拆分测试通过');

// 6. 测试字体表源优先级与离线导入校验
assert.equal(FontDecryptor.SOURCES[0], 'https://font.gugucloud.top/cx-font-table.json');
assert.equal(FontDecryptor.SOURCES[1], 'https://cdn.ocsjs.com/resources/font/table.json');
assert.equal(FontDecryptor.SOURCES[2], 'https://www.forestpolice.org/ttf/2.0/table.json');
assert.equal(FontDecryptor.getCacheStatus().ready, false);

const mockTable = { '6e820cc1': 19968 };
for (let i = 0; i < 20005; i++) mockTable['k' + i] = 20000 + (i % 5000);
const mockTableJson = JSON.stringify(mockTable);
assert.equal(FontDecryptor.importTableJson(mockTableJson), 20006);
assert.equal(FontDecryptor.getCacheStatus().ready, true);
assert.equal(FontDecryptor.getCacheStatus().count, 20006);

assert.equal(FontDecryptor.getSelectedSourceId(), 'auto');
assert.equal(FontDecryptor.setSelectedSourceId('ocsjs'), 'ocsjs');
assert.equal(FontDecryptor.getSelectedSourceId(), 'ocsjs');

FontDecryptor.clearCache();
assert.equal(FontDecryptor.getCacheStatus().ready, false);

mockXhrHandler = (opts) => setTimeout(() => opts.onload({ status: 502, responseText: 'Bad Gateway' }), 5);
const failTest = await FontDecryptor.testConnectivity('ocsjs');
assert.equal(failTest.ok, false, 'Failed route must report ok=false');
const blocked = await PageAdapters.ensureFontReadyForAnswer({ querySelectorAll: () => [] }, '测验');
assert.equal(blocked, false, 'Auto-answering must be blocked when font table fails to load');

mockXhrHandler = (opts) => setTimeout(() => opts.onload({ status: 200, responseText: mockTableJson }), 5);
const okTest = await FontDecryptor.testConnectivity('gugu');
assert.equal(okTest.ok, true, 'Reachable route must report ok=true');
assert.equal(okTest.count, 20006);
assert.equal(FontDecryptor.getCacheStatus().ready, true);
const allowed = await PageAdapters.ensureFontReadyForAnswer({ querySelectorAll: () => [] }, '测验');
assert.equal(allowed, true, 'Auto-answering must proceed once font table is loaded');
mockXhrHandler = null;
console.log('[PASS] 5. 字体解密线路选择、连通性测试及失败阻断答题测试通过');

// 7. 测试课程队列、fanyav3 域名映射与学习页链接构建
const ids = CourseQueue.parseCourseIds(new URL('https://mooc2-ans.chaoxing.com/mooc2-ans-vue/fanyav3/stu?courseId=269586126&clazzId=160600345&cpi=552331438&enc=4223707f8cc7b5e64b7f367b4157ba50&t=1797878910182&v=6&ut=s'));
assert.equal(ids.key, '269586126_160600345');
assert.equal(ids.cpi, '552331438');
assert.equal(ids.enc, '4223707f8cc7b5e64b7f367b4157ba50');
assert.equal(CourseQueue.resolveStudyOrigin(null, 'https://mooc2-ans.chaoxing.com'), 'https://mooc1.chaoxing.com');
assert.equal(CourseQueue.resolveStudyOrigin(null, 'https://i.chaoxing.com'), 'https://mooc1.chaoxing.com');
assert.equal(CourseQueue.resolveStudyOrigin(null, 'https://mooc1-1.chaoxing.com'), 'https://mooc1-1.chaoxing.com');
assert.equal(CourseQueue.isErrorPage(new URL('https://mooc2-ans.chaoxing.com/mycourse/transfer'), '>_< 很抱歉，您所浏览的页面不存在！（404）'), true);
assert.equal(CourseQueue.isErrorPage(new URL('https://mooc1.chaoxing.com/mycourse/studentstudycourselist'), '<html><title>计算机网络</title><body>第3章 HTTP状态码（404）讲解</body></html>'), false, 'Normal course page mentioning (404) must not be treated as 404');

// 8. 测试同页视频 + 测验 + 音频配对不丢任务，以及新版目录数字角标与按钮优先级
const matched = ChapterRunner.matchCardTasks(
    [
        { type: 'read', property: { title: '前置纯接口阅读任务' } },
        { type: 'video', property: { mid: 'm1', objectid: 'obj1' } },
        { type: 'workid', property: { workid: 'w999' } },
        { type: 'audio', property: { module: 'insertaudio', objectid: 'aud1' } },
        { type: 'document', property: { jobid: 'doc1' } }
    ],
    [
        { iframe: { id: 'f-vid' }, data: '{"mid":"m1","objectid":"obj1"}' },
        { iframe: { id: 'f-work' }, data: '{"workid":"w999"}' },
        { iframe: { id: 'f-aud' }, data: '{"objectid":"aud1"}' },
        { iframe: { id: 'f-doc' }, data: '{"jobid":"doc1"}' }
    ]
);
assert.equal(matched.length, 5, 'All 5 tasks including read, workid and audio must be preserved');
assert.equal(matched[0].iframe, null, 'Non-iframe read task must not steal video iframe');
assert.equal(matched[1].iframe.id, 'f-vid');
assert.equal(matched[2].iframe.id, 'f-work');
assert.equal(matched[3].iframe.id, 'f-aud');
assert.equal(matched[4].iframe.id, 'f-doc');
assert.match(code, /kind === 'video' \|\| kind === 'audio' \|\| kind === 'insertaudio'/);

const mockCatalogNodes = {
    querySelectorAll: () => [
        {
            id: 'cur101',
            matches: () => false,
            querySelectorAll: () => [],
            querySelector: (sel) => {
                if (sel === 'input.knowledgeJobCount') return { value: '2' };
                if (sel === '.posCatalog_name') return { getAttribute: () => '第1节 新版角标章节' };
                return null;
            }
        },
        {
            id: 'cur102',
            matches: () => false,
            querySelectorAll: () => [{ textContent: '已完成' }],
            querySelector: (sel) => {
                if (sel === '.icon_yiwanc, .openlock') return {};
                if (sel === '.posCatalog_name') return { getAttribute: () => '第2节 已完成' };
                return null;
            }
        }
    ]
};
const parsedChaps = ChapterRunner.parseStudyChapters(mockCatalogNodes);
assert.equal(parsedChaps[0].pending, true, 'Chapter with numeric jobCount > 0 must be detected as pending');
assert.equal(parsedChaps[1].done, true, 'Completed chapter must be marked done');

const jsVoidLink = { getAttribute: () => 'javascript:void(0);' };
const realToOld = { getAttribute: (n) => (n === 'onclick' ? "toOld('1','2','3')" : '') };
const mockRowItem = {
    closest: () => null,
    matches: () => false,
    querySelectorAll: (sel) => (sel === 'a[href]' ? [jsVoidLink] : []),
    querySelector: (sel) => {
        if (sel === 'input.knowledgeJobCount') return { value: '1' };
        if (sel === '[onclick*="toOld"]') return realToOld;
        return null;
    }
};
const pendingHit = CourseQueue.findFirstPendingChapter({
    querySelectorAll: () => [mockRowItem],
    body: { textContent: '' }
});
assert.equal(pendingHit, realToOld, 'findFirstPendingChapter must prioritize toOld over javascript:void(0) links');

// 9. 测试非学习通 .edu.cn 站点静默门控
assert.equal(isChaoxingSite(new URL('https://www.tsinghua.edu.cn/index.htm'), { querySelector: () => null }, {}), false, 'Non-Chaoxing .edu.cn site must be ignored');
assert.equal(isChaoxingSite(new URL('https://mooc.tsinghua.edu.cn/mycourse/studentstudy?courseId=1'), { querySelector: () => null }, {}), true, 'University Chaoxing mirror path must activate');
assert.equal(isChaoxingSite(new URL('https://mooc2-ans.chaoxing.com/mooc2-ans-vue/fanyav3/stu'), { querySelector: () => null }, {}), true);
assert.equal(code.includes('DEFAULTS.enableVideo') || code.includes('DEFAULTS.enableWork') || code.includes('DEFAULTS.showPanel') || code.includes('DEFAULTS.enableDecrypt'), false, 'Dead DEFAULTS branches must be removed');
console.log('[PASS] 6. 任务配对、音频分发、新版角标、按钮优先级与非目标站点门控测试通过');

const mockCatDoc = {
    querySelector: () => null,
    querySelectorAll: (sel) => sel === 'script:not([src])' ? [{ textContent: 'var cpi = "552331438"; var enc = "oldenc123";' }] : []
};
const mockRow = {
    getAttribute: (name) => name === 'onclick' ? "toOld('269586126','987654','160600345')" : ''
};
const built = CourseQueue.buildStudyUrl(
    { courseId: '269586126', clazzId: '160600345', key: '269586126_160600345', cpi: '552331438' },
    ids,
    { url: new URL('https://mooc2-ans.chaoxing.com/mooc2-ans/mycourse/studentcourse?courseid=269586126&clazzid=160600345'), doc: mockCatDoc },
    mockRow,
    'https://mooc2-ans.chaoxing.com'
);
assert.match(built.url, /^https:\/\/mooc1\.chaoxing\.com\/mycourse\/transfer\?/);
assert.match(decodeURIComponent(built.url), /https:\/\/mooc1\.chaoxing\.com\/mycourse\/studentstudy\?chapterId=987654/);

assert.equal(CourseQueue.writePlan('123456', { keys: ['269586126_160600345', '1122_3344'], index: 0, state: 'draft' }), true);
assert.deepEqual(arr(CourseQueue.readPlan('123456').keys), ['269586126_160600345', '1122_3344']);
console.log('[PASS] 7. 课程队列读写、fanyav3 域名修正与跳转 URL 测试通过');

console.log('\nALL TESTS PASSED!');
