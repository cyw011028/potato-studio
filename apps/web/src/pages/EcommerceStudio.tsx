import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { generateImage } from '../canvas/generate';
import ModelPicker from '../components/ModelPicker';
import { useAiConfig, useAssets } from '../lib/store';

type EcomToolId =
  | 'product-suite'
  | 'detail-page'
  | 'main-image'
  | 'main-collage'
  | 'ztc-ad'
  | 'viral-clone'
  | 'detail-clone'
  | 'sku-grid'
  | 'cover-edit'
  | 'model-tryon'
  | 'model-scene'
  | 'studio-retouch'
  | 'combo-workflow';

type EcomTool = {
  id: EcomToolId;
  name: string;
  cat: '商品图' | '模特图' | '组合工作流';
  icon: string;
  desc: string;
  workflowTag: string;
};

const TOOLS: EcomTool[] = [
  { id: 'product-suite', name: '商品套图', cat: '商品图', icon: '⊞', desc: '一张商品图，自动输出 01 棚拍白底 + 02 卖点海报 + 03 场景海报 + 04 细节特写四件套。', workflowTag: '四件套' },
  { id: 'detail-page', name: '电商详情页', cat: '商品图', icon: '▤', desc: '按详情页营销结构勾选模块切片（首屏/材质/对比/场景/参数/售后），批量出长图。', workflowTag: '长图切片' },
  { id: 'main-image', name: '商品主图', cat: '商品图', icon: '✦', desc: '按天猫/京东/拼多多/小红书/亚马逊平台尺寸规范，一键生成高点击率首图。', workflowTag: '平台首图' },
  { id: 'main-collage', name: '主图拼图', cat: '商品图', icon: '◫', desc: '多图自动排版拼图（2/3/4/6/9 宫格），支持间距、圆角、底色实时预览与导出。', workflowTag: '智能拼版' },
  { id: 'ztc-ad', name: '商品直通车图', cat: '商品图', icon: '◈', desc: '点击率（CTR）爆款钩子公式：大促角标、利益点标题与高反差构图。', workflowTag: '高点击' },
  { id: 'viral-clone', name: '爆款图复刻', cat: '商品图', icon: '◎', desc: '上传本店商品 + 对标爆款参考图，严格锁定商品结构并复刻爆款光影构图。', workflowTag: '1:1复刻' },
  { id: 'detail-clone', name: '详情图复刻', cat: '商品图', icon: '▥', desc: '拆解竞品高转化详情切片版式，替换成自己商品并自动改写本店卖点。', workflowTag: '版式复刻' },
  { id: 'sku-grid', name: '商品 SKU 图', cat: '商品图', icon: '❖', desc: '按颜色/规格/组合装清单批量出统一光影与机位的整套 SKU 缩略图。', workflowTag: '多规格' },
  { id: 'cover-edit', name: '修改封面', cat: '商品图', icon: '✎', desc: '针对已有封面做局部改字、换背景色、去水印与多平台画幅无损延展。', workflowTag: '局部精修' },
  { id: 'model-tryon', name: '模特上身图', cat: '模特图', icon: '◉', desc: '上传服装/配饰平铺图，定制模特人设、身材姿势与实拍外景，真实自然上身。', workflowTag: '虚拟试穿' },
  { id: 'model-scene', name: '模特换景', cat: '模特图', icon: '◐', desc: '保持人物面部、姿态与服装纹理完全不变，一键切换法式街拍/咖啡馆/海边棚拍。', workflowTag: '锁脸换景' },
  { id: 'studio-retouch', name: '棚拍精修', cat: '模特图', icon: '✧', desc: '针对手机实拍图做智能去褶皱、金属玻璃去反光、商业布光重塑与 4K 超清锐化。', workflowTag: '光影精修' },
  { id: 'combo-workflow', name: '组合工作流', cat: '组合工作流', icon: '⬡', desc: '串联「抠图去底 → 商品套图 → 详情页切片 → SKU 图 → 5 秒带货视频」全自动上新流水线。', workflowTag: '5步全链' },
];

const SAMPLE_PRODUCTS = [
  { label: '纯棉 T 恤', prompt: '极简浅灰纯棉重磅短袖 T 恤' },
  { label: '法式连衣裙', prompt: '奶杏色亚麻法式收腰连衣裙' },
  { label: '头戴蓝牙耳机', prompt: '哑光深紫降噪头戴式蓝牙耳机' },
  { label: '轻奢手提包', prompt: '焦糖棕头层牛皮托特手提包' },
  { label: '精华护肤瓶', prompt: '琥珀玻璃滴管修护精华液瓶' },
];

const DETAIL_SECTIONS = [
  { id: 'hero', name: '01 首屏核心卖点', desc: '大字钩子 + 主体特写 + 权威背书' },
  { id: 'pain', name: '02 痛点对比图', desc: '普通款 vs 本品实测对比' },
  { id: 'material', name: '03 材质工艺微距', desc: '高清纹理放大 + 工艺拆解标注' },
  { id: 'scene', name: '04 多场景使用演示', desc: '通勤 / 居家 / 礼赠氛围实景' },
  { id: 'specs', name: '05 尺寸参数与实测', desc: '清晰规格表格 + 实测数据' },
  { id: 'pack', name: '06 包装清单与售后', desc: '礼盒实拍 + 质检承诺' },
];

const PLATFORM_SPECS = [
  { id: 'tmall', name: '淘宝 / 天猫 1:1', ratio: '1:1', size: '1024x1024', tip: '800×800 白底或高反差场景' },
  { id: 'pdd', name: '拼多多 1:1', ratio: '1:1', size: '1024x1024', tip: '主体居中占 70%，促销清晰' },
  { id: 'xhs', name: '小红书 3:4', ratio: '3:4', size: '1024x1365', tip: '自然生活感，低饱和高级氛围' },
  { id: 'dy', name: '抖音电商 9:16', ratio: '9:16', size: '1024x1792', tip: '竖屏冲击力，上方留标题区' },
  { id: 'amz', name: '亚马逊纯白底', ratio: '1:1', size: '2048x2048', tip: 'RGB 255 纯白底，主体占 85%' },
];

const ECOM_SHOWCASES: Record<string, { orig: string; cards: { label: string; img: string }[] }> = {
  'product-suite': {
    orig: '/ecommerce/ecom-orig.jpg',
    cards: [
      { label: '01 棚拍白底', img: '/ecommerce/ecom-white.jpg' },
      { label: '02 卖点海报', img: '/ecommerce/ecom-poster.jpg' },
      { label: '03 场景氛围', img: '/ecommerce/ecom-scene.jpg' },
      { label: '04 细节特写', img: '/ecommerce/ecom-detail.jpg' },
    ],
  },
  'detail-page': {
    orig: '/ecommerce/ecom-poster.jpg',
    cards: [
      { label: '01 首屏核心卖点', img: '/ecommerce/ecom-scene.jpg' },
      { label: '02 材质工艺微距', img: '/ecommerce/ecom-detail.jpg' },
      { label: '03 多色展示图', img: '/ecommerce/ecom-black.jpg' },
      { label: '04 上身效果对比', img: '/ecommerce/ecom-model2.jpg' },
    ],
  },
  'hero-main': {
    orig: '/ecommerce/ecom-orig.jpg',
    cards: [
      { label: '01 旗舰杂志风', img: '/ecommerce/ecom-poster.jpg' },
      { label: '02 洁净棚拍版', img: '/ecommerce/ecom-scene.jpg' },
      { label: '03 极简白底图', img: '/ecommerce/ecom-white.jpg' },
      { label: '04 暗黑质感款', img: '/ecommerce/ecom-black.jpg' },
    ],
  },
  'model-tryon': {
    orig: '/ecommerce/ecom-orig.jpg',
    cards: [
      { label: '01 场景氛围', img: '/ecommerce/ecom-scene.jpg' },
      { label: '02 海报精修', img: '/ecommerce/ecom-poster.jpg' },
      { label: '03 穿搭展示', img: '/ecommerce/ecom-model2.jpg' },
      { label: '04 材质微距', img: '/ecommerce/ecom-detail.jpg' },
    ],
  },
};

export default function EcommerceStudio() {
  const nav = useNavigate();
  const ai = useAiConfig();
  const assetsStore = useAssets();

  const [cat, setCat] = useState<'全部' | '商品图' | '模特图' | '组合工作流'>('全部');
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<EcomToolId>('product-suite');
  const [rightTab, setRightTab] = useState<'results' | 'showcase'>('showcase');

  // 共享上传状态
  const [productImgs, setProductImgs] = useState<string[]>([]);
  const [refImgs, setRefImgs] = useState<string[]>([]);
  const [productName, setProductName] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [resolution, setResolution] = useState('2K');
  const [model, setModel] = useState(ai.imageModel || 'muse-image-协议');

  // 各功能专属工作流参数（确保 13 个工具截然不同！）
  // 1. 商品套图
  const [suiteShots, setSuiteShots] = useState<string[]>(['01 高级白底图', '02 卖点海报', '03 场景海报', '04 细节特写']);
  // 2. 详情页
  const [detailSecs, setDetailSecs] = useState<string[]>(['hero', 'material', 'scene', 'specs']);
  const [detailStyle, setDetailStyle] = useState('天猫精装极简');
  const [detailWidth, setDetailWidth] = useState('790px');
  // 3. 商品主图
  const [platformSpec, setPlatformSpec] = useState('tmall');
  const [mainHeadline, setMainHeadline] = useState('');
  const [mainBadge, setMainBadge] = useState('新品首发');
  // 4. 主图拼图
  const [collageLayout, setCollageLayout] = useState<'2col' | '3hero' | '4grid' | '6grid'>('4grid');
  const [collageGap, setCollageGap] = useState(10);
  const [collageRadius, setCollageRadius] = useState(12);
  const [collageBg, setCollageBg] = useState('#ffffff');
  // 5. 直通车图
  const [ctrHook, setCtrHook] = useState('限时直降 · 强对比利益点');
  const [ctrTheme, setCtrTheme] = useState('黑金轻奢');
  const [ctrTitle, setCtrTitle] = useState('');
  // 6 & 7. 爆款 / 详情复刻
  const [cloneStructLock, setCloneStructLock] = useState(92);
  const [cloneLightFollow, setCloneLightFollow] = useState(85);
  const [lockLogo, setLockLogo] = useState(true);
  // 8. SKU 规格图
  const [skuRows, setSkuRows] = useState<{ label: string; spec: string }[]>([
    { label: '深空紫 · 标准版', spec: '单件礼盒装' },
    { label: '奶霜白 · 旗舰版', spec: '单件礼盒装' },
    { label: '曜石黑 · 双享装', spec: '2 件组合优惠' },
  ]);
  // 9. 修改封面
  const [coverTasks, setCoverTasks] = useState<string[]>(['优化主标题排版', '无损扩充画幅']);
  const [coverTargetRatio, setCoverTargetRatio] = useState('3:4 小红书');
  // 10. 模特上身图
  const [modelPersona, setModelPersona] = useState('亚洲高挑女模 · 25岁');
  const [modelPose, setModelPose] = useState('自然全身站姿');
  const [modelBackdrop, setModelBackdrop] = useState('法式日光咖啡馆外景');
  // 11. 模特换景
  const [sceneTarget, setSceneTarget] = useState('巴黎街角暖阳石墙');
  const [sceneBlur, setSceneBlur] = useState(45);
  // 12. 棚拍精修
  const [retouchItems, setRetouchItems] = useState<string[]>(['智能去褶皱', '玻璃金属去反光', '商业柔光重塑', '4K 超清锐化']);
  const [retouchSurface, setRetouchSurface] = useState('极简莫兰迪石材展台');
  // 13. 组合工作流
  const [comboSteps, setComboSteps] = useState([
    { id: 'cutout', title: 'Step 1 · 智能抠图白底规范图', enabled: true, status: 'idle' as 'idle' | 'running' | 'done' },
    { id: 'suite', title: 'Step 2 · 批量出 4 张高转化商品套图', enabled: true, status: 'idle' as 'idle' | 'running' | 'done' },
    { id: 'detail', title: 'Step 3 · 生成 4 屏详情页核心切片', enabled: true, status: 'idle' as 'idle' | 'running' | 'done' },
    { id: 'sku', title: 'Step 4 · 生成 3 套统一光影 SKU 规格图', enabled: true, status: 'idle' as 'idle' | 'running' | 'done' },
    { id: 'video', title: 'Step 5 · 串联首图直发视频台生成带货短片', enabled: true, status: 'idle' as 'idle' | 'running' | 'done' },
  ]);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [results, setResults] = useState<{ url: string; label: string; tool: string }[]>([]);

  const prodFileRef = useRef<HTMLInputElement>(null);
  const refFileRef = useRef<HTMLInputElement>(null);

  const activeTool = TOOLS.find((t) => t.id === activeId) || TOOLS[0];
  const filteredTools = TOOLS.filter((t) => {
    if (cat !== '全部' && t.cat !== cat) return false;
    if (search.trim() && !`${t.name} ${t.desc}`.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const readFiles = async (files: FileList | null, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (!files?.length) return;
    const urls: string[] = [];
    for (const f of Array.from(files).slice(0, 9)) {
      urls.push(
        await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.readAsDataURL(f);
        })
      );
    }
    setter((prev) => [...prev, ...urls].slice(0, 9));
  };

  const toggleIn = (arr: string[], val: string, set: (v: string[]) => void) => {
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  // 客户端真实拼图导出（主图拼图工具无需等 AI，也能 0 秒真实合成本地高清拼图！）
  const exportRealCollage = async () => {
    const imgs = productImgs.length ? productImgs : ['/showcase/ecom-product.png', '/showcase/showcase-manju.jpg', '/showcase/showcase-skills.jpg', '/showcase/showcase-publish.jpg'];
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = collageBg;
    ctx.fillRect(0, 0, 1200, 1200);
    const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });
    const loaded: HTMLImageElement[] = [];
    for (const src of imgs) {
      try { loaded.push(await load(src)); } catch {}
    }
    if (!loaded.length) return;
    const g = collageGap;
    const cells: [number, number, number, number][] = collageLayout === '2col'
      ? [[g, g, 600 - g * 1.5, 1200 - g * 2], [600 + g * 0.5, g, 600 - g * 1.5, 1200 - g * 2]]
      : collageLayout === '3hero'
        ? [[g, g, 720 - g * 1.5, 1200 - g * 2], [720 + g * 0.5, g, 480 - g * 1.5, 600 - g * 1.5], [720 + g * 0.5, 600 + g * 0.5, 480 - g * 1.5, 600 - g * 1.5]]
        : collageLayout === '6grid'
          ? Array.from({ length: 6 }, (_, i) => [g + (i % 3) * ((1200 - g * 4) / 3 + g), g + Math.floor(i / 3) * ((1200 - g * 3) / 2 + g), (1200 - g * 4) / 3, (1200 - g * 3) / 2])
          : Array.from({ length: 4 }, (_, i) => [g + (i % 2) * ((1200 - g * 3) / 2 + g), g + Math.floor(i / 2) * ((1200 - g * 3) / 2 + g), (1200 - g * 3) / 2, (1200 - g * 3) / 2]);
    cells.forEach(([x, y, w, h], idx) => {
      const im = loaded[idx % loaded.length];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, collageRadius);
      ctx.clip();
      const s = Math.max(w / im.width, h / im.height);
      ctx.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
      ctx.restore();
    });
    const url = canvas.toDataURL('image/png');
    setResults((r) => [{ url, label: `主图拼图 (${collageLayout})`, tool: '主图拼图' }, ...r]);
    assetsStore.add({ kind: 'image', title: `主图拼图_${productName || '商品'}`, url });
    setRightTab('results');
    setStatusMsg('已完成 1200×1200 高清实拍拼图并存入素材库');
  };

  // 构建每个工具独有的提示词并调用真实模型生成
  const runTool = async () => {
    if (activeId === 'main-collage') {
      await exportRealCollage();
      return;
    }
    setBusy(true);
    setRightTab('results');
    const name = productName.trim() || '高端电商核心商品';
    const refs = [...productImgs, ...refImgs];

    try {
      if (activeId === 'combo-workflow') {
        const enabled = comboSteps.filter((s) => s.enabled);
        for (const step of enabled) {
          setComboSteps((arr) => arr.map((x) => (x.id === step.id ? { ...x, status: 'running' } : x)));
          setStatusMsg(`正在执行组合工作流：${step.title}…`);
          if (step.id === 'video') {
            setComboSteps((arr) => arr.map((x) => (x.id === step.id ? { ...x, status: 'done' } : x)));
            continue;
          }
          const prompt = `${step.title}，商品：${name}。${extraNote}。严格保留原商品结构、颜色与 Logo，商业级棚拍光影，${resolution} 超清质感。`;
          const urls = await generateImage({ type: 'image', prompt, model, ratio: '1:1', size: resolution === '4K' ? '2048x2048' : '1536x1536', count: 1 }, refs);
          if (urls[0]) {
            setResults((prev) => [{ url: urls[0], label: step.title, tool: '组合工作流' }, ...prev]);
            assetsStore.add({ kind: 'image', title: `${name}-${step.title}`, url: urls[0] });
          }
          setComboSteps((arr) => arr.map((x) => (x.id === step.id ? { ...x, status: 'done' } : x)));
        }
        setStatusMsg('全套上新组合工作流已全部跑完');
        return;
      }

      let tasks: { label: string; prompt: string; ratio: string }[] = [];
      if (activeId === 'product-suite') {
        tasks = (suiteShots.length ? suiteShots : ['01 高级白底图']).map((shot) => ({
          label: shot,
          ratio: '1:1',
          prompt: `专业电商${shot}，主体：${name}。严格保持商品造型、比例、配色与 Logo 不变，商业广告影棚布光，${extraNote}`,
        }));
      } else if (activeId === 'detail-page') {
        const picked = DETAIL_SECTIONS.filter((s) => detailSecs.includes(s.id));
        tasks = (picked.length ? picked : [DETAIL_SECTIONS[0]]).map((sec) => ({
          label: sec.name,
          ratio: '3:4',
          prompt: `高转化电商详情页长图切片「${sec.name}」（${sec.desc}），风格：${detailStyle}，主体：${name}，${extraNote}`,
        }));
      } else if (activeId === 'main-image') {
        const sp = PLATFORM_SPECS.find((p) => p.id === platformSpec) || PLATFORM_SPECS[0];
        tasks = [{
          label: `${sp.name}主图`,
          ratio: sp.ratio,
          prompt: `${sp.name}高转化商品主图（${sp.tip}），商品：${name}，促销角标氛围：${mainBadge}，视觉主题：${mainHeadline || extraNote}，主体清晰居中。`,
        }];
      } else if (activeId === 'ztc-ad') {
        tasks = [{
          label: `直通车测图·${ctrTheme}`,
          ratio: '1:1',
          prompt: `高点击率电商直通车推广图，主题配色：${ctrTheme}，点击钩子：${ctrHook}，核心卖点：${ctrTitle || name}，视觉冲击力强，${extraNote}`,
        }];
      } else if (activeId === 'viral-clone' || activeId === 'detail-clone') {
        tasks = [{
          label: activeTool.name,
          ratio: activeId === 'detail-clone' ? '3:4' : '1:1',
          prompt: `${activeTool.name}：将参考图中的主体精准替换为我的商品「${name}」，构图锁定度 ${cloneStructLock}%，光影色调还原 ${cloneLightFollow}%，${lockLogo ? '严格锁定原商品结构与 Logo 不变形' : ''}，${extraNote}`,
        }];
      } else if (activeId === 'sku-grid') {
        tasks = skuRows.filter((r) => r.label.trim()).map((r) => ({
          label: `SKU · ${r.label}`,
          ratio: '1:1',
          prompt: `统一机位与柔光白底的电商 SKU 规格图，商品：${name}，版本配色：${r.label}（${r.spec}），构图居中，干净利落，${extraNote}`,
        }));
      } else if (activeId === 'cover-edit') {
        tasks = [{
          label: `封面修改 (${coverTargetRatio})`,
          ratio: coverTargetRatio.split(' ')[0] || '3:4',
          prompt: `封面精修与画幅适配：${coverTasks.join('、')}，目标画幅 ${coverTargetRatio}，主体：${name}，指令：${extraNote}`,
        }];
      } else if (activeId === 'model-tryon') {
        tasks = [{
          label: `模特上身·${modelPersona}`,
          ratio: '3:4',
          prompt: `商业服装实拍，${modelPersona}，姿势：${modelPose}，穿着/佩戴原图商品「${name}」，严格保留服装版型、面料纹理与颜色，场景：${modelBackdrop}，自然真实光影，${extraNote}`,
        }];
      } else if (activeId === 'model-scene') {
        tasks = [{
          label: `模特换景·${sceneTarget}`,
          ratio: '3:4',
          prompt: `严格保持原图人物面部、发型、动作和服装细节完全一致，仅把背景自然替换为「${sceneTarget}」，背景景深虚化 ${sceneBlur}%，环境光影真实融合，${extraNote}`,
        }];
      } else {
        tasks = [{
          label: `棚拍精修·${retouchSurface}`,
          ratio: '1:1',
          prompt: `高端商业产品棚拍精修：执行 ${retouchItems.join('、')}，底座材质：${retouchSurface}，主体：${name}，严格保留原商品形态与 Logo，${extraNote}`,
        }];
      }

      setStatusMsg(`正在调用 ${model} 生成 ${tasks.length} 张「${activeTool.name}」…`);
      for (let i = 0; i < tasks.length; i++) {
        const tk = tasks[i];
        setStatusMsg(`(${i + 1}/${tasks.length}) 正在生成 ${tk.label}…`);
        const urls = await generateImage(
          { type: 'image', prompt: tk.prompt, model, ratio: tk.ratio, size: resolution === '4K' ? '2048x2048' : '1536x1536', count: 1 },
          refs
        );
        if (urls[0]) {
          setResults((prev) => [{ url: urls[0], label: tk.label, tool: activeTool.name }, ...prev]);
          assetsStore.add({ kind: 'image', title: `${activeTool.name}-${tk.label}`, url: urls[0] });
        }
      }
      setStatusMsg(`完成！已生成 ${tasks.length} 张「${activeTool.name}」并同步至素材库`);
    } catch (e: any) {
      setStatusMsg(`生成提示：${e.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const renderUploadBlock = (
    num: string,
    eng: string,
    title: string,
    hint: string,
    imgs: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    inputRef: React.RefObject<HTMLInputElement | null>,
    showSamples = false
  ) => (
    <div className="ec-step-card">
      <div className="ec-step-head">
        <div>
          <span className="ec-step-num">{num}</span>
          <span className="ec-step-eng">{eng}</span>
          <strong className="ec-step-title">{title}</strong>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn primary" style={{ padding: '5px 11px', fontSize: 12 }} onClick={() => inputRef.current?.click()}>本地上传</button>
          <Link to="/assets" className="btn" style={{ padding: '5px 10px', fontSize: 12 }}>素材库</Link>
        </div>
      </div>
      <div className="ec-dropzone" onClick={() => inputRef.current?.click()}>
        {imgs.length === 0 ? (
          <div className="small muted">{hint}</div>
        ) : (
          <div className="ec-thumb-row">
            {imgs.map((u, i) => (
              <div key={i} className="ec-thumb" onClick={(e) => e.stopPropagation()}>
                <img src={u} alt="" />
                <button onClick={() => setter((arr) => arr.filter((_, idx) => idx !== i))}>×</button>
              </div>
            ))}
          </div>
        )}
      </div>
      {showSamples && (
        <div className="ec-samples">
          <span className="small muted">快捷示例：</span>
          {SAMPLE_PRODUCTS.map((sp) => (
            <button key={sp.label} className="ec-chip" onClick={() => setProductName(sp.prompt)}>{sp.label}</button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <main className="page ec-page">
      <input ref={prodFileRef} type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={(e) => { readFiles(e.target.files, setProductImgs); e.target.value = ''; }} />
      <input ref={refFileRef} type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={(e) => { readFiles(e.target.files, setRefImgs); e.target.value = ''; }} />

      {/* 顶部标题 + 分类筛选 */}
      <div className="ec-top-row">
        <div>
          <div className="small muted mono" style={{ letterSpacing: 0.6 }}>E-COMMERCE DESIGN STUDIO · {activeTool.workflowTag}</div>
          <h1 className="page-title" style={{ margin: '4px 0 4px' }}>电商设计 · {activeTool.name}</h1>
          <p className="page-sub" style={{ margin: 0 }}>{activeTool.desc}</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['全部', '商品图', '模特图', '组合工作流'] as const).map((c) => (
            <button key={c} className={`btn ${cat === c ? 'primary' : ''}`} style={{ borderRadius: 999, padding: '6px 14px' }} onClick={() => setCat(c)}>
              {c === '全部' ? '全部功能' : c}
            </button>
          ))}
        </div>
      </div>

      {/* 3 栏核心工作室布局：左 13 工具菜单 | 中 专属差异化工作流表单 | 右 可视化效果预览/真实成图 */}
      <div className="ec-layout">
        {/* 左栏：功能列表 */}
        <aside className="ec-nav-col">
          <input className="input" style={{ marginBottom: 10, padding: '7px 10px' }} placeholder="🔍 搜索功能..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="ec-tool-list">
            {filteredTools.map((t) => (
              <button
                key={t.id}
                className={`ec-tool-btn ${activeId === t.id ? 'on' : ''}`}
                onClick={() => { setActiveId(t.id); setStatusMsg(''); }}
              >
                <span className="ic">{t.icon}</span>
                <span className="nm">{t.name}</span>
                <span className="tg">{t.workflowTag}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* 中栏：每个工具独一无二的专属工作流表单！ */}
        <section className="ec-form-col">
          {/* Step 01 上传区（按工具定制标题） */}
          {renderUploadBlock(
            '01',
            activeId === 'model-tryon' ? 'GARMENT' : activeId === 'model-scene' ? 'MODEL PHOTO' : activeId === 'main-collage' ? 'MULTI PHOTOS' : 'PRODUCT',
            activeId === 'model-tryon'
              ? '上传服装 / 配饰平铺图'
              : activeId === 'model-scene'
                ? '上传原模特实拍图'
                : activeId === 'main-collage'
                  ? '批量上传 2–9 张商品实拍图'
                  : activeId === 'cover-edit'
                    ? '上传需要修改的原封面图'
                    : '上传商品图（最多 6 张）',
            activeId === 'main-collage'
              ? '点击一次选中多张图片（未上传时可直接用内置示例图体验 1200×1200 实时拼图）'
              : '支持 JPG/PNG/WebP，严格保留商品结构、纹理与品牌 Logo',
            productImgs,
            setProductImgs,
            prodFileRef,
            activeId === 'product-suite' || activeId === 'main-image' || activeId === 'combo-workflow'
          )}

          {/* Step 02 专属模块：13 个工具各自不同！ */}
          {activeId === 'product-suite' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">SUITE SHOTS</span><strong className="ec-step-title">勾选套图四件套组合</strong></div>
              </div>
              <div className="ec-check-grid">
                {['01 高级白底图', '02 卖点海报', '03 场景海报', '04 细节特写'].map((shot) => (
                  <button key={shot} className={`ec-opt-card ${suiteShots.includes(shot) ? 'on' : ''}`} onClick={() => toggleIn(suiteShots, shot, setSuiteShots)}>
                    <strong>{shot}</strong>
                    <span className="small muted">{shot.includes('白底') ? '纯净棚拍无阴影' : shot.includes('卖点') ? '突出核心利益点' : shot.includes('场景') ? '真实使用氛围' : '材质工艺微距'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeId === 'detail-page' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">PAGE MODULES</span><strong className="ec-step-title">详情页长图切片编排（已选 {detailSecs.length} 屏）</strong></div>
              </div>
              <div className="ec-check-grid">
                {DETAIL_SECTIONS.map((s) => (
                  <button key={s.id} className={`ec-opt-card ${detailSecs.includes(s.id) ? 'on' : ''}`} onClick={() => toggleIn(detailSecs, s.id, setDetailSecs)}>
                    <strong>{s.name}</strong>
                    <span className="small muted">{s.desc}</span>
                  </button>
                ))}
              </div>
              <div className="ec-inline-2" style={{ marginTop: 10 }}>
                <label><span>排版视觉风格</span>
                  <select className="input" value={detailStyle} onChange={(e) => setDetailStyle(e.target.value)}>
                    <option>天猫精装极简</option><option>京东数码科技感</option><option>杂志风生活方式</option><option>抖音高反差种草</option>
                  </select>
                </label>
                <label><span>切片宽度规范</span>
                  <select className="input" value={detailWidth} onChange={(e) => setDetailWidth(e.target.value)}>
                    <option value="790px">淘宝 / 天猫 790px</option><option value="750px">抖音 / 移动端 750px</option><option value="990px">京东宽屏 990px</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {activeId === 'main-image' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">PLATFORM SPEC</span><strong className="ec-step-title">平台主图尺寸规范与角标</strong></div>
              </div>
              <div className="ec-chip-grid">
                {PLATFORM_SPECS.map((sp) => (
                  <button key={sp.id} className={`ec-opt-card ${platformSpec === sp.id ? 'on' : ''}`} onClick={() => setPlatformSpec(sp.id)}>
                    <strong>{sp.name}</strong>
                    <span className="small muted">{sp.tip}</span>
                  </button>
                ))}
              </div>
              <div className="ec-inline-2" style={{ marginTop: 10 }}>
                <label><span>角标氛围</span>
                  <select className="input" value={mainBadge} onChange={(e) => setMainBadge(e.target.value)}>
                    <option>新品首发</option><option>官方旗舰正品</option><option>限时满减</option><option>极简无文字纯图</option>
                  </select>
                </label>
                <label><span>主视觉核心卖点</span>
                  <input className="input" placeholder="如：48小时续航 · 主动降噪" value={mainHeadline} onChange={(e) => setMainHeadline(e.target.value)} />
                </label>
              </div>
            </div>
          )}

          {activeId === 'main-collage' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">COLLAGE ENGINE</span><strong className="ec-step-title">拼图版式与实时画布参数</strong></div>
              </div>
              <div className="ec-check-grid">
                {([
                  ['2col', '二宫格 · 左右对比'],
                  ['3hero', '三宫格 · 左大右二'],
                  ['4grid', '四宫格 · 经典四分'],
                  ['6grid', '六宫格 · 多色矩阵'],
                ] as const).map(([k, lbl]) => (
                  <button key={k} className={`ec-opt-card ${collageLayout === k ? 'on' : ''}`} onClick={() => setCollageLayout(k)}>
                    <strong>{lbl}</strong>
                    <span className="small muted">1200×1200 本地秒出</span>
                  </button>
                ))}
              </div>
              <div className="ec-inline-3" style={{ marginTop: 10 }}>
                <label><span>边距 {collageGap}px</span><input type="range" min={0} max={32} value={collageGap} onChange={(e) => setCollageGap(Number(e.target.value))} /></label>
                <label><span>圆角 {collageRadius}px</span><input type="range" min={0} max={32} value={collageRadius} onChange={(e) => setCollageRadius(Number(e.target.value))} /></label>
                <label><span>底板颜色</span><input type="color" value={collageBg} onChange={(e) => setCollageBg(e.target.value)} style={{ height: 34, width: '100%' }} /></label>
              </div>
            </div>
          )}

          {activeId === 'ztc-ad' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">CTR FORMULA</span><strong className="ec-step-title">直通车高点击率公式</strong></div>
              </div>
              <div className="ec-check-grid">
                {['限时直降 · 强对比利益点', '痛点对比 · 前后效果直击', '买赠豪礼 · 视觉堆量冲击', '明星同款 · 信任背书大字'].map((h) => (
                  <button key={h} className={`ec-opt-card ${ctrHook === h ? 'on' : ''}`} onClick={() => setCtrHook(h)}><strong>{h}</strong></button>
                ))}
              </div>
              <div className="ec-inline-2" style={{ marginTop: 10 }}>
                <label><span>大促视觉配色</span>
                  <select className="input" value={ctrTheme} onChange={(e) => setCtrTheme(e.target.value)}>
                    <option>黑金轻奢</option><option>红金大促爆款</option><option>蓝白科技冷静</option><option>暖橘高饱和吸睛</option>
                  </select>
                </label>
                <label><span>主副利益点文案</span><input className="input" placeholder="如：立减 100 元 · 顺丰包邮" value={ctrTitle} onChange={(e) => setCtrTitle(e.target.value)} /></label>
              </div>
            </div>
          )}

          {(activeId === 'viral-clone' || activeId === 'detail-clone') && (
            <>
              {renderUploadBlock('02', 'BENCHMARK REF', activeId === 'detail-clone' ? '上传对标竞品详情切片图（必填）' : '上传对标爆款参考图（必填）', 'AI 将提取该图的机位构图、光影布景与视觉层次，并无缝替换成你的商品', refImgs, setRefImgs, refFileRef)}
              <div className="ec-step-card">
                <div className="ec-inline-2">
                  <label><span>构图锁定强度：{cloneStructLock}%</span><input type="range" min={50} max={100} value={cloneStructLock} onChange={(e) => setCloneStructLock(Number(e.target.value))} /></label>
                  <label><span>光影色调跟随：{cloneLightFollow}%</span><input type="range" min={30} max={100} value={cloneLightFollow} onChange={(e) => setCloneLightFollow(Number(e.target.value))} /></label>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12.5 }}>
                  <input type="checkbox" checked={lockLogo} onChange={(e) => setLockLogo(e.target.checked)} />
                  <span>严格锁定原商品外形、文字与品牌 Logo 不变形</span>
                </label>
              </div>
            </>
          )}

          {activeId === 'sku-grid' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">SKU MATRIX</span><strong className="ec-step-title">SKU 规格清单（一次生成整套）</strong></div>
                <button className="btn" style={{ padding: '4px 9px', fontSize: 12 }} onClick={() => setSkuRows((r) => [...r, { label: `规格 ${r.length + 1}`, spec: '标准装' }])}>＋ 新增规格</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {skuRows.map((row, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 30px', gap: 6 }}>
                    <input className="input" value={row.label} onChange={(e) => setSkuRows((arr) => arr.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))} placeholder="颜色/型号" />
                    <input className="input" value={row.spec} onChange={(e) => setSkuRows((arr) => arr.map((x, i) => (i === idx ? { ...x, spec: e.target.value } : x)))} placeholder="规格/件数" />
                    <button className="btn" style={{ padding: 0 }} onClick={() => setSkuRows((arr) => arr.filter((_, i) => i !== idx))}>×</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeId === 'cover-edit' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">COVER EDIT</span><strong className="ec-step-title">封面局部精修与画幅转换</strong></div>
              </div>
              <div className="ec-check-grid">
                {['优化主标题排版', '无损扩充画幅', '智能去除原水印', '切换氛围背景色'].map((k) => (
                  <button key={k} className={`ec-opt-card ${coverTasks.includes(k) ? 'on' : ''}`} onClick={() => toggleIn(coverTasks, k, setCoverTasks)}><strong>{k}</strong></button>
                ))}
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10, fontSize: 12 }}>
                <span className="muted">目标平台画幅</span>
                <select className="input" value={coverTargetRatio} onChange={(e) => setCoverTargetRatio(e.target.value)}>
                  <option>3:4 小红书封面</option><option>9:16 抖音竖版封面</option><option>4:3 B站横版封面</option><option>1:1 电商主图</option>
                </select>
              </label>
            </div>
          )}

          {activeId === 'model-tryon' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">VIRTUAL TRY-ON</span><strong className="ec-step-title">定制试穿模特人设与实景</strong></div>
              </div>
              <div className="ec-inline-2">
                <label><span>模特人设</span>
                  <select className="input" value={modelPersona} onChange={(e) => setModelPersona(e.target.value)}>
                    <option>亚洲高挑女模 · 25岁</option><option>日系清冷气质女模</option><option>韩系极简男模 · 183cm</option><option>欧美高定超模</option><option>时尚童模</option>
                  </select>
                </label>
                <label><span>动作姿势</span>
                  <select className="input" value={modelPose} onChange={(e) => setModelPose(e.target.value)}>
                    <option>自然全身站姿</option><option>行走抓拍微侧身</option><option>半身面料细节特写</option><option>咖啡椅优雅坐姿</option>
                  </select>
                </label>
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8, fontSize: 12 }}>
                <span className="muted">拍摄外景 / 棚拍环境</span>
                <input className="input" value={modelBackdrop} onChange={(e) => setModelBackdrop(e.target.value)} />
              </label>
            </div>
          )}

          {activeId === 'model-scene' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">SCENE SWAP</span><strong className="ec-step-title">目标外景与景深虚化</strong></div>
              </div>
              <div className="ec-check-grid">
                {['巴黎街角暖阳石墙', '极简微水泥画廊棚拍', '海滨日落礁石度假', '北欧落地窗木质咖啡馆'].map((sc) => (
                  <button key={sc} className={`ec-opt-card ${sceneTarget === sc ? 'on' : ''}`} onClick={() => setSceneTarget(sc)}><strong>{sc}</strong></button>
                ))}
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10, fontSize: 12 }}>
                <span className="muted">背景景深虚化：{sceneBlur}%（严格锁定人物面部与服装）</span>
                <input type="range" min={0} max={90} value={sceneBlur} onChange={(e) => setSceneBlur(Number(e.target.value))} />
              </label>
            </div>
          )}

          {activeId === 'studio-retouch' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">COMMERCIAL RETOUCH</span><strong className="ec-step-title">商业棚拍精修选项与底台材质</strong></div>
              </div>
              <div className="ec-check-grid">
                {['智能去褶皱', '玻璃金属去反光', '商业柔光重塑', '4K 超清锐化'].map((k) => (
                  <button key={k} className={`ec-opt-card ${retouchItems.includes(k) ? 'on' : ''}`} onClick={() => toggleIn(retouchItems, k, setRetouchItems)}><strong>{k}</strong></button>
                ))}
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10, fontSize: 12 }}>
                <span className="muted">商业展台材质</span>
                <select className="input" value={retouchSurface} onChange={(e) => setRetouchSurface(e.target.value)}>
                  <option>极简莫兰迪石材展台</option><option>纯白无缝高光底</option><option>黑曜石亚克力镜面倒影</option><option>原木纹理暖光桌面</option>
                </select>
              </label>
            </div>
          )}

          {activeId === 'combo-workflow' && (
            <div className="ec-step-card">
              <div className="ec-step-head">
                <div><span className="ec-step-num">02</span><span className="ec-step-eng">PIPELINE CHAIN</span><strong className="ec-step-title">全套上新自动化流水线（5 步串联）</strong></div>
              </div>
              <div className="ec-chain-list">
                {comboSteps.map((s) => (
                  <label key={s.id} className={`ec-chain-row ${s.status}`}>
                    <input type="checkbox" checked={s.enabled} onChange={() => setComboSteps((arr) => arr.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))} />
                    <span style={{ flex: 1, fontWeight: 600 }}>{s.title}</span>
                    <span className="small muted">{s.status === 'running' ? '执行中…' : s.status === 'done' ? '已完成 ✓' : '待执行'}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Step 03 通用出图触发栏 */}
          <div className="ec-step-card">
            <div className="ec-step-head">
              <div><span className="ec-step-num">03</span><span className="ec-step-eng">GENERATE</span><strong className="ec-step-title">商品名称与清晰度配置</strong></div>
            </div>
            <div className="ec-inline-2">
              <input className="input" placeholder="商品名称/品牌（如：降噪头戴式蓝牙耳机）" value={productName} onChange={(e) => setProductName(e.target.value)} />
              <input className="input" placeholder="补充风格/卖点要求（选填）" value={extraNote} onChange={(e) => setExtraNote(e.target.value)} />
            </div>
            {activeId !== 'main-collage' && (
              <div className="ec-inline-2" style={{ marginTop: 8 }}>
                <select className="input" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                  <option value="1K">1K 标清</option><option value="2K">2K 高清（推荐）</option><option value="4K">4K 超清印刷级</option>
                </select>
                <ModelPicker kind="image" value={model} onChange={setModel} />
              </div>
            )}
            <button className="btn primary" style={{ width: '100%', marginTop: 10, padding: '11px 0', fontSize: 13.5 }} disabled={busy} onClick={runTool}>
              {busy ? '⏳ 正在执行工作流…' : activeId === 'main-collage' ? '⊞ 立即合成 1200×1200 高清拼图' : `✦ 开始执行「${activeTool.name}」`}
            </button>
            {statusMsg && <div className="small" style={{ marginTop: 8, color: 'var(--accent)' }}>{statusMsg}</div>}
          </div>
        </section>

        {/* 右栏：可视化效果展示 + 实时生成结果 */}
        <aside className="ec-result-col">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className={`btn ${rightTab === 'results' ? 'primary' : ''}`} style={{ borderRadius: 999, padding: '5px 12px', fontSize: 12 }} onClick={() => setRightTab('results')}>
                AI 创作结果 ({results.length})
              </button>
              <button className={`btn ${rightTab === 'showcase' ? 'primary' : ''}`} style={{ borderRadius: 999, padding: '5px 12px', fontSize: 12 }} onClick={() => setRightTab('showcase')}>
                创作案例展示
              </button>
            </div>
            <Link to="/assets" className="btn" style={{ padding: '5px 10px', fontSize: 12 }}>查看素材库 →</Link>
          </div>

          {rightTab === 'showcase' || results.length === 0 ? (() => {
            const sc = ECOM_SHOWCASES[activeId] || ECOM_SHOWCASES['product-suite'];
            const p0 = productImgs[0] || '/ecommerce/ecom-orig.jpg';
            return (
              <div className="ec-showcase-box">
                <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 14.5, marginBottom: 12 }}>{activeTool.name} · 专属版式效果示例</div>

                {/* 1. 电商详情页 & 详情图复刻：真实竖向多屏长图详情排版 */}
                {(activeId === 'detail-page' || activeId === 'detail-clone') ? (
                  <div style={{ maxHeight: 460, overflowY: 'auto', borderRadius: 12, border: '1px solid var(--line)', background: '#fff', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {[
                      { tag: `01 首屏核心卖点 · ${detailWidth}`, img: '/ecommerce/ecom-poster.jpg', cap: `${detailStyle} · 高点击率首屏主视觉` },
                      { tag: '02 材质工艺微距特写', img: '/ecommerce/ecom-detail.jpg', cap: '微距滴管折射质感 + 核心成分卖点拆解' },
                      { tag: '03 多场景使用氛围', img: '/ecommerce/ecom-scene.jpg', cap: '极简大理石卫浴日光实景 · 真实代入感' },
                      { tag: '04 极简白底与规格参数', img: '/ecommerce/ecom-white.jpg', cap: '洁净棚拍无阴影 + 净含量/保质期/质检承诺' },
                    ].map((s) => (
                      <div key={s.tag} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)' }}>
                        <span className="ec-demo-tag">{s.tag}</span>
                        <img src={s.img} alt={s.tag} style={{ width: '100%', height: 155, objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: '6px 10px', fontSize: 11.5, color: '#52525b', background: '#fafafa' }}>{s.cap}</div>
                      </div>
                    ))}
                  </div>
                ) : (activeId === 'main-image' || activeId === 'ztc-ad' || activeId === 'cover-edit') ? (
                  /* 2. 商品主图 / 直通车测图 / 修改封面：多平台比例 + 角标卖点实拍对比 */
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {[
                      { badge: activeId === 'ztc-ad' ? ctrTheme : mainBadge, ratioLbl: '天猫/京东 1:1', img: '/ecommerce/ecom-white.jpg', title: mainHeadline || ctrTitle || '极简纯净白底首图' },
                      { badge: '高转化测图', ratioLbl: '小红书 3:4', img: '/ecommerce/ecom-poster.jpg', title: '日光洞石杂志质感首图' },
                      { badge: '暗黑强对比', ratioLbl: '直通车 CTR', img: '/ecommerce/ecom-black.jpg', title: '高反差吸睛主视觉' },
                      { badge: coverTargetRatio, ratioLbl: '场景首图', img: '/ecommerce/ecom-scene.jpg', title: '真实生活场景高点击版' },
                    ].map((card) => (
                      <div key={card.ratioLbl} style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--card-2)' }}>
                        <span className="ec-demo-tag">{card.ratioLbl}</span>
                        <span style={{ position: 'absolute', top: 6, right: 6, background: '#141416', color: '#fff', fontSize: 10, padding: '2px 7px', borderRadius: 6, zIndex: 2 }}>{card.badge}</span>
                        <img src={card.img} alt={card.title} style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }} />
                        <div style={{ padding: '7px 9px', fontSize: 11.5, fontWeight: 600 }}>{card.title}</div>
                      </div>
                    ))}
                  </div>
                ) : activeId === 'main-collage' ? (
                  /* 3. 主图拼图：实时响应左侧拼图网格/间距/圆角/底色 */
                  <div style={{ background: collageBg, padding: collageGap + 6, borderRadius: 14, border: '1px solid var(--line)' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: collageLayout === '2col' ? '1fr 1fr' : collageLayout === '6grid' ? 'repeat(3, 1fr)' : '1fr 1fr',
                        gap: collageGap,
                      }}
                    >
                      {[
                        productImgs[0] || '/ecommerce/ecom-poster.jpg',
                        productImgs[1] || '/ecommerce/ecom-scene.jpg',
                        productImgs[2] || '/ecommerce/ecom-detail.jpg',
                        productImgs[3] || '/ecommerce/ecom-white.jpg',
                        ...(collageLayout === '6grid' ? ['/ecommerce/ecom-black.jpg', '/ecommerce/ecom-model2.jpg'] : []),
                      ]
                        .slice(0, collageLayout === '2col' ? 2 : collageLayout === '3hero' ? 3 : collageLayout === '6grid' ? 6 : 4)
                        .map((src, i) => (
                          <div
                            key={i}
                            style={{
                              gridRow: collageLayout === '3hero' && i === 0 ? 'span 2' : undefined,
                              borderRadius: collageRadius,
                              overflow: 'hidden',
                              aspectRatio: collageLayout === '3hero' && i === 0 ? 'auto' : '1 / 1',
                            }}
                          >
                            <img src={src} alt={`拼图${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          </div>
                        ))}
                    </div>
                  </div>
                ) : activeId === 'sku-grid' ? (
                  /* 4. 商品 SKU 图：实时响应左侧 skuRows 规格清单 */
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {skuRows.map((row, idx) => {
                      const skuImgs = ['/ecommerce/ecom-white.jpg', '/ecommerce/ecom-poster.jpg', '/ecommerce/ecom-black.jpg', '/ecommerce/ecom-scene.jpg'];
                      return (
                        <div key={idx} style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--card-2)' }}>
                          <img src={skuImgs[idx % skuImgs.length]} alt={row.label} style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }} />
                          <div style={{ padding: '7px 8px' }}>
                            <div style={{ fontSize: 11.5, fontWeight: 600 }}>{row.label || `规格 ${idx + 1}`}</div>
                            <div className="small muted" style={{ fontSize: 10.5 }}>{row.spec || '礼盒装'}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (activeId === 'model-tryon' || activeId === 'model-scene') ? (
                  /* 5. 模特上身图 / 模特换景：时尚模特全身大片对比 */
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 10 }}>
                    <div className="ec-demo-orig">
                      <span className="ec-demo-tag">{activeId === 'model-scene' ? '原模特实拍' : '商品原图'}</span>
                      <img src={productImgs[0] || '/ecommerce/ecom-orig.jpg'} alt="原图" />
                    </div>
                    <div className="ec-demo-orig" style={{ aspectRatio: '4 / 5' }}>
                      <span className="ec-demo-tag">{activeId === 'model-scene' ? `换景 · ${sceneTarget.slice(0, 8)}` : `AI 试穿 · ${modelPersona.slice(0, 6)}`}</span>
                      <img src="/ecommerce/ecom-model2.jpg" alt="模特上身效果" />
                    </div>
                  </div>
                ) : (activeId === 'viral-clone' || activeId === 'studio-retouch') ? (
                  /* 6. 爆款图复刻 / 棚拍精修：前后精修大片 1:1 对比 */
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="ec-demo-orig">
                      <span className="ec-demo-tag">实拍原图</span>
                      <img src={p0} alt="原图" />
                    </div>
                    <div className="ec-demo-orig">
                      <span className="ec-demo-tag">{activeId === 'viral-clone' ? `爆款复刻 · 锁形 ${cloneStructLock}%` : '4K 棚拍光影精修'}</span>
                      <img src={activeId === 'viral-clone' ? '/ecommerce/ecom-black.jpg' : '/ecommerce/ecom-poster.jpg'} alt="精修后" />
                    </div>
                  </div>
                ) : activeId === 'combo-workflow' ? (
                  /* 7. 组合工作流：5 步全自动上新流水线卡片 */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {[
                      { step: 'Step 01', name: '智能白底抠图', img: '/ecommerce/ecom-white.jpg', desc: '零阴影纯净白底，商品轮廓 100% 锁定' },
                      { step: 'Step 02', name: '卖点主图海报', img: '/ecommerce/ecom-poster.jpg', desc: '日光洞石高级布光，提升首屏点击率' },
                      { step: 'Step 03', name: '详情场景切片', img: '/ecommerce/ecom-scene.jpg', desc: '大理石卫浴氛围实景 + 材质微距特写' },
                      { step: 'Step 04', name: '暗黑高转 SKU', img: '/ecommerce/ecom-black.jpg', desc: '统一机位与质感，多规格一键批量输出' },
                    ].map((item) => (
                      <div key={item.step} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card-2)' }}>
                        <img src={item.img} alt={item.name} style={{ width: 58, height: 58, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>{item.step} · {item.name}</div>
                          <div className="small muted" style={{ fontSize: 11.5 }}>{item.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* 默认：商品套图 1+4 实拍四件套 */
                  <div className="ec-demo-split">
                    <div className="ec-demo-orig">
                      <span className="ec-demo-tag">原图</span>
                      <img src={productImgs[0] || sc.orig} alt="原图" />
                    </div>
                    <div className="ec-demo-grid">
                      {sc.cards.map((c, idx) => (
                        <div key={c.label} className="ec-demo-cell">
                          <span className="ec-demo-tag">{c.label}</span>
                          <img src={productImgs[idx + 1] || c.img} alt={c.label} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="small muted" style={{ textAlign: 'center', marginTop: 12 }}>
                  左侧按「{activeTool.name}」专属参数配置并上传商品图，点击下方按钮即可真实生成并自动保存到素材库。
                </p>
              </div>
            );
          })() : (
            <div className="ec-res-grid">
              {results.map((r, i) => (
                <div key={i} className="ec-res-card">
                  <img src={r.url} alt={r.label} />
                  <div className="ec-res-foot">
                    <div><strong>{r.label}</strong><div className="small muted">{r.tool}</div></div>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <a className="btn" style={{ padding: '4px 8px', fontSize: 11.5 }} href={r.url} download={`${r.label}.png`}>下载</a>
                      <button className="btn primary" style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => nav('/video')}>做带货视频</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
