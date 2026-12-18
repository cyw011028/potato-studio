import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateImage } from '../canvas/generate';
import { useAiConfig, useAssets, useTheme } from '../lib/store';

type ToolRail = 'add' | 'templates' | 'elements' | 'text' | 'images' | 'background' | 'ai' | 'mine';

type LayerKind = 'text' | 'shape' | 'badge' | 'decor' | 'image';

type DesignLayer = {
  id: string;
  kind: LayerKind;
  name: string;
  x: number; // percent 0..100
  y: number; // percent 0..100
  w: number; // percent 0..100
  h: number; // percent 0..100
  text?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  bg?: string;
  borderColor?: string;
  borderRadius?: number;
  opacity?: number;
  align?: 'left' | 'center' | 'right';
  vertical?: boolean;
  letterSpacing?: number;
  decorType?: string;
  imgUrl?: string;
  visible?: boolean;
};

type PosterTemplate = {
  id: string;
  name: string;
  category: string;
  sizeTag: '9:16 手机海报' | '3:4 小红书封面' | '1:1 电商主图' | '900×383 公众号首图' | '16:9 横版Banner';
  w: number;
  h: number;
  bgColor: string;
  bgGradient: string;
  bgImg?: string;
  layers: DesignLayer[];
};

const TEMPLATE_CATEGORIES = [
  '全部', '小红书封面', '电商主图', '活动促销', '喜报战报', '招聘招募',
  '公众号首图', '横版Banner', '餐饮美食', '教育培训', '企业宣传',
  '传统节日', '二十四节气', '放假通知', '热点小节', '公益热点',
];

const SIZE_TABS = [
  '全部尺寸', '9:16 手机海报', '3:4 小红书封面', '1:1 电商主图', '900×383 公众号首图', '16:9 横版Banner',
] as const;

const BG_PRESETS = [
  { id: 'rice', name: '宣纸暖白', color: '#faf7f2', grad: 'linear-gradient(160deg, #fbf9f5 0%, #f1ebe0 100%)' },
  { id: 'redgold', name: '红金庆典', color: '#8f191d', grad: 'linear-gradient(155deg, #9f1b20 0%, #5b0c10 100%)' },
  { id: 'obsidian', name: '高级黑曜', color: '#111113', grad: 'linear-gradient(155deg, #1d1e24 0%, #0d0e11 100%)' },
  { id: 'minimal', name: '极简米白', color: '#f6f5f2', grad: 'linear-gradient(180deg, #ffffff 0%, #f2f1ed 100%)' },
  { id: 'teal', name: '松石茶青', color: '#134e4a', grad: 'linear-gradient(155deg, #115e59 0%, #0a2e2c 100%)' },
  { id: 'amber', name: '焦糖琥珀', color: '#92400e', grad: 'linear-gradient(155deg, #b45309 0%, #451a03 100%)' },
  { id: 'grid', name: '建筑方格', color: '#f8fafc', grad: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px), linear-gradient(180deg, #ffffff, #f1f5f9)' },
  { id: 'blush', name: '暖粉晨曦', color: '#fdf2f8', grad: 'linear-gradient(160deg, #fff1f2 0%, #fce7f3 100%)' },
];

const VECTOR_DECOR = [
  { id: 'ribbon', name: '红金飘带', glyph: '〰', color: '#d97706' },
  { id: 'planet', name: '金色星球', glyph: '🪐', color: '#eab308' },
  { id: 'seal', name: '朱红印章', glyph: '印', color: '#dc2626' },
  { id: 'wheat', name: '荣誉麦穗', glyph: '✦', color: '#ca8a04' },
  { id: 'star', name: '爆款星标', glyph: '★', color: '#ef4444' },
  { id: 'arch', name: '拱门框线', glyph: '∩', color: '#78716c' },
  { id: 'corner', name: '极简角线框', glyph: '⌜⌟', color: '#18181b' },
  { id: 'divider', name: '对称分割线', glyph: '—◆—', color: '#52525b' },
  { id: 'glow', name: '暖光晕球', glyph: '◉', color: '#f59e0b' },
  { id: 'badge', name: '暖心光徽', glyph: '❖', color: '#ec4899' },
  { id: 'coupon', name: '券码标签', glyph: '¥ 券', color: '#dc2626' },
  { id: 'grid', name: '精密网格', glyph: '⊞', color: '#94a3b8' },
  { id: 'stamp', name: '认证圆章', glyph: '◎', color: '#0284c7' },
  { id: 'spark', name: '星芒闪烁', glyph: '✧', color: '#f59e0b' },
  { id: 'wave', name: '曲线底浪', glyph: '≈', color: '#0ea5e9' },
  { id: 'ring', name: '双环光圈', glyph: '◌', color: '#a855f7' },
];

const TEXT_PRESETS: { name: string; desc: string; layer: Partial<DesignLayer> }[] = [
  { name: '品牌视觉大标题', desc: '添加主标题', layer: { text: '造境美学 · 品牌视觉', fontSize: 44, fontWeight: 800, color: '#111113', align: 'center' } },
  { name: '副标题说明文案', desc: '添加副标题', layer: { text: '极简留白构图 · 商业级色彩体系', fontSize: 20, fontWeight: 500, color: '#52525b', align: 'center' } },
  { name: '正文段落文本内容', desc: '添加正文', layer: { text: '清晰易读的排版网格，支持多端无损高清导出。', fontSize: 15, fontWeight: 400, color: '#52525b', align: 'left' } },
  { name: '欢度佳节 · 礼遇全城', desc: '节日大字报', layer: { text: '欢度佳节 · 礼遇全城', fontSize: 42, fontWeight: 800, color: '#fde68a', align: 'center' } },
  { name: '¥ 199 限时特惠', desc: '促销价格签', layer: { kind: 'badge', text: '¥ 199 限时特惠', fontSize: 22, fontWeight: 800, color: '#ffffff', bg: '#dc2626', borderRadius: 999, align: 'center' } },
  { name: '东方美学竖排', desc: '竖排美学标题', layer: { text: '冬至阳生春又来', fontSize: 30, fontWeight: 700, color: '#1c1917', vertical: true, align: 'center' } },
  { name: 'OFFICIAL EDITION', desc: '品牌角标', layer: { kind: 'badge', text: 'OFFICIAL EDITION', fontSize: 12, fontWeight: 700, color: '#111113', bg: 'rgba(255,255,255,0.88)', borderColor: '#d4d4d8', borderRadius: 999, letterSpacing: 2, align: 'center' } },
  { name: 'DESIGN STUDIO', desc: '极简英文标', layer: { text: 'ZAOJING DESIGN STUDIO', fontSize: 13, fontWeight: 600, color: '#71717a', letterSpacing: 3, align: 'center' } },
];

const BUILTIN_IMAGES = [
  { name: '琥珀精华棚拍', url: '/ecommerce/ecom-scene.jpg' },
  { name: '极简石材主视觉', url: '/ecommerce/ecom-poster.jpg' },
  { name: '棚拍质感穿搭', url: '/ecommerce/ecom-model2.jpg' },
  { name: '焦糖复古室内', url: '/interior/after-vintage.jpg' },
  { name: '纯净白底商品', url: '/ecommerce/ecom-white.jpg' },
  { name: '暗黑奢感单品', url: '/ecommerce/ecom-black.jpg' },
];

function mkTemplate(
  id: string,
  name: string,
  category: string,
  sizeTag: PosterTemplate['sizeTag'],
  w: number,
  h: number,
  bgColor: string,
  bgGradient: string,
  title: string,
  sub: string,
  badge: string,
  accentColor: string,
  inkColor: string,
  bgImg?: string,
): PosterTemplate {
  return {
    id, name, category, sizeTag, w, h, bgColor, bgGradient, bgImg,
    layers: [
      { id: `${id}-b`, kind: 'badge', name: '顶部角标', x: 26, y: 7, w: 48, h: 6, text: badge, fontSize: 13, fontWeight: 700, color: inkColor === '#ffffff' ? '#111113' : '#ffffff', bg: accentColor, borderRadius: 999, align: 'center', visible: true, opacity: 100 },
      { id: `${id}-t`, kind: 'text', name: '主标题', x: 8, y: bgImg ? 64 : 26, w: 84, h: 16, text: title, fontSize: w > h ? 34 : 38, fontWeight: 800, color: inkColor, align: 'center', visible: true, opacity: 100 },
      { id: `${id}-s`, kind: 'text', name: '副标题说明', x: 12, y: bgImg ? 80 : 45, w: 76, h: 10, text: sub, fontSize: 16, fontWeight: 500, color: inkColor === '#ffffff' ? 'rgba(255,255,255,0.85)' : '#52525b', align: 'center', visible: true, opacity: 100 },
      { id: `${id}-f`, kind: 'text', name: '品牌落款', x: 20, y: 91, w: 60, h: 5, text: 'ZAOJING STUDIO', fontSize: 11, fontWeight: 600, color: inkColor === '#ffffff' ? 'rgba(255,255,255,0.68)' : '#71717a', letterSpacing: 2, align: 'center', visible: true, opacity: 90 },
    ],
  };
}

const TEMPLATES: PosterTemplate[] = [
  mkTemplate('t01', '美妆护肤测评 · 种草封面', '小红书封面', '3:4 小红书封面', 1242, 1660, '#faf7f2', 'linear-gradient(160deg,#fbf9f5,#eee6d8)', '秋冬修护精华实测', '敏感肌亲测 7 天稳护屏障 · 成分拆解', '小红书爆款封面', '#111113', '#ffffff', '/ecommerce/ecom-scene.jpg'),
  mkTemplate('t02', '极简穿搭 OOTD · 杂志封面', '小红书封面', '3:4 小红书封面', 1242, 1660, '#f4f4f5', 'linear-gradient(180deg,#ffffff,#e4e4e7)', '秋冬极简质感穿搭', '低饱和莫兰迪色系 · 显高显瘦公式', 'OOTD 杂志感', '#111113', '#ffffff', '/ecommerce/ecom-model2.jpg'),
  mkTemplate('t03', '轻奢护肤礼盒 · 1:1 电商主图', '电商主图', '1:1 电商主图', 1080, 1080, '#f8fafc', 'linear-gradient(145deg,#ffffff,#f1f5f9)', '玻色因修护精萃', '限时直降 ¥299 · 顺丰包邮次日达', '天猫旗舰首发', '#dc2626', '#ffffff', '/ecommerce/ecom-poster.jpg'),
  mkTemplate('t04', '暗黑奢感科技单品主图', '电商主图', '1:1 电商主图', 1080, 1080, '#111113', 'linear-gradient(155deg,#1f2027,#0c0d10)', '旗舰主动降噪', '40 小时超长续航 · 空间音频', '年度爆款', '#f59e0b', '#ffffff', '/ecommerce/ecom-black.jpg'),
  mkTemplate('t05', '双十二年终大促 · 红金主视觉', '活动促销', '9:16 手机海报', 1242, 2208, '#8f191d', 'linear-gradient(155deg,#b91c1c,#5b0c10)', '年终盛典 狂欢特惠', '全场满 300 减 60 · 会员折上再享 9 折', '限时 72 小时', '#fde68a', '#ffffff'),
  mkTemplate('t06', '业绩突破喜报 · 红金荣耀版', '喜报战报', '9:16 手机海报', 1242, 2208, '#7f1d1d', 'linear-gradient(155deg,#991b1b,#450a0a)', '单日成交破 1,000 万', '感谢每一位合作伙伴与客户的信任支持', '荣耀战报 · GOOD NEWS', '#fbbf24', '#ffffff'),
  mkTemplate('t07', '设计/研发高薪招聘海报', '招聘招募', '9:16 手机海报', 1242, 2208, '#ffffff', 'linear-gradient(160deg,#ffffff,#eff6ff)', 'WE ARE HIRING', '资深视觉设计师 / AI 算法工程师 · 弹性办公', '2026 人才招募', '#2563eb', '#111113'),
  mkTemplate('t08', '品牌产品周刊 · 极简首图', '公众号首图', '900×383 公众号首图', 900, 383, '#ffffff', 'linear-gradient(135deg,#fafafa,#e4e4e7)', 'AI 设计工作流深度复盘', '从草图到商业交付的 5 个关键提效节点', '深度专栏 VOL.18', '#111113', '#111113'),
  mkTemplate('t09', '电商首页大促主视觉横幅', '横版Banner', '16:9 横版Banner', 1920, 1080, '#111113', 'linear-gradient(135deg,#18181b,#27272a)', '冬季焕新 · 品质生活节', '全场满减叠加品牌券 · 立即抢先加购', 'OFFICIAL BANNER', '#f59e0b', '#ffffff', '/interior/after-vintage.jpg'),
  mkTemplate('t10', '精品手冲咖啡新品海报', '餐饮美食', '3:4 小红书封面', 1242, 1660, '#451a03', 'linear-gradient(155deg,#78350f,#291003)', '冬日焦糖海盐拿铁', '埃塞俄比亚耶加雪菲 · 现磨慢萃', '冬季限定上新', '#fde68a', '#ffffff'),
  mkTemplate('t11', 'AI 实战训练营招生简章', '教育培训', '9:16 手机海报', 1242, 2208, '#f8fafc', 'linear-gradient(160deg,#ffffff,#e0f2fe)', 'AIGC 商业视觉实战营', '4 周打通电商套图 / 包装刀版 / 视频全链', '早鸟名额限量', '#0284c7', '#111113'),
  mkTemplate('t12', '品牌年度发布会邀请函', '企业宣传', '9:16 手机海报', 1242, 2208, '#111113', 'linear-gradient(160deg,#1e293b,#09090b)', '造境 · 2026 视觉峰会', '上海 · 西岸艺术中心 · 诚邀莅临品鉴', 'INVITATION', '#e2e8f0', '#ffffff'),
  mkTemplate('t13', '中秋团圆 · 东方美学礼遇', '传统节日', '9:16 手机海报', 1242, 2208, '#134e4a', 'linear-gradient(160deg,#115e59,#042f2e)', '月满中秋 · 礼寄相思', '但愿人长久 千里共婵娟', '农历八月十五', '#fde68a', '#ffffff'),
  mkTemplate('t14', '冬至 · 节气东方美学', '二十四节气', '9:16 手机海报', 1242, 2208, '#faf7f2', 'linear-gradient(165deg,#fdfbf7,#e7dfd3)', '冬至 · 阳生春又来', '天时人事日相催 冬至阳生春又来', '二十四节气 · WINTER SOLSTICE', '#991b1b', '#1c1917'),
  mkTemplate('t15', '元旦 / 春节放假通知公告', '放假通知', '9:16 手机海报', 1242, 2208, '#fff7ed', 'linear-gradient(160deg,#fffbeb,#ffedd5)', '节日放假通知', '放假期间在线客服照常值守 · 节后按单顺序发货', '放假公告 · NOTICE', '#ea580c', '#1c1917'),
  mkTemplate('t16', '世界设计日 · 热点借势海报', '热点小节', '3:4 小红书封面', 1242, 1660, '#f4f4f5', 'linear-gradient(155deg,#ffffff,#e4e4e7)', '致敬每一个设计细节', '用精准结构与克制留白定义好产品', 'WORLD DESIGN DAY', '#111113', '#111113'),
  mkTemplate('t17', '绿色低碳环保 · 公益宣传', '公益热点', '9:16 手机海报', 1242, 2208, '#ecfdf5', 'linear-gradient(160deg,#f0fdf4,#dcfce7)', '减塑减碳 · 守护蔚蓝', '优先选用可降解牛皮纸与环保大豆油墨包装', '绿色公益倡议', '#15803d', '#064e3b'),
  mkTemplate('t18', '室内设计软装案例封面', '小红书封面', '3:4 小红书封面', 1242, 1660, '#faf7f2', 'linear-gradient(160deg,#faf7f2,#e7e5e4)', '118㎡ 焦糖法式改造', '推倒非承重墙后采光翻倍 · 附全屋色号', '全屋实拍案例', '#111113', '#ffffff', '/interior/after-vintage.jpg'),
];

const AI_TOOLS_GRID = [
  { id: 'crop', label: '裁剪' },
  { id: 'cutout', label: 'AI 抠图' },
  { id: 'color', label: '调色' },
  { id: 'filter', label: '滤镜' },
  { id: 'edit', label: 'AI 改图' },
  { id: 'erase', label: 'AI 消除' },
  { id: 'upscale', label: 'AI 变清晰' },
  { id: 'outpaint', label: 'AI 扩图' },
  { id: 'retext', label: 'AI 改字' },
  { id: 'split', label: '图文分层' },
  { id: 'vector', label: '转矢量' },
  { id: 'whitebg', label: '商品白底图' },
];

export default function GraphicStudio() {
  const nav = useNavigate();
  const ai = useAiConfig();
  const addAsset = useAssets((s) => s.add);
  const { theme, toggle: toggleTheme } = useTheme();

  const [rail, setRail] = useState<ToolRail>('templates');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [title, setTitle] = useState(TEMPLATES[0].name);
  const [tplCat, setTplCat] = useState('全部');
  const [sizeTab, setSizeTab] = useState<(typeof SIZE_TABS)[number]>('全部尺寸');
  const [q, setQ] = useState('');

  const [artW, setArtW] = useState(TEMPLATES[0].w);
  const [artH, setArtH] = useState(TEMPLATES[0].h);
  const [bgColor, setBgColor] = useState(TEMPLATES[0].bgColor);
  const [bgGradient, setBgGradient] = useState(TEMPLATES[0].bgGradient);
  const [bgImg, setBgImg] = useState<string>(TEMPLATES[0].bgImg || '');
  const [bgOpacity, setBgOpacity] = useState(100);
  const [bgFlipX, setBgFlipX] = useState(false);
  const [bgFilter, setBgFilter] = useState('none');
  const [layers, setLayers] = useState<DesignLayer[]>(TEMPLATES[0].layers);
  const [selectedId, setSelectedId] = useState<string>(TEMPLATES[0].layers[1]?.id || '');
  const [history, setHistory] = useState<DesignLayer[][]>([]);
  const [redoStack, setRedoStack] = useState<DesignLayer[][]>([]);
  const [zoom, setZoom] = useState(100);
  const [showLayerPop, setShowLayerPop] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTarget, setAiTarget] = useState<'bg' | 'layer'>('bg');
  const [aiBusy, setAiBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [drafts, setDrafts] = useState<{ id: string; name: string; at: string; data: any }[]>(() => {
    try { return JSON.parse(localStorage.getItem('zaojing:graphic_drafts') || '[]'); } catch { return []; }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const selectedLayer = useMemo(() => layers.find((l) => l.id === selectedId) || null, [layers, selectedId]);

  const filteredTemplates = useMemo(() => {
    return TEMPLATES.filter((t) => {
      if (tplCat !== '全部' && t.category !== tplCat) return false;
      if (sizeTab !== '全部尺寸' && t.sizeTag !== sizeTab) return false;
      if (q.trim() && !`${t.name} ${t.category} ${t.sizeTag}`.toLowerCase().includes(q.trim().toLowerCase())) return false;
      return true;
    });
  }, [tplCat, sizeTab, q]);

  const pushHist = (cur: DesignLayer[]) => {
    setHistory((h) => [...h.slice(-24), cur]);
    setRedoStack([]);
  };

  const updateLayer = (id: string, patch: Partial<DesignLayer>) => {
    pushHist(layers);
    setLayers((arr) => arr.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addLayer = (layer: Omit<DesignLayer, 'id'>) => {
    const id = `ly-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    pushHist(layers);
    setLayers((arr) => [...arr, { visible: true, opacity: 100, ...layer, id }]);
    setSelectedId(id);
  };

  const deleteLayer = (id: string) => {
    pushHist(layers);
    setLayers((arr) => arr.filter((l) => l.id !== id));
    if (selectedId === id) setSelectedId('');
  };

  const applyTemplate = (t: PosterTemplate) => {
    pushHist(layers);
    setTitle(t.name);
    setArtW(t.w);
    setArtH(t.h);
    setBgColor(t.bgColor);
    setBgGradient(t.bgGradient);
    setBgImg(t.bgImg || '');
    setBgOpacity(100);
    setBgFlipX(false);
    setBgFilter('none');
    setLayers(t.layers.map((l) => ({ ...l })));
    setSelectedId(t.layers[1]?.id || t.layers[0]?.id || '');
    setToast(`已载入模板：${t.name} (${t.w}×${t.h})`);
  };

  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [layers, ...r]);
    setHistory((h) => h.slice(0, -1));
    setLayers(prev);
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[0];
    setHistory((h) => [...h, layers]);
    setRedoStack((r) => r.slice(1));
    setLayers(next);
  };

  const onUploadImage = (files: FileList | null, asBg: boolean) => {
    const f = files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const url = String(r.result || '');
      if (!url) return;
      if (asBg) {
        setBgImg(url);
        setToast('已替换画板背景图 ✓');
      } else {
        addLayer({ kind: 'image', name: f.name.slice(0, 14), x: 20, y: 20, w: 60, h: 42, imgUrl: url, borderRadius: 12 });
        setToast('已添加图片图层 ✓');
      }
    };
    r.readAsDataURL(f);
  };

  const runAiBrush = async (customPrompt?: string) => {
    const p = (customPrompt || aiPrompt).trim() || `${title}，商业平面海报视觉底图，留白构图，无乱码文字`;
    setAiBusy(true);
    setToast('正在调用生图模型创作海报素材…');
    try {
      const ratioStr = artW === artH ? '1:1' : artW > artH ? '16:9' : '3:4';
      const urls = await generateImage({ type: 'image', prompt: p, model: ai.imageModel || 'muse-image-协议', ratio: ratioStr, size: `${artW}x${artH}`, count: 1 }, bgImg ? [bgImg] : []);
      if (urls[0]) {
        if (aiTarget === 'bg') setBgImg(urls[0]);
        else addLayer({ kind: 'image', name: 'AI 生成配图', x: 14, y: 18, w: 72, h: 44, imgUrl: urls[0], borderRadius: 12 });
        addAsset({ kind: 'image', title: `平面设计·${title.slice(0, 14)}`, url: urls[0] });
        setToast('AI 视觉生成完成并同步至画板与素材库 ✓');
      }
    } catch (e: any) {
      setToast(`AI 生成提示：${e?.message || e}`);
    } finally {
      setAiBusy(false);
    }
  };

  // 真实离线导出 2K 高清 PNG（Canvas2D 渲染全部图层 + 背景）
  const exportPng = async () => {
    const scale = Math.min(2, 1600 / Math.max(artW, artH));
    const cw = Math.round(artW * scale);
    const ch = Math.round(artH * scale);
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = bgColor || '#ffffff';
    ctx.fillRect(0, 0, cw, ch);

    if (bgImg) {
      try {
        const im = await new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image();
          i.crossOrigin = 'anonymous';
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = bgImg;
        });
        ctx.save();
        ctx.globalAlpha = bgOpacity / 100;
        if (bgFlipX) { ctx.translate(cw, 0); ctx.scale(-1, 1); }
        const sc = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
        ctx.drawImage(im, (cw - im.naturalWidth * sc) / 2, (ch - im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
        const grad = ctx.createLinearGradient(0, ch * 0.45, 0, ch);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.62)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      } catch { /* ignore */ }
    }

    for (const ly of layers) {
      if (ly.visible === false) continue;
      const lx = (ly.x / 100) * cw;
      const lyY = (ly.y / 100) * ch;
      const lw = (ly.w / 100) * cw;
      const lh = (ly.h / 100) * ch;
      ctx.save();
      ctx.globalAlpha = (ly.opacity ?? 100) / 100;
      if (ly.bg && ly.bg !== 'transparent') {
        ctx.fillStyle = ly.bg;
        ctx.beginPath();
        ctx.roundRect(lx, lyY, lw, lh, Math.min(lh / 2, (ly.borderRadius || 0) * scale));
        ctx.fill();
      }
      if (ly.borderColor) {
        ctx.strokeStyle = ly.borderColor;
        ctx.lineWidth = Math.max(1.5, 2 * scale);
        ctx.strokeRect(lx, lyY, lw, lh);
      }
      if (ly.kind === 'image' && ly.imgUrl) {
        try {
          const im = await new Promise<HTMLImageElement>((res, rej) => {
            const i = new Image();
            i.crossOrigin = 'anonymous';
            i.onload = () => res(i);
            i.onerror = rej;
            i.src = ly.imgUrl!;
          });
          ctx.drawImage(im, lx, lyY, lw, lh);
        } catch { /* ignore */ }
      } else if (ly.text) {
        const fs = Math.round((ly.fontSize || 24) * (cw / 420));
        ctx.font = `${ly.fontWeight || 700} ${fs}px "Inter","PingFang SC","Microsoft YaHei UI",sans-serif`;
        ctx.fillStyle = ly.color || '#111113';
        ctx.textAlign = ly.align || 'center';
        ctx.textBaseline = 'middle';
        const tx = ly.align === 'left' ? lx + 8 : ly.align === 'right' ? lx + lw - 8 : lx + lw / 2;
        ctx.fillText(ly.text, tx, lyY + lh / 2, lw - 12);
      }
      ctx.restore();
    }

    const url = cv.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `zaojing-${title.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}-${cw}x${ch}.png`;
    a.click();
    addAsset({ kind: 'image', title: `平面海报·${title.slice(0, 16)}`, url });
    setToast(`✓ 已导出高清无水印 PNG (${cw}×${ch} px) 并同步存入素材库`);
  };

  const exportSvg = () => {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const nodes = layers
      .filter((l) => l.visible !== false)
      .map((l) => {
        const x = Math.round((l.x / 100) * artW);
        const y = Math.round((l.y / 100) * artH);
        const w = Math.round((l.w / 100) * artW);
        const h = Math.round((l.h / 100) * artH);
        const rect = l.bg && l.bg !== 'transparent' ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${l.borderRadius || 0}" fill="${l.bg}" />` : '';
        const txt = l.text ? `<text x="${x + w / 2}" y="${y + h / 2}" fill="${l.color || '#111113'}" font-size="${Math.round((l.fontSize || 24) * (artW / 420))}" font-weight="${l.fontWeight || 700}" text-anchor="middle" dominant-baseline="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif">${esc(l.text)}</text>` : '';
        return `${rect}${txt}`;
      })
      .join('\n  ');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${artW}" height="${artH}" viewBox="0 0 ${artW} ${artH}">\n  <rect width="100%" height="100%" fill="${bgColor}" />\n  ${nodes}\n</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `zaojing-${title.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.svg`;
    a.click();
    setToast(`✓ 已导出矢量 SVG (${artW}×${artH})`);
  };

  const saveDraft = () => {
    const entry = {
      id: `dr-${Date.now().toString(36)}`,
      name: title,
      at: new Date().toLocaleTimeString(),
      data: { title, artW, artH, bgColor, bgGradient, bgImg, layers },
    };
    const next = [entry, ...drafts].slice(0, 12);
    setDrafts(next);
    try { localStorage.setItem('zaojing:graphic_drafts', JSON.stringify(next)); } catch { /* ignore */ }
    setToast('✓ 已保存当前设计工程至本地草稿箱');
  };

  // 计算画板居中展示尺寸
  const maxStageW = 540;
  const maxStageH = 620;
  const aspect = artW / artH;
  let dispW = maxStageW;
  let dispH = dispW / aspect;
  if (dispH > maxStageH) {
    dispH = maxStageH;
    dispW = dispH * aspect;
  }
  dispW = Math.round(dispW * (zoom / 100));
  dispH = Math.round(dispH * (zoom / 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)', color: 'var(--text)', overflow: 'hidden' }}>
      <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={(e) => { onUploadImage(e.target.files, false); e.target.value = ''; }} />
      <input ref={bgFileRef} type="file" accept="image/*" hidden onChange={(e) => { onUploadImage(e.target.files, true); e.target.value = ''; }} />

      {/* 顶栏 52px（1:1 对齐 AI Fantas /design） */}
      <header style={{ height: 52, padding: '0 14px', borderBottom: '1px solid var(--line)', background: 'var(--card)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button className="btn" style={{ padding: '5px 10px', fontSize: 12.5 }} onClick={() => nav('/')}>← 工作台</button>
          <span style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap' }}>平面设计台</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ width: 220, padding: '4px 10px', fontSize: 12.5 }}
          />
          <span className="tag" style={{ fontSize: 11 }}>本地实时保存</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn ghost" style={{ padding: '4px 9px', fontSize: 12 }} disabled={!history.length} onClick={undo} title="撤销">↶ 撤销</button>
          <button className="btn ghost" style={{ padding: '4px 9px', fontSize: 12 }} disabled={!redoStack.length} onClick={redo} title="重做">↷ 重做</button>
          <span className="tag num" style={{ fontSize: 12 }}>{artW} × {artH} px</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={toggleTheme}>
            {theme === 'dark' ? '亮色' : '深色'}
          </button>
          <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => { setRail('ai'); setDrawerOpen(true); }}>
            ✦ AI 图文分层
          </button>
          <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={exportSvg}>导出 SVG</button>
          <button className="btn primary" style={{ padding: '5px 14px', fontSize: 12.5 }} onClick={exportPng}>↓ 导出下载 PNG</button>
        </div>
      </header>

      {/* 主三栏：64px 工具轨 | 280px 资源抽屉 | 中间画板舞台 | 296px 右侧属性检查器 */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        {/* 1. 极窄工具轨 64px (8 项) */}
        <aside style={{ width: 64, borderRight: '1px solid var(--line)', background: 'var(--card)', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 4px', gap: 6, flexShrink: 0 }}>
          {([
            ['add', '＋', '添加'],
            ['templates', '⊞', '模板'],
            ['elements', '❖', '素材'],
            ['text', 'T', '文字'],
            ['images', '◫', '图片'],
            ['background', '◐', '背景'],
            ['ai', '✦', 'AI妙笔'],
            ['mine', '▤', '我的'],
          ] as [ToolRail, string, string][]).map(([id, ic, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => { setRail(id); setDrawerOpen(true); }}
              style={{
                width: 52, height: 50, borderRadius: 10, border: 'none', cursor: 'pointer',
                background: rail === id && drawerOpen ? 'var(--cta-bg)' : 'transparent',
                color: rail === id && drawerOpen ? 'var(--cta-fg)' : 'var(--muted)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                fontSize: 11, fontWeight: rail === id ? 600 : 500,
              }}
            >
              <span style={{ fontSize: 15, lineHeight: 1 }}>{ic}</span>
              <span>{lbl}</span>
            </button>
          ))}
        </aside>

        {/* 2. 左侧资源抽屉 284px */}
        {drawerOpen && (
          <aside style={{ width: 284, borderRight: '1px solid var(--line)', background: 'var(--card)', display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: 0 }}>
            <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>
                {rail === 'templates' ? '商业海报与封面模板' : rail === 'add' ? '快速添加元素' : rail === 'elements' ? '矢量装饰素材库 (16)' : rail === 'text' ? '文字预设组合 (8)' : rail === 'images' ? '图片素材' : rail === 'background' ? '画板背景预设' : rail === 'ai' ? 'AI 妙笔生图' : '我的设计工程'}
              </strong>
              <button className="btn ghost" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setDrawerOpen(false)}>收起</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rail === 'templates' && (
                <>
                  <input className="input" style={{ padding: '6px 10px', fontSize: 12 }} placeholder="搜索模板 / 场景 / 尺寸..." value={q} onChange={(e) => setQ(e.target.value)} />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {TEMPLATE_CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTplCat(c)}
                        style={{
                          padding: '3px 8px', borderRadius: 999, fontSize: 11, cursor: 'pointer',
                          border: '1px solid var(--line)',
                          background: tplCat === c ? 'var(--cta-bg)' : 'var(--card-2)',
                          color: tplCat === c ? 'var(--cta-fg)' : 'var(--muted)',
                        }}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {SIZE_TABS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSizeTab(s)}
                        style={{
                          padding: '2px 7px', borderRadius: 6, fontSize: 10.5, cursor: 'pointer',
                          border: '1px solid var(--line)',
                          background: sizeTab === s ? 'var(--accent)' : 'transparent',
                          color: sizeTab === s ? '#fff' : 'var(--muted)',
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {filteredTemplates.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => applyTemplate(t)}
                        style={{
                          padding: 0, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)',
                          background: 'var(--card-2)', cursor: 'pointer', textAlign: 'left',
                        }}
                      >
                        <div style={{ height: 116, background: t.bgImg ? `url(${t.bgImg}) center/cover` : t.bgGradient, position: 'relative', display: 'flex', alignItems: 'flex-end', padding: 8 }}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: t.bgImg || t.bgColor.startsWith('#1') || t.bgColor.startsWith('#4') || t.bgColor.startsWith('#7') || t.bgColor.startsWith('#8') ? '#fff' : '#111113', textShadow: t.bgImg ? '0 1px 4px rgba(0,0,0,0.65)' : 'none', lineHeight: 1.25 }}>
                            {t.layers[1]?.text || t.name}
                          </div>
                        </div>
                        <div style={{ padding: '6px 7px' }}>
                          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</div>
                          <div className="num" style={{ fontSize: 10, color: 'var(--muted)' }}>{t.category} · {t.w}×{t.h}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {rail === 'add' && (
                <>
                  <button className="btn primary" onClick={() => fileInputRef.current?.click()}>↑ 上传本地图片到画布</button>
                  <button className="btn" onClick={() => addLayer({ kind: 'text', name: '新增标题', x: 15, y: 20, w: 70, h: 12, text: '双击或右侧编辑标题', fontSize: 32, fontWeight: 800, color: '#111113', align: 'center' })}>
                    T 添加可编辑标题文字
                  </button>
                  <hr className="sep" />
                  <span className="label">基础几何形状</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button className="btn" onClick={() => addLayer({ kind: 'shape', name: '圆角矩形', x: 20, y: 30, w: 60, h: 20, bg: 'rgba(17,17,19,0.08)', borderColor: '#111113', borderRadius: 16 })}>圆角矩形</button>
                    <button className="btn" onClick={() => addLayer({ kind: 'badge', name: '胶囊标签', x: 28, y: 14, w: 44, h: 7, text: '限时特惠', fontSize: 14, fontWeight: 700, color: '#fff', bg: '#111113', borderRadius: 999, align: 'center' })}>胶囊标签</button>
                    <button className="btn" onClick={() => addLayer({ kind: 'shape', name: '正圆形', x: 35, y: 35, w: 30, h: 22, bg: 'rgba(245,158,11,0.22)', borderColor: '#f59e0b', borderRadius: 999 })}>正圆形</button>
                    <button className="btn" onClick={() => addLayer({ kind: 'shape', name: '极简线框', x: 8, y: 8, w: 84, h: 84, bg: 'transparent', borderColor: '#d4d4d8', borderRadius: 12 })}>极简线框</button>
                  </div>
                </>
              )}

              {rail === 'elements' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {VECTOR_DECOR.map((d) => (
                    <button
                      key={d.id}
                      className="btn"
                      style={{ flexDirection: 'column', gap: 4, padding: '12px 6px' }}
                      onClick={() => addLayer({ kind: 'decor', name: d.name, x: 36, y: 24, w: 28, h: 12, text: d.glyph, fontSize: 28, fontWeight: 700, color: d.color, align: 'center', decorType: d.id })}
                    >
                      <span style={{ fontSize: 20, color: d.color }}>{d.glyph}</span>
                      <span style={{ fontSize: 11 }}>{d.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {rail === 'text' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {TEXT_PRESETS.map((tp) => (
                    <button
                      key={tp.name}
                      className="btn"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '10px 12px', gap: 2 }}
                      onClick={() => addLayer({ kind: 'text', name: tp.desc, x: 10, y: 35, w: 80, h: 12, align: 'center', ...tp.layer })}
                    >
                      <strong style={{ fontSize: 13 }}>{tp.name}</strong>
                      <span className="small muted">{tp.desc}</span>
                    </button>
                  ))}
                </div>
              )}

              {rail === 'images' && (
                <>
                  <button className="btn primary" onClick={() => fileInputRef.current?.click()}>↑ 上传本地图片 (PNG/JPG/SVG)</button>
                  <span className="label">内置商业视觉配图</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {BUILTIN_IMAGES.map((im) => (
                      <button
                        key={im.name}
                        type="button"
                        style={{ padding: 0, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--card-2)', cursor: 'pointer' }}
                        onClick={() => addLayer({ kind: 'image', name: im.name, x: 15, y: 18, w: 70, h: 40, imgUrl: im.url, borderRadius: 12 })}
                      >
                        <img src={im.url} alt={im.name} style={{ width: '100%', height: 78, objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: '4px 6px', fontSize: 11, color: 'var(--text)' }}>{im.name}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {rail === 'background' && (
                <>
                  <button className="btn primary" onClick={() => bgFileRef.current?.click()}>↑ 上传自定义背景图</button>
                  <span className="label">配色与质感肌理 (8 套)</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {BG_PRESETS.map((bp) => (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => { setBgColor(bp.color); setBgGradient(bp.grad); setBgImg(''); setToast(`已切换背景：${bp.name}`); }}
                        style={{ padding: 0, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)', cursor: 'pointer', background: 'var(--card-2)' }}
                      >
                        <div style={{ height: 54, background: bp.grad }} />
                        <div style={{ padding: '5px 6px', fontSize: 11, color: 'var(--text)' }}>{bp.name}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {rail === 'ai' && (
                <>
                  <span className="label">AI 妙笔生图描述</span>
                  <textarea className="textarea" rows={4} value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="描述你想要的海报背景或主体元素（如：极简大理石展台、暖阳折射光影、留白上方标题区）" />
                  <div className="row" style={{ gap: 6 }}>
                    <button className={`btn ${aiTarget === 'bg' ? 'primary' : ''}`} style={{ flex: 1, fontSize: 12 }} onClick={() => setAiTarget('bg')}>设为海报背景</button>
                    <button className={`btn ${aiTarget === 'layer' ? 'primary' : ''}`} style={{ flex: 1, fontSize: 12 }} onClick={() => setAiTarget('layer')}>插入配图图层</button>
                  </div>
                  <button className="btn primary" disabled={aiBusy} onClick={() => runAiBrush()}>
                    {aiBusy ? 'AI 创作中…' : '✦ 立即 AI 生成'}
                  </button>
                </>
              )}

              {rail === 'mine' && (
                <>
                  <button className="btn primary" onClick={saveDraft}>💾 保存当前作品到草稿箱</button>
                  {drafts.length === 0 ? (
                    <p className="small muted">暂无已保存草稿，点击上方按钮可随时本地存档。</p>
                  ) : (
                    drafts.map((dr) => (
                      <div key={dr.id} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{dr.name}</div>
                          <div className="small muted">{dr.at}</div>
                        </div>
                        <button
                          className="btn"
                          style={{ padding: '3px 8px', fontSize: 11.5 }}
                          onClick={() => {
                            const d = dr.data;
                            setTitle(d.title); setArtW(d.artW); setArtH(d.artH);
                            setBgColor(d.bgColor); setBgGradient(d.bgGradient); setBgImg(d.bgImg || '');
                            setLayers(d.layers || []);
                            setToast(`已恢复草稿：${dr.name}`);
                          }}
                        >
                          载入
                        </button>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </aside>
        )}

        {/* 3. 中间交互画板舞台 */}
        <main
          style={{
            flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'radial-gradient(circle, rgba(15,23,42,0.11) 1px, transparent 1px) 0 0 / 20px 20px, var(--card-2)',
            overflow: 'auto', padding: 24,
          }}
          onClick={() => setSelectedId('')}
        >
          {toast && (
            <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 20, padding: '6px 14px', borderRadius: 999, background: 'var(--card)', border: '1px solid var(--line)', boxShadow: '0 8px 20px rgba(0,0,0,0.08)', fontSize: 12, fontWeight: 500 }}>
              {toast}
            </div>
          )}

          {/* 居中画板 */}
          <div
            style={{
              width: dispW, height: dispH, position: 'relative', overflow: 'hidden',
              background: bgGradient || bgColor, borderRadius: 6,
              boxShadow: '0 20px 48px rgba(15, 23, 42, 0.14)',
              border: '1px solid var(--line)', flexShrink: 0,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {bgImg && (
              <>
                <img
                  src={bgImg}
                  alt="背景"
                  style={{
                    position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
                    opacity: bgOpacity / 100, transform: bgFlipX ? 'scaleX(-1)' : 'none', filter: bgFilter,
                  }}
                />
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.04) 35%, rgba(0,0,0,0.62) 100%)', pointerEvents: 'none' }} />
              </>
            )}

            {layers.filter((l) => l.visible !== false).map((ly) => {
              const isSel = ly.id === selectedId;
              return (
                <div
                  key={ly.id}
                  onClick={(e) => { e.stopPropagation(); setSelectedId(ly.id); }}
                  style={{
                    position: 'absolute',
                    left: `${ly.x}%`, top: `${ly.y}%`, width: `${ly.w}%`, height: `${ly.h}%`,
                    display: 'flex', alignItems: 'center',
                    justifyContent: ly.align === 'left' ? 'flex-start' : ly.align === 'right' ? 'flex-end' : 'center',
                    background: ly.bg || 'transparent',
                    border: isSel ? '2px solid #2563eb' : ly.borderColor ? `1.5px solid ${ly.borderColor}` : '1px solid transparent',
                    borderRadius: ly.borderRadius || 0,
                    opacity: (ly.opacity ?? 100) / 100,
                    cursor: 'pointer',
                    padding: ly.kind === 'badge' ? '2px 10px' : 2,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                  }}
                >
                  {ly.kind === 'image' && ly.imgUrl ? (
                    <img src={ly.imgUrl} alt={ly.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: ly.borderRadius || 0 }} />
                  ) : (
                    <span
                      style={{
                        color: ly.color || '#111113',
                        fontSize: Math.max(10, Math.round((ly.fontSize || 24) * (dispW / 420))),
                        fontWeight: ly.fontWeight || 700,
                        letterSpacing: ly.letterSpacing ? `${ly.letterSpacing}px` : undefined,
                        writingMode: ly.vertical ? 'vertical-rl' : 'horizontal-tb',
                        textAlign: ly.align || 'center',
                        lineHeight: 1.25,
                        wordBreak: 'break-word',
                      }}
                    >
                      {ly.text}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 左下浮条：图层面板 + 画板信息 */}
          <div style={{ position: 'absolute', left: 16, bottom: 14, display: 'flex', alignItems: 'center', gap: 6, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 999, padding: '4px 10px', fontSize: 12 }}>
            <button type="button" className="btn ghost" style={{ padding: '2px 8px', fontSize: 11.5 }} onClick={() => setShowLayerPop((v) => !v)}>
              图层面板 ({layers.length})
            </button>
            <span className="muted">画板 1 / 1</span>
            <span className="muted">· 无水印高清导出</span>
          </div>

          {showLayerPop && (
            <div style={{ position: 'absolute', left: 16, bottom: 54, width: 240, maxHeight: 280, overflowY: 'auto', background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, padding: 10, boxShadow: '0 12px 28px rgba(0,0,0,0.12)', zIndex: 25 }} onClick={(e) => e.stopPropagation()}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 12.5 }}>图层管理 ({layers.length})</strong>
                <button className="btn ghost" style={{ padding: '1px 6px', fontSize: 11 }} onClick={() => setShowLayerPop(false)}>✕</button>
              </div>
              {layers.map((ly) => (
                <div
                  key={ly.id}
                  onClick={() => setSelectedId(ly.id)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 7px', borderRadius: 8, cursor: 'pointer', background: selectedId === ly.id ? 'var(--card-2)' : 'transparent', fontSize: 12 }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ly.name}</span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 11 }} onClick={(e) => { e.stopPropagation(); updateLayer(ly.id, { visible: ly.visible === false }); }}>
                      {ly.visible === false ? '显' : '隐'}
                    </button>
                    <button type="button" style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 11 }} onClick={(e) => { e.stopPropagation(); deleteLayer(ly.id); }}>
                      删
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 右下缩放浮条 */}
          <div style={{ position: 'absolute', right: 16, bottom: 14, display: 'flex', alignItems: 'center', gap: 6, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 999, padding: '4px 10px', fontSize: 12 }}>
            <button type="button" className="btn ghost" style={{ padding: '1px 6px' }} onClick={() => setZoom((z) => Math.max(50, z - 10))}>−</button>
            <span className="num">{zoom}%</span>
            <button type="button" className="btn ghost" style={{ padding: '1px 6px' }} onClick={() => setZoom((z) => Math.min(150, z + 10))}>＋</button>
          </div>
        </main>

        {/* 4. 右侧属性检查器 296px */}
        <aside style={{ width: 296, borderLeft: '1px solid var(--line)', background: 'var(--card)', overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 14, flexShrink: 0 }}>
          {selectedLayer ? (
            <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 13.5 }}>图层属性 · {selectedLayer.name}</strong>
                <button className="btn ghost" style={{ padding: '2px 7px', fontSize: 11, color: '#dc2626' }} onClick={() => deleteLayer(selectedLayer.id)}>删除</button>
              </div>
              {selectedLayer.kind !== 'image' && selectedLayer.kind !== 'shape' && (
                <div>
                  <span className="label">文字内容</span>
                  <textarea className="textarea" rows={2} value={selectedLayer.text || ''} onChange={(e) => updateLayer(selectedLayer.id, { text: e.target.value })} />
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <span className="label">横坐标 X (%)</span>
                  <input type="number" className="input num" value={selectedLayer.x} onChange={(e) => updateLayer(selectedLayer.id, { x: Number(e.target.value) })} />
                </div>
                <div>
                  <span className="label">纵坐标 Y (%)</span>
                  <input type="number" className="input num" value={selectedLayer.y} onChange={(e) => updateLayer(selectedLayer.id, { y: Number(e.target.value) })} />
                </div>
                <div>
                  <span className="label">宽度 (%)</span>
                  <input type="number" className="input num" value={selectedLayer.w} onChange={(e) => updateLayer(selectedLayer.id, { w: Number(e.target.value) })} />
                </div>
                <div>
                  <span className="label">字号 (px)</span>
                  <input type="number" className="input num" value={selectedLayer.fontSize || 24} onChange={(e) => updateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })} />
                </div>
              </div>
              <div className="row" style={{ gap: 10 }}>
                <label className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  字色 <input type="color" value={selectedLayer.color?.startsWith('#') ? selectedLayer.color : '#111113'} onChange={(e) => updateLayer(selectedLayer.id, { color: e.target.value })} />
                </label>
                <label className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  底色 <input type="color" value={selectedLayer.bg?.startsWith('#') ? selectedLayer.bg : '#ffffff'} onChange={(e) => updateLayer(selectedLayer.id, { bg: e.target.value })} />
                </label>
              </div>
              <div>
                <span className="label">不透明度 ({selectedLayer.opacity ?? 100}%)</span>
                <input type="range" min={10} max={100} value={selectedLayer.opacity ?? 100} onChange={(e) => updateLayer(selectedLayer.id, { opacity: Number(e.target.value) })} style={{ width: '100%' }} />
              </div>
            </>
          ) : (
            <>
              <div>
                <strong style={{ fontSize: 13.5 }}>画板尺寸</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
                  {[
                    ['9:16 海报', 1242, 2208],
                    ['3:4 小红书', 1242, 1660],
                    ['1:1 主图', 1080, 1080],
                    ['公众号首图', 900, 383],
                    ['16:9 横幅', 1920, 1080],
                  ].map(([lbl, w, h]) => (
                    <button
                      key={String(lbl)}
                      className={`btn ${artW === w && artH === h ? 'primary' : ''}`}
                      style={{ fontSize: 11.5, padding: '5px 8px' }}
                      onClick={() => { setArtW(Number(w)); setArtH(Number(h)); }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong style={{ fontSize: 13.5 }}>背景图与 AI 处理</strong>
                  <div className="row" style={{ gap: 4 }}>
                    <button className="btn ghost" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setBgFlipX((v) => !v)}>水平翻转</button>
                    <button className="btn ghost" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => bgFileRef.current?.click()}>替换</button>
                    {bgImg && <button className="btn ghost" style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => setBgImg('')}>清除</button>}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {AI_TOOLS_GRID.map((t) => (
                    <button
                      key={t.id}
                      className="btn"
                      style={{ fontSize: 11, padding: '6px 4px', justifyContent: 'center' }}
                      onClick={() => {
                        if (t.id === 'filter') setBgFilter((f) => (f === 'none' ? 'contrast(1.1) saturate(1.15)' : f.includes('contrast') ? 'grayscale(0.35)' : 'none'));
                        else if (t.id === 'color') setBgFilter((f) => (f.includes('brightness') ? 'none' : 'brightness(1.08) saturate(1.1)'));
                        else { setRail('ai'); setDrawerOpen(true); setAiPrompt(`${t.label}：优化当前「${title}」画面质感与构图`); }
                        setToast(`已触发「${t.label}」工具`);
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="label">背景不透明度 ({bgOpacity}%)</span>
                <input type="range" min={10} max={100} value={bgOpacity} onChange={(e) => setBgOpacity(Number(e.target.value))} style={{ width: '100%' }} />
              </div>

              <div>
                <span className="label">画板底色</span>
                <div className="row" style={{ gap: 8 }}>
                  <input type="color" value={bgColor} onChange={(e) => { setBgColor(e.target.value); setBgGradient(''); }} />
                  <span className="num small muted">{bgColor}</span>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
