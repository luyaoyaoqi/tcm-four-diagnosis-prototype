/* ============================================================
   四诊云 · 采集系统 —— 可交互原型主程序
   范围：登录 / 采集工作台 / 患者管理 / 四诊采集 / 采集记录 / 报告导出 / 设备设置
   不含：辨证、处方（分别归属辅助诊断与门诊系统），避免产品线内功能重复
   ============================================================ */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ============================ 状态 ============================ */
const state = {
  authed: false,
  route: 'login',
  step: 'face',
  done: new Set(),
  camOn: false,
  captured: {},
  gasOn: false,
  bpOn: false,
  pulse: { pulseL: { p: 0, ready: false, out: 'guan' }, pulseR: { p: 0, ready: false, out: 'guan' } },
  survey: { idx: 0, ans: {}, book: 'adult' },
  tongue: { ai: false, fix: {}, crop: false, mosaic: false, quant: '' },
  face: { ai: false, fix: {}, mosaic: false, quant: '' },
  subJudge: {},
  pulseTag: { tab: 'cun', sel: {} },
  modal: null,
  draft: {},
  skin: 'plain',
  recId: null,
  devTab: 'ledger',
  maint: MAINT_DAILY.map((x) => ({ ...x })),
  filter: { q: '', sex: '', state: '', dept: '' },
  recFilter: { q: '', state: '' },
  export: { tpl: 'standard', fmt: 'pdf', items: { face: 1, tongue: 1, sub: 1, breath: 1, pulse: 1, bp: 1, const: 1, tag: 1 } },
  mods: null,          /* null = 全选（沿用 DEFAULT_MODS） */
};

/* 本次采集模块默认全选 */
const DEFAULT_MODS = MODULE_SET.map((x) => x.k);

/* ============================ 图标 ============================ */
/* 24 网格线性图标；四诊八步各用专属象形符号，避免通用图标歧义 */
const I = {
  /* 面诊：正面全脸 + 发际弧 */
  face: '<path d="M12 5.2c-4.2 0-7 2.9-7.3 6.5-.2 2.8.7 5.2 2.3 6.8 1.1 1.1 2.7 1.8 5 1.8s3.9-.7 5-1.8c1.6-1.6 2.5-4 2.3-6.8-.3-3.6-3.1-6.5-7.3-6.5z"/><path d="M9.4 11.4h.01M14.6 11.4h.01"/><path d="M9.6 15.2c.7.7 1.5 1 2.4 1s1.7-.3 2.4-1"/>',
  /* 舌诊：张口伸舌 */
  tongue: '<path d="M4.6 11.6c1.9-2.5 4.3-3.8 7.4-3.8s5.5 1.3 7.4 3.8c-1.9 2.5-4.3 3.8-7.4 3.8s-5.5-1.3-7.4-3.8z"/><path d="M9.6 15.2c0 2.9 1 4.8 2.4 4.8s2.4-1.9 2.4-4.8"/>',
  /* 舌下脉络：舌系带居中，络脉自舌根向舌尖走行 */
  sub: '<path d="M12 3.6v16.8"/><path d="M12 8.4c-2.3 1.5-3.6 3.4-4.2 5.8M12 8.4c2.3 1.5 3.6 3.4 4.2 5.8"/><path d="M12 13.6c-1.7 1.1-2.7 2.5-3.2 4.4M12 13.6c1.7 1.1 2.7 2.5 3.2 4.4"/>',
  /* 口气辨识：唇形 + 呼气弧线 */
  breath: '<path d="M3.5 12.2c1.3-1 2.5-1 3.7 0 1.3 1 2.5 1 3.7 0"/><path d="M13.5 7.5c2 1.3 3 2.9 3 4.7s-1 3.4-3 4.7"/><path d="M18 5.3c2.8 1.8 4.2 4 4.2 6.9s-1.4 5.1-4.2 6.9"/>',
  /* 脉诊：三指按脉 + 脉波 */
  pulse: '<path d="M3.6 16.4c2.6-1.5 5.2-1.5 7.8 0 1.5.9 3.2 1 4.8.3"/><path d="M8.4 7.2v4.6M11.9 5.8v6M15.4 7.2v4.6"/><path d="M19.2 9.8h1.5l.9-1.9 1.2 3.8"/>',
  /* 血压脉率：袖带 + 血压计 */
  bp: '<rect x="3" y="9.2" width="8.4" height="6.4" rx="1.6"/><path d="M11.4 12.4h2.4"/><rect x="14.4" y="6.6" width="6.2" height="11" rx="1.8"/><path d="M16.2 10h2.6M16.2 13h2.6"/>',
  /* 体质辨识：量表问卷 */
  const: '<rect x="4" y="3.4" width="16" height="17.2" rx="2.2"/><path d="M9 3.4h6"/><circle cx="8.6" cy="9.6" r="1.15"/><circle cx="8.6" cy="14" r="1.15"/><path d="M12.4 9.6h5M12.4 14h5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5"/><path d="M16 5.5a3 3 0 010 6M17.5 20c0-2.4-.8-4-2.2-5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  report: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
  device: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="8" cy="12" r="2.2"/><path d="M13 10h5M13 14h3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  camera: '<path d="M3 8h4l2-2.5h6L17 8h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  print: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="7" rx="1.5"/><path d="M7 14h10v7H7z"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15"/>',
  file: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>',
  download: '<path d="M12 3v12M7 11l5 5 5-5M4 21h16"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M6 9a6 6 0 1112 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 004 0"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5l9 5 9-5"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  logout: '<path d="M14 4h5v16h-5"/><path d="M9 12h10M13 8l4 4-4 4"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',
  chevR: '<path d="M9 5l7 7-7 7"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/>',
};
const icon = (n, s = 18) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>`;

/* ============================ 波形引擎 ============================ */
const gauss = (x, mu, sg) => Math.exp(-((x - mu) ** 2) / (2 * sg * sg));

function pulsePath(seed, w = 400, h = 100, beats = 5) {
  const rnd = seedRand(seed);
  const jitter = [];
  for (let i = 0; i < 24; i++) jitter.push((rnd() - 0.5) * 0.06);
  const pts = [];
  const N = 260;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * beats;
    const beat = t % 1;
    const j = jitter[Math.floor(t) % 24];
    let v = 1.00 * gauss(beat, 0.13 + j, 0.036) + 0.34 * gauss(beat, 0.30 + j, 0.055)
          + 0.20 * gauss(beat, 0.52 + j, 0.15) + 0.10 * gauss(beat, 0.78 + j, 0.11);
    v += (rnd() - 0.5) * 0.035;
    pts.push([(i / N) * w, h - v * h * 0.78 - h * 0.06]);
  }
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}

function gasPath(seed, w = 300, h = 80, steps = 14) {
  const rnd = seedRand(seed);
  let v = 0.45;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    v = Math.max(0.04, Math.min(0.94, v + (rnd() - 0.45) * 0.3));
    pts.push([(i / steps) * w, h - v * h * 0.86 - h * 0.07]);
  }
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}

function waveSvg({ seed, w = 400, h = 100, min, max, dim }) {
  const d = pulsePath(seed, w, h);
  const grid = [0.25, 0.5, 0.75].map((f) => `<line class="grid-line" x1="0" y1="${(h * f).toFixed(1)}" x2="${w}" y2="${(h * f).toFixed(1)}"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    ${grid}<path class="curve ${dim ? 'dim' : ''}" d="${d}"/>
    ${min !== undefined ? `<text class="axis-txt" x="2" y="${h - 3}">${min}</text><text class="axis-txt" x="2" y="10">${max}</text>` : ''}
  </svg>`;
}

function gasSvg(seed, w = 300, h = 80, label) {
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <line class="grid-line" x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}"/>
    <path class="curve" d="${gasPath(seed, w, h)}"/>
    <text class="axis-txt" x="2" y="10">${label}</text>
  </svg>`;
}

/* 采集示意图 */
function guideFigure(kind) {
  const fig = (typeof FIGURES !== 'undefined' && FIGURES[kind]) || FIGURES?.face;
  return fig || `<div class="gfig"></div>`;
}
/* 采集画面：实拍底图（记录里的「标准采集图像」同源） */
function shotImg(kind) {
  const src = (typeof SHOT_PHOTO !== 'undefined' && SHOT_PHOTO[kind]) || 'shot-face.jpg';
  return `<img class="shot-img" src="assets/img/${src}" alt="" loading="lazy" decoding="async">`;
}

/* ============================ 路由 ============================ */
const ROUTES = {
  login: renderLogin,
  workbench: renderWorkbench,
  patients: renderPatients,
  collect: renderCollect,
  records: renderRecords,
  record: renderRecordDetail,
  report: renderReport,
  devices: renderDevices,
};

function go(route, opts = {}) {
  state.route = route;
  if (opts.step) state.step = opts.step;
  if (opts.id) state.recId = opts.id;
  location.hash = '#/' + route + (opts.id ? '?id=' + opts.id : '');
  render();
}

function onHash() {
  const raw = (location.hash || '#/login').replace('#/', '');
  const [r, qs] = raw.split('?');
  const q = qs ? new URLSearchParams(qs) : null;
  /* ?auth=1 为演示绕过：写入持久登录态，刷新/深链不再掉线（退出登录会清除） */
  if (q && q.get('auth') === '1') {
    state.authed = true;
    try { localStorage.setItem('tcm-auth', '1'); } catch (e) {}
  }
  if (!state.authed) {
    if (localStorage.getItem('tcm-auth') === '1') state.authed = true;
    else { state.route = 'login'; render(); return; }
  }
  state.route = ROUTES[r] ? r : 'workbench';
  /* 已登录还去登录页：回工作台，避免登录页被渲染进应用外壳内部；
     用 replaceState 同步 hash，不触发新的 hashchange */
  if (state.route === 'login' && state.authed) {
    state.route = 'workbench';
    try { history.replaceState(null, '', '#/workbench'); } catch (e) {}
  }
  if (q) {
    if (q.get('step') && STEPS.some((s) => s.key === q.get('step'))) state.step = q.get('step');
    if (q.get('id')) state.recId = q.get('id');
  }
  render();
}

/* ============================ 渲染 ============================ */
function render() {
  /* 登录页一律整页渲染：即使 state.authed 为真、路由误指向 login，
     也不允许把登录表单嵌进应用外壳（否则会出现顶栏导航在、登录表单在主区的错乱画面） */
  if (!state.authed || state.route === 'login') {
    document.body.innerHTML = renderLogin();
    bind();
    return;
  }
  document.body.innerHTML = shellApp();
  const main = $('#main');
  main.innerHTML = ROUTES[state.route]();
  main.scrollTop = 0;
  /* 激活态：记录详情 (#/record) 归属「采集记录」 */
  const activeRoute = state.route === 'record' ? 'records' : state.route;
  $$('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.route === activeRoute));
  bind();
  renderModalLayer();
}

function toast(msg, iconName = 'check') {
  const wrap = $('.toast-wrap');
  if (!wrap) return;
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span class="ic">${icon(iconName, 17)}</span>${esc(msg)}`;
  wrap.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.3s'; setTimeout(() => t.remove(), 300); }, 2200);
}

/* ============================ 登录 ============================ */
function renderLogin() {
  return `<div class="login">
    <button class="skin-btn login-skin" data-act="toggle-skin" title="切换素色 / 毛玻璃皮肤">
      ${icon('layers', 16)}<span>${state.skin === 'glass' ? '毛玻璃' : '素色'}</span></button>
    <div class="login-center">
      <div class="login-brand">
        <div class="lb-logo"><span class="cn">中医智能诊疗</span><span class="en">TCM Suite</span></div>
        <div class="lb-title">
          <h1>四诊采集系统</h1>
          <p>面向中医望闻切问的标准数据采集工具 · 统一管理患者档案、四诊原始数据采集与采集报告输出</p>
        </div>
      </div>
      <form class="login-card card" onsubmit="return false">
        <h2>登录</h2>
        <div class="sub">请使用院内统一账号登录</div>
        <div class="field">
          <label>账号</label>
          <input class="input" id="lg-user" value="lwb@hospital" placeholder="请输入账号">
        </div>
        <div class="field">
          <label>密码</label>
          <input class="input" id="lg-pwd" type="password" value="123456" placeholder="请输入密码">
        </div>
        <div class="field">
          <label>院区</label>
          <select class="select"><option>总院 · 中医内科诊室</option><option>东院区 · 治未病中心</option><option>南院区 · 妇科诊室</option></select>
        </div>
        <div class="login-row">
          <label class="check"><input type="checkbox" checked><span class="box"></span><span>记住账号</span></label>
          <a href="#">忘记密码</a>
        </div>
        <button class="btn btn-primary btn-lg btn-block" data-act="login">登 录</button>
        <div class="login-tip">演示环境：账号密码已预填，直接点击登录即可进入。</div>
      </form>
      <div class="lb-modules">
        <span class="on">四诊采集</span><span>辅助诊断</span><span>名老中医传承</span>
        <span>适宜技术</span><span>预问诊</span><span>智能体管理</span><span>后台管理</span>
      </div>
      <div class="lb-foot">本系统仅负责四诊原始数据的采集、留存与输出，诊断与处方结论由对应系统承担。</div>
    </div>
  </div>
  <div class="toast-wrap"></div>`;
}

/* ============================ 外壳 ============================ */
const NAV = [
  { g: '采集', items: [['workbench', 'grid', '采集工作台', 3]] },
  { g: '数据', items: [
    ['patients', 'users', '患者管理'],
    ['collect', 'pulse', '四诊采集'],
    ['records', 'list', '采集记录'],
  ]},
  { g: '输出', items: [['report', 'report', '报告导出']] },
  { g: '配置', items: [['devices', 'device', '设备设置']] },
];

function shellLogin() { return renderLogin(); }

function shellApp() {
  return `<div class="app">
    <header class="topbar">
      <div class="brand"><span class="brand-cn">中医智能诊疗</span><span class="brand-en">TCM Suite</span></div>
      <span class="brand-mod">四诊采集</span>
      <div class="topbar-sep"></div>
      <div class="patient-chip">
        <span class="avatar">路</span>
        <span><b>路遥</b>　男 · 30岁</span>
      </div>
      <div class="spacer"></div>
      <div class="dev-strip">
        <span class="dev-pill"><span class="dot on"></span>TC-200</span>
        <span class="dev-pill"><span class="dot on"></span>PM-300</span>
        <span class="dev-pill"><span class="dot busy"></span>GS-100</span>
      </div>
      <div class="topbar-sep"></div>
      <button class="skin-btn" data-act="toggle-skin" title="切换素色 / 毛玻璃皮肤">
        ${icon('layers', 16)}<span>${state.skin === 'glass' ? '毛玻璃' : '素色'}</span></button>
      <div class="user">${icon('bell', 17)}<span class="avatar">李</span><span>李文彬 主任医师</span></div>
    </header>
    <div class="body">
      <nav class="nav">
        ${NAV.map((g) => `<div class="nav-group">
          <div class="nav-group-title">${g.g}</div>
          ${g.items.map(([r, ic, name, badge]) => `<div class="nav-item" data-act="nav-go" data-route="${r}"
            role="link" tabindex="0" title="${name}">
            ${icon(ic, 17)}<span>${name}</span>${badge ? `<span class="nav-badge">${badge}</span>` : ''}
          </div>`).join('')}
        </div>`).join('')}
        <div class="nav-foot">
          <div class="tree-item" data-act="logout">${icon('logout', 16)}<span>退出登录</span></div>
        </div>
      </nav>
      <main class="main" id="main"></main>
    </div>
  </div>
  <div class="toast-wrap"></div>
  <div id="modal-host"></div>`;
}

/* ============================ 屏幕：采集工作台 ============================ */
function renderWorkbench() {
  const stats = [
    { lb: '今日待采集', vl: 5, dl: '较昨日 +1', cls: 'up' },
    { lb: '今日已完成', vl: 8, dl: '完成率 61.5%', cls: 'up' },
    { lb: '采集合格率', vl: 94.2, unit: '%', dl: '近 7 日均值', cls: '' },
    { lb: '本月采集记录', vl: 126, dl: '较上月 +18', cls: 'up' },
  ];
  const todo = PATIENTS.length;
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">采集工作台</div>
      <div class="page-sub">2026-12-04 周五 · 总院 中医内科诊室</div>
      <div class="right">
        <button class="btn btn-plain" data-act="go" data-route="patients">${icon('plus', 16)}新建患者</button>
        <button class="btn btn-primary" data-act="go" data-route="collect">${icon('steth', 16)}开始四诊采集</button>
      </div>
    </div>

    <div class="grid g4" style="margin-bottom:16px">
      ${stats.map((s) => `<div class="card"><div class="stat">
        <div class="lb">${s.lb}</div>
        <div class="vl">${s.vl}${s.unit ? `<small>${s.unit}</small>` : ''}</div>
        <div class="dl ${s.cls}">${s.dl}</div>
      </div></div>`).join('')}
    </div>

    <div class="grid" style="grid-template-columns:1fr 320px">
      <div class="card flush">
        <div style="padding:16px 18px 12px;display:flex;align-items:center;gap:10px">
          <div class="card-title" style="margin:0">患者采集队列</div>
          <span class="tag brand">${PATIENTS.length} 人</span>
          <div style="margin-left:auto"><button class="btn btn-sm btn-plain" data-act="go" data-route="patients">全部患者</button></div>
        </div>
        <table class="table">
          <thead><tr><th>患者</th><th>科室</th><th>最近采集</th><th>累计次数</th><th>状态</th><th style="text-align:right">操作</th></tr></thead>
          <tbody>
          ${PATIENTS.slice(0, 5).map((p, i) => `<tr>
            <td><div class="pcell"><span class="avatar">${esc(p.name[0])}</span>
              <div><div class="nm">${p.name}</div><div class="mt">${p.sex} · ${p.age}岁 · ${p.id.slice(0, 6)}…${p.id.slice(-4)}</div></div></div></td>
            <td>${p.dept}</td>
            <td class="num">${p.last}</td>
            <td class="num">${p.count}</td>
            <td><span class="tag ${p.state === '已采集' ? 'ok' : 'muted'}">${p.state}</span></td>
            <td style="text-align:right"><div class="ops-cell">
              <button class="btn btn-sm btn-ghost" data-act="start-collect" data-i="${i}">开始采集</button>
              <button class="btn btn-sm btn-plain" data-act="view-records" data-i="${i}">记录</button>
            </div></td>
          </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <div class="col" style="gap:16px">
        <div class="card">
          <div class="card-title">设备状态<span class="right"><span class="tag ok">实时</span></span></div>
          ${DEVICES.slice(0, 4).map((d) => `<div class="row" style="padding:7px 0">
            <span class="dot ${d.status}"></span>
            <span style="font-size:var(--fs-sm)">${d.name}</span>
            <span class="tiny muted" style="margin-left:auto">${d.status === 'on' ? '在线' : d.status === 'busy' ? '采集中' : '离线'}</span>
          </div>`).join('')}
          <div class="sep"></div>
          <button class="btn btn-plain btn-sm btn-block" data-act="go" data-route="devices">设备设置</button>
        </div>

        <div class="card">
          <div class="card-title">采集质控 · 近 7 日</div>
          ${[['图像采集合格率', 92, 'var(--success-500)'], ['脉波信噪比达标', 88, 'var(--brand-500)'], ['传感器数据完整', 96, 'var(--success-500)']].map(([n, v, c]) => `
            <div style="margin-bottom:12px">
              <div class="progress-lb"><span>${n}</span><b>${v}%</b></div>
              <div class="progress"><i style="width:${v}%;background:${c}"></i></div>
            </div>`).join('')}
          <div class="tiny muted">不合格数据在采集现场拦截，不进入诊后环节。</div>
        </div>

        <div class="card">
          <div class="card-title">快捷入口</div>
          <div class="col" style="gap:8px">
            <button class="btn btn-plain btn-block" data-act="go" data-route="patients">${icon('users', 16)}患者管理</button>
            <button class="btn btn-plain btn-block" data-act="go" data-route="records">${icon('list', 16)}采集记录</button>
            <button class="btn btn-plain btn-block" data-act="go" data-route="report">${icon('report', 16)}报告导出</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================ 屏幕：患者管理 ============================ */
function bmiCell(p) {
  const h = parseFloat(p.ht), w = parseFloat(p.wt);
  if (!h || !w) return '<span class="tiny muted">未采集</span>';
  const bmi = (w / ((h / 100) ** 2)).toFixed(1);
  const lab = bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '偏胖' : '肥胖';
  return `<span class="tag ${lab === '正常' ? 'ok' : 'warn'}" title="BMI">${bmi}</span>
    <span class="tiny muted" style="margin-left:5px">${lab}</span>`;
}

function renderPatients() {
  const f = state.filter;
  const list = PATIENTS.filter((p) => {
    const q = f.q.trim();
    const okQ = !q || p.name.includes(q) || p.id.includes(q) || p.phone.includes(q);
    const okSex = !f.sex || p.sex === f.sex;
    const okSt = !f.state || p.state === f.state;
    const okDept = !f.dept || p.dept === f.dept;
    return okQ && okSex && okSt && okDept;
  });
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">患者管理</div>
      <div class="page-sub">共 ${PATIENTS.length} 位患者 · 本页显示 ${list.length} 条</div>
      <div class="right">
        <button class="btn btn-plain" data-act="export-patients">${icon('download', 16)}导出名册</button>
        <button class="btn btn-primary" data-act="new-patient">${icon('plus', 16)}新建患者</button>
      </div>
    </div>

    <div class="filters">
      <div class="search-box">${icon('search', 15)}<input id="f-q" placeholder="搜索姓名 / 身份证号 / 手机号" value="${esc(f.q)}"></div>
      <select class="select" id="f-sex"><option value="">全部性别</option><option ${f.sex === '男' ? 'selected' : ''}>男</option><option ${f.sex === '女' ? 'selected' : ''}>女</option></select>
      <select class="select" id="f-state"><option value="">全部状态</option><option ${f.state === '已建档' ? 'selected' : ''}>已建档</option><option ${f.state === '已采集' ? 'selected' : ''}>已采集</option></select>
      <select class="select" id="f-dept"><option value="">全部科室</option>${['中医内科','治未病中心','妇科','心内科'].map((d) => `<option ${f.dept === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
      <button class="btn btn-plain" data-act="reset-filter">重置</button>
    </div>

    <div class="card flush">
      <table class="table">
        <thead><tr>
          <th>患者</th><th>性别 / 年龄</th><th>身份证号</th><th>手机号</th><th>科室</th>
          <th>体格</th><th>建档时间</th><th>最近采集</th><th>次数</th><th>状态</th><th style="text-align:right">操作</th>
        </tr></thead>
        <tbody>
        ${list.length ? list.map((p, i) => `<tr>
          <td><div class="pcell"><span class="avatar">${esc(p.name[0])}</span><div><div class="nm">${p.name}</div><div class="mt">${p.ethnic} · ${p.job} · ${p.marr}</div></div></div></td>
          <td>${p.sex} · ${p.age}岁</td>
          <td class="num">${p.id}</td>
          <td class="num">${p.phone}</td>
          <td>${p.dept}</td>
          <td>${bmiCell(p)}</td>
          <td class="num">${p.created}</td>
          <td class="num">${p.last}</td>
          <td class="num">${p.count}</td>
          <td><span class="tag ${p.state === '已采集' ? 'ok' : 'muted'}">${p.state}</span></td>
          <td><div class="ops-cell">
            <button class="btn btn-sm btn-ghost" data-act="start-collect" data-i="${PATIENTS.indexOf(p)}">采集</button>
            <button class="btn btn-sm btn-plain" data-act="view-records" data-i="${PATIENTS.indexOf(p)}">记录</button>
            <button class="btn btn-sm btn-plain" data-act="edit-patient" data-i="${PATIENTS.indexOf(p)}" title="编辑">${icon('edit', 14)}</button>
            <button class="btn btn-sm btn-danger" data-act="del-patient" data-i="${PATIENTS.indexOf(p)}" title="删除">${icon('trash', 14)}</button>
          </div></td>
        </tr>`).join('') : '<tr><td colspan="11"><div class="empty-state">没有符合条件的患者</div></td></tr>'}
        </tbody>
      </table>
      <div class="pager">
        <span>共 ${list.length} 条</span>
        <span class="pg">${icon('chevR', 13)}</span>
        <span class="pg on">1</span>
        <span class="pg">2</span>
        <span class="pg">${icon('chevR', 13)}</span>
      </div>
    </div>
  </div>`;
}

/* ============================ 屏幕：四诊采集 ============================ */
function renderCollect() {
  const step = STEPS.find((s) => s.key === state.step) || STEPS[0];
  const idx = STEPS.indexOf(step);
  const dm = DIAG_META[step.diag];
  return `<div class="page">
    ${wizardBar()}
    <div class="page-head" style="margin-bottom:14px">
      <div class="page-title" style="font-size:var(--fs-h1)">${step.name}</div>
      <div class="page-sub">第 ${idx + 1} / ${STEPS.length} 项 · 患者 路遥（男 · 30岁）</div>
      <div class="right">
        <span class="tag ${dm.cls}">${dm.name}</span>
        ${state.done.has(step.key) ? '<span class="tag ok">已完成</span>' : '<span class="tag muted">未采集</span>'}
      </div>
    </div>

    <div class="capture">
      ${captureGuideCol(step)}
      ${captureMainCol(step)}
      ${captureOpsCol(step)}
    </div>

    <div class="action-bar">
      <button class="btn btn-plain" data-act="exit">退出采集</button>
      <button class="btn btn-success" data-act="finish">完成采集并保存</button>
    </div>
  </div>`;
}

function wizardBar() {
  let html = `<div class="wizard-bar">
    <div class="wizard-brand">
      <div class="cn">望闻切问</div>
      <div class="en"><span>wang</span><span>wen</span><span>qie</span><span>wen</span></div>
    </div>
    <div class="steps">`;
  const STEP_ICON = { face: 'face', tongue: 'tongue', sublingual: 'sub', breath: 'breath',
                      pulseL: 'pulse', pulseR: 'pulse', bp: 'bp', const: 'const' };
  STEPS.forEach((s, i) => {
    const done = state.done.has(s.key);
    html += `<div class="step ${done ? 'done' : ''} ${state.step === s.key ? 'active' : ''}" data-step="${s.key}">
      <div class="ic">${done ? icon('check', 19) : icon(STEP_ICON[s.key], 21)}</div>
      <div class="lb">${s.name}</div>
    </div>`;
    if (i < STEPS.length - 1) html += `<div class="step-sep"></div>`;
  });
  return html + `</div></div>`;
}

function captureGuideCol(step) {
  return `<div class="capture-col">
    <div class="card guide-card">
      <div class="card-title" style="justify-content:center">采集示意</div>
      <div class="guide-figure">${guideFigure(step.key)}</div>
      <ul class="guide-list"><li>${step.guide}</li><li>${step.guide2}</li></ul>
    </div>
  </div>`;
}

function captureMainCol(step) {
  if (step.kind === 'camera') return `<div class="capture-col capture-mid">${cameraPanel(step)}</div>`;
  if (step.kind === 'gas') return `<div class="capture-col capture-mid">${gasPanel()}</div>`;
  if (step.kind === 'pulse') return `<div class="capture-col capture-mid">${pulsePanel(step)}</div>`;
  if (step.kind === 'bp') return `<div class="capture-col capture-mid">${bpPanel()}</div>`;
  return `<div class="capture-col capture-mid">${surveyPanel()}</div>`;
}

function cameraPanel(step) {
  const on = state.camOn;
  const cap = state.captured[step.key];
  const ringCls = step.ring === 'face' ? 'face' : step.ring === 'tongue' ? 'tongue' : 'sublingual';
  const quality = step.qc;
  const vpBg = (typeof SHOT_PHOTO !== 'undefined' && SHOT_PHOTO[step.key]) || 'shot-face.jpg';
  return `<div class="card" style="flex:1;display:flex;flex-direction:column">
    <div class="viewport ${on || cap ? 'live' : ''}" id="viewport"${on || cap ? ` style="background-image:url(assets/img/${vpBg});background-size:cover;background-position:center"` : ''}>
      ${on || cap ? `<div class="vp-scrim"></div><div class="vp-ring ${ringCls}"></div>${step.key === 'tongue' ? '<div class="vp-scan"></div>' : ''}
      <div class="vp-hint">${on ? '摄像头已开启 · 请按引导轮廓就位' : '已采集 · 10:53 · TC-200'}</div>` : ''}
      ${!on && !cap ? `<div style="text-align:center;color:var(--text-4)">
        <div style="opacity:.5;margin-bottom:10px">${icon('camera', 46)}</div>
        <div style="font-size:var(--fs-sm)">点击右侧「开启摄像头」开始采集</div></div>` : ''}
    </div>
    <div class="quality">
      ${quality.map(([n, v, ok]) => `<div class="q-item ${ok ? '' : 'bad'}">
        <span>${n}</span><div class="q-bar"><i style="width:${v}%"></i></div>
        <span class="mono xx" style="color:${ok ? 'var(--success-text)' : 'var(--error-text)'}">${ok ? '合格' : (step.key === 'tongue' ? '偏斜' : '不足')}</span>
      </div>`).join('')}
    </div>
    ${cap && step.ai === 'tongue' ? tongueAiPanel() : ''}
    ${cap && step.ai === 'face' ? faceAiPanel() : ''}
    ${cap && step.ai === 'manual' ? manualJudgePanel() : ''}
  </div>`;
}

function manualJudgePanel() {
  const opts = TONGUE_OPTIONS['络脉'];
  const cur = state.subJudge.val;
  return `<div class="ai-panel" style="margin-top:14px">
    <div class="ai-head"><span class="ai-badge">医生判断</span><b style="font-size:var(--fs-body)">舌下脉络</b>
      <span class="tiny muted">本项不做自动分析，由医师看图判定</span>
      <button class="btn btn-sm btn-plain" style="margin-left:auto" data-act="recapture">重新拍摄</button>
    </div>
    <div class="opt-list" style="margin-top:4px">
      ${opts.map((o) => `<div class="opt-chip ${cur === o ? 'sel' : ''}" data-act="sub-judge" data-v="${esc(o)}">${o}</div>`).join('')}
    </div>
    <div class="ai-note">参考产品此处同样为人工判断；本平台不提供 AI 结论，避免用低置信度结果替医生下判断。</div>
  </div>`;
}

/* 舌形样图：同一套轮廓按形态参数缩放，便于医生横向比对 */
function tongueThumb(k) {
  const P = {
    '正常':   { w: 54, h: 70, teeth: 0, dots: 0, rough: 0, pale: 0 },
    '胖舌':   { w: 72, h: 74, teeth: 1, dots: 0, rough: 0, pale: 1 },
    '瘦舌':   { w: 38, h: 72, teeth: 0, dots: 0, rough: 0, pale: 0 },
    '老舌':   { w: 52, h: 68, teeth: 0, dots: 0, rough: 1, pale: 0 },
    '嫩舌':   { w: 58, h: 68, teeth: 0, dots: 0, rough: -1, pale: 1 },
    '肿胀舌': { w: 82, h: 80, teeth: 0, dots: 0, rough: 0, pale: 1 },
    '齿痕舌': { w: 68, h: 72, teeth: 2, dots: 0, rough: 0, pale: 1 },
    '点刺舌': { w: 52, h: 70, teeth: 0, dots: 9, rough: 0, pale: 0 },
  }[k] || { w: 54, h: 70, teeth: 0, dots: 0, rough: 0, pale: 0 };
  const cx = 60, cy = 62;
  const fill = P.pale ? '#D08A86' : '#C9706C';
  const half = P.w / 2;
  const teeth = Array.from({ length: P.teeth === 2 ? 10 : 0 }, (_, i) => {
    const y = cy - P.h / 2 + 10 + i * (P.h - 20) / 9;
    const dir = i % 2 ? 1 : -1;
    return `<circle cx="${cx + dir * half}" cy="${y.toFixed(1)}" r="3.4" fill="#EFE6DA"/>`;
  }).join('');
  const dots = Array.from({ length: P.dots }, (_, i) => {
    const a = (i / P.dots) * Math.PI * 2;
    return `<circle cx="${(cx + Math.cos(a) * half * 0.55).toFixed(1)}" cy="${(cy + Math.sin(a) * P.h * 0.3).toFixed(1)}" r="1.9" fill="#B4463F"/>`;
  }).join('');
  return `<svg viewBox="0 0 120 124">
    <path d="M${cx - half} ${cy}h${P.w}c0 ${P.h / 2} -${half * 0.55} ${P.h / 2} -${half} ${P.h / 2}s-${half * 0.55} 0 -${half} -${P.h / 2}z"
      fill="${fill}"/>
    <path d="M${cx - half} ${cy}h${P.w}" stroke="#A85653" stroke-width="1.4"/>
    ${P.rough > 0 ? '<path d="M' + (cx - half + 6) + ' ' + (cy + 8) + 'h' + (P.w - 12) + '" stroke="#9C4A47" stroke-width="1" stroke-dasharray="2 3"/>' : ''}
    ${P.rough < 0 ? '<ellipse cx="' + cx + '" cy="' + (cy + 8) + '" rx="' + (half - 6) + '" ry="4" fill="#DB918D" opacity=".7"/>' : ''}
    ${teeth}${dots}
  </svg>`;
}

function quantTable(q, cols) {
  const grp = {};
  q.rows.forEach((r) => { (grp[r.sp] = grp[r.sp] || []).push(r); });
  return `<div class="quant-wrap">
    <div class="card-title" style="margin-bottom:8px;font-size:var(--fs-body)">${q.title}
      <span class="sub">分区取样 · 结论可回溯到色值</span></div>
    <table class="table quant">
      <thead><tr><th>色彩空间</th><th>测量标准</th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
      <tbody>
        ${Object.keys(grp).map((sp) => grp[sp].map((r, i) => `<tr>
          ${i === 0 ? `<td rowspan="${grp[sp].length}" class="num"><b>${sp}</b></td>` : ''}
          <td class="num">${r.k}</td>
          ${r.v.map((x) => `<td class="num ${x === 0 ? 'muted' : ''}">${x === 0 ? '—' : x}</td>`).join('')}
        </tr>`).join('')).join('')}
        <tr class="quant-cls"><td colspan="2"><b>颜色类别</b></td>
          ${q.cls.map((c) => `<td>${c}</td>`).join('')}</tr>
      </tbody>
    </table>
    <div class="tiny muted" style="margin-top:8px;line-height:1.7">
      取值为采集时的原始测量值，「—」表示该分区被苔覆盖或无有效取样点。
      参考系统把每个色值结论背后的分区取值摊开给医生核对，我方沿用这一做法，
      但<b>不据此自动生成证型</b>。</div>
  </div>`;
}

function aiRows(list, kind) {
  return list.map((r) => {
    const fixed = state[kind].fix[r.dim];
    const val = fixed || r.val;
    const conf = fixed ? 100 : r.conf;
    const lvl = conf >= 88 ? 'hi' : conf >= 70 ? 'mid' : 'lo';
    return `<div class="ai-row">
      <div class="ai-row-top">
        <span class="ai-dim">${r.dim}</span><span class="ai-val">${esc(val)}</span>
        <span class="ai-conf">${conf}%</span>
        ${fixed ? '<span class="tag ok" style="margin-left:6px">医生已确认</span>'
                 : `<span class="ai-fix" data-act="fix-${kind}" data-dim="${r.dim}">医生修正</span>`}
      </div>
      <div class="conf-bar"><i class="${lvl}" style="width:${conf}%"></i></div>
      <div class="ai-note">${fixed ? '医生修正结果' : r.note}</div>
    </div>`;
  }).join('');
}

function mosaicRow(kind, extra) {
  const on = state[kind].mosaic;
  return `<div class="mosaic-row">
    <div><b>马赛克处理</b><span class="tiny muted" style="margin-left:8px">打码后仍可看形态，但不可还原个人面部/舌面细节</span></div>
    <div class="row" style="gap:8px;margin-left:auto">
      <span class="tag ${on ? 'ok' : 'muted'}">${on ? '已打码' : '未打码'}</span>
      <button class="btn btn-sm ${on ? 'btn-plain' : 'btn-ghost'}" data-act="mosaic" data-k="${kind}">${on ? '取消打码' : '应用打码'}</button>
      ${extra || ''}
    </div>
  </div>`;
}

function tongueAiPanel() {
  const cropped = state.tongue.crop;
  return `<div class="ai-panel" style="margin-top:14px">
    <div class="ai-head"><span class="ai-badge">AI 识别</span><b style="font-size:var(--fs-body)">舌象分析</b>
      <span class="tiny muted">舌诊仪 TC-200 · 2026-12-04 10:53</span>
      <button class="btn btn-sm btn-plain" style="margin-left:auto" data-act="recapture">重新拍摄</button>
    </div>
    <div class="row" style="gap:8px;margin-bottom:10px">
      <button class="btn btn-sm ${cropped ? 'btn-plain' : 'btn-ghost'}" data-act="tongue-crop" ${cropped ? 'disabled' : ''}>
        ${cropped ? '✓ 已自动裁剪' : '① 自动裁剪'}</button>
      <button class="btn btn-sm ${cropped && !state.tongue.ai ? 'btn-ghost' : 'btn-plain'}" data-act="tongue-analyze" ${cropped && !state.tongue.ai ? '' : 'disabled'}>
        ${state.tongue.ai ? '✓ 已自动分析' : '② 自动分析'}</button>
      <span class="tiny muted">${cropped ? (state.tongue.ai ? '分析完成，可逐项修正' : '裁剪完成，请执行分析') : '未裁剪时无法分析'}</span>
    </div>
    ${state.tongue.ai ? mosaicRow('tongue', `<button class="btn btn-sm btn-plain" data-act="quant" data-k="tongue">舌色 / 苔色参数表</button>`) : ''}
    ${state.tongue.quant === 'tongue' ? quantTable(TONGUE_QUANT, QUANT_COLS) + quantTable(TAI_QUANT, QUANT_COLS) : ''}
    ${state.tongue.ai ? aiRows(TONGUE_AI, 'tongue') + '<div class="ai-note">AI 结论仅作参考，最终诊断由医师负责。</div>'
    : '<div class="empty-state" style="padding:14px">尚未分析 · 完成自动裁剪后再执行自动分析</div>'}
  </div>`;
}

function faceAiPanel() {
  return `<div class="ai-panel" style="margin-top:14px">
    <div class="ai-head"><span class="ai-badge">AI 识别</span><b style="font-size:var(--fs-body)">面象分析</b>
      <span class="tiny muted">舌诊仪 TC-200 · 2026-12-04 10:51</span>
      <button class="btn btn-sm btn-plain" style="margin-left:auto" data-act="recapture">重新拍摄</button>
    </div>
    ${mosaicRow('face', `<button class="btn btn-sm btn-plain" data-act="quant" data-k="face">面色 / 唇色参数表</button>`)}
    ${state.face.quant === 'face' ? quantTable(FACE_QUANT, FACE_QUANT_COLS) : ''}
    ${aiRows(FACE_AI, 'face')}
    <div class="ai-note">面诊 AI 只输出可观察的色与形，不做脏腑定位、不出证型。</div>
  </div>`;
}

function gasPanel() {
  const on = state.gasOn;
  return `<div class="card" style="flex:1">
    <div class="card-title">口气辨识 · 气体传感器 GS-100
      <span class="right"><span class="tag ${on ? 'brand' : 'muted'}">${on ? '采集中' : '待机'}</span></span>
    </div>
    <div class="gas-grid">
      ${GAS_CHANNELS.map((g, i) => `<div class="gas-item">
        <div class="gas-name">${g.name}<span>${g.unit}</span></div>
        <div class="gas-plot">${gasSvg(1000 + i * 37, 300, 80, g.key === 'co2' ? '505' : '0.0')}</div>
      </div>`).join('')}
    </div>
    <div class="sep"></div>
    <div class="tiny muted">五通道同步采样，单位各异（ppm / %LEL）。呼气一次约 3 秒，建议间隔 5 秒后重复采样以取均值。</div>
  </div>`;
}

const NOTICE_KEY = () => new Date().toISOString().slice(0, 10);
function noticeHidden(k) {
  try { return localStorage.getItem('tcm-notice-' + k) === NOTICE_KEY(); } catch (e) { return false; }
}
function hideNotice(k) {
  try { localStorage.setItem('tcm-notice-' + k, NOTICE_KEY()); } catch (e) {}
}

function pulsePanel(step) {
  const st = state.pulse[step.key];
  const r = PULSE_READINGS[step.key];
  const parts = [['寸部', 'cun'], ['关部', 'guan'], ['尺部', 'chi']];
  const checks = [
    ['桡骨定关', '取最强搏动点定寸关尺', st.align],
    ['腕带就位', '窗口正对取脉点 · 松紧可容一指', st.align],
    ['波形可见', '屏幕出现规律平稳波形', st.align],
  ];
  return `<div class="card" style="flex:1">
    <div class="card-title">脉诊 · ${step.side}
      <span class="right"><span class="tag ${st.ready ? 'ok' : st.p > 0 ? 'brand' : 'muted'}">${st.ready ? '采集完成' : st.p > 0 ? '加压中' : '待就位'}</span></span>
    </div>

    <div class="align-row">
      ${checks.map(([n, d, ok]) => `<div class="align-item ${ok ? 'ok' : ''}">
        <span class="ai-badge" style="background:${ok ? 'var(--success-50)' : 'var(--fill-3)'};color:${ok ? 'var(--success-text)' : 'var(--text-3)'}">${ok ? '✓' : '待确认'}</span>
        <div><div class="nm">${n}</div><div class="ds">${d}</div></div>
      </div>`).join('')}
    </div>
    ${!st.align && !noticeHidden('pulse-mark') ? `<div class="notice warn" style="margin-bottom:12px">
      <b>就位未确认</b>　请先完成定关与腕带固定。参考产品要求在腕部<b>用记号笔标记脉位</b>，
      避免腕带紧固时脉点位移 —— 这是压力式脉诊最大的系统误差来源。
      <a class="tiny" href="#" data-act="hide-notice" data-k="pulse-mark"
         style="float:right;color:var(--text-3);text-decoration:underline">今日不再显示</a></div>` : ''}

    <div class="wave-stack">
      ${parts.map(([nm, k], i) => `<div class="wave-item ${st.ready && st.out === k ? 'is-out' : ''}">
        <div class="wave-label"><div class="nm">${nm}</div><div class="vl"><b>${r[k]}</b> mmHg</div></div>
        <div class="wave-plot">${waveSvg({ seed: 700 + (step.key === 'pulseR' ? 500 : 0) + i * 61, min: '-8', max: '10', dim: !st.ready })}</div>
      </div>`).join('')}
    </div>
    <div class="sep"></div>
    <div class="row">
      ${st.align
        ? `<button class="btn ${st.p > 0 && !st.ready ? 'btn-plain' : 'btn-ghost'}" data-act="find-pulse" data-key="${step.key}">
             ${st.p > 0 && !st.ready ? '停止加压' : '开始加压'}</button>
           ${st.p > 0 && !st.ready ? `<button class="btn btn-danger" data-act="abort-pulse" data-key="${step.key}">紧急停止</button>` : ''}`
        : `<button class="btn btn-ghost" data-act="confirm-align" data-key="${step.key}">确认就位，进入加压</button>`}
      <span class="tiny muted">${st.p > 0 && !st.ready ? '加压中 · 采集结束将自动停止加压；异常时立即紧急停止' : st.ready ? '已获取寸关尺三部波形' : st.align ? '自动寻脉：渐进加压定位脉位' : '未确认就位前不开始加压'}</span>
      <div style="flex:1;max-width:250px;margin-left:auto">
        <div class="progress-lb"><span>寻脉压力</span><b>${st.p}%</b></div>
        <div class="progress"><i class="accent" style="width:${st.p}%"></i></div>
      </div>
    </div>
    ${st.ready ? `<div class="sep"></div>
      <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">详细参数
        <span class="sub">一条波形拆成 6 个可核对维度，医师逐项确认</span></div>
      <div class="pulse-attrs">
        ${PULSE_ATTRS.map((a) => `<div class="pa">
          <div class="k">${a.name}</div><div class="v">${a.val}</div></div>`).join('')}
      </div>
      <div class="sep"></div>
      <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">设为报告输出脉象
        <span class="sub">一份报告只印一条代表性波形</span></div>
      <div class="row wrap" style="gap:8px">
        ${parts.map(([nm, k]) => `<div class="opt-chip ${st.out === k ? 'sel' : ''}" data-act="set-pulse-out" data-key="${step.key}" data-v="${k}">
            ${nm}${st.out === k ? ' · 将输出' : ''}</div>`).join('')}
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn btn-sm btn-primary" data-act="open-pulse-tag" data-side="${step.side}">脉象分类标记（寸/关/尺/总体）</button>
        <span class="tiny muted">参考产品为人工打勾 28 脉；本平台由波形自动给出候选，医师确认。</span>
      </div>` : ''}
  </div>`;
}

function bpPanel() {
  const on = state.bpOn;
  const r = BP_READING;
  const rows = [['收缩压', 'sbp'], ['舒张压', 'dbp'], ['脉率', 'hr'], ['实时血压', 'live']];
  return `<div class="card" style="flex:1">
    <div class="card-title">血压脉率 · 电子血压计 BP-50
      <span class="right"><span class="tag ${on ? 'ok' : 'muted'}">${on ? '测量完成' : '待机'}</span></span>
    </div>
    <div class="readout-grid">
      ${rows.map(([lb, k]) => `<div class="readout">
        <div class="lb">${lb}</div><div class="num">${on ? r[k] : '—'}</div><div class="vl">mmHg</div>
      </div>`).join('')}
    </div>
    <div class="sep"></div>
    <div class="tiny muted">脉率取自脉诊仪实时波形，与血压计读数交叉校验；差值超过 8 次/分时在采集现场提示复测。</div>
  </div>`;
}

function surveyPanel() {
  const book = SURVEY_BOOKS.find((b) => b.k === state.survey.book) || SURVEY_BOOKS[0];
  const QS = book.qs;
  const q = QS[Math.min(state.survey.idx, QS.length - 1)];
  const ans = state.survey.ans[q.q];
  const answered = Object.keys(state.survey.ans).length;
  const pct = Math.round((answered / QS.length) * 100);
  return `<div class="card" style="flex:1;display:flex;flex-direction:column">
    <div class="card-title" style="margin-bottom:10px">体质辨识 · 题库分册
      <span class="sub">${book.full}</span></div>
    <div class="row wrap" style="gap:7px;margin-bottom:10px">
      ${SURVEY_BOOKS.map((b) => `<div class="opt-chip ${b.k === book.k ? 'sel' : ''}"
        data-act="survey-book" data-k="${b.k}">${b.name}</div>`).join('')}
    </div>
    <div class="tiny muted" style="margin-bottom:14px">${book.note}　共 ${QS.length} 题</div>
    <div class="progress-lb"><span>问卷进度</span><b>${pct}%</b></div>
    <div class="progress" style="margin-bottom:22px"><i style="width:${pct}%"></i></div>
    <div style="font-size:20px;font-weight:600;margin-bottom:24px">${q.q}</div>
    <div class="scale-opts">
      ${q.opts.map((o) => `<div class="scale-opt ${ans === o ? 'sel' : ''}" data-act="survey-ans" data-q="${esc(q.q)}" data-o="${esc(o)}">
        <div class="a">${esc(o.split('（')[0])}</div><div class="b">${esc(o.split('（')[1] ? o.split('（')[1].replace('）', '') : '')}</div>
      </div>`).join('')}
    </div>
    <div class="row" style="margin-top:auto;padding-top:22px;justify-content:center;gap:12px">
      <button class="btn btn-plain" data-act="survey-prev" ${state.survey.idx === 0 ? 'disabled' : ''}>上一题</button>
      <button class="btn btn-ghost" data-act="survey-next" ${state.survey.idx >= QS.length - 1 ? 'disabled' : ''}>下一题</button>
    </div>
    <div class="sep"></div>
    <div class="card-title" style="margin-bottom:10px">已答条目
      <span class="sub">${answered} / ${QS.length}</span></div>
    <div class="col" style="gap:7px">
      ${answered
        ? Object.entries(state.survey.ans).map(([qq, v]) => `<div class="row" style="gap:10px;align-items:flex-start">
            <span class="tiny" style="flex:1;color:var(--text-2)">${qq}</span><span class="tag">${v.split('（')[0]}</span></div>`).join('')
        : '<div class="empty-state" style="padding:16px">尚未作答</div>'}
    </div>
  </div>`;
}

function captureOpsCol(step) {
  const idx = STEPS.indexOf(step);
  const prev = STEPS[idx - 1], next = STEPS[idx + 1];
  const cap = state.captured[step.key];
  let main = '';
  if (step.kind === 'camera' && step.key === 'tongue') {
    const cropped = state.tongue.crop, analyzed = state.tongue.ai;
    main = `<button class="btn btn-ghost" data-act="toggle-cam">${state.camOn ? '关闭摄像头' : '开启摄像头'}</button>
      <div class="ops-sep"></div>
      <button class="btn ${cap ? 'btn-plain' : 'btn-primary'}" data-act="capture" ${cap ? 'disabled' : ''}>
        ${cap ? '已拍摄' : '拍摄舌象'}</button>
      <div class="ops-sep"></div>
      <button class="btn ${cap && !cropped ? 'btn-primary' : 'btn-plain'}" data-act="tongue-crop" ${cap && !cropped ? '' : 'disabled'}>
        ① 自动裁剪</button>
      <button class="btn ${cropped && !analyzed ? 'btn-primary' : 'btn-plain'}" data-act="tongue-analyze" ${cropped && !analyzed ? '' : 'disabled'}>
        ② 自动分析</button>`;
  } else if (step.kind === 'camera') {
    main = `<button class="btn btn-ghost" data-act="toggle-cam">${state.camOn ? '关闭摄像头' : '开启摄像头'}</button>
      <div class="ops-sep"></div><button class="btn btn-primary" data-act="capture">采集图像</button>`;
  } else if (step.kind === 'gas') {
    main = `<button class="btn btn-ghost" data-act="toggle-gas">${state.gasOn ? '关闭传感器' : '开启传感器'}</button>
      <div class="ops-sep"></div><button class="btn btn-primary" data-act="save-data">保存数据</button>`;
  } else if (step.kind === 'pulse') {
    const st = state.pulse[step.key];
    main = `<button class="btn btn-ghost" data-act="toggle-pulse-dev">关闭脉诊仪</button>
      <div class="ops-sep"></div>
      <button class="btn btn-primary" data-act="save-data" ${st.ready ? '' : 'disabled'}>保存数据</button>`;
  } else if (step.kind === 'bp') {
    main = `<button class="btn btn-ghost" data-act="toggle-bp">${state.bpOn ? '关闭血压计' : '开启血压计'}</button>
      <div class="ops-sep"></div><button class="btn btn-primary" data-act="save-data">保存数据</button>`;
  } else {
    main = `<button class="btn btn-primary" data-act="save-data">保存数据</button>`;
  }
  const gate = step.key === 'tongue'
    ? (state.tongue.crop && !state.tongue.ai ? '须先完成自动裁剪，才能分析' : !state.tongue.crop ? '拍摄 → 自动裁剪 → 自动分析，缺一步不进下一步' : '')
    : step.kind === 'pulse' && !state.pulse[step.key].ready ? '未完成采脉，不能保存该侧数据' : '';
  return `<div class="capture-col">
    <div class="card ops">
      ${main}
      <div class="ops-sep"></div>
      <button class="btn btn-plain" data-act="go-step" data-k="${prev ? prev.key : ''}" ${prev ? '' : 'disabled'}>上一项</button>
      <button class="btn btn-plain" data-act="go-step" data-k="${next ? next.key : ''}" ${next ? '' : 'disabled'}>下一项</button>
    </div>
    ${gate ? `<div class="tiny muted" style="text-align:center;line-height:1.65;padding:0 8px">${gate}</div>` : ''}
  </div>`;
}

/* ============================ 屏幕：采集记录 ============================ */
function renderRecords() {
  const f = state.recFilter;
  const list = RECORDS.filter((r) => {
    const q = f.q.trim();
    const okQ = !q || r.id.includes(q) || r.pid.includes(q);
    const okSt = !f.state || r.state === f.state;
    return okQ && okSt;
  });
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">采集记录</div>
      <div class="page-sub">共 ${RECORDS.length} 条记录 · 本页显示 ${list.length} 条</div>
      <div class="right"><button class="btn btn-plain" data-act="export-records">${icon('download', 16)}批量导出</button></div>
    </div>

    <div class="filters">
      <div class="search-box">${icon('search', 15)}<input id="r-q" placeholder="搜索记录号 / 患者姓名" value="${esc(f.q)}"></div>
      <select class="select" id="r-state"><option value="">全部状态</option>
        ${['已完成','进行中','已作废'].map((s) => `<option ${f.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <input class="input" type="date" style="width:150px" aria-label="开始日期">
      <span class="muted tiny">至</span>
      <input class="input" type="date" style="width:150px" aria-label="结束日期">
      <button class="btn btn-plain" data-act="reset-recfilter">重置</button>
    </div>

    <div class="card flush">
      <table class="table">
        <thead><tr>
          <th>记录号</th><th>患者</th><th>采集时间</th><th>四诊覆盖</th><th>项目完成</th>
          <th>采集医生</th><th>设备</th><th>状态</th><th style="text-align:right">操作</th>
        </tr></thead>
        <tbody>
        ${list.length ? list.map((r) => `<tr>
          <td class="num">${r.id}</td>
          <td><b>${r.pid}</b></td>
          <td class="num">${r.time}</td>
          <td><div class="mini-4">${['wang','wen','ask','qie'].map((d) => `<i class="${r.groups.includes(d) ? 'on-' + d : ''}"></i>`).join('')}
            <span class="tiny muted" style="margin-left:6px">${r.groups.map((d) => DIAG_META[d].name).join(' · ')}</span></div></td>
          <td><span class="${(r.done || []).length === STEPS.length ? '' : 'muted'}" style="font-family:var(--font-mono);font-size:var(--fs-xs)">${(r.done || []).length}/${STEPS.length} 项</span>
            ${(r.done || []).length < STEPS.length ? '<span class="tag warn" style="margin-left:6px">可续采</span>' : ''}</td>
          <td>${r.doctor}</td>
          <td class="tiny muted">${r.device}</td>
          <td><span class="tag ${r.state === '已完成' ? 'ok' : r.state === '进行中' ? 'brand' : 'muted'}">${r.state}</span></td>
          <td><div class="ops-cell">
            ${r.state === '进行中' ? `<button class="btn btn-sm btn-primary" data-act="resume-record" data-id="${r.id}">续采</button>` : ''}
            <button class="btn btn-sm btn-ghost" data-act="open-record" data-id="${r.id}">查看</button>
            <button class="btn btn-sm btn-plain" data-act="export-one" data-id="${r.id}">导出</button>
            <button class="btn btn-sm btn-danger" data-act="del-record" data-id="${r.id}" title="删除">${icon('trash', 14)}</button>
          </div></td>
        </tr>`).join('') : '<tr><td colspan="9"><div class="empty-state">没有符合条件的记录</div></td></tr>'}
        </tbody>
      </table>
      <div class="pager">
        <span>共 ${list.length} 条</span>
        <span class="pg on">1</span><span class="pg">2</span><span class="pg">3</span>
      </div>
    </div>
  </div>`;
}

/* ============================ 屏幕：记录详情 ============================ */
function renderRecordDetail() {
  const r = RECORDS.find((x) => x.id === state.recId) || RECORDS[0];
  const pulseSel = state.pulseTag.sel;
  const doneKeys = new Set(r.done || []);
  const missing = STEPS.filter((s) => !doneKeys.has(s.key));
  const isOpen = r.state === '进行中' && missing.length > 0;
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">采集记录详情</div>
      <div class="page-sub">${r.id} · ${r.pid} · ${r.time} · ${r.doctor}</div>
      <div class="right">
        <span class="tag ${r.state === '已完成' ? 'ok' : r.state === '进行中' ? 'brand' : 'muted'}">${r.state}</span>
        <button class="btn btn-plain" data-act="go" data-route="records">返回列表</button>
        <button class="btn btn-plain" data-act="print">${icon('print', 16)}打印</button>
        <button class="btn btn-primary" data-act="export-one" data-id="${r.id}">${icon('download', 16)}导出报告</button>
      </div>
    </div>

    ${isOpen ? `<div class="card" style="margin-bottom:16px;border-left:3px solid var(--warning-500)">
      <div class="card-title">本次采集未完成
        <span class="right"><span class="tag muted">已完成 ${doneKeys.size} / ${STEPS.length} 项</span></span></div>
      <div class="tiny muted" style="margin-bottom:12px;line-height:1.7">
        采集被中断（软件关闭 / 患者离开）。可直接从任一未完成模块继续，已采集数据保留，无需重新建档。</div>
      <div class="row wrap" style="gap:8px">
        ${missing.map((s) => `<button class="btn btn-sm btn-ghost" data-act="resume-step" data-id="${r.id}" data-step="${s.key}">
          ${icon({ face:'face', tongue:'tongue', sublingual:'sub', breath:'breath', pulseL:'pulse', pulseR:'pulse', bp:'bp', const:'const' }[s.key], 14)}续采 ${s.name}</button>`).join('')}
      </div>
    </div>` : ''}

    <div class="card" style="margin-bottom:16px">
      <div class="kv-grid">
        ${[['记录号', r.id], ['患者姓名', r.pid], ['性别 / 年龄', '男 · 30岁'], ['身份证号', '342201199002283218'],
           ['科室', '中医内科'], ['采集医生', r.doctor], ['采集设备', r.device],
           ['采集时长', '6 分 42 秒'], ['数据状态', r.state === '进行中' ? '本地已存 · 待续采' : '已上传']]
          .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
      </div>
      <div class="sep"></div>
      <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">采集项完成情况</div>
      <div class="row wrap" style="gap:6px">
        ${STEPS.map((s) => `<span class="tag ${doneKeys.has(s.key) ? 'ok' : 'muted'}">${doneKeys.has(s.key) ? '✓ ' : '○ '}${s.name}</span>`).join('')}
      </div>
    </div>

    <div class="rec-group">
      <div class="rec-head wang">${icon('face', 17)}<span class="t">望诊</span>
        <span class="right">面诊 / 舌诊 / 舌下脉络　·　3 项已采集</span></div>
      <div class="rec-body">
        <div class="shots">
          ${[['面诊', 11], ['舌诊', 12], ['舌下脉络', 13]].map(([n, s]) => `<div class="shot-box">
            ${shotImg(s)}<div class="shot-cap">${n}　·　10:48</div></div>`).join('')}
        </div>
        <div class="sep"></div>
        <div class="kv-grid">
          ${[['采集设备', '舌诊摄像单元 TC-200'], ['光源', '标准色温灯 D65'], ['分辨率', '1920 × 1080'],
             ['采集质控', '光线合格 · 角度合格 · 距离偏斜'], ['舌象识别', '淡红 / 薄白苔 / 齿痕舌'],
             ['舌下脉络', '医师判断 · 迂曲紫暗（未经 AI）'], ['采集时间', '2026-12-04 10:48']]
            .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
        </div>
      </div>
    </div>

    <div class="rec-group">
      <div class="rec-head wen">${icon('breath', 17)}<span class="t">闻诊</span>
        <span class="right">口气辨识　·　5 通道　·　声诊未接入</span></div>
      <div class="rec-body">
        <div class="kv-grid" style="margin-bottom:14px">
          ${[['氨气', '0.03 ppm'], ['二氧化碳', '505 ppm'], ['甲烷', '< 0.01 %LEL'],
             ['硫化氢', '0.57 ppm'], ['酒精', '0.00 ppm'], ['采样时长', '3.2 秒']]
            .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
        </div>
        <div class="gas-grid">
          ${GAS_CHANNELS.map((g, i) => `<div class="gas-item">
            <div class="gas-name">${g.name}<span>${g.unit}</span></div>
            <div class="gas-plot">${gasSvg(1000 + i * 37, 300, 80, g.key === 'co2' ? '505' : '0.0')}</div>
          </div>`).join('')}
        </div>
        <div class="notice info" style="margin-top:14px">
          本模块采集的是<b>口气气体</b>（5 通道传感器），不含声诊。声诊属闻诊的另一分支，
          需专用拾音设备，本平台暂未接入；若后续接入，仅采集音频并做录音告知同意，
          声学辨证结论归辅助诊断系统。
        </div>
      </div>
    </div>

    <div class="rec-group">
      <div class="rec-head ask">${icon('const', 17)}<span class="t">问诊</span>
        <span class="right">体质辨识量表　·　已答 10 / 60</span></div>
      <div class="rec-body">
        <div class="kv-grid">
          ${[['问卷版本', '中医体质量表 V2.0'], ['答题方式', '医师代填'], ['答题用时', '3 分 12 秒'],
             ['气虚倾向', '偏高'], ['痰湿倾向', '偏高'], ['结论', '痰湿质（倾向）']]
            .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
        </div>
        <div class="sep"></div>
        <div class="col" style="gap:7px">
          ${[['您容易出汗吗？', '有时（有些）'], ['您的饮食胃口如何？', '很少（有一点）'],
             ['您的大便情况如何？', '经常（相当）'], ['您是否感觉神疲乏力？', '有时（有些）'],
             ['您的情绪状态如何？', '很少（有一点）']]
            .map(([q, a]) => `<div class="row" style="gap:12px">
              <span class="tiny" style="flex:1;color:var(--text-2)">${q}</span><span class="tag">${a}</span></div>`).join('')}
        </div>
      </div>
    </div>

    <div class="rec-group">
      <div class="rec-head qie">${icon('pulse', 17)}<span class="t">切诊</span>
        <span class="right">脉诊左右手 / 血压脉率</span></div>
      <div class="rec-body">
        <div class="wave-stack">
          ${['左手', '右手'].map((side, si) => `<div>
            <div class="card-title" style="margin-bottom:8px">${side}
              <span class="right"><span class="tiny muted">寸 / 关 / 尺 压力读数</span></span></div>
            ${[['寸部', 'cun'], ['关部', 'guan'], ['尺部', 'chi']].map(([nm, k], i) => {
              const isOut = state.pulse[side === '左手' ? 'pulseL' : 'pulseR'].out === k;
              return `<div class="wave-item ${isOut ? 'is-out' : ''}" style="margin-bottom:8px">
              <div class="wave-label"><div class="nm">${nm}</div><div class="vl"><b>${PULSE_READINGS[side === '左手' ? 'pulseL' : 'pulseR'][k]}</b> mmHg</div></div>
              <div class="wave-plot">${waveSvg({ seed: 700 + si * 500 + i * 61, min: '-8', max: '10' })}</div>
              </div>`;
            }).join('')}
          </div>`).join('')}
        </div>
        <div class="tiny muted" style="margin-top:8px">
          高亮项为「设为报告输出脉象」的波形，报告只印这一条；其余保留原始数据供追溯。</div>
        <div class="sep"></div>
        <div class="card-title" style="margin-bottom:10px">脉象分类标记</div>
        <div class="kv-grid">
          ${[['寸部', (pulseSel.cun || []).join('、') || '未标记'],
             ['关部', (pulseSel.guan || []).join('、') || '未标记'],
             ['尺部', (pulseSel.chi || []).join('、') || '未标记'],
             ['总体印象', (pulseSel.all || []).join('、') || '未标记']]
            .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
        </div>
        <div class="sep"></div>
        <div class="kv-grid">
          ${[['收缩压', '118 mmHg'], ['舒张压', '76 mmHg'], ['脉率', '68 次/分'], ['实时血压', '118 mmHg']]
            .map(([k, v]) => `<div class="kv"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================ 屏幕：报告导出 ============================ */
function renderReport() {
  const ex = state.export;
  const r = RECORDS[0];
  const item = (k, label) => `<label class="check"><input type="checkbox" data-exp="items" data-k="${k}" ${ex.items[k] ? 'checked' : ''}><span class="box"></span><span>${label}</span></label>`;
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">报告导出</div>
      <div class="page-sub">${r.id} · ${r.pid} · ${r.time}</div>
      <div class="right">
        <button class="btn btn-plain" data-act="go" data-route="records">返回列表</button>
        <button class="btn btn-primary" data-act="do-export">${icon('download', 16)}导出${ex.fmt.toUpperCase()}</button>
      </div>
    </div>

    <div class="export-wrap">
      <div class="a4 report">
        <h1>中医四诊数据采集报告</h1>
        <div class="meta">报告时间：2026年12月04日 10:53　　记录号：${r.id}</div>
        <hr>
        <h2>患者信息</h2>
        <div class="kv">
          姓名：路遥<br>性别：男　　年龄：30岁<br>身份证号：342201199002283218<br>科室：中医内科
        </div>
        <hr>
        <h2>采集结果</h2>

        ${ex.items.face ? `<h3>面诊结果</h3><div class="fig"><div class="fig-cap">标准采集图像</div>
          <div class="shot">${shotImg(11)}</div></div>` : ''}
        ${ex.items.tongue ? `<h3>舌诊结果</h3><div class="fig"><div class="fig-cap">标准采集图像</div>
          <div class="shot">${shotImg(12)}</div></div>` : ''}
        ${ex.items.sub ? `<h3>舌下脉络结果</h3><div class="fig"><div class="fig-cap">标准采集图像</div>
          <div class="shot">${shotImg(13)}</div></div>` : ''}

        ${ex.items.breath ? `<h3>口气辨识结果</h3>
          ${GAS_CHANNELS.map((g, i) => `<div class="fig">
            <div class="fig-cap">${g.name}(${g.unit})波形图</div>
            <div class="wavebox">${gasSvg(1000 + i * 37, 400, 110, g.key === 'co2' ? '505' : '0.0')}</div>
          </div>`).join('')}` : ''}

        ${ex.items.pulse ? ['左手', '右手'].map((side, si) => {
          const k = side === '左手' ? 'pulseL' : 'pulseR';
          const outKey = state.pulse[k].out;
          const nm = { cun: '寸部', guan: '关部', chi: '尺部' }[outKey];
          const i = { cun: 0, guan: 1, chi: 2 }[outKey];
          return `<h3>脉诊-${side}（输出：${nm}）</h3>
            <div class="fig">
              <div class="fig-cap">${nm}脉搏波形（mmHg）　·　医师选定为代表波形</div>
              <div class="wavebox">${waveSvg({ seed: 700 + si * 500 + i * 61, w: 400, h: 110, min: '-8', max: '10' })}</div>
            </div>
            <div class="kv" style="font-size:var(--fs-xs);color:var(--text-4)">
              ${['cun', 'guan', 'chi'].filter((x) => x !== outKey).map((x) => `${({ cun: '寸部', guan: '关部', chi: '尺部' })[x]} ${PULSE_READINGS[k][x]} mmHg`).join('　')}
              　·　其余波形存于原始数据，可按需调阅</div>`;
        }).join('') : ''}

        ${ex.items.tag ? `<h3>脉象分类标记</h3><div class="kv">
          寸部：缓脉<br>关部：弱脉、缓脉<br>尺部：弱脉<br>总体印象：脾气虚证倾向</div>` : ''}

        ${ex.items.bp ? `<h3>血压脉率</h3><div class="kv">收缩压 118 mmHg　舒张压 76 mmHg　脉率 68 次/分</div>` : ''}

        ${ex.items.const ? `<h3>体质辨识</h3><div class="kv">已答 10 / 60 题　·　痰湿质（倾向）</div>` : ''}

        <hr>
        <div class="kv" style="font-size:var(--fs-xs);color:var(--text-4)">
          本报告由中医四诊采集系统自动生成，仅包含设备采集的原始四诊数据，不含诊断结论与处方。
        </div>
      </div>

      <div class="card">
        <div class="card-title">导出设置</div>

        <div class="opt-group">
          <div class="h">报告模板</div>
          <div class="opts">
            <div class="opt-chip ${ex.tpl === 'standard' ? 'sel' : ''}" data-act="exp-tpl" data-k="standard">标准采集报告</div>
            <div class="opt-chip ${ex.tpl === 'brief' ? 'sel' : ''}" data-act="exp-tpl" data-k="brief">简版（仅图像）</div>
            <div class="opt-chip ${ex.tpl === 'data' ? 'sel' : ''}" data-act="exp-tpl" data-k="data">数据附表</div>
          </div>
        </div>

        <div class="opt-group">
          <div class="h">包含内容</div>
          <div class="col" style="gap:9px">
            ${item('face', '面诊图像')}${item('tongue', '舌诊图像')}${item('sub', '舌下脉络图像')}
            ${item('breath', '口气辨识数据')}${item('pulse', '脉象波形')}${item('tag', '脉象分类标记')}
            ${item('bp', '血压脉率')}${item('const', '体质辨识结果')}
          </div>
        </div>

        <div class="opt-group">
          <div class="h">导出格式</div>
          <div class="opts">
            <div class="opt-chip ${ex.fmt === 'pdf' ? 'sel' : ''}" data-act="exp-fmt" data-k="pdf">PDF</div>
            <div class="opt-chip ${ex.fmt === 'png' ? 'sel' : ''}" data-act="exp-fmt" data-k="png">图片</div>
            <div class="opt-chip ${ex.fmt === 'word' ? 'sel' : ''}" data-act="exp-fmt" data-k="word">Word</div>
          </div>
        </div>

        <div class="opt-group">
          <div class="h">文件命名</div>
          <input class="input" value="路遥_四诊采集报告_20261204">
        </div>

        <div class="opt-group">
          <div class="h">导出范围</div>
          <div class="opts">
            <div class="opt-chip sel">当前记录</div>
            <div class="opt-chip">该患者全部</div>
            <div class="opt-chip">批量</div>
          </div>
        </div>

        <button class="btn btn-primary btn-block btn-lg" style="margin-top:16px" data-act="do-export">
          ${icon('download', 16)}导出${ex.fmt.toUpperCase()}</button>
        <div class="tiny muted" style="margin-top:10px;line-height:1.7">
          报告只输出采集数据，不含诊断与处方内容 —— 诊断结论由辅助诊断系统出具，
          处方由门诊系统出具，避免产品线内功能重复。
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================ 屏幕：设备设置 ============================ */
function renderDevices() {
  const tabs = [
    ['ledger', '设备台账'],
    ['maint', '维护与点检'],
    ['check', '状态自检'],
    ['std', '采集标准与日志'],
  ];
  return `<div class="page">
    <div class="page-head">
      <div class="page-title">设备设置</div>
      <div class="page-sub">${DEVICES.length} 台采集设备 · 3 个诊室 · 实时心跳</div>
      <div class="right"><button class="btn btn-primary">${icon('plus', 16)}接入新设备</button></div>
    </div>
    <div class="tabs">
      ${tabs.map(([k, n]) => `<div class="tab ${state.devTab === k ? 'active' : ''}" data-act="dev-tab" data-k="${k}">${n}</div>`).join('')}
    </div>
    ${state.devTab === 'ledger' ? devLedger() : ''}
    ${state.devTab === 'maint' ? devMaint() : ''}
    ${state.devTab === 'check' ? devCheck() : ''}
    ${state.devTab === 'std' ? devStd() : ''}
  </div>`;
}

function devLedger() {
  return `<div class="card flush">
    <table class="table">
      <thead><tr><th>设备名称</th><th>类型</th><th>位置</th><th>状态</th><th>今日采集</th><th>心跳</th><th>固件</th><th>上次消毒</th><th style="text-align:right">操作</th></tr></thead>
      <tbody>
        ${DEVICES.map((d, i) => `<tr>
          <td><b>${d.name}</b><div class="tiny muted mono">${d.sn}</div></td>
          <td>${d.type}</td><td>${d.room}</td>
          <td><span class="row" style="gap:6px"><span class="dot ${d.status}"></span>
            <span class="tiny">${d.status === 'on' ? '在线' : d.status === 'busy' ? '采集中' : '离线'}</span></span></td>
          <td class="num">${d.today}</td><td class="num">${d.hb}</td>
          <td><span class="tag ${d.fw === 'v2.2.9' ? 'warn' : 'muted'}">${d.fw}</span></td>
          <td class="num tiny">${d.disinfected}</td>
          <td><div class="ops-cell">
            <button class="btn btn-sm btn-plain" data-act="disinfect" data-i="${i}">消毒打卡</button>
          </div></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="pager"><span>共 ${DEVICES.length} 台</span></div>
  </div>`;
}

function devMaint() {
  const pending = state.maint.filter((m) => !m.ok);
  return `<div class="grid" style="grid-template-columns:1fr 380px">
    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-title">日常点检清单
          <span class="right">
            <span class="tag ${pending.length ? 'warn' : 'ok'}">${state.maint.length - pending.length} / ${state.maint.length} 项通过</span>
            <button class="btn btn-sm btn-plain" data-act="maint-all">全部通过</button>
          </span>
        </div>
        <div class="tiny muted" style="margin-bottom:12px;line-height:1.7">
          每班次开机后自查一次，依据厂商维护手册。不通过项当天报修，不得带病采集。</div>
        <div class="col" style="gap:2px">
          ${state.maint.map((m) => `<label class="chk-row ${m.ok ? 'ok' : ''}" data-act="maint-toggle" data-k="${m.k}">
            <span class="box">${m.ok ? icon('check', 13) : ''}</span>
            <div style="flex:1"><div class="nm">${m.name}</div><div class="ds">${m.desc}</div></div>
            <span class="tag ${m.ok ? 'ok' : 'warn'}">${m.ok ? '通过' : '待处理'}</span>
          </label>`).join('')}
        </div>
        ${pending.length ? `<div class="notice warn" style="margin-top:14px">
          <b>${pending.map((m) => m.name).join('、')}</b> 未通过。清洁镜头后重新点检；
          若仍不通过，该设备置为「离线」并转人工采集。</div>` : ''}
      </div>

      <div class="card">
        <div class="card-title">清洗消毒规范</div>
        <div class="col" style="gap:10px">
          ${[
            ['每次使用后', '干棉球蘸少量医用酒精并<b>捏干</b>后擦拭采集口；不可挤入内部、不可浸泡、不可用其他清洁剂。'],
            ['患者接触面', '腕带等接触面用中性洗涤剂或酒精擦拭，<b>必须断电</b>后操作；条件允许时用一次性纱布包裹患者手腕。'],
            ['执行时机', '按诊次触发：每完成一次采集记录后，对应设备进入待消毒状态；未打卡仅提示，不阻断保存。'],
          ].map(([k, v]) => `<div class="maint-line">
            <span class="tag brand">${k}</span>
            <div class="tx">${v}</div></div>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title">保养与禁忌</div>
        <div class="col" style="gap:10px">
          ${[
            ['存放', '通风、干燥、少尘环境；长期停用拔掉电源并用软布覆盖，复用前开机运行 5 分钟再采集。'],
            ['禁忌', '勿用力按压脉诊传感器（使用后放回台车收纳盒）；勿自行拆卸舌象相机；勿随意移动设备。'],
            ['软件', '采集主机禁装无关软件（厂商明确点名 WPS 与 360 系列），避免占用气路串口与相机驱动。'],
          ].map(([k, v]) => `<div class="maint-line"><span class="tag muted">${k}</span><div class="tx">${v}</div></div>`).join('')}
        </div>
        <div class="sep"></div>
        <div class="tiny muted" style="line-height:1.7">
          定期检查（每年）：显示数据准确性、连续漏电流，须由受训人员执行。
          <span class="tag" style="margin-left:4px">依据厂商维护手册 · 待确认</span></div>
      </div>
    </div>

    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-title">维护记录</div>
        <div class="col" style="gap:0">
          ${MAINT_LOG.map((l) => `<div class="log-line">
            <div class="tl mono">${l.time}</div>
            <div class="lc"><span class="tag ${l.type === '消毒' ? 'brand' : 'muted'}">${l.type}</span>
              <span class="tx">${l.what}</span></div>
            <div class="tiny muted">${l.who}</div>
          </div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-title">长期停用恢复</div>
        <div class="tiny muted" style="line-height:1.8">
          设备停用超过 7 天时，下次使用前需完成：开机预热 5 分钟 → 6 项日常点检 →
          脉诊气路保压测试 → 舌象白平衡校正。未完成则采集页提示「设备未就绪」。</div>
        <div class="sep"></div>
        <div class="row"><span class="dot off"></span><span class="tiny muted">TC200-2209-003 已停用 10 天，恢复流程未执行</span></div>
      </div>
    </div>
  </div>`;
}

function devCheck() {
  const cls = { ok: 'ok', warn: 'warn', na: 'muted' };
  const tx = { ok: '正常', warn: '需注意', na: '未开通' };
  return `<div class="grid" style="grid-template-columns:1fr 340px">
    <div class="card">
      <div class="card-title">系统状态自检
        <span class="right"><span class="tag muted">上次自检 2026-12-04 08:31</span>
          <button class="btn btn-sm btn-plain" data-act="self-check">重新自检</button></span>
      </div>
      <table class="table">
        <thead><tr><th>检查项</th><th>当前状态</th><th style="text-align:right">结论</th></tr></thead>
        <tbody>
          ${SELF_CHECK.map((s) => `<tr>
            <td><b>${s.name}</b></td>
            <td class="tiny" style="color:var(--text-2)">${s.val}</td>
            <td style="text-align:right"><span class="tag ${cls[s.state]}">${tx[s.state]}</span></td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="sep"></div>
      <div class="tiny muted" style="line-height:1.7">
        单机部署时「服务接口」显示「未开通」，与联网版的远程会诊、扫码取报告对应；
        该状态由运行时部署形态判定，不在界面上写死。</div>
    </div>
    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-title">一键自检会做什么</div>
        <div class="col" style="gap:9px">
          ${['读取软件版本与构建号', '检查本地数据库可写与剩余空间', '探测部署形态（单机 / 联网）',
             '读取三台采集设备心跳与固件版本', '读取脉诊气路压力与舌象光源色温',
             '列出未接入的选配模块'].map((t) => `<div class="row" style="gap:8px">
            <span class="ic" style="color:var(--brand-500)">${icon('check', 14)}</span>
            <span class="tiny" style="color:var(--text-2)">${t}</span></div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-title">选配模块</div>
        <div class="row" style="gap:8px;margin-bottom:8px">
          <span class="tag muted">声诊（闻诊·声音采集）</span><span class="tag">未接入</span>
        </div>
        <div class="tiny muted" style="line-height:1.8">
          参考产品以专用声音采集设备做声学分析，与口气气体传感器是两种采集原理。
          本平台当前只有气体通道；接入声诊需补硬件、录音告知同意与音频存储策略。</div>
      </div>
    </div>
  </div>`;
}

function devStd() {
  return `<div class="grid" style="grid-template-columns:1fr 380px">
    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-title">采集标准配置</div>
        <div class="col" style="gap:14px">
          <div class="field"><label>寻脉压力阈值（mmHg）</label>
            <div class="row" style="gap:8px">
              <input class="input" value="浮 30"><input class="input" value="中 60"><input class="input" value="沉 90">
            </div>
            <div class="tiny muted" style="margin-top:6px">浮 / 中 / 沉三档由传感器压力判定，不依赖医生手感。</div>
          </div>
          <div class="field"><label>报告输出脉象</label>
            <div class="row wrap" style="gap:8px">
              <span class="tag brand">单条输出</span><span class="tag muted">寸关尺全印</span>
            </div>
            <div class="tiny muted" style="margin-top:6px">默认「单条输出」：采集时选定一条代表性波形进报告，其余留在原始数据。</div>
          </div>
          <div class="row wrap" style="gap:8px">
            <span class="tag brand">自动寻脉</span><span class="tag brand">自动采集</span>
            <span class="tag brand">脉象标签</span><span class="tag brand">就位确认</span>
            <span class="tag muted">色卡校正</span>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-title">数据标准化与上传队列</div>
        <div class="col" style="gap:8px">
          <div class="fx ok">✓ 面诊图像 · 6 张 · 已上传</div>
          <div class="fx ok">✓ 舌诊图像 · 2 张 · 已上传</div>
          <div class="fx warn">⚠ 脉象波形 · 右手寸部 · 信噪比偏低，待复采</div>
          <div class="fx">○ 口气数据 · 1 组 · 排队中</div>
        </div>
        <div class="sep"></div>
        <div class="tiny muted">不合格数据在采集现场拦截，不进入诊后环节。</div>
      </div>
    </div>
    <div class="col" style="gap:16px">
      <div class="card">
        <div class="card-title">设备日志</div>
        <div class="mono xx" style="color:var(--text-2);line-height:2">
          10:53:12&nbsp;&nbsp;GS-100 采样开始 · 5 通道<br>
          10:53:19&nbsp;&nbsp;PM-300 采集结束 · 自动停止加压<br>
          10:52:47&nbsp;&nbsp;TC-200 拍摄成功 · 舌诊<br>
          10:51:03&nbsp;&nbsp;TC-200 拍摄失败 · 角度偏斜<br>
          10:48:30&nbsp;&nbsp;PM-300 就位确认 · 桡骨定关<br>
          08:31:02&nbsp;&nbsp;系统自检完成 · 5 正常 / 1 注意 / 1 未开通
        </div>
      </div>
      <div class="card">
        <div class="card-title">报告取件</div>
        <div class="col" style="gap:8px">
          <label class="chk-row"><span class="box"></span><div style="flex:1">
            <div class="nm">生成扫码取件链接</div><div class="ds">仅联网版可用；单机部署时隐藏此项</div></div></label>
        </div>
        <div class="tiny muted" style="margin-top:10px;line-height:1.8">
          参考产品支持手机扫码查看电子报告。本平台的取件页依赖服务端，属部署能力而非本机功能，
          因此只做开关，不承诺离线可用。</div>
      </div>
    </div>
  </div>`;
}

/* ============================ 弹窗 ============================ */
function renderModal() {
  if (!state.modal) return '';
  const m = state.modal;
  if (m.type === 'pulse-tag') {
    const tab = state.pulseTag.tab;
    const sel = state.pulseTag.sel[tab] || [];
    return `<div class="mask" data-mask>
      <div class="modal">
        <div class="modal-head">
          <div class="t">${m.side}脉象分类标记（寸关尺与总体脉象）</div>
          <button class="x" data-act="close-modal">${icon('close', 18)}</button>
        </div>
        <div class="modal-body">
          <div class="tabs">
            ${PULSE_TABS.map((t) => `<div class="tab ${tab === t.key ? 'active' : ''}" data-act="pulse-tab" data-k="${t.key}">${t.name}</div>`).join('')}
          </div>
          <div class="grid" style="grid-template-columns:1fr 240px;gap:18px">
            <div class="pulse-groups">
              ${PULSE_GROUPS.map((g) => `<div class="pulse-group">
                <h4>${g.name}</h4>
                <div class="pulse-opts">
                  ${g.items.map((it) => `<label class="pulse-opt">
                    <input type="checkbox" data-pulse="${esc(it)}" ${sel.includes(it) ? 'checked' : ''}>
                    <span class="box"></span>${it}</label>`).join('')}
                </div>
              </div>`).join('')}
            </div>
            <div class="pulse-preview">
              <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">${PULSE_TABS.find((t) => t.key === tab).name}已选择脉象</div>
              ${sel.length ? `<div class="row">${sel.map((s) => `<span class="tag brand">${s}</span>`).join('')}</div>`
                : '<div class="empty">尚未选择</div>'}
              <div class="sep"></div>
              <div class="tiny muted" style="line-height:1.8">
                参考产品为人工逐项勾选。本平台在波形采集后由脉位 / 脉数 / 脉力 / 脉形 / 脉律特征自动生成候选，
                医师在此确认或修正。
              </div>
              ${m.auto ? `<div class="sep"></div>
                <div class="card-title" style="margin-bottom:8px;font-size:var(--fs-body)">AI 自动候选</div>
                <div class="row" style="gap:6px">${m.auto.map((s) => `<span class="tag warn">${s}</span>`).join('')}</div>` : ''}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <div class="left"><span class="tiny muted">已选 ${sel.length} 项</span></div>
          <button class="btn btn-plain" data-act="close-modal">取消</button>
          <button class="btn btn-primary" data-act="save-pulse-tag">确定</button>
        </div>
      </div>
    </div>`;
  }
  if (m.type === 'alert') {
    return `<div class="mask" data-mask>
      <div class="modal sm">
        <div class="modal-head" style="justify-content:center;border:none;padding-bottom:0"><div class="t">提示</div></div>
        <div class="modal-body">
          <div style="color:var(--success-600);margin-bottom:10px">${icon('check', 34)}</div>
          <div class="msg">${esc(m.msg)}</div>
          <button class="btn btn-primary" data-act="close-modal" style="min-width:150px">确认</button>
        </div>
      </div>
    </div>`;
  }
  if (m.type === 'fix-tongue' || m.type === 'fix-face') {
    const isTongue = m.type === 'fix-tongue';
    const kind = isTongue ? 'tongue' : 'face';
    const opts = isTongue ? (TONGUE_OPTIONS[m.dim] || []) : FACE_OPTIONS[m.dim] || [];
    const cur = state[kind].fix[m.dim];
    const useSamples = isTongue && m.dim === '舌形';
    return `<div class="mask" data-mask>
      <div class="modal ${useSamples ? 'lg' : 'sm'}">
        <div class="modal-head" style="justify-content:center;border:none;padding-bottom:0">
          <div class="t">修正「${m.dim}」</div></div>
        <div class="modal-body" style="padding-top:22px">
          ${useSamples
            ? `<div class="tiny muted" style="text-align:center;margin-bottom:12px">按样图对照选择 · 点选即写入本次结论</div>
               <div class="sample-grid">
                 ${TONGUE_SAMPLES.map((s) => `<div class="sample ${cur === s.k ? 'sel' : ''}"
                   data-act="apply-fix" data-dim="${m.dim}" data-v="${esc(s.k)}">
                   <div class="sample-fig">${tongueThumb(s.k)}</div>
                   <div class="sample-k">${s.k}</div><div class="sample-d">${s.d}</div>
                 </div>`).join('')}
               </div>`
            : `<div class="opt-list" style="justify-content:center">
                 ${opts.map((o) => `<div class="opt-chip ${cur === o ? 'sel' : ''}"
                   data-act="${isTongue ? 'apply-fix' : 'apply-fix-face'}" data-dim="${m.dim}" data-v="${esc(o)}">${o}</div>`).join('')}
               </div>`}
          <div class="row" style="justify-content:center;margin-top:22px;gap:12px">
            <button class="btn btn-plain" data-act="close-modal">取消</button>
            ${useSamples ? '' : '<button class="btn btn-primary" data-act="close-modal">确认</button>'}
          </div>
        </div>
      </div>
    </div>`;
  }
  if (m.type === 'patient-form') {
    const isNew = m.mode === 'new';
    const DEF = { name:'', sex:'男', age:'', id:'', phone:'', ethnic:'汉族', job:'', marr:'未婚',
      allergy:'无', history:'无', born:'', blood:'未知', ht:'', wt:'', bp:'', glu:'' };
    const p = { ...DEF, ...(m.patient || {}), ...state.draft };
    const DKEY = { '姓名':'name','年龄':'age','民族':'ethnic','电话':'phone','身份证号':'id',
      '职业':'job','身高 (cm)':'ht','体重 (kg)':'wt','血压 (mmHg)':'bp','空腹血糖 (mmol/L)':'glu' };
    const f = (l, v, req) => `<div class="field"><label>${l}${req ? '<span class="req">*</span>' : ''}</label>
      <input class="input" data-d="${DKEY[l] || ''}" value="${esc(String(v ?? ''))}" placeholder="请输入${l.replace(/\s*\(.*\)/, '')}"></div>`;
    const tab = m.tab || 'base';
    const TABS = [{ k:'base', n:'基本信息' }, { k:'hx', n:'既往病史' }, { k:'body', n:'体格指标' }];
    const hx = m.hx || [];
    let body = '';
    if (tab === 'base') {
      body = `<div class="grid g2" style="gap:14px">
            ${f('姓名', p.name, 1)}${f('年龄', p.age, 1)}
            <div class="field"><label>性别<span class="req">*</span></label>
              <select class="select" data-d="sex"><option ${p.sex === '男' ? 'selected' : ''}>男</option><option ${p.sex === '女' ? 'selected' : ''}>女</option></select></div>
            ${f('民族', p.ethnic)}${f('电话', p.phone, 1)}${f('身份证号', p.id, 1)}${f('职业', p.job)}
            <div class="field"><label>婚姻状况</label>
              <select class="select" data-d="marr">${['未婚','已婚','离异','丧偶'].map((x) => `<option ${p.marr === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
            <div class="field"><label>出生日期</label><input class="input" type="date" data-d="born" value="${esc(p.born || '')}"></div>
            <div class="field"><label>血型</label>
              <select class="select" data-d="blood">${['A','B','O','AB','未知'].map((x) => `<option ${p.blood === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
            <div class="field"><label>科室</label>
              <select class="select" data-d="dept">${['中医内科','治未病中心','妇科','心内科'].map((x) => `<option ${p.dept === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
            <div class="field"><label>门诊号 / 住院号</label><input class="input" placeholder="选填"></div>
          </div>`;
    } else if (tab === 'hx') {
      body = `<div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">既往病史 · 慢病清单
            <span class="sub">可多选，结构化记录便于随访统计</span></div>
          <div class="row wrap" style="gap:7px">
            ${CHRONIC_LIST.map((x) => `<div class="opt-chip ${hx.includes(x) ? 'sel' : ''}"
              data-act="hx-toggle" data-v="${esc(x)}">${x}</div>`).join('')}
            <div class="opt-chip ${hx.includes('其他') ? 'sel' : ''}" data-act="hx-toggle" data-v="其他">其他</div>
          </div>
          <div class="sep"></div>
          <div class="grid g2" style="gap:14px">
            <div class="field"><label>过敏史</label><textarea class="input" rows="2" data-d="allergy">${esc(p.allergy)}</textarea></div>
            <div class="field"><label>既往病史补充</label><textarea class="input" rows="2" data-d="history">${esc(p.history)}</textarea></div>
            <div class="field"><label>家族遗传史</label><textarea class="input" rows="2" placeholder="如：父亲高血压"></textarea></div>
            <div class="field"><label>重大手术与外伤史</label><textarea class="input" rows="2" placeholder="如：无"></textarea></div>
          </div>`;
    } else {
      const h = parseFloat(p.ht), w = parseFloat(p.wt);
      const bmi = (h && w) ? (w / ((h / 100) ** 2)).toFixed(1) : null;
      const lab = bmi == null ? null : bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '偏胖' : '肥胖';
      body = `<div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">体格与基础指标
            <span class="sub">建档时先问一遍，可由设备回填</span></div>
          <div class="grid g2" style="gap:14px">
            ${f('身高 (cm)', p.ht)}${f('体重 (kg)', p.wt)}
            <div class="field"><label>血压 (mmHg)</label><input class="input" value="${esc(p.bp || '')}" placeholder="如 118/76"></div>
            <div class="field"><label>空腹血糖 (mmol/L)</label><input class="input" value="${esc(p.glu || '')}" placeholder="如 5.1"></div>
          </div>
          <div class="row" style="gap:8px;margin-top:12px">
            ${bmi
              ? `<span class="tag ${lab === '正常' ? 'ok' : 'warn'}">BMI ${bmi} · ${lab}</span>
                 <span class="tiny muted">按中国成人标准（18.5 / 24 / 28）判读</span>`
              : '<span class="tiny muted">填入身高体重后自动计算 BMI</span>'}
          </div>
          <div class="notice info" style="margin-top:14px">
            <b>体质辨识要用 BMI 做判别</b>，所以体格指标在建档阶段采集，比等采完血压再回填更省事。
            BMI 标签只是采集记录，<b>不构成诊断结论</b>——辨证归辅助诊断产品线。</div>`;
    }
    return `<div class="mask" data-mask>
      <div class="modal md">
        <div class="modal-head"><div class="t">${isNew ? '新建患者信息' : '编辑患者信息'}</div>
          <button class="x" data-act="close-modal">${icon('close', 18)}</button></div>
        <div class="modal-body">
          <div class="tabs" style="margin-bottom:16px">
            ${TABS.map((x) => `<div class="tab ${tab === x.k ? 'active' : ''}" data-act="pf-tab" data-k="${x.k}">${x.n}</div>`).join('')}
          </div>
          ${body}
          <div class="sep"></div>
          <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">本次采集模块
            <span class="sub">只采其中几项也可以，缺项记为「待续采」</span></div>
          <div class="row wrap" style="gap:8px">
            ${MODULE_SET.map((x) => `<div class="opt-chip ${(m.mods || DEFAULT_MODS).includes(x.k) ? 'sel' : ''}"
              data-act="mod-toggle" data-k="${x.k}">${x.name}</div>`).join('')}
          </div>
          <div class="sep"></div>
          <div class="card-title" style="margin-bottom:10px;font-size:var(--fs-body)">录入方式</div>
          <div class="row wrap" style="gap:8px">
            <div class="opt-chip" data-act="scan-entry">${icon('qr', 15)}微信扫码录入</div>
            <div class="opt-chip sel">直接开始采集</div>
          </div>
          <div class="tiny muted" style="margin-top:8px;line-height:1.7">
            扫码录入需联网版服务端；单机部署时该项置灰，改由医护手工录入。</div>
          <div class="tiny muted" style="margin-top:12px">注：带 * 号的为必填项</div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-plain" data-act="close-modal">取消</button>
          <button class="btn btn-primary" data-act="save-patient">保存并开始采集</button>
        </div>
      </div>
    </div>`;
  }
  if (m.type === 'confirm') {
    return `<div class="mask" data-mask>
      <div class="modal sm">
        <div class="modal-head" style="justify-content:center;border:none;padding-bottom:0"><div class="t">${esc(m.title)}</div></div>
        <div class="modal-body">
          <div class="msg">${esc(m.msg)}</div>
          <div class="row" style="justify-content:center;gap:12px">
            <button class="btn btn-plain" data-act="close-modal">取消</button>
            <button class="btn btn-primary" data-act="confirm-yes">确定</button>
          </div>
        </div>
      </div>
    </div>`;
  }
  return '';
}

/* ============================ 事件 ============================ */
function bind() {
  $$('.step').forEach((s) => s.addEventListener('click', () => {
    state.step = s.dataset.step; state.camOn = false; render();
  }));

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest && e.target.closest('[data-act="nav-go"]');
    if (!t) return;
    e.preventDefault();
    t.click();
  });

  document.addEventListener('input', (e) => {
    const t = e.target.closest && e.target.closest('[data-d]');
    if (!t || !t.dataset.d) return;
    state.draft[t.dataset.d] = t.value;
  });
  document.addEventListener('change', (e) => {
    const t = e.target.closest && e.target.closest('[data-d]');
    if (!t || !t.dataset.d) return;
    state.draft[t.dataset.d] = t.value;
  });

  document.body.onclick = (e) => {
    if (e.target.hasAttribute && e.target.hasAttribute('data-mask')) { closeModal(); return; }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const a = t.dataset.act;

    if (a === 'toggle-skin') {
      state.skin = state.skin === 'glass' ? 'plain' : 'glass';
      try { localStorage.setItem('tcm-skin', state.skin); } catch (e) {}
      applySkin();
      render();
      toast(state.skin === 'glass' ? '已切换到毛玻璃皮肤' : '已切换到素色皮肤', 'info');
      return;
    }
    if (a === 'login') {
      state.authed = true;
      try { localStorage.setItem('tcm-auth', '1'); } catch (e) {}
      if (location.hash !== '#/workbench') location.hash = '#/workbench';
      state.route = 'workbench';
      render();
      toast('登录成功');
      return;
    }
    if (a === 'logout') {
      state.authed = false;
      try { localStorage.removeItem('tcm-auth'); } catch (e) {}
      state.route = 'login';
      if (location.hash !== '#/login') location.hash = '#/login';
      render();
      return;
    }

    if (a === 'go') go(t.dataset.route);
    else if (a === 'nav-go') {
      const r = t.dataset.route;
      if (r === state.route) { toast('已在当前页面'); return; }
      /* 从采集页离开时保留步骤；从记录详情回导航先清掉记录上下文 */
      if (state.route === 'record') state.recId = null;
      go(r);
    }
    else if (a === 'go-step') { if (t.dataset.k) { state.step = t.dataset.k; state.camOn = false; render(); } }
    else if (a === 'exit') go('patients');
    else if (a === 'finish') { toast('采集完成，记录已保存'); go('records'); }

    else if (a === 'toggle-cam') { state.camOn = !state.camOn; render(); }
    else if (a === 'capture') {
      state.captured[state.step] = true; state.done.add(state.step);
      if (state.step === 'tongue') { state.tongue.ai = false; state.tongue.crop = false; state.tongue.fix = {}; }
      render(); openModal({ type: 'alert', msg: state.step === 'tongue'
        ? '拍摄成功 · 下一步「自动裁剪」' : '采集成功' });
    }
    else if (a === 'recapture') {
      state.tongue.ai = false; state.tongue.fix = {}; state.tongue.crop = false;
      state.captured[state.step] = false; state.done.delete(state.step); render();
    }
    else if (a === 'tongue-crop') { state.tongue.crop = true; render(); toast('已自动裁剪舌体区域'); }
    else if (a === 'tongue-analyze') { state.tongue.ai = true; render(); toast('舌象分析完成 · 4 个维度'); }
    else if (a === 'sub-judge') { state.subJudge.val = t.dataset.v; render(); }
    else if (a === 'fix-tongue') openModal({ type: 'fix-tongue', dim: t.dataset.dim });
    else if (a === 'fix-face') openModal({ type: 'fix-face', dim: t.dataset.dim });
    else if (a === 'apply-fix') { state.tongue.fix[t.dataset.dim] = t.dataset.v; closeModal(); render(); }
    else if (a === 'apply-fix-face') { state.face.fix[t.dataset.dim] = t.dataset.v; closeModal(); render(); }
    else if (a === 'mosaic') {
      const k = t.dataset.k; state[k].mosaic = !state[k].mosaic; render();
      toast(state[k].mosaic ? '已应用马赛克 · 不影响形态判读' : '已取消打码，恢复原图');
    }
    else if (a === 'quant') {
      const k = t.dataset.k; state[k].quant = state[k].quant === k ? '' : k; render();
    }
    else if (a === 'abort-pulse') {
      const st = state.pulse[t.dataset.key]; st.p = 0; st.ready = false; render();
      toast('已紧急停止加压 · 本次不作数', 'alert');
    }

    else if (a === 'toggle-gas') { state.gasOn = !state.gasOn; if (state.gasOn) state.done.add('breath'); render(); }
    else if (a === 'toggle-bp') { state.bpOn = !state.bpOn; if (state.bpOn) state.done.add('bp'); render(); }
    else if (a === 'save-data') { state.done.add(state.step); render(); toast('数据已保存'); }

    else if (a === 'hide-notice') {
      e.preventDefault();
      hideNotice(t.dataset.k);
      render();
      toast('今日不再提示该条提醒', 'info');
      return;
    }
    else if (a === 'confirm-align') { state.pulse[t.dataset.key].align = true; render(); toast('就位已确认 · 可开始加压'); }
    else if (a === 'find-pulse') {
      const k = t.dataset.key; const st = state.pulse[k];
      if (st.p > 0 && !st.ready) { st.ready = true; st.p = 100; state.done.add(k); render(); toast('采集完成 · 已自动停止加压'); }
      else if (!st.ready) animatePulse(k);
    }
    else if (a === 'set-pulse-out') { state.pulse[t.dataset.key].out = t.dataset.v; render(); toast('已设为报告输出脉象'); }
    else if (a === 'open-pulse-tag') {
      const side = t.dataset.side;
      state.pulseTag.tab = 'cun';
      state.pulseTag.sel = { cun: ['缓脉'], guan: ['弱脉', '缓脉'], chi: ['弱脉'], all: [] };
      openModal({ type: 'pulse-tag', side, auto: side === '右手' ? ['缓脉', '弱脉'] : ['沉脉'] });
    }
    else if (a === 'pulse-tab') { state.pulseTag.tab = t.dataset.k; render(); }
    else if (a === 'save-pulse-tag') { closeModal(); toast('脉象标记已保存'); }

    else if (a === 'survey-ans') { state.survey.ans[t.dataset.q] = t.dataset.o; render(); }
    else if (a === 'survey-prev') { if (state.survey.idx > 0) { state.survey.idx--; render(); } }
    else if (a === 'survey-next') {
      const QS = (SURVEY_BOOKS.find((b) => b.k === state.survey.book) || SURVEY_BOOKS[0]).qs;
      if (state.survey.idx < QS.length - 1) { state.survey.idx++; state.done.add('const'); render(); }
    }
    else if (a === 'survey-book') {
      const b = SURVEY_BOOKS.find((x) => x.k === t.dataset.k);
      if (!b) return;
      const cur = state.survey.ans;
      const keep = {};
      b.qs.forEach((q) => { if (cur[q.q]) keep[q.q] = cur[q.q]; });
      state.survey.book = b.k; state.survey.idx = 0; state.survey.ans = keep;
      render();
      toast(`已切换到「${b.name}」${Object.keys(keep).length < Object.keys(cur).length ? ' · 不属于本分册的作答已清空' : ''}`, 'info');
    }

    else if (a === 'new-patient') { state.draft = {}; openModal({ type: 'patient-form', mode: 'new', tab: 'base', hx: [] }); }
    else if (a === 'edit-patient') {
      const p = PATIENTS[+t.dataset.i];
      state.draft = { ...p };
      openModal({ type: 'patient-form', mode: 'edit', patient: p, tab: 'base', hx: p.hx || [] });
    }
    else if (a === 'pf-tab') { state.modal.tab = t.dataset.k; renderModalLayer(); }
    else if (a === 'hx-toggle') {
      const v = t.dataset.v;
      const cur = state.modal.hx || [];
      state.modal.hx = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      renderModalLayer();
    }
    else if (a === 'mod-toggle') {
      const k = t.dataset.k;
      const cur = state.mods || [...DEFAULT_MODS];
      state.mods = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      render();
    }
    else if (a === 'scan-entry') toast('扫码录入需联网版服务端，本机未开通', 'info');
    else if (a === 'save-patient') {
      const pick = state.mods || DEFAULT_MODS;
      if (!pick.length) { toast('至少勾选一个采集模块', 'alert'); return; }
      const m = state.modal || {};
      const src = m.patient || {};
      const dv = (k, fb) => (Object.prototype.hasOwnProperty.call(state.draft, k) ? state.draft[k] : (fb ?? ''));
      const name = String(dv('name', src.name)).trim();
      const phone = String(dv('phone', src.phone)).trim();
      if (!name) { toast('请填写姓名', 'alert'); return; }
      if (!phone) { toast('请填写联系电话', 'alert'); return; }
      if (!/^1\d{10}$/.test(phone)) { toast('手机号格式不正确（应为 11 位）', 'alert'); return; }
      /* 手机号唯一性：参考产品注意事项第 7 条「不同病人不能填同一手机号」 */
      const dup = PATIENTS.find((x) => x.phone === phone && x !== src);
      if (dup) {
        toast(`手机号 ${phone} 已分配给患者「${dup.name}」，不能重复使用`, 'alert');
        state.modal.tab = 'base'; renderModalLayer();
        return;
      }
      const hx = m.hx || [];
      const payload = {
        name, phone,
        age: dv('age'), sex: dv('sex','男'), id: dv('id'), ethnic: dv('ethnic','汉族'),
        job: dv('job'), marr: dv('marr','未婚'), born: dv('born'), blood: dv('blood','未知'),
        dept: dv('dept','中医内科'), allergy: dv('allergy','无'), history: dv('history','无'),
        ht: dv('ht'), wt: dv('wt'), bp: dv('bp'), glu: dv('glu'),
        hx,
      };
      if (m.mode === 'edit' && src) {
        Object.assign(src, payload);
      } else {
        const today = new Date().toISOString().slice(0, 10);
        PATIENTS.unshift({ ...payload, created: today, last: '—', count: 0, state: '已建档' });
      }
      closeModal();
      const firstStep = STEPS.find((s) => pick.includes(s.key) || (s.key.startsWith('pulse') && pick.includes('pulse')));
      state.done = new Set();
      if (firstStep) state.step = firstStep.key;
      go('collect');
      toast(`${m.mode === 'edit' ? '已保存修改' : '已建档'} · 本次采集 ${pick.length} 个模块`);
    }
    else if (a === 'del-patient') openModal({ type: 'confirm', title: '删除患者', msg: '删除后该患者的采集记录仍会保留，但不再关联患者档案。确认删除？', onConfirm: 'del-patient', arg: t.dataset.i });
    else if (a === 'export-patients') toast('患者名册已导出');
    else if (a === 'reset-filter') { state.filter = { q: '', sex: '', state: '', dept: '' }; render(); }
    else if (a === 'start-collect') { state.step = 'face'; state.done = new Set(); go('collect'); }
    else if (a === 'view-records') { state.recFilter = { q: PATIENTS[+t.dataset.i].name, state: '' }; go('records'); }

    else if (a === 'open-record') go('record', { id: t.dataset.id });
    else if (a === 'resume-record') {
      const rec = RECORDS.find((x) => x.id === t.dataset.id);
      const doneSet = new Set(rec ? rec.done : []);
      const first = STEPS.find((s) => !doneSet.has(s.key)) || STEPS[0];
      state.recId = t.dataset.id;
      state.done = doneSet;
      state.step = first.key;
      state.camOn = false;
      go('collect');
      toast(`继续采集 · 从「${first.name}」开始`);
    }
    else if (a === 'resume-step') {
      state.step = t.dataset.step;
      state.camOn = false;
      const rec = RECORDS.find((x) => x.id === t.dataset.id);
      state.done = new Set(rec ? rec.done : []);
      state.recId = t.dataset.id;
      go('collect');
      toast(`从「${STEPS.find((s) => s.key === t.dataset.step).name}」继续采集`);
    }
    else if (a === 'del-record') openModal({ type: 'confirm', title: '删除采集记录', msg: '删除后该记录及其原始采集数据将不可恢复。确认删除？', onConfirm: 'del-record', arg: t.dataset.id });
    else if (a === 'export-one') { state.recId = t.dataset.id; go('report'); }
    else if (a === 'export-records') toast('批量导出任务已创建');
    else if (a === 'reset-recfilter') { state.recFilter = { q: '', state: '' }; render(); }
    else if (a === 'do-export') toast(`报告已导出为 ${state.export.fmt.toUpperCase()}`, 'download');
    else if (a === 'print') {
      toast('已调起系统打印对话框 · 取消即视为未连接打印机', 'print');
    }
    else if (a === 'exp-tpl') { state.export.tpl = t.dataset.k; render(); }
    else if (a === 'exp-fmt') { state.export.fmt = t.dataset.k; render(); }

    else if (a === 'dev-tab') { state.devTab = t.dataset.k; render(); }
    else if (a === 'maint-toggle') {
      const m = state.maint.find((x) => x.k === t.dataset.k);
      if (m) m.ok = !m.ok; render();
    }
    else if (a === 'maint-all') { state.maint.forEach((m) => { m.ok = true; }); render(); toast('6 项点检已全部标记通过'); }
    else if (a === 'disinfect') toast('消毒已打卡 · 该设备进入可用状态');
    else if (a === 'self-check') toast('自检完成 · 5 项正常 / 1 项需注意 / 1 项未开通');

    else if (a === 'confirm-yes') {
      const m = state.modal;
      closeModal();
      if (m && m.onConfirm === 'del-patient') toast('患者已删除');
      if (m && m.onConfirm === 'del-record') toast('记录已删除');
    }
    else if (a === 'close-modal') closeModal();
  };

  document.body.onchange = (e) => {
    const cb = e.target.closest('[data-pulse]');
    if (cb) {
      const tab = state.pulseTag.tab;
      const arr = state.pulseTag.sel[tab] || (state.pulseTag.sel[tab] = []);
      const i = arr.indexOf(cb.dataset.pulse);
      if (cb.checked && i < 0) arr.push(cb.dataset.pulse);
      if (!cb.checked && i >= 0) arr.splice(i, 1);
      render();
    }
    const ex = e.target.closest('[data-exp="items"]');
    if (ex) { state.export.items[ex.dataset.k] = ex.checked; render(); }
    const sel = e.target.closest('#f-sex, #f-state, #f-dept');
    if (sel) {
      state.filter.sex = $('#f-sex').value; state.filter.state = $('#f-state').value; state.filter.dept = $('#f-dept').value;
      render();
    }
    const rs = e.target.closest('#r-state');
    if (rs) { state.recFilter.state = rs.value; render(); }
  };

  let searchTimer = null;
  document.body.oninput = (e) => {
    const id = e.target.id;
    if (id !== 'f-q' && id !== 'r-q') return;
    const val = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (id === 'f-q') state.filter.q = val; else state.recFilter.q = val;
      render();
      const el = document.getElementById(id);
      if (el) { el.focus(); el.setSelectionRange(val.length, val.length); }
    }, 220);
  };
}

function animatePulse(key) {
  const st = state.pulse[key];
  st.p = 4; render();
  const timer = setInterval(() => {
    st.p = Math.min(100, st.p + 4);
    const bar = $('.progress i.accent');
    if (bar) bar.style.width = st.p + '%';
    const lb = $('.progress-lb b');
    if (lb) lb.textContent = st.p + '%';
    if (st.p >= 100) {
      clearInterval(timer); st.ready = true; state.done.add(key); render();
      toast('寻脉完成 · 已获取寸关尺三部波形');
    }
  }, 90);
}

function openModal(m) { state.modal = m; renderModalLayer(); }
function applySkin() {
  if (state.skin === 'glass') document.documentElement.setAttribute('data-skin', 'glass');
  else document.documentElement.removeAttribute('data-skin');
}
function closeModal() { state.modal = null; renderModalLayer(); }
function renderModalLayer() {
  const host = $('#modal-host');
  if (host) host.innerHTML = renderModal();
}

/* ============================ 启动 ============================ */
document.addEventListener('DOMContentLoaded', () => {
  /* 皮肤：默认毛玻璃（用户指定方向），localStorage 可切回素色 */
  try {
    const saved = localStorage.getItem('tcm-skin');
    state.skin = saved === 'plain' ? 'plain' : 'glass';
  } catch (e) { state.skin = 'glass'; }
  applySkin();
  document.body.innerHTML = shellApp();
  window.addEventListener('hashchange', onHash);
  onHash();
});
