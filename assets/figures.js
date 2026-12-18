/* ============================================================
   采集示意图 v2 —— 摄影底图 + SVG 标注层
   ------------------------------------------------------------
   底图：实拍临床参考图（教学示意，非当前患者影像）
   标注层：品牌蓝虚线 = 采集靶区；细引线 + 白底标签 = 单点说明
   体例沿用医疗器械操作手册：
     · 底图负责「场景真实」，标注层负责「要点唯一」
     · 每张图 ≤2 处标注，且不重复下方要点列表的内容
     · 视图 320×232（与底图同比例，2 倍图导出，栏内显示 ≈268px）
   ============================================================ */

/* ---------- 标注零件 ---------- */

/* 白底小标签：CJK 按字号全宽，拉丁字符按 0.56 倍宽估算 */
const ovChip = (x, y, text, opt = {}) => {
  const fs = opt.fs || 11.5;
  const anchor = opt.anchor || 'start';
  const solid = !!opt.solid;
  const color = opt.color || '#333538';
  const w = [...text].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? fs : fs * 0.56), 0) + 14;
  const h = fs + 8;
  const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
  const fill = solid ? 'var(--brand-600)' : '#fff';
  const txt = solid ? '#fff' : color;
  return `<g>
    <rect x="${x0.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="${(h / 2).toFixed(1)}"
      fill="${fill}" fill-opacity="${solid ? 1 : 0.94}" stroke="rgba(15,23,42,${solid ? 0 : 0.12})"/>
    <text x="${(x0 + w / 2).toFixed(1)}" y="${(y + h / 2 + fs * 0.35).toFixed(1)}" font-size="${fs}"
      fill="${txt}" text-anchor="middle" font-family="var(--font-sans)">${text}</text></g>`;
};

/* 引线：白色描边打底，深灰实线，端点小圆点 */
const ovLead = (x1, y1, x2, y2) => `
  <path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="3.2" opacity=".5" fill="none"/>
  <path d="M${x1} ${y1}L${x2} ${y2}" stroke="#4B5563" stroke-width="1.1" fill="none"/>
  <circle cx="${x1}" cy="${y1}" r="2.2" fill="#fff" stroke="#4B5563" stroke-width="1"/>`;

/* 采集靶区：白色打底 + 品牌蓝虚线 */
const ovZone = (d) => `
  <path d="${d}" fill="none" stroke="#fff" stroke-width="3.6" opacity=".5"/>
  <path d="${d}" fill="none" stroke="var(--brand-500)" stroke-width="1.5" stroke-dasharray="6 4" stroke-linecap="round"/>`;

const ovEllipse = (cx, cy, rx, ry) =>
  `M${cx} ${cy}m-${rx} 0a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 -${rx * 2} 0`;

const ovRect = (x, y, w, h, rx = 6) =>
  `M${x + rx} ${y}h${w - rx * 2}a${rx} ${rx} 0 0 1 ${rx} ${rx}v${h - rx * 2}` +
  `a${rx} ${rx} 0 0 1 -${rx} ${rx}h${-(w - rx * 2)}a${rx} ${rx} 0 0 1 -${rx} -${rx}` +
  `v${-(h - rx * 2)}a${rx} ${rx} 0 0 1 ${rx} -${rx}z`;

/* 白描边小字（红字标注，直接压在照片上） */
const ovMark = (x, y, text, color = '#C0412F') =>
  `<text x="${x}" y="${y}" font-size="12" font-weight="700" fill="${color}" text-anchor="middle"
     font-family="var(--font-sans)" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"
     paint-order="stroke">${text}</text>`;

/* ============================================================
   1 · 面诊 —— 正面全脸，发际线以下为采集区
   ============================================================ */
const FIG_FACE = `
${ovZone(ovEllipse(155, 90, 58, 68))}
<path d="M104 46C126 20 186 20 208 46" fill="none" stroke="#fff" stroke-width="3.4" opacity=".5"/>
<path d="M104 46C126 20 186 20 208 46" fill="none" stroke="var(--brand-500)" stroke-width="1.4" stroke-dasharray="5 4"/>
${ovLead(206, 42, 240, 34)}
${ovChip(312, 22, '发际线以下', { anchor: 'end' })}`;

/* ============================================================
   2 · 舌诊 —— 舌体完整伸出、不过度
   ============================================================ */
const FIG_TONGUE = `
${ovZone(ovEllipse(157, 152, 48, 52))}
${ovLead(140, 196, 100, 198)}
${ovChip(14, 188, '舌体完整可见', { anchor: 'start' })}`;

/* ============================================================
   3 · 舌下脉络 —— 舌下静脉自舌根向舌尖走行
   ============================================================ */
const FIG_SUBLINGUAL = `
${ovZone(ovEllipse(158, 140, 44, 38))}
${ovLead(132, 140, 84, 136)}
${ovChip(14, 126, '舌下络脉', { anchor: 'start' })}`;

/* ============================================================
   4 · 口气辨识 —— 对准进气口匀速呼气
   ============================================================ */
const FIG_BREATH = `
${ovZone(ovEllipse(177, 86, 13, 13))}
<g stroke="var(--brand-500)" fill="none" stroke-linecap="round">
  <path d="M136 108c8-3 14-8 19-14" stroke-width="2.4" opacity=".92"/>
  <path d="M138 114c9-3 16-8 21-14" stroke-width="2" opacity=".6"/>
  <path d="M133 102c7-2 12-6 16-11" stroke-width="1.6" opacity=".38"/>
</g>
${ovLead(250, 44, 196, 76)}
${ovChip(312, 30, '气体传感器', { anchor: 'end' })}
${ovLead(80, 44, 134, 106)}
${ovChip(14, 26, '匀速呼气', { anchor: 'start', solid: true })}`;

/* ============================================================
   5 · 脉诊-左手 —— 寸 / 关 / 尺 沿桡动脉分布
   ============================================================ */
const FIG_PULSE_L = `
<path d="M126 56C142 62 158 72 176 84" fill="none" stroke="#fff" stroke-width="3.6" opacity=".5"/>
<path d="M126 56C142 62 158 72 176 84" fill="none" stroke="#C0412F" stroke-width="1.5" opacity=".7"/>
<g fill="#C0412F">
  <circle cx="174" cy="82" r="3.4"/><circle cx="150" cy="68" r="3.4"/><circle cx="127" cy="56" r="3.4"/>
</g>
${ovMark(180, 102, '寸')}${ovMark(156, 88, '关')}${ovMark(133, 76, '尺')}
${ovLead(92, 42, 146, 64)}
${ovChip(14, 20, '桡骨定关', { anchor: 'start', color: '#C0412F' })}
${ovChip(70, 190, '脉枕', { anchor: 'start' })}`;

/* ============================================================
   6 · 脉诊-右手 —— 腕带窗口对准桡动脉
   ============================================================ */
const FIG_PULSE_R = `
${ovZone(ovEllipse(100, 162, 15, 15))}
${ovLead(92, 44, 98, 140)}
${ovChip(14, 24, '传感器窗口对准桡动脉', { anchor: 'start' })}`;

/* ============================================================
   7 · 血压脉率 —— 袖带位置与血压计读数
   ============================================================ */
const FIG_BP = `
<path d="M198 170C215 160 228 120 234 80" fill="none" stroke="#6B7280" stroke-width="1.6" opacity=".8"/>
${ovChip(118, 168, '袖带', { anchor: 'start' })}
<g>
  <rect x="212" y="22" width="94" height="54" rx="9" fill="#fff" fill-opacity=".95" stroke="rgba(15,23,42,.14)"/>
  <text x="259" y="48" font-size="19" fill="#0F62A8" text-anchor="middle" font-family="var(--font-mono)" font-weight="700">118/76</text>
  <text x="259" y="64" font-size="10.5" fill="#666970" text-anchor="middle" font-family="var(--font-sans)">mmHg · 心率 72</text>
</g>`;

/* ============================================================
   8 · 体质辨识 —— 5 级量表作答
   ============================================================ */
const FIG_CONST = `
${ovZone(ovRect(82, 10, 36, 98, 7))}
${ovLead(124, 30, 116, 46)}
${ovChip(126, 14, '5 级量表', { anchor: 'start', solid: true })}`;

/* ---------- 采集画面底图 ---------- */
/* 取景框实时画面、记录中的标准采集图像，都用同一批实拍底图 */
const SHOT_PHOTO = {
  11: 'shot-face.jpg', 12: 'shot-tongue.jpg', 13: 'shot-sub.jpg',
  face: 'shot-face.jpg', tongue: 'shot-tongue.jpg', sublingual: 'shot-sub.jpg',
};

/* ---------- 统一外壳 ---------- */
const fShell = (src, inner) => `
<div class="gfig">
  <img class="gfig-img" src="assets/img/${src}" alt="" loading="lazy" decoding="async">
  <svg class="gfig-ov" viewBox="0 0 320 232" preserveAspectRatio="xMidYMid meet"
       xmlns="http://www.w3.org/2000/svg">${inner}</svg>
</div>`;

const FIGURES = {
  face: fShell('fig-face.jpg', FIG_FACE),
  tongue: fShell('fig-tongue.jpg', FIG_TONGUE),
  sublingual: fShell('fig-sublingual.jpg', FIG_SUBLINGUAL),
  breath: fShell('fig-breath.jpg', FIG_BREATH),
  pulse: fShell('fig-pulseL.jpg', FIG_PULSE_L),
  pulseL: fShell('fig-pulseL.jpg', FIG_PULSE_L),
  pulseR: fShell('fig-pulseR.jpg', FIG_PULSE_R),
  bp: fShell('fig-bp.jpg', FIG_BP),
  const: fShell('fig-const.jpg', FIG_CONST),
};
