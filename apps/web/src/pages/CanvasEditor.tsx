import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAiConfig, useAssets, useCanvas, useLocale, useTheme, isValidMediaUrl } from '../lib/store';
import { canvasApi } from '../lib/api';
import { generateAudio, generateImage, generateVideo, runNodeGeneration } from '../canvas/generate';
import {
  CANVAS_PICKER_GROUPS,
  DEFAULT_CHARACTERS,
  IMAGE_ANGLE_OPTIONS,
  IMAGE_COMMON_PROMPTS,
  IMAGE_PRESET_STYLES,
  VIDEO_COMMON_PROMPTS,
  VIDEO_MODE_OPTIONS,
  type PickerActionItem,
} from '../canvas/canvasPresets';
import { CompareNodeCanvas, SketchNodeCanvas } from '../canvas/CanvasSpecialNodes';
import SettingsModal from '../components/SettingsModal';
import WishPoolDrawer from '../components/WishPoolDrawer';
import DeepSeekAutopilotPanel from '../components/DeepSeekAutopilotPanel';
import PotatoLogo from '../components/PotatoLogo';
import type { CanvasNode, NodeType } from '../../../../packages/shared/src/types';

type GridStyle = 'dots' | 'lines' | 'none';

/** Codex / AI Fantas 风格单色细线矢量 SVG 图标集 */
function CanvasIcon({ name, size = 16 }: { name: string; size?: number }) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: { display: 'block', flexShrink: 0 },
  };
  switch (name) {
    case 'hand':
      return <svg {...p}><path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>;
    case 'cursor':
      return <svg {...p}><path d="m4 4 7.07 17 2.51-7.39L21 11.07z"/></svg>;
    case 'undo':
      return <svg {...p}><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>;
    case 'redo':
      return <svg {...p}><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>;
    case 'history':
      return <svg {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>;
    case 'focus':
      return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>;
    case 'layout':
      return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>;
    case 'grid9':
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>;
    case 'text':
      return <svg {...p}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>;
    case 'image':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18"/></svg>;
    case 'image-plus':
      return <svg {...p}><rect x="3" y="4" width="16" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.3"/><path d="m19 15-3.8-3.8a1.4 1.4 0 0 0-2 0L7 18"/><path d="M19 2v6M16 5h6"/></svg>;
    case 'video':
      return <svg {...p}><rect x="2.5" y="6" width="14" height="12" rx="2.5"/><path d="m16.5 10 5-2.8v9.6l-5-2.8z"/></svg>;
    case 'audio':
      return <svg {...p}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>;
    case 'volume':
      return <svg {...p}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>;
    case 'mute':
      return <svg {...p}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="m22 9-6 6M16 9l6 6"/></svg>;
    case 'genconfig':
      return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6M9 15h6M12 9v6"/></svg>;
    case 'settings':
      return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>;
    case 'group':
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="4 3"/></svg>;
    case 'compose':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/></svg>;
    case 'web':
      return <svg {...p}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;
    case 'upload':
      return <svg {...p}><path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>;
    case 'folder':
      return <svg {...p}><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>;
    case 'palette':
      return <svg {...p}><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><path d="M14.5 15.5a2 2 0 0 0 2-2c0-1 .5-1.5 1.5-1.5"/></svg>;
    case 'trash':
      return <svg {...p}><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>;
    case 'layers':
      return <svg {...p}><path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>;
    case 'info':
      return <svg {...p}><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>;
    case 'edit':
      return <svg {...p}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>;
    case 'chat':
      return <svg {...p}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/></svg>;
    case 'save':
      return <svg {...p}><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/></svg>;
    case 'minus':
      return <svg {...p}><path d="M5 12h14"/></svg>;
    case 'plus':
      return <svg {...p}><path d="M12 5v14M5 12h14"/></svg>;
    case 'close':
      return <svg {...p}><path d="M18 6 6 18M6 6l12 12"/></svg>;
    case 'play':
      return <svg {...p}><polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/></svg>;
    case 'download':
      return <svg {...p}><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>;
    case 'home':
      return <svg {...p}><path d="m3 10.5 9-7.5 9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>;
    case 'search':
      return <svg {...p}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;
    case 'sliders':
      return <svg {...p}><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/></svg>;
    case 'sparkle':
      return <svg {...p}><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" fill="currentColor" stroke="none"/></svg>;
    case 'wand':
      return <svg {...p}><path d="m15 4 5 5L8 21l-5-5z"/><path d="m12 7 5 5"/><path d="M5 3v4M3 5h4"/></svg>;
    case 'tag':
      return <svg {...p}><path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.42 0l8.58-8.58a1 1 0 0 0 0-1.42z"/><circle cx="7" cy="7" r="1.3" fill="currentColor" stroke="none"/></svg>;
    case 'users':
      return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
    case 'camera':
      return <svg {...p}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/></svg>;
    case 'expand':
      return <svg {...p}><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>;
    case 'doc':
      return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/></svg>;
    case 'alert':
      return <svg {...p}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>;
    case 'sidebar':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>;
    case 'menu':
      return <svg {...p}><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
    case 'sun':
      return <svg {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>;
    case 'moon':
      return <svg {...p}><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>;
    case 'arrow-up':
      return <svg {...p}><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg>;
    case 'script':
      return <svg {...p}><path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M11 8h4M11 12h4"/></svg>;
    case 'waveform':
      return <svg {...p}><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>;
    case 'video-play':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="3"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"/></svg>;
    case 'dots-h':
      return <svg {...p}><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="4"/></svg>;
  }
}

const NODE_META: Record<string, { label: string; badge: string; icon: string; tone: string }> = {
  text: { label: '文本', badge: '文本', icon: 'text', tone: 'slate' },
  image: { label: '图片', badge: '图片', icon: 'image', tone: 'slate' },
  video: { label: '视频', badge: '视频', icon: 'video', tone: 'slate' },
  audio: { label: '音频', badge: '音频', icon: 'audio', tone: 'slate' },
  draw: { label: '画草图', badge: '草图', icon: 'edit', tone: 'slate' },
  compare: { label: '图像对比', badge: '对比', icon: 'sliders', tone: 'slate' },
  genconfig: { label: '生成配置', badge: '配置', icon: 'genconfig', tone: 'slate' },
  group: { label: '组', badge: '分组', icon: 'group', tone: 'slate' },
  compose: { label: '视频合成', badge: '合成', icon: 'compose', tone: 'slate' },
  web: { label: '网页', badge: '链接', icon: 'web', tone: 'slate' },
};

const FILTER_TYPES: NodeType[] = ['image', 'video', 'text', 'audio', 'draw', 'compare', 'genconfig', 'compose', 'group'];

function sizeFromRes(res: string, ratio: string): string {
  const base = res === '4K' ? 2048 : res === '2K' ? 1536 : 1024;
  if (ratio === '9:16') return `${Math.round(base * 0.5625)}x${base}`;
  if (ratio === '16:9') return `${base}x${Math.round(base * 0.5625)}`;
  if (ratio === '3:4') return `${Math.round(base * 0.75)}x${base}`;
  if (ratio === '4:3') return `${base}x${Math.round(base * 0.75)}`;
  return `${base}x${base}`;
}

function getNodeDisplayTitle(n: CanvasNode, allNodes: CanvasNode[]): string {
  if (n.metadata?.isDepthVideo) return '黑白深度视频';
  if (typeof n.metadata?.customTitle === 'string' && n.metadata.customTitle.trim()) {
    return n.metadata.customTitle.trim();
  }
  const base = NODE_META[n.type]?.label || n.type;
  const sameType = allNodes.filter((x) => x.type === n.type && !x.metadata?.isDepthVideo && !x.metadata?.customTitle);
  const idx = sameType.findIndex((x) => x.id === n.id);
  return idx >= 0 ? `${base}${idx + 1}` : base;
}

type PickerState = {
  x: number;
  y: number;
  canvasX?: number;
  canvasY?: number;
  mode?: 'default' | 'downstream' | 'upstream';
  sourceNodeId?: string;
  anchorCanvasX?: number;
  anchorCanvasY?: number;
};

type WireDragState = {
  fromId: string;
  dir: 'out' | 'in';
  startX: number;
  startY: number;
  x: number;
  y: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
};

export default function CanvasEditor() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const store = useCanvas();
  const ai = useAiConfig();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();
  const assetsStore = useAssets();

  const project = useMemo(() => store.projects.find((p) => p.id === id), [store.projects, id]);

  // 左侧边栏（画布 / 资产 / 角色库）
  const [sideOpen, setSideOpen] = useState(true);
  const [sideTab, setSideTab] = useState<'画布' | '资产' | '角色库'>('画布');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [nodeSearch, setNodeSearch] = useState('');
  const [exportFiles, setExportFiles] = useState<any[]>([]);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  // 顶部与弹窗状态
  const [renamingTitle, setRenamingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [autopilotOpen, setAutopilotOpen] = useState(false);
  const [agentInput, setAgentInput] = useState('');
  const [toast, setToast] = useState('');

  // 画布交互与外观
  const [canvasMode, setCanvasMode] = useState<'pan' | 'select'>('pan');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(true);
  const [presetRowCollapsed, setPresetRowCollapsed] = useState(false);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [paramsPopId, setParamsPopId] = useState<string | null>(null);
  const [pickerPos, setPickerPos] = useState<PickerState | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [gridStyle, setGridStyle] = useState<GridStyle>('dots');
  const [showImageInfo, setShowImageInfo] = useState(false);

  // 节点专属顶部菜单 & 特殊模式（1:1 对齐 AI Fantas 9 张截图）
  const [topPromptOpenId, setTopPromptOpenId] = useState<string | null>(null);
  const [topPromptQuery, setTopPromptQuery] = useState('');
  const [topPromptCat, setTopPromptCat] = useState<'全部' | '漫剧' | '电商' | '行业' | '通用'>('全部');
  const [imgToolsOpenId, setImgToolsOpenId] = useState<string | null>(null);
  const [ecomModeNodeId, setEcomModeNodeId] = useState<string | null>(null);
  const [markModeNodeId, setMarkModeNodeId] = useState<string | null>(null);
  const [hideVideoLimitTip, setHideVideoLimitTip] = useState(false);
  const [videoMoreOpen, setVideoMoreOpen] = useState(false);
  const [videoFps, setVideoFps] = useState<24 | 30>(24);
  const [videoMotion, setVideoMotion] = useState<'柔和' | '标准' | '电影动感'>('标准');

  // 下方工作卡状态
  const [composerPreset, setComposerPreset] = useState<'color' | 'style' | 'shot' | null>(null);
  const [composerSubPop, setComposerSubPop] = useState<'preset' | 'angle' | 'vmode' | 'char' | 'ref' | null>(null);
  const [composerRatio, setComposerRatio] = useState('Auto');
  const [composerRes, setComposerRes] = useState('2K');
  const [composerCount, setComposerCount] = useState(1);
  const [composerSecs, setComposerSecs] = useState(5);
  const [composerAudio, setComposerAudio] = useState(true);
  const [composerVideoMode, setComposerVideoMode] = useState<string>('文生视频');
  const [composerParamPop, setComposerParamPop] = useState(false);
  const [enhancingPrompt, setEnhancingPrompt] = useState(false);
  const [heroPrompt, setHeroPrompt] = useState('');
  const [heroBusy, setHeroBusy] = useState(false);

  // 连线拖拽
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);

  // 节点内提示词与生成状态
  const [nodePromptDraft, setNodePromptDraft] = useState('');
  const [mentionOpen, setMentionOpen] = useState(false);
  const [busyNodeId, setBusyNodeId] = useState<string | null>(null);
  const [composeState, setComposeState] = useState<{ playing?: boolean; idx: number; exporting?: boolean; outUrl?: string }>({ idx: 0 });

  const stageRef = useRef<HTMLDivElement>(null);
  const fileUploadRef = useRef<HTMLInputElement>(null);
  const nodeFileRef = useRef<HTMLInputElement>(null);
  const nodeFileTargetRef = useRef<{ nodeId: string; accept: string } | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number; childOffsets: { id: string; ox: number; oy: number }[]; moved: boolean } | null>(null);
  const panRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const vp = project?.viewport ?? { x: 0, y: 0, k: 1 };

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  }, []);

  // 自动将旧项目默认的 lines 方格一次性迁移至 AI Fantas 点阵背景（手动切换后持久保留）
  useEffect(() => {
    if (!project) return;
    if (store.activeId !== project.id) store.setActive(project.id);
    setTitleDraft(project.title);
    const migrateKey = `potato-canvas-dots-migrated:${project.id}`;
    if (project.backgroundMode === 'lines' && !localStorage.getItem(migrateKey)) {
      localStorage.setItem(migrateKey, '1');
      setGridStyle('dots');
      store.patchSilent(project.id, (p) => ({ ...p, backgroundMode: 'dots' }));
    } else {
      setGridStyle((project.backgroundMode as GridStyle) || 'dots');
    }
    setShowImageInfo(Boolean(project.showImageInfo));
    canvasApi.activate({ projectId: project.id, nodes: project.nodes, connections: project.connections }).catch(() => {});
    canvasApi.tools().then(() => setAgentOnline(true)).catch(() => setAgentOnline(false));
  }, [project?.id]);

  useEffect(() => {
    if (sideTab !== '资产') return;
    fetch('/api/potato/media-files')
      .then((r) => r.json())
      .then((d) => setExportFiles(d.files || []))
      .catch(() => {});
  }, [sideTab]);

  const selectedNode = useMemo(
    () => project?.nodes.find((n) => n.id === selectedId) || null,
    [project?.nodes, selectedId]
  );

  useEffect(() => {
    setTopPromptOpenId(null);
    setImgToolsOpenId(null);
    setComposerSubPop(null);
    setComposerParamPop(false);
    setComposerPreset(null);
    if (!selectedNode) {
      setNodePromptDraft('');
      setEcomModeNodeId(null);
      setMarkModeNodeId(null);
      return;
    }
    if (selectedNode.type === 'genconfig') {
      setNodePromptDraft(selectedNode.generation?.prompt || '');
    } else {
      setNodePromptDraft(String(selectedNode.metadata?.prompt || ''));
    }
    if (selectedNode.type === 'video') {
      setComposerRatio(String(selectedNode.metadata?.ratio || '16:9'));
      setComposerRes(String(selectedNode.metadata?.resolution || (selectedNode.metadata?.isDepthVideo ? '480P' : '720P')));
      setComposerSecs(Number(selectedNode.metadata?.seconds || (selectedNode.metadata?.isDepthVideo ? 4 : 5)));
    } else {
      setComposerRatio(String(selectedNode.metadata?.ratio || 'Auto'));
      setComposerRes(String(selectedNode.metadata?.resolution || '2K'));
    }
  }, [selectedNode?.id]);

  const toCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const r = stageRef.current!.getBoundingClientRect();
      return { x: (clientX - r.left - vp.x) / vp.k, y: (clientY - r.top - vp.y) / vp.k };
    },
    [vp.x, vp.y, vp.k]
  );

  const centerOnNode = useCallback(
    (n: CanvasNode) => {
      const r = stageRef.current?.getBoundingClientRect();
      if (!r) return;
      const nx = r.width / 2 - (n.x + n.width / 2) * vp.k;
      const ny = r.height / 2 - (n.y + n.height / 2) * vp.k - 72;
      store.setViewport({ ...vp, x: nx, y: ny });
    },
    [vp, store]
  );

  // 确保新建/选中的下游节点及上下操作栏完整落于安全视口内（防右侧越界与左侧栏碰撞）
  const ensureNodeInView = useCallback(
    (n: CanvasNode) => {
      const r = stageRef.current?.getBoundingClientRect();
      if (!r) return;
      const leftScreen = n.x * vp.k + vp.x;
      const rightScreen = (n.x + n.width) * vp.k + vp.x;
      const topScreen = n.y * vp.k + vp.y;
      const botScreen = (n.y + n.height) * vp.k + vp.y;
      const needPan = leftScreen < 96 || rightScreen > r.width - 96 || topScreen < 96 || botScreen > r.height - 260;
      if (needPan) {
        const nx = r.width / 2 - (n.x + n.width / 2) * vp.k;
        const ny = Math.min(r.height * 0.36 - n.y * vp.k, r.height / 2 - (n.y + n.height / 2) * vp.k - 72);
        store.setViewport({ ...vp, x: nx, y: ny });
      }
    },
    [vp, store]
  );

  const focusAll = useCallback(() => {
    if (!project || !stageRef.current) return;
    if (project.nodes.length === 0) {
      store.setViewport({ x: 0, y: 0, k: 1 });
      return;
    }
    const r = stageRef.current.getBoundingClientRect();
    const minX = Math.min(...project.nodes.map((n) => n.x));
    const minY = Math.min(...project.nodes.map((n) => n.y));
    const maxX = Math.max(...project.nodes.map((n) => n.x + n.width));
    const maxY = Math.max(...project.nodes.map((n) => n.y + n.height));
    const w = Math.max(240, maxX - minX);
    const h = Math.max(200, maxY - minY);
    const k = Math.min(1.1, Math.max(0.35, Math.min((r.width - 180) / w, (r.height - 260) / h)));
    store.setViewport({
      k,
      x: r.width / 2 - (minX + w / 2) * k,
      y: r.height / 2 - (minY + h / 2) * k - 30,
    });
  }, [project, store]);

  const arrangeLayout = useCallback(() => {
    if (!project || project.nodes.length === 0) return;
    const cols = 3;
    const gapX = 490;
    const gapY = 360;
    const nonGroups = project.nodes.filter((n) => n.type !== 'group');
    const groups = project.nodes.filter((n) => n.type === 'group');
    store.patch(project.id, (p) => ({
      ...p,
      nodes: [
        ...groups.map((g, gi) => ({ ...g, x: 80 + gi * 620, y: 90 })),
        ...nonGroups.map((n, idx) => ({
          ...n,
          x: 110 + (idx % cols) * gapX,
          y: 110 + Math.floor(idx / cols) * gapY,
        })),
      ],
    }));
    flash('已自动整理画布布局');
    setTimeout(focusAll, 40);
  }, [project, store, flash, focusAll]);

  const spawnNode = useCallback(
    (type: NodeType, extra?: Partial<CanvasNode>, at?: { x: number; y: number }) => {
      if (!project) return;
      const r = stageRef.current?.getBoundingClientRect();
      const defW = type === 'group' ? 560 : type === 'video' || type === 'compare' ? 440 : type === 'image' || type === 'draw' ? 420 : 300;
      const defH = type === 'group' ? 380 : type === 'video' || type === 'image' || type === 'draw' || type === 'compare' ? 290 : 180;
      const center = at ?? (r
        ? {
            x: (r.width / 2 - vp.x) / vp.k - defW / 2 + (project.nodes.length % 4) * 28,
            y: (r.height / 2 - vp.y) / vp.k - defH / 2 - 74 + (project.nodes.length % 4) * 18,
          }
        : undefined);
      const created = store.addNode(
        {
          type,
          text: type === 'text' ? extra?.text || '' : extra?.text || '',
          ...(type === 'genconfig'
            ? {
                generation: {
                  type: 'image',
                  prompt: '',
                  model: ai.imageModel || 'muse-image-协议',
                  ratio: '1:1',
                  resolution: ai.imageSize === 'auto' ? '2K' : ai.imageSize || '2K',
                  size: '2048x2048',
                  count: ai.canvasImageCount || 1,
                  seconds: Number(ai.videoSeconds) || 5,
                },
              }
            : {}),
          ...extra,
        },
        center
      );
      if (created) {
        setSelectedId(created.id);
        setComposerOpen(true);
        if (at) ensureNodeInView(created);
      }
      setPickerPos(null);
      return created;
    },
    [project, vp, store, ai, ensureNodeInView]
  );

  // 从「选择下游节点 / 选择上游节点 / 添加节点」浮窗创建并自动连线
  const spawnFromPickerItem = useCallback(
    (item: PickerActionItem) => {
      const targetAt = pickerPos?.canvasX != null && pickerPos?.canvasY != null
        ? { x: pickerPos.canvasX, y: pickerPos.canvasY }
        : undefined;
      const srcId = pickerPos?.sourceNodeId;
      const mode = pickerPos?.mode;

      const created = spawnNode(
        item.nodeType,
        {
          text: item.presetText,
          metadata: item.presetMeta ? { ...item.presetMeta } : undefined,
        },
        targetAt
      );
      if (created) {
        if (item.presetCount) setComposerCount(item.presetCount);
        if (srcId) {
          if (mode === 'upstream') {
            store.connect(created.id, srcId);
            flash(`已添加上游「${item.label}」并自动连线`);
          } else {
            store.connect(srcId, created.id);
            flash(`已添加下游「${item.label}」并自动连线`);
          }
        }
      }
    },
    [pickerPos, spawnNode, store, flash]
  );

  // 键盘快捷键（1:1 匹配选择节点菜单中的 T / G / B / M / H / S / C 快捷键 + Undo/Redo/Delete）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (editingTextId || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === 'z') {
        e.preventDefault();
        e.shiftKey ? store.redo() : store.undo();
      } else if ((e.ctrlKey || e.metaKey) && lower === 'y') {
        e.preventDefault();
        store.redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        store.removeNode(selectedId);
        setSelectedId(null);
      } else if (e.key === 'Escape') {
        setPickerPos(null);
        setAppearanceOpen(false);
        setImportOpen(false);
        setSwitcherOpen(false);
        setTopPromptOpenId(null);
        setImgToolsOpenId(null);
        setComposerSubPop(null);
        setComposerParamPop(false);
        setWireDrag(null);
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const map: Record<string, string> = { t: 'text', g: 'ai-image', b: 'ai-video', m: 'ai-audio', h: 'hd-upscale', s: 'storyboard', c: 'compare' };
        const actionId = map[lower];
        if (actionId) {
          e.preventDefault();
          const allItems = CANVAS_PICKER_GROUPS.flatMap((g) => g.items);
          const found = allItems.find((it) => it.id === actionId);
          if (found) spawnFromPickerItem(found);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, editingTextId, store, spawnFromPickerItem]);

  const patchNode = useCallback(
    (nodeId: string, updater: (n: CanvasNode) => CanvasNode, silent = false) => {
      if (!project) return;
      const fn = silent ? store.patchSilent : store.patch;
      fn(project.id, (p) => ({
        ...p,
        nodes: p.nodes.map((n) => (n.id === nodeId ? updater(n) : n)),
      }));
    },
    [project, store]
  );

  // 文件上传
  const handleFilesSelected = async (files: FileList | null, targetNodeId?: string) => {
    if (!files || !files.length) return;
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const kind: NodeType = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
          ? 'audio'
          : 'image';
      if (targetNodeId) {
        patchNode(targetNodeId, (n) => ({
          ...n,
          assetId: dataUrl,
          metadata: { ...n.metadata, url: dataUrl, filename: file.name, bytes: file.size },
        }));
      } else {
        spawnNode(kind, {
          assetId: dataUrl,
          metadata: { url: dataUrl, filename: file.name, bytes: file.size },
        });
      }
      assetsStore.add({ kind: kind as any, title: file.name, url: dataUrl, bytes: file.size });
    }
    flash(`已导入 ${files.length} 个本地文件`);
  };

  const getGroupChildren = useCallback(
    (g: CanvasNode) => {
      if (!project || g.type !== 'group') return [];
      return project.nodes.filter((n) => {
        if (n.id === g.id || n.type === 'group') return false;
        const cx = n.x + n.width / 2;
        const cy = n.y + n.height / 2;
        return cx >= g.x && cx <= g.x + g.width && cy >= g.y && cy <= g.y + g.height;
      });
    },
    [project]
  );

  // 鼠标事件：滚轮缩放 + 平移 + 节点拖动 + (+) 拖出连线松手弹「选择下游/上游节点」
  const onWheel = (e: React.WheelEvent) => {
    if (!project) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const nextK = Math.min(2.4, Math.max(0.25, vp.k * factor));
    const r = stageRef.current!.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const wx = (mx - vp.x) / vp.k;
    const wy = (my - vp.y) / vp.k;
    store.setViewport({ k: nextK, x: mx - wx * nextK, y: my - wy * nextK });
  };

  const onStageDown = (e: React.MouseEvent) => {
    if (!project || e.button === 2) return;
    const t = e.target as HTMLElement;
    const isBlank = t === e.currentTarget || t.classList.contains('pc-canvas-inner') || t.classList.contains('pc-wires');
    if (isBlank) {
      setSelectedId(null);
      setEditingTextId(null);
      setPickerPos(null);
      setAppearanceOpen(false);
      setParamsPopId(null);
      setTopPromptOpenId(null);
      setImgToolsOpenId(null);
      setComposerSubPop(null);
      setComposerParamPop(false);
      setRowMenuId(null);
      panRef.current = { x: e.clientX, y: e.clientY, vx: vp.x, vy: vp.y };
    }
  };

  const onStageMove = (e: React.MouseEvent) => {
    if (!project) return;
    if (wireDrag) {
      const p = toCanvas(e.clientX, e.clientY);
      const dist = Math.hypot(e.clientX - wireDrag.startClientX, e.clientY - wireDrag.startClientY);
      setWireDrag((cur) => (cur ? { ...cur, x: p.x, y: p.y, moved: cur.moved || dist > 6 } : null));
      return;
    }
    if (dragRef.current) {
      const p = toCanvas(e.clientX, e.clientY);
      const nx = p.x - dragRef.current.dx;
      const ny = p.y - dragRef.current.dy;
      dragRef.current.moved = true;
      const children = dragRef.current.childOffsets;
      if (children.length > 0) {
        store.patchSilent(project.id, (proj) => ({
          ...proj,
          nodes: proj.nodes.map((n) => {
            if (n.id === dragRef.current!.id) return { ...n, x: nx, y: ny };
            const off = children.find((c) => c.id === n.id);
            return off ? { ...n, x: nx + off.ox, y: ny + off.oy } : n;
          }),
        }));
      } else {
        store.moveNode(dragRef.current.id, nx, ny);
      }
      return;
    }
    if (panRef.current) {
      store.setViewport({
        ...vp,
        x: panRef.current.vx + (e.clientX - panRef.current.x),
        y: panRef.current.vy + (e.clientY - panRef.current.y),
      });
    }
  };

  const onStageUp = (e: React.MouseEvent) => {
    if (dragRef.current?.moved && project) {
      store.patch(project.id, (p) => ({ ...p }));
    }
    dragRef.current = null;
    panRef.current = null;

    if (wireDrag && project && stageRef.current) {
      const cp = toCanvas(e.clientX, e.clientY);
      const srcNode = project.nodes.find((n) => n.id === wireDrag.fromId);
      // 1. 落在其他节点上 -> 直接建立连接
      const hitNode = project.nodes.find(
        (n) =>
          n.id !== wireDrag.fromId &&
          cp.x >= n.x - 16 &&
          cp.x <= n.x + n.width + 16 &&
          cp.y >= n.y - 16 &&
          cp.y <= n.y + n.height + 16
      );
      if (hitNode) {
        if (wireDrag.dir === 'out') store.connect(wireDrag.fromId, hitNode.id);
        else store.connect(hitNode.id, wireDrag.fromId);
        flash('已建立节点连线');
        setWireDrag(null);
        return;
      }

      // 2. 落在空白画布 或 单击 (+) -> 打开「选择下游节点 / 选择上游节点」并保持蓝色虚线相连
      const r = stageRef.current.getBoundingClientRect();
      const pickerW = 248;
      const pickerH = 440;
      let screenX: number;
      let screenY: number;
      let spawnCanvasX: number;
      let spawnCanvasY: number;

      if (wireDrag.moved) {
        screenX = Math.min(r.width - pickerW - 14, Math.max(14, e.clientX - r.left));
        screenY = Math.min(r.height - pickerH - 14, Math.max(58, e.clientY - r.top - 48));
        spawnCanvasX = wireDrag.dir === 'out' ? cp.x : cp.x - 420;
        spawnCanvasY = cp.y - 145;
      } else if (srcNode) {
        const edgeScreenX = (wireDrag.dir === 'out' ? srcNode.x + srcNode.width + 135 : srcNode.x - 135) * vp.k + vp.x;
        const edgeScreenY = (srcNode.y + srcNode.height / 2) * vp.k + vp.y - 160;
        screenX = Math.min(r.width - pickerW - 14, Math.max(14, wireDrag.dir === 'out' ? edgeScreenX : edgeScreenX - pickerW));
        screenY = Math.min(r.height - pickerH - 14, Math.max(58, edgeScreenY));
        spawnCanvasX = wireDrag.dir === 'out' ? srcNode.x + srcNode.width + 120 : srcNode.x - 540;
        spawnCanvasY = srcNode.y;
      } else {
        screenX = Math.min(r.width - pickerW - 14, Math.max(14, e.clientX - r.left));
        screenY = Math.min(r.height - pickerH - 14, Math.max(58, e.clientY - r.top));
        spawnCanvasX = cp.x;
        spawnCanvasY = cp.y;
      }

      const anchorScreenX = wireDrag.dir === 'out' ? screenX : screenX + pickerW;
      const anchorScreenY = screenY + 64;
      const anchorCanvasX = (anchorScreenX - vp.x) / vp.k;
      const anchorCanvasY = (anchorScreenY - vp.y) / vp.k;

      setPickerPos({
        x: screenX,
        y: screenY,
        canvasX: spawnCanvasX,
        canvasY: spawnCanvasY,
        mode: wireDrag.dir === 'out' ? 'downstream' : 'upstream',
        sourceNodeId: wireDrag.fromId,
        anchorCanvasX,
        anchorCanvasY,
      });
      setWireDrag(null);
    }
  };

  const openBlankPicker = (clientX: number, clientY: number) => {
    const r = stageRef.current!.getBoundingClientRect();
    const cp = toCanvas(clientX, clientY);
    setPickerPos({
      x: Math.min(r.width - 262, Math.max(14, clientX - r.left)),
      y: Math.min(r.height - 450, Math.max(58, clientY - r.top)),
      canvasX: cp.x - 200,
      canvasY: cp.y - 140,
      mode: 'default',
    });
  };

  const onStageContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    openBlankPicker(e.clientX, e.clientY);
  };

  const onStageDoubleClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    const isBlank = t === e.currentTarget || t.classList.contains('pc-canvas-inner');
    if (!isBlank) return;
    openBlankPicker(e.clientX, e.clientY);
  };

  const onNodeMouseDown = (e: React.MouseEvent, n: CanvasNode) => {
    e.stopPropagation();
    setSelectedId(n.id);
    setComposerOpen(true);
    setPickerPos(null);
    setRowMenuId(null);
    const p = toCanvas(e.clientX, e.clientY);
    const childOffsets = n.type === 'group'
      ? getGroupChildren(n).map((c) => ({ id: c.id, ox: c.x - n.x, oy: c.y - n.y }))
      : [];
    dragRef.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y, childOffsets, moved: false };
  };

  const onSidePlusDown = (e: React.MouseEvent, n: CanvasNode, dir: 'out' | 'in') => {
    e.stopPropagation();
    const startX = dir === 'out' ? n.x + n.width + 40 : n.x - 40;
    const startY = n.y + n.height / 2;
    setPickerPos(null);
    setWireDrag({
      fromId: n.id,
      dir,
      startX,
      startY,
      x: startX,
      y: startY,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    });
  };

  // 运行生成
  const runInlineGenerate = async (node: CanvasNode, overridePrompt?: string) => {
    if (!project) return;
    setBusyNodeId(node.id);
    try {
      const upstream = project.connections
        .filter((c) => c.toNodeId === node.id)
        .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
        .filter((x): x is CanvasNode => Boolean(x));

      const upstreamImages = upstream
        .filter((x) => (x.type === 'image' || x.type === 'draw') && Boolean(x.metadata?.url || x.assetId))
        .map((x) => String(x.metadata?.url || x.assetId));

      const upstreamTexts = upstream
        .filter((x) => x.type === 'text' && Boolean(x.text?.trim()))
        .map((x) => x.text!.trim());

      const baseDraft = (overridePrompt ?? nodePromptDraft).trim();
      const combinedPrompt = [baseDraft, ...upstreamTexts].filter(Boolean).join('；');

      if (node.type === 'genconfig') {
        patchNode(node.id, (x) => ({
          ...x,
          generation: { ...(x.generation || { type: 'image', model: 'muse-image-协议', prompt: '' }), prompt: combinedPrompt },
        }), true);
        await runNodeGeneration(useCanvas.getState(), project.id, node.id, { mode: ai.regenMode });
        flash('生成完成，结果已放入画布');
      } else if (node.type === 'image') {
        const promptText = combinedPrompt || '高质量极简商业棚拍摄影，构图高级，材质质感通透';
        const ratio = composerRatio === 'Auto' || composerRatio === '自适应' ? '1:1' : composerRatio;
        const size = sizeFromRes(composerRes, ratio);
        const model = String(node.metadata?.preferredModel || ai.imageModel || 'muse-image-协议');
        patchNode(node.id, (x) => ({ ...x, status: 'running', metadata: { ...x.metadata, prompt: promptText, ratio: composerRatio, resolution: composerRes } }), true);
        const urls = await generateImage(
          { type: 'image', prompt: promptText, model, ratio, size, count: composerCount },
          upstreamImages
        );
        if (urls[0]) {
          patchNode(node.id, (x) => ({
            ...x,
            status: 'succeeded',
            assetId: urls[0],
            metadata: { ...x.metadata, url: urls[0], prompt: promptText, actualModel: model, resolution: composerRes, ratio: composerRatio },
          }));
          assetsStore.add({ kind: 'image', title: promptText.slice(0, 22), url: urls[0] });
          // 若批量生成 > 1 张，自动在右侧生成对应图片节点并连线
          for (let i = 1; i < urls.length; i++) {
            const extraNode = store.addNode({
              type: 'image',
              x: node.x + (node.width + 64) * i,
              y: node.y,
              width: node.width,
              height: node.height,
              assetId: urls[i],
              status: 'succeeded',
              metadata: { url: urls[i], prompt: promptText, actualModel: model, resolution: composerRes },
            });
            if (extraNode) store.connect(node.id, extraNode.id);
          }
          setEcomModeNodeId(null);
          flash(urls.length > 1 ? `已批量生成 ${urls.length} 张图片` : '图片生成完成');
        }
      } else if (node.type === 'video') {
        const isDepth = Boolean(node.metadata?.isDepthVideo);
        const upstreamVideos = upstream.filter((x) => x.type === 'video' && Boolean(x.metadata?.url || x.assetId));
        if (isDepth && upstreamVideos.length !== 1) {
          flash('请只连接一段原视频，再生成黑白深度视频');
          return;
        }
        const promptText = isDepth
          ? '生成精准黑白深度通道视频（Depth Map），高对比度近白远黑立体景深过渡，无噪点稳定帧率'
          : (combinedPrompt || '电影感商业视频镜头，运镜平滑稳定，光影层次通透');
        const model = String(node.metadata?.preferredModel || ai.videoModel || 'muse-video-协议');
        const ratio = composerRatio === 'Auto' || composerRatio === '自适应' ? '16:9' : composerRatio;
        patchNode(node.id, (x) => ({ ...x, status: 'running', metadata: { ...x.metadata, prompt: promptText, ratio, resolution: composerRes, seconds: composerSecs } }), true);
        const urls = await generateVideo(
          { type: 'video', prompt: promptText, model, ratio, resolution: composerRes.toLowerCase(), seconds: composerSecs, generateAudio: composerAudio },
          { first: upstreamImages[0], last: upstreamImages[1], refs: upstreamImages }
        );
        if (urls[0]) {
          patchNode(node.id, (x) => ({
            ...x,
            status: 'succeeded',
            assetId: urls[0],
            metadata: { ...x.metadata, url: urls[0], prompt: promptText, actualModel: model, resolution: composerRes, seconds: composerSecs },
          }));
          assetsStore.add({ kind: 'video', title: promptText.slice(0, 22), url: urls[0] });
          flash(isDepth ? '黑白深度视频生成完成' : '视频生成完成');
        }
      } else if (node.type === 'audio') {
        const promptText = combinedPrompt || '你好，欢迎使用 Zaojing Studio 无限画布配音引擎。';
        patchNode(node.id, (x) => ({ ...x, status: 'running', metadata: { ...x.metadata, prompt: promptText } }), true);
        const urls = await generateAudio({
          type: 'audio',
          prompt: promptText,
          model: ai.audioModel || 'edge-tts',
          voice: ai.defaultAudioVoice === 'Alloy' ? 'zh-CN-XiaoyiNeural' : ai.defaultAudioVoice,
          speed: ai.defaultAudioSpeed || 1,
        });
        if (urls[0]) {
          patchNode(node.id, (x) => ({
            ...x,
            status: 'succeeded',
            assetId: urls[0],
            metadata: { ...x.metadata, url: urls[0], prompt: promptText, actualVoice: ai.defaultAudioVoice },
          }));
          assetsStore.add({ kind: 'audio', title: promptText.slice(0, 22), url: urls[0] });
          flash('情绪配音已生成');
        }
      }
    } catch (e: any) {
      patchNode(node.id, (x) => ({ ...x, status: 'failed', metadata: { ...x.metadata, error: String(e.message || e) } }), true);
      flash(`生成失败：${e.message || e}`);
    } finally {
      setBusyNodeId(null);
    }
  };

  // 图片工具：打光 / 九宫格 / 反推（全部真实可交互）
  const runImageTool = async (n: CanvasNode, tool: 'relight' | 'grid9' | 'reverse') => {
    setImgToolsOpenId(null);
    if (tool === 'relight') {
      const p = '商业棚拍专业重打光：柔和伦勃朗主光配合细腻轮廓背光，保留主体外观与纹理完全一致，层次立体通透';
      const next = spawnNode('image', { metadata: { customTitle: '打光重绘', prompt: p } }, { x: n.x + n.width + 110, y: n.y });
      if (next) {
        store.connect(n.id, next.id);
        setNodePromptDraft(p);
        flash('已创建「打光」下游节点并自动连线');
      }
    } else if (tool === 'grid9') {
      const p = '同一主体与统一光影风格的 3×3 九宫格多机位分镜表（全景/中景/近景/微距/俯拍/侧拍/背影/细节/定格），极简高定质感';
      const next = spawnNode('image', { metadata: { customTitle: '九宫格分镜', prompt: p } }, { x: n.x + n.width + 110, y: n.y });
      if (next) {
        store.connect(n.id, next.id);
        setNodePromptDraft(p);
        flash('已创建「九宫格」下游节点并自动连线');
      }
    } else if (tool === 'reverse') {
      const seed = String(n.metadata?.prompt || n.metadata?.filename || '商业产品摄影画面');
      let reversed = `【反推提示词】\n主体与构图：基于「${seed}」，采用居中三分法高定商业构图；\n光影与材质：柔和顶部漫射主光 + 细腻边缘轮廓光，高还原表面微肌理；\n镜头与画质：85mm 定焦浅景深，低饱和高级影调，4K 超清商业摄影。`;
      try {
        const r = await fetch('/api/potato/prompt/enhance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: `请反推详细画面生图提示词：${seed}`, kind: 'image' }),
        }).then((x) => x.json());
        if (r?.imagePrompt || r?.enhanced) reversed = String(r.imagePrompt || r.enhanced);
      } catch {}
      const txtNode = spawnNode('text', { text: reversed, metadata: { customTitle: '反推提示词' } }, { x: n.x + n.width + 110, y: n.y });
      if (txtNode) {
        store.connect(n.id, txtNode.id);
        flash('已完成画面提示词反推并生成下游文本节点');
      }
    }
  };

  // 视频工具：深度视频（1:1 复刻截图 9：创建右侧「黑白深度视频」并连线）
  const spawnDepthVideoNode = (n: CanvasNode) => {
    const depth = spawnNode(
      'video',
      {
        metadata: {
          isDepthVideo: true,
          customTitle: '黑白深度视频',
          ratio: '16:9',
          resolution: '480P',
          seconds: 4,
        },
      },
      { x: n.x + n.width + 90, y: n.y }
    );
    if (depth) {
      store.connect(n.id, depth.id);
      flash('已创建「黑白深度视频」节点');
    }
  };

  const downloadMedia = (url: string, filename: string) => {
    if (!url) {
      flash('当前节点尚无已生成的媒体文件，请先生成或上传');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    flash(`已开始下载 ${filename}`);
  };

  const spawnGenFromText = (textNode: CanvasNode) => {
    const gen = spawnNode(
      'image',
      { metadata: { prompt: textNode.text || '' } },
      { x: textNode.x + textNode.width + 100, y: textNode.y }
    );
    if (gen) {
      store.connect(textNode.id, gen.id);
      setNodePromptDraft(textNode.text || '');
      flash('已创建关联「AI 绘图」节点');
    }
  };

  const addToAgentChat = (n: CanvasNode) => {
    const title = getNodeDisplayTitle(n, project?.nodes || []);
    setAgentOpen(true);
    setAgentInput((prev) => `${prev ? prev + ' ' : ''}@${title} `);
  };

  const importFromLink = () => {
    const u = linkUrl.trim();
    if (!u) return;
    const kind: NodeType = /\.(mp4|webm|mov)(\?|$)/i.test(u)
      ? 'video'
      : /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(u)
        ? 'audio'
        : /\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(u)
          ? 'image'
          : 'web';
    spawnNode(kind, { text: kind === 'web' ? u : '', assetId: u, metadata: { url: u, filename: u.split('/').pop() || u } });
    setLinkUrl('');
    setImportOpen(false);
    flash(`已从链接导入${NODE_META[kind]?.label || '节点'}`);
  };

  const exportCompose = async (composeNode: CanvasNode) => {
    if (!project) return;
    const clips = project.connections
      .filter((c) => c.toNodeId === composeNode.id)
      .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
      .filter((x): x is CanvasNode => !!x && x.type === 'video' && Boolean(x.metadata?.url || x.assetId))
      .map((x) => String(x.metadata?.url || x.assetId));
    if (!clips.length) {
      flash('请先用连线把至少 1 个视频节点连到「视频合成」节点');
      return;
    }
    setComposeState((s) => ({ ...s, exporting: true }));
    try {
      const r = await fetch('/local-export/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clips, title: project.title }),
      }).then((x) => x.json());
      if (r.url || r.output) {
        setComposeState((s) => ({ ...s, exporting: false, outUrl: r.url || r.output }));
        flash('FFmpeg 串接合成完成');
      } else {
        setComposeState((s) => ({ ...s, exporting: false }));
        flash(r.error || '已触发串接合成');
      }
    } catch (e: any) {
      setComposeState((s) => ({ ...s, exporting: false }));
      flash(`合成提示：${e.message}`);
    }
  };

  if (!project) {
    return (
      <main className="page">
        <h1 className="page-title">画布不存在</h1>
        <p className="page-sub">可能已被删除或链接不完整。<Link to="/canvas">返回画布列表</Link></p>
      </main>
    );
  }

  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const filteredNodes = project.nodes.filter((n) => {
    if (typeFilter !== 'all' && n.type !== typeFilter) return false;
    if (nodeSearch.trim()) {
      const q = nodeSearch.trim().toLowerCase();
      const title = getNodeDisplayTitle(n, project.nodes).toLowerCase();
      const txt = `${title} ${n.text || ''} ${String(n.metadata?.filename || '')} ${n.generation?.prompt || ''}`.toLowerCase();
      return txt.includes(q);
    }
    return true;
  });

  const inboundOf = (nodeId: string) =>
    project.connections
      .filter((c) => c.toNodeId === nodeId)
      .map((c) => nodeMap.get(c.fromNodeId))
      .filter((x): x is CanvasNode => Boolean(x));

  const modelChoicesFor = (cap: string) => {
    const defaults = cap === 'video'
      ? ['seedance-2.0', 'kling-2.1-master', 'veo-3', 'sora-2', 'MiniMax-Hailuo-02', 'vidu-q2-pro', 'wan2.6-i2v', 'runway-gen4-turbo', 'luma-ray-2']
      : cap === 'audio'
        ? ['edge-tts', 'speech-02-hd', 'eleven-multilingual-v2', 'fish-speech-1.5', 'gpt-4o-mini-tts', 'suno-v4.5']
        : cap === 'text'
          ? ['deepseek-chat', 'deepseek-reasoner', 'gpt-5', 'claude-sonnet-4-6', 'gemini-2.5-pro', 'qwen3-max', 'kimi-k2', 'glm-4.5']
          : ['nano-banana-pro', 'gpt-image-1', 'doubao-seedream-4-5', 'kling-image-2.1', 'flux-kontext-pro', 'midjourney-v7', 'wan2.6-image', 'cogview-4'];
    const fromChannels = ai.channels.flatMap((c) =>
      (c.models || []).filter((m) => m.capability === cap).map((m) => `${c.id}::${m.name}`)
    );
    return Array.from(new Set([...fromChannels, ...defaults]));
  };

  const applyGridMode = (m: GridStyle) => {
    setGridStyle(m);
    localStorage.setItem(`potato-canvas-dots-migrated:${project.id}`, '1');
    store.patchSilent(project.id, (p) => ({ ...p, backgroundMode: m }));
  };

  const toggleImageInfo = (v: boolean) => {
    setShowImageInfo(v);
    store.patchSilent(project.id, (p) => ({ ...p, showImageInfo: v }));
  };

  // 1:1 对齐 AI Fantas 轻盈微点阵画布背景（白底微灰点 / 暗黑微白点）
  const stageBgStyle = (() => {
    const dotStep = Math.max(14, Math.round(20 * vp.k));
    const lineStep = Math.max(18, Math.round(32 * vp.k));
    const dotCol = theme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.13)';
    const lineCol = theme === 'dark' ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.05)';
    if (gridStyle === 'none') return {};
    if (gridStyle === 'dots') {
      return {
        backgroundImage: `radial-gradient(circle, ${dotCol} 1px, transparent 1.15px)`,
        backgroundSize: `${dotStep}px ${dotStep}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      };
    }
    return {
      backgroundImage: `linear-gradient(to right, ${lineCol} 1px, transparent 1px), linear-gradient(to bottom, ${lineCol} 1px, transparent 1px)`,
      backgroundSize: `${lineStep}px ${lineStep}px`,
      backgroundPosition: `${vp.x}px ${vp.y}px`,
    };
  })();

  const leftOffset = 52 + (sideOpen ? 216 : 0);

  return (
    <div className={`pc-shell ${theme === 'light' ? 'light' : 'dark'}`}>
      <input
        ref={fileUploadRef}
        type="file"
        multiple
        accept="image/*,video/*,audio/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={nodeFileRef}
        type="file"
        accept={nodeFileTargetRef.current?.accept || 'image/*,video/*,audio/*'}
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFilesSelected(e.target.files, nodeFileTargetRef.current?.nodeId);
          e.target.value = '';
        }}
      />

      {/* ==================== 最左 52px 纤细模块导航轨 ==================== */}
      <nav className="pc-app-rail" aria-label="主导航">
        <div className="pc-app-rail-top">
          <Link to="/" className="pc-rail-logo" title="Zaojing Studio 首页">
            <PotatoLogo size={24} />
          </Link>
          <button
            className="pc-rail-nav-btn"
            title="新建画布"
            onClick={() => {
              const np = store.create(`Node project ${new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }).replace('/', '-')}`);
              nav(`/canvas/${np.id}`);
            }}
          >
            <CanvasIcon name="plus" size={16} />
          </button>
          <Link to="/" className="pc-rail-nav-btn" title="对话首页"><CanvasIcon name="chat" size={16} /></Link>
          <button className="pc-rail-nav-btn on" title="无限画布（切换左侧列表）" onClick={() => setSideOpen((v) => !v)}><CanvasIcon name="layout" size={16} /></button>
          <Link to="/ecommerce" className="pc-rail-nav-btn" title="电商设计"><CanvasIcon name="save" size={16} /></Link>
          <Link to="/packaging" className="pc-rail-nav-btn" title="包装刀版"><CanvasIcon name="layers" size={16} /></Link>
          <Link to="/interior" className="pc-rail-nav-btn" title="室内设计"><CanvasIcon name="home" size={16} /></Link>
          <Link to="/video" className="pc-rail-nav-btn" title="视频生成 / 复刻"><CanvasIcon name="video" size={16} /></Link>
          <Link to="/pipeline" className="pc-rail-nav-btn" title="自动漫剧工厂"><CanvasIcon name="compose" size={16} /></Link>
          <Link to="/image" className="pc-rail-nav-btn" title="生图工作台"><CanvasIcon name="image" size={16} /></Link>
        </div>
        <div className="pc-app-rail-bot">
          <Link to="/assets" className="pc-rail-nav-btn" title="素材库"><CanvasIcon name="folder" size={15.5} /></Link>
          <button className="pc-rail-nav-btn" title="切换明暗主题" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><CanvasIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15.5} /></button>
          <button className="pc-rail-nav-btn" title="配置与偏好设置" onClick={() => setSettingsOpen(true)}><CanvasIcon name="settings" size={15.5} /></button>
        </div>
      </nav>

      {/* ==================== 左侧边栏（画布 / 资产 / 角色库，1:1 对齐 AI Fantas） ==================== */}
      {sideOpen && (
        <aside className="pc-side">
          <div className="pc-side-tabs">
            {(['画布', '资产', '角色库'] as const).map((t) => (
              <button key={t} className={sideTab === t ? 'on' : ''} onClick={() => setSideTab(t)}>{t}</button>
            ))}
            <button className="pc-side-collapse" title="收起侧栏" onClick={() => setSideOpen(false)}>
              <CanvasIcon name="sidebar" size={14} />
            </button>
          </div>

          {sideTab === '画布' && (
            <div className="pc-side-body">
              <div className="pc-side-tools">
                <span className="pc-side-count">画布元素 <em>{String(project.nodes.length).padStart(2, '0')}</em></span>
                <select className="pc-mini-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">全部</option>
                  {FILTER_TYPES.map((t) => <option key={t} value={t}>{NODE_META[t].label}</option>)}
                </select>
                <button className={`pc-mini-btn ${searchOpen ? 'on' : ''}`} title="搜索节点" onClick={() => setSearchOpen((v) => !v)}>
                  <CanvasIcon name="search" size={13.5} />
                </button>
              </div>

              {searchOpen && (
                <div className="pc-search-wrap">
                  <CanvasIcon name="search" size={13} />
                  <input autoFocus placeholder="搜索节点名称…" value={nodeSearch} onChange={(e) => setNodeSearch(e.target.value)} />
                </div>
              )}

              <div className="pc-node-list">
                {filteredNodes.length === 0 ? (
                  <div className="pc-empty">双击画布创建节点</div>
                ) : (
                  filteredNodes.map((n) => {
                    const meta = NODE_META[n.type] || { label: n.type, icon: 'image', tone: 'slate' };
                    const isSel = selectedId === n.id;
                    const displayTitle = getNodeDisplayTitle(n, project.nodes);
                    return (
                      <div
                        key={n.id}
                        className={`pc-list-row compact ${isSel ? 'on' : ''}`}
                        onClick={() => {
                          setSelectedId(n.id);
                          setComposerOpen(true);
                        }}
                      >
                        <span className="pc-row-ic"><CanvasIcon name={meta.icon} size={14.5} /></span>
                        <span className="pc-row-title" style={{ flex: 1 }}>{displayTitle}</span>
                        <div className="pc-row-actions" onClick={(e) => e.stopPropagation()}>
                          <button title="更多操作" onClick={() => setRowMenuId(rowMenuId === n.id ? null : n.id)}>
                            <CanvasIcon name="dots-h" size={13} />
                          </button>
                          <button title="居中定位该节点" onClick={() => { setSelectedId(n.id); centerOnNode(n); }}>
                            <CanvasIcon name="focus" size={13} />
                          </button>
                        </div>
                        {rowMenuId === n.id && (
                          <div className="pc-row-pop" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => {
                              spawnNode(n.type, { text: n.text, assetId: n.assetId, metadata: { ...n.metadata } }, { x: n.x + 48, y: n.y + 48 });
                              setRowMenuId(null);
                            }}>复制节点</button>
                            <button className="danger" onClick={() => { store.removeNode(n.id); if (selectedId === n.id) setSelectedId(null); setRowMenuId(null); }}>删除节点</button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pc-side-foot">共 {project.nodes.length} 个节点</div>
            </div>
          )}

          {sideTab === '资产' && (
            <div className="pc-side-body">
              <div className="pc-side-tools">
                <span className="pc-side-count">资产库（{assetsStore.assets.length + exportFiles.length}）</span>
                <button className="pc-mini-btn" onClick={() => fileUploadRef.current?.click()}>+ 上传</button>
              </div>
              <div className="pc-node-list">
                {exportFiles.map((f) => (
                  <div
                    key={f.id}
                    className="pc-list-row compact"
                    onClick={() => spawnNode(f.kind as NodeType, { assetId: f.url, metadata: { url: f.url, filename: f.title, bytes: f.bytes } })}
                  >
                    <span className="pc-row-ic"><CanvasIcon name={f.kind === 'video' ? 'video' : f.kind === 'audio' ? 'audio' : 'image'} size={14} /></span>
                    <span className="pc-row-title" style={{ flex: 1 }}>{f.title}</span>
                  </div>
                ))}
                {assetsStore.assets.slice(0, 40).map((a) => (
                  <div
                    key={a.id}
                    className="pc-list-row compact"
                    onClick={() => spawnNode(a.kind as NodeType, { text: a.kind === 'text' ? a.url : '', assetId: a.url, metadata: { url: a.url, filename: a.title } })}
                  >
                    <span className="pc-row-ic"><CanvasIcon name={NODE_META[a.kind]?.icon || 'image'} size={14} /></span>
                    <span className="pc-row-title" style={{ flex: 1 }}>{a.title || a.kind}</span>
                  </div>
                ))}
                {assetsStore.assets.length === 0 && exportFiles.length === 0 && (
                  <div className="pc-empty">暂无资产，点击「+ 上传」导入本地素材</div>
                )}
              </div>
              <div className="pc-side-foot">点击资产放入画布</div>
            </div>
          )}

          {sideTab === '角色库' && (
            <div className="pc-side-body">
              <div className="pc-side-tools">
                <span className="pc-side-count">一致性角色库</span>
                <span style={{ fontSize: 11 }}>{DEFAULT_CHARACTERS.length} 位</span>
              </div>
              <div className="pc-node-list">
                {DEFAULT_CHARACTERS.map((ch) => (
                  <button
                    key={ch.id}
                    className="pc-char-card"
                    onClick={() => {
                      if (selectedNode && (selectedNode.type === 'image' || selectedNode.type === 'video' || selectedNode.type === 'genconfig')) {
                        const next = nodePromptDraft ? `${nodePromptDraft}，${ch.prompt}` : ch.prompt;
                        setNodePromptDraft(next);
                        patchNode(selectedNode.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: next } }), true);
                        flash(`已将角色「${ch.name}」填入当前节点提示词`);
                      } else {
                        spawnNode('text', { text: ch.prompt, metadata: { customTitle: ch.name } });
                        flash(`已在画布放置角色设定卡「${ch.name}」`);
                      }
                    }}
                  >
                    <span className="pc-char-avatar" style={{ background: ch.avatarBg }}>{ch.name.slice(0, 1)}</span>
                    <span className="pc-char-info">
                      <strong>{ch.name}</strong>
                      <small>{ch.desc}</small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="pc-side-foot">点击角色插入当前提示词</div>
            </div>
          )}
        </aside>
      )}

      {/* ==================== 顶部悬浮双胶囊栏 ==================== */}
      <header className="pc-topbar" style={{ left: leftOffset }}>
        <div className="pc-top-left">
          {!sideOpen && (
            <button className="pc-top-ic" title="展开侧边栏" onClick={() => setSideOpen(true)}><CanvasIcon name="sidebar" size={15} /></button>
          )}
          <div style={{ position: 'relative' }}>
            <button className="pc-top-ic" title="切换画布" onClick={() => setSwitcherOpen((v) => !v)}><CanvasIcon name="layout" size={14.5} /></button>
            {switcherOpen && (
              <div className="pc-dropdown">
                <Link to="/" className="pc-dd-item" style={{ display: 'flex', alignItems: 'center', gap: 7 }}><CanvasIcon name="home" size={13.5} /> 返回 Zaojing Studio 首页</Link>
                <Link to="/canvas" className="pc-dd-item" style={{ display: 'flex', alignItems: 'center', gap: 7 }}><CanvasIcon name="layers" size={13.5} /> 全部画布列表</Link>
                <div className="pc-dd-sep" />
                {store.projects.map((p) => (
                  <button
                    key={p.id}
                    className={`pc-dd-item ${p.id === project.id ? 'on' : ''}`}
                    onClick={() => { setSwitcherOpen(false); nav(`/canvas/${p.id}`); }}
                  >
                    {p.title} ({p.nodes.length})
                  </button>
                ))}
                <button
                  className="pc-dd-item amber"
                  onClick={() => {
                    const np = store.create(`画布 ${store.projects.length + 1}`);
                    setSwitcherOpen(false);
                    nav(`/canvas/${np.id}`);
                  }}
                >
                  ＋ 新建画布
                </button>
              </div>
            )}
          </div>

          {renamingTitle ? (
            <input
              className="pc-title-input"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => { store.rename(project.id, titleDraft); setRenamingTitle(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { store.rename(project.id, titleDraft); setRenamingTitle(false); } }}
            />
          ) : (
            <button className="pc-title-btn" onClick={() => setRenamingTitle(true)} title="点击重命名画布">
              {project.title}
            </button>
          )}

          <button className={`pc-agent-pill ${agentOnline ? 'ok' : ''}`} onClick={() => setAgentOpen((v) => !v)}>
            <i />
            <span>{agentOnline ? '已保存' : '本地保存'}</span>
          </button>
        </div>

        <div className="pc-top-right">
          {toast && <span className="pc-top-toast">{toast}</span>}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button className="pc-top-btn" onClick={() => setImportOpen((v) => !v)} title="从链接导入媒体">导入链接</button>
            {importOpen && (
              <div className="pc-popover-top">
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>从链接导入图片 / 视频 / 音频 / 网页</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="pm-input"
                    placeholder="粘贴 https:// 或本地媒体链接"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && importFromLink()}
                  />
                  <button className="pm-btn sm amber" onClick={importFromLink}>导入</button>
                </div>
              </div>
            )}
          </div>
          <Link to="/" className="pc-top-btn pc-home-btn" title="返回 Zaojing Studio 首页">
            <CanvasIcon name="home" size={13.5} />
            <span>{locale === 'en' ? 'Home' : '首页'}</span>
          </Link>
          <button className="pc-top-ic" title="配置与用户偏好" onClick={() => setSettingsOpen(true)}><CanvasIcon name="settings" size={15} /></button>
          <button className="pc-top-ic" title="切换中/英" onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}>{locale === 'zh' ? '中' : 'EN'}</button>
          <button className="pc-top-ic" title="切换浅色/深色" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><CanvasIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15} /></button>
          <button
            className={`pc-top-btn ${autopilotOpen ? 'on' : ''}`}
            onClick={() => { setAutopilotOpen((v) => !v); setAgentOpen(false); }}
            style={{ fontWeight: 600 }}
          >
            <CanvasIcon name="sparkle" size={13} />
            <span>自动化画布</span>
          </button>
          <button className={`pc-wish-btn ${agentOpen ? 'on' : ''}`} onClick={() => { setAgentOpen((v) => !v); setAutopilotOpen(false); }}>
            许愿池
          </button>
        </div>
      </header>

      {/* ==================== 无限画布舞台 ==================== */}
      <div
        ref={stageRef}
        className={`pc-stage ${canvasMode === 'pan' ? 'pan' : 'select'}`}
        style={{ left: leftOffset, ...stageBgStyle }}
        onWheel={onWheel}
        onMouseDown={onStageDown}
        onMouseMove={onStageMove}
        onMouseUp={onStageUp}
        onContextMenu={onStageContextMenu}
        onDoubleClick={onStageDoubleClick}
      >
        <div
          className="pc-canvas-inner"
          style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})`, transformOrigin: '0 0' }}
        >
          {/* SVG 贝塞尔连线层：已连接实线 + 拖拽中实线（截图32ac0a8b）+ 弹选择节点时蓝色虚线（截图2bc38046/0677391a） */}
          <svg className="pc-wires" style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'visible' }}>
            {project.connections.map((c) => {
              const a = nodeMap.get(c.fromNodeId);
              const b = nodeMap.get(c.toNodeId);
              if (!a || !b) return null;
              const isHi = selectedId === a.id || selectedId === b.id;
              const x1 = a.x + a.width + 2;
              const y1 = a.y + a.height / 2;
              const x2 = b.x - 2;
              const y2 = b.y + b.height / 2;
              const dx = Math.max(56, Math.abs(x2 - x1) * 0.45);
              const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  key={c.id}
                  d={d}
                  fill="none"
                  stroke={isHi ? 'var(--pc-wire-hi)' : 'var(--pc-wire)'}
                  strokeWidth={isHi ? 1.85 : 1.55}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer', transition: 'stroke 0.14s ease' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    store.disconnect(c.id);
                    flash('已断开连线');
                  }}
                />
              );
            })}

            {/* 拖拽 (+) 过程中：顺滑深色实心贝塞尔曲线（1:1 匹配红箭头截图） */}
            {wireDrag && wireDrag.moved && (() => {
              const x1 = wireDrag.startX;
              const y1 = wireDrag.startY;
              const x2 = wireDrag.x;
              const y2 = wireDrag.y;
              const sign = wireDrag.dir === 'out' ? 1 : -1;
              const dx = Math.max(56, Math.abs(x2 - x1) * 0.48);
              const d = `M ${x1} ${y1} C ${x1 + sign * dx} ${y1}, ${x2 - sign * dx} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  d={d}
                  fill="none"
                  stroke="var(--pc-wire-hi)"
                  strokeWidth={1.65}
                  strokeLinecap="round"
                />
              );
            })()}

            {/* 松手弹出「选择下游/上游节点」时：鲜明蓝色虚线 + 柔和外晕贝塞尔曲线（从 (+) 外缘 3 点钟水平起笔，零穿模） */}
            {pickerPos?.sourceNodeId && pickerPos.anchorCanvasX != null && pickerPos.anchorCanvasY != null && (() => {
              const src = nodeMap.get(pickerPos.sourceNodeId);
              if (!src) return null;
              const isOut = pickerPos.mode !== 'upstream';
              const x1 = isOut ? src.x + src.width + 40 : src.x - 40;
              const y1 = src.y + src.height / 2;
              const x2 = pickerPos.anchorCanvasX;
              const y2 = pickerPos.anchorCanvasY;
              const sign = isOut ? 1 : -1;
              const dx = Math.max(56, Math.abs(x2 - x1) * 0.48);
              const d = `M ${x1} ${y1} C ${x1 + sign * dx} ${y1}, ${x2 - sign * dx} ${y2}, ${x2} ${y2}`;
              return (
                <g>
                  <path d={d} fill="none" stroke="rgba(59, 130, 246, 0.22)" strokeWidth={6} strokeLinecap="round" />
                  <path
                    d={d}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth={2}
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                  />
                </g>
              );
            })()}
          </svg>

          {/* 渲染所有节点 */}
          {[...project.nodes]
            .sort((a, b) => (a.type === 'group' ? -1 : 0) - (b.type === 'group' ? -1 : 0))
            .map((n) => {
              const meta = NODE_META[n.type] || { label: n.type, icon: 'image', tone: 'slate' };
              const isSel = selectedId === n.id;
              const inNodes = inboundOf(n.id);
              const inImgCount = inNodes.filter((x) => x.type === 'image' || x.type === 'draw').length;
              const inVidNodes = inNodes.filter((x) => x.type === 'video' && Boolean(x.metadata?.url || x.assetId));
              const inVidCount = inNodes.filter((x) => x.type === 'video').length;
              const groupChildrenCount = n.type === 'group' ? getGroupChildren(n).length : 0;
              const rawMediaUrl = String(n.metadata?.url || n.assetId || '');
              const mediaUrl = isValidMediaUrl(rawMediaUrl) && !brokenUrls[rawMediaUrl] ? rawMediaUrl : '';
              const displayTitle = getNodeDisplayTitle(n, project.nodes);
              const isDepthVideo = Boolean(n.metadata?.isDepthVideo);
              const isEcomMode = ecomModeNodeId === n.id;
              const isMarkMode = markModeNodeId === n.id;
              const marks: { x: number; y: number }[] = Array.isArray(n.metadata?.marks) ? (n.metadata!.marks as any) : [];
              const gen = n.generation || { type: 'image', prompt: '', model: 'muse-image-协议', ratio: '1:1', resolution: '2K', count: 1, seconds: 5 };
              const composeVideos = n.type === 'compose'
                ? inNodes.filter((x) => x.type === 'video' && Boolean(x.metadata?.url || x.assetId))
                : [];
              const compareUrls = n.type === 'compare'
                ? inNodes.filter((x) => (x.type === 'image' || x.type === 'draw') && Boolean(x.metadata?.url || x.assetId)).map((x) => String(x.metadata?.url || x.assetId))
                : [];
              const activePrompts = (n.type === 'video' ? VIDEO_COMMON_PROMPTS : IMAGE_COMMON_PROMPTS).filter((item) => {
                if (topPromptCat !== '全部' && item.cat !== topPromptCat) return false;
                if (!topPromptQuery.trim()) return true;
                const q = topPromptQuery.trim().toLowerCase();
                return item.title.toLowerCase().includes(q) || item.code.includes(q) || item.cat.includes(q);
              });

              return (
                <div
                  key={n.id}
                  className={`pc-node-wrap ${isSel ? 'sel' : ''} type-${n.type}`}
                  style={{
                    left: n.x,
                    top: n.y,
                    width: n.width,
                    height: n.height,
                    zIndex: topPromptOpenId === n.id || imgToolsOpenId === n.id || paramsPopId === n.id || composerParamPop ? 52 : n.type === 'group' ? 1 : isSel ? 24 : 5,
                  }}
                  onMouseDown={(e) => onNodeMouseDown(e, n)}
                >
                  {/* ==================== 节点顶部悬浮操作胶囊（1:1 复刻红框 #1 及 9 张截图） ==================== */}
                  {isSel && (
                    <div className="pc-node-pill" onMouseDown={(e) => e.stopPropagation()}>
                      {/* 图片节点专属顶部胶囊：一键电商图 HOT | 标记 | 提示词▾ | 图片工具▾ */}
                      {n.type === 'image' && (
                        <>
                          <button
                            className={isEcomMode ? 'blue-on' : ''}
                            onClick={() => {
                              setEcomModeNodeId(isEcomMode ? null : n.id);
                              setTopPromptOpenId(null);
                              setImgToolsOpenId(null);
                            }}
                          >
                            <CanvasIcon name="image-plus" size={13.5} />
                            <span>一键电商图</span>
                            <em className="pc-hot-tag">HOT</em>
                          </button>
                          <button
                            className={isMarkMode ? 'blue-on' : ''}
                            onClick={() => {
                              setMarkModeNodeId(isMarkMode ? null : n.id);
                              flash(isMarkMode ? '已退出标记模式' : '点击图片任意位置添加编号标记');
                            }}
                          >
                            <CanvasIcon name="tag" size={13.5} />
                            <span>标记{marks.length ? ` (${marks.length})` : ''}</span>
                          </button>
                          <div style={{ position: 'relative' }}>
                            <button
                              className={topPromptOpenId === n.id ? 'blue-on' : ''}
                              onClick={() => {
                                setTopPromptOpenId(topPromptOpenId === n.id ? null : n.id);
                                setTopPromptQuery('');
                                setImgToolsOpenId(null);
                              }}
                            >
                              <CanvasIcon name="wand" size={13.5} />
                              <span>提示词</span>
                              <span className="pc-caret">⌄</span>
                            </button>
                            {topPromptOpenId === n.id && (
                              <div
                                className={`pc-prompt-pop ${n.y * vp.k + vp.y < 410 ? 'down' : ''}`}
                                onWheel={(e) => e.stopPropagation()}
                              >
                                <div className="pc-pp-head">
                                  <CanvasIcon name="wand" size={13} />
                                  <span>常用提示词</span>
                                </div>
                                <div className="pc-pp-search">
                                  <CanvasIcon name="search" size={13} />
                                  <input
                                    autoFocus
                                    placeholder="搜索提示词（支持漫剧 / 电商 / 行业）"
                                    value={topPromptQuery}
                                    onChange={(e) => setTopPromptQuery(e.target.value)}
                                  />
                                </div>
                                <div className="pc-pp-tabs">
                                  {(['全部', '漫剧', '电商', '行业', '通用'] as const).map((cat) => (
                                    <button key={cat} className={topPromptCat === cat ? 'on' : ''} onClick={() => setTopPromptCat(cat)}>{cat}</button>
                                  ))}
                                </div>
                                <div className="pc-pp-list">
                                  {activePrompts.map((item) => (
                                    <button
                                      key={item.code}
                                      className="pc-pp-row"
                                      onClick={() => {
                                        setNodePromptDraft(item.prompt);
                                        patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: item.prompt } }), true);
                                        setTopPromptOpenId(null);
                                        setEcomModeNodeId(null);
                                        setComposerOpen(true);
                                        flash(`已填入「${item.title}」提示词`);
                                      }}
                                    >
                                      <span className="pc-pp-code">{item.code}</span>
                                      <span className="pc-pp-title">{item.title}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                          <div style={{ position: 'relative' }}>
                            <button
                              className={imgToolsOpenId === n.id ? 'blue-on' : ''}
                              onClick={() => {
                                setImgToolsOpenId(imgToolsOpenId === n.id ? null : n.id);
                                setTopPromptOpenId(null);
                              }}
                            >
                              <CanvasIcon name="sliders" size={13.5} />
                              <span>图片工具</span>
                              <span className="pc-caret">⌄</span>
                            </button>
                            {imgToolsOpenId === n.id && (
                              <div className="pc-node-pill-drop">
                                <button onClick={() => runImageTool(n, 'relight')}>
                                  <CanvasIcon name="sun" size={15} />
                                  <span>打光</span>
                                </button>
                                <button onClick={() => runImageTool(n, 'grid9')}>
                                  <CanvasIcon name="grid9" size={15} />
                                  <span>九宫格</span>
                                </button>
                                <button onClick={() => runImageTool(n, 'reverse')}>
                                  <CanvasIcon name="doc" size={15} />
                                  <span>反推</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {/* 视频节点专属顶部胶囊：提示词▾ | 深度视频 | 下载原视频 */}
                      {n.type === 'video' && (
                        <>
                          <div style={{ position: 'relative' }}>
                            <button
                              className={topPromptOpenId === n.id ? 'blue-on' : ''}
                              onClick={() => {
                                setTopPromptOpenId(topPromptOpenId === n.id ? null : n.id);
                                setTopPromptQuery('');
                              }}
                            >
                              <CanvasIcon name="video" size={13.5} />
                              <span>提示词</span>
                              <span className="pc-caret">⌄</span>
                            </button>
                            {topPromptOpenId === n.id && (
                              <div
                                className={`pc-prompt-pop ${n.y * vp.k + vp.y < 410 ? 'down' : ''}`}
                                onWheel={(e) => e.stopPropagation()}
                              >
                                <div className="pc-pp-head">
                                  <CanvasIcon name="wand" size={13} />
                                  <span>常用提示词</span>
                                </div>
                                <div className="pc-pp-search">
                                  <CanvasIcon name="search" size={13} />
                                  <input
                                    autoFocus
                                    placeholder="搜索提示词（支持漫剧 / 电商 / 行业）"
                                    value={topPromptQuery}
                                    onChange={(e) => setTopPromptQuery(e.target.value)}
                                  />
                                </div>
                                <div className="pc-pp-tabs">
                                  {(['全部', '漫剧', '电商', '行业', '通用'] as const).map((cat) => (
                                    <button key={cat} className={topPromptCat === cat ? 'on' : ''} onClick={() => setTopPromptCat(cat)}>{cat}</button>
                                  ))}
                                </div>
                                <div className="pc-pp-list">
                                  {activePrompts.map((item) => (
                                    <button
                                      key={item.code}
                                      className="pc-pp-row"
                                      onClick={() => {
                                        setNodePromptDraft(item.prompt);
                                        patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: item.prompt } }), true);
                                        setTopPromptOpenId(null);
                                        setComposerOpen(true);
                                        flash(`已填入「${item.title}」提示词`);
                                      }}
                                    >
                                      <span className="pc-pp-code">{item.code}</span>
                                      <span className="pc-pp-title">{item.title}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                          <button
                            className={isDepthVideo ? 'blue-on' : ''}
                            onClick={() => {
                              if (!isDepthVideo) spawnDepthVideoNode(n);
                            }}
                          >
                            <CanvasIcon name="layers" size={13.5} />
                            <span>深度视频</span>
                          </button>
                          <button onClick={() => downloadMedia(mediaUrl, `${displayTitle}.mp4`)}>
                            <CanvasIcon name="download" size={13.5} />
                            <span>下载原视频</span>
                          </button>
                        </>
                      )}

                      {/* 文本 / 草图 / 音频 / 合成 / 编组 顶部极简胶囊 */}
                      {n.type === 'text' && (
                        <>
                          <button onClick={() => spawnGenFromText(n)}><CanvasIcon name="image" size={13.5} /><span>一键生图</span></button>
                          <button onClick={() => { assetsStore.add({ kind: 'text', title: (n.text || '文本').slice(0, 18), url: n.text || '' }); flash('已存入资产库'); }}><CanvasIcon name="save" size={13.5} /><span>存资产</span></button>
                          <button onClick={() => addToAgentChat(n)}><CanvasIcon name="chat" size={13.5} /><span>加入对话</span></button>
                        </>
                      )}
                      {n.type === 'draw' && (
                        <button onClick={() => {
                          const img = spawnNode('image', { metadata: { prompt: '严格按照草图构图与轮廓线生成高定写实成品图，自然光影质感' } }, { x: n.x + n.width + 110, y: n.y });
                          if (img) { store.connect(n.id, img.id); flash('已从草图创建下游 AI 绘图节点'); }
                        }}><CanvasIcon name="image" size={13.5} /><span>草图生图</span></button>
                      )}
                      {n.type === 'audio' && (
                        <button onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'audio/*' }; nodeFileRef.current?.click(); }}><CanvasIcon name="upload" size={13.5} /><span>上传音频</span></button>
                      )}
                      {n.type === 'compose' && (
                        <>
                          <button onClick={() => setComposeState((s) => ({ ...s, playing: !s.playing, idx: 0 }))}><CanvasIcon name="play" size={12.5} /><span>串接预览</span></button>
                          <button onClick={() => exportCompose(n)}><CanvasIcon name="download" size={13.5} /><span>导出成片</span></button>
                        </>
                      )}
                      {n.type === 'group' && (
                        <button onClick={() => { store.removeNode(n.id); setSelectedId(null); flash('已解散组'); }}><CanvasIcon name="group" size={13.5} /><span>解散组</span></button>
                      )}

                      <i className="pc-pill-sep" />
                      <button className="icon-only danger" title="删除节点 (Delete)" onClick={() => { store.removeNode(n.id); setSelectedId(null); }}>
                        <CanvasIcon name="trash" size={13.5} />
                      </button>
                    </div>
                  )}

                  {/* 节点顶部左侧标题（纯洁图标 + 图片1 / 视频1 / 黑白深度视频） */}
                  <div className="pc-node-tag">
                    <CanvasIcon name={meta.icon} size={13} />
                    <span>{displayTitle}</span>
                  </div>

                  {/* 左右居中 (+) 拖拽连线圆钮（按下拖出实线 -> 松手落空白弹蓝色虚线「选择下游/上游节点」） */}
                  {n.type !== 'group' && (
                    <>
                      <button
                        className="pc-side-plus left"
                        title="拖出或点击添加上游节点并连线"
                        onMouseDown={(e) => onSidePlusDown(e, n, 'in')}
                      >
                        <CanvasIcon name="plus" size={14} />
                      </button>
                      <button
                        className="pc-side-plus right"
                        title="拖出连线到其他节点，或松手选择下游节点"
                        onMouseDown={(e) => onSidePlusDown(e, n, 'out')}
                      >
                        <CanvasIcon name="plus" size={14} />
                      </button>
                    </>
                  )}

                  {/* ==================== 节点主体卡片 ==================== */}
                  <div
                    className={`pc-node-box ${isSel ? 'sel' : ''} type-${n.type}`}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (n.type === 'text') setEditingTextId(n.id);
                    }}
                  >
                    {/* 1. 文本节点 */}
                    {n.type === 'text' && (
                      editingTextId === n.id ? (
                        <textarea
                          className="pc-text-edit"
                          autoFocus
                          placeholder="输入分镜台词、脚本或提示词…"
                          value={n.text || ''}
                          onMouseDown={(e) => e.stopPropagation()}
                          onChange={(e) => patchNode(n.id, (x) => ({ ...x, text: e.target.value }), true)}
                          onBlur={() => setEditingTextId(null)}
                        />
                      ) : (
                        <div className="pc-text-view">{n.text || <span className="pc-ph">双击编辑文字</span>}</div>
                      )
                    )}

                    {/* 2. 图片节点 */}
                    {n.type === 'image' && (
                      mediaUrl ? (
                        <div
                          className={`pc-media-wrap ${isMarkMode ? 'marking' : ''}`}
                          onClick={(e) => {
                            if (!isMarkMode) return;
                            e.stopPropagation();
                            const r = e.currentTarget.getBoundingClientRect();
                            const mx = Math.round(((e.clientX - r.left) / r.width) * 100);
                            const my = Math.round(((e.clientY - r.top) / r.height) * 100);
                            const nextMarks = [...marks, { x: mx, y: my }];
                            patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, marks: nextMarks } }), true);
                            const tagStr = ` [标记${nextMarks.length} 位置(${mx}%,${my}%)]`;
                            setNodePromptDraft((prev) => prev + tagStr);
                          }}
                        >
                          <img
                            src={mediaUrl}
                            alt=""
                            onError={() => setBrokenUrls((prev) => ({ ...prev, [mediaUrl]: true }))}
                          />
                          {marks.map((mk, idx) => (
                            <span key={idx} className="pc-mark-pin" style={{ left: `${mk.x}%`, top: `${mk.y}%` }}>{idx + 1}</span>
                          ))}
                          {showImageInfo && (
                            <div className="pc-media-info">
                              {String(n.metadata?.actualModel || '图片')} · {String(n.metadata?.resolution || '2K')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pc-empty-media">
                          <div className="pc-empty-ic-flat"><CanvasIcon name="image" size={24} /></div>
                          <span className="pc-empty-title">
                            {n.status === 'running' ? '正在生成图片…' : n.status === 'failed' ? '未生成图片（需配置模型）' : '等待图片生成'}
                          </span>
                          <span className="pc-empty-sub">
                            {n.metadata?.error
                              ? String(n.metadata.error).slice(0, 68)
                              : '可连接参考图，或直接输入提示词开始生图。'}
                          </span>
                          <div className="pc-empty-try-col" onMouseDown={(e) => e.stopPropagation()}>
                            <span className="pc-try-lbl">尝试:</span>
                            <div className="pc-empty-try">
                              {[
                                { label: '图生图', ic: 'image', fill: '保留主体结构与光影，重绘为极简商业棚拍质感，柔和漫射光，4K 超清细节' },
                                { label: '图片高清', ic: 'search', fill: '超清画质精修，强化材质纹理与光学通透感，保留原构图不变' },
                                { label: '多机位九宫格', ic: 'grid9', fill: '同一主角与场景的 3×3 九宫格多机位分镜表，统一光影与服化道' },
                              ].map((q) => (
                                <button
                                  key={q.label}
                                  className="pc-try-chip"
                                  onClick={() => {
                                    setSelectedId(n.id);
                                    setComposerOpen(true);
                                    setEcomModeNodeId(null);
                                    setNodePromptDraft(q.fill);
                                    patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: q.fill } }), true);
                                  }}
                                >
                                  <CanvasIcon name={q.ic} size={12} />
                                  <span>{q.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )
                    )}

                    {/* 3. 视频节点（含黑白深度视频） */}
                    {n.type === 'video' && (
                      mediaUrl ? (
                        <div className="pc-media-wrap">
                          <video src={mediaUrl} controls playsInline onMouseDown={(e) => e.stopPropagation()} />
                          {showImageInfo && (
                            <div className="pc-media-info">
                              {String(n.metadata?.actualModel || '视频')} · {String(n.metadata?.resolution || '720P')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pc-empty-media">
                          <div className="pc-empty-ic-flat"><CanvasIcon name="video" size={24} /></div>
                          <span className="pc-empty-title">{n.status === 'running' ? '正在生成视频…' : '等待视频生成'}</span>
                          <span className="pc-empty-sub">连接或上传首帧、尾帧、参考图/视频，也可以只输入提示词生成视频。</span>
                          <div className="pc-empty-try-col" onMouseDown={(e) => e.stopPropagation()}>
                            <span className="pc-try-lbl">尝试:</span>
                            <div className="pc-empty-try">
                              {[
                                { label: '首尾帧', ic: 'layers', mode: '首尾帧', fill: '按首帧与尾帧丝滑过渡运镜，自然光影衔接，24fps 电影级稳定画面' },
                                { label: '首帧生视频', ic: 'video', mode: '首帧生视频', fill: '以首帧图为起始画面，24mm 广角平稳推进，自然动态与细节流动' },
                                { label: '全能参考', ic: 'sparkle', mode: '全能参考', fill: '融合参考角色、场景与镜头运动风格，保持主体高度一致，电影级光影' },
                              ].map((q) => (
                                <button
                                  key={q.label}
                                  className="pc-try-chip"
                                  onClick={() => {
                                    setSelectedId(n.id);
                                    setComposerOpen(true);
                                    setComposerVideoMode(q.mode);
                                    setNodePromptDraft(q.fill);
                                    patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: q.fill } }), true);
                                  }}
                                >
                                  <CanvasIcon name={q.ic} size={12} />
                                  <span>{q.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )
                    )}

                    {/* 4. 画草图节点（真实交互手绘板） */}
                    {n.type === 'draw' && (
                      <SketchNodeCanvas
                        node={n}
                        onSaveDataUrl={(url) => patchNode(n.id, (x) => ({ ...x, assetId: url, metadata: { ...x.metadata, url } }), true)}
                      />
                    )}

                    {/* 5. 图像对比节点（真实滑块分屏对比） */}
                    {n.type === 'compare' && (
                      <CompareNodeCanvas upstreamUrls={compareUrls} />
                    )}

                    {/* 6. 音频节点 */}
                    {n.type === 'audio' && (
                      mediaUrl ? (
                        <div className="pc-audio-wrap" onMouseDown={(e) => e.stopPropagation()}>
                          <div className="pc-audio-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <CanvasIcon name="audio" size={13.5} />
                            <span>{String(n.metadata?.filename || n.metadata?.prompt || '音频片段').slice(0, 26)}</span>
                          </div>
                          <audio src={mediaUrl} controls style={{ width: '100%', height: 34 }} />
                        </div>
                      ) : (
                        <div className="pc-empty-media compact">
                          <CanvasIcon name="waveform" size={20} />
                          <span className="pc-empty-title">{n.status === 'running' ? '正在合成配音…' : '等待音频生成'}</span>
                        </div>
                      )
                    )}

                    {/* 7. 生成配置节点 */}
                    {n.type === 'genconfig' && (
                      <div className="pc-gen-card" onMouseDown={(e) => e.stopPropagation()}>
                        <div className="pc-gen-top">
                          <strong>生成配置</strong>
                          <div className="pc-gen-modes">
                            {([['image', '生图', 'image'], ['text', '文本', 'text'], ['video', '视频', 'video'], ['audio', '音频', 'audio']] as const).map(([k, lbl, ic]) => (
                              <button
                                key={k}
                                className={gen.type === k ? 'on' : ''}
                                onClick={() => patchNode(n.id, (x) => ({
                                  ...x,
                                  generation: {
                                    ...gen,
                                    type: k,
                                    model: k === 'video' ? (ai.videoModel || 'muse-video-协议') : k === 'audio' ? 'edge-tts' : k === 'text' ? 'agent-default' : (ai.imageModel || 'muse-image-协议'),
                                  },
                                }))}
                              >
                                <CanvasIcon name={ic} size={12} />
                                <span>{lbl}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="pc-gen-chips">
                          <span>提示词 {inNodes.filter((x) => x.type === 'text').length + (gen.prompt?.trim() ? 1 : 0)}</span>
                          <span>参考图 {inImgCount}</span>
                          <span>参考视频 {inVidCount}</span>
                          <button className="chip-btn" onClick={() => { setSelectedId(n.id); setComposerOpen(true); }}><CanvasIcon name="sliders" size={11.5} /><span>编辑提示词</span></button>
                        </div>
                        <div className="pc-gen-row">
                          <select
                            className="pc-gen-select"
                            value={gen.model}
                            onChange={(e) => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, model: e.target.value } }))}
                          >
                            {modelChoicesFor(gen.type).map((m) => <option key={m} value={m}>{m}</option>)}
                          </select>
                          <button className="pc-gen-param-btn" onClick={() => setParamsPopId(paramsPopId === n.id ? null : n.id)}>
                            <CanvasIcon name="sliders" size={11.5} />
                            <span>{gen.resolution || '2K'} · {gen.ratio || '1:1'} · {gen.type === 'video' ? `${gen.seconds || 5}s` : `${gen.count || 1}张`}</span>
                          </button>
                        </div>
                        {paramsPopId === n.id && (
                          <div className="pc-param-pop-rich" onMouseDown={(e) => e.stopPropagation()}>
                            <div className="ppr-sec">
                              <div className="ppr-lbl">比例</div>
                              <div className="ppr-ratio-grid">
                                {([['16:9', 22, 13], ['9:16', 12, 20], ['1:1', 16, 16], ['4:3', 19, 15], ['3:4', 14, 18], ['21:9', 24, 11], ['自适应', 18, 14]] as const).map(([rt, rw, rh]) => (
                                  <button key={rt} className={`ppr-ratio-card ${(gen.ratio || '1:1') === rt ? 'on' : ''}`} onClick={() => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, ratio: rt, size: sizeFromRes(gen.resolution || '2K', rt === '自适应' ? '1:1' : rt) } }))}>
                                    <span className={`ppr-rbox ${rt === '自适应' ? 'dashed' : ''}`} style={{ width: rw, height: rh }} />
                                    <span>{rt}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                            {gen.type === 'video' && (
                              <div className="ppr-sec">
                                <div className="ppr-lbl">生成时长</div>
                                <div className="ppr-dur-grid">
                                  {[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((s) => (
                                    <button key={s} className={(gen.seconds || 5) === s ? 'on' : ''} onClick={() => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, seconds: s } }))}>{s}s</button>
                                  ))}
                                </div>
                              </div>
                            )}
                            <div className="ppr-sec">
                              <div className="ppr-lbl">分辨率</div>
                              <div className="ppr-seg">
                                {(gen.type === 'video' ? ['480P', '720P', '1080P', '2K'] : ['1K', '2K', '4K']).map((rs) => (
                                  <button key={rs} className={(gen.resolution || '2K').toUpperCase() === rs ? 'on' : ''} onClick={() => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, resolution: rs, size: sizeFromRes(rs, gen.ratio || '1:1') } }))}>{rs}</button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                        <button className="pc-gen-run" disabled={busyNodeId === n.id} onClick={() => runInlineGenerate(n)}>
                          <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'play'} size={12.5} />
                          <span>{busyNodeId === n.id ? '正在执行生成…' : '开始生成'}</span>
                        </button>
                      </div>
                    )}

                    {/* 8. 组节点 */}
                    {n.type === 'group' && (
                      <div className="pc-group-head">
                        <CanvasIcon name="group" size={14} />
                        <span>组 · {groupChildrenCount} 个节点</span>
                      </div>
                    )}

                    {/* 9. 合成节点 */}
                    {n.type === 'compose' && (
                      <div className="pc-compose-card" onMouseDown={(e) => e.stopPropagation()}>
                        <div className="pc-compose-head">
                          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><CanvasIcon name="compose" size={14} /><span>视频串接合成</span></strong>
                          <span>已连 {composeVideos.length} 段</span>
                        </div>
                        {composeVideos.length > 0 ? (
                          <video
                            key={String(composeVideos[composeState.idx % composeVideos.length]?.metadata?.url || composeVideos[0]?.assetId)}
                            src={String(composeVideos[composeState.idx % composeVideos.length]?.metadata?.url || composeVideos[0]?.assetId)}
                            controls
                            autoPlay={Boolean(composeState.playing)}
                            onEnded={() => {
                              if (composeState.idx + 1 < composeVideos.length) setComposeState((s) => ({ ...s, idx: s.idx + 1, playing: true }));
                              else setComposeState((s) => ({ ...s, playing: false, idx: 0 }));
                            }}
                            style={{ width: '100%', height: 124, borderRadius: 8, background: '#000', objectFit: 'contain' }}
                          />
                        ) : (
                          <div className="pc-empty-media" style={{ height: 124 }}>
                            <span className="pc-empty-sub">把多个「视频」节点连线到此处串接导出</span>
                          </div>
                        )}
                        <div className="pc-compose-foot">
                          <button className="pm-btn sm" onClick={() => setComposeState((s) => ({ ...s, idx: 0, playing: true }))}>顺播</button>
                          <button className="pm-btn sm amber" disabled={composeState.exporting} onClick={() => exportCompose(n)}>
                            {composeState.exporting ? '合成中…' : 'FFmpeg 导出'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 10. 网页节点 */}
                    {n.type === 'web' && (
                      <div className="pc-empty-media">
                        <a href={n.text || mediaUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, wordBreak: 'break-all', padding: 10 }}>
                          {n.text || mediaUrl}
                        </a>
                      </div>
                    )}
                  </div>

                  {/* ==================== 节点下方工作区（1:1 对齐 AI Fantas 3 种形态：正常编辑卡 / 一键电商图 / 深度视频） ==================== */}
                  {isSel && composerOpen && (n.type === 'image' || n.type === 'video' || n.type === 'audio' || n.type === 'genconfig') && (
                    <div
                      className="pc-composer-stack"
                      onMouseDown={(e) => e.stopPropagation()}
                      onWheel={(e) => e.stopPropagation()}
                    >
                      {/* 形态 A：图片节点「一键电商图」模式（1:1 复刻截图 5） */}
                      {n.type === 'image' && isEcomMode ? (
                        <>
                          <div className="pc-ref-strip">
                            <span>已连接 {inImgCount}/14 张参考图</span>
                          </div>
                          <div className="pc-upload-tile-row">
                            <button
                              className="pc-upload-tile"
                              title="上传商品原图"
                              onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'image/*' }; nodeFileRef.current?.click(); }}
                            >
                              <CanvasIcon name="image-plus" size={20} />
                            </button>
                          </div>
                          <div className="pc-ecom-bar">
                            <button className="pc-ecom-x" title="退出一键电商图" onClick={() => setEcomModeNodeId(null)}>
                              <CanvasIcon name="close" size={14} />
                            </button>
                            <span className="pc-ecom-lbl">使用「一键电商图」？</span>
                            <button
                              className="pc-comp-send-circle"
                              disabled={busyNodeId === n.id}
                              title="立即生成商业电商主图"
                              onClick={() => runInlineGenerate(n, '高端爆款电商主图，严格保留商品外观结构与材质细节，柔和商业棚拍光影，干净高定留白场景，4K 商业摄影')}
                            >
                              <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'arrow-up'} size={15} />
                            </button>
                          </div>
                        </>
                      ) : n.type === 'video' && isDepthVideo ? (
                        /* 形态 B：黑白深度视频模式（1:1 复刻截图 9） */
                        <>
                          <div className="pc-upload-tile-row">
                            <button
                              className="pc-upload-tile"
                              title="上传原视频"
                              onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'video/*' }; nodeFileRef.current?.click(); }}
                            >
                              <CanvasIcon name="image-plus" size={20} />
                            </button>
                          </div>
                          {inVidNodes.length !== 1 && (
                            <div className="pc-depth-warn">
                              <CanvasIcon name="alert" size={14} />
                              <span>请只连接一段原视频，再生成黑白深度视频。</span>
                            </div>
                          )}
                          <div className="pc-depth-bar" style={{ position: 'relative' }}>
                            {composerParamPop && (
                              <div className="pc-param-pop-rich up" onMouseDown={(e) => e.stopPropagation()}>
                                <div className="ppr-sec">
                                  <div className="ppr-lbl">比例</div>
                                  <div className="ppr-ratio-grid">
                                    {([['16:9', 22, 13], ['9:16', 12, 20], ['1:1', 16, 16], ['4:3', 19, 15], ['3:4', 14, 18], ['21:9', 24, 11], ['Auto', 18, 14]] as const).map(([rt, rw, rh]) => (
                                      <button key={rt} className={`ppr-ratio-card ${composerRatio === rt ? 'on' : ''}`} onClick={() => setComposerRatio(rt)}>
                                        <span className={`ppr-rbox ${rt === 'Auto' ? 'dashed' : ''}`} style={{ width: rw, height: rh }} />
                                        <span>{rt === 'Auto' ? '自适应' : rt}</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <div className="ppr-sec">
                                  <div className="ppr-lbl">生成时长</div>
                                  <div className="ppr-dur-grid">
                                    {[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((s) => (
                                      <button key={s} className={composerSecs === s ? 'on' : ''} onClick={() => setComposerSecs(s)}>{s}s</button>
                                    ))}
                                  </div>
                                </div>
                                <div className="ppr-sec">
                                  <div className="ppr-lbl">分辨率</div>
                                  <div className="ppr-seg">
                                    {['480P', '720P', '1080P', '2K'].map((rs) => (
                                      <button key={rs} className={composerRes.toUpperCase() === rs ? 'on' : ''} onClick={() => setComposerRes(rs)}>{rs}</button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                            <div className="pc-depth-head">
                              <CanvasIcon name="layers" size={14} />
                              <span>深度视频</span>
                            </div>
                            <div className="pc-depth-foot">
                              <div className="pc-comp-params">
                                <button className="pc-comp-pill" onClick={() => setComposerParamPop((v) => !v)}>
                                  <CanvasIcon name="video" size={12.5} />
                                  <span>{composerRatio} · {composerSecs}s · {composerRes}</span>
                                  <span className="pc-caret">⌄</span>
                                </button>
                                <button className="pc-comp-icon-round" onClick={() => setComposerAudio((v) => !v)} title="切换音频">
                                  <CanvasIcon name={composerAudio ? 'volume' : 'mute'} size={13} />
                                </button>
                              </div>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                <span className="pc-comp-cnt-static">1条</span>
                                <button
                                  className="pc-comp-send-circle"
                                  disabled={busyNodeId === n.id || inVidNodes.length !== 1}
                                  title={inVidNodes.length === 1 ? '生成黑白深度视频' : '请先连接 1 段原视频'}
                                  onClick={() => runInlineGenerate(n)}
                                >
                                  <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'arrow-up'} size={15} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </>
                      ) : (
                        /* 形态 C：标准高定提示词编辑工作卡（1:1 复刻截图 1 / 3 / 6 / 8） */
                        <>
                          {/* 顶部参考状态细条 */}
                          {n.type === 'image' && (
                            <div className="pc-ref-strip">
                              <span>已连接 {inImgCount}/14 张参考图</span>
                            </div>
                          )}
                          {n.type === 'video' && !hideVideoLimitTip && (
                            <div className="pc-ref-strip">
                              <span>参考上限：9张图 · 3个视频 · 视频总长≤60秒</span>
                              <button className="pc-ref-close" onClick={() => setHideVideoLimitTip(true)}>
                                <CanvasIcon name="close" size={12} />
                              </button>
                            </div>
                          )}

                          <div className="pc-composer">
                            {/* 第 1 行：配色 + | 风格 + | 分镜预设(图)/运镜(视频) + | 折叠 ^ */}
                            {!presetRowCollapsed && (
                              <div className="pc-comp-preset-row">
                                {([
                                  ['color', '配色', 'palette'],
                                  ['style', '风格', 'image'],
                                  ['shot', n.type === 'video' ? '运镜' : '分镜预设', n.type === 'video' ? 'video' : 'grid9'],
                                ] as const).map(([pk, plbl, pic]) => (
                                  <button
                                    key={pk}
                                    className={`pc-preset-pill ${composerPreset === pk ? 'on' : ''}`}
                                    onClick={() => setComposerPreset(composerPreset === pk ? null : pk)}
                                  >
                                    <span className="pc-preset-ic"><CanvasIcon name={pic} size={13} /></span>
                                    <span>{plbl}</span>
                                    <span className="pc-chev">+</span>
                                  </button>
                                ))}
                                <button className="pc-preset-close" title="折叠预设行" onClick={() => setPresetRowCollapsed(true)}>⌃</button>
                              </div>
                            )}

                            {composerPreset && (
                              <div className="pc-preset-pop">
                                {(composerPreset === 'color'
                                  ? ['极简纯白棚拍', '高定美拉德暖咖', '莫兰迪低饱和', '清冷电影青橙', '高级黑金质感']
                                  : composerPreset === 'style'
                                    ? ['商业静物摄影', '杂志编辑大片', '2D 赛璐璐漫剧', '3D 极简渲染', '建筑实景写实']
                                    : n.type === 'video'
                                      ? ['平稳缓推镜头', '360° 环绕主体', '手持跟拍特写', '一镜到底横移', '希区柯克变焦']
                                      : ['正面中景主图', '45° 微距特写', '90° 俯拍平铺', '9:16 竖屏海报', '多机位九宫格']
                                ).map((chip) => (
                                  <button
                                    key={chip}
                                    onClick={() => {
                                      const next = nodePromptDraft ? `${nodePromptDraft}，${chip}` : chip;
                                      setNodePromptDraft(next);
                                      if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, prompt: next } }), true);
                                      else patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: next } }), true);
                                      setComposerPreset(null);
                                    }}
                                  >
                                    {chip}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* 第 2 行：+上传 | 画布参考 | 角色库 | 预设提示词 | ⋯更多  ... ⤢ */}
                            <div className="pc-comp-tools-row">
                              <button
                                className="pc-tool-mini"
                                onClick={() => {
                                  nodeFileTargetRef.current = { nodeId: n.id, accept: n.type === 'video' ? 'video/*,image/*' : n.type === 'audio' ? 'audio/*' : 'image/*' };
                                  nodeFileRef.current?.click();
                                }}
                              >
                                <CanvasIcon name="plus" size={12} />
                                <span>上传</span>
                              </button>
                              <button
                                className={`pc-tool-mini ${composerSubPop === 'ref' ? 'on' : ''}`}
                                onClick={() => setComposerSubPop(composerSubPop === 'ref' ? null : 'ref')}
                              >
                                <CanvasIcon name="web" size={12} />
                                <span>画布参考{inNodes.length ? ` (${inNodes.length})` : ''}</span>
                              </button>
                              <button
                                className={`pc-tool-mini ${composerSubPop === 'char' ? 'on' : ''}`}
                                onClick={() => setComposerSubPop(composerSubPop === 'char' ? null : 'char')}
                              >
                                <CanvasIcon name="users" size={12} />
                                <span>角色库</span>
                              </button>
                              <button
                                className="pc-tool-mini"
                                onClick={() => {
                                  setTopPromptOpenId(topPromptOpenId === n.id ? null : n.id);
                                  setTopPromptQuery('');
                                }}
                              >
                                <CanvasIcon name="wand" size={12} />
                                <span>预设提示词</span>
                              </button>
                              {n.type === 'video' && (
                                <button
                                  className={`pc-tool-mini ${videoMoreOpen ? 'on' : ''}`}
                                  onClick={() => setVideoMoreOpen((v) => !v)}
                                >
                                  <CanvasIcon name="dots-h" size={12} />
                                  <span>更多</span>
                                </button>
                              )}
                              {presetRowCollapsed && (
                                <button className="pc-tool-mini" onClick={() => setPresetRowCollapsed(false)}>展开风格栏</button>
                              )}
                              <button
                                className="pc-expand-btn"
                                title={composerExpanded ? '还原输入框高度' : '展开更大输入区'}
                                onClick={() => setComposerExpanded((v) => !v)}
                              >
                                <CanvasIcon name="expand" size={13} />
                              </button>
                            </div>

                            {n.type === 'video' && videoMoreOpen && (
                              <div className="pc-preset-pop" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: 11, color: 'var(--pc-muted)' }}>帧率</span>
                                <div style={{ display: 'flex', gap: 4 }}>
                                  {([24, 30] as const).map((f) => (
                                    <button key={f} className={videoFps === f ? 'on' : ''} onClick={() => setVideoFps(f)}>{f}fps</button>
                                  ))}
                                </div>
                                <span style={{ fontSize: 11, color: 'var(--pc-muted)', marginLeft: 6 }}>运镜力度</span>
                                <div style={{ display: 'flex', gap: 4 }}>
                                  {(['柔和', '标准', '电影动感'] as const).map((m) => (
                                    <button key={m} className={videoMotion === m ? 'on' : ''} onClick={() => {
                                      setVideoMotion(m);
                                      const next = nodePromptDraft ? `${nodePromptDraft}，${m}运镜 ${videoFps}fps` : `${m}运镜 ${videoFps}fps`;
                                      setNodePromptDraft(next);
                                    }}>{m}</button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* 画布参考 / 角色库 内联速选条 */}
                            {composerSubPop === 'ref' && (
                              <div className="pc-preset-pop">
                                {project.nodes.filter((x) => x.id !== n.id && (x.type === 'image' || x.type === 'video' || x.type === 'draw' || x.type === 'text')).length === 0 ? (
                                  <span style={{ fontSize: 11, color: 'var(--pc-muted)', padding: '2px 6px' }}>画布暂无其他可引用节点，可先上传或创建参考节点</span>
                                ) : (
                                  project.nodes
                                    .filter((x) => x.id !== n.id && (x.type === 'image' || x.type === 'video' || x.type === 'draw' || x.type === 'text'))
                                    .map((rn) => {
                                      const rt = getNodeDisplayTitle(rn, project.nodes);
                                      return (
                                        <button
                                          key={rn.id}
                                          onClick={() => {
                                            store.connect(rn.id, n.id);
                                            setNodePromptDraft((prev) => `${prev ? prev + ' ' : ''}@${rt} `);
                                            setComposerSubPop(null);
                                            flash(`已将「${rt}」连线为参考素材`);
                                          }}
                                        >
                                          + 引用 {rt}
                                        </button>
                                      );
                                    })
                                )}
                              </div>
                            )}

                            {composerSubPop === 'char' && (
                              <div className="pc-preset-pop">
                                {DEFAULT_CHARACTERS.map((ch) => (
                                  <button
                                    key={ch.id}
                                    onClick={() => {
                                      const next = nodePromptDraft ? `${nodePromptDraft}，${ch.prompt}` : ch.prompt;
                                      setNodePromptDraft(next);
                                      patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: next } }), true);
                                      setComposerSubPop(null);
                                    }}
                                  >
                                    {ch.name}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* 第 3 行：极简主输入框 + 字符计数 */}
                            <textarea
                              className="pc-comp-textarea"
                              rows={composerExpanded ? 6 : 3}
                              placeholder={
                                n.type === 'image'
                                  ? '描述你想生成的图片...'
                                  : n.type === 'video'
                                    ? '描述你想生成的视频，@引用素材'
                                    : n.type === 'audio'
                                      ? '输入配音台词与情绪要求...'
                                      : '描述想要生成的内容，@引用已连接节点...'
                              }
                              value={nodePromptDraft}
                              onChange={(e) => {
                                const v = e.target.value;
                                setNodePromptDraft(v);
                                if (v.endsWith('@')) setMentionOpen(true);
                                else if (!v.includes('@')) setMentionOpen(false);
                                if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, prompt: v } }), true);
                                else patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: v } }), true);
                              }}
                            />

                            {n.type === 'video' && (
                              <div className="pc-char-cnt">{nodePromptDraft.length} 字符</div>
                            )}

                            {mentionOpen && inNodes.length > 0 && (
                              <div className="pc-mention-bar">
                                {inNodes.map((rn) => {
                                  const rt = getNodeDisplayTitle(rn, project.nodes);
                                  return (
                                    <button key={rn.id} onClick={() => { setNodePromptDraft((prev) => prev + `${rt} `); setMentionOpen(false); }}>
                                      @{rt}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* 第 4 行：底部参数胶囊栏（向上弹出可视化比例/时长/分辨率）+ 润色 + 张数 + 纯黑圆形 ↑ 发送键 */}
                            <div className="pc-comp-foot" style={{ position: 'relative' }}>
                              {/* 向上弹出参数面板 */}
                              {composerParamPop && n.type !== 'audio' && (
                                <div className="pc-param-pop-rich up" onMouseDown={(e) => e.stopPropagation()}>
                                  <div className="ppr-sec">
                                    <div className="ppr-lbl">比例</div>
                                    <div className="ppr-ratio-grid">
                                      {([['16:9', 22, 13], ['9:16', 12, 20], ['1:1', 16, 16], ['4:3', 19, 15], ['3:4', 14, 18], ['21:9', 24, 11], ['Auto', 18, 14]] as const).map(([rt, rw, rh]) => (
                                        <button
                                          key={rt}
                                          className={`ppr-ratio-card ${composerRatio === rt ? 'on' : ''}`}
                                          onClick={() => {
                                            setComposerRatio(rt);
                                            if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, ratio: rt } }));
                                          }}
                                        >
                                          <span className={`ppr-rbox ${rt === 'Auto' ? 'dashed' : ''}`} style={{ width: rw, height: rh }} />
                                          <span>{rt === 'Auto' ? '自适应' : rt}</span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video')) && (
                                    <div className="ppr-sec">
                                      <div className="ppr-lbl">生成时长</div>
                                      <div className="ppr-dur-grid">
                                        {[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((s) => (
                                          <button
                                            key={s}
                                            className={composerSecs === s ? 'on' : ''}
                                            onClick={() => {
                                              setComposerSecs(s);
                                              if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, seconds: s } }));
                                            }}
                                          >
                                            {s}s
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  <div className="ppr-sec">
                                    <div className="ppr-lbl">分辨率</div>
                                    <div className="ppr-seg">
                                      {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video') ? ['480P', '720P', '1080P', '2K'] : ['720P', '1K', '2K', '4K']).map((rs) => (
                                        <button
                                          key={rs}
                                          className={composerRes.toUpperCase() === rs ? 'on' : ''}
                                          onClick={() => {
                                            setComposerRes(rs);
                                            if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, resolution: rs } }));
                                          }}
                                        >
                                          {rs}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                  {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video')) ? (
                                    <div className="ppr-sec">
                                      <div className="ppr-lbl">生成音频</div>
                                      <div className="ppr-seg">
                                        <button className={composerAudio ? 'on' : ''} onClick={() => setComposerAudio(true)}>开启</button>
                                        <button className={!composerAudio ? 'on' : ''} onClick={() => setComposerAudio(false)}>关闭</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="ppr-sec">
                                      <div className="ppr-lbl">生成张数</div>
                                      <div className="ppr-seg">
                                        {[1, 2, 3, 4].map((c) => (
                                          <button key={c} className={composerCount === c ? 'on' : ''} onClick={() => setComposerCount(c)}>{c}张</button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* 预设 / 角度 / 视频模式 子弹窗 */}
                              {(composerSubPop === 'preset' || composerSubPop === 'angle' || composerSubPop === 'vmode') && (
                                <div className="pc-mini-up-pop" onMouseDown={(e) => e.stopPropagation()}>
                                  {composerSubPop === 'vmode'
                                    ? VIDEO_MODE_OPTIONS.map((vm) => (
                                        <button
                                          key={vm.id}
                                          className={composerVideoMode === vm.label ? 'on' : ''}
                                          onClick={() => { setComposerVideoMode(vm.label); setComposerSubPop(null); }}
                                        >
                                          {vm.label}
                                        </button>
                                      ))
                                    : (composerSubPop === 'angle' ? IMAGE_ANGLE_OPTIONS : IMAGE_PRESET_STYLES).map((opt) => (
                                        <button
                                          key={opt}
                                          onClick={() => {
                                            const next = nodePromptDraft ? `${nodePromptDraft}，${opt}` : opt;
                                            setNodePromptDraft(next);
                                            patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: next } }), true);
                                            setComposerSubPop(null);
                                          }}
                                        >
                                          {opt}
                                        </button>
                                      ))}
                                </div>
                              )}

                              <div className="pc-comp-params">
                                {n.type === 'audio' ? (
                                  <span className="pc-comp-pill">Edge-TTS</span>
                                ) : (
                                  <select
                                    className="pc-comp-model-select"
                                    value={n.type === 'genconfig' ? gen.model : n.type === 'video' ? (String(n.metadata?.preferredModel || ai.videoModel || 'muse-video-协议')) : (String(n.metadata?.preferredModel || ai.imageModel || 'muse-image-协议'))}
                                    onChange={(e) => {
                                      const mv = e.target.value;
                                      if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, model: mv } }));
                                      else patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, preferredModel: mv } }));
                                    }}
                                  >
                                    {modelChoicesFor(n.type === 'genconfig' ? gen.type : n.type === 'video' ? 'video' : 'image').map((m) => (
                                      <option key={m} value={m}>{m}</option>
                                    ))}
                                  </select>
                                )}

                                {n.type === 'video' && (
                                  <button className={`pc-comp-pill ${composerSubPop === 'vmode' ? 'on' : ''}`} onClick={() => { setComposerParamPop(false); setComposerSubPop(composerSubPop === 'vmode' ? null : 'vmode'); }}>
                                    <CanvasIcon name="video" size={12} />
                                    <span>{composerVideoMode}</span>
                                    <span className="pc-caret">⌄</span>
                                  </button>
                                )}

                                {n.type !== 'audio' && (
                                  <button
                                    className={`pc-comp-pill ${composerParamPop ? 'on' : ''}`}
                                    onClick={() => { setComposerSubPop(null); setComposerParamPop((v) => !v); }}
                                  >
                                    <span>
                                      {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video'))
                                        ? `${composerRatio} · ${composerSecs}s · ${composerRes.toUpperCase()}`
                                        : `${composerRatio} · ${composerRes.toUpperCase()}`}
                                    </span>
                                    <span className="pc-caret">⌄</span>
                                  </button>
                                )}

                                {n.type === 'image' && (
                                  <>
                                    <button className={`pc-comp-pill ${composerSubPop === 'preset' ? 'on' : ''}`} onClick={() => { setComposerParamPop(false); setComposerSubPop(composerSubPop === 'preset' ? null : 'preset'); }}>
                                      <CanvasIcon name="grid9" size={11.5} />
                                      <span>预设</span>
                                      <span className="pc-caret">⌄</span>
                                    </button>
                                    <button className={`pc-comp-pill ${composerSubPop === 'angle' ? 'on' : ''}`} onClick={() => { setComposerParamPop(false); setComposerSubPop(composerSubPop === 'angle' ? null : 'angle'); }}>
                                      <CanvasIcon name="camera" size={11.5} />
                                      <span>角度</span>
                                      <span className="pc-caret">⌄</span>
                                    </button>
                                  </>
                                )}

                                {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video')) && (
                                  <button
                                    className={`pc-comp-icon-round ${composerAudio ? 'on' : ''}`}
                                    title={composerAudio ? '已开启原生音频（点击关闭）' : '已关闭原生音频（点击开启）'}
                                    onClick={() => setComposerAudio((v) => !v)}
                                  >
                                    <CanvasIcon name={composerAudio ? 'volume' : 'mute'} size={13} />
                                  </button>
                                )}
                              </div>

                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <button
                                  className="pc-comp-icon-ghost"
                                  disabled={enhancingPrompt}
                                  title="AI 智能扩写润色提示词"
                                  onClick={async () => {
                                    if (!nodePromptDraft.trim()) { flash('请先输入一句简单想法再润色'); return; }
                                    setEnhancingPrompt(true);
                                    try {
                                      const r = await fetch('/api/potato/prompt/enhance', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ prompt: nodePromptDraft, kind: n.type === 'video' ? 'video' : 'image' }),
                                      }).then((x) => x.json());
                                      const best = r?.imagePrompt || r?.videoPrompt || r?.enhanced || '';
                                      if (best) {
                                        setNodePromptDraft(best);
                                        if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, prompt: best } }), true);
                                        else patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: best } }), true);
                                        flash('已扩写为专业提示词');
                                      }
                                    } catch {
                                      flash('提示词扩写暂不可用');
                                    } finally {
                                      setEnhancingPrompt(false);
                                    }
                                  }}
                                >
                                  <CanvasIcon name="sparkle" size={14} />
                                </button>
                                {n.type !== 'audio' && (
                                  <button
                                    className="pc-comp-cnt-btn"
                                    title="点击切换生成数量 (1–4)"
                                    onClick={() => setComposerCount((c) => (c >= 4 ? 1 : c + 1))}
                                  >
                                    {composerCount}{n.type === 'video' ? '个' : '张'}
                                  </button>
                                )}
                                <button
                                  className="pc-comp-send-circle"
                                  title={busyNodeId === n.id ? '生成中…' : `生成${meta.label}`}
                                  disabled={busyNodeId === n.id}
                                  onClick={() => runInlineGenerate(n)}
                                >
                                  <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'arrow-up'} size={15} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
        </div>

        {/* ==================== 空画布居中引导舞台（1:1 像素级对齐 AI Fantas） ==================== */}
        {project.nodes.length === 0 && (
          <div className="pc-empty-hero" onMouseDown={(e) => e.stopPropagation()}>
            <div className="pc-eh-hint">
              <span>双击画布</span>
              <span className="pc-eh-cursor" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <defs>
                    <linearGradient id="pcCurGrad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="55%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <path d="M4 3.5L10.4 20.5L13.3 13.7L20.5 10.8L4 3.5Z" fill="url(#pcCurGrad)" />
                </svg>
              </span>
              <span>创建节点</span>
            </div>
            <div className="pc-eh-cards">
              {[
                { type: 'text' as NodeType, icon: 'script', label: '撰写原创剧本' },
                { type: 'image' as NodeType, icon: 'image', label: '生成图片' },
                { type: 'video' as NodeType, icon: 'video-play', label: '生成视频' },
                { type: 'audio' as NodeType, icon: 'waveform', label: '生成音频' },
              ].map((card) => (
                <button
                  key={card.label}
                  className="pc-eh-card"
                  onClick={() => {
                    spawnNode(card.type);
                    setComposerOpen(true);
                  }}
                >
                  <span className="pc-eh-ic"><CanvasIcon name={card.icon} size={19} /></span>
                  <span>{card.label}</span>
                </button>
              ))}
            </div>
            <form
              className="pc-eh-bar"
              onSubmit={async (e) => {
                e.preventDefault();
                const text = heroPrompt.trim();
                if (!text || heroBusy) return;
                setHeroBusy(true);
                try {
                  const r = await fetch('/api/potato/chat/deepseek-orchestrate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ prompt: text, canvasId: project.id, autoRun: false }),
                  }).then((x) => x.json());
                  const planNodes: any[] = Array.isArray(r?.nodes) ? r.nodes : [];
                  if (planNodes.length > 0) {
                    const createdIds: string[] = [];
                    planNodes.forEach((pn, idx) => {
                      const t = (['text', 'image', 'video', 'audio', 'genconfig'].includes(pn.type) ? pn.type : 'text') as NodeType;
                      const created = store.addNode({
                        type: t,
                        x: 160 + (idx % 3) * 480,
                        y: 120 + Math.floor(idx / 3) * 340,
                        text: pn.text || pn.prompt || pn.title || '',
                        metadata: { prompt: pn.prompt || pn.text || '' },
                      });
                      if (created) createdIds.push(created.id);
                    });
                    for (let i = 0; i + 1 < createdIds.length; i++) store.connect(createdIds[i], createdIds[i + 1]);
                    if (createdIds[0]) setSelectedId(createdIds[0]);
                    setHeroPrompt('');
                    flash(`已为你自动编排 ${createdIds.length} 个创作节点`);
                  } else {
                    const created = spawnNode('image', { metadata: { prompt: text } });
                    if (created) { setNodePromptDraft(text); setComposerOpen(true); }
                    setHeroPrompt('');
                  }
                } catch {
                  const created = spawnNode('image', { metadata: { prompt: text } });
                  if (created) { setNodePromptDraft(text); setComposerOpen(true); }
                  setHeroPrompt('');
                } finally {
                  setHeroBusy(false);
                }
              }}
            >
              <span className="pc-eh-avatar"><PotatoLogo size={22} /></span>
              <input value={heroPrompt} onChange={(e) => setHeroPrompt(e.target.value)} placeholder="告诉我你的创作诉求，我来帮你做" />
              <button type="button" className="pc-eh-plus" title="上传参考素材" onClick={() => fileUploadRef.current?.click()}>
                <CanvasIcon name="plus" size={15} />
              </button>
              <button type="submit" className="pc-eh-send" disabled={heroBusy || !heroPrompt.trim()} title="自动编排画布">
                <CanvasIcon name={heroBusy ? 'sparkle' : 'arrow-up'} size={15} />
              </button>
            </form>
          </div>
        )}

        {/* ==================== 浮动「选择下游节点 / 选择上游节点 / 添加节点」三段式菜单（1:1 复刻红框 #2） ==================== */}
        {pickerPos && (
          <div
            className="pc-picker grouped"
            style={{ left: pickerPos.x, top: pickerPos.y }}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <div className="pc-picker-head">
              <span>
                {pickerPos.mode === 'downstream'
                  ? '选择下游节点'
                  : pickerPos.mode === 'upstream'
                    ? '选择上游节点'
                    : '添加节点'}
              </span>
              <button title="关闭" onClick={() => setPickerPos(null)}>
                <CanvasIcon name="close" size={14} />
              </button>
            </div>
            <div className="pc-picker-groups">
              {CANVAS_PICKER_GROUPS.map((grp, gi) => (
                <div key={grp.title} className={`pc-picker-grp ${gi > 0 ? 'sep' : ''}`}>
                  <div className="pc-picker-grp-lbl">{grp.title}</div>
                  {grp.items.map((item) => (
                    <button
                      key={item.id}
                      className="pc-picker-item flat"
                      onClick={() => spawnFromPickerItem(item)}
                    >
                      <span className="pc-picker-ic-flat"><CanvasIcon name={item.icon} size={15} /></span>
                      <span className="pc-picker-lbl">{item.label}</span>
                      {item.shortcut && <kbd className="pc-picker-kbd">{item.shortcut}</kbd>}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================== 右侧「许愿池 / Agent」面板 & DeepSeek 侧窗总控 ==================== */}
      <WishPoolDrawer open={agentOpen} onClose={() => setAgentOpen(false)} initialPrompt={agentInput} />
      {autopilotOpen && (
        <DeepSeekAutopilotPanel docked canvasId={project.id} onClose={() => setAutopilotOpen(false)} />
      )}

      {/* ==================== 左侧悬浮 5 键竖排工具轨（1:1 对齐 AI Fantas 极简胶囊） ==================== */}
      <div className="pc-left-rail" style={{ left: leftOffset + 16 }}>
        <button
          className="pc-rail-plus"
          title="添加节点（双击空白也可创建）"
          onClick={() => setPickerPos(pickerPos ? null : { x: 68, y: 120, mode: 'default' })}
        >
          <CanvasIcon name="plus" size={16} />
        </button>
        <button
          className={canvasMode === 'select' ? 'on' : ''}
          title={canvasMode === 'pan' ? '抓手平移模式（点击切换指针）' : '指针选择模式（点击切换抓手）'}
          onClick={() => setCanvasMode((m) => (m === 'pan' ? 'select' : 'pan'))}
        >
          <CanvasIcon name={canvasMode === 'pan' ? 'cursor' : 'hand'} size={15.5} />
        </button>
        <button title="上传本地图片 / 视频 / 音频" onClick={() => fileUploadRef.current?.click()}>
          <CanvasIcon name="folder" size={15.5} />
        </button>
        <button title="撤销上一步 (Ctrl+Z)" onClick={() => store.undo()}>
          <CanvasIcon name="history" size={15.5} />
        </button>
        <button title="自动整理画布布局" onClick={arrangeLayout}>
          <CanvasIcon name="layout" size={15.5} />
        </button>
      </div>

      {/* ==================== 左下角一体化紧凑控制栏 ==================== */}
      <div className="pc-bottom-bar" style={{ left: leftOffset + 16 }}>
        {appearanceOpen && (
          <div className="pc-appearance-pop" style={{ left: 0, right: 'auto' }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="ap-title">画布外观</div>
            <div className="ap-lbl">主题模式</div>
            <div className="ap-seg">
              <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><CanvasIcon name="sun" size={13} />浅色</button>
              <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><CanvasIcon name="moon" size={13} />深色</button>
            </div>
            <div className="ap-lbl">网格样式</div>
            <div className="ap-seg">
              <button className={gridStyle === 'dots' ? 'on' : ''} onClick={() => applyGridMode('dots')}>点阵</button>
              <button className={gridStyle === 'lines' ? 'on' : ''} onClick={() => applyGridMode('lines')}>方格</button>
              <button className={gridStyle === 'none' ? 'on' : ''} onClick={() => applyGridMode('none')}>纯净</button>
            </div>
            <div className="ap-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><CanvasIcon name="info" size={13} />图片信息</span>
              <label className="pm-toggle">
                <input type="checkbox" checked={showImageInfo} onChange={(e) => toggleImageInfo(e.target.checked)} />
                <span />
              </label>
            </div>
          </div>
        )}
        <button title="撤销" onClick={() => store.undo()}><CanvasIcon name="undo" size={14} /></button>
        <button title="重做" onClick={() => store.redo()}><CanvasIcon name="redo" size={14} /></button>
        <i className="pc-dock-sep" />
        <button className={appearanceOpen ? 'on' : ''} title="画布外观与点阵" onClick={() => setAppearanceOpen((v) => !v)}><CanvasIcon name="palette" size={14} /></button>
        <button title="居中聚焦全部节点" onClick={focusAll}><CanvasIcon name="focus" size={14} /></button>
        <button title="自动整理布局" onClick={arrangeLayout}><CanvasIcon name="layout" size={14} /></button>
        <i className="pc-dock-sep" />
        <button title="缩小" onClick={() => store.setViewport({ ...vp, k: Math.max(0.25, +(vp.k - 0.1).toFixed(2)) })}><CanvasIcon name="minus" size={13.5} /></button>
        <button className="pc-zoom-pct-btn" title="点击重置 100%" onClick={() => store.setViewport({ ...vp, k: 1 })}>{Math.round(vp.k * 100)}%</button>
        <button title="放大" onClick={() => store.setViewport({ ...vp, k: Math.min(2.4, +(vp.k + 0.1).toFixed(2)) })}><CanvasIcon name="plus" size={13.5} /></button>
      </div>

      {/* 完整 6 页「配置与用户偏好」弹窗 */}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
