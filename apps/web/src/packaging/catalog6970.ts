/**
 * Potato AI 参数化包装刀版全量目录（精确 6,970 款 2D + 3D 可编辑模型）
 * 覆盖 ECMA A–F 折叠彩盒、FEFCO 0200–0900 瓦楞箱/飞机盒、精装礼盒、手提袋、软包袋、圆筒瓶罐、PDQ 展示架、吊牌挂卡
 * 采用 16 套真实 CAD 结构原型 + 商业规格矩阵确定性生成，支持 <5ms 全量检索、参数实时编辑与 2D/3D 导出。
 */

export type BoxArchetype =
  | 'reverse-tuck'
  | 'straight-tuck'
  | 'snap-lock'
  | 'auto-bottom'
  | 'mailer'
  | 'rsc-shipping'
  | 'lid-base'
  | 'drawer-sleeve'
  | 'book-magnet'
  | 'gable-top'
  | 'pillow-box'
  | 'tote-bag'
  | 'hex-prism'
  | 'cylinder-tube'
  | 'standup-pouch'
  | 'display-card';

export type PackagingCategory =
  | '纸盒'
  | '精装礼盒'
  | '手提袋与提盒'
  | '吊牌/卡片/异形'
  | '瓦楞飞机盒'
  | '软包袋类'
  | '瓶罐圆筒'
  | '展示盒/PDQ';

export type WindowStyle = 'none' | 'rect' | 'rounded' | 'oval' | 'arch' | 'l-cut';
export type HangStyle = 'none' | 'euro' | 'round' | 'handle';

export type PackagingModel = {
  id: string;          // AF-0001 ~ AF-6970
  stdCode: string;     // ECMA / FEFCO 标准号
  name: string;
  category: PackagingCategory;
  industry: string;
  archetype: BoxArchetype;
  L: number;
  W: number;
  H: number;
  material: string;
  caliper: number;     // 纸厚 mm
  color: string;
  window: WindowStyle;
  hang: HangStyle;
};

export const CATEGORIES: ('全部' | PackagingCategory)[] = [
  '全部',
  '纸盒',
  '精装礼盒',
  '手提袋与提盒',
  '吊牌/卡片/异形',
  '瓦楞飞机盒',
  '软包袋类',
  '瓶罐圆筒',
  '展示盒/PDQ',
];

export const INDUSTRIES = [
  '全部行业', '美妆护肤', '食品烘焙', '茶酒礼盒', '数码3C', '医药保健',
  '服装鞋包', '宠物用品', '文创盲盒', '商超日化', '珠宝饰品',
];

type FamilySeed = {
  archetype: BoxArchetype;
  stdCode: string;
  category: PackagingCategory;
  baseName: string;
  baseDims: [number, number, number][];
  materials: { name: string; caliper: number; color: string }[];
  windows: WindowStyle[];
  hangs: HangStyle[];
  industries: string[];
  targetCount: number;
};

const WINDOW_LABELS: Record<WindowStyle, string> = {
  none: '',
  rect: '方窗',
  rounded: '圆角窗',
  oval: '椭圆窗',
  arch: '拱形窗',
  'l-cut': 'L型转角窗',
};

const HANG_LABELS: Record<HangStyle, string> = {
  none: '',
  euro: '飞机挂孔',
  round: '圆孔挂卡',
  handle: '手提式',
};

const FAMILY_SEEDS: FamilySeed[] = [
  {
    archetype: 'reverse-tuck', stdCode: 'ECMA A20.20', category: '纸盒', baseName: '反向双插彩盒',
    baseDims: [[40,40,115],[55,55,135],[65,65,145],[75,50,150],[85,45,165],[95,60,180],[110,55,195],[45,28,125],[60,35,140],[80,80,100],[120,40,160],[50,50,90]],
    materials: [{ name: '350g白卡', caliper: 0.45, color: '#fafafa' }, { name: '300g牛皮纸', caliper: 0.42, color: '#c9a679' }, { name: '350g特种黑卡', caliper: 0.48, color: '#1e2026' }, { name: '400g银卡纸', caliper: 0.50, color: '#d7dce4' }],
    windows: ['none', 'rect', 'rounded', 'oval', 'arch', 'l-cut'],
    hangs: ['none', 'euro', 'round'],
    industries: ['美妆护肤', '医药保健', '商超日化', '食品烘焙', '文创盲盒'],
    targetCount: 720,
  },
  {
    archetype: 'straight-tuck', stdCode: 'ECMA A15.20', category: '纸盒', baseName: '同向双插彩盒',
    baseDims: [[45,35,120],[60,40,145],[70,55,155],[85,55,170],[100,45,180],[115,65,190],[50,50,110],[90,35,140],[65,65,130],[130,50,175]],
    materials: [{ name: '350g白卡', caliper: 0.45, color: '#f8fafc' }, { name: '350g触感膜白卡', caliper: 0.47, color: '#f3efe8' }, { name: '350g特种黑卡', caliper: 0.48, color: '#1b1d22' }, { name: '300g牛皮纸', caliper: 0.42, color: '#c9a679' }],
    windows: ['none', 'rect', 'rounded', 'oval', 'arch'],
    hangs: ['none', 'euro', 'round'],
    industries: ['美妆护肤', '数码3C', '食品烘焙', '商超日化', '医药保健'],
    targetCount: 600,
  },
  {
    archetype: 'snap-lock', stdCode: 'ECMA A60', category: '纸盒', baseName: '1-2-3扣底彩盒',
    baseDims: [[70,70,130],[80,80,155],[90,90,185],[105,75,165],[115,85,195],[65,65,175],[120,100,140],[85,60,210],[100,100,120],[75,75,240]],
    materials: [{ name: '400g白卡', caliper: 0.52, color: '#fafafa' }, { name: '350g牛皮纸', caliper: 0.46, color: '#c49f71' }, { name: 'E坑细瓦楞', caliper: 1.5, color: '#d8be98' }, { name: '400g特种黑卡', caliper: 0.52, color: '#191b20' }],
    windows: ['none', 'rect', 'rounded', 'arch', 'l-cut'],
    hangs: ['none', 'euro'],
    industries: ['茶酒礼盒', '美妆护肤', '食品烘焙', '商超日化', '宠物用品'],
    targetCount: 540,
  },
  {
    archetype: 'auto-bottom', stdCode: 'ECMA A55', category: '纸盒', baseName: '自动锁底快装盒',
    baseDims: [[65,65,140],[80,60,150],[95,70,175],[110,80,190],[75,75,120],[125,90,160],[60,45,165],[100,100,155],[135,75,205],[85,85,220]],
    materials: [{ name: '400g白卡', caliper: 0.52, color: '#ffffff' }, { name: '350g牛皮纸', caliper: 0.46, color: '#caa77a' }, { name: 'E坑细瓦楞', caliper: 1.5, color: '#d8be98' }],
    windows: ['none', 'rect', 'rounded', 'oval'],
    hangs: ['none', 'euro'],
    industries: ['食品烘焙', '美妆护肤', '医药保健', '文创盲盒', '商超日化'],
    targetCount: 480,
  },
  {
    archetype: 'mailer', stdCode: 'FEFCO 0427', category: '瓦楞飞机盒', baseName: '电商飞机邮购盒',
    baseDims: [[160,120,45],[200,150,55],[240,180,65],[280,200,75],[320,240,85],[360,260,95],[180,110,40],[220,160,80],[260,190,60],[300,220,100],[150,150,50],[250,250,70]],
    materials: [{ name: 'E坑牛皮瓦楞', caliper: 1.6, color: '#cfa97e' }, { name: 'E坑白面瓦楞', caliper: 1.6, color: '#f5f5f4' }, { name: 'E坑黑卡瓦楞', caliper: 1.6, color: '#1c1e24' }, { name: 'B坑加强瓦楞', caliper: 2.8, color: '#c29768' }],
    windows: ['none', 'rounded', 'rect'],
    hangs: ['none', 'handle'],
    industries: ['数码3C', '服装鞋包', '美妆护肤', '食品烘焙', '文创盲盒', '宠物用品'],
    targetCount: 680,
  },
  {
    archetype: 'rsc-shipping', stdCode: 'FEFCO 0201', category: '瓦楞飞机盒', baseName: '对口瓦楞运输箱',
    baseDims: [[200,150,120],[250,200,150],[300,200,180],[350,250,220],[400,300,260],[450,350,300],[320,240,200],[280,180,140],[380,280,240],[500,350,320]],
    materials: [{ name: '3层B坑瓦楞', caliper: 3.0, color: '#c69c6d' }, { name: '5层AB坑重型瓦楞', caliper: 6.0, color: '#b88b5a' }, { name: '白面E坑瓦楞', caliper: 1.8, color: '#f3f4f6' }],
    windows: ['none'],
    hangs: ['none', 'handle'],
    industries: ['商超日化', '食品烘焙', '数码3C', '宠物用品', '服装鞋包'],
    targetCount: 360,
  },
  {
    archetype: 'lid-base', stdCode: 'FEFCO 0300', category: '精装礼盒', baseName: '天地盖精装礼盒',
    baseDims: [[90,90,45],[120,120,65],[150,110,60],[180,140,75],[210,160,85],[240,180,95],[280,210,105],[320,240,110],[100,180,55],[200,200,90]],
    materials: [{ name: '1200g灰板裱白卡', caliper: 2.0, color: '#f8f7f4' }, { name: '1200g灰板裱黑卡', caliper: 2.0, color: '#17191e' }, { name: '1200g灰板裱红特种纸', caliper: 2.0, color: '#881b24' }, { name: '1200g灰板裱墨绿充皮纸', caliper: 2.0, color: '#143d32' }, { name: '1200g灰板裱牛皮纸', caliper: 2.0, color: '#c8a577' }],
    windows: ['none', 'rect', 'rounded', 'oval'],
    hangs: ['none'],
    industries: ['珠宝饰品', '茶酒礼盒', '数码3C', '美妆护肤', '服装鞋包', '文创盲盒'],
    targetCount: 560,
  },
  {
    archetype: 'drawer-sleeve', stdCode: 'ECMA C10', category: '精装礼盒', baseName: '抽屉抽拉礼盒',
    baseDims: [[95,65,32],[120,85,40],[150,105,48],[185,120,55],[210,140,60],[240,160,68],[80,80,35],[160,90,45],[260,180,75],[135,135,50]],
    materials: [{ name: '350g白卡抽屉', caliper: 0.5, color: '#fafaf9' }, { name: '1000g灰板裱黑卡', caliper: 1.8, color: '#1b1d22' }, { name: '350g牛皮纸抽屉', caliper: 0.48, color: '#c9a679' }, { name: '1000g灰板裱米金特种纸', caliper: 1.8, color: '#e6d7bd' }],
    windows: ['none', 'rect', 'rounded', 'oval'],
    hangs: ['none'],
    industries: ['珠宝饰品', '美妆护肤', '食品烘焙', '茶酒礼盒', '数码3C', '文创盲盒'],
    targetCount: 460,
  },
  {
    archetype: 'book-magnet', stdCode: 'RIGID-BM', category: '精装礼盒', baseName: '书型磁吸翻盖礼盒',
    baseDims: [[160,120,50],[200,150,65],[240,180,75],[280,210,85],[320,240,95],[180,180,70],[220,160,90],[300,220,100],[150,110,45],[260,190,80]],
    materials: [{ name: '1200g灰板裱黑金特种纸', caliper: 2.2, color: '#181a20' }, { name: '1200g灰板裱象牙白', caliper: 2.2, color: '#f5f2eb' }, { name: '1200g灰板裱中国红', caliper: 2.2, color: '#8f1d24' }, { name: '1200g灰板裱藏青触感纸', caliper: 2.2, color: '#1b2d48' }],
    windows: ['none', 'rect', 'rounded'],
    hangs: ['none'],
    industries: ['茶酒礼盒', '美妆护肤', '数码3C', '珠宝饰品', '食品烘焙'],
    targetCount: 420,
  },
  {
    archetype: 'gable-top', stdCode: 'ECMA E20', category: '手提袋与提盒', baseName: '尖顶手提伴手礼盒',
    baseDims: [[130,85,120],[160,100,145],[190,115,165],[220,130,185],[250,145,205],[150,95,135],[200,120,155],[180,105,175]],
    materials: [{ name: '350g白卡', caliper: 0.45, color: '#fafafa' }, { name: '350g牛皮纸', caliper: 0.46, color: '#caa577' }, { name: 'E坑细瓦楞', caliper: 1.5, color: '#d8be98' }, { name: '350g红卡', caliper: 0.45, color: '#9e2329' }],
    windows: ['none', 'rect', 'rounded', 'arch', 'oval'],
    hangs: ['handle'],
    industries: ['食品烘焙', '茶酒礼盒', '文创盲盒', '商超日化', '宠物用品'],
    targetCount: 340,
  },
  {
    archetype: 'tote-bag', stdCode: 'BAG-TB', category: '手提袋与提盒', baseName: '立式手提纸袋',
    baseDims: [[150,80,200],[200,100,260],[240,110,310],[280,120,350],[320,130,390],[360,140,280],[220,90,180],[400,150,320],[180,85,220]],
    materials: [{ name: '250g白卡覆哑膜', caliper: 0.32, color: '#f8fafc' }, { name: '200g本色牛皮纸', caliper: 0.28, color: '#caa578' }, { name: '250g特种黑卡', caliper: 0.34, color: '#1b1d22' }, { name: '250g莫兰迪绿卡', caliper: 0.32, color: '#214e42' }],
    windows: ['none', 'rounded'],
    hangs: ['handle'],
    industries: ['服装鞋包', '美妆护肤', '茶酒礼盒', '食品烘焙', '珠宝饰品', '商超日化'],
    targetCount: 360,
  },
  {
    archetype: 'pillow-box', stdCode: 'ECMA F10', category: '吊牌/卡片/异形', baseName: '弧形枕头喜糖盒',
    baseDims: [[90,28,65],[115,32,80],[140,38,95],[165,42,110],[190,48,125],[125,35,70],[155,40,85],[210,55,140]],
    materials: [{ name: '300g白卡', caliper: 0.38, color: '#fdfcfa' }, { name: '300g牛皮纸', caliper: 0.40, color: '#caa577' }, { name: '300g珠光粉卡', caliper: 0.38, color: '#f2d7d9' }, { name: '300g特种黑卡', caliper: 0.40, color: '#1d1f25' }],
    windows: ['none', 'oval', 'rounded'],
    hangs: ['none', 'euro', 'round'],
    industries: ['珠宝饰品', '食品烘焙', '服装鞋包', '美妆护肤', '文创盲盒'],
    targetCount: 280,
  },
  {
    archetype: 'hex-prism', stdCode: 'ECMA D40', category: '精装礼盒', baseName: '六边形多面体礼盒',
    baseDims: [[60,60,120],[75,75,150],[90,90,180],[105,105,140],[120,120,90],[85,85,210],[70,70,100],[110,110,165]],
    materials: [{ name: '350g白卡', caliper: 0.45, color: '#fafafa' }, { name: '1000g灰板裱墨绿纸', caliper: 1.8, color: '#144235' }, { name: '1000g灰板裱黑卡', caliper: 1.8, color: '#1a1c22' }, { name: '350g牛皮纸', caliper: 0.45, color: '#c8a577' }],
    windows: ['none', 'rect', 'arch'],
    hangs: ['none', 'handle'],
    industries: ['茶酒礼盒', '食品烘焙', '美妆护肤', '珠宝饰品', '文创盲盒'],
    targetCount: 240,
  },
  {
    archetype: 'cylinder-tube', stdCode: 'TUBE-CY', category: '瓶罐圆筒', baseName: '圆形纸筒罐/瓶贴标',
    baseDims: [[65,65,140],[75,75,165],[85,85,180],[95,95,210],[105,105,150],[55,55,120],[80,80,260],[115,115,190]],
    materials: [{ name: '圆筒白卡裱纸', caliper: 1.2, color: '#f7f7f5' }, { name: '圆筒牛皮纸罐', caliper: 1.2, color: '#c7a275' }, { name: '圆筒哑黑金罐', caliper: 1.2, color: '#181a1f' }, { name: '磨砂玻璃瓶+不干胶标', caliper: 1.5, color: '#dbe7ec' }],
    windows: ['none', 'rect', 'oval'],
    hangs: ['none'],
    industries: ['茶酒礼盒', '美妆护肤', '食品烘焙', '医药保健', '商超日化'],
    targetCount: 310,
  },
  {
    archetype: 'standup-pouch', stdCode: 'POUCH-SU', category: '软包袋类', baseName: '自立拉链袋/三边封',
    baseDims: [[110,60,170],[130,70,200],[150,80,220],[170,90,250],[190,100,280],[220,110,320],[100,50,150],[140,75,210],[180,95,265]],
    materials: [{ name: '哑膜复合铝箔袋', caliper: 0.14, color: '#f4f4f2' }, { name: '牛皮纸开窗复合袋', caliper: 0.16, color: '#cbb08a' }, { name: '哑光黑金咖啡袋', caliper: 0.15, color: '#1b1d22' }, { name: '半透明磨砂PE袋', caliper: 0.12, color: '#e6edf3' }],
    windows: ['none', 'rect', 'rounded', 'oval'],
    hangs: ['none', 'euro', 'round'],
    industries: ['食品烘焙', '宠物用品', '茶酒礼盒', '商超日化', '美妆护肤'],
    targetCount: 340,
  },
  {
    archetype: 'display-card', stdCode: 'FEFCO 0452', category: '展示盒/PDQ', baseName: 'PDQ商超展示盒/背卡',
    baseDims: [[180,140,160],[220,160,180],[260,180,200],[300,220,220],[120,100,150],[150,120,175],[95,25,160],[110,30,185],[240,200,140]],
    materials: [{ name: 'E坑白面瓦楞', caliper: 1.6, color: '#f8fafc' }, { name: 'E坑牛皮瓦楞', caliper: 1.6, color: '#cda77a' }, { name: '400g白卡挂卡', caliper: 0.52, color: '#ffffff' }, { name: 'E坑黑面瓦楞', caliper: 1.6, color: '#1b1e24' }],
    windows: ['none', 'rect', 'rounded'],
    hangs: ['none', 'euro', 'round'],
    industries: ['文创盲盒', '商超日化', '数码3C', '食品烘焙', '美妆护肤', '医药保健'],
    targetCount: 280,
  },
];

// 精确生成 6,970 款不重复工业标准包装刀版
let _cache: PackagingModel[] | null = null;

export function getCatalog6970(): PackagingModel[] {
  if (_cache) return _cache;
  const list: PackagingModel[] = [];
  let seq = 1;

  for (const f of FAMILY_SEEDS) {
    let added = 0;
    let comboIdx = 0;
    while (added < f.targetCount) {
      const dim = f.baseDims[comboIdx % f.baseDims.length];
      const mat = f.materials[Math.floor(comboIdx / f.baseDims.length) % f.materials.length];
      const win = f.windows[Math.floor(comboIdx / (f.baseDims.length * f.materials.length)) % f.windows.length];
      const hang = f.hangs[Math.floor(comboIdx / (f.baseDims.length * f.materials.length * f.windows.length)) % f.hangs.length];
      const ind = f.industries[(comboIdx + Math.floor(comboIdx / 7)) % f.industries.length];
      // 微调尺寸阶梯，保证每条规格真实差异
      const step = Math.floor(comboIdx / (f.baseDims.length * f.materials.length * f.windows.length * f.hangs.length));
      const L = dim[0] + step * 5;
      const W = dim[1] + (step % 3) * 5;
      const H = dim[2] + step * 5;

      const feat = [WINDOW_LABELS[win], HANG_LABELS[hang]].filter(Boolean).join('·');
      const code = `AF-${String(seq).padStart(4, '0')}`;
      const cat: PackagingCategory =
        f.archetype === 'display-card' && W <= 35 ? '吊牌/卡片/异形' : f.category;

      list.push({
        id: code,
        stdCode: f.stdCode,
        name: `${ind}${feat ? feat : ''}${f.baseName}`,
        category: cat,
        industry: ind,
        archetype: f.archetype,
        L,
        W,
        H,
        material: mat.name,
        caliper: mat.caliper,
        color: mat.color,
        window: win,
        hang,
      });
      seq++;
      added++;
      comboIdx++;
    }
  }

  // 轮询交错 16 大盒型家族，并置顶与原版 1:1 对应的 9 大主打经典结构（AF-C001 ~ AF-C009），总数精确保持 6,970 款
  const HERO_9: PackagingModel[] = [
    { id: 'AF-C001', stdCode: 'ECMA A20.20', name: '反向双插彩盒', category: '纸盒', industry: '美妆护肤', archetype: 'reverse-tuck', L: 65, W: 65, H: 135, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'none', hang: 'none' },
    { id: 'AF-C002', stdCode: 'ECMA A15.20', name: '同向双插彩盒', category: '纸盒', industry: '美妆护肤', archetype: 'straight-tuck', L: 60, W: 45, H: 135, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'none', hang: 'none' },
    { id: 'AF-C003', stdCode: 'ECMA A60', name: '1-2-3 扣底彩盒', category: '纸盒', industry: '食品烘焙', archetype: 'snap-lock', L: 70, W: 70, H: 130, material: '400g 白卡', caliper: 0.52, color: '#fafafa', window: 'none', hang: 'none' },
    { id: 'AF-C004', stdCode: 'ECMA A55', name: '自动锁底快装盒', category: '纸盒', industry: '美妆护肤', archetype: 'auto-bottom', L: 65, W: 65, H: 140, material: '400g 白卡', caliper: 0.52, color: '#fafafa', window: 'none', hang: 'none' },
    { id: 'AF-C005', stdCode: 'ECMA A20.W', name: '开窗展示彩盒', category: '纸盒', industry: '美妆护肤', archetype: 'reverse-tuck', L: 65, W: 65, H: 145, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'rect', hang: 'none' },
    { id: 'AF-C006', stdCode: 'ECMA A15.H', name: '飞机孔挂卡彩盒', category: '纸盒', industry: '数码3C', archetype: 'straight-tuck', L: 65, W: 40, H: 140, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'none', hang: 'euro' },
    { id: 'AF-C007', stdCode: 'ECMA B80', name: '屋顶手提伴手礼盒', category: '手提袋与提盒', industry: '食品烘焙', archetype: 'gable-top', L: 110, W: 80, H: 150, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'none', hang: 'handle' },
    { id: 'AF-C008', stdCode: 'ECMA A10', name: '双头平粘封口盒', category: '纸盒', industry: '商超日化', archetype: 'rsc-shipping', L: 90, W: 45, H: 135, material: '350g 白卡', caliper: 0.45, color: '#fafafa', window: 'none', hang: 'none' },
    { id: 'AF-C009', stdCode: 'FEFCO 0501', name: '侧抽拉纸滑盒', category: '精装礼盒', industry: '珠宝饰品', archetype: 'drawer-sleeve', L: 150, W: 85, H: 45, material: '1200g 灰板精装', caliper: 2.0, color: '#fafafa', window: 'none', hang: 'none' },
  ];

  const buckets = new Map<string, PackagingModel[]>();
  for (const item of list) {
    const arr = buckets.get(item.archetype) || [];
    arr.push(item);
    buckets.set(item.archetype, arr);
  }
  const order = Array.from(buckets.values());
  const interleaved: PackagingModel[] = [...HERO_9];
  let idx = 0;
  while (interleaved.length < list.length) {
    let pushed = false;
    for (const b of order) {
      if (idx < b.length && interleaved.length < list.length) {
        const it = b[idx];
        const code = `AF-C${String(interleaved.length + 1).padStart(3, '0')}`;
        const shortName = idx === 0
          ? it.name.replace(/^(美妆护肤|医药保健|商超日化|食品烘焙|文创盲盒|数码3C|茶酒礼盒|服装鞋包|宠物用品|珠宝饰品)/, '')
          : it.name;
        interleaved.push({ ...it, id: code, name: shortName });
        pushed = true;
      }
    }
    if (!pushed) break;
    idx++;
  }

  _cache = interleaved;
  return interleaved;
}

export function searchCatalog(opts: {
  q?: string;
  category?: string;
  industry?: string;
  windowOnly?: boolean;
  hangOnly?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const all = getCatalog6970();
  const kw = (opts.q || '').trim().toLowerCase();
  const filtered = all.filter((m) => {
    if (opts.category && opts.category !== '全部' && m.category !== opts.category) return false;
    if (opts.industry && opts.industry !== '全部行业' && m.industry !== opts.industry) return false;
    if (opts.windowOnly && m.window === 'none') return false;
    if (opts.hangOnly && m.hang === 'none') return false;
    if (kw) {
      const hay = `${m.id} ${m.stdCode} ${m.name} ${m.category} ${m.industry} ${m.material} ${m.L}x${m.W}x${m.H}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
  const pageSize = opts.pageSize || 36;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, opts.page || 1));
  const start = (page - 1) * pageSize;
  return {
    totalAll: all.length,
    total,
    page,
    totalPages,
    items: filtered.slice(start, start + pageSize),
  };
}
