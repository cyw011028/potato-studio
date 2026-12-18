import type { NodeType } from '../../../../packages/shared/src/types';

export interface CuratedPrompt {
  code: string;
  title: string;
  cat: '通用' | '漫剧' | '电商' | '行业';
  prompt: string;
}

/** 图片节点「常用提示词」22 套商业 + 漫剧预设（完整对齐 AI Fantas 列表并融合 Potato 原生漫剧库） */
export const IMAGE_COMMON_PROMPTS: CuratedPrompt[] = [
  { code: '01', title: '商品主图', cat: '电商', prompt: '极简商业棚拍商品主图，主体居中立体感强，柔和顶部漫射光与自然底部投影，高定浅灰纯色背景，材质纹理纤毫毕现，8K 商业广告摄影质感' },
  { code: '02', title: '投放海报', cat: '电商', prompt: '高端电商信息流投放海报，黄金构图留出顶部与底部标题安全区，高对比度戏剧光影，主体突出质感高级，杂志级平面摄影美学' },
  { code: '03', title: '分镜拼图', cat: '漫剧', prompt: '四宫格电影感分镜拼图，统一角色造型与服装材质，清晰景别变化（全景建立/中景对白/近景表情/特写道具），自然色彩分级，叙事感强' },
  { code: '04', title: '多角度展示', cat: '电商', prompt: '同一主体正面、45° 侧面、背面与俯视四角度商业展示图，保持产品外形比例、标识与材质完全一致，纯净棚拍柔光，细节锐利' },
  { code: '05', title: '俯拍平铺', cat: '电商', prompt: '90° 正俯拍 Knolling 极简平铺构图，主体与核心配件整齐有序排列，柔和自然窗光，细腻阴影过渡，杂志编辑级静物摄影' },
  { code: '06', title: '电商主图', cat: '电商', prompt: '高转化率淘宝/天猫/小红书爆款电商主图，清爽通透视觉层次，核心卖点一目了然，高质感微距细节与高级留白构图' },
  { code: '07', title: '细节特写', cat: '通用', prompt: '100mm 微距镜头超近景细节特写，浅景深自然虚化背景，精准还原拉丝金属、织物经纬或磨砂玻璃表面微纹理与高光边缘' },
  { code: '08', title: '九宫格分镜脚本', cat: '漫剧', prompt: '3×3 九宫格多机位连续分镜脚本，同一角色与统一场景光照，包含远景建立、中景互动、过肩镜头、手部特写与情绪定格' },
  { code: '09', title: '高清放大', cat: '通用', prompt: '保留原图构图、主体结构与色彩关系不变，超清无损放大至 4K 画质，锐化边缘与材质肌理，消除噪点与压缩伪影' },
  { code: '10', title: '医疗健康 | 慢病随访服务主视觉', cat: '行业', prompt: '温暖可信赖的现代医疗健康随访服务主视觉，柔和清晨自然光，干净纯白与淡青视觉基调，专业医生与居家健康关怀场景，极简留白' },
  { code: '11', title: '医美与皮肤管理 | 皮肤管理疗程介绍图', cat: '行业', prompt: '高端轻奢医美皮肤管理视觉，清透水光肌肤质感，珍珠白与香槟金极简美学空间，柔和逆光与晶莹水珠微距元素，干净高级' },
  { code: '12', title: '教育培训 | 线下课程招生视觉', cat: '行业', prompt: '明亮现代线下精品小班课堂视觉，学员专注互动，干净自然光影与温暖木质空间，信息层级清晰，留出上方主标题排版区' },
  { code: '13', title: '在线课程 | 线上训练营落地页首屏', cat: '行业', prompt: '现代科技感在线训练营首屏视觉，极简桌面笔记本与学习笔记场景，干净浅灰渐变背景，高质感玻璃态层次，清爽留白' },
  { code: '14', title: '金融理财 | 财富管理客户沟通图', cat: '行业', prompt: '稳重高级的私人银行与财富管理会客空间，现代建筑落地窗自然采光，低饱和暖灰与深蓝质感配色，专业从容氛围' },
  { code: '15', title: '保险 | 家庭保障方案解释图', cat: '行业', prompt: '温馨明亮的三口之家现代客厅生活场景，柔和午后阳光洒满空间，安心温暖的莫兰迪色系，适合家庭保障方案主视觉' },
  { code: '16', title: '房地产 | 改善型住区社区场景图', cat: '行业', prompt: '高端改善型住宅社区实景建筑摄影，现代玻璃幕墙与立体园林景观，黄金时刻温暖日落光线，倒影水景与开阔绿地，建筑杂志质感' },
  { code: '17', title: '家居家装 | 现代极简客厅空间效果图', cat: '行业', prompt: '现代意式极简客厅室内实拍效果图，微水泥墙面与温润胡桃木护墙，无主灯线性洗墙光，大落地窗自然漫射光，AD 杂志大片质感' },
  { code: '18', title: '餐饮美食 | 招牌菜品商业棚拍图', cat: '行业', prompt: '米其林级招牌菜品商业美食摄影，45° 侧逆光勾勒热气与诱人光泽，暗调高级餐具搭配极简构图，食欲感十足，浅景深层次' },
  { code: '19', title: '漫剧 | 角色三视图设定卡', cat: '漫剧', prompt: '高质量 2D 国漫/日系赛璐璐角色三视图设定卡（正面/侧面/背面全身 + 3 种微表情头像），纯净浅灰底，清晰线稿与统一服装细节，方便多镜头一致性复刻' },
  { code: '20', title: '漫剧 | 红果/抖音竖屏爆款分镜', cat: '漫剧', prompt: '9:16 竖屏精品漫剧电影级分镜画面，都市霓虹雨夜街角，主角撑伞停步回眸眼神凌厉，强烈明暗反差与青橙电影光影，顶部留 12% 底部留 22% 字幕安全区' },
  { code: '21', title: '漫剧 | 情绪张力特写定格', cat: '漫剧', prompt: '高燃剧情漫剧人物眼部与面部特写，细腻发丝与雨滴光斑，戏剧性侧逆光勾勒轮廓，微表情克制隐忍充满反转张力，国漫大电影画质' },
  { code: '22', title: '漫剧 | 古风仙侠 / 赛博悬疑场景', cat: '漫剧', prompt: '电影级漫剧核心空镜场景，云雾缭绕的悬浮古阁与鎏金夕阳（或霓虹雨雾赛博都市），纵深透视与体积光丁达尔效应，4K 精细厚涂质感' },
];

/** 视频节点「常用提示词」22 套商业 + 漫剧预设（完整对齐 AI Fantas 列表并融合 Potato 原生漫剧库） */
export const VIDEO_COMMON_PROMPTS: CuratedPrompt[] = [
  { code: '01', title: '产品视频', cat: '电商', prompt: '高端产品商业广告视频，镜头缓慢 360° 平稳环绕主体，柔和棚拍高光随表面流动，浅景深电影级质感，24fps 丝滑稳定' },
  { code: '02', title: '产品展示视频', cat: '电商', prompt: '电影级产品多角度展示视频，从微距材质特写平滑拉远至全景主视图，光束扫过轮廓边缘，高级极简背景，节奏克制高级' },
  { code: '03', title: '镜头分镜视频', cat: '漫剧', prompt: '三段式电影分镜连续镜头：建立全景推入中景人物微表情，再切至手部关键动作特写，光影连贯一致，叙事张力强' },
  { code: '04', title: '动作延展视频', cat: '通用', prompt: '基于首帧画面自然延展主体连续动作，衣袂与发丝随空气流动产生真实物理惯性，镜头轻柔跟拍，零畸变流畅衔接' },
  { code: '05', title: '参考视频动作', cat: '通用', prompt: '精准复刻参考视频的人物动作节奏与镜头运镜轨迹，保持当前主体外貌、服装与场景光照高度一致，电影级防抖画面' },
  { code: '06', title: '替换人物', cat: '通用', prompt: '保留原视频背景、运镜与肢体动作完全不变，将画面主角无缝替换为参考角色，面部光影与环境色温自然融合' },
  { code: '07', title: '背景替换场景', cat: '电商', prompt: '精准抠除原场景并替换为高定商业实景/杂志空间，保持主体运动轨迹、轮廓光与地面倒影真实融洽，无边缘闪烁' },
  { code: '08', title: '人物特写运镜', cat: '漫剧', prompt: '85mm 电影定焦镜头缓缓推进至人物眼部特写，细微呼吸与情绪眼神流转，自然柔光勾勒轮廓，电影胶片颗粒感' },
  { code: '09', title: '漫剧动态分镜', cat: '漫剧', prompt: '高燃竖屏 2D 赛璐璐漫剧动态分镜，主角雨夜转身抬头眼神凌厉，镜头快速推进加轻微手持震动，光影反差强烈' },
  { code: '10', title: '品牌TVC开场片头', cat: '电商', prompt: '极简高定品牌 TVC 开场镜头，晨光穿过建筑百叶窗投下流动光影，镜头如滑轨般平稳横向掠过，高级留白与呼吸感' },
  { code: '11', title: '教育培训 | 课程体验课宣传短片', cat: '行业', prompt: '明亮温暖的精品体验课现场宣传短片，镜头平稳横移记录讲师生动讲解与学员专注互动，自然清新色温，节奏积极明快' },
  { code: '12', title: '在线课程 | 直播课开营预告视频', cat: '行业', prompt: '现代高效学习场景开营预告短视频，镜头从桌面笔记与数据面板流畅摇至讲师微笑面对镜头，干净高级光效，转化氛围强' },
  { code: '13', title: '金融理财 | 理财顾问投资讲解片', cat: '行业', prompt: '高端商务落地窗办公空间，专业顾问沉稳自然手势讲解，中景微推镜头配合柔和商业布光，画面稳重可信' },
  { code: '14', title: '保险 | 保险理赔三步说明视频', cat: '行业', prompt: '清晰温暖的生活化理赔流程短片，从手机一键提交到快速审核到账的流畅转场，明亮安心色调，画面直观易懂' },
  { code: '15', title: '房地产 | 样板间路线介绍短片', cat: '行业', prompt: '高端大平层样板间一镜到底动线漫游，广角稳定器从玄关平滑推进至采光客厅与观景阳台，自然阳光流动，空间通透' },
  { code: '16', title: '家居家装 | 旧房改造前后对比视频', cat: '行业', prompt: '老旧毛坯空间丝滑光影扫过瞬间蜕变为现代极简精装客厅，镜头保持同一机位缓慢前推，前后反差震撼真实' },
  { code: '17', title: '餐饮 | 后厨出餐到上桌短视频', cat: '行业', prompt: '食欲拉满的餐饮后厨到上桌短片，慢动作捕捉热油淋汁与升腾蒸汽，镜头丝滑切换至精致摆盘端上餐桌，温暖诱人光影' },
  { code: '18', title: '酒店民宿 | 入住体验宣传短片', cat: '行业', prompt: '治愈系精品设计师民宿入住体验短片，清晨轻纱随风微动，镜头缓缓掠过落地窗山景与露台咖啡，安静松弛电影感' },
  { code: '19', title: '漫剧 | 竖屏高燃反转开场 5s', cat: '漫剧', prompt: '9:16 竖屏爆款漫剧黄金 5 秒开场：雨滴慢动作划过镜头，主角突然抬眸冷笑，推轨急推进接凌厉眼神定格，高张力戏剧配光' },
  { code: '20', title: '漫剧 | 双人对白微表情切换', cat: '漫剧', prompt: '漫剧过肩双人对话镜头，人物自然眨眼、嘴部轻微情绪开合与微点头，发丝与衣领随微风轻动，画面稳定零崩脸' },
  { code: '21', title: '漫剧 | 动作打斗速剪运镜', cat: '漫剧', prompt: '高燃国漫动作分镜，极速低机位环绕跟拍，能量粒子与衣袂残影流畅爆发，镜头急停定格强化打击感，24fps 丝滑动态' },
  { code: '22', title: '漫剧 | 悬疑悬念结尾拉远', cat: '漫剧', prompt: '漫剧片尾悬念钩子镜头：从主角紧握的关键信物特写缓慢拉远至空旷雨夜长街全景，远处一盏孤灯亮起，电影氛围拉满' },
];

export interface PickerActionItem {
  id: string;
  label: string;
  icon: string;
  shortcut?: string;
  nodeType: NodeType;
  presetMeta?: Record<string, unknown>;
  presetText?: string;
  presetCount?: number;
}

export interface PickerGroup {
  title: string;
  items: PickerActionItem[];
}

/** 1:1 对齐 AI Fantas「选择下游节点 / 添加节点」三段式分组菜单（保留全部原生工具） */
export const CANVAS_PICKER_GROUPS: PickerGroup[] = [
  {
    title: '添加节点',
    items: [
      { id: 'text', label: '文本', icon: 'text', shortcut: 'T', nodeType: 'text' },
      { id: 'draw', label: '画草图', icon: 'edit', nodeType: 'draw' },
    ],
  },
  {
    title: 'AI 生成',
    items: [
      { id: 'ai-image', label: 'AI 绘图', icon: 'image', shortcut: 'G', nodeType: 'image' },
      { id: 'ai-video', label: 'AI 视频', icon: 'video', shortcut: 'B', nodeType: 'video' },
      { id: 'ai-audio', label: 'AI 音频', icon: 'audio', shortcut: 'M', nodeType: 'audio' },
    ],
  },
  {
    title: '工具',
    items: [
      { id: 'batch-image', label: '批量绘图', icon: 'layers', nodeType: 'image', presetCount: 4, presetMeta: { customTitle: '批量绘图', batchMode: true } },
      { id: 'hd-upscale', label: '高清放大', icon: 'search', shortcut: 'H', nodeType: 'image', presetMeta: { customTitle: '高清放大', resolution: '4K', prompt: '保留原图构图与细节结构，无损超清放大至 4K 画质，锐化材质纹理，消除噪点' } },
      { id: 'storyboard', label: '脚本分镜', icon: 'script', shortcut: 'S', nodeType: 'text', presetText: '【漫剧分镜脚本】\n镜1（全景·3s）：建立场景氛围，镜头缓慢推进\n镜2（中景·4s）：主角情绪变化与核心台词\n镜3（特写·3s）：关键道具/表情定格反转', presetMeta: { customTitle: '脚本分镜' } },
      { id: 'compare', label: '图像对比', icon: 'sliders', shortcut: 'C', nodeType: 'compare', presetMeta: { customTitle: '图像对比' } },
      { id: 'genconfig', label: '生成配置', icon: 'genconfig', nodeType: 'genconfig' },
      { id: 'compose', label: '视频合成', icon: 'compose', nodeType: 'compose' },
      { id: 'group', label: '编组容器', icon: 'group', nodeType: 'group' },
    ],
  },
];

export interface CharacterPreset {
  id: string;
  name: string;
  tag: string;
  desc: string;
  prompt: string;
  avatarBg: string;
}

export const DEFAULT_CHARACTERS: CharacterPreset[] = [
  { id: 'char-lin', name: '林晚 · 都市漫剧女主', tag: '漫剧主角', desc: '黑长直、风衣、冷艳微表情', prompt: '固定角色【林晚】：25岁都市冷艳女性，黑长直发，剪裁利落的米白长风衣，眼神清冷坚定，五官立体精致', avatarBg: '#18181b' },
  { id: 'char-shen', name: '沈砚 · 悬疑漫剧男主', tag: '漫剧主角', desc: '深灰西装、金丝眼镜、沉稳克制', prompt: '固定角色【沈砚】：28岁俊朗青年，短碎黑发，细框金丝眼镜，深炭灰修身大衣，神情沉稳内敛', avatarBg: '#27272a' },
  { id: 'char-model', name: '苏禾 · 电商棚拍模特', tag: '时尚棚拍', desc: '自然淡妆、极简杂志感、亲和力', prompt: '固定角色【苏禾】：气质清新的亚洲女模特，自然清透淡妆，修长比例，极简高级杂志表现力', avatarBg: '#3f3f46' },
  { id: 'char-anchor', name: '顾辰 · 科技主理人', tag: '口播/TVC', desc: '极简黑T、沉稳干净、商业感', prompt: '固定角色【顾辰】：30岁科技产品主理人，干净短发，极简纯黑针织衫，镜头表现力自然专业', avatarBg: '#52525b' },
];

export const IMAGE_ANGLE_OPTIONS = [
  '平视正拍',
  '45° 商业斜拍',
  '90° 俯拍平铺',
  '低角度仰拍',
  '微距细节特写',
  '广角空间全景',
  '过肩视角',
];

export const IMAGE_PRESET_STYLES = [
  '极简棚拍',
  '杂志编辑风',
  '高定美拉德',
  '清冷电影感',
  '2D 赛璐璐漫剧',
  '3D C4D 渲染',
  '胶片纪实',
];

export const VIDEO_MODE_OPTIONS = [
  { id: 't2v', label: '文生视频' },
  { id: 'i2v', label: '首帧生视频' },
  { id: 'fl2v', label: '首尾帧' },
  { id: 'ref2v', label: '全能参考' },
] as const;
