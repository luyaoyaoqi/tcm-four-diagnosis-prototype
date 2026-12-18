/* ============================================================
   四诊云 · 采集系统 —— 领域数据
   ============================================================ */

/* ---------- 确定性伪随机（保证波形每次渲染一致） ---------- */
function seedRand(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------- 二十八脉 · 六纲分类（沿用参考系统分类法） ---------- */
const PULSE_GROUPS = [
  { key: 'fu',   name: '浮脉类', items: ['浮脉','洪脉','滑脉','散脉','芤脉','革脉'] },
  { key: 'chen', name: '沉脉类', items: ['沉脉','伏脉','弱脉','牢脉'] },
  { key: 'chi',  name: '迟脉类', items: ['迟脉','缓脉','涩脉','结脉'] },
  { key: 'shu',  name: '数脉类', items: ['数脉','疾脉','促脉','动脉'] },
  { key: 'xu',   name: '虚脉类', items: ['虚脉','弱脉','促脉','短脉','轧脉'] },
  { key: 'shi',  name: '实脉类', items: ['实脉','紧脉','微脉','代脉','短脉'] },
];
const PULSE_TABS = [
  { key: 'cun',  name: '寸部' },
  { key: 'guan', name: '关部' },
  { key: 'chi',  name: '尺部' },
  { key: 'all',  name: '总体印象' },
];

/* ---------- 采集子步骤（望闻切问 + 辅助项） ---------- */
const STEPS = [
  { key: 'face',       name: '面诊',      diag: 'wang', kind: 'camera', ring: 'face',
    guide: '头部贴近采集窗口', guide2: '面部完全覆盖椭圆区 · 正视或微仰 · 无头发遮挡',
    qc: [['贴合', 90, true], ['覆盖', 96, true], ['遮挡', 62, false]], ai: 'face' },
  { key: 'tongue',     name: '舌诊',      diag: 'wang', kind: 'camera', ring: 'tongue',
    guide: '请自然张嘴并伸出舌头', guide2: '伸出约全舌的1/3长度',
    qc: [['光线', 92, true], ['角度', 78, true], ['距离', 41, false]], ai: 'tongue' },
  { key: 'sublingual', name: '舌下脉络',  diag: 'wang', kind: 'camera', ring: 'sublingual',
    guide: '自然张嘴，舌尖抵住上颚', guide2: '清晰露出舌下脉络',
    qc: [['光线', 88, true], ['角度', 94, true], ['距离', 90, true]], ai: 'manual' },
  { key: 'breath',     name: '口气辨识',  diag: 'wen',  kind: 'gas',
    guide: '对准传感器匀速呼气一次', guide2: '保持距离约 10cm' },
  { key: 'pulseL',     name: '脉诊-左手', diag: 'qie',  kind: 'pulse', side: '左手',
    guide: '手腕放脉枕 · 手肘搭台面', guide2: '桡骨定关：取最强搏动点定寸关尺' },
  { key: 'pulseR',     name: '脉诊-右手', diag: 'qie',  kind: 'pulse', side: '右手',
    guide: '腕带窗口正对取脉点 · 调松紧', guide2: '见规律平稳波形后再加压' },
  { key: 'bp',         name: '血压脉率', diag: 'qie',  kind: 'bp',
    guide: '袖带套于上臂，与心脏同高', guide2: '静坐 3 分钟后测量' },
  { key: 'const',      name: '体质辨识',  diag: 'ask',  kind: 'survey',
    guide: '根据最近一个月感受作答', guide2: '示例题库 10 题 · 完整体质量表 60 题' },
];
const DIAG_META = {
  wang: { name: '望诊', cls: 'wang', desc: '面诊 / 舌诊 / 舌下脉络' },
  wen:  { name: '闻诊', cls: 'wen',  desc: '口气辨识' },
  ask:  { name: '问诊', cls: 'ask',  desc: '体质辨识量表' },
  qie:  { name: '切诊', cls: 'qie',  desc: '脉诊左右手 / 血压脉率' },
};

/* ---------- 舌象识别结果 ---------- */
/* 注：舌下脉络不在自动识别范围内，由医师看图判断，见 sublingual 步骤 */
const TONGUE_AI = [
  { dim: '舌质', val: '淡红', conf: 96, note: '淡红舌 · 气血和调' },
  { dim: '舌苔', val: '薄白苔', conf: 91, note: '薄白苔 · 苔质偏薄' },
  { dim: '舌形', val: '齿痕舌', conf: 84, note: '齿痕明显 · 舌体偏胖' },
];

/* ---------- 量化参数表（参考系统把每个色值结论的测量过程摊开给医生看） ----------
   分区：全舌 / 舌中 / 舌根 / 舌边（左）/ 舌边（右）/ 舌尖
   用途：AI 给出的「淡红舌」「黄苔」不再是一句结论，而是可回溯到 6 个分区的 L*a*b* / RGB / HSV 与颜色归类 */
const QUANT_COLS = ['全舌', '舌中', '舌根', '舌边（左）', '舌边（右）', '舌尖'];
const TONGUE_QUANT = {
  title: '舌色参数',
  rows: [
    { sp: 'Lab', k: 'L', v: [74.88, 74.88, 0, 81.39, 82.44, 70.13] },
    { sp: 'Lab', k: 'a', v: [10.75, 10.75, 0, 9.06, 10.09, 13.49] },
    { sp: 'Lab', k: 'b', v: [3.61, 3.61, 0, 3.10, 3.09, 4.47] },
    { sp: 'RGB', k: 'R', v: [233, 233, 0, 240, 242, 229] },
    { sp: 'RGB', k: 'G', v: [217, 217, 0, 227, 228, 209] },
    { sp: 'RGB', k: 'B', v: [218, 218, 0, 227, 229, 210] },
    { sp: 'HSV', k: 'H', v: [356.0, 356.0, 0, 0, 355.0, 357.0] },
    { sp: 'HSV', k: 'S', v: [0.07, 0.07, 0, 0.05, 0.06, 0.09] },
    { sp: 'HSV', k: 'V', v: [0.91, 0.91, 0, 0.94, 0.95, 0.90] },
  ],
  cls: ['淡白', '淡白', '被苔覆盖', '淡白', '淡白', '淡白'],
};
const TAI_QUANT = {
  title: '苔色参数',
  rows: [
    { sp: 'Lab', k: 'L', v: [73.75, 73.74, 61.01, 0, 0, 0] },
    { sp: 'Lab', k: 'a', v: [10.22, 11.84, 8.00, 0, 0, 0] },
    { sp: 'Lab', k: 'b', v: [2.01, 2.44, 2.04, 0, 0, 0] },
    { sp: 'RGB', k: 'R', v: [230, 232, 209, 0, 0, 0] },
    { sp: 'RGB', k: 'G', v: [216, 215, 197, 0, 0, 0] },
    { sp: 'RGB', k: 'B', v: [218, 217, 198, 0, 0, 0] },
    { sp: 'HSV', k: 'H', v: [351.0, 352.0, 355.0, 0, 0, 0] },
    { sp: 'HSV', k: 'S', v: [0.06, 0.07, 0.06, 0, 0, 0] },
    { sp: 'HSV', k: 'V', v: [0.90, 0.91, 0.82, 0, 0, 0] },
  ],
  cls: ['黄苔', '黄苔', '黄苔', '无苔', '无苔', '无苔'],
};

/* ---------- 面象识别结果 + 分区量化 ----------
   参考系统面诊只给 5 个结论（面色 / 唇色 / 光泽 / 人中颜色 / 局部特征），
   但每个结论后面都挂着分区色值表 —— 结论与测量过程一一对应 */
const FACE_AI = [
  { dim: '面色',     val: '面色淡黄', conf: 88, note: '总体 L 65.61 · 偏黄' },
  { dim: '唇色',     val: '暗红',     conf: 92, note: '唇色 H 4.00 · S 0.09' },
  { dim: '面部光泽', val: '有光泽',   conf: 90, note: '高光分布均匀' },
  { dim: '人中颜色', val: '人中隐黄', conf: 76, note: '人中区偏黄、边界不锐' },
  { dim: '局部特征', val: '两颧潮红 · 眼眶周围暗黑', conf: 71, note: '两颧与眶周区域性色差' },
];
const FACE_QUANT_COLS = ['总体', '额头', '脸颊（左）', '脸颊（右）', '眼眶', '鼻', '唇色'];
const FACE_QUANT = {
  title: '面色、唇色参数',
  rows: [
    { sp: 'Lab', k: 'L', v: [65.61, 84.11, 58.85, 55.59, 67.05, 85.04, 28.82] },
    { sp: 'Lab', k: 'a', v: [2.57, 0.29, 5.43, 4.41, 1.65, 0.95, 5.84] },
    { sp: 'Lab', k: 'b', v: [6.13, 0.84, 9.56, 7.26, 2.59, 6.16, 2.92] },
    { sp: 'RGB', k: 'R', v: [212, 255, 235, 199, 212, 252, 151] },
    { sp: 'RGB', k: 'G', v: [206, 255, 225, 189, 209, 248, 138] },
    { sp: 'RGB', k: 'B', v: [201, 255, 217, 183, 207, 243, 137] },
    { sp: 'HSV', k: 'H', v: [27.0, 0, 26.0, 22.0, 24.0, 33.0, 4.0] },
    { sp: 'HSV', k: 'S', v: [0.05, 0, 0.08, 0.08, 0.02, 0.04, 0.09] },
    { sp: 'HSV', k: 'V', v: [0.83, 1.0, 0.92, 0.78, 0.83, 0.99, 0.59] },
  ],
  cls: ['面色淡黄', '正常', '正常', '正常', '正常', '正常', '暗红'],
};

/* ---------- 舌形样图（供医生在修正时对照选择，替代纯文字下拉） ---------- */
const TONGUE_SAMPLES = [
  { k: '正常', d: '舌体柔软、大小适中、淡红润泽' },
  { k: '胖舌', d: '舌体胖大、边缘有齿痕' },
  { k: '瘦舌', d: '舌体瘦小而薄' },
  { k: '老舌', d: '舌质纹理粗糙、坚敛苍老' },
  { k: '嫩舌', d: '舌质纹理细腻、浮胖娇嫩' },
  { k: '肿胀舌', d: '舌体肿胀满口' },
  { k: '齿痕舌', d: '舌边有牙齿压迫痕' },
  { k: '点刺舌', d: '舌面有红点、白点或芒刺' },
];

/* ---------- 脉象六属性（参考系统「详细参数」把一条波形拆成 6 个可核对维度） ---------- */
const PULSE_ATTRS = [
  { k: '位',   name: '脉位',   val: '浮' },
  { k: '力',   name: '脉力',   val: '有力' },
  { k: '律',   name: '脉节律', val: '匀齐' },
  { k: '数',   name: '脉率',   val: '68 次/分' },
  { k: '紧',   name: '紧张度', val: '中' },
  { k: '流',   name: '流利度', val: '流利' },
];
const TONGUE_OPTIONS = {
  '舌质': ['淡白','淡红','红','绛','青紫'],
  '舌苔': ['薄白苔','白厚苔','白腻苔','薄黄苔','黄厚苔','黄腻苔','少苔','无苔','剥落苔'],
  '舌形': ['正常','胖大','瘦薄','裂纹','齿痕','点刺','重舌','舌歪'],
  '络脉': ['正常','迂曲','增粗','色泽偏暗','有瘀点'],
};
/* 面象可修正维度（对齐参考系统面诊的 5 个结论） */
const FACE_OPTIONS = {
  '面色':     ['红润','面色淡黄','面色萎黄','面色苍白','面色青紫','面色晦暗','两颧潮红'],
  '唇色':     ['淡红','暗红','淡白','青紫','鲜红','口唇颜色暗','散在瘀点瘀斑'],
  '面部光泽': ['有光泽','少光泽','无光泽'],
  '人中颜色': ['人中色白','人中隐黄','人中黄而透红','人中色红','人中紫红','人中色黑','人中青','人中晄白'],
  '局部特征': ['无','两颧潮红','眼眶周围暗黑','鼻头青','口周青','面部浮肿','红血丝'],
};

/* ---------- 口气传感器 5 通道 ---------- */
const GAS_CHANNELS = [
  { key: 'nh3', name: '氨气',     unit: 'ppm'  },
  { key: 'co2', name: '二氧化碳', unit: 'ppm'  },
  { key: 'ch4', name: '甲烷',     unit: '%LEL' },
  { key: 'h2s', name: '硫化氢',   unit: 'ppm'  },
  { key: 'alc', name: '酒精',     unit: 'ppm'  },
];

/* ---------- 脉诊 / 血压读数 ---------- */
const PULSE_READINGS = {
  pulseL: { cun: -6.7, guan: -2.0, chi: -1.5 },
  pulseR: { cun: 32.7, guan: 12.3, chi: 13.9 },
};
const BP_READING = { sbp: 118, dbp: 76, hr: 68, live: 118 };

/* ---------- 体质辨识题库（抽样） ---------- */
const SURVEY_OPTS = ['没有（根本不）','很少（有一点）','有时（有些）','经常（相当）','总是（非常）'];
const CONST_SURVEY_ADULT = [
  { q: '您感觉身体、脸上发热吗？', opts: SURVEY_OPTS },
  { q: '您容易出汗吗？',           opts: SURVEY_OPTS },
  { q: '您的饮食胃口如何？',       opts: SURVEY_OPTS },
  { q: '您的大便情况如何？',       opts: SURVEY_OPTS },
  { q: '您夜间睡眠质量如何？',     opts: SURVEY_OPTS },
  { q: '您是否容易神疲乏力？',     opts: SURVEY_OPTS },
  { q: '您胸胁部位是否有胀闷不适？', opts: SURVEY_OPTS },
  { q: '您是否容易头晕目眩？',     opts: SURVEY_OPTS },
  { q: '您是否口干咽燥？',         opts: SURVEY_OPTS },
  { q: '您的情绪状态如何？',       opts: SURVEY_OPTS },
];
const CONST_SURVEY_ELDER = [
  { q: '您走路时是否感到腿脚无力、膝软？', opts: SURVEY_OPTS },
  { q: '您的腰膝是否酸软？',           opts: SURVEY_OPTS },
  { q: '您是否记性减退、爱忘事？',     opts: SURVEY_OPTS },
  { q: '您是否夜间多尿、尿后余沥？',   opts: SURVEY_OPTS },
  { q: '您是否畏寒怕冷、手脚不温？',   opts: SURVEY_OPTS },
  { q: '您是否容易气短懒言、不想说话？', opts: SURVEY_OPTS },
  { q: '您的饮食胃口如何？',           opts: SURVEY_OPTS },
  { q: '您夜间睡眠质量如何？',         opts: SURVEY_OPTS },
  { q: '您是否容易头晕目眩？',         opts: SURVEY_OPTS },
  { q: '您是否口干咽燥？',             opts: SURVEY_OPTS },
];
const CONST_SURVEY_CHILD = [
  { q: '孩子平时胃口好吗？',       opts: SURVEY_OPTS },
  { q: '孩子容易出汗吗？',         opts: SURVEY_OPTS },
  { q: '孩子睡觉是否安稳？',       opts: SURVEY_OPTS },
  { q: '孩子的大便情况如何？',     opts: SURVEY_OPTS },
  { q: '孩子是否容易感冒？',       opts: SURVEY_OPTS },
  { q: '孩子是否面色偏黄？',       opts: SURVEY_OPTS },
  { q: '孩子是否容易肚子疼？',     opts: SURVEY_OPTS },
  { q: '孩子是否偏瘦或不长肉？',   opts: SURVEY_OPTS },
  { q: '孩子是否注意力不集中？',   opts: SURVEY_OPTS },
  { q: '孩子夜间是否易哭闹？',     opts: SURVEY_OPTS },
];
const CONST_SURVEY_BRIEF = [
  { q: '您容易出汗吗？',       opts: SURVEY_OPTS },
  { q: '您的饮食胃口如何？',   opts: SURVEY_OPTS },
  { q: '您夜间睡眠质量如何？', opts: SURVEY_OPTS },
  { q: '您是否容易神疲乏力？', opts: SURVEY_OPTS },
  { q: '您是否口干咽燥？',     opts: SURVEY_OPTS },
];
/* 分册：参考客户端把体质检测拆成 58种体质 / 0-6岁儿童 / 7-14岁儿童 / 9种体质 /
   孕妇 / 产妇 / 精简版 / 65岁以上老年人 / 舌诊版，按人群分册出题。
   我方按可实现度取四个分册：成人 / 老年 / 儿童 / 精简。 */
const SURVEY_BOOKS = [
  { k:'adult',  name:'成人版',                 full:'中医体质 60 项',   qs:CONST_SURVEY_ADULT,
    note:'默认分册 · 完整体质量表 60 题，本原型抽样 10 题' },
  { k:'elder',  name:'65 岁以上老年人',        full:'老年体质量表',     qs:CONST_SURVEY_ELDER,
    note:'增加腰膝酸软、记忆减退、夜尿频等条目' },
  { k:'child',  name:'儿童版（0-14 岁）',      full:'儿童体质量表',     qs:CONST_SURVEY_CHILD,
    note:'面向家长作答，条目以可观察症状为主' },
  { k:'brief',  name:'精简版',                 full:'9 种体质精简版',   qs:CONST_SURVEY_BRIEF,
    note:'门诊快筛用，5 题出结果' },
];

/* ---------- 既往病史 · 慢病清单（对齐参考客户端的 20 项复选） ---------- */
const CHRONIC_LIST = [
  '糖尿病','高血压','冠心病','脑出血','脑栓塞','面瘫','甲亢','颈椎病',
  '腰椎间盘突出','慢性肾炎','慢性胃炎','胃溃疡','胆结石','胆囊炎','急慢性肝炎',
  '脂肪肝','痛风','贫血','哮喘','慢性支气管炎','类风湿关节炎',
];

/* ---------- 患者档案（字段沿用参考系统的患者管理） ---------- */
const PATIENTS = [
  { name:'路遥', sex:'男', age:30, id:'342201********3218', phone:'158****0892', ethnic:'汉族',
    ht:'172', wt:'68', bp:'118/76', glu:'5.1', blood:'A', born:'1996-02-28',
    job:'软件工程师', marr:'未婚', allergy:'无', history:'无', dept:'中医内科', created:'2026-03-12',
    last:'2026-12-04 10:53', count:5, state:'已采集' },
  { name:'王秀芳', sex:'女', age:47, id:'310107********1254', phone:'186****0000', ethnic:'汉族',
    ht:'158', wt:'56', bp:'136/84', glu:'5.6', blood:'B', born:'1995-05-25',
    job:'教师', marr:'已婚', allergy:'青霉素', history:'高血压 3 年', dept:'中医内科', created:'2026-05-08',
    last:'2026-11-28 09:20', count:3, state:'已采集' },
  { name:'陈恺', sex:'男', age:35, id:'320981********5214', phone:'156****2667', ethnic:'汉族',
    ht:'178', wt:'80', bp:'124/79', glu:'5.3', blood:'O', born:'1987-04-05',
    job:'自由职业', marr:'已婚', allergy:'无', history:'无', dept:'中医内科', created:'2026-02-19',
    last:'2026-12-01 15:44', count:2, state:'已采集' },
  { name:'温小惠', sex:'女', age:29, id:'142430********1344', phone:'133****1313', ethnic:'汉族',
    ht:'165', wt:'52', bp:'110/70', glu:'4.9', blood:'A', born:'1995-08-08',
    job:'护士', marr:'未婚', allergy:'无', history:'痛经 5 年', dept:'妇科', created:'2026-12-04',
    last:'—', count:0, state:'已建档' },
  { name:'林嘉文', sex:'女', age:52, id:'310107********1254', phone:'177****5236', ethnic:'汉族',
    ht:'160', wt:'62', bp:'142/88', glu:'6.2', blood:'AB', born:'1992-05-25',
    job:'退休', marr:'已婚', allergy:'海鲜', history:'慢性咽炎 半年', dept:'中医内科', created:'2026-06-30',
    last:'2026-11-15 11:02', count:4, state:'已采集' },
  { name:'赵一鸣', sex:'男', age:41, id:'440301********4567', phone:'135****4567', ethnic:'汉族',
    ht:'176', wt:'88', bp:'132/84', glu:'6.8', blood:'B', born:'1982-03-12',
    job:'企业高管', marr:'已婚', allergy:'无', history:'脂肪肝 2 年', dept:'治未病中心', created:'2026-07-14',
    last:'2026-10-22 14:10', count:6, state:'已采集' },
  { name:'孙明月', sex:'女', age:26, id:'370102********1234', phone:'186****5678', ethnic:'汉族',
    ht:'166', wt:'54', bp:'112/72', glu:'5.0', blood:'O', born:'1998-07-22',
    job:'设计师', marr:'未婚', allergy:'无', history:'无', dept:'治未病中心', created:'2026-11-06',
    last:'2026-11-30 16:35', count:1, state:'已采集' },
  { name:'周德海', sex:'男', age:58, id:'320506********1234', phone:'139****5432', ethnic:'汉族',
    ht:'170', wt:'74', bp:'148/92', glu:'7.1', blood:'A', born:'1967-06-08',
    job:'退休', marr:'已婚', allergy:'磺胺类', history:'冠心病支架术后 1 年', dept:'心内科', created:'2026-08-22',
    last:'—', count:0, state:'已建档' },
];

/* ---------- 采集记录 ----------
   done = 已完成的子步骤键；未完成的键即为「可续采模块」（对齐参考系统的断点补采） */
const RECORDS = [
  { id:'SZ20261204001', pid:'路遥',   time:'2026-12-04 10:53', doctor:'李文彬', device:'TC-200 / PM-300 / GS-100',
    groups:['wang','wen','ask','qie'], state:'已完成',
    done:['face','tongue','sublingual','breath','pulseL','pulseR','bp','const'], intype:'痰湿质（倾向）' },
  { id:'SZ20261204002', pid:'陈恺',   time:'2026-12-04 10:21', doctor:'李文彬', device:'TC-200 / PM-300',
    groups:['wang','qie'], state:'进行中',
    done:['face','tongue','sublingual','pulseL','pulseR','bp'], intype:'—' },
  { id:'SZ20261128003', pid:'王秀芳', time:'2026-11-28 09:20', doctor:'张若水', device:'TC-200 / PM-300 / GS-100',
    groups:['wang','wen','ask','qie'], state:'已完成',
    done:['face','tongue','sublingual','breath','pulseL','pulseR','bp','const'], intype:'气虚质（倾向）' },
  { id:'SZ20261201004', pid:'陈恺',   time:'2026-12-01 15:44', doctor:'张若水', device:'TC-200 / PM-300',
    groups:['wang','wen','ask','qie'], state:'已完成',
    done:['face','tongue','sublingual','breath','pulseL','pulseR','bp','const'], intype:'湿热质（倾向）' },
  { id:'SZ20261115005', pid:'林嘉文', time:'2026-11-15 11:02', doctor:'李文彬', device:'TC-200 / GS-100',
    groups:['wang','wen'], state:'已完成',
    done:['face','tongue','sublingual','breath'], intype:'—' },
  { id:'SZ20261130006', pid:'孙明月', time:'2026-11-30 16:35', doctor:'王一鸣', device:'TC-200 / PM-300',
    groups:['wang','wen','ask','qie'], state:'已完成',
    done:['face','tongue','sublingual','breath','pulseL','pulseR','bp','const'], intype:'阳虚质（倾向）' },
  { id:'SZ20261022007', pid:'赵一鸣', time:'2026-10-22 14:10', doctor:'张若水', device:'TC-200 / PM-300 / GS-100',
    groups:['wang','wen','ask','qie'], state:'已完成',
    done:['face','tongue','sublingual','breath','pulseL','pulseR','bp','const'], intype:'痰湿质（倾向）' },
  { id:'SZ20260912008', pid:'路遥',   time:'2026-09-12 09:05', doctor:'李文彬', device:'TC-200 / PM-300',
    groups:['wang','qie'], state:'已作废',
    done:['face','tongue','pulseL','pulseR'], note:'手指离位重采', intype:'—' },
];

/* ---------- 设备台账（采集模块自有，不与后台管理重复） ----------
   disinfected = 上次消毒时间（对齐参考系统「每次使用后必须消毒」） */
const DEVICES = [
  { name:'舌诊摄像单元 TC-200', type:'图像采集', room:'诊室 3', status:'on',   today:42, hb:'3s',   fw:'v2.3.1', sn:'TC200-2403-017', disinfected:'2026-12-04 10:40' },
  { name:'压力脉诊仪 PM-300',   type:'脉象采集', room:'诊室 3', status:'on',   today:38, hb:'1s',   fw:'v1.8.4', sn:'PM300-2311-042', disinfected:'2026-12-04 10:41' },
  { name:'气体传感器 GS-100',   type:'闻诊采集', room:'诊室 3', status:'busy', today:31, hb:'实时', fw:'v1.2.0', sn:'GS100-2405-009', disinfected:'2026-12-04 10:42' },
  { name:'电子血压计 BP-50',    type:'生命体征', room:'诊室 5', status:'on',   today:56, hb:'12s',  fw:'v1.0.6', sn:'BP50-2401-113',  disinfected:'2026-12-03 17:20' },
  { name:'舌诊摄像单元 TC-200', type:'图像采集', room:'诊室 5', status:'off',  today:0,  hb:'—',    fw:'v2.2.9', sn:'TC200-2209-003', disinfected:'2026-11-29 09:15' },
];

/* ---------- 日常点检项（来自参考厂商维护手册，使用者自查） ---------- */
const MAINT_DAILY = [
  { k:'btn',   name:'按钮与开关',     desc:'按键、开关是否灵活可靠', ok:true },
  { k:'cable', name:'传感器连线',     desc:'脉象采集模块连线有无破损', ok:true },
  { k:'air',   name:'气路气密性',     desc:'脉象气路是否有泄漏', ok:true },
  { k:'lens',  name:'镜头洁净度',     desc:'舌象相机镜头有无污渍', ok:false },
  { k:'fan',   name:'散热风扇',       desc:'舌象模块风扇是否正常运转', ok:true },
  { k:'light', name:'光源老化',       desc:'采集区亮度有无明显变化', ok:true },
];

/* ---------- 系统状态自检（对齐参考系统「状态自检」菜单） ---------- */
const SELF_CHECK = [
  { name:'软件版本',     val:'采集端 v2.3.1（构建 2026.11.28）', state:'ok' },
  { name:'数据库',       val:'本地库正常 · 已用 12.4 GB / 200 GB', state:'ok' },
  { name:'服务接口',     val:'单机部署 · 未开通', state:'na' },
  { name:'脉诊设备',     val:'PM-300 · 在线 · 气路压力 0.02 MPa', state:'ok' },
  { name:'舌象设备',     val:'TC-200 · 在线 · 光源色温 6320K', state:'ok' },
  { name:'闻诊设备',     val:'GS-100 · 5 通道就绪 · 需标定', state:'warn' },
  { name:'声诊模块（选配）', val:'未接入', state:'na' },
];

/* ---------- 消毒与点检记录 ---------- */
const MAINT_LOG = [
  { time:'2026-12-04 10:42', who:'李文彬', what:'GS-100 采集口酒精擦拭（棉球捏干）', type:'消毒' },
  { time:'2026-12-04 10:41', who:'李文彬', what:'PM-300 腕带断电清洁 + 一次性纱布更换', type:'消毒' },
  { time:'2026-12-04 08:30', who:'张若水', what:'诊室 3 日常点检 6 项全通过', type:'点检' },
  { time:'2026-12-03 17:25', who:'张若水', what:'BP-50 袖带消毒', type:'消毒' },
];

/* ---------- 采集模块可选范围（对应参考系统「勾选本次诊断模块」） ---------- */
const MODULE_SET = [
  { k:'face', name:'面诊' }, { k:'tongue', name:'舌诊' }, { k:'sublingual', name:'舌下脉络' },
  { k:'breath', name:'口气辨识' }, { k:'pulse', name:'脉诊' }, { k:'bp', name:'血压脉率' },
  { k:'const', name:'体质辨识' },
];
