// ============================================================================
// 模块 08：纯原生 DOM 液态玻璃悬浮面板（零 jQuery，全 gg-* 独立命名）
// ============================================================================

const ControlPanel = (() => {
    const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="15 15 960 960" shape-rendering="crispEdges" aria-hidden="true"><path d="M854.92 615.2h59.96v59.95h-59.96zM854.92 555.25h59.96v59.96h-59.96zM854.92 495.3h59.96v59.95h-59.96zM854.92 375.4h59.96v59.95h-59.96zM854.92 315.44h59.96v59.96h-59.96zM854.92 255.5h59.96v59.95h-59.96zM794.96 735.1h59.96v59.96h-59.96zM794.96 615.2h59.96v59.95h-59.96zM794.96 435.34h59.96v59.96h-59.96zM794.96 195.54h59.96v59.96h-59.96zM735.02 795.06h59.95v59.95h-59.95zM735.02 675.15h59.95v59.96h-59.95zM735.02 195.54h59.95v59.96h-59.95zM675.06 735.1h59.96v59.96h-59.96zM675.06 615.2h59.96v59.95h-59.96zM675.06 255.5h59.96v59.95h-59.96zM615.12 795.06h59.95v59.95h-59.95zM615.12 735.1h59.95v59.96h-59.95zM615.12 255.5h59.95v59.95h-59.95zM555.16 795.06h59.96v59.95h-59.96zM555.16 315.44h59.96v59.96h-59.96zM495.21 795.06h59.95v59.95h-59.95zM495.21 375.4h59.95v59.95h-59.95zM435.26 795.06h59.96v59.95h-59.96zM435.26 735.1h59.96v59.96h-59.96zM435.26 315.44h59.96v59.96h-59.96zM375.31 735.1h59.95v59.96h-59.95zM375.31 255.5h59.95v59.95h-59.95zM315.36 675.15h59.96v59.96h-59.96zM315.36 615.2h59.96v59.95h-59.96zM315.36 555.25h59.96v59.96h-59.96zM315.36 375.4h59.96v59.95h-59.96zM315.36 255.5h59.96v59.95h-59.96zM255.41 555.25h59.95v59.96h-59.95zM255.41 495.3h59.95v59.95h-59.95zM255.41 255.5h59.95v59.95h-59.95zM195.46 495.3h59.96v59.95h-59.96zM195.46 435.34h59.96v59.96h-59.96zM195.46 375.4h59.96v59.95h-59.96zM195.46 315.44h59.96v59.96h-59.96z" fill="#333333"/><path d="M794.96 555.25h59.96v59.96h-59.96zM794.96 495.3h59.96v59.95h-59.96zM794.96 375.4h59.96v59.95h-59.96zM794.96 315.44h59.96v59.96h-59.96zM794.96 255.5h59.96v59.95h-59.96zM735.02 615.2h59.95v59.95h-59.95zM735.02 555.25h59.95v59.96h-59.95zM735.02 495.3h59.95v59.95h-59.95zM735.02 435.34h59.95v59.96h-59.95zM735.02 375.4h59.95v59.95h-59.95zM735.02 315.44h59.95v59.96h-59.95zM735.02 255.5h59.95v59.95h-59.95zM675.06 675.15h59.96v59.96h-59.96zM675.06 315.44h59.96v59.96h-59.96zM615.12 675.15h59.95v59.96h-59.95zM615.12 315.44h59.95v59.96h-59.95zM435.26 375.4h59.96v59.95h-59.96z" fill="#E5E5E5"/><path d="M735.02 735.1h59.95v59.96h-59.95zM675.06 555.25h59.96v59.96h-59.96zM675.06 495.3h59.96v59.95h-59.96zM675.06 435.34h59.96v59.96h-59.96zM675.06 375.4h59.96v59.95h-59.96zM615.12 615.2h59.95v59.95h-59.95zM615.12 555.25h59.95v59.96h-59.95zM615.12 495.3h59.95v59.95h-59.95zM615.12 435.34h59.95v59.96h-59.95zM615.12 375.4h59.95v59.95h-59.95zM555.16 735.1h59.96v59.96h-59.96zM555.16 675.15h59.96v59.96h-59.96zM555.16 615.2h59.96v59.95h-59.96zM555.16 555.25h59.96v59.96h-59.96zM555.16 495.3h59.96v59.95h-59.96zM555.16 435.34h59.96v59.96h-59.96zM555.16 375.4h59.96v59.95h-59.96zM495.21 735.1h59.95v59.96h-59.95zM495.21 675.15h59.95v59.96h-59.95zM495.21 615.2h59.95v59.95h-59.95zM495.21 555.25h59.95v59.96h-59.95zM495.21 495.3h59.95v59.95h-59.95zM495.21 435.34h59.95v59.96h-59.95zM435.26 675.15h59.96v59.96h-59.96zM435.26 615.2h59.96v59.95h-59.96zM435.26 555.25h59.96v59.96h-59.96zM435.26 495.3h59.96v59.95h-59.96zM435.26 435.34h59.96v59.96h-59.96zM375.31 675.15h59.95v59.96h-59.95zM375.31 615.2h59.95v59.95h-59.95zM375.31 555.25h59.95v59.96h-59.95zM375.31 495.3h59.95v59.95h-59.95zM375.31 435.34h59.95v59.96h-59.95z" fill="#F9F9F9"/><path d="M495.21 315.44h59.95v59.96h-59.95zM375.31 375.4h59.95v59.95h-59.95zM315.36 495.3h59.96v59.95h-59.96zM315.36 435.34h59.96v59.96h-59.96zM315.36 315.44h59.96v59.96h-59.96zM255.41 435.34h59.95v59.96h-59.95zM255.41 375.4h59.95v59.95h-59.95zM255.41 315.44h59.95v59.96h-59.95z" fill="#FFFFFF"/><path d="M135.51 435.34h59.95v59.96h-59.95z" fill="#FF8A61"/><path d="M135.51 375.4h59.95v59.95h-59.95z" fill="#FF5F5F"/><path d="M75.55 375.4h59.96v59.95H75.55z" fill="#FF8080"/></svg>';

    const WAVE_SVG = '<svg viewBox="0 0 170 92" aria-hidden="true" fill="none"><defs><linearGradient id="gg-ribbon"><stop stop-color="#fbffff"/><stop offset=".36" stop-color="#8cc6f4"/><stop offset=".6" stop-color="#a8a9ef"/><stop offset=".78" stop-color="#ffffff"/><stop offset="1" stop-color="#79b3e4"/></linearGradient></defs><path d="M0 74 C46 76 61 -15 96 35 S140 54 175 -8" stroke="url(#gg-ribbon)" stroke-width="1.6" opacity="0.45"/><path d="M0 77 C46 62 61 8.5 96 44 S140 44 175 0" stroke="url(#gg-ribbon)" stroke-width="1.1" opacity="0.58"/><path d="M0 80 C46 48 61 32 96 53 S140 34 175 8" stroke="url(#gg-ribbon)" stroke-width="1.4" opacity="0.72"/><path d="M0 83 C46 34 61 55.5 96 62 S140 24 175 16" stroke="url(#gg-ribbon)" stroke-width="1.1" opacity="0.82"/><path d="M0 85.4 C46 22.8 61 74.3 96 69.2 S140 16 175 22.4" stroke="url(#gg-ribbon)" stroke-width="1.6" opacity="0.9"/></svg>';

    const STYLES = `
#gg-panel{all:initial;position:fixed;right:3vw;top:4vh;z-index:2147483000;width:min(740px,94vw);height:min(460px,92vh);display:flex;flex-direction:column;padding:12px;border-radius:36px;overflow:hidden;--ink:#202935;--muted:#576679;--ease:cubic-bezier(.22,1,.36,1);--bounce:cubic-bezier(.23,1.34,.34,1);font:13px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei UI',sans-serif;color:var(--ink);color-scheme:light;box-shadow:0 24px 58px -12px #203b5a40,0 4px 14px #30405d14,0 0 0 1px #293b5314,inset 0 2px 2px white,inset 0 -2px 4px #ffffffb0;transition:border-radius .4s;animation:gg-enter .45s var(--ease)}
#gg-panel,#gg-panel *,#gg-panel *:before,#gg-panel *:after,#gg-panel:after{box-sizing:border-box}
#gg-panel :is(button,input,select,a,label,h3,p,small,span){all:unset;box-sizing:border-box;font:inherit;color:inherit}
#gg-panel :is(button,a,label,select){cursor:pointer;user-select:none}
#gg-panel [hidden]{display:none!important}
#gg-panel :is(button,input,select,a):focus-visible,#gg-panel label.gg-tile:focus-within{outline:2px solid #579ad6;outline-offset:2px}
#gg-panel .gg-edge,#gg-panel .gg-lens,#gg-panel:after{position:absolute;pointer-events:none;inset:0;border-radius:inherit}
#gg-panel .gg-edge{padding:12px;background:linear-gradient(130deg,#ffffff55,#cef0ff19 34%,#fff5),radial-gradient(230px 140px at var(--px,-300px) var(--py,0px),#fffd,transparent);backdrop-filter:blur(1px) saturate(140%);box-shadow:inset 0 0 7px #fffd,inset 0 -3px 8px #93b4d366;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
#gg-panel .gg-lens{inset:12px;border-radius:24px;background:radial-gradient(230px 150px at var(--px,-300px) var(--py,0px),#fffb,transparent),linear-gradient(125deg,#f3faff88,#f7f9fca6 50%,#fff8);backdrop-filter:blur(12px) saturate(130%);box-shadow:0 0 6px #fffa,inset 0 1px 1px #fffc}
#gg-panel:after{content:'';padding:1.6px;background:linear-gradient(145deg,white 8%,#ffffff33 30%,#fff 57%,#fff4 73%,white);mask:linear-gradient(black 0 0) content-box,linear-gradient(black 0 0);mask-composite:exclude}
#gg-panel .gg-header,#gg-panel .gg-actions,#gg-panel .gg-title-wrap,#gg-panel .gg-log-head,#gg-panel .gg-row,#gg-panel .gg-input-row,#gg-panel .gg-shortcut-ctrl,#gg-panel .gg-ai-actions,#gg-panel .gg-platforms,#gg-panel .gg-hero-top{display:flex;align-items:center;gap:8px}
#gg-panel .gg-header{position:relative;flex:none;min-width:0;justify-content:space-between;padding:0 13px 0 16px;height:57px;cursor:grab;user-select:none;touch-action:none}
#gg-panel .gg-header:active{cursor:grabbing}
#gg-panel .gg-title{font:650 16px/1.4 'Segoe UI','Microsoft YaHei',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gg-panel .gg-title-wrap{min-width:0;overflow:hidden}
#gg-panel .gg-title-wrap svg{flex:none;width:32px;height:32px}
#gg-panel .gg-actions{flex:none}
#gg-panel .gg-kbd{color:var(--muted);font-size:11px;white-space:nowrap;overflow:hidden;max-width:72px;text-overflow:ellipsis}
#gg-panel .gg-actions button,#gg-panel .gg-btn,#gg-panel .gg-platforms a,#gg-panel #gg-chip-effort{display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;background:#ffffff85;border-radius:28px;box-shadow:inset 0 1px 1px white,0 1px 5px #1e436119,0 0 0 1px #fff6;padding:0 13px;height:31px;font-weight:550;font-size:12px}
#gg-panel .gg-actions button{width:31px;padding:0}
#gg-panel .gg-actions svg{width:15px;height:15px}
#gg-panel :is(.gg-nav,.gg-seg){position:relative;display:flex;align-items:stretch;flex:none;gap:0;padding:3px;border-radius:24px;cursor:default;background:#57728d14;box-shadow:inset 0 1px 2px #33496214;--count:2}
#gg-panel #gg-effort-group{--count:3}
#gg-panel .gg-nav{width:305px;--count:4}
#gg-panel :is(.gg-nav,.gg-seg):before{content:'';position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px)/var(--count));background:linear-gradient(165deg,white,#ffffffab);border-radius:inherit;box-shadow:inset 0 1px 1px white,0 2px 5px #22344920;transform:translate3d(calc(100% * var(--i,0)),0,0);transition:transform .48s var(--bounce)}
#gg-panel :is(.gg-nav,.gg-seg):has(>button:nth-child(2):is(.is-active,[aria-selected=true])){--i:1}
#gg-panel :is(.gg-nav,.gg-seg):has(>button:nth-child(3):is(.is-active,[aria-selected=true])){--i:2}
#gg-panel .gg-nav:has(>button:nth-child(4)[aria-selected=true]){--i:3}
#gg-panel :is(.gg-nav,.gg-seg) button{position:relative;flex:1;text-align:center;height:28px;color:var(--muted);font-size:12px;white-space:nowrap;border-radius:18px}
#gg-panel :is(.gg-nav,.gg-seg) button:is([aria-selected=true],.is-active){color:var(--ink);font-weight:650}
#gg-panel .gg-body{position:relative;flex:1;min-height:0;display:grid;grid-template-columns:246px minmax(0,1fr);gap:6px;animation:gg-content .42s var(--ease)}
#gg-panel #gg-aside{position:relative;display:flex;flex-direction:column;min-height:0;overflow:auto;padding:6px 14px 12px;scrollbar-width:none}
#gg-panel .gg-quick-grid{flex:none}
#gg-panel .gg-tile{position:relative;display:flex;align-items:center;gap:10px;width:100%;flex:none;height:38px;border-radius:13px;padding:0 8px;font-weight:500;cursor:pointer}
#gg-panel .gg-tile svg{width:17px;height:17px;color:#5d6b7e;stroke-width:1.65}
#gg-panel .gg-tile>span{display:flex;align-items:center;justify-content:space-between;flex:1}
#gg-panel .gg-tile small{font-size:12px;color:var(--muted)}
#gg-panel .gg-tile input{position:absolute;width:1px;height:1px;opacity:0}
#gg-panel .gg-tile:has(:checked) .gg-off,#gg-panel .gg-tile:not(:has(:checked)) .gg-on{display:none}
#gg-panel .gg-tile:is(:has(:checked),.is-active) small{color:#245e98;font-weight:600}
#gg-panel #gg-tile-run{height:80px;padding:0 15px;border-radius:22px;overflow:hidden;background:linear-gradient(120deg,#fff9,#d9edff94 70%,#dddffe8a);box-shadow:inset 0 1px 2px #fff,0 3px 9px #53718a0a;margin-bottom:7px}
#gg-panel #gg-tile-run>span{display:block;position:relative;font-size:21px;letter-spacing:-.45px;font-weight:650}
#gg-panel #gg-tile-run small{display:block;font-size:11px;line-height:1.45;font-weight:400;color:#53677f;letter-spacing:0;margin-top:3px}
#gg-panel #gg-tile-run svg{position:absolute;width:163px;height:92px;right:-30px;top:-3px;animation:gg-tide 7s ease-in-out infinite alternate}
#gg-panel.gg-paused #gg-tile-run svg{animation-play-state:paused;filter:grayscale(.9);opacity:.56}
#gg-panel #gg-tile-run.is-active .gg-on,#gg-panel #gg-tile-run:not(.is-active) .gg-off{display:block}
#gg-panel #gg-tile-run.is-active .gg-off,#gg-panel #gg-tile-run:not(.is-active) .gg-on{display:none}
#gg-panel #gg-tile-run-sub{display:block;font-weight:650;color:#263850;letter-spacing:-.5px}
#gg-panel #gg-tile-run:after{content:'';position:absolute;inset:0;background:radial-gradient(80px circle at var(--tx,-100px) var(--ty,0px),#ffffff61,transparent);pointer-events:none}
#gg-panel #gg-tile-run:not(:hover):after{opacity:0}
#gg-panel .gg-hero-top{padding:8px;justify-content:space-between;flex:none;border-top:1px solid #16345113;margin-top:5px}
#gg-panel .gg-hero-model{min-width:0;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--muted)}
#gg-panel #gg-chip-effort{flex:none;height:24px;font-size:11px;padding:0 9px}
#gg-panel .gg-log-wrap{position:relative;flex:1;min-height:85px;display:flex;flex-direction:column;padding:9px 10px 6px;background:#fff5;border-radius:17px;box-shadow:inset 0 1px 2px #40546c0d}
#gg-panel .gg-log-head{justify-content:space-between;font-size:12px;font-weight:600;margin-bottom:5px;line-height:1.5}
#gg-panel #gg-clear-log{box-shadow:none;background:none;color:var(--muted);font-weight:400;height:auto;padding:0;font-size:11px}
#gg-panel #gg-log{min-height:0;overflow:auto;overflow-anchor:none;overflow-wrap:anywhere;flex:1;overscroll-behavior:contain;font-size:11px;line-height:1.65}
#gg-panel #gg-log p{display:block;padding:2px 0}
#gg-panel .gg-time{color:#64748a;font:10px/1.5 Consolas,monospace;margin-right:6px;white-space:nowrap}
#gg-panel .gg-msg{filter:saturate(.58) brightness(.82)}
#gg-panel #gg-log:empty:before{content:'暂无运行记录';color:var(--muted)}
#gg-panel #gg-log-latest{position:absolute;bottom:5px;right:6px;background:#f6faff;height:24px;font-size:11px}
#gg-panel .gg-spinner{display:inline-block;width:11px;height:11px;border:1.5px solid currentColor;border-top-color:transparent;border-radius:50%;animation:gg-spin .8s linear infinite;margin-right:4px}
#gg-panel .gg-tabpanel{min-width:0;min-height:0;border-radius:25px;background:linear-gradient(125deg,#ffffffa6,#ffffff68);box-shadow:inset 0 1px 1px #fff,0 1px 8px #21395208;animation:gg-pane .38s var(--ease);overflow:hidden}
#gg-panel :is(.gg-scroll,#gg-log){scrollbar-width:thin;scrollbar-color:#667e992e transparent}
#gg-panel .gg-scroll{height:100%;padding:18px 21px;overflow:auto;overscroll-behavior:contain}
#gg-panel .gg-sec-title{font-size:16px;font-weight:650;letter-spacing:-.3px;margin:14px 0 7px}
#gg-panel .gg-sec-title:first-child{margin-top:0}
#gg-panel #gg-platforms-bar{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
#gg-panel #gg-platforms-bar .gg-sec-title{margin:0}
#gg-panel .gg-platforms a{font-size:12px;color:#385e85;gap:5px;padding:0 9px;height:27px;background:#dfedff99;box-shadow:inset 0 1px 1px white}
#gg-panel .gg-platforms svg{height:12px;width:12px}
#gg-panel .gg-field{display:flex;align-items:center;gap:8px;min-height:43px}
#gg-panel .gg-label{width:78px;flex:none;font-weight:550}
#gg-panel .gg-input-row{flex:1;min-width:0}
#gg-panel .gg-input-row input{width:0}
#gg-panel :is(.gg-input,.gg-select){display:block;min-width:0;flex:1;width:100%;background:#6c89a10e;border-radius:11px;box-shadow:inset 0 1px 2px #173e5920,0 1px 0 white;height:34px;line-height:34px;padding:0 11px;font-size:12.5px;cursor:text;transition:background .3s,box-shadow .3s}
#gg-panel :is(.gg-input,.gg-select):focus{outline:none;background:white;box-shadow:0 0 0 3px #77adff42,inset 0 0 0 1px #89b6e8}
#gg-panel input::placeholder{color:#697b90;opacity:1}
#gg-panel select.gg-select,#gg-panel select.gg-input{appearance:none;-webkit-appearance:none;cursor:pointer}
#gg-panel input[type="number"].gg-select{appearance:textfield;-moz-appearance:textfield}
#gg-panel input[type="number"].gg-select::-webkit-inner-spin-button,#gg-panel input[type="number"].gg-select::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
#gg-panel .gg-select{flex:none;width:85px;text-align:center}
#gg-panel .gg-fields{position:relative}
#gg-panel #gg-endpoint-preview{position:absolute;z-index:2;top:40px;left:86px;right:0;padding:8px 10px;background:#f9fcff;box-shadow:0 5px 16px #1a345727;border-radius:12px;color:var(--muted);overflow-wrap:anywhere;pointer-events:none;font-size:11px;display:none}
#gg-panel #gg-baseurl:focus+small{display:block;animation:gg-pane .25s var(--ease)}
#gg-panel .gg-select-shell{position:relative;display:block;min-width:0;flex:1}
#gg-panel .gg-rate-shell{flex:none;width:88px}
#gg-panel #gg-protocol,#gg-panel #gg-fetched-models,#gg-panel #gg-font-source{appearance:none;-webkit-appearance:none;line-height:18px;height:34px;padding:8px 34px 8px 11px;cursor:pointer;text-overflow:ellipsis}
#gg-panel .gg-font-block{display:grid;gap:8px;padding:10px 0;border-top:1px solid #16345112}
#gg-panel .gg-feedback-box{display:grid;gap:4px;padding:12px 0 4px;border-top:1px solid #16345112}
#gg-panel .gg-feedback-box .gg-row-sub{line-height:1.55;user-select:text}
#gg-panel .gg-feedback-mail{color:#007aff;text-decoration:none;font-weight:500}
#gg-panel .gg-feedback-mail:hover{text-decoration:underline}
#gg-panel .gg-font-ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#gg-panel .gg-font-ctrl .gg-select-shell{min-width:170px}
#gg-panel #gg-font-test-msg{font-size:11.5px;line-height:1.45;color:var(--muted)}
#gg-panel #gg-font-test-msg:empty{display:none}
#gg-panel #gg-rate-select{appearance:none;-webkit-appearance:none;width:100%;height:34px;line-height:18px;padding:8px 24px;text-align:center;text-align-last:center;cursor:pointer}
#gg-panel .gg-select-shell:after,#gg-panel #gg-fetched-wrap:after{content:'';position:absolute;right:14px;top:50%;width:7px;height:7px;border:solid currentColor;border-width:0 1.6px 1.6px 0;transform:translateY(-65%) rotate(45deg);pointer-events:none}
#gg-panel .gg-rate-shell:after{right:11px;width:6px;height:6px}
#gg-panel #gg-fetched-wrap{position:relative;min-height:34px;margin:4px 0}
#gg-panel .gg-note{font:11px/1.55 'Microsoft YaHei UI',sans-serif;color:#546982;margin:0 0 5px 86px;overflow-wrap:anywhere}
#gg-panel #gg-url-note{color:#345f90}
#gg-panel #gg-model-status:empty{display:none}
#gg-panel .gg-base-row{position:relative}
#gg-panel #gg-auto-effort{color:var(--muted);font-size:12px;padding:6px 0}
#gg-panel #gg-ai-config>.gg-card:not(.gg-fields){border-top:1px solid #16345112;margin-top:10px;padding-top:9px}
#gg-panel #gg-bocha-wrap .gg-label{width:auto;display:block;margin-bottom:6px}
#gg-panel .gg-seg{flex:1;min-width:0}
#gg-panel .gg-row{justify-content:space-between;padding:10px 0;gap:12px}
#gg-panel .gg-row+.gg-row{border-top:1px solid #16345112}
#gg-panel .gg-row input:disabled{cursor:not-allowed}
#gg-panel .gg-row-text{display:grid;gap:2px;min-width:0;flex:1}
#gg-panel .gg-row-title{font-weight:550}
#gg-panel .gg-row-sub{font-size:11.5px;color:var(--muted)}
#gg-panel .gg-disabled{opacity:.5;pointer-events:none}
#gg-panel .gg-shortcut-ctrl{flex:none}
#gg-panel .gg-shortcut-ctrl input{width:78px}
#gg-panel #gg-rate-warning{display:block;color:#935217;background:#fff7e2;padding:8px;border-radius:10px;font-size:12px}
#gg-panel input.gg-switch{appearance:none;position:relative;flex:none;width:40px;height:24px;background:#aab6c577;border-radius:22px;box-shadow:inset 0 1px 3px #233e541a;cursor:pointer;transition:background .32s}
#gg-panel input.gg-switch:before{content:'';position:absolute;left:2px;top:2px;width:20px;height:20px;background:linear-gradient(#fff,#f9fbff);border-radius:22px;box-shadow:0 1px 4px #2c436d40;transition:transform .36s var(--bounce),width .3s var(--ease)}
#gg-panel input.gg-switch:checked{background:#77afe6}
#gg-panel input.gg-switch:checked:before{transform:translateX(16px)}
#gg-panel .gg-ai-actions{justify-content:flex-end;gap:10px;margin-top:11px;padding-top:13px;border-top:1px solid #16345112}
#gg-panel .gg-ai-actions button{height:35px;min-width:96px}
#gg-panel #gg-save-ai{order:2;background:linear-gradient(130deg,#d4eaff,#bad9fc);color:#103e70;box-shadow:inset 0 1px 2px white,0 3px 8px #3878b21c}
#gg-panel #gg-ai-msg:not(:empty){margin-top:10px;font-size:12px;overflow-wrap:anywhere}
#gg-panel :is(button,a,.gg-tile){transition:transform .36s var(--bounce),background-color .25s,box-shadow .25s}
#gg-panel :is(.gg-btn,.gg-actions button,.gg-platforms a,.gg-tile):hover{background-color:#fff9;transform:translateY(-1px)}
#gg-panel :is(button,a,.gg-tile):active{transform:scale(.955)}
#gg-panel button:disabled{opacity:.55;cursor:wait}
#gg-panel.gg-collapsed{width:min(286px,94vw);height:54px;padding:6px;touch-action:none;cursor:grab;user-select:none;border-radius:44px}
#gg-panel.gg-collapsed .gg-title{font-size:14px}
#gg-panel.gg-collapsed .gg-title-wrap svg{width:28px;height:28px}
#gg-panel.gg-collapsed :is(.gg-body,.gg-nav,.gg-kbd){display:none}
#gg-panel.gg-collapsed .gg-header{height:42px;padding:0 8px;gap:4px}
#gg-panel.gg-collapsed .gg-edge{padding:6px}
#gg-panel.gg-collapsed .gg-lens{inset:5px}
#gg-panel #gg-pane-courses{display:flex;flex-direction:column;padding:16px 18px;gap:9px;overflow:auto}
#gg-panel .gg-bar,#gg-panel #gg-course-list label{display:flex;align-items:center;gap:9px;flex:none}
#gg-panel .gg-bar strong{font-size:16px}
#gg-panel #gg-course-status,#gg-panel #gg-course-info,#gg-panel #gg-course-list small{font-size:11.5px;color:var(--muted)}
#gg-panel #gg-course-refresh,#gg-panel #gg-course-clear{margin-left:auto}
#gg-panel #gg-course-list{flex:1;min-height:80px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
#gg-panel #gg-course-list label{padding:10px 9px;border-radius:12px;margin-bottom:3px}
#gg-panel #gg-course-list label:hover{background:#fff9}
#gg-panel #gg-course-list label:has(:checked){background:#cfe7ff80}
#gg-panel #gg-course-list input{appearance:auto;width:16px;height:16px;accent-color:#538bc3;flex:none}
#gg-panel #gg-course-list span{flex:1;overflow-wrap:anywhere}
#gg-panel #gg-course-start{background:#cbe4ff;color:#164c7d}
#gg-panel #gg-course-normal{background:none;box-shadow:none;color:#32649b;padding:0;font-size:11px}
@keyframes gg-tide{to{transform:translate(-7px,3px) scale(1.09) rotate(-5deg)}}
@keyframes gg-spin{to{transform:rotate(360deg)}}
@keyframes gg-enter{from{opacity:0}}
@keyframes gg-pane{from{opacity:0;transform:translateX(var(--dir,9px))}}
@keyframes gg-content{0%,30%{opacity:0;transform:translateY(4px)}100%{opacity:1;transform:none}}
@media(max-width:735px){#gg-panel .gg-note{margin-left:0}#gg-panel #gg-endpoint-preview{left:0}#gg-panel .gg-body{grid-template-columns:215px minmax(0,1fr)}#gg-panel .gg-nav{width:275px}#gg-panel .gg-scroll{padding:15px}#gg-panel .gg-label{width:65px}}
@media(max-width:645px){#gg-panel:not(.gg-collapsed){height:min(810px,94vh);top:3vh}#gg-panel .gg-header{flex-wrap:wrap;height:auto;padding:7px 8px 12px;gap:6px}#gg-panel .gg-nav{width:100%;order:3}#gg-panel .gg-body{grid-template-columns:100%;grid-template-rows:46% minmax(0,1fr)}#gg-panel .gg-quick-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 6px}#gg-panel #gg-tile-run{height:68px;grid-row:span 3;margin:0}}
@media(prefers-reduced-motion:reduce){#gg-panel,#gg-panel *,#gg-panel *:before,#gg-panel *:after{transition:none!important;animation:none!important}}
`;

    function getShortcut() {
        try {
            const s = JSON.parse(Store.getSite('panelShortcut', 'null'));
            if (s && /^(F([1-9]|1[0-2])|Key[A-Z]|Digit[0-9])$/.test(s.code)
                && (/^F\d+$/.test(s.code) || s.ctrlKey || s.altKey || s.metaKey)) return s;
        } catch {}
        return { code: 'F9' };
    }

    function formatShortcut(s) {
        return [s.ctrlKey && 'Ctrl', s.altKey && 'Alt', s.shiftKey && 'Shift', s.metaKey && 'Meta', s.code.replace(/^(Key|Digit)/, '')]
            .filter(Boolean).join('+');
    }

    function toggleVisibility() {
        const panel = Dom.getPanelDocument().getElementById('gg-panel');
        if (!panel) return;
        const hidden = Store.getSite('panelHidden', 'false') === 'true';
        panel.style.display = hidden ? '' : 'none';
        Store.setSite('panelHidden', hidden ? 'false' : 'true');
        if (hidden && typeof panel._ggFit === 'function') panel._ggFit();
    }

    function bindShortcut(doc) {
        if (doc._ggShortcutBound) return;
        doc._ggShortcutBound = true;
        doc.addEventListener('keydown', (e) => {
            if (e.defaultPrevented || e.isComposing || e.target?.id === 'gg-shortcut-input') return;
            const sc = getShortcut();
            if (e.code !== sc.code || Boolean(e.ctrlKey) !== Boolean(sc.ctrlKey) || Boolean(e.altKey) !== Boolean(sc.altKey) || Boolean(e.shiftKey) !== Boolean(sc.shiftKey) || Boolean(e.metaKey) !== Boolean(sc.metaKey)) return;
            if (!/^F\d+$/.test(sc.code) && e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
            if (!Dom.getPanelDocument().getElementById('gg-panel')) return;
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) toggleVisibility();
        }, true);
    }

    function syncPausedUI(doc, paused) {
        const panel = doc.getElementById('gg-panel');
        if (panel) panel.classList.toggle('gg-paused', Boolean(paused));
        const btn = doc.getElementById('gg-pause-btn');
        if (btn) {
            btn.innerHTML = paused
                ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" style="margin-left:1px"><path d="M7 4v16l13-8z"/></svg>'
                : '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>';
            btn.title = paused ? '已暂停，点击继续' : '运行中，点击暂停';
            btn.setAttribute('aria-pressed', String(Boolean(paused)));
        }
        const tile = doc.getElementById('gg-tile-run');
        if (tile) {
            tile.classList.toggle('is-active', !paused);
            tile.setAttribute('aria-pressed', String(!paused));
        }
        const sub = doc.getElementById('gg-tile-run-sub');
        if (sub) sub.textContent = paused ? '已暂停' : '运行中';
    }

    function syncSubmitRow(doc) {
        const master = doc.getElementById('gg-sw-autoSubmit');
        const force = doc.getElementById('gg-sw-forceSubmit');
        if (!master || !force) return;
        force.disabled = !master.checked;
        force.closest('label')?.classList.toggle('gg-disabled', force.disabled);
        if (force.disabled) {
            force.checked = false;
            if (Store.isForceSubmit()) Store.setSite('forceSubmit', 'false');
        }
    }

    function mount() {
        Store.ensureDefaults();
        if (Dom.getPanelDocument().getElementById('gg-panel')) return;

        if (!document.getElementById('gg-style')) {
            const style = document.createElement('style');
            style.id = 'gg-style';
            style.textContent = STYLES;
            document.head.appendChild(style);
        }

        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
<div id="gg-panel">
  <svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><filter id="gg-liquid-refract" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage id="gg-map" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="24" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>
  <div class="gg-edge" aria-hidden="true"></div>
  <div class="gg-lens" aria-hidden="true"></div>
  <div class="gg-header" title="按住标题栏可拖动 / 按 F9 显隐 / 点击右侧按钮收起">
    <div class="gg-title-wrap">${LOGO_SVG}<h3 class="gg-title">Gugu 刷课助手</h3></div>
    <div class="gg-nav" role="tablist" aria-label="功能导航">
      <button type="button" class="gg-tab-btn" data-tab="ai" role="tab" aria-selected="true">AI 设置</button>
      <button type="button" class="gg-tab-btn" data-tab="settings" role="tab" aria-selected="false">答题</button>
      <button type="button" class="gg-tab-btn" data-tab="courses" role="tab" aria-selected="false">课程</button>
      <button type="button" class="gg-tab-btn" data-tab="system" role="tab" aria-selected="false">播放与系统</button>
    </div>
    <div class="gg-actions">
      <span class="gg-kbd">F9 显隐</span>
      <button id="gg-pause-btn" type="button" aria-label="暂停或继续"></button>
      <button id="gg-fold-btn" type="button" aria-label="收起为灵动胶囊"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M5 12h14"/></svg></button>
    </div>
  </div>
  <div class="gg-body">
    <aside id="gg-aside" aria-label="运行监控">
      <div class="gg-quick-grid">
        <button type="button" class="gg-tile" id="gg-tile-run">${WAVE_SVG}<span><span id="gg-tile-run-sub"></span><small class="gg-on">轻点暂停</small><small class="gg-off">轻点继续</small></span></button>
        <label class="gg-tile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3a9 9 0 1 0 .01 0 M12 7v5l4 2"/></svg><span>答题间隔<small class="gg-on">+0–3 秒</small><small class="gg-off">已关闭</small></span><input type="checkbox" id="gg-quick-delay"></label>
        <label class="gg-tile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M6 3h12v18H6z M9 12l2 2 4-5"/></svg><span>自动交卷<small class="gg-on">已开启</small><small class="gg-off">仅暂存</small></span><input type="checkbox" id="gg-quick-sub"></label>
        <button type="button" class="gg-tile" id="gg-chip-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2a10 10 0 1 0 .01 0 M2 12h20 M12 2q-9 10 0 20q9-10 0-20"/></svg><span>联网搜索<small id="gg-search-state"></small></span></button>
      </div>
      <div class="gg-hero-top">
        <div class="gg-hero-model"><span id="gg-overview-model">读取配置中...</span></div>
        <button type="button" id="gg-chip-effort" title="切换思考强度"></button>
      </div>
      <div class="gg-log-wrap">
        <div class="gg-log-head">
          <span>运行记录</span>
          <button type="button" class="gg-btn" id="gg-clear-log">清空</button>
        </div>
        <div id="gg-log" tabindex="0" aria-label="运行日志"></div>
        <button id="gg-log-latest" type="button" class="gg-btn" hidden>回到最新</button>
      </div>
    </aside>

    <div class="gg-tabpanel" id="gg-pane-ai" role="tabpanel">
      <div class="gg-scroll">
        <div id="gg-platforms-bar">
          <div class="gg-sec-title">开放平台</div>
          <div class="gg-platforms">
            <a target="_blank" rel="noopener noreferrer" href="https://platform.deepseek.com/">DeepSeek</a>
            <a target="_blank" rel="noopener noreferrer" href="https://bailian.console.aliyun.com/">Qwen</a>
            <a target="_blank" rel="noopener noreferrer" href="https://bigmodel.cn/">GLM</a>
          </div>
        </div>
        <div id="gg-ai-config"></div>
      </div>
    </div>

    <div class="gg-tabpanel" id="gg-pane-settings" role="tabpanel" hidden>
      <div class="gg-scroll">
        <div class="gg-sec-title">答题节奏与提交</div>
        <div class="gg-card">
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">启用答题间隔与随机延迟</span><span class="gg-row-sub">开启后叠加 0~3 秒随机延迟；关闭则极速连答</span></span><input type="checkbox" class="gg-switch" id="gg-sw-delayEnabled"></label>
          <label class="gg-row" id="gg-time-row"><span class="gg-row-text"><span class="gg-row-title">基础切题间隔 (秒)</span><span class="gg-row-sub">每题基础等待秒数，默认 2.5 秒</span></span><input type="number" id="gg-interval-input" class="gg-select" min="0" max="60" step="0.5" style="width:68px"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">测验自动提交</span><span class="gg-row-sub">全部题目完成后自动提交测验</span></span><input type="checkbox" class="gg-switch" id="gg-sw-autoSubmit"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">测验强制提交</span><span class="gg-row-sub">需先开启自动提交；允许存在未匹配题时交卷</span></span><input type="checkbox" class="gg-switch" id="gg-sw-forceSubmit"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">考试自动跳题</span><span class="gg-row-sub">单题考试模式下答完自动翻下一题</span></span><input type="checkbox" class="gg-switch" id="gg-sw-examAutoNext"></label>
        </div>
        <div class="gg-sec-title">答题辅助显示</div>
        <div class="gg-card">
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">答案插入题目后</span><span class="gg-row-sub">在题干下方展示 AI 参考答案</span></span><input type="checkbox" class="gg-switch" id="gg-sw-appendAnswer"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">好学生模式 (仅加粗不选)</span><span class="gg-row-sub">仅加粗正确选项，由你手动点击</span></span><input type="checkbox" class="gg-switch" id="gg-sw-highlightOnly"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">重做模式</span><span class="gg-row-sub">不跳过已作答题目，重新调用 AI 覆盖作答</span></span><input type="checkbox" class="gg-switch" id="gg-sw-redoMode"></label>
        </div>
      </div>
    </div>

    <div class="gg-tabpanel" id="gg-pane-courses" role="tabpanel" hidden>
      <div class="gg-bar"><strong>我的课程</strong><span id="gg-course-status" role="status"></span><button type="button" class="gg-btn" id="gg-course-refresh">刷新</button></div>
      <div id="gg-course-info"></div>
      <div id="gg-course-list"></div>
      <div class="gg-bar"><span id="gg-course-count"></span><button type="button" id="gg-course-clear" class="gg-btn">清空</button><button type="button" id="gg-course-start" class="gg-btn">开始队列</button><button type="button" id="gg-course-stop" class="gg-btn" hidden>停止队列</button></div>
      <button id="gg-course-normal" type="button" hidden>退出选课，恢复默认切课</button>
    </div>

    <div class="gg-tabpanel" id="gg-pane-system" role="tabpanel" hidden>
      <div class="gg-scroll">
        <div class="gg-sec-title">播放与面板设置</div>
        <div class="gg-card">
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">视频 / 音频倍速</span><span class="gg-row-sub">推荐保持 1× 稳定完成任务点</span></span><span class="gg-select-shell gg-rate-shell"><select id="gg-rate-select" class="gg-select"><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option><option value="6">6×</option><option value="8">8×</option><option value="16">16×</option></select></span></label>
          <small id="gg-rate-warning" role="alert" hidden>高倍速可能导致进度重置或任务点不计分，建议使用 1×。</small>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">自动切换下一课程</span><span class="gg-row-sub">本课完成或遇闯关时自动切往下一门</span></span><input type="checkbox" class="gg-switch" id="gg-sw-autoNextCourse"></label>
          <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">复习模式 (补挂时长)</span><span class="gg-row-sub">不跳过已完成音视频，从头重播累计时长</span></span><input type="checkbox" class="gg-switch" id="gg-sw-reviewMode"></label>
          <div class="gg-row" style="cursor:default">
            <span class="gg-row-text"><span class="gg-row-title">显隐快捷键</span><span class="gg-row-sub" id="gg-shortcut-hint">点击输入框按键录制，Esc 取消</span></span>
            <span class="gg-shortcut-ctrl"><input id="gg-shortcut-input" type="text" class="gg-select" readonly><button id="gg-shortcut-reset" type="button" class="gg-btn">重置</button></span>
          </div>
          <div class="gg-row" style="cursor:default">
            <label class="gg-row-title" for="gg-title-input">面板标题</label>
            <input id="gg-title-input" type="text" class="gg-input" maxlength="32" autocomplete="off" spellcheck="false">
            <button id="gg-title-reset" type="button" class="gg-btn">重置</button>
          </div>
          <div class="gg-font-block">
            <div class="gg-row-text">
              <span class="gg-row-title">加密字体映射表</span>
              <span class="gg-row-sub" id="gg-font-status">读取缓存状态中...</span>
            </div>
            <div class="gg-font-ctrl">
              <div class="gg-select-shell">
                <select id="gg-font-source" class="gg-input" aria-label="字体映射表下载线路"></select>
              </div>
              <button id="gg-font-test" type="button" class="gg-btn">测试连通</button>
              <button id="gg-font-import" type="button" class="gg-btn">导入 JSON</button>
              <button id="gg-font-clear" type="button" class="gg-btn">清缓存</button>
              <input id="gg-font-file" type="file" accept=".json,application/json" hidden>
            </div>
            <div id="gg-font-test-msg" role="status"></div>
          </div>
          <div class="gg-feedback-box">
            <div class="gg-row-title">问题反馈与联系</div>
            <div class="gg-row-sub">如果使用期间遇到问题可以联系以下邮箱：<a class="gg-feedback-mail" href="mailto:guguyuanlr@gmail.com">guguyuanlr@gmail.com</a>，建议提交问题时附上 bug 复现方式以便查找与修复，感谢您的使用。</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>`;
        document.body.appendChild(wrapper.firstElementChild);

        const panel = document.getElementById('gg-panel');
        if (Store.getSite('panelHidden', 'false') === 'true') panel.style.display = 'none';
        if (Store.getSite('panelCollapsed', 'false') === 'true') {
            panel.classList.add('gg-collapsed');
            const foldBtn = document.getElementById('gg-fold-btn');
            foldBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
            foldBtn.setAttribute('aria-label', '展开面板');
        }

        const refreshOverview = () => {
            const cfg = AiGateway.getConfig();
            const ready = Boolean(cfg.baseUrl && cfg.model && (cfg.apiKey || AiGateway.isLocalEndpoint(cfg.baseUrl)));
            const modelEl = document.getElementById('gg-overview-model');
            modelEl.textContent = ready ? cfg.model : '尚未配置模型';
            modelEl.title = ready ? `当前模型：${cfg.model}` : '请在「AI 设置」填写 Base URL 与 Key';

            const effBtn = document.getElementById('gg-chip-effort');
            effBtn.disabled = cfg.protocol !== 'openai';
            effBtn.textContent = cfg.protocol === 'openai' ? `思考 ${cfg.reasoningEffort.toUpperCase()}` : AiGateway.protocolLabel(cfg.protocol);

            const searchState = document.getElementById('gg-search-state');
            searchState.textContent = !cfg.webSearchEnabled ? '关闭' : (cfg.webSearchProvider === 'bocha' ? 'Bocha' : '原生');
            document.getElementById('gg-chip-search').classList.toggle('is-active', cfg.webSearchEnabled);

            const fontStatus = FontDecryptor.getCacheStatus();
            const fontEl = document.getElementById('gg-font-status');
            if (fontEl) {
                fontEl.textContent = fontStatus.ready
                    ? `已离线缓存 ${fontStatus.count} 字（加载成功，可离线自动答题）`
                    : '未缓存（映射表加载失败时将无法开启自动答题）';
            }
            const fontSourceSel = document.getElementById('gg-font-source');
            if (fontSourceSel) fontSourceSel.value = FontDecryptor.getSelectedSourceId();
        };
        document._ggRefreshOverview = refreshOverview;

        // 标题自定义
        const titleHeading = panel.querySelector('.gg-title');
        const titleInput = document.getElementById('gg-title-input');
        const defaultTitle = titleHeading.textContent;
        const applyTitle = (v) => {
            const name = v.trim() || defaultTitle;
            titleHeading.textContent = name;
            titleHeading.title = name;
        };
        titleInput.value = Store.getSite('panelTitle', '') || defaultTitle;
        applyTitle(titleInput.value);
        titleInput.addEventListener('input', (e) => {
            applyTitle(titleInput.value);
            if (!e.isComposing) Store.setSite('panelTitle', titleInput.value.trim());
        });
        document.getElementById('gg-title-reset').addEventListener('click', () => {
            titleInput.value = defaultTitle;
            Store.setSite('panelTitle', '');
            applyTitle('');
        });

        // 快捷键录制
        const refreshShortcutUI = () => {
            const label = formatShortcut(getShortcut());
            panel.querySelector('.gg-kbd').textContent = `${label} 显隐`;
            document.getElementById('gg-shortcut-input').value = label;
        };
        refreshShortcutUI();
        const scInput = document.getElementById('gg-shortcut-input');
        const scHint = document.getElementById('gg-shortcut-hint');
        scInput.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') return;
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat || e.isComposing) return;
            if (e.key === 'Escape') { refreshShortcutUI(); scInput.blur(); return; }
            if (/^(Control|Alt|Shift|Meta)$/.test(e.key)) return;
            if (!/^(F([1-9]|1[0-2])|Key[A-Z]|Digit[0-9])$/.test(e.code) || (!/^F\d+$/.test(e.code) && !e.ctrlKey && !e.altKey && !e.metaKey)) {
                scHint.textContent = '请使用 F1–F12 或 Ctrl/Alt + 字母/数字';
                return;
            }
            const next = { code: e.code, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, metaKey: e.metaKey };
            Store.setSite('panelShortcut', JSON.stringify(next));
            refreshShortcutUI();
            scHint.textContent = '已保存快捷键：' + formatShortcut(next);
        });
        document.getElementById('gg-shortcut-reset').addEventListener('click', () => {
            Store.removeSite('panelShortcut');
            refreshShortcutUI();
            scHint.textContent = '已恢复默认 F9';
        });

        // 字体表线路选择、连通性测试、本地导入与清缓存
        const fontSourceSel = document.getElementById('gg-font-source');
        const fontTestBtn = document.getElementById('gg-font-test');
        const fontClearBtn = document.getElementById('gg-font-clear');
        const fontTestMsg = document.getElementById('gg-font-test-msg');
        const fontFile = document.getElementById('gg-font-file');

        for (const preset of FontDecryptor.SOURCE_PRESETS) {
            const opt = document.createElement('option');
            opt.value = preset.id;
            opt.textContent = preset.label;
            fontSourceSel.appendChild(opt);
        }
        fontSourceSel.value = FontDecryptor.getSelectedSourceId();

        fontSourceSel.addEventListener('change', () => {
            const id = FontDecryptor.setSelectedSourceId(fontSourceSel.value);
            const label = FontDecryptor.SOURCE_PRESETS.find((s) => s.id === id)?.label || id;
            fontTestMsg.style.color = '#50647b';
            fontTestMsg.textContent = `已切换下载线路：${label}（点击「测试连通」验证）`;
            LogBus.log(`字体映射表下载线路已切换：${Dom.escapeHtml(label)}`, 'blue');
        });

        fontTestBtn.addEventListener('click', async () => {
            fontTestBtn.disabled = true;
            fontTestBtn.textContent = '测试中...';
            fontTestMsg.style.color = '#50647b';
            fontTestMsg.textContent = '正在测试所选线路连通性并校验映射表...';
            try {
                const res = await FontDecryptor.testConnectivity(fontSourceSel.value);
                refreshOverview();
                if (res.ok) {
                    fontTestMsg.style.color = '#059669';
                    fontTestMsg.textContent = `加载成功（${res.label} · ${res.latencyMs}ms · 共 ${res.count} 字）`;
                    LogBus.log(`字体映射表连通测试成功：${Dom.escapeHtml(res.label)}（${res.latencyMs}ms）`, 'green');
                } else {
                    const cached = FontDecryptor.getCacheStatus();
                    fontTestMsg.style.color = '#dc2626';
                    fontTestMsg.textContent = cached.ready
                        ? `加载失败（${res.error}）· 本地仍保留旧离线缓存 ${cached.count} 字`
                        : `加载失败（${res.error}）· 无法开启自动答题，请切换线路或导入 JSON`;
                    LogBus.log(`字体映射表线路加载失败：${Dom.escapeHtml(res.error)}`, 'red');
                }
            } finally {
                fontTestBtn.disabled = false;
                fontTestBtn.textContent = '测试连通';
            }
        });

        fontClearBtn.addEventListener('click', () => {
            FontDecryptor.clearCache();
            refreshOverview();
            fontTestMsg.style.color = '#d97706';
            fontTestMsg.textContent = '已清除本地缓存；下次答题前将按当前线路重新拉取。';
            LogBus.log('已清除本地字体映射表缓存', 'orange');
        });

        document.getElementById('gg-font-import').addEventListener('click', () => fontFile.click());
        fontFile.addEventListener('change', async () => {
            const file = fontFile.files?.[0];
            fontFile.value = '';
            if (!file) return;
            try {
                const count = FontDecryptor.importTableJson(await file.text());
                refreshOverview();
                fontTestMsg.style.color = '#059669';
                fontTestMsg.textContent = `加载成功（本地导入 · 共 ${count} 字）`;
                LogBus.log(`成功导入本地字体映射表（共 ${count} 字），已永久缓存`, 'green');
            } catch (err) {
                fontTestMsg.style.color = '#dc2626';
                fontTestMsg.textContent = `加载失败（${err.message}）`;
                LogBus.log(`导入字体表失败：${Dom.escapeHtml(err.message)}`, 'red');
            }
        });

        // 暂停与快捷卡片
        const setPaused = (next) => {
            Store.setSite('isPaused', next ? 'true' : 'false');
            syncPausedUI(document, next);
            LogBus.log(next ? '脚本已暂停运行' : '脚本已恢复运行', next ? 'orange' : 'green');
        };
        document.getElementById('gg-pause-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            setPaused(!Store.isPaused());
        });
        document.getElementById('gg-tile-run').addEventListener('click', () => document.getElementById('gg-pause-btn').click());
        syncPausedUI(document, Store.isPaused());

        document.getElementById('gg-clear-log').addEventListener('click', () => LogBus.clear('日志已清空'));

        document.getElementById('gg-chip-effort').addEventListener('click', () => {
            const order = ['low', 'high', 'max'];
            const next = order[(order.indexOf(AiGateway.getConfig().reasoningEffort) + 1) % order.length];
            Store.setGlobal('reasoningEffort', next);
            panel.querySelectorAll('.gg-effort-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.effort === next));
            refreshOverview();
            LogBus.log('思考强度已切换为：' + next.toUpperCase(), 'blue');
        });

        document.getElementById('gg-chip-search').addEventListener('click', () => {
            const cfg = AiGateway.getConfig();
            const next = !cfg.webSearchEnabled;
            Store.setGlobal('webSearchEnabled', next ? 'true' : 'false');
            const toggle = document.getElementById('gg-websearch-toggle');
            if (toggle) toggle.checked = next;
            const opts = document.getElementById('gg-websearch-opts');
            if (opts) opts.hidden = !next;
            refreshOverview();
            LogBus.log(next ? '已开启联网搜索' : '已关闭联网搜索', next ? 'green' : 'blue');
        });

        // 开关与倍速/间隔绑定
        const syncDelayUI = (on) => {
            document.getElementById('gg-time-row')?.classList.toggle('gg-disabled', !on);
            document.getElementById('gg-quick-delay').checked = on;
            document.getElementById('gg-sw-delayEnabled').checked = on;
        };

        for (const key of SWITCH_KEYS) {
            const el = document.getElementById('gg-sw-' + key);
            if (!el) continue;
            el.checked = Store.getBool(key, DEFAULTS[key]);
            el.addEventListener('change', () => {
                Store.setSite(key, el.checked ? 'true' : 'false');
                if (key === 'delayEnabled') syncDelayUI(el.checked);
                if (key === 'autoSubmit') {
                    document.getElementById('gg-quick-sub').checked = el.checked;
                    syncSubmitRow(document);
                }
            });
        }
        document.getElementById('gg-quick-delay').addEventListener('change', (e) => {
            Store.setSite('delayEnabled', e.target.checked ? 'true' : 'false');
            syncDelayUI(e.target.checked);
        });
        syncDelayUI(Store.isDelayEnabled());

        const qSub = document.getElementById('gg-quick-sub');
        qSub.checked = Store.isAutoSubmit();
        qSub.addEventListener('change', () => {
            Store.setSite('autoSubmit', qSub.checked ? 'true' : 'false');
            document.getElementById('gg-sw-autoSubmit').checked = qSub.checked;
            syncSubmitRow(document);
        });
        syncSubmitRow(document);

        const rateSel = document.getElementById('gg-rate-select');
        const rateWarn = document.getElementById('gg-rate-warning');
        rateSel.value = String(Store.getRate());
        rateWarn.hidden = !(Store.getRate() > 1);
        rateSel.addEventListener('change', () => {
            const n = parseFloat(rateSel.value);
            Store.setSite('rate', rateSel.value);
            rateWarn.hidden = !(n > 1);
            LogBus.log(n > 1 ? `已切换为 ${n}× 倍速（建议使用 1×）` : '已恢复默认 1× 倍速', n > 1 ? 'orange' : 'green');
            EnvGuard.notifyRateChange();
        });

        const intervalInp = document.getElementById('gg-interval-input');
        intervalInp.value = String(Store.getNumber('intervalSec', DEFAULTS.intervalSec, 0, 60));
        intervalInp.addEventListener('change', () => {
            let v = parseFloat(intervalInp.value);
            if (!Number.isFinite(v) || v < 0) v = 0;
            if (v > 60) v = 60;
            intervalInp.value = String(v);
            Store.setSite('intervalSec', String(v));
        });

        // Tab 切换与课程队列
        const openCoursesTab = mountCoursesTab(document);
        const tabs = Array.from(panel.querySelectorAll('.gg-tab-btn'));
        const panes = {
            ai: document.getElementById('gg-pane-ai'),
            settings: document.getElementById('gg-pane-settings'),
            courses: document.getElementById('gg-pane-courses'),
            system: document.getElementById('gg-pane-system')
        };
        const switchTab = (name) => {
            const prevIdx = tabs.findIndex((b) => b.getAttribute('aria-selected') === 'true');
            const nextIdx = tabs.findIndex((b) => b.dataset.tab === name);
            if (nextIdx < 0) return;
            panes[name].style.setProperty('--dir', nextIdx < prevIdx ? '-12px' : '12px');
            tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
            Object.entries(panes).forEach(([k, p]) => { p.hidden = k !== name; });
            if (name === 'courses') openCoursesTab();
        };
        tabs.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

        // AI 配置表单
        mountAiForm(document, refreshOverview);

        // 拖拽、折叠与液态玻璃折射
        setupPanelMotion(panel);
        refreshOverview();
        bindShortcut(document);

        // 跨标签实时同步
        for (const key of SWITCH_KEYS) {
            Store.watchSite(key, (val) => {
                const el = document.getElementById('gg-sw-' + key);
                if (el) el.checked = val === 'true';
                if (key === 'delayEnabled') syncDelayUI(val === 'true');
                if (key === 'autoSubmit') {
                    document.getElementById('gg-quick-sub').checked = val === 'true';
                    syncSubmitRow(document);
                }
            });
        }
        Store.watchSite('isPaused', (val) => syncPausedUI(document, val === 'true'));
        Store.watchSite('rate', (val) => {
            rateSel.value = val || '1';
            rateWarn.hidden = !(parseFloat(val) > 1);
            EnvGuard.notifyRateChange();
        });
        Store.watchSite('intervalSec', (val) => {
            const parsed = parseFloat(val);
            intervalInp.value = String(Number.isFinite(parsed) ? Math.min(60, Math.max(0, parsed)) : DEFAULTS.intervalSec);
        });
        for (const gKey of ['aiProtocol', 'model', 'anthropic.model', 'gemini.model', 'baseUrl', 'anthropic.baseUrl', 'gemini.baseUrl', 'fontTableJson', 'fontSourceId']) {
            Store.watchGlobal(gKey, refreshOverview);
        }
        Store.watchGlobal('reasoningEffort', (val) => {
            const eff = AiGateway.normalizeEffort(val);
            panel.querySelectorAll('.gg-effort-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.effort === eff));
            refreshOverview();
        });
        Store.watchGlobal('webSearchEnabled', (val) => {
            const on = val === 'true';
            const toggle = document.getElementById('gg-websearch-toggle');
            if (toggle) toggle.checked = on;
            const opts = document.getElementById('gg-websearch-opts');
            if (opts) opts.hidden = !on;
            refreshOverview();
        });
        Store.watchGlobal('webSearchProvider', (val) => {
            const prov = val === 'bocha' ? 'bocha' : 'builtin';
            panel.querySelectorAll('.gg-provider-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.provider === prov));
            const wrap = document.getElementById('gg-bocha-wrap');
            if (wrap) wrap.hidden = prov !== 'bocha';
            refreshOverview();
        });
    }

    function mountAiForm(doc, refreshOverview) {
        const host = doc.getElementById('gg-ai-config');
        const cfg = AiGateway.getConfig();
        host.innerHTML = `
<div class="gg-card gg-fields">
  <div class="gg-field">
    <label class="gg-label" for="gg-protocol">模型协议</label>
    <div class="gg-select-shell">
      <select id="gg-protocol" class="gg-input">
        <option value="openai">OpenAI（多数国模、GPT、中转站）</option>
        <option value="anthropic">Anthropic（Claude 原生接口）</option>
        <option value="gemini">Gemini（Google Gemini 原生接口）</option>
      </select>
    </div>
  </div>
  <div class="gg-note">中转站用户请以服务商支持的协议为准。</div>
  <div class="gg-field gg-base-row">
    <label class="gg-label" for="gg-baseurl" title="末尾加 # 不自动补全路径">Base URL</label>
    <input id="gg-baseurl" type="text" class="gg-input" autocomplete="off" spellcheck="false">
    <small id="gg-endpoint-preview"></small>
  </div>
  <div id="gg-url-note" class="gg-note"></div>
  <div class="gg-field">
    <label class="gg-label" for="gg-apikey" title="本地免密可留空">API Key</label>
    <div class="gg-input-row">
      <input id="gg-apikey" type="password" class="gg-input" placeholder="sk-..." autocomplete="off" spellcheck="false">
      <button id="gg-toggle-key" type="button" class="gg-btn" style="padding:6px 10px">显示</button>
    </div>
  </div>
  <div class="gg-field">
    <label class="gg-label" for="gg-model">模型</label>
    <div class="gg-input-row">
      <input id="gg-model" type="text" class="gg-input" placeholder="输入或点击拉取模型 ID" autocomplete="off" spellcheck="false">
      <button id="gg-fetch-models" type="button" class="gg-btn" style="padding:6px 10px">拉取</button>
    </div>
  </div>
  <div id="gg-model-status" role="status" class="gg-note"></div>
  <div class="gg-field" id="gg-fetched-wrap" hidden>
    <select id="gg-fetched-models" class="gg-input" aria-label="已拉取模型"></select>
  </div>
</div>
<div class="gg-card">
  <div id="gg-auto-effort" hidden>思考强度由原生模型自行决定。</div>
  <div class="gg-field" id="gg-effort-row">
    <span class="gg-label">思考强度</span>
    <div class="gg-seg" id="gg-effort-group">
      <button type="button" class="gg-effort-btn${cfg.reasoningEffort === 'low' ? ' is-active' : ''}" data-effort="low">Low · 轻量</button>
      <button type="button" class="gg-effort-btn${cfg.reasoningEffort === 'high' ? ' is-active' : ''}" data-effort="high">High · 深度</button>
      <button type="button" class="gg-effort-btn${cfg.reasoningEffort === 'max' ? ' is-active' : ''}" data-effort="max">Max · 极限</button>
    </div>
  </div>
  <label class="gg-row"><span class="gg-row-text"><span class="gg-row-title">联网搜索</span></span><input type="checkbox" class="gg-switch" id="gg-websearch-toggle"${cfg.webSearchEnabled ? ' checked' : ''}></label>
  <div id="gg-websearch-opts"${cfg.webSearchEnabled ? '' : ' hidden'}>
    <div class="gg-seg" id="gg-provider-group">
      <button type="button" class="gg-provider-btn${cfg.webSearchProvider === 'builtin' ? ' is-active' : ''}" data-provider="builtin">模型原生搜索</button>
      <button type="button" class="gg-provider-btn${cfg.webSearchProvider === 'bocha' ? ' is-active' : ''}" data-provider="bocha">Bocha 接口</button>
    </div>
    <div id="gg-bocha-wrap" style="margin-top:8px"${cfg.webSearchProvider === 'bocha' ? '' : ' hidden'}>
      <label class="gg-label" for="gg-bocha-key">Bocha API Key</label>
      <div class="gg-input-row">
        <input id="gg-bocha-key" type="password" class="gg-input" placeholder="sk-..." autocomplete="off" spellcheck="false">
        <button id="gg-toggle-bocha" type="button" class="gg-btn" style="padding:6px 10px">显示</button>
      </div>
    </div>
  </div>
</div>
<div class="gg-ai-actions">
  <button id="gg-save-ai" type="button" class="gg-btn">保存配置</button>
  <button id="gg-test-ai" type="button" class="gg-btn">测试连接</button>
</div>
<div id="gg-ai-msg" role="status"></div>`;

        const protoEl = doc.getElementById('gg-protocol');
        const baseEl = doc.getElementById('gg-baseurl');
        const keyEl = doc.getElementById('gg-apikey');
        const modelEl = doc.getElementById('gg-model');
        const bochaEl = doc.getElementById('gg-bocha-key');
        const fetchedWrap = doc.getElementById('gg-fetched-wrap');
        const fetchedSel = doc.getElementById('gg-fetched-models');
        const modelStatus = doc.getElementById('gg-model-status');
        const msgEl = doc.getElementById('gg-ai-msg');

        protoEl.value = cfg.protocol;
        baseEl.value = cfg.baseUrl;
        keyEl.value = cfg.apiKey;
        modelEl.value = cfg.model;
        bochaEl.value = cfg.bochaApiKey;

        const drafts = new Map();
        let editingProto = cfg.protocol;
        let rev = 0;

        const hints = {
            openai: ['https://api.deepseek.com/v1', '提示：OpenAI 协议地址通常以 /v1 结尾。'],
            anthropic: ['https://api.anthropic.com/v1', 'Anthropic 原生接口会自动补全 /v1/messages。'],
            gemini: ['https://generativelanguage.googleapis.com/v1beta', 'Gemini 原生接口建议以 /v1beta 结尾。']
        };

        const renderCachedModels = () => {
            const p = protoEl.value;
            const ep = AiGateway.buildEndpoint(baseEl.value.trim(), p, '', true);
            const cachedEp = Store.getGlobal(AiGateway.profileKey(p, 'cachedEndpoint'), '');
            if (!ep || ep !== cachedEp) {
                fetchedWrap.hidden = true;
                fetchedSel.replaceChildren();
                return;
            }
            let list = [];
            try { list = JSON.parse(Store.getGlobal(AiGateway.profileKey(p, 'cachedModels'), '[]')); } catch {}
            if (!Array.isArray(list) || !list.length) { fetchedWrap.hidden = true; return; }
            fetchedWrap.hidden = false;
            fetchedSel.innerHTML = `<option value="">-- 从已拉取模型中点选 (${list.length}) --</option>`;
            const curM = modelEl.value.trim();
            for (const id of list) {
                const opt = doc.createElement('option');
                opt.value = id;
                opt.textContent = id;
                if (id === curM) opt.selected = true;
                fetchedSel.appendChild(opt);
            }
        };

        const updatePreview = () => {
            const p = protoEl.value;
            const b = baseEl.value.trim();
            const resolved = AiGateway.buildEndpoint(b, p, modelEl.value.trim() || 'MODEL', false);
            baseEl.placeholder = hints[p][0];
            doc.getElementById('gg-url-note').textContent = hints[p][1];
            doc.getElementById('gg-endpoint-preview').textContent = resolved ? `请求地址：${resolved.split('?')[0]}` : (b ? '地址格式无效' : hints[p][0]);
            doc.getElementById('gg-effort-row').hidden = p !== 'openai';
            doc.getElementById('gg-auto-effort').hidden = p === 'openai';
        };
        updatePreview();
        renderCachedModels();

        protoEl.addEventListener('change', () => {
            rev++;
            modelStatus.textContent = '';
            drafts.set(editingProto, [baseEl.value, keyEl.value, modelEl.value]);
            editingProto = protoEl.value;
            const next = drafts.get(editingProto) || AiGateway.getProfileFields(editingProto);
            [baseEl.value, keyEl.value, modelEl.value] = next;
            updatePreview();
            renderCachedModels();
            msgEl.style.color = '#50647b';
            msgEl.textContent = editingProto === AiGateway.activeProtocol() ? '' : `保存配置后生效 ${AiGateway.protocolLabel(editingProto)} 协议。`;
        });
        baseEl.addEventListener('input', () => { rev++; modelStatus.textContent = ''; updatePreview(); fetchedWrap.hidden = true; });
        baseEl.addEventListener('change', renderCachedModels);
        keyEl.addEventListener('input', () => { rev++; modelStatus.textContent = ''; });
        modelEl.addEventListener('input', () => { rev++; modelStatus.textContent = ''; updatePreview(); });

        const bindReveal = (input, btn) => {
            btn.addEventListener('click', () => {
                const show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                btn.textContent = show ? '隐藏' : '显示';
            });
        };
        bindReveal(keyEl, doc.getElementById('gg-toggle-key'));
        bindReveal(bochaEl, doc.getElementById('gg-toggle-bocha'));

        doc.getElementById('gg-effort-group').addEventListener('click', (e) => {
            const btn = e.target.closest('.gg-effort-btn');
            if (!btn) return;
            const eff = AiGateway.normalizeEffort(btn.dataset.effort);
            doc.querySelectorAll('.gg-effort-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            Store.setGlobal('reasoningEffort', eff);
            refreshOverview();
        });

        doc.getElementById('gg-websearch-toggle').addEventListener('change', (e) => {
            Store.setGlobal('webSearchEnabled', e.target.checked ? 'true' : 'false');
            doc.getElementById('gg-websearch-opts').hidden = !e.target.checked;
            refreshOverview();
        });

        doc.getElementById('gg-provider-group').addEventListener('click', (e) => {
            const btn = e.target.closest('.gg-provider-btn');
            if (!btn) return;
            const prov = btn.dataset.provider === 'bocha' ? 'bocha' : 'builtin';
            doc.querySelectorAll('.gg-provider-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
            Store.setGlobal('webSearchProvider', prov);
            doc.getElementById('gg-bocha-wrap').hidden = prov !== 'bocha';
            refreshOverview();
        });

        fetchedSel.addEventListener('change', () => {
            const picked = fetchedSel.value;
            if (!picked) return;
            modelEl.value = picked;
            updatePreview();
            if (protoEl.value !== AiGateway.activeProtocol() || baseEl.value.trim() !== AiGateway.getConfig().baseUrl) {
                msgEl.textContent = '已选择模型，请点击保存使新接口生效。';
                return;
            }
            Store.setGlobal(AiGateway.profileKey(protoEl.value, 'model'), picked);
            refreshOverview();
            LogBus.log('已选择模型：' + Dom.escapeHtml(picked), 'green');
        });

        const saveForm = (silent = false) => {
            const p = protoEl.value;
            const b = baseEl.value.trim();
            const k = keyEl.value.trim();
            const m = modelEl.value.trim();
            const bk = bochaEl.value.trim();
            if (b && !AiGateway.buildEndpoint(b, p, '', true)) {
                msgEl.style.color = '#dc2626';
                msgEl.textContent = 'Base URL 格式不正确，请检查服务地址。';
                return false;
            }
            const okKey = Store.setGlobal(AiGateway.profileKey(p, 'apiKey'), k);
            const okBocha = Store.setGlobal('bochaApiKey', bk);
            if (!okKey || !okBocha) {
                msgEl.style.color = '#dc2626';
                msgEl.textContent = '密钥保存失败，请检查脚本管理器存储权限。';
                return false;
            }
            Store.setGlobal(AiGateway.profileKey(p, 'baseUrl'), b);
            Store.setGlobal(AiGateway.profileKey(p, 'model'), m);
            Store.setGlobal('aiProtocol', p);
            AiGateway.clearCompatCache();
            updatePreview();
            refreshOverview();
            if (!silent) {
                if (!b || !m || (!k && !AiGateway.isLocalEndpoint(b))) {
                    msgEl.style.color = '#d97706';
                    msgEl.textContent = '已保存，但请补齐 Base URL、API Key 与模型名称。';
                } else {
                    msgEl.style.color = '#059669';
                    msgEl.textContent = '配置已保存并立即生效！';
                    LogBus.log(`已保存 ${AiGateway.protocolLabel(p)} 配置：${Dom.escapeHtml(m)}`, 'green');
                }
            }
            return true;
        };

        doc.getElementById('gg-save-ai').addEventListener('click', () => saveForm(false));

        doc.getElementById('gg-fetch-models').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            const p = protoEl.value;
            const b = baseEl.value.trim();
            const k = keyEl.value.trim();
            const ticket = rev;
            const ep = AiGateway.buildEndpoint(b, p, '', true);
            if (!ep) { modelStatus.style.color = '#dc2626'; modelStatus.textContent = '请先填写正确的 Base URL。'; return; }
            if (!k && !AiGateway.isLocalEndpoint(b)) { modelStatus.style.color = '#dc2626'; modelStatus.textContent = '请先填写 API Key。'; return; }

            const stillValid = () => ticket === rev && p === protoEl.value;
            btn.disabled = true;
            btn.textContent = '拉取中';
            modelStatus.style.color = '#50647b';
            modelStatus.textContent = `正在读取 ${AiGateway.protocolLabel(p)} 模型列表...`;
            try {
                const res = await AiGateway.discoverModels(ep, p, k, stillValid);
                if (!stillValid() || !res) return;
                if (!res.ids.length) throw new Error('接口未返回可识别模型，请手动填写');
                Store.setGlobal(AiGateway.profileKey(p, 'cachedEndpoint'), ep);
                Store.setGlobal(AiGateway.profileKey(p, 'cachedModels'), JSON.stringify(res.ids));
                if (!modelEl.value.trim()) {
                    modelEl.value = res.ids[0];
                    updatePreview();
                }
                renderCachedModels();
                modelStatus.style.color = '#146b56';
                modelStatus.textContent = `已读取 ${res.ids.length} 个模型${res.claude ? `（含 ${res.claude} 个 Claude）` : ''}。`;
            } catch (err) {
                if (stillValid()) {
                    modelStatus.style.color = '#b42318';
                    modelStatus.textContent = '拉取失败：' + err.message;
                }
            } finally {
                btn.disabled = false;
                btn.textContent = '拉取';
            }
        });

        doc.getElementById('gg-test-ai').addEventListener('click', async (e) => {
            if (!saveForm(true)) return;
            const btn = e.currentTarget;
            const cur = AiGateway.getConfig();
            const chatUrl = AiGateway.buildEndpoint(cur.baseUrl, cur.protocol, cur.model, false);
            if (!chatUrl || !cur.model || (!cur.apiKey && !AiGateway.isLocalEndpoint(cur.baseUrl))) {
                msgEl.style.color = '#dc2626';
                msgEl.textContent = '请先填完整 Base URL、API Key 与模型名称。';
                return;
            }
            btn.disabled = true;
            btn.textContent = '测试中...';
            let bochaNote = '';
            try {
                if (cur.webSearchEnabled && cur.webSearchProvider === 'bocha') {
                    msgEl.style.color = '#64748b';
                    msgEl.textContent = '正在测试 Bocha 联网搜索...';
                    const t0 = Date.now();
                    const bRes = await AiGateway.searchBocha('高等教育 在线开放课程', cur.bochaApiKey);
                    if (!bRes.ok) throw new Error('Bocha 搜索失败：' + bRes.error);
                    bochaNote = ` | Bocha 正常 (${Date.now() - t0}ms, ${bRes.count}条)`;
                }
                msgEl.style.color = '#64748b';
                msgEl.textContent = `正在测试 ${AiGateway.protocolLabel(cur.protocol)} · ${cur.model}...`;
                const start = Date.now();
                const headers = AiGateway.buildHeaders(cur.protocol, cur.apiKey, false);
                const msgs = [{ role: 'user', content: '请仅回复OK两个字母，不要输出其他任何内容' }];
                let reqOpts = { effort: cur.reasoningEffort, builtinSearch: cur.webSearchEnabled && cur.webSearchProvider === 'builtin' };
                let xhr;
                for (let step = 0; step < 4; step++) {
                    xhr = await HttpClient.send({
                        method: 'POST',
                        url: chatUrl,
                        headers,
                        data: JSON.stringify(AiGateway.buildChatBody(cur, chatUrl, msgs, reqOpts)),
                        timeout: 45000
                    });
                    if ((xhr.status === 400 || xhr.status === 422) && step < 3) {
                        const fb = AiGateway.nextCompatibleOpts(cur.protocol, AiGateway.parseHttpError(xhr), reqOpts);
                        if (fb) { reqOpts = fb; continue; }
                    }
                    break;
                }
                if (xhr.status < 200 || xhr.status >= 300) {
                    throw new Error(`HTTP ${xhr.status}：${AiGateway.parseHttpError(xhr)}`);
                }
                const parsed = AiGateway.extractContent(xhr.responseText, false);
                if (parsed.error) throw new Error(parsed.error);
                const ms = Date.now() - start;
                msgEl.style.color = '#059669';
                msgEl.textContent = `连接成功 (${ms}ms)：${parsed.content.slice(0, 40)}${bochaNote}`;
            } catch (err) {
                msgEl.style.color = '#dc2626';
                msgEl.textContent = '测试失败：' + err.message;
            } finally {
                btn.disabled = false;
                btn.textContent = '测试连接';
            }
        });
    }

    function mountCoursesTab(doc) {
        const listEl = doc.getElementById('gg-course-list');
        const statusEl = doc.getElementById('gg-course-status');
        const infoEl = doc.getElementById('gg-course-info');
        const countEl = doc.getElementById('gg-course-count');
        const refreshBtn = doc.getElementById('gg-course-refresh');
        const clearBtn = doc.getElementById('gg-course-clear');
        const startBtn = doc.getElementById('gg-course-start');
        const stopBtn = doc.getElementById('gg-course-stop');
        const normalBtn = doc.getElementById('gg-course-normal');

        let uid = '';
        let rows = [];
        let chosen = [];
        let loading = false;
        let attempted = false;
        const watchedPlans = new Set();

        const syncUid = () => {
            const next = Dom.getAccountUid();
            if (uid !== next) {
                uid = next;
                rows = [];
                attempted = false;
                chosen = CourseQueue.readPlan(uid)?.keys.slice() || [];
                statusEl.textContent = '';
                listEl.replaceChildren();
                if (uid && !watchedPlans.has(uid)) {
                    watchedPlans.add(uid);
                    Store.watchGlobal('coursePlan.v1.' + uid, () => {
                        if (uid === Dom.getAccountUid()) {
                            chosen = CourseQueue.readPlan(uid)?.keys.slice() || [];
                            render();
                        }
                    });
                }
            }
            return uid;
        };

        const render = () => {
            syncUid();
            const plan = CourseQueue.readPlan(uid);
            const running = plan?.state === 'running';
            const byKey = new Map(rows.map((r) => [r.key, r]));
            const order = new Map(chosen.map((k, i) => [k, i]));
            const missing = chosen.filter((k) => !byKey.has(k) || byKey.get(k).ended);

            countEl.textContent = running ? `队列 ${plan.index + 1} / ${plan.keys.length}` : `已选 ${chosen.length} 门`;
            refreshBtn.disabled = loading;
            refreshBtn.textContent = loading ? '读取中…' : '刷新';
            startBtn.disabled = loading || running || !chosen.length || Boolean(missing.length);
            clearBtn.disabled = loading || running || !chosen.length;
            stopBtn.hidden = !running;
            startBtn.hidden = running;
            normalBtn.hidden = !plan || running;
            infoEl.textContent = running
                ? '按序号依次切课，停止队列不会暂停当前课程。'
                : '按勾选顺序执行，未勾选的课程不会加入队列。';

            const all = rows.concat(missing.filter((k) => !byKey.has(k)).map((key) => ({ key, name: `暂未找到课程 ${key.split('_')[0]}`, ended: true })));
            listEl.replaceChildren();
            for (const c of all) {
                const lbl = doc.createElement('label');
                const inp = doc.createElement('input');
                const span = doc.createElement('span');
                const tag = doc.createElement('small');
                const idx = order.get(c.key) ?? -1;
                inp.type = 'checkbox';
                inp.checked = idx >= 0;
                inp.disabled = loading || running || (c.ended && idx < 0);
                span.textContent = c.name;
                tag.textContent = c.ended ? '不可用' : idx < 0 ? '' : (running && idx === plan.index ? '当前' : running && idx < plan.index ? '已处理' : `第 ${idx + 1} 门`);
                inp.addEventListener('change', () => {
                    if (uid !== Dom.getAccountUid() || CourseQueue.readPlan(uid)?.state === 'running') return render();
                    chosen = chosen.filter((k) => k !== c.key);
                    if (inp.checked) chosen.push(c.key);
                    CourseQueue.writePlan(uid, { keys: chosen, index: 0, state: 'draft' });
                });
                lbl.append(inp, span, tag);
                listEl.appendChild(lbl);
            }
        };

        const load = async () => {
            if (loading) return;
            const owner = syncUid();
            if (!owner) { statusEl.textContent = '请先登录学习通后刷新'; render(); return; }
            attempted = true;
            loading = true;
            statusEl.textContent = '正在读取课程...';
            render();
            try {
                const origin = CourseQueue.resolveStudyOrigin(window, location.origin);
                rows = await CourseQueue.fetchCourses(origin, () => owner === Dom.getAccountUid());
                statusEl.textContent = `共 ${rows.length} 门`;
            } catch (err) {
                statusEl.textContent = err?.loginExpired ? '登录已失效，请重新登录' : '刷新失败，请在学习通课程页重试';
            } finally {
                loading = false;
                render();
            }
        };

        refreshBtn.addEventListener('click', load);
        clearBtn.addEventListener('click', () => { chosen = []; CourseQueue.writePlan(uid, { keys: [], index: 0, state: 'draft' }); });
        stopBtn.addEventListener('click', () => {
            const p = CourseQueue.readPlan(uid);
            if (p) CourseQueue.writePlan(uid, { ...p, state: 'stopped' });
            statusEl.textContent = '已停止后续切课';
        });
        normalBtn.addEventListener('click', () => {
            CourseQueue.deletePlan(uid);
            CourseQueue.clearRound(window, uid);
            chosen = [];
            statusEl.textContent = '已恢复默认切课';
            render();
        });
        startBtn.addEventListener('click', async () => {
            if (!uid || !chosen.length || loading) return;
            if (!CourseQueue.canSwitchCourse()) {
                statusEl.textContent = '请先恢复运行、开启自动切课并关闭复习/重做模式';
                return;
            }
            CourseQueue.writePlan(uid, { keys: chosen, index: 0, state: 'running', id: Date.now() });
            statusEl.textContent = '队列已启动';
            await CourseQueue.switchNextCourse(window, CourseQueue.resolveStudyOrigin(window, location.origin), 0, '', true);
            render();
        });
        doc.addEventListener('gg-plan-change', render);

        return () => {
            syncUid();
            chosen = CourseQueue.readPlan(uid)?.keys.slice() || [];
            render();
            if (!attempted) load();
        };
    }

    function setupPanelMotion(panel) {
        const head = panel.querySelector('.gg-header');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        let drag = null;
        let anchor = null;
        let frame = 0;
        let pointer = null;

        try {
            const saved = JSON.parse(Store.getSite('panelPos', 'null'));
            if (Number.isFinite(saved?.centerX) && Number.isFinite(saved?.top)) anchor = saved;
        } catch {}

        const place = (left, top, w, h) => {
            const maxX = Math.max(0, document.documentElement.clientWidth - w);
            const maxY = Math.max(0, document.documentElement.clientHeight - h);
            const x = Math.min(maxX, Math.max(0, left));
            const y = Math.min(maxY, Math.max(0, top));
            panel.style.right = 'auto';
            panel.style.left = `${x}px`;
            panel.style.top = `${y}px`;
            return { left: x, top: y };
        };

        const fit = () => {
            if (!panel.getClientRects().length) return;
            const r = panel.getBoundingClientRect();
            if (!anchor) anchor = { centerX: r.left + r.width / 2, top: r.top };
            place(anchor.centerX - r.width / 2, anchor.top, r.width, r.height);
        };
        panel._ggFit = fit;
        fit();
        window.addEventListener('resize', fit);

        panel.addEventListener('pointerdown', (e) => {
            if (drag || !e.isPrimary || e.button !== 0 || e.target.closest('button,.gg-nav,input,select,a')) return;
            if (!panel.classList.contains('gg-collapsed') && !head.contains(e.target)) return;
            const r = panel.getBoundingClientRect();
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, rx: (e.clientX - r.left) / r.width, dy: e.clientY - r.top, moved: false };
            panel.setPointerCapture(e.pointerId);
            e.preventDefault();
        });

        const endDrag = (e) => {
            if (!drag || (e.pointerId != null && drag.id !== e.pointerId)) return;
            const prev = drag;
            drag = null;
            if (panel.hasPointerCapture(prev.id)) panel.releasePointerCapture(prev.id);
            if (prev.moved && anchor) Store.setSite('panelPos', JSON.stringify(anchor));
        };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) panel.addEventListener(ev, endDrag);

        panel.addEventListener('pointermove', (e) => {
            if (drag && drag.id === e.pointerId) {
                if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 2) return;
                drag.moved = true;
                const r = panel.getBoundingClientRect();
                const pos = place(e.clientX - r.width * drag.rx, e.clientY - Math.min(drag.dy, r.height - 1), r.width, r.height);
                anchor = { centerX: pos.left + r.width / 2, top: pos.top };
            }
            if (reduced.matches) return;
            pointer = e;
            if (!frame) {
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    const tile = pointer.target.closest('.gg-tile');
                    for (const el of [panel, tile]) {
                        if (!el) continue;
                        const rect = el.getBoundingClientRect();
                        const pfx = el === panel ? '--p' : '--t';
                        el.style.setProperty(pfx + 'x', `${pointer.clientX - rect.left}px`);
                        el.style.setProperty(pfx + 'y', `${pointer.clientY - rect.top}px`);
                    }
                });
            }
        });
        panel.addEventListener('pointerleave', () => {
            cancelAnimationFrame(frame);
            frame = 0;
            panel.style.removeProperty('--px');
        });

        const foldBtn = document.getElementById('gg-fold-btn');
        foldBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const collapsed = panel.classList.toggle('gg-collapsed');
            foldBtn.innerHTML = collapsed
                ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
                : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M5 12h14"/></svg>';
            foldBtn.setAttribute('aria-label', collapsed ? '展开面板' : '收起为灵动胶囊');
            Store.setSite('panelCollapsed', collapsed ? 'true' : 'false');
            fit();
        });

        // 边缘折射贴图
        const mapEl = panel.querySelector('#gg-map');
        const edgeEl = panel.querySelector('.gg-edge');
        let timer = 0;
        let lastW = 0;
        let lastH = 0;
        const buildRefract = () => {
            if (reduced.matches) return;
            const w = panel.offsetWidth;
            const h = panel.offsetHeight;
            if (!w || !h || (w === lastW && h === lastH) || !CSS.supports('backdrop-filter', 'url(#gg-liquid-refract)')) return;
            lastW = w;
            lastH = h;
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d');
            const img = ctx.createImageData(w, h);
            const r = Math.min(36, h / 2, w / 2);
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    if (x >= r && x < w - r && y >= r && y < h - r) continue;
                    const u = x - Math.max(r, Math.min(w - r, x));
                    const v = y - Math.max(r, Math.min(h - r, y));
                    const m = Math.hypot(u, v);
                    const d = r - m;
                    if (d < 0 || d > 13 || !m) continue;
                    const k = (-90 * Math.sin(Math.PI * Math.sqrt(d / 13))) / m;
                    const idx = (w * y + x) * 4;
                    img.data[idx] = 128 + k * u;
                    img.data[idx + 1] = 128 + k * v;
                    img.data[idx + 3] = 255;
                }
            }
            ctx.putImageData(img, 0, 0);
            mapEl.setAttribute('href', c.toDataURL());
            edgeEl.style.backdropFilter = 'url(#gg-liquid-refract) saturate(130%)';
        };
        if (window.ResizeObserver) {
            new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(buildRefract, 100); }).observe(panel);
        }
    }

    return { mount, bindShortcut, toggleVisibility };
})();
