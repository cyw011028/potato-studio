import { useEffect, useRef, useState } from 'react';
import { generateImage, generateVideo } from '../canvas/generate';
import ModelPicker from '../components/ModelPicker';
import { useAiConfig, useAssets } from '../lib/store';

type ModeId =
  | 'cad3d' | 'renovation' | 'bare-shell' | 'white-model' | 'cad-color' | 'ref-gen'
  | 'inpaint' | 'clear-room' | 'swap-mat' | 'ai-light' | 'upscale' | 'roam-video';

const MODES: { id: ModeId; label: string; stageTitle: string; baseLabel: string; heroTitle: string; heroDesc: string; prompt: string }[] = [
  { id: 'cad3d', label: 'CAD 3D', stageTitle: 'CAD 户型 · 3D 白模工作台', baseLabel: '导入 DXF / 户型图', heroTitle: '自画户型 · 3D 白模多机位出图', heroDesc: '拖拽布置墙体与 14 类家具块，自由调节层高/视高/焦距，一键截白模直送 AI 出实景。', prompt: 'Convert 3D architectural white model floorplan perspective into photorealistic interior render' },
  { id: 'renovation', label: '旧房改造', stageTitle: '旧房改造翻新', baseLabel: '原房底图', heroTitle: '现房翻新 · 严格锁定墙面门窗', heroDesc: '上传实拍旧房照片，支持全案重塑 / 只换软装 / 只改硬装，结构锁定 20%–100% 精准可控。', prompt: 'Complete modern renovation of this existing room while strictly preserving exact walls, windows, ceiling beams and camera perspective' },
  { id: 'bare-shell', label: '毛坯软装', stageTitle: '毛坯一键软装', baseLabel: '毛坯底图', heroTitle: '清水毛坯 · 一键精装落地', heroDesc: '上传水泥毛坯实拍图，自动铺装地板、墙面、吊顶与全套软装，保留门窗透视比例不变。', prompt: 'Transform this unfinished concrete bare-shell room into a fully decorated livable home, strictly preserving exact room architecture, window frames and perspective' },
  { id: 'white-model', label: '白模线稿', stageTitle: '白模 / 线稿出图', baseLabel: '白模/线稿底图', heroTitle: 'SU 白模 / 手绘草图秒变实景', heroDesc: '精准识别 SketchUp 白模、建筑线稿与手绘透视，赋予真实木石材质与物理级全局光照。', prompt: 'Photorealistic architectural visualization render from this 3D SketchUp/lineart white model, realistic materials, global illumination and natural shadows' },
  { id: 'cad-color', label: 'CAD 彩平', stageTitle: 'CAD 彩平图', baseLabel: 'CAD 底图', heroTitle: '黑白 CAD 户型 · 正投影一键彩平', heroDesc: '自动识别门窗墙体与功能分区，套用 8 套建筑级正投影彩平材质与柔和阴影方案。', prompt: 'High-precision architectural colored top-down floor plan presentation render with realistic wood flooring, soft shadows and modern furniture layout' },
  { id: 'ref-gen', label: '参考洗图', stageTitle: '参考图抄同款', baseLabel: '自家底图', heroTitle: '双图融合 · 一键抄同款风格材质', heroDesc: '上传自家空间底图 + 意向参考效果图，把参考图的色调、材质与光影氛围精准迁移到自家户型。', prompt: 'Transfer the exact color palette, materials, furniture aesthetics and lighting atmosphere from the reference image onto the user room while keeping room layout intact' },
  { id: 'inpaint', label: '局部涂抹', stageTitle: '画笔局部重绘替换', baseLabel: '局部改图底图', heroTitle: '画笔涂抹 · 定点换沙发 / 灯具 / 岩板', heroDesc: '直接在右侧画布用画笔涂抹要修改的区域，周围墙面、光影与透视 100% 纹丝不动。', prompt: 'Precisely replace only the masked area with the target interior item while keeping surrounding walls, lighting and perspective completely untouched' },
  { id: 'clear-room', label: '一键清场', stageTitle: '一键清场去杂物', baseLabel: '待清场底图', heroTitle: '清空家具杂物 · 还原干净空房', heroDesc: '支持全屋一键清空旧家具杂物，或切换画笔仅擦除局部杂物，秒得干净空房底图。', prompt: 'Empty out all clutter, furniture and debris cleanly, leaving bare clean floors, walls and windows with consistent natural lighting' },
  { id: 'swap-mat', label: '厨卫换材', stageTitle: '厨卫硬装换材', baseLabel: '厨卫底图', heroTitle: '厨卫硬装 · 柜门 / 台面 / 五金自由搭', heroDesc: '不改橱柜造型与空间透视，自由搭配 10 款柜门、10 款奢石台面与 6 款五金工艺质感。', prompt: 'Replace kitchen/bathroom cabinet doors, countertop stone and hardware finishes accurately while keeping exact cabinet geometry and lighting consistent' },
  { id: 'ai-light', label: 'AI 打光', stageTitle: 'AI 独立重打光', baseLabel: '待调光底图', heroTitle: '不动家具造型 · 秒换日出 / 黄昏 / 夜景', heroDesc: '完全锁定原有硬装软装造型，独立切换自然漫射、落日金光、2700K 夜景与斑驳树影光。', prompt: 'Relight this exact interior space dramatically with the selected lighting setup while keeping every piece of furniture and architecture 100% unchanged' },
  { id: 'upscale', label: '精修扩图', stageTitle: '质感精修 / 扩图', baseLabel: '待精修底图', heroTitle: 'AI 材质洗图精修 & 智能广角扩图', heroDesc: '强化木纹、织物与石材超清微距细节，或智能扩展左右上下广角视野补全完整空间。', prompt: 'Ultra-sharp 4K architectural photography enhancement, crisp wood grain, natural fabric weave, physical reflections and optical clarity' },
  { id: 'roam-video', label: '漫游视频', stageTitle: '空间漫游视频', baseLabel: '首帧画面', heroTitle: '静态效果图 · 一键生成电影级空间漫游', heroDesc: '上传空间首帧实景图，选择 24mm 推进 / 画廊横移 / 日转夜光影 / 弧形环绕运镜直出动态成片。', prompt: 'Smooth cinematic architectural interior walkthrough camera glide through this room, natural light shift, ultra-stable walls and furniture' },
];

const STYLES = [
  { id: 'quiet-italian', name: '静奢意式', sub: '洞石 / 暖灰胡桃木', img: '/interior/after-vintage.jpg', filter: 'saturate(0.82) brightness(1.06)', prompt: 'quiet luxury Italian minimalist interior, travertine stone, warm smoked walnut wood, concealed linear LED lighting' },
  { id: 'wabi-sabi', name: '侘寂原木', sub: '微水泥 / 亚麻原木', img: '/interior/after-vintage.jpg', filter: 'saturate(0.65) brightness(1.14) contrast(0.95)', prompt: 'Japanese Wabi-Sabi organic timber interior, micro-cement lime wash walls, warm natural oak, linen drapes' },
  { id: 'caramel-vintage', name: '焦糖中古', sub: '樱桃木 / 焦糖皮 / 黄铜', img: '/interior/after-vintage.jpg', filter: 'saturate(1.1) contrast(1.04)', prompt: 'mid-century modern caramel vintage interior, cherry wood cabinetry, saddle-brown leather sofa, brushed brass accents' },
  { id: 'french-cream', name: '法式奶油白', sub: '雕花石膏线 / 奶油肌理', img: '/interior/before-clay.jpg', filter: 'sepia(0.18) brightness(1.05)', prompt: 'Parisian creamy white French apartment interior, delicate plaster wall molding, chevron oak parquet, curved boucle sofa' },
  { id: 'light-chevron', name: '轻法式人字拼', sub: '人字拼地板 / 暖白墙', img: '/interior/after-vintage.jpg', filter: 'sepia(0.14) brightness(1.1)', prompt: 'light French minimalist interior, warm herringbone oak flooring, arched doorway, crisp cream walls' },
  { id: 'minimal-concrete', name: '极简微水泥', sub: '无缝艺术水泥 / 极简线条', img: '/interior/before-raw.jpg', filter: 'brightness(1.08) contrast(0.96)', prompt: 'ultra-minimalist architectural micro-cement interior, seamless matte gray surfaces, floor-to-ceiling black steel windows' },
  { id: 'raw-stone', name: '原石柔和风', sub: '自然莱姆石 / 拱形门洞', img: '/interior/before-clay.jpg', filter: 'sepia(0.24) contrast(0.98)', prompt: 'soft natural limestone architectural interior, sculpted plaster arches, organic stone coffee table' },
  { id: 'dark-industrial', name: '暗调轻工业', sub: '深灰水泥 / 黑色金属', img: '/interior/after-vintage.jpg', filter: 'brightness(0.76) contrast(1.15)', prompt: 'moody dark light-industrial loft interior, charcoal concrete, matte black steel shelving, warm amber spotlighting' },
];

const LIGHTING_CARDS = [
  { id: 'diffuse', name: '自然漫射光', sub: '柔和日景通透', bg: 'linear-gradient(135deg,#e2e8f0,#f8fafc)', fg: '#1e293b', filter: 'brightness(1.06) saturate(0.95)', prompt: 'soft natural overcast diffused daylight streaming through large windows' },
  { id: 'sunset', name: '落日金光', sub: '斜阳暖橙长影', bg: 'linear-gradient(135deg,#f59e0b,#7c2d12)', fg: '#fff', filter: 'sepia(0.32) saturate(1.25) brightness(1.02)', prompt: 'golden hour warm sunset sunlight casting long dramatic amber rays across the floor' },
  { id: 'night2700', name: '2700K 夜景', sub: '无主灯洗墙氛围', bg: 'linear-gradient(135deg,#1e1b4b,#451a03)', fg: '#fef3c7', filter: 'brightness(0.72) contrast(1.18) sepia(0.22)', prompt: 'cozy evening architectural night scene with 2700K warm concealed cove LED strip lighting' },
  { id: 'dappled', name: '斑驳树影光', sub: '窗外绿植光斑', bg: 'linear-gradient(135deg,#3f6212,#14532d)', fg: '#ecfccb', filter: 'contrast(1.08) saturate(1.05)', prompt: 'dappled sunlight filtering through tree foliage outside casting organic leaf shadows on walls' },
  { id: 'tyndall', name: '丁达尔光束', sub: '挑高空间体积光', bg: 'linear-gradient(135deg,#334155,#0f172a)', fg: '#e2e8f0', filter: 'contrast(1.14) brightness(0.95)', prompt: 'dramatic volumetric Tyndall sunbeams cutting diagonally across architectural space' },
  { id: 'editorial', name: '杂志棚拍光', sub: 'AD 安邸均质布光', bg: 'linear-gradient(135deg,#44403c,#1c1917)', fg: '#fafaf9', filter: 'contrast(1.06) brightness(1.04)', prompt: 'Architectural Digest editorial magazine studio lighting, crisp balanced highlights and clean shadows' },
];

const CAD_COLOR_PLANS = [
  { id: 'oak-stone', name: '暖橡木 + 石材', sub: '现代自然彩平', swatch: 'linear-gradient(135deg,#d6b892,#e7e5e4)', floor: '#dfc5a2', stone: '#e5e2dc', sofa: '#c9bba8', accent: '#9c7853' },
  { id: 'walnut-lux', name: '胡桃木轻奢彩平', sub: '深胡桃 + 岩板', swatch: 'linear-gradient(135deg,#6b4c35,#cbd5e1)', floor: '#7a5940', stone: '#cbd5e1', sofa: '#52463d', accent: '#b48a5a' },
  { id: 'watercolor', name: '建筑手绘水彩风', sub: '淡雅水彩笔触', swatch: 'linear-gradient(135deg,#dbeafe,#fef3c7)', floor: '#f2ead3', stone: '#dce9f5', sofa: '#c6d6c3', accent: '#6d94b8' },
  { id: 'cream-min', name: '奶油极简素雅风', sub: '低饱和柔白', swatch: 'linear-gradient(135deg,#f5f0e6,#e8dfd1)', floor: '#f2ece1', stone: '#ebe4d8', sofa: '#dcd1c0', accent: '#b8a58e' },
  { id: 'travertine', name: '洞石 + 哑光岩板', sub: '意式高阶质感', swatch: 'linear-gradient(135deg,#cfc6b8,#94a3b8)', floor: '#d1c8b9', stone: '#9ca3af', sofa: '#8d857b', accent: '#57534e' },
  { id: 'chevron-fr', name: '法式人字拼彩平', sub: '暖金人字木纹', swatch: 'linear-gradient(135deg,#d9a96f,#f4ece0)', floor: '#ddb37c', stone: '#f3ece0', sofa: '#cbbba4', accent: '#8e6238' },
  { id: 'nordic-ash', name: '北欧浅白蜡木', sub: '清新浅木白墙', swatch: 'linear-gradient(135deg,#e7dcc9,#f8fafc)', floor: '#e8decb', stone: '#f1f5f9', sofa: '#cbd5e1', accent: '#64748b' },
  { id: 'mono-arch', name: '黑白极简建筑图', sub: '竞赛级线面灰阶', swatch: 'linear-gradient(135deg,#27272a,#e4e4e7)', floor: '#e4e4e7', stone: '#d4d4d8', sofa: '#a1a1aa', accent: '#27272a' },
];

const SPACES = ['客厅', '主卧', '厨房', '餐厅', '卫浴', '书房', '咖啡·零售', '酒店大堂'];
const INPAINT_TARGETS = ['按提示词/附图替换', '换主沙发', '换吊灯/灯具', '换电视/背景墙材质', '换地板/砖面', '换纱帘窗帘', '换地毯/摆件'];
const CABINET_FINISHES = ['直纹白橡木', '格栅胡桃木', '哑光奶油白', '鼠尾草灰绿', '烟熏黑橡木', '暖灰肤感板', '微水泥米沙', '深咖炭化木', '哑光极夜黑', '陶土暖棕漆'];
const COUNTERTOP_FINISHES = ['紫罗兰奢石', '罗马洞石', '泰姬陵石英岩', '炭黑皂石', '鱼肚白金纹', '潘多拉奢石', '宝格丽灰石', '亚马逊绿奢石', '纯白微晶石', '拉丝不锈钢'];
const HARDWARE_FINISHES = ['拉丝黄铜', '拉丝镍银', '哑光黑五金', '拉丝枪灰', '香槟古铜', '极简免拉手'];
const ROAM_MOTIONS = [
  { id: 'push24', label: '24mm 平稳推进', desc: '电影广角匀速向前进入空间' },
  { id: 'pan', label: '画廊缓慢横移', desc: '轨道左右平移展示空间纵深' },
  { id: 'day2night', label: '日转夜灯光渐变', desc: '机位微动 + 日光过渡到 2700K 夜景' },
  { id: 'arc', label: '微弧度空间环绕', desc: '围绕视觉中心轻柔弧线运镜' },
];

const FURNITURE_ITEMS = [
  { id: 'l-sofa', label: 'L型沙发', w: 96, h: 52, color: '#cbd5e1' },
  { id: 'armchair', label: '单人沙发', w: 38, h: 36, color: '#d6d3d1' },
  { id: 'coffee', label: '茶几', w: 50, h: 28, color: '#e7e5e4' },
  { id: 'tv', label: '电视柜', w: 92, h: 20, color: '#a8a29e' },
  { id: 'table-s', label: '小餐桌', w: 52, h: 38, color: '#d6b892' },
  { id: 'table-l', label: '大餐桌', w: 84, h: 44, color: '#c9a679' },
  { id: 'desk', label: '书桌', w: 62, h: 28, color: '#cbd5e1' },
  { id: 'chair', label: '椅子', w: 22, h: 22, color: '#94a3b8' },
  { id: 'bed-d', label: '双人床', w: 78, h: 86, color: '#e2e8f0' },
  { id: 'bed-s', label: '单人床', w: 48, h: 82, color: '#e2e8f0' },
  { id: 'night', label: '床头柜', w: 22, h: 22, color: '#d6b892' },
  { id: 'wardrobe', label: '衣柜', w: 86, h: 26, color: '#a8a29e' },
  { id: 'toilet', label: '马桶', w: 22, h: 30, color: '#f1f5f9' },
  { id: 'sink', label: '洗手台', w: 44, h: 24, color: '#e2e8f0' },
];

type FloorItem = { uid: string; label: string; x: number; y: number; w: number; h: number; color: string };
const FLOOR_PRESETS: Record<string, { name: string; area: string; items: FloorItem[] }> = {
  '108': {
    name: '108㎡ 全屋搭建样板', area: '108㎡',
    items: [
      { uid: 'f1', label: 'L型沙发', x: 52, y: 150, w: 108, h: 54, color: '#cbd5e1' },
      { uid: 'f2', label: '茶几', x: 76, y: 104, w: 58, h: 30, color: '#e7e5e4' },
      { uid: 'f3', label: '电视柜', x: 54, y: 42, w: 102, h: 22, color: '#a8a29e' },
      { uid: 'f4', label: '大餐桌', x: 210, y: 74, w: 86, h: 46, color: '#d6b892' },
      { uid: 'f5', label: '双人床', x: 220, y: 174, w: 82, h: 88, color: '#e2e8f0' },
    ],
  },
  '82': {
    name: '82㎡ 挑高落地窗 Loft 公寓', area: '82㎡',
    items: [
      { uid: 'l1', label: 'L型沙发', x: 64, y: 148, w: 98, h: 50, color: '#cbd5e1' },
      { uid: 'l2', label: '茶几', x: 86, y: 106, w: 48, h: 26, color: '#e7e5e4' },
      { uid: 'l3', label: '书桌', x: 215, y: 54, w: 72, h: 30, color: '#d6b892' },
      { uid: 'l4', label: '单人床', x: 228, y: 158, w: 56, h: 86, color: '#e2e8f0' },
    ],
  },
  '92': {
    name: '92㎡ 精品咖啡商业空间', area: '92㎡',
    items: [
      { uid: 'c1', label: '吧台', x: 46, y: 44, w: 138, h: 30, color: '#c9a679' },
      { uid: 'c2', label: '小餐桌', x: 62, y: 132, w: 52, h: 38, color: '#d6b892' },
      { uid: 'c3', label: '小餐桌', x: 146, y: 132, w: 52, h: 38, color: '#d6b892' },
      { uid: 'c4', label: '大餐桌', x: 222, y: 106, w: 82, h: 48, color: '#cbd5e1' },
    ],
  },
};

const CASES: { badge: string; title: string; mode: ModeId; style: string; before: string; after: string }[] = [
  { badge: '旧房翻新对比', title: '现房改造 · 锁定墙面门窗', mode: 'renovation', style: 'quiet-italian', before: '/interior/before-raw.jpg', after: '/interior/after-vintage.jpg' },
  { badge: '画笔局部重绘', title: '画笔涂抹 · 定点换沙发 / 灯具 / 岩板', mode: 'inpaint', style: 'caramel-vintage', before: '/interior/before-raw.jpg', after: '/interior/after-vintage.jpg' },
  { badge: '白模 / 线稿出图', title: 'SU 白模 / 透视线稿秒变实景图', mode: 'white-model', style: 'french-cream', before: '/interior/before-clay.jpg', after: '/interior/after-vintage.jpg' },
  { badge: 'CAD 彩平上色', title: '黑白 CAD 户型图正投影上色', mode: 'cad-color', style: 'wabi-sabi', before: '/interior/before-clay.jpg', after: '/interior/after-vintage.jpg' },
  { badge: 'AI 独立换打光', title: '不改家具造型 · 秒换黄昏与夜景光影', mode: 'ai-light', style: 'dark-industrial', before: '/interior/after-vintage.jpg', after: '/interior/after-vintage.jpg' },
  { badge: 'CAD 转 3D 白模相机', title: 'CAD 户型 · 3D 白模多机位出图', mode: 'cad3d', style: 'quiet-italian', before: '/interior/before-clay.jpg', after: '/interior/after-vintage.jpg' },
];

export default function InteriorStudio() {
  const { imageModel, videoModel } = useAiConfig();
  const { add: addAsset } = useAssets();

  const [modeId, setModeId] = useState<ModeId>('renovation');
  const [styleId, setStyleId] = useState(STYLES[0].id);
  const [lightId, setLightId] = useState(LIGHTING_CARDS[0].id);
  const [model, setModel] = useState(imageModel || 'muse-image-协议');
  const [vidModel, setVidModel] = useState(videoModel || 'muse-video-协议');
  const [resolution, setResolution] = useState('2K');
  const [ratio, setRatio] = useState('16:9');
  const [batchCount, setBatchCount] = useState<1 | 4>(1);

  // 模式专属状态
  const [spaceType, setSpaceType] = useState('客厅');
  const [renoScope, setRenoScope] = useState<'full' | 'soft' | 'hard'>('full');
  const [structLock, setStructLock] = useState(80);
  const [whiteBaseType, setWhiteBaseType] = useState<'su' | 'sketch' | 'lineart'>('su');
  const [cadColorId, setCadColorId] = useState(CAD_COLOR_PLANS[0].id);
  const [styleRefImg, setStyleRefImg] = useState('');
  const [inpaintTarget, setInpaintTarget] = useState(INPAINT_TARGETS[1]);
  const [clearScope, setClearScope] = useState<'all' | 'brush'>('all');
  const [cabinetMat, setCabinetMat] = useState(CABINET_FINISHES[0]);
  const [countertopMat, setCountertopMat] = useState(COUNTERTOP_FINISHES[1]);
  const [hardwareMat, setHardwareMat] = useState(HARDWARE_FINISHES[0]);
  const [upscaleMode, setUpscaleMode] = useState<'refine' | 'outpaint'>('refine');
  const [roamMotion, setRoamMotion] = useState(ROAM_MOTIONS[0].id);
  const [roamSec, setRoamSec] = useState<5 | 8 | 10 | 15>(5);

  // CAD 3D 独立交互编辑器状态
  const [cadLeftTab, setCadLeftTab] = useState<'struct' | 'furn' | 'cam'>('struct');
  const [cadTool, setCadTool] = useState<'select' | 'room' | 'door' | 'window' | 'wall' | 'pillar'>('select');
  const [cadPresetKey, setCadPresetKey] = useState<string>('108');
  const [floorItems, setFloorItems] = useState<FloorItem[]>(FLOOR_PRESETS['108'].items);
  const [cadViewMode, setCadViewMode] = useState<'split' | '3d' | '2d'>('split');
  const [cadSurface, setCadSurface] = useState<'clay' | 'night'>('clay');
  const [cadCam, setCadCam] = useState<'bird45' | 'living' | 'balcony' | 'master'>('bird45');
  const [ceilingH, setCeilingH] = useState(2.85);
  const [eyeH, setEyeH] = useState(1.48);
  const [focalMm, setFocalMm] = useState(24);
  const [showTopCut, setShowTopCut] = useState(true);

  // 画笔涂抹遮罩画布状态（局部涂抹 & 一键清场-涂抹模式）
  const [brushMode, setBrushMode] = useState<'brush' | 'eraser'>('brush');
  const [brushSize, setBrushSize] = useState(42);
  const [strokeCount, setStrokeCount] = useState(0);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  // 底图、材质与右侧舞台
  const [baseImg, setBaseImg] = useState('');
  const [matImgs, setMatImgs] = useState<string[]>([]);
  const [extraPrompt, setExtraPrompt] = useState('');
  const [splitPct, setSplitPct] = useState(50);
  const [demoBefore, setDemoBefore] = useState('/interior/before-raw.jpg');
  const [demoAfter, setDemoAfter] = useState('/interior/after-vintage.jpg');
  const [rightTab, setRightTab] = useState<'white' | 'stage' | 'cases' | 'history'>('stage');
  const [stageView, setStageView] = useState<'slider' | 'result' | 'side' | 'brush' | 'zoom'>('slider');
  const [results, setResults] = useState<{ url: string; kind: 'image' | 'video'; mode: string; style: string; base?: string }[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const baseInputRef = useRef<HTMLInputElement>(null);
  const styleRefInputRef = useRef<HTMLInputElement>(null);
  const matInputRef = useRef<HTMLInputElement>(null);

  const mode = MODES.find((m) => m.id === modeId) || MODES[1];
  const style = STYLES.find((s) => s.id === styleId) || STYLES[0];
  const light = LIGHTING_CARDS.find((l) => l.id === lightId) || LIGHTING_CARDS[0];
  const cadPlan = CAD_COLOR_PLANS.find((c) => c.id === cadColorId) || CAD_COLOR_PLANS[0];

  const isBrushWorkspace = modeId === 'inpaint' || (modeId === 'clear-room' && clearScope === 'brush');

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('potato_interior_base');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.url) setBaseImg(parsed.url);
        sessionStorage.removeItem('potato_interior_base');
      }
    } catch {}
  }, []);

  const switchMode = (id: ModeId) => {
    setModeId(id);
    if (id === 'cad3d') {
      setRightTab('white');
    } else {
      if (rightTab === 'white') setRightTab('stage');
      if (id === 'white-model' || id === 'cad-color') setDemoBefore('/interior/before-clay.jpg');
      else if (id === 'ai-light' || id === 'upscale' || id === 'roam-video') setDemoBefore('/interior/after-vintage.jpg');
      else setDemoBefore('/interior/before-raw.jpg');
      if (id === 'inpaint') setStageView('brush');
      else if (stageView === 'brush') setStageView('slider');
    }
  };

  const uploadFileTo = (setter: (v: string) => void) => (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setter(String(r.result || ''));
    r.readAsDataURL(file);
  };

  const uploadMats = async (files: FileList | null) => {
    if (!files) return;
    const out: string[] = [];
    for (const f of Array.from(files).slice(0, 14)) {
      out.push(await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); }));
    }
    setMatImgs((prev) => [...prev, ...out].slice(0, 14));
  };

  // 画笔涂抹绘制逻辑
  const drawMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = maskCanvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * cv.width;
    const y = ((e.clientY - rect.top) / rect.height) * cv.height;
    const ctx = cv.getContext('2d')!;
    ctx.globalCompositeOperation = brushMode === 'eraser' ? 'destination-out' : 'source-over';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const clearMask = () => {
    const cv = maskCanvasRef.current;
    if (cv) cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
    setStrokeCount(0);
  };

  const snapCadToRender = () => {
    setDemoBefore('/interior/before-clay.jpg');
    setModeId('white-model');
    setRightTab('stage');
    setMsg(`✓ 已截取当前「${FLOOR_PRESETS[cadPresetKey]?.name || '自定义户型'} · ${cadCam}」3D 白模视图并导入「白模线稿」出实景`);
  };

  const runRender = async () => {
    setBusy(true);
    setMsg(`正在执行「${mode.stageTitle}」(${resolution} · ${ratio})…`);
    try {
      let detail = '';
      if (modeId === 'renovation') detail = `Space: ${spaceType}, Scope: ${renoScope}, StructureLock: ${structLock}%, Style: ${style.prompt}, Lighting: ${light.prompt}`;
      else if (modeId === 'bare-shell') detail = `Space: ${spaceType}, Style: ${style.prompt}, Lighting: ${light.prompt}`;
      else if (modeId === 'white-model') detail = `BaseType: ${whiteBaseType}, Space: ${spaceType}, StructureLock: ${structLock}%, Style: ${style.prompt}, Lighting: ${light.prompt}`;
      else if (modeId === 'cad-color') detail = `Colored floorplan scheme: ${cadPlan.name} (${cadPlan.sub})`;
      else if (modeId === 'ref-gen') detail = `Scope: ${renoScope}, StructureLock: ${structLock}%, Lighting: ${light.prompt}`;
      else if (modeId === 'inpaint') detail = `Target replacement: ${inpaintTarget}, Brush strokes: ${strokeCount}`;
      else if (modeId === 'clear-room') detail = `Clear scope: ${clearScope === 'all' ? 'entire room empty' : 'masked region only'}`;
      else if (modeId === 'swap-mat') detail = `Cabinet: ${cabinetMat}, Countertop: ${countertopMat}, Hardware: ${hardwareMat}, Lighting: ${light.prompt}`;
      else if (modeId === 'ai-light') detail = `Lighting: ${light.prompt}`;
      else if (modeId === 'upscale') detail = `Mode: ${upscaleMode === 'refine' ? 'material texture 4K polish' : 'wide-angle outpaint expansion'}`;
      else if (modeId === 'roam-video') detail = `Camera motion: ${ROAM_MOTIONS.find((x) => x.id === roamMotion)?.label}, Duration: ${roamSec}s`;

      const fullPrompt = `${mode.prompt}. ${detail}.${extraPrompt.trim() ? ` Extra: ${extraPrompt.trim()}.` : ''} Architectural photography, realistic scale and lighting, no text.`;
      if (modeId === 'roam-video') {
        const urls = await generateVideo(
          { type: 'video', prompt: fullPrompt, model: vidModel, seconds: roamSec, resolution, ratio },
          { first: baseImg || undefined, refs: matImgs }
        );
        if (urls[0]) {
          setResults((prev) => [{ url: urls[0], kind: 'video', mode: mode.label, style: roamMotion, base: baseImg }, ...prev]);
          setActiveIdx(0);
          addAsset({ kind: 'video', title: `室内漫游·${roamSec}s`, url: urls[0], tags: ['scene'] });
          setMsg('✓ 空间漫游视频已生成并存入素材库');
        }
      } else {
        const refs = [baseImg, styleRefImg, ...matImgs].filter(Boolean);
        const sizeMap: Record<string, string> = { '720p': '1280x720', '1080p': '1920x1080', '2K': '2560x1440', '4K': '3840x2160' };
        const urls = await generateImage({ type: 'image', prompt: fullPrompt, model, size: sizeMap[resolution] || '1920x1080', ratio, count: batchCount }, refs);
        if (urls[0]) {
          setResults((prev) => [{ url: urls[0], kind: 'image', mode: mode.label, style: style.name, base: baseImg }, ...prev]);
          setActiveIdx(0);
          addAsset({ kind: 'image', title: `${mode.label}·${style.name}`, url: urls[0], tags: ['scene'] });
          setMsg(`✓ 「${mode.stageTitle}」生成完成，已存入素材库`);
        }
      }
    } catch (e: any) {
      setMsg(`生成提示：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const currentRes = results[activeIdx];
  const beforeSrc = currentRes?.base || baseImg || demoBefore;
  const afterSrc = currentRes?.kind === 'image' ? currentRes.url : demoAfter;
  const afterFilter = modeId === 'ai-light' ? light.filter : modeId === 'cad-color' ? 'saturate(1.12) contrast(1.04)' : undefined;

  const showMats = ['renovation', 'bare-shell', 'white-model', 'cad-color', 'ref-gen', 'inpaint', 'swap-mat'].includes(modeId);
  const showStyles = ['renovation', 'bare-shell', 'white-model'].includes(modeId);
  const showLighting = ['renovation', 'bare-shell', 'white-model', 'ref-gen', 'swap-mat', 'ai-light'].includes(modeId);
  const showSpace = ['renovation', 'bare-shell', 'white-model'].includes(modeId);
  const showScope = ['renovation', 'ref-gen'].includes(modeId);
  const showStructLock = ['renovation', 'white-model', 'ref-gen'].includes(modeId);

  return (
    <main className="page int-page">
      {/* 顶部 12 模式切换条（1:1 对齐 AI Fantas 室内设计全部 12 项） */}
      <div className="int-mode-bar">
        {MODES.map((m) => (
          <button key={m.id} className={modeId === m.id ? 'on' : ''} onClick={() => switchMode(m.id)}>
            {m.label}
          </button>
        ))}
        <span className="int-count-tag">共 12</span>
      </div>

      <div className="int-layout">
        {/* ==================== 左侧专属参数栏（按 12 个模式动态切换真实专属控件） ==================== */}
        <aside className="int-side">
          {modeId === 'cad3d' ? (
            /* 模式 1：CAD 3D 独立户型/家具/机位控制台 */
            <>
              <div className="pill-tabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)' }}>
                {([['struct', '结构'], ['furn', '家具'], ['cam', '机位']] as const).map(([k, lbl]) => (
                  <button key={k} className={`pill-tab ${cadLeftTab === k ? 'active' : ''}`} style={{ height: 30, fontSize: 12 }} onClick={() => setCadLeftTab(k)}>{lbl}</button>
                ))}
              </div>

              {cadLeftTab === 'struct' && (
                <>
                  <div className="int-blk">
                    <span className="int-lbl">建筑结构工具（6 项）</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>
                      {([['select', '↖ 选择'], ['room', '▢ 空房间'], ['door', '🚪 门'], ['window', '⊞ 窗'], ['wall', '╱ 画墙'], ['pillar', '▪ 柱子']] as const).map(([k, lbl]) => (
                        <button key={k} className={`btn ${cadTool === k ? 'primary' : ''}`} style={{ padding: '6px 4px', fontSize: 11.5 }} onClick={() => setCadTool(k)}>{lbl}</button>
                      ))}
                    </div>
                    <div className="row" style={{ gap: 6, marginTop: 8 }}>
                      <button className="btn" style={{ flex: 1, fontSize: 11.5 }} onClick={() => setFloorItems(FLOOR_PRESETS['108'].items)}>单间起手</button>
                      <button className="btn" style={{ flex: 1, fontSize: 11.5 }} onClick={() => setFloorItems([])}>空白画布</button>
                    </div>
                  </div>
                  <div className="int-blk">
                    <span className="int-lbl">样板户型（一键加载 2D + 3D 白模）</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {Object.entries(FLOOR_PRESETS).map(([k, pre]) => (
                        <button
                          key={k}
                          className={`btn ${cadPresetKey === k ? 'primary' : ''}`}
                          style={{ justifyContent: 'space-between', padding: '8px 10px', fontSize: 12 }}
                          onClick={() => { setCadPresetKey(k); setFloorItems(pre.items); setMsg(`已加载样板户型：${pre.name}`); }}
                        >
                          <span>{pre.name}</span>
                          <span className="num" style={{ opacity: 0.7 }}>{pre.items.length} 件</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {cadLeftTab === 'furn' && (
                <div className="int-blk">
                  <span className="int-lbl">14 种家具块（点击直接摆入户型）</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 6 }}>
                    {FURNITURE_ITEMS.map((f) => (
                      <button
                        key={f.id}
                        className="btn"
                        style={{ justifyContent: 'space-between', padding: '6px 9px', fontSize: 11.5 }}
                        onClick={() => {
                          setFloorItems((prev) => [...prev, { uid: `${f.id}_${Date.now()}`, label: f.label, x: 70 + ((prev.length * 29) % 180), y: 70 + ((prev.length * 23) % 150), w: f.w, h: f.h, color: f.color }]);
                          setMsg(`已放置家具：${f.label}`);
                        }}
                      >
                        <span>＋ {f.label}</span>
                        <span className="num muted" style={{ fontSize: 10 }}>{f.w}×{f.h}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cadLeftTab === 'cam' && (
                <div className="int-blk" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span className="int-lbl">导入 CAD & 相机参数</span>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn" style={{ flex: 1, fontSize: 11.5 }} onClick={() => baseInputRef.current?.click()}>↑ 传 .DXF / 户型图</button>
                    <button className="btn" style={{ flex: 1, fontSize: 11.5 }} onClick={() => { setCadPresetKey('108'); setFloorItems(FLOOR_PRESETS['108'].items); setMsg('已载入标准 .DXF 样板'); }}>样板 .DXF</button>
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between', fontSize: 12 }}><span>层高</span><strong className="num">{ceilingH.toFixed(2)}m</strong></div>
                  <input type="range" min={2.4} max={4.5} step={0.05} value={ceilingH} onChange={(e) => setCeilingH(Number(e.target.value))} />
                  <div className="row" style={{ justifyContent: 'space-between', fontSize: 12 }}><span>视高</span><strong className="num">{eyeH.toFixed(2)}m</strong></div>
                  <input type="range" min={1.0} max={2.4} step={0.04} value={eyeH} onChange={(e) => setEyeH(Number(e.target.value))} />
                  <div className="row" style={{ justifyContent: 'space-between', fontSize: 12 }}><span>镜头焦距</span><strong className="num">{focalMm}mm</strong></div>
                  <input type="range" min={16} max={50} step={1} value={focalMm} onChange={(e) => setFocalMm(Number(e.target.value))} />
                  <label className="row small" style={{ justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>显示家具剖切顶面</span>
                    <input type="checkbox" checked={showTopCut} onChange={(e) => setShowTopCut(e.target.checked)} />
                  </label>
                </div>
              )}

              <div className="row" style={{ gap: 6, marginTop: 'auto' }}>
                <button className="btn" style={{ flex: 1 }} onClick={() => switchMode('cad-color')}>2D 彩平</button>
                <button className="btn primary" style={{ flex: 1.5 }} onClick={snapCadToRender}>截白模 → 出实景</button>
              </div>
              <input ref={baseInputRef} type="file" accept=".dxf,image/*" hidden onChange={(e) => uploadFileTo(setBaseImg)(e.target.files?.[0])} />
            </>
          ) : (
            /* 模式 2–12：按当前模式渲染各自专属控件 */
            <>
              <div className="int-blk">
                <span className="int-lbl">{modeId === 'roam-video' ? '视频生成模型' : '生图模型（含正版品牌图标）'}</span>
                {modeId === 'roam-video'
                  ? <ModelPicker kind="video" value={vidModel} onChange={setVidModel} />
                  : <ModelPicker kind="image" value={model} onChange={setModel} />}
              </div>

              {/* 底图上传（参考洗图模式渲染双上传框：自家底图 + 风格参考图） */}
              <div className="int-blk">
                <div className="int-row-h">
                  <span className="int-lbl">{mode.baseLabel}</span>
                  <button className="int-link" onClick={() => { setBaseImg(demoBefore); setMsg(`已加载「${mode.label}」示例底图`); }}>✦ 示例</button>
                </div>
                <div className="int-upload" onClick={() => baseInputRef.current?.click()}>
                  {baseImg ? <img src={baseImg} alt="base" /> : (
                    <>
                      <div style={{ fontSize: 16 }}>⬆</div>
                      <strong>{mode.baseLabel}</strong>
                      <span className="small muted">{modeId === 'inpaint' ? '上传后在右图直接涂抹替换区' : '点击上传空间照片 / 毛坯 / 白模 / CAD'}</span>
                    </>
                  )}
                </div>
                <input ref={baseInputRef} type="file" accept="image/*" hidden onChange={(e) => uploadFileTo(setBaseImg)(e.target.files?.[0])} />

                {modeId === 'ref-gen' && (
                  <div style={{ marginTop: 8 }}>
                    <div className="int-row-h">
                      <span className="int-lbl">风格参考图（上传目标效果图）</span>
                      <button className="int-link" onClick={() => setStyleRefImg('/interior/after-vintage.jpg')}>✦ 示例参考</button>
                    </div>
                    <div className="int-upload" style={{ minHeight: 84 }} onClick={() => styleRefInputRef.current?.click()}>
                      {styleRefImg ? <img src={styleRefImg} alt="style-ref" /> : (
                        <>
                          <div style={{ fontSize: 15 }}>🖼</div>
                          <strong>上传目标风格效果图</strong>
                        </>
                      )}
                    </div>
                    <input ref={styleRefInputRef} type="file" accept="image/*" hidden onChange={(e) => uploadFileTo(setStyleRefImg)(e.target.files?.[0])} />
                  </div>
                )}
              </div>

              {/* 模式 4 白模线稿独有：底图类型 3 选 1 */}
              {modeId === 'white-model' && (
                <div className="int-blk">
                  <span className="int-lbl">底图类型</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 5 }}>
                    {([['su', 'SU 白模'], ['sketch', '手绘草图'], ['lineart', '建筑线稿']] as const).map(([k, lbl]) => (
                      <button key={k} className={`btn ${whiteBaseType === k ? 'primary' : ''}`} style={{ padding: '5px 4px', fontSize: 11.5 }} onClick={() => setWhiteBaseType(k)}>{lbl}</button>
                    ))}
                  </div>
                </div>
              )}

              {/* 自定义材质（仅适用模式显示） */}
              {showMats && (
                <div className="int-blk">
                  <div className="int-row-h">
                    <span className="int-lbl">自定义材质 · {matImgs.length}/14</span>
                    <button className="int-link" onClick={() => matInputRef.current?.click()}>↑ 上传</button>
                  </div>
                  <button className="int-mat-btn" onClick={() => matInputRef.current?.click()}>＋ 拖入或上传材质贴图 / 单品图</button>
                  <input ref={matInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => uploadMats(e.target.files)} />
                  {matImgs.length > 0 && (
                    <div className="row" style={{ gap: 5, marginTop: 6 }}>
                      {matImgs.map((u, idx) => <img key={idx} src={u} alt="" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover' }} />)}
                    </div>
                  )}
                </div>
              )}

              {/* 模式 5 CAD 彩平独有：8 套彩平方案 */}
              {modeId === 'cad-color' && (
                <div className="int-blk">
                  <span className="int-lbl">彩平方案（8 套正投影方案）</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {CAD_COLOR_PLANS.map((cp) => (
                      <button
                        key={cp.id}
                        className="btn"
                        style={{
                          flexDirection: 'column', alignItems: 'flex-start', padding: '7px 8px', gap: 3,
                          borderColor: cadColorId === cp.id ? 'var(--fg)' : 'var(--line)',
                          background: cadColorId === cp.id ? 'var(--card-2)' : 'var(--card)',
                        }}
                        onClick={() => setCadColorId(cp.id)}
                      >
                        <span style={{ width: '100%', height: 14, borderRadius: 4, background: cp.swatch, display: 'block' }} />
                        <strong style={{ fontSize: 11 }}>{cp.name}</strong>
                        <span className="muted" style={{ fontSize: 10 }}>{cp.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 模式 7 局部涂抹独有：7 类替换目标 */}
              {modeId === 'inpaint' && (
                <div className="int-blk">
                  <span className="int-lbl">替换目标（配合右侧画笔涂抹）</span>
                  <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                    {INPAINT_TARGETS.map((t) => (
                      <button key={t} className={`btn ${inpaintTarget === t ? 'primary' : ''}`} style={{ padding: '4px 8px', fontSize: 11.5 }} onClick={() => setInpaintTarget(t)}>{t}</button>
                    ))}
                  </div>
                </div>
              )}

              {/* 模式 8 一键清场独有：清场范围 */}
              {modeId === 'clear-room' && (
                <div className="int-blk">
                  <span className="int-lbl">清场范围</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button className={`btn ${clearScope === 'all' ? 'primary' : ''}`} style={{ fontSize: 11.5 }} onClick={() => { setClearScope('all'); setStageView('slider'); }}>全屋一键清空家具</button>
                    <button className={`btn ${clearScope === 'brush' ? 'primary' : ''}`} style={{ fontSize: 11.5 }} onClick={() => { setClearScope('brush'); setStageView('brush'); }}>仅擦除画笔涂抹区</button>
                  </div>
                </div>
              )}

              {/* 模式 9 厨卫换材独有：柜门 10 / 台面 10 / 五金 6 */}
              {modeId === 'swap-mat' && (
                <>
                  <div className="int-blk">
                    <span className="int-lbl">柜门材质（10 选 1）</span>
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      {CABINET_FINISHES.map((x) => (
                        <button key={x} className={`btn ${cabinetMat === x ? 'primary' : ''}`} style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => setCabinetMat(x)}>{x}</button>
                      ))}
                    </div>
                  </div>
                  <div className="int-blk">
                    <span className="int-lbl">台面石材（10 选 1）</span>
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      {COUNTERTOP_FINISHES.map((x) => (
                        <button key={x} className={`btn ${countertopMat === x ? 'primary' : ''}`} style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => setCountertopMat(x)}>{x}</button>
                      ))}
                    </div>
                  </div>
                  <div className="int-blk">
                    <span className="int-lbl">五金工艺（6 选 1）</span>
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      {HARDWARE_FINISHES.map((x) => (
                        <button key={x} className={`btn ${hardwareMat === x ? 'primary' : ''}`} style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => setHardwareMat(x)}>{x}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* 模式 11 精修扩图独有：精修模式 */}
              {modeId === 'upscale' && (
                <div className="int-blk">
                  <span className="int-lbl">精修模式</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button className={`btn ${upscaleMode === 'refine' ? 'primary' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setUpscaleMode('refine')}>AI 材质质感洗图精修</button>
                    <button className={`btn ${upscaleMode === 'outpaint' ? 'primary' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setUpscaleMode('outpaint')}>智能广角镜头扩图</button>
                  </div>
                </div>
              )}

              {/* 模式 12 漫游视频独有：4 选 1 运镜与视频时长 */}
              {modeId === 'roam-video' && (
                <div className="int-blk">
                  <span className="int-lbl">运镜方式（4 选 1）</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {ROAM_MOTIONS.map((rm) => (
                      <button
                        key={rm.id}
                        className={`btn ${roamMotion === rm.id ? 'primary' : ''}`}
                        style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '7px 8px', gap: 2 }}
                        onClick={() => setRoamMotion(rm.id)}
                      >
                        <strong style={{ fontSize: 11.5 }}>{rm.label}</strong>
                        <span style={{ fontSize: 10, opacity: 0.72, whiteSpace: 'normal', textAlign: 'left' }}>{rm.desc}</span>
                      </button>
                    ))}
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    <span className="small muted">视频时长：</span>
                    {([5, 8, 10, 15] as const).map((s) => (
                      <button key={s} className={`btn ${roamSec === s ? 'primary' : ''}`} style={{ padding: '3px 8px', fontSize: 11.5 }} onClick={() => setRoamSec(s)}>{s} 秒</button>
                    ))}
                  </div>
                </div>
              )}

              {/* 通用 8 风格卡（仅旧房改造 / 毛坯软装 / 白模线稿） */}
              {showStyles && (
                <div className="int-blk">
                  <span className="int-lbl">设计风格（8 款）</span>
                  <div className="int-style-grid">
                    {STYLES.map((s) => (
                      <button key={s.id} className={`int-style-card ${styleId === s.id ? 'on' : ''}`} onClick={() => setStyleId(s.id)}>
                        <img src={s.img} alt={s.name} style={{ filter: s.filter }} />
                        <div className="int-style-ov">
                          <strong>{s.name}</strong>
                          <span>{s.sub}</span>
                        </div>
                        {styleId === s.id && <i className="int-check">✓</i>}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6 张视觉打光卡（旧房 / 毛坯 / 白模 / 参考洗图 / 厨卫换材 / AI 打光） */}
              {showLighting && (
                <div className="int-blk">
                  <span className="int-lbl">物理打光（6 套光影）</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 6 }}>
                    {LIGHTING_CARDS.map((lc) => (
                      <button
                        key={lc.id}
                        type="button"
                        onClick={() => setLightId(lc.id)}
                        style={{
                          padding: '7px 8px', borderRadius: 9, textAlign: 'left', cursor: 'pointer',
                          background: lc.bg, color: lc.fg,
                          border: lightId === lc.id ? '2px solid var(--fg)' : '1px solid var(--line)',
                        }}
                      >
                        <div style={{ fontSize: 11.5, fontWeight: 700 }}>{lc.name}</div>
                        <div style={{ fontSize: 10, opacity: 0.85 }}>{lc.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 空间 / 改图范围 / 结构锁定 */}
              {(showSpace || showScope || showStructLock) && (
                <div className="int-blk" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {showSpace && (
                    <div>
                      <span className="int-lbl">空间类型</span>
                      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                        {SPACES.map((sp) => (
                          <button key={sp} className={`btn ${spaceType === sp ? 'primary' : ''}`} style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => setSpaceType(sp)}>{sp}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {showScope && (
                    <div>
                      <span className="int-lbl">改图范围</span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 5 }}>
                        {([['full', '全案重塑'], ['soft', '只换软装'], ['hard', '只改硬装']] as const).map(([k, lbl]) => (
                          <button key={k} className={`btn ${renoScope === k ? 'primary' : ''}`} style={{ padding: '4px 4px', fontSize: 11.5 }} onClick={() => setRenoScope(k)}>{lbl}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {showStructLock && (
                    <div>
                      <div className="row" style={{ justifyContent: 'space-between', fontSize: 11.5 }}>
                        <span className="muted">结构锁定（保持墙体门窗）</span>
                        <strong className="num">{structLock}%</strong>
                      </div>
                      <input type="range" min={20} max={100} value={structLock} onChange={(e) => setStructLock(Number(e.target.value))} style={{ width: '100%' }} />
                    </div>
                  )}
                </div>
              )}

              {/* 输出规格（720p/1080p/2K/4K + 比例 + 单图/4张提案）与补充提示词 */}
              <div className="int-blk">
                <span className="int-lbl">输出规格 & 补充描述</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                  <select className="input" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                    <option value="720p">720p</option><option value="1080p">1080p</option><option value="2K">2K</option><option value="4K">4K</option>
                  </select>
                  <select className="input" value={ratio} onChange={(e) => setRatio(e.target.value)}>
                    <option value="16:9">16:9</option><option value="4:3">4:3</option><option value="3:4">3:4</option><option value="1:1">1:1</option><option value="9:16">9:16</option>
                  </select>
                  {modeId !== 'roam-video' ? (
                    <select className="input" value={batchCount} onChange={(e) => setBatchCount(Number(e.target.value) as 1 | 4)}>
                      <option value={1}>单图直出</option><option value={4}>提案 4 张</option>
                    </select>
                  ) : (
                    <div className="btn" style={{ justifyContent: 'center', fontSize: 11.5 }}>{roamSec} 秒</div>
                  )}
                </div>
                <input className="input" style={{ marginTop: 6 }} placeholder="补充描述与提示词（如：无主灯、换焦糖真皮沙发）…" value={extraPrompt} onChange={(e) => setExtraPrompt(e.target.value)} />
              </div>

              <button className="btn primary" style={{ width: '100%', padding: '11px 0' }} disabled={busy} onClick={runRender}>
                {busy ? '正在生成…' : modeId === 'roam-video' ? `✦ 生成空间漫游视频（${roamSec}秒 · ${resolution}）` : `✦ 立即生成（${mode.label} · ${resolution}）`}
              </button>
              {msg && <div className="small" style={{ color: 'var(--accent)' }}>{msg}</div>}
            </>
          )}
        </aside>

        {/* ==================== 右侧主舞台（白模 2D+3D / 画笔涂抹画布 / 模式专属对比舞台 / 6 案例 / 记录） ==================== */}
        <section className="int-main">
          <div className="int-main-head">
            <div className="row" style={{ gap: 8 }}>
              <strong>{mode.stageTitle}</strong>
              {modeId === 'swap-mat' && <span className="tag">{cabinetMat} · {countertopMat} · {hardwareMat}</span>}
              {modeId === 'ai-light' && <span className="tag">{light.name}</span>}
              {modeId === 'cad-color' && <span className="tag">{cadPlan.name}</span>}
              {modeId === 'roam-video' && <span className="tag">{ROAM_MOTIONS.find((x) => x.id === roamMotion)?.label} · {roamSec}s</span>}
            </div>
            <div className="int-tabs">
              <button className={rightTab === 'white' ? 'on' : ''} onClick={() => setRightTab('white')}>白模</button>
              <button className={rightTab === 'stage' ? 'on' : ''} onClick={() => setRightTab('stage')}>舞台</button>
              <button className={rightTab === 'cases' ? 'on' : ''} onClick={() => setRightTab('cases')}>案例 ({CASES.length})</button>
              <button className={rightTab === 'history' ? 'on' : ''} onClick={() => setRightTab('history')}>记录 ({results.length})</button>
            </div>
          </div>

          {rightTab === 'white' ? (
            /* 1. CAD 3D 实时 2D 平面 + 3D 白模双屏交互工作台 */
            <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="row" style={{ gap: 6 }}>
                  {([['split', '分屏'], ['3d', '3D'], ['2d', '2D']] as const).map(([k, lbl]) => (
                    <button key={k} className={`btn ${cadViewMode === k ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setCadViewMode(k)}>{lbl}</button>
                  ))}
                  <span style={{ width: 1, height: 16, background: 'var(--line)' }} />
                  <button className={`btn ${cadSurface === 'clay' ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setCadSurface('clay')}>白模</button>
                  <button className={`btn ${cadSurface === 'night' ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setCadSurface('night')}>暗夜</button>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <span className="small muted num">层高 {ceilingH.toFixed(2)}m · {focalMm}mm · {floorItems.length} 家具</span>
                  <button className="btn primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={snapCadToRender}>截白模 → 出实景</button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: cadViewMode === 'split' ? '1fr 1fr' : '1fr', gap: 10, minHeight: 390 }}>
                {cadViewMode !== '3d' && (
                  <div style={{ borderRadius: 12, border: '1px solid var(--line)', background: cadSurface === 'night' ? '#0f1116' : '#f8fafc', position: 'relative', overflow: 'hidden', minHeight: 360 }}>
                    <div className="small muted" style={{ position: 'absolute', left: 10, top: 8, zIndex: 2 }}>2D 户型网格（点击左侧家具放置）</div>
                    <svg viewBox="0 0 360 300" style={{ width: '100%', height: '100%', minHeight: 360 }}>
                      <defs>
                        <pattern id="cadg" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke={cadSurface === 'night' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'} strokeWidth="0.8" />
                        </pattern>
                      </defs>
                      <rect width="360" height="300" fill="url(#cadg)" />
                      {/* 外墙 */}
                      <rect x="28" y="28" width="304" height="244" fill={cadSurface === 'night' ? '#161922' : '#ffffff'} stroke={cadSurface === 'night' ? '#94a3b8' : '#1e293b'} strokeWidth="5" />
                      {/* 隔断墙与窗 */}
                      <line x1="194" y1="28" x2="194" y2="155" stroke={cadSurface === 'night' ? '#94a3b8' : '#1e293b'} strokeWidth="3.5" />
                      <line x1="90" y1="28" x2="165" y2="28" stroke="#38bdf8" strokeWidth="6" />
                      {/* 家具块 */}
                      {floorItems.map((it) => (
                        <g key={it.uid}>
                          <rect x={it.x} y={it.y} width={it.w} height={it.h} rx="4" fill={it.color} fillOpacity={showTopCut ? 0.85 : 0.25} stroke="#475569" strokeWidth="1.2" />
                          <text x={it.x + it.w / 2} y={it.y + it.h / 2 + 4} textAnchor="middle" fontSize="10" fill="#0f172a" fontWeight="600">{it.label}</text>
                        </g>
                      ))}
                      {/* 橙色相机视锥 */}
                      <polygon points="118,242 74,116 176,116" fill="rgba(249,115,22,0.16)" stroke="#f97316" strokeWidth="1.2" strokeDasharray="4 3" />
                      <circle cx="118" cy="242" r="6" fill="#f97316" />
                    </svg>
                  </div>
                )}
                {cadViewMode !== '2d' && (
                  <div style={{ borderRadius: 12, border: '1px solid var(--line)', background: cadSurface === 'night' ? 'radial-gradient(circle at 50% 35%, #1e2230, #0b0d12)' : 'radial-gradient(circle at 50% 30%, #ffffff, #e5e7eb)', position: 'relative', overflow: 'hidden', minHeight: 360, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="small muted" style={{ position: 'absolute', left: 10, top: 8 }}>3D 透视白模（{cadCam} · 视高 {eyeH.toFixed(2)}m）</div>
                    <svg viewBox="0 0 360 280" style={{ width: '92%', height: '92%' }}>
                      <g transform={cadCam === 'living' ? 'scale(1.12) translate(-18,-14)' : cadCam === 'balcony' ? 'scale(1.06) translate(12,-8)' : cadCam === 'master' ? 'scale(1.1) translate(-24,6)' : ''}>
                        {/* 3D 等轴测白模地面 + 两面立墙 */}
                        <polygon points="180,248 42,174 180,104 318,174" fill={cadSurface === 'night' ? '#252a38' : '#e8eaef'} stroke="#94a3b8" strokeWidth="1.2" />
                        <polygon points="42,174 42,76 180,12 180,104" fill={cadSurface === 'night' ? '#1c202b' : '#f8fafc'} stroke="#94a3b8" strokeWidth="1.2" />
                        <polygon points="180,104 180,12 318,76 318,174" fill={cadSurface === 'night' ? '#151822' : '#eef1f6'} stroke="#94a3b8" strokeWidth="1.2" />
                        {/* 落地窗洞 */}
                        <polygon points="74,142 74,78 148,44 148,108" fill={cadSurface === 'night' ? '#0ea5e933' : '#bae6fd'} stroke="#64748b" strokeWidth="1" />
                        {/* 动态渲染已放置的 3D 白模体块 */}
                        {floorItems.slice(0, 7).map((it, idx) => {
                          const bx = 110 + (idx % 3) * 56;
                          const by = 148 + Math.floor(idx / 3) * 34;
                          return (
                            <g key={it.uid}>
                              <polygon points={`${bx},${by} ${bx + 28},${by - 12} ${bx + 54},${by} ${bx + 26},${by + 12}`} fill={cadSurface === 'night' ? '#64748b' : '#ffffff'} stroke="#64748b" strokeWidth="0.9" />
                              <polygon points={`${bx},${by} ${bx + 26},${by + 12} ${bx + 26},${by + 28} ${bx},${by + 16}`} fill={cadSurface === 'night' ? '#475569' : '#e2e8f0'} stroke="#64748b" strokeWidth="0.9" />
                              <polygon points={`${bx + 26},${by + 12} ${bx + 54},${by} ${bx + 54},${by + 16} ${bx + 26},${by + 28}`} fill={cadSurface === 'night' ? '#334155' : '#cbd5e1'} stroke="#64748b" strokeWidth="0.9" />
                            </g>
                          );
                        })}
                      </g>
                    </svg>
                  </div>
                )}
              </div>

              <div className="row" style={{ justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {([['bird45', '45° 全屋鸟瞰'], ['living', '客厅全景视角'], ['balcony', '阳台望向客厅'], ['master', '主卧临窗视角']] as const).map(([k, lbl]) => (
                    <button key={k} className={`btn ${cadCam === k ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setCadCam(k)}>{lbl}</button>
                  ))}
                </div>
                <button className="btn" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setMsg(`✓ 已保存当前机位（${cadCam} · 层高 ${ceilingH}m · ${focalMm}mm）`)}>＋ 存机位</button>
              </div>
            </div>
          ) : rightTab === 'history' ? (
            <div className="card" style={{ padding: 18 }}>
              <h3 style={{ marginTop: 0 }}>室内设计生成记录（{results.length}）</h3>
              {results.length === 0 ? <p className="muted small">暂无记录，点击左侧「立即生成」即可输出并自动归档到这里。</p> : (
                <div className="grid two">
                  {results.map((r, i) => (
                    <div key={i} className="card" style={{ padding: 10 }}>
                      {r.kind === 'video' ? <video src={r.url} controls style={{ width: '100%', borderRadius: 8 }} /> : <img src={r.url} alt="" style={{ width: '100%', borderRadius: 8 }} />}
                      <div className="small muted" style={{ marginTop: 6 }}>{r.mode} · {r.style}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* 2. 画笔局部涂抹交互画布（局部涂抹 / 一键清场-涂抹模式 / 切换到画笔视图） */}
              {(isBrushWorkspace || stageView === 'brush') ? (
                <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="tag ok">涂抹需替换/擦除的区域（已绘 {strokeCount} 笔）</span>
                    <div className="row" style={{ gap: 5 }}>
                      <button className={`btn ${brushMode === 'brush' ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setBrushMode('brush')}>✎ 涂抹画笔</button>
                      <button className={`btn ${brushMode === 'eraser' ? 'primary' : ''}`} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setBrushMode('eraser')}>⌫ 橡皮擦</button>
                      <span className="small muted num">笔触 {brushSize}px</span>
                      <input type="range" min={12} max={96} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} style={{ width: 80 }} />
                      <button className="btn" style={{ padding: '4px 9px', fontSize: 12 }} onClick={clearMask}>清空</button>
                      {!isBrushWorkspace && <button className="btn" style={{ padding: '4px 9px', fontSize: 12 }} onClick={() => setStageView('slider')}>返回对比</button>}
                    </div>
                  </div>
                  <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)', background: '#111' }}>
                    <img src={beforeSrc} alt="涂抹底图" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', userSelect: 'none', pointerEvents: 'none' }} />
                    <canvas
                      ref={maskCanvasRef}
                      width={960}
                      height={540}
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
                      onPointerDown={(e) => { drawingRef.current = true; drawMaskPoint(e); setStrokeCount((c) => c + 1); }}
                      onPointerMove={(e) => { if (drawingRef.current) drawMaskPoint(e); }}
                      onPointerUp={() => { drawingRef.current = false; }}
                      onPointerLeave={() => { drawingRef.current = false; }}
                    />
                  </div>
                </div>
              ) : (
                /* 3. 模式专属 Hero 实景前后对比卡片 + 5 视图切换 */
                <div className="int-hero-card">
                  <div className="int-hero-visual">
                    {currentRes?.kind === 'video' ? (
                      <video src={currentRes.url} controls autoPlay loop style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (modeId === 'cad-color' && !currentRes && !baseImg) ? (
                      <>
                        {/* 正投影 CAD 彩平实时着色预览（右侧彩色 / 左侧黑白 CAD 线稿） */}
                        <svg viewBox="0 0 640 400" className="int-layer" style={{ background: '#f8fafc' }}>
                          <rect x="44" y="34" width="552" height="332" fill={cadPlan.floor} stroke="#1f2937" strokeWidth="8" />
                          <rect x="366" y="34" width="230" height="164" fill={cadPlan.stone} stroke="#1f2937" strokeWidth="5" />
                          <rect x="366" y="198" width="230" height="168" fill={cadPlan.floor} stroke="#1f2937" strokeWidth="5" />
                          <line x1="120" y1="34" x2="290" y2="34" stroke="#38bdf8" strokeWidth="8" />
                          <rect x="78" y="80" width="210" height="106" rx="10" fill={cadPlan.sofa} stroke={cadPlan.accent} strokeWidth="2.5" />
                          <rect x="118" y="218" width="128" height="64" rx="8" fill={cadPlan.stone} stroke={cadPlan.accent} strokeWidth="2" />
                          <rect x="86" y="316" width="192" height="28" rx="4" fill={cadPlan.accent} />
                          <rect x="410" y="76" width="142" height="78" rx="8" fill={cadPlan.accent} fillOpacity="0.82" />
                          <rect x="416" y="232" width="132" height="108" rx="10" fill={cadPlan.sofa} stroke={cadPlan.accent} strokeWidth="2.5" />
                          <circle cx="88" cy="316" r="18" fill="#5c8a56" fillOpacity="0.82" />
                          <circle cx="332" cy="74" r="16" fill="#5c8a56" fillOpacity="0.82" />
                          <text x="182" y="140" textAnchor="middle" fontSize="14" fontWeight="700" fill="#18181b">客厅 · {cadPlan.name}</text>
                          <text x="480" y="120" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffffff">厨卫岩板区</text>
                          <text x="482" y="292" textAnchor="middle" fontSize="13" fontWeight="700" fill="#18181b">主卧套房</text>
                        </svg>
                        {stageView !== 'result' && (
                          <div className="int-layer" style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}>
                            <svg viewBox="0 0 640 400" className="int-layer" style={{ background: '#ffffff' }}>
                              <defs>
                                <pattern id="cadLineGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e5e7eb" strokeWidth="0.9" />
                                </pattern>
                              </defs>
                              <rect width="640" height="400" fill="url(#cadLineGrid)" />
                              <rect x="44" y="34" width="552" height="332" fill="none" stroke="#111827" strokeWidth="7" />
                              <rect x="366" y="34" width="230" height="164" fill="none" stroke="#111827" strokeWidth="4" />
                              <rect x="366" y="198" width="230" height="168" fill="none" stroke="#111827" strokeWidth="4" />
                              <rect x="78" y="80" width="210" height="106" rx="8" fill="none" stroke="#475569" strokeWidth="2" strokeDasharray="6 3" />
                              <rect x="118" y="218" width="128" height="64" rx="6" fill="none" stroke="#475569" strokeWidth="1.8" />
                              <rect x="86" y="316" width="192" height="28" rx="3" fill="none" stroke="#475569" strokeWidth="1.8" />
                              <rect x="410" y="76" width="142" height="78" rx="6" fill="none" stroke="#475569" strokeWidth="1.8" />
                              <rect x="416" y="232" width="132" height="108" rx="8" fill="none" stroke="#475569" strokeWidth="1.8" />
                              <text x="182" y="138" textAnchor="middle" fontSize="13" fill="#334155">CAD 黑白线稿 · 1:100</text>
                              <text x="480" y="120" textAnchor="middle" fontSize="12" fill="#475569">KITCHEN / BATH</text>
                              <text x="482" y="292" textAnchor="middle" fontSize="12" fill="#475569">MASTER BEDROOM</text>
                            </svg>
                          </div>
                        )}
                        {stageView !== 'result' && (
                          <>
                            <div className="int-split-line" style={{ left: `${splitPct}%` }}><span>↔</span></div>
                            <input
                              type="range" min={0} max={100} value={splitPct}
                              onChange={(e) => setSplitPct(Number(e.target.value))}
                              className="int-split-input" aria-label="CAD彩平前后对比"
                            />
                          </>
                        )}
                      </>
                    ) : stageView === 'side' ? (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: '100%', height: '100%', gap: 2 }}>
                        <img src={beforeSrc} alt="改造前" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <img src={afterSrc} alt="效果图" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: afterFilter }} />
                      </div>
                    ) : stageView === 'result' ? (
                      <img src={afterSrc} alt="成图视角" className="int-layer" style={{ filter: afterFilter }} />
                    ) : (
                      <>
                        <img src={afterSrc} alt="AI 实景效果" className="int-layer" style={{ filter: afterFilter }} />
                        <div className="int-layer" style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}>
                          <img src={beforeSrc} alt="改造前" className="int-layer" />
                        </div>
                        {modeId === 'swap-mat' && (
                          <div style={{ position: 'absolute', left: 10, bottom: 10, zIndex: 4, display: 'flex', gap: 6, flexWrap: 'wrap', padding: '6px 10px', borderRadius: 10, background: 'rgba(15,17,22,0.82)', color: '#fff', fontSize: 11, backdropFilter: 'blur(8px)' }}>
                            <span>柜门：{cabinetMat}</span>
                            <span>·</span>
                            <span>台面：{countertopMat}</span>
                            <span>·</span>
                            <span>五金：{hardwareMat}</span>
                          </div>
                        )}
                        <div className="int-split-line" style={{ left: `${splitPct}%` }}><span>↔</span></div>
                        <input
                          type="range" min={0} max={100} value={splitPct}
                          onChange={(e) => setSplitPct(Number(e.target.value))}
                          className="int-split-input" aria-label="室内改造前后对比"
                        />
                      </>
                    )}
                  </div>

                  <div className="int-hero-copy">
                    <div className="row" style={{ gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
                      {([['slider', '滑杆对比'], ['result', '成图视角'], ['side', '左右并排'], ['brush', '画笔涂抹']] as const).map(([v, lbl]) => (
                        <button key={v} className={`btn ${stageView === v ? 'primary' : ''}`} style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setStageView(v)}>{lbl}</button>
                      ))}
                    </div>
                    <h2>{mode.heroTitle}</h2>
                    <p className="small muted">{mode.heroDesc}</p>
                    <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                      <button className="btn primary" onClick={() => setSplitPct((p) => (p > 60 ? 25 : 75))}>⇄ 体验对比</button>
                      <button className="btn" onClick={() => baseInputRef.current?.click()}>↑ 上传照片</button>
                      {modeId !== 'roam-video' && (
                        <button className="btn" onClick={() => switchMode('roam-video')}>▶ 转漫游视频</button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 5 快捷场景胶囊 */}
              <div className="int-pill-row">
                {[
                  { label: '毛坯→侘寂原木', m: 'bare-shell' as ModeId, s: 'wabi-sabi', b: '/interior/before-raw.jpg' },
                  { label: '旧房→静奢意式', m: 'renovation' as ModeId, s: 'quiet-italian', b: '/interior/before-raw.jpg' },
                  { label: '涂抹换单品', m: 'inpaint' as ModeId, s: 'caramel-vintage', b: '/interior/before-raw.jpg' },
                  { label: '现房切夜景', m: 'ai-light' as ModeId, s: 'dark-industrial', b: '/interior/after-vintage.jpg' },
                  { label: '自画 3D 白模', m: 'cad3d' as ModeId, s: 'french-cream', b: '/interior/before-clay.jpg' },
                ].map((p) => (
                  <button key={p.label} className="int-quick-pill" onClick={() => { switchMode(p.m); setStyleId(p.s); setDemoBefore(p.b); if (p.m === 'ai-light') setLightId('night2700'); }}>
                    ✦ {p.label}
                  </button>
                ))}
              </div>

              {/* 底部 6 张差异化案例卡片（1:1 复刻 AI Fantas 全 6 案例） */}
              <div className="int-case-grid">
                {CASES.map((c) => (
                  <div key={c.title} className="int-case-card">
                    <div className="int-case-img">
                      <img src={c.after} alt={c.title} className="int-layer" style={c.mode === 'ai-light' ? { filter: LIGHTING_CARDS[2].filter } : undefined} />
                      <div className="int-layer" style={{ clipPath: 'inset(0 50% 0 0)' }}>
                        <img src={c.before} alt="" className="int-layer" />
                      </div>
                      <div className="int-case-mid" />
                      <span className="int-case-badge">{c.badge}</span>
                      <button
                        className="int-case-try"
                        onClick={() => { switchMode(c.mode); setStyleId(c.style); setDemoBefore(c.before); setDemoAfter(c.after); }}
                      >
                        试用 →
                      </button>
                    </div>
                    <div className="int-case-title">{c.title}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
