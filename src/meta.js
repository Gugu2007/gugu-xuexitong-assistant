// ==UserScript==
// @name                🥇咕咕 · 学习通✨刷课/AI答题脚本
// @namespace           https://scriptcat.org/users/MagicGugu
// @version             5.2.7
// @author              Gugu
// @license             MIT
// @description         面向超星学习通的开源自动学习与多协议 AI 答题助手：支持 OpenAI / Anthropic / Gemini 自定义接口、联网搜索、可视化课程队列与离线缓存字体解密，纯本地运行无付费后端
// @tag                 学习通
// @tag                 超星
// @tag                 网课助手
// @tag                 AI答题
// @match               *://*.chaoxing.com/*
// @match               *://*.xuexitong.com/*
// @match               *://*.xueyinonline.com/*
// @match               *://*.sslibrary.com/*
// @match               *://*.edu.cn/*
// @match               *://*.ac.cn/*
// @match               *://*.org.cn/*
// @connect             chaoxing.com
// @connect             cldisk.com
// @connect             xuexitong.com
// @connect             font.gugucloud.top
// @connect             cdn.ocsjs.com
// @connect             www.forestpolice.org
// @connect             api.bochaai.com
// @connect             api.deepseek.com
// @connect             api.openai.com
// @connect             openrouter.ai
// @connect             dashscope.aliyuncs.com
// @connect             open.bigmodel.cn
// @connect             api.anthropic.com
// @connect             generativelanguage.googleapis.com
// @connect             127.0.0.1
// @connect             localhost
// @connect             self
// @connect             *
// @run-at              document-end
// @grant               GM_getValue
// @grant               GM_setValue
// @grant               GM_deleteValue
// @grant               GM_addValueChangeListener
// @grant               GM_xmlhttpRequest
// @grant               unsafeWindow
// @icon                data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAABtUlEQVR4AexYy3GDMBAVqYEucoQTRdCCusiZTtIDRXCCTqiAi+LNzGOeZSmDBkd8JM8872pZCb19a8H4Q138kwkcLWBWICuwswK5hXYWcPf0rMDuEloLVFVlXLDS1mFWYC3FQU6wAi557dgWLvYcjPu+Vy7gulheP5gATz6DnwYBkQ0Yx1G5ME1TASBXrKGPjAFXm0gsVNU0FAitSsz8JwVM15kVWhujtTFaG9+G6rpWAHWKkVYAcF3sMAwKKMtSueC7ly/+RMCXdOb4vQgUXVcA6vPBDfiV4PWLT6NlWRTArYGWEfu6wt+Rtm0VgBNOLM967JKH1/PvS6D4+i4A1kVOE4Dj/+HjJBOLB6BYvtd9FWCWZ/Y3KSC/fIDJoJXEcjymv4lAzA2F3is9AmglsaHV8uU3TaMAzsFDTCzH2U9PAWZ/Bv8wBeZ5VoA8qABpF0Da1AUu3GEEeBN7/LQJsLw4RWzrqy7axLby2g3Iew/gWydtBXxViRl/mwLcTkzAbimMOYfn4rpYjnM++28jwIvG9DMBV7Un+puR28Dn8xqcw3GfnxXwVSZWPCsQq9K++1xegR8AAAD//w3GucEAAAAGSURBVAMATBhlcD0akP0AAAAASUVORK5CYII=
// @icon64              data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAEd0lEQVR4AeycwVEjQQxFxxsDWewRTgRBCp3Fnp3J5kAQnCATIuDSu13LXKYWaXCPRmr1o0q4jKZb0v+vXNVjmx8LP1MrAABT278sAAAAkysw+fi8AgDA5ApMPj6vAAAwuQKTjr+OzSvAqsSkjwAwqfHr2ACwKjHpIwBMavw6NgCsSkz6CACTGr+ODQCrEpM+AsBkxm/HBYCtIpM9B4DJDN+OCwBbRSZ7DgCTGb4dFwC2ikz2HAAmM3w7LgBsFZnsOQBMYvhXYwLAV8qc9Pf7+/vaE71tAkCvgoOvB4DBDextHwB6FRx8PQAMbmBv+wDQq+Dg6wFgcAN72weAXgWDr9facweg5wy8Z60mQG9+Tw/SNc/Pz0tPSHu3nDafOwBag+RtFQAAW33D7w4A4S2ybRAAbPUNvzsAhLfItkEAsNU3/O4AEN6i2xrcu8ocgHYWleL19XXpibe3t4sUUu2Wq8pPu0aKnjN8W7vXKKvrzAGwapx9j1EAAI7RcdhdAGBY645pHACO0XHYXQBgWOuOaRwAjtFx2F0AYFjr/t/4d/+qAlCv1ypGKbWWUmsptZZSaym1llJrKbWWUr/b0Pb6h4eHRQrlGF/bWVsKae+We3l5WaS4u7tbemI779nPVQDOboh65yoAAOfqHa4aAISz5NyGAOBcvcNVA4BwlpzbEACcq3e4agAQzpLbGrp1lQrA5Xq9SLH8/LuFFLd29rlO+6zAx8fHIoV2RpfO+C332Ybbw9PT0yKF9FmIltMa/+uedgn5zAoAQGZ3d8wGADtEynwJAGR2d8dsALBDpMyXAEBmd3fMBgA7RIp8SW9v3QBcfv2+SKE12N5zl0Jbnz0vfZah5aTvLLScpk83AFoB8rEVAIDY/ph3BwDmEscuAACx/THvDgDMJY5dAABi+2PeHQCYS2xT4KhdzQFo70lLoQ0i3SNoOW09eVkBcwDk8mS9FQAAbwec6wOAswHe5QHA2wHn+gDgbIB3eQDwdsC5PgA4G/Dd8kdf7w6AdI+g5Y4e+Oz9Hh8fFym0fqTvBLSctl7LuwOgNUjeVgEAsNU3/O4AEN4i2wYBwFbf8LsDQHiLbBsEAFt9w+8OAOEt+teg1W8A6FT2/f19kaJ9dl+KdpaXot0L6QltPADQFEqeB4DkBmvjAYCmUPI8ACQ3WBsPADSFkucBILnB2ngAoCnknLcuHx4A7Qwsvde+J9crsHSG35Nr/4tQivYdfyl6+w8PQO+ArJcVAABZn/RZAEhvsTwgAMj6pM8CQHqL5QEBQNYnfRYAglp8VlvDA6DdJ9CE3HOvQLpG21/rT9q75bT1Wn0tPzwA2oDkZQUAQNYnfRYA0lssDwgAsj7pswCQ3mJ5QACQ9UmfBYBgFp/dTnoAtHO0dV4zVKuvre/NpwegV6Ds6wEgu8PKfACgCJQ9DQDZHVbmAwBFoOxpAMjusDIfACgCnZX2qgMAXsoHqQsAQYzwagMAvJQPUhcAghjh1QYAeCkfpC4ABDHCqw0A8FI+SF0AcDbCu/wfAAAA//+3yNnTAAAABklEQVQDADgkuS5VaE0iAAAAAElFTkSuQmCC
// ==/UserScript==
