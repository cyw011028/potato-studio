import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAiConfig, useAssets, useCanvas, useLocale, useTheme } from '../lib/store';
import { agentApi, canvasApi } from '../lib/api';
import { generateAudio, generateImage, generateVideo, runNodeGeneration } from '../canvas/generate';
import SettingsModal from '../components/SettingsModal';
import WishPoolDrawer from '../components/WishPoolDrawer';
import DeepSeekAutopilotPanel from '../components/DeepSeekAutopilotPanel';
import PotatoLogo from '../components/PotatoLogo';
import type { CanvasNode, NodeType } from '../../../../packages/shared/src/types';

type GridStyle = 'dots' | 'lines' | 'none';

/** Codex / Figma 风格单色细线矢量 SVG 图标集（彻底替代系统 Emoji） */
function CanvasIcon({ name, size = 16 }: { name: string; size?: number }) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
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
    case 'focus':
      return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>;
    case 'layout':
      return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>;
    case 'text':
      return <svg {...p}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>;
    case 'image':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18"/></svg>;
    case 'video':
      return <svg {...p}><rect x="2.5" y="6" width="14" height="12" rx="2.5"/><path d="m16.5 10 5-2.8v9.6l-5-2.8z"/></svg>;
    case 'audio':
      return <svg {...p}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>;
    case 'genconfig':
      return <svg {...p}><path d="M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/><circle cx="12" cy="12" r="3.5"/></svg>;
    case 'group':
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="4 3"/></svg>;
    case 'compose':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/></svg>;
    case 'web':
      return <svg {...p}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;
    case 'upload':
      return <svg {...p}><path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>;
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
    case 'sidebar':
      return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>;
    case 'menu':
      return <svg {...p}><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
    case 'sun':
      return <svg {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>;
    case 'moon':
      return <svg {...p}><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>;
    case 'reset':
      return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="2.5"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="4"/></svg>;
  }
}

const NODE_META: Record<string, { label: string; badge: string; short: string; icon: string; tone: string; subtitle?: string }> = {
  text: { label: '文本', badge: '文本', short: 'T', icon: 'text', tone: 'amber', subtitle: '分镜脚本 / 情绪台词 / 提示词' },
  image: { label: '图片', badge: '图片', short: '图', icon: 'image', tone: 'orange', subtitle: '参考图 / 角色设定 / 关键帧' },
  video: { label: '视频', badge: '视频', short: '视', icon: 'video', tone: 'purple', subtitle: 'AI 生成镜头 / 上传素材片段' },
  audio: { label: '音频', badge: '音频', short: '音', icon: 'audio', tone: 'green', subtitle: '角色情绪配音 / 旁白 / BGM' },
  genconfig: { label: '生成配置', badge: '配置', short: '配', icon: 'genconfig', tone: 'slate', subtitle: '连接参考图与提示词，一键出图/出片' },
  group: { label: '组', badge: '分组', short: '组', icon: 'group', tone: 'blue', subtitle: '把相关镜头编组并整体拖动' },
  compose: { label: '合成', badge: '合成', short: '合', icon: 'compose', tone: 'rose', subtitle: '把多个视频按连线顺序串接预览' },
  web: { label: '网页', badge: '链接', short: '网', icon: 'web', tone: 'slate' },
};

const PICKER_TYPES: NodeType[] = ['text', 'image', 'video', 'audio', 'genconfig', 'group', 'compose'];

const RATIOS = ['1:1', '9:16', '16:9', '3:4', '4:3', '21:9'];
const IMG_RES = ['自动', '1K', '2K', '4K'];
const VID_RES = ['480p', '720p', '1080p', '2K', '4K'];

function sizeFromRes(res: string, ratio: string): string {
  const base = res === '4K' ? 2048 : res === '2K' ? 1536 : 1024;
  if (ratio === '9:16') return `${Math.round(base * 0.5625)}x${base}`;
  if (ratio === '16:9') return `${base}x${Math.round(base * 0.5625)}`;
  if (ratio === '3:4') return `${Math.round(base * 0.75)}x${base}`;
  if (ratio === '4:3') return `${base}x${Math.round(base * 0.75)}`;
  return `${base}x${base}`;
}

export default function CanvasEditor() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const store = useCanvas();
  const ai = useAiConfig();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();
  const assetsStore = useAssets();

  const project = useMemo(() => store.projects.find((p) => p.id === id), [store.projects, id]);

  // 左侧边栏
  const [sideOpen, setSideOpen] = useState(true);
  const [sideTab, setSideTab] = useState<'画布' | '资产' | '提示词库'>('画布');
  const [selectMode, setSelectMode] = useState(false);
  const [multiIds, setMultiIds] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [nodeSearch, setNodeSearch] = useState('');
  const [promptQ, setPromptQ] = useState('');
  const [quickPrompts, setQuickPrompts] = useState<any[]>([]);
  const [exportFiles, setExportFiles] = useState<any[]>([]);

  // 顶部与弹窗状态
  const [renamingTitle, setRenamingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [agentToolCount, setAgentToolCount] = useState(0);
  const [agentOpen, setAgentOpen] = useState(false);
  const [autopilotOpen, setAutopilotOpen] = useState(false);
  const [agentInput, setAgentInput] = useState('');
  const [agentLog, setAgentLog] = useState<string[]>([]);
  const [toast, setToast] = useState('');

  // 画布交互与外观
  const [canvasMode, setCanvasMode] = useState<'pan' | 'select'>('pan');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(true);
  const [infoNodeId, setInfoNodeId] = useState<string | null>(null);
  const [paramsPopId, setParamsPopId] = useState<string | null>(null);
  const [pickerPos, setPickerPos] = useState<{ x: number; y: number; canvasX?: number; canvasY?: number } | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [gridStyle, setGridStyle] = useState<GridStyle>('dots');
  const [composerPreset, setComposerPreset] = useState<'color' | 'style' | 'shot' | null>(null);
  const [composerRatio, setComposerRatio] = useState('1:1');
  const [composerRes, setComposerRes] = useState('2K');
  const [composerCount, setComposerCount] = useState(1);
  const [composerSecs, setComposerSecs] = useState(5);
  const [composerAudio, setComposerAudio] = useState(true);
  const [composerParamPop, setComposerParamPop] = useState(false);
  const [enhancingPrompt, setEnhancingPrompt] = useState(false);
  const [heroPrompt, setHeroPrompt] = useState('');
  const [heroBusy, setHeroBusy] = useState(false);
  const [showImageInfo, setShowImageInfo] = useState(false);

  // 连线拖拽
  const [wireDrag, setWireDrag] = useState<{ fromId: string; x: number; y: number } | null>(null);

  // 节点内快速提示词与生成状态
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

  useEffect(() => {
    if (!project) return;
    if (store.activeId !== project.id) store.setActive(project.id);
    setTitleDraft(project.title);
    setGridStyle((project.backgroundMode as GridStyle) || 'lines');
    setShowImageInfo(Boolean(project.showImageInfo));
    canvasApi.activate({ projectId: project.id, nodes: project.nodes, connections: project.connections }).catch(() => {});
    canvasApi.tools()
      .then((r: any) => {
        setAgentOnline(true);
        setAgentToolCount((r?.tools || []).length);
      })
      .catch(() => setAgentOnline(false));
  }, [project?.id]);

  useEffect(() => {
    if (sideTab !== '资产') return;
    fetch('/api/potato/media-files')
      .then((r) => r.json())
      .then((d) => setExportFiles(d.files || []))
      .catch(() => {});
  }, [sideTab]);

  useEffect(() => {
    if (sideTab !== '提示词库') return;
    fetch(`/prompts-api/v1/prompts?q=${encodeURIComponent(promptQ)}&pageSize=24`)
      .then((r) => r.json())
      .then((d) => setQuickPrompts(d.items || []))
      .catch(() => {});
  }, [sideTab, promptQ]);

  const selectedNode = useMemo(
    () => project?.nodes.find((n) => n.id === selectedId) || null,
    [project?.nodes, selectedId]
  );

  useEffect(() => {
    if (!selectedNode) {
      setNodePromptDraft('');
      return;
    }
    if (selectedNode.type === 'genconfig') {
      setNodePromptDraft(selectedNode.generation?.prompt || '');
    } else {
      setNodePromptDraft(String(selectedNode.metadata?.prompt || ''));
    }
  }, [selectedNode?.id]);

  // 快捷键
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (editingTextId || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? store.redo() : store.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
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
        setWireDrag(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, editingTextId, store]);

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
      const ny = r.height / 2 - (n.y + n.height / 2) * vp.k;
      store.setViewport({ ...vp, x: nx, y: ny });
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
    const w = Math.max(200, maxX - minX);
    const h = Math.max(200, maxY - minY);
    const k = Math.min(1.15, Math.max(0.35, Math.min((r.width - 140) / w, (r.height - 200) / h)));
    store.setViewport({
      k,
      x: r.width / 2 - (minX + w / 2) * k,
      y: r.height / 2 - (minY + h / 2) * k,
    });
  }, [project, store]);

  const arrangeLayout = useCallback(() => {
    if (!project || project.nodes.length === 0) return;
    const cols = 3;
    const gapX = 370;
    const gapY = 270;
    const nonGroups = project.nodes.filter((n) => n.type !== 'group');
    const groups = project.nodes.filter((n) => n.type === 'group');
    store.patch(project.id, (p) => ({
      ...p,
      nodes: [
        ...groups.map((g, gi) => ({ ...g, x: 80 + gi * 620, y: 90 })),
        ...nonGroups.map((n, idx) => ({
          ...n,
          x: 110 + (idx % cols) * gapX,
          y: 120 + Math.floor(idx / cols) * gapY,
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
      const center = at ?? (r
        ? {
            x: (r.width / 2 - vp.x) / vp.k - (type === 'group' ? 280 : 155) + (project.nodes.length % 5) * 24,
            y: (r.height / 2 - vp.y) / vp.k - (type === 'group' ? 190 : 110) + (project.nodes.length % 5) * 20,
          }
        : undefined);
      const created = store.addNode(
        {
          type,
          text: type === 'text' ? '' : extra?.text || '',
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
      }
      setPickerPos(null);
      return created;
    },
    [project, vp, store, ai]
  );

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

  // 文件上传（底部 dock ↑ 或单节点上传）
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

  // 计算组内节点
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

  // 鼠标事件
  const onWheel = (e: React.WheelEvent) => {
    if (!project) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const nextK = Math.min(2.5, Math.max(0.25, vp.k * factor));
    const r = stageRef.current!.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const wx = (mx - vp.x) / vp.k;
    const wy = (my - vp.y) / vp.k;
    store.setViewport({ k: nextK, x: mx - wx * nextK, y: my - wy * nextK });
  };

  const onStageDown = (e: React.MouseEvent) => {
    if (!project) return;
    if (e.button === 2) return;
    const t = e.target as HTMLElement;
    const isBlank = t === e.currentTarget || t.classList.contains('pc-canvas-inner') || t.classList.contains('pc-wires');
    if (isBlank) {
      setSelectedId(null);
      setEditingTextId(null);
      setPickerPos(null);
      setAppearanceOpen(false);
      setParamsPopId(null);
      setInfoNodeId(null);
      panRef.current = { x: e.clientX, y: e.clientY, vx: vp.x, vy: vp.y };
    }
  };

  const onStageMove = (e: React.MouseEvent) => {
    if (!project) return;
    if (wireDrag) {
      const p = toCanvas(e.clientX, e.clientY);
      setWireDrag((cur) => (cur ? { ...cur, x: p.x, y: p.y } : null));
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

  const onStageUp = () => {
    if (dragRef.current?.moved && project) {
      // 落盘一次快照以供 Undo/Redo
      store.patch(project.id, (p) => ({ ...p }));
    }
    dragRef.current = null;
    panRef.current = null;
    if (wireDrag) setWireDrag(null);
  };

  const onStageContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const r = stageRef.current!.getBoundingClientRect();
    const cp = toCanvas(e.clientX, e.clientY);
    setPickerPos({
      x: Math.min(r.width - 250, Math.max(12, e.clientX - r.left)),
      y: Math.min(r.height - 380, Math.max(56, e.clientY - r.top)),
      canvasX: cp.x - 140,
      canvasY: cp.y - 90,
    });
  };

  const onStageDoubleClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    const isBlank = t === e.currentTarget || t.classList.contains('pc-canvas-inner');
    if (!isBlank) return;
    const r = stageRef.current!.getBoundingClientRect();
    const cp = toCanvas(e.clientX, e.clientY);
    setPickerPos({
      x: Math.min(r.width - 250, Math.max(12, e.clientX - r.left)),
      y: Math.min(r.height - 380, Math.max(56, e.clientY - r.top)),
      canvasX: cp.x - 140,
      canvasY: cp.y - 90,
    });
  };

  const onNodeMouseDown = (e: React.MouseEvent, n: CanvasNode) => {
    e.stopPropagation();
    if (wireDrag && wireDrag.fromId !== n.id) {
      store.connect(wireDrag.fromId, n.id);
      setWireDrag(null);
      flash('已建立节点连线');
      return;
    }
    setSelectedId(n.id);
    setComposerOpen(true);
    setPickerPos(null);
    const p = toCanvas(e.clientX, e.clientY);
    const childOffsets = n.type === 'group'
      ? getGroupChildren(n).map((c) => ({ id: c.id, ox: c.x - n.x, oy: c.y - n.y }))
      : [];
    dragRef.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y, childOffsets, moved: false };
  };

  const onPortDown = (e: React.MouseEvent, fromId: string) => {
    e.stopPropagation();
    const p = toCanvas(e.clientX, e.clientY);
    setWireDrag({ fromId, x: p.x, y: p.y });
  };

  const onPortUp = (e: React.MouseEvent, toId: string) => {
    e.stopPropagation();
    if (wireDrag && wireDrag.fromId !== toId) {
      store.connect(wireDrag.fromId, toId);
      setWireDrag(null);
      flash('已连线');
    }
  };

  // 运行生成（支持 生成配置节点 & 直接在 图片/视频/音频 节点下方生成）
  const runInlineGenerate = async (node: CanvasNode) => {
    if (!project) return;
    setBusyNodeId(node.id);
    try {
      if (node.type === 'genconfig') {
        const promptText = nodePromptDraft.trim() || node.generation?.prompt || '';
        patchNode(node.id, (x) => ({
          ...x,
          generation: { ...(x.generation || { type: 'image', model: 'muse-image-协议', prompt: '' }), prompt: promptText },
        }), true);
        await runNodeGeneration(useCanvas.getState(), project.id, node.id, { mode: ai.regenMode });
        flash('生成完成，结果已放入画布');
      } else if (node.type === 'image') {
        const promptText = nodePromptDraft.trim() || '高质量电影感写实摄影，构图讲究，光影自然';
        patchNode(node.id, (x) => ({ ...x, status: 'running', metadata: { ...x.metadata, prompt: promptText } }), true);
        const upstreamImages = project.connections
          .filter((c) => c.toNodeId === node.id)
          .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
          .filter((x): x is CanvasNode => !!x && x.type === 'image' && Boolean(x.metadata?.url || x.assetId))
          .map((x) => String(x.metadata?.url || x.assetId));
        const urls = await generateImage(
          { type: 'image', prompt: promptText, model: ai.imageModel || 'muse-image-协议', ratio: '1:1', size: '2048x2048', count: 1 },
          upstreamImages
        );
        if (urls[0]) {
          patchNode(node.id, (x) => ({
            ...x,
            status: 'succeeded',
            assetId: urls[0],
            metadata: { ...x.metadata, url: urls[0], prompt: promptText, actualModel: ai.imageModel || 'muse-image-协议', resolution: ai.imageSize || '2K' },
          }));
          assetsStore.add({ kind: 'image', title: promptText.slice(0, 22), url: urls[0] });
          flash('图片生成完成');
        }
      } else if (node.type === 'video') {
        const promptText = nodePromptDraft.trim() || '竖屏电影感动漫分镜，微表情自然细腻，流畅运镜';
        patchNode(node.id, (x) => ({ ...x, status: 'running', metadata: { ...x.metadata, prompt: promptText } }), true);
        const upstreamImages = project.connections
          .filter((c) => c.toNodeId === node.id)
          .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
          .filter((x): x is CanvasNode => !!x && x.type === 'image' && Boolean(x.metadata?.url || x.assetId))
          .map((x) => String(x.metadata?.url || x.assetId));
        const urls = await generateVideo(
          { type: 'video', prompt: promptText, model: ai.videoModel || 'muse-video-协议', ratio: '9:16', resolution: ai.vquality || '720p', seconds: Number(ai.videoSeconds) || 5 },
          { first: upstreamImages[0], last: upstreamImages[1], refs: upstreamImages }
        );
        if (urls[0]) {
          patchNode(node.id, (x) => ({
            ...x,
            status: 'succeeded',
            assetId: urls[0],
            metadata: { ...x.metadata, url: urls[0], prompt: promptText, actualModel: ai.videoModel || 'muse-video-协议', resolution: ai.vquality || '720p', seconds: Number(ai.videoSeconds) || 5 },
          }));
          assetsStore.add({ kind: 'video', title: promptText.slice(0, 22), url: urls[0] });
          flash('视频生成完成');
        }
      } else if (node.type === 'audio') {
        const promptText = nodePromptDraft.trim() || '你好，欢迎使用 Potato Studio 无限画布配音引擎。';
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

  // 从文本节点一键生图
  const spawnGenFromText = (textNode: CanvasNode) => {
    const gen = spawnNode(
      'genconfig',
      {
        generation: {
          type: 'image',
          prompt: textNode.text || '',
          model: ai.imageModel || 'muse-image-协议',
          ratio: '1:1',
          resolution: ai.imageSize === 'auto' ? '2K' : ai.imageSize || '2K',
          size: '2048x2048',
          count: ai.canvasImageCount || 1,
          seconds: 5,
        },
      },
      { x: textNode.x + textNode.width + 90, y: textNode.y }
    );
    if (gen) {
      store.connect(textNode.id, gen.id);
      flash('已创建关联「生成配置」节点');
    }
  };

  // 加入 Agent 对话（许愿池）
  const addToAgentChat = (n: CanvasNode) => {
    const meta = NODE_META[n.type] || { label: n.type };
    const snippet = n.text ? `「${n.text.slice(0, 36)}」` : n.metadata?.filename ? `「${String(n.metadata.filename)}」` : `#${n.id.slice(0, 6)}`;
    setAgentOpen(true);
    setAgentInput((prev) => `${prev ? prev + ' ' : ''}@${meta.label}${snippet} `);
  };

  // 从链接导入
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

  // 合成节点导出
  const exportCompose = async (composeNode: CanvasNode) => {
    if (!project) return;
    const clips = project.connections
      .filter((c) => c.toNodeId === composeNode.id)
      .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
      .filter((x): x is CanvasNode => !!x && x.type === 'video' && Boolean(x.metadata?.url || x.assetId))
      .map((x) => String(x.metadata?.url || x.assetId));
    if (!clips.length) {
      flash('请先用连线把至少 1 个视频节点连到「合成」节点');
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

  // Agent 许愿池发送
  const sendAgent = async () => {
    if (!agentInput.trim()) return;
    const msg = agentInput.trim();
    setAgentInput('');
    setAgentLog((l) => [...l, `你：${msg}`]);
    try {
      const r: any = await agentApi.turn({ text: msg });
      setAgentLog((l) => [...l, `Potato Agent：${r?.reply || r?.text || JSON.stringify(r).slice(0, 240)}`]);
    } catch (e: any) {
      setAgentLog((l) => [...l, `Agent 提示：${e.message}`]);
    }
  };

  if (!project) {
    return (
      <main className="page">
        <h1 className="page-title">画布不存在</h1>
        <p className="page-sub">可能已被删除或链接不完整。<Link to="/canvas" style={{ color: '#e08a52' }}>返回画布列表</Link></p>
      </main>
    );
  }

  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const filteredNodes = project.nodes.filter((n) => {
    if (typeFilter !== 'all' && n.type !== typeFilter) return false;
    if (nodeSearch.trim()) {
      const q = nodeSearch.trim().toLowerCase();
      const label = (NODE_META[n.type]?.label || n.type).toLowerCase();
      const txt = `${label} ${n.text || ''} ${String(n.metadata?.filename || '')} ${n.generation?.prompt || ''}`.toLowerCase();
      return txt.includes(q);
    }
    return true;
  });

  // 上游连接统计（给生成配置节点用）
  const inboundOf = (nodeId: string) =>
    project.connections
      .filter((c) => c.toNodeId === nodeId)
      .map((c) => nodeMap.get(c.fromNodeId))
      .filter((x): x is CanvasNode => Boolean(x));

  const modelChoicesFor = (cap: string) => {
    const defaults = cap === 'video'
      ? ['muse-video-协议', 'muse-video', 'muse-video-pro']
      : cap === 'audio'
        ? ['edge-tts', 'gpt-4o-mini-tts']
        : cap === 'text'
          ? ['agent-default', 'deepseek-chat', 'gemini-2.5-pro']
          : ['muse-image-协议', 'muse-image', 'muse-image-pro'];
    const fromChannels = ai.channels.flatMap((c) =>
      (c.models || []).filter((m) => m.capability === cap).map((m) => `${c.id}::${m.name}`)
    );
    return Array.from(new Set([...defaults, ...fromChannels]));
  };

  const applyGridMode = (m: GridStyle) => {
    setGridStyle(m);
    store.patchSilent(project.id, (p) => ({ ...p, backgroundMode: m }));
  };

  const toggleImageInfo = (v: boolean) => {
    setShowImageInfo(v);
    store.patchSilent(project.id, (p) => ({ ...p, showImageInfo: v }));
  };

  // 计算画布背景网格样式（黑白双色均对齐 AI Fantas 轻盈呼吸感点阵）
  const stageBgStyle = (() => {
    const step = Math.max(16, Math.round(32 * vp.k));
    const lineCol = theme === 'dark' ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.055)';
    const dotCol = theme === 'dark' ? 'rgba(255, 255, 255, 0.095)' : 'rgba(15, 23, 42, 0.10)';
    if (gridStyle === 'none') return {};
    if (gridStyle === 'dots') {
      return {
        backgroundImage: `radial-gradient(circle, ${dotCol} 1.05px, transparent 1.2px)`,
        backgroundSize: `${Math.max(14, Math.round(22 * vp.k))}px ${Math.max(14, Math.round(22 * vp.k))}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      };
    }
    return {
      backgroundImage: `linear-gradient(to right, ${lineCol} 1px, transparent 1px), linear-gradient(to bottom, ${lineCol} 1px, transparent 1px)`,
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${vp.x}px ${vp.y}px`,
    };
  })();

  const leftOffset = 52 + (sideOpen ? 204 : 0);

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

      {/* ==================== 最左 52px 纤细模块导航轨（1:1 对齐 AI Fantas 画布） ==================== */}
      <nav className="pc-app-rail" aria-label="主导航">
        <div className="pc-app-rail-top">
          <Link to="/" className="pc-rail-logo" title="Potato Studio 首页">
            <PotatoLogo size={24} />
          </Link>
          <button
            className="pc-rail-nav-btn"
            title="新建画布"
            onClick={() => {
              const np = store.create(`Potato 画布 ${store.projects.length + 1}`);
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
          <Link to="/assets" className="pc-rail-nav-btn" title="素材库"><CanvasIcon name="upload" size={15.5} /></Link>
          <button className="pc-rail-nav-btn" title="切换明暗主题" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><CanvasIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15.5} /></button>
          <button className="pc-rail-nav-btn" title="配置与偏好设置" onClick={() => setSettingsOpen(true)}><CanvasIcon name="genconfig" size={15.5} /></button>
        </div>
      </nav>

      {/* ==================== 左侧边栏（画布 / 资产 / 提示词库） ==================== */}
      {sideOpen && (
        <aside className="pc-side">
          <div className="pc-side-tabs">
            {(['画布', '资产', '提示词库'] as const).map((t) => (
              <button key={t} className={sideTab === t ? 'on' : ''} onClick={() => setSideTab(t)}>{t}</button>
            ))}
          </div>

          {sideTab === '画布' && (
            <div className="pc-side-body">
              <div className="pc-side-tools">
                <span className="pc-side-count">画布元素 {project.nodes.length > 0 ? project.nodes.length : ''}</span>
                <button className={`pc-mini-btn ${selectMode ? 'on' : ''}`} onClick={() => { setSelectMode((v) => !v); setMultiIds([]); }}>
                  ≡ 选择
                </button>
                <select className="pc-mini-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">全部</option>
                  {PICKER_TYPES.map((t) => <option key={t} value={t}>{NODE_META[t].label}</option>)}
                </select>
                <button
                  className="pc-mini-btn"
                  title="选择节点添加"
                  onClick={() => setPickerPos({ x: 26, y: 74 })}
                >
                  <CanvasIcon name="plus" size={14} />
                </button>
              </div>

              <div className="pc-search-wrap">
                <CanvasIcon name="search" size={13.5} />
                <input placeholder="搜索节点" value={nodeSearch} onChange={(e) => setNodeSearch(e.target.value)} />
              </div>

              {selectMode && multiIds.length > 0 && (
                <div className="pc-batch-bar">
                  <span>已选 {multiIds.length} 项</span>
                  <button
                    className="pc-mini-btn danger"
                    onClick={() => {
                      multiIds.forEach((mid) => store.removeNode(mid));
                      setMultiIds([]);
                    }}
                  >
                    批量删除
                  </button>
                </div>
              )}

              <div className="pc-node-list">
                {filteredNodes.length === 0 ? (
                  <div className="pc-empty">画布暂无节点</div>
                ) : (
                  [...filteredNodes].reverse().map((n) => {
                    const meta = NODE_META[n.type] || { label: n.type, badge: n.type, icon: '•', tone: 'slate' };
                    const isSel = selectedId === n.id;
                    const subtitle = n.type === 'genconfig'
                      ? '生成配置'
                      : n.type === 'group'
                        ? '组'
                        : n.text
                          ? n.text.slice(0, 14)
                          : String(n.metadata?.filename || '');
                    return (
                      <div
                        key={n.id}
                        className={`pc-list-row ${isSel ? 'on' : ''}`}
                        onClick={() => {
                          if (selectMode) {
                            setMultiIds((arr) => (arr.includes(n.id) ? arr.filter((x) => x !== n.id) : [...arr, n.id]));
                            return;
                          }
                          setSelectedId(n.id);
                          setComposerOpen(true);
                          if (ai.autoCenterOnSelect) centerOnNode(n);
                        }}
                      >
                        {selectMode && (
                          <input type="checkbox" readOnly checked={multiIds.includes(n.id)} style={{ marginRight: 4 }} />
                        )}
                        <div className={`pc-ic-tile tone-${meta.tone}`}><CanvasIcon name={meta.icon} size={14} /></div>
                        <div className="pc-row-info">
                          <div className="pc-row-title">{meta.label}</div>
                          <div className="pc-row-sub">
                            <span className={`pc-badge tone-${meta.tone}`}>{meta.badge}</span>
                            {subtitle && <span className="pc-row-txt">{subtitle}</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {sideTab === '资产' && (
            <div className="pc-side-body">
              <div className="pc-side-tools">
                <span className="pc-side-count">资产与成片（{assetsStore.assets.length + exportFiles.length}）</span>
                <button className="pc-mini-btn" onClick={() => fileUploadRef.current?.click()}>↑ 上传</button>
              </div>
              <div className="pc-node-list">
                {exportFiles.map((f) => (
                  <div
                    key={f.id}
                    className="pc-list-row"
                    onClick={() => spawnNode(f.kind as NodeType, { assetId: f.url, metadata: { url: f.url, filename: f.title, bytes: f.bytes } })}
                  >
                    <div className={`pc-ic-tile tone-${f.kind === 'video' ? 'purple' : f.kind === 'audio' ? 'green' : 'orange'}`}>
                      {f.kind === 'video' ? '📹' : f.kind === 'audio' ? '♪' : '🖼'}
                    </div>
                    <div className="pc-row-info">
                      <div className="pc-row-title">{f.title}</div>
                      <div className="pc-row-sub"><span className="pc-badge tone-purple">本机成片</span><span>点击放入画布</span></div>
                    </div>
                  </div>
                ))}
                {assetsStore.assets.slice(0, 40).map((a) => (
                  <div
                    key={a.id}
                    className="pc-list-row"
                    onClick={() => spawnNode(a.kind as NodeType, { text: a.kind === 'text' ? a.url : '', assetId: a.url, metadata: { url: a.url, filename: a.title } })}
                  >
                    <div className={`pc-ic-tile tone-${NODE_META[a.kind]?.tone || 'orange'}`}>{NODE_META[a.kind]?.icon || '🖼'}</div>
                    <div className="pc-row-info">
                      <div className="pc-row-title">{a.title || a.kind}</div>
                      <div className="pc-row-sub"><span className={`pc-badge tone-${NODE_META[a.kind]?.tone || 'orange'}`}>{a.kind}</span><span>点击放入画布</span></div>
                    </div>
                  </div>
                ))}
                {assetsStore.assets.length === 0 && exportFiles.length === 0 && (
                  <div className="pc-empty">暂无资产，可点击上方“上传”或生成内容</div>
                )}
              </div>
            </div>
          )}

          {sideTab === '提示词库' && (
            <div className="pc-side-body">
              <div className="pc-search-wrap" style={{ marginBottom: 8 }}>
                <span>🔍</span>
                <input placeholder="搜索 1,747 条提示词…" value={promptQ} onChange={(e) => setPromptQ(e.target.value)} />
              </div>
              <div className="pc-node-list">
                {quickPrompts.map((p) => (
                  <div
                    key={p.id}
                    className="pc-list-row"
                    onClick={() => spawnNode('text', { text: p.prompt_zh || p.prompt || p.title_zh })}
                  >
                    <div className="pc-ic-tile tone-amber">T</div>
                    <div className="pc-row-info">
                      <div className="pc-row-title">{p.title_zh || p.title}</div>
                      <div className="pc-row-sub"><span className="pc-badge tone-amber">提示词</span><span>点击放入画布</span></div>
                    </div>
                  </div>
                ))}
                {quickPrompts.length === 0 && <div className="pc-empty">正在加载提示词库…</div>}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ==================== 顶部导航栏 ==================== */}
      <header className="pc-topbar" style={{ left: leftOffset }}>
        <div className="pc-top-left">
          <button className="pc-top-ic" title={sideOpen ? '收起侧边栏' : '展开侧边栏'} onClick={() => setSideOpen((v) => !v)}><CanvasIcon name="sidebar" size={15} /></button>
          <div style={{ position: 'relative' }}>
            <button className="pc-top-ic" title="切换画布 / 返回首页" onClick={() => setSwitcherOpen((v) => !v)}><CanvasIcon name="menu" size={15} /></button>
            {switcherOpen && (
              <div className="pc-dropdown">
                <Link to="/" className="pc-dd-item" style={{ display: 'flex', alignItems: 'center', gap: 7 }}><CanvasIcon name="home" size={13.5} /> 返回 Potato Studio 首页</Link>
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
                    const np = store.create(`Potato 画布 ${store.projects.length + 1}`);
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
            <span>{agentOnline ? `Agent 已连接` : 'Agent 待机'}</span>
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
                    placeholder="粘贴 https:// 或 /protocol-api/... 链接"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && importFromLink()}
                  />
                  <button className="pm-btn sm amber" onClick={importFromLink}>导入</button>
                </div>
              </div>
            )}
          </div>
          <Link
            to="/"
            className="pc-top-btn pc-home-btn"
            style={{
              background: 'var(--pc-cta-bg)',
              color: 'var(--pc-cta-fg)',
              fontWeight: 600,
              padding: '5px 12px',
              borderRadius: 9,
              border: '1px solid transparent',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
            title="返回 Potato Studio 首页"
          >
            <CanvasIcon name="home" size={13.5} />
            <span>{locale === 'en' ? 'Home' : '首页'}</span>
          </Link>
          <button className="pc-top-ic" title="配置与用户偏好" onClick={() => setSettingsOpen(true)}><CanvasIcon name="genconfig" size={15} /></button>
          <button className="pc-top-ic" title="切换中/英" onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}>{locale === 'zh' ? '中' : 'EN'}</button>
          <button className="pc-top-ic" title="切换浅色/深色" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}><CanvasIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15} /></button>
          <button
            className={`pc-top-btn ${autopilotOpen ? 'on' : ''}`}
            onClick={() => { setAutopilotOpen((v) => !v); setAgentOpen(false); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}
            title="打开自动化画布侧窗，自动建节点并生图/视频/漫剧"
          >
            <CanvasIcon name="sparkle" size={13} />
            <span>自动化画布</span>
          </button>
          <button className={`pc-wish-btn ${agentOpen ? 'on' : ''}`} style={{ whiteSpace: 'nowrap', flexShrink: 0 }} onClick={() => { setAgentOpen((v) => !v); setAutopilotOpen(false); }}>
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
        onMouseLeave={onStageUp}
        onContextMenu={onStageContextMenu}
        onDoubleClick={onStageDoubleClick}
      >
        <div
          className="pc-canvas-inner"
          style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})`, transformOrigin: '0 0' }}
        >
          {/* SVG 贝塞尔连线层（优雅细线 + 精准端点无碰撞） */}
          <svg className="pc-wires" style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'visible' }}>
            <defs>
              <marker id="pc-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M 0.5 0.5 L 5.2 3 L 0.5 5.5" fill="none" stroke="var(--pc-wire)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="pc-arrow-hi" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M 0.5 0.5 L 5.2 3 L 0.5 5.5" fill="none" stroke="var(--pc-wire-hi)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>
            {project.connections.map((c) => {
              const a = nodeMap.get(c.fromNodeId);
              const b = nodeMap.get(c.toNodeId);
              if (!a || !b) return null;
              const isHi = selectedId === a.id || selectedId === b.id;
              const x1 = a.x + a.width + 6;
              const y1 = a.y + a.height / 2;
              const x2 = b.x - 8;
              const y2 = b.y + b.height / 2;
              const dx = Math.max(52, Math.abs(x2 - x1) * 0.44);
              const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  key={c.id}
                  d={d}
                  fill="none"
                  stroke={isHi ? 'var(--pc-wire-hi)' : 'var(--pc-wire)'}
                  strokeWidth={isHi ? 2 : 1.65}
                  markerEnd={isHi ? 'url(#pc-arrow-hi)' : 'url(#pc-arrow)'}
                  style={{ pointerEvents: 'stroke', cursor: 'pointer', transition: 'stroke 0.14s ease' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    store.disconnect(c.id);
                    flash('已断开连线');
                  }}
                />
              );
            })}
            {wireDrag && (() => {
              const a = nodeMap.get(wireDrag.fromId);
              if (!a) return null;
              const x1 = a.x + a.width + 6;
              const y1 = a.y + a.height / 2;
              const dx = Math.max(50, Math.abs(wireDrag.x - x1) * 0.44);
              return (
                <path
                  d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${wireDrag.x - dx} ${wireDrag.y}, ${wireDrag.x} ${wireDrag.y}`}
                  fill="none"
                  stroke="var(--pc-wire-hi)"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                />
              );
            })()}
          </svg>

          {/* 渲染所有节点（组在最底层） */}
          {[...project.nodes]
            .sort((a, b) => (a.type === 'group' ? -1 : 0) - (b.type === 'group' ? -1 : 0))
            .map((n) => {
              const meta = NODE_META[n.type] || { label: n.type, icon: '•', tone: 'slate' };
              const isSel = selectedId === n.id;
              const inNodes = inboundOf(n.id);
              const groupChildrenCount = n.type === 'group' ? getGroupChildren(n).length : 0;
              const mediaUrl = String(n.metadata?.url || n.assetId || '');
              const gen = n.generation || { type: 'image', prompt: '', model: 'muse-image-协议', ratio: '1:1', resolution: '2K', count: 1, seconds: 5 };
              const composeVideos = n.type === 'compose'
                ? inNodes.filter((x) => x.type === 'video' && Boolean(x.metadata?.url || x.assetId))
                : [];

              return (
                <div
                  key={n.id}
                  className={`pc-node-wrap ${isSel ? 'sel' : ''} type-${n.type}`}
                  style={{ left: n.x, top: n.y, width: n.width, height: n.height, zIndex: paramsPopId === n.id ? 48 : n.type === 'group' ? 1 : isSel ? 20 : 5 }}
                  onMouseDown={(e) => onNodeMouseDown(e, n)}
                >
                  {/* 节点上方浮动快捷操作条（精修单色细线 SVG） */}
                  {isSel && (
                    <div className="pc-node-pill" onMouseDown={(e) => e.stopPropagation()}>
                      <button onClick={() => setInfoNodeId(infoNodeId === n.id ? null : n.id)}><CanvasIcon name="info" size={13.5} /><span>信息</span></button>
                      {n.type === 'group' && (
                        <button onClick={() => { store.removeNode(n.id); setSelectedId(null); flash('已解散组（保留内部节点）'); }}><CanvasIcon name="group" size={13.5} /><span>解散组</span></button>
                      )}
                      {n.type === 'text' && (
                        <>
                          <button onClick={() => { assetsStore.add({ kind: 'text', title: (n.text || '文本').slice(0, 18), url: n.text || '' }); flash('已存入资产库'); }}><CanvasIcon name="save" size={13.5} /><span>存资产</span></button>
                          <button onClick={() => spawnGenFromText(n)}><CanvasIcon name="image" size={13.5} /><span>生图</span></button>
                          <button onClick={() => patchNode(n.id, (x) => ({ ...x, width: Math.max(200, x.width - 36), height: Math.max(120, x.height - 24) }))}><CanvasIcon name="minus" size={13.5} /><span>缩小</span></button>
                          <button onClick={() => patchNode(n.id, (x) => ({ ...x, width: x.width + 36, height: x.height + 24 }))}><CanvasIcon name="plus" size={13.5} /><span>放大</span></button>
                        </>
                      )}
                      {n.type === 'image' && (
                        <button onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'image/*' }; nodeFileRef.current?.click(); }}><CanvasIcon name="upload" size={13.5} /><span>上传图片</span></button>
                      )}
                      {n.type === 'video' && (
                        <>
                          <button onClick={() => setComposerOpen((v) => !v)}><CanvasIcon name="edit" size={13.5} /><span>编辑</span></button>
                          <button onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'video/*' }; nodeFileRef.current?.click(); }}><CanvasIcon name="upload" size={13.5} /><span>上传视频</span></button>
                        </>
                      )}
                      {n.type === 'audio' && (
                        <button onClick={() => { nodeFileTargetRef.current = { nodeId: n.id, accept: 'audio/*' }; nodeFileRef.current?.click(); }}><CanvasIcon name="upload" size={13.5} /><span>上传音频</span></button>
                      )}
                      {n.type === 'genconfig' && (
                        <button onClick={() => setComposerOpen((v) => !v)}><CanvasIcon name="sliders" size={13.5} /><span>生成配置</span></button>
                      )}
                      {n.type === 'compose' && (
                        <>
                          <button onClick={() => setComposeState((s) => ({ ...s, playing: !s.playing, idx: 0 }))}><CanvasIcon name="play" size={12.5} /><span>串接预览</span></button>
                          <button onClick={() => exportCompose(n)}><CanvasIcon name="download" size={13.5} /><span>导出成片</span></button>
                        </>
                      )}
                      <button onClick={() => addToAgentChat(n)}><CanvasIcon name="chat" size={13.5} /><span>加入对话</span></button>
                      <i className="pc-pill-sep" />
                      <button className="danger" onClick={() => { store.removeNode(n.id); setSelectedId(null); }}><CanvasIcon name="trash" size={13.5} /><span>删除</span></button>
                    </div>
                  )}

                  {/* 节点信息气泡 */}
                  {isSel && infoNodeId === n.id && (
                    <div className="pc-info-pop" onMouseDown={(e) => e.stopPropagation()}>
                      <div>节点 ID：<code>{n.id}</code></div>
                      <div>类型：{meta.label} · 尺寸：{Math.round(n.width)}×{Math.round(n.height)}</div>
                      <div>坐标：({Math.round(n.x)}, {Math.round(n.y)}) · 上游连线：{inNodes.length}</div>
                      {n.metadata?.actualModel ? <div>模型：{String(n.metadata.actualModel)}</div> : null}
                    </div>
                  )}

                  {/* 节点顶部标签（单色矢量徽标） */}
                  <div className={`pc-node-tag tone-${meta.tone}`}>
                    <CanvasIcon name={meta.icon} size={13} />
                    <span>{meta.label}</span>
                  </div>

                  {/* 左右连接圆点句柄 + 选中时外侧悬浮 (+) 快捷新建连线圆钮 */}
                  <button
                    className="pc-port left"
                    title="连接入口"
                    onMouseUp={(e) => onPortUp(e, n.id)}
                    onMouseDown={(e) => e.stopPropagation()}
                  />
                  <button
                    className="pc-port right"
                    title="拖拽连线到其他节点"
                    onMouseDown={(e) => onPortDown(e, n.id)}
                  />
                  {isSel && n.type !== 'group' && (
                    <>
                      <button
                        className="pc-side-plus left"
                        title="在左侧添加参考节点并连入"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          const refNode = store.addNode({ type: n.type === 'text' ? 'image' : 'text', x: Math.max(40, n.x - 320), y: n.y, width: 260, height: 180 });
                          if (refNode) {
                            store.connect(refNode.id, n.id);
                            setSelectedId(refNode.id);
                            flash('已添加上游参考节点并连线');
                          }
                        }}
                      >
                        <CanvasIcon name="plus" size={14} />
                      </button>
                      <button
                        className="pc-side-plus right"
                        title="在右侧添加下游节点并连出"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          const nextType: NodeType = n.type === 'text' ? 'image' : n.type === 'image' ? 'video' : 'compose';
                          const nextNode = store.addNode({ type: nextType, x: n.x + n.width + 110, y: n.y, width: 300, height: 220 });
                          if (nextNode) {
                            store.connect(n.id, nextNode.id);
                            setSelectedId(nextNode.id);
                            setComposerOpen(true);
                            flash('已创建下游连接节点');
                          }
                        }}
                      >
                        <CanvasIcon name="plus" size={14} />
                      </button>
                    </>
                  )}

                  {/* 节点主体内容 */}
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
                          placeholder="输入分镜台词、人物情绪或提示词…"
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
                        <div className="pc-media-wrap">
                          <img src={mediaUrl} alt="" />
                          {showImageInfo && (
                            <div className="pc-media-info">
                              {String(n.metadata?.actualModel || '图片')} · {String(n.metadata?.resolution || 'HD')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pc-empty-media">
                          <div className="pc-empty-ic"><CanvasIcon name="image" size={21} /></div>
                          <span className="pc-empty-title">{n.status === 'running' ? '正在生成图片…' : '等待图片生成'}</span>
                          <span className="pc-empty-sub">可连接参考图，或在下方输入提示词开始生图</span>
                          <div className="pc-empty-try" onMouseDown={(e) => e.stopPropagation()}>
                            <span className="pc-try-lbl">试试：</span>
                            {[
                              { label: '图生图', ic: 'image', fill: '保留主体结构与光影，重绘为极简商业棚拍质感，柔和漫射光，4K 超清细节' },
                              { label: '图片高清', ic: 'sparkle', fill: '超清画质精修，强化材质纹理与光学通透感，保留原构图不变' },
                              { label: '多机位九宫格', ic: 'layout', fill: '同一主角与场景的 3×3 九宫格多机位分镜表，统一光影与服化道' },
                            ].map((q) => (
                              <button
                                key={q.label}
                                className="pc-try-chip"
                                onClick={() => {
                                  setSelectedId(n.id);
                                  setComposerOpen(true);
                                  setNodePromptDraft(q.fill);
                                  patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: q.fill } }), true);
                                }}
                              >
                                <CanvasIcon name={q.ic} size={11.5} />
                                <span>{q.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    )}

                    {/* 3. 视频节点 */}
                    {n.type === 'video' && (
                      mediaUrl ? (
                        <div className="pc-media-wrap">
                          <video src={mediaUrl} controls playsInline onMouseDown={(e) => e.stopPropagation()} />
                          {showImageInfo && (
                            <div className="pc-media-info">
                              {String(n.metadata?.actualModel || '视频')} · {String(n.metadata?.resolution || '720p')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pc-empty-media">
                          <div className="pc-empty-ic"><CanvasIcon name="video" size={21} /></div>
                          <span className="pc-empty-title">{n.status === 'running' ? '正在生成视频…' : '等待视频生成'}</span>
                          <span className="pc-empty-sub">连接或上传首帧、尾帧、参考图/视频，也可以只输入提示词生成视频。</span>
                          <div className="pc-empty-try" onMouseDown={(e) => e.stopPropagation()}>
                            <span className="pc-try-lbl">尝试：</span>
                            {[
                              { label: '首尾帧', ic: 'layers', fill: '按首帧与尾帧丝滑过渡运镜，自然光影衔接，24fps 电影级稳定画面' },
                              { label: '首帧生视频', ic: 'video', fill: '以首帧图为起始画面，24mm 广角平稳推进，自然动态与细节流动' },
                              { label: '全能参考', ic: 'sparkle', fill: '融合参考角色、场景与镜头运动风格，保持主体高度一致，电影级光影' },
                            ].map((q) => (
                              <button
                                key={q.label}
                                className="pc-try-chip"
                                onClick={() => {
                                  setSelectedId(n.id);
                                  setComposerOpen(true);
                                  setNodePromptDraft(q.fill);
                                  patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: q.fill } }), true);
                                }}
                              >
                                <CanvasIcon name={q.ic} size={11.5} />
                                <span>{q.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    )}

                    {/* 4. 音频节点 */}
                    {n.type === 'audio' && (
                      mediaUrl ? (
                        <div className="pc-audio-wrap" onMouseDown={(e) => e.stopPropagation()}>
                          <div className="pc-audio-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CanvasIcon name="audio" size={13.5} /><span>{String(n.metadata?.filename || n.metadata?.prompt || '音频片段').slice(0, 26)}</span></div>
                          <audio src={mediaUrl} controls style={{ width: '100%', height: 34 }} />
                        </div>
                      ) : (
                        <div className="pc-empty-media compact">
                          <div className="pc-empty-ic sm"><CanvasIcon name="audio" size={16} /></div>
                          <span className="pc-empty-title">{n.status === 'running' ? '正在合成配音…' : '空音频节点'}</span>
                        </div>
                      )
                    )}

                    {/* 5. 生成配置节点（Codex / Figma 高级细节精修） */}
                    {n.type === 'genconfig' && (
                      <div className="pc-gen-card" onMouseDown={(e) => e.stopPropagation()}>
                        <div className="pc-gen-top">
                          <strong>生成配置</strong>
                          <div className="pc-gen-modes">
                            {([
                              ['image', '生图', 'image'],
                              ['text', '文本', 'text'],
                              ['video', '视频', 'video'],
                              ['audio', '音频', 'audio'],
                            ] as const).map(([k, lbl, ic]) => (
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
                          <span>参考图 {inNodes.filter((x) => x.type === 'image').length}</span>
                          <span>参考视频 {inNodes.filter((x) => x.type === 'video').length}</span>
                          <span>参考音频 {inNodes.filter((x) => x.type === 'audio').length}</span>
                          <button className="chip-btn" onClick={() => { setSelectedId(n.id); setComposerOpen(true); }}><CanvasIcon name="sliders" size={11.5} /><span>组装提示词</span></button>
                        </div>

                        <div className="pc-gen-row">
                          <select
                            className="pc-gen-select"
                            value={gen.model}
                            onChange={(e) => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, model: e.target.value } }))}
                          >
                            {modelChoicesFor(gen.type).map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <button className="pc-gen-param-btn" onClick={() => setParamsPopId(paramsPopId === n.id ? null : n.id)}>
                            <CanvasIcon name="sliders" size={11.5} />
                            <span>{gen.resolution || '2K'} · {gen.ratio || '1:1'} · {gen.type === 'video' ? `${gen.seconds || 5}s` : `${gen.count || 1} 张`}</span>
                          </button>
                        </div>

                        {paramsPopId === n.id && (
                          <div className="pc-param-pop-rich" onMouseDown={(e) => e.stopPropagation()}>
                            <div className="ppr-sec">
                              <div className="ppr-lbl">比例</div>
                              <div className="ppr-ratio-grid">
                                {([
                                  ['16:9', 22, 13], ['9:16', 12, 20], ['1:1', 16, 16],
                                  ['4:3', 19, 15], ['3:4', 14, 18], ['21:9', 24, 11], ['自适应', 18, 14],
                                ] as const).map(([rt, rw, rh]) => (
                                  <button
                                    key={rt}
                                    className={`ppr-ratio-card ${(gen.ratio || '1:1') === rt ? 'on' : ''}`}
                                    onClick={() => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, ratio: rt, size: sizeFromRes(gen.resolution || '2K', rt === '自适应' ? '1:1' : rt) } }))}
                                  >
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
                            {gen.type === 'image' ? (
                              <div className="ppr-sec">
                                <div className="ppr-lbl">生成张数</div>
                                <div className="ppr-seg">
                                  {[1, 2, 3, 4].map((c) => (
                                    <button key={c} className={(gen.count || 1) === c ? 'on' : ''} onClick={() => patchNode(n.id, (x) => ({ ...x, generation: { ...gen, count: c } }))}>{c} 张</button>
                                  ))}
                                </div>
                              </div>
                            ) : gen.type === 'video' ? (
                              <div className="ppr-sec">
                                <div className="ppr-lbl">生成音频</div>
                                <div className="ppr-seg">
                                  <button className={composerAudio ? 'on' : ''} onClick={() => setComposerAudio(true)}>开启</button>
                                  <button className={!composerAudio ? 'on' : ''} onClick={() => setComposerAudio(false)}>关闭</button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )}

                        <button
                          className="pc-gen-run"
                          disabled={busyNodeId === n.id}
                          onClick={() => runInlineGenerate(n)}
                        >
                          <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'play'} size={12.5} />
                          <span>{busyNodeId === n.id ? '正在执行生成…' : '开始生成'}</span>
                        </button>
                        {n.status === 'failed' && n.metadata?.error ? (
                          <div className="pc-gen-err">{String(n.metadata.error).slice(0, 72)}</div>
                        ) : null}
                      </div>
                    )}

                    {/* 6. 组节点（虚线框 + 内部计数） */}
                    {n.type === 'group' && (
                      <div className="pc-group-head">
                        <CanvasIcon name="group" size={14} />
                        <span>组</span>
                        <span>· {groupChildrenCount} 个节点</span>
                      </div>
                    )}

                    {/* 7. 合成节点（多视频按连线顺序串接预览 + FFmpeg 导出） */}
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
                              if (composeState.idx + 1 < composeVideos.length) {
                                setComposeState((s) => ({ ...s, idx: s.idx + 1, playing: true }));
                              } else {
                                setComposeState((s) => ({ ...s, playing: false, idx: 0 }));
                              }
                            }}
                            style={{ width: '100%', height: 118, borderRadius: 8, background: '#000', objectFit: 'contain' }}
                          />
                        ) : (
                          <div className="pc-empty-media" style={{ height: 118 }}>
                            <span>把多个「视频」节点连线到此处串接预览</span>
                          </div>
                        )}
                        <div className="pc-compose-foot">
                          <button className="pm-btn sm" onClick={() => setComposeState((s) => ({ ...s, idx: 0, playing: true }))}>▶ 顺播</button>
                          <button className="pm-btn sm amber" disabled={composeState.exporting} onClick={() => exportCompose(n)}>
                            {composeState.exporting ? '合成中…' : '⬇ FFmpeg 导出'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 网页节点 */}
                    {n.type === 'web' && (
                      <div className="pc-empty-media">
                        <a href={n.text || mediaUrl} target="_blank" rel="noreferrer" style={{ color: '#e08a52', fontSize: 12, wordBreak: 'break-all', padding: 10 }}>
                          🔗 {n.text || mediaUrl}
                        </a>
                      </div>
                    )}
                  </div>

                  {/* 节点下方通栏高定提示词工作卡（对齐参考图：配色/风格/分镜预设 + 参考操作行 + 底部参数栏与黑圆↑发送键） */}
                  {isSel && composerOpen && (n.type === 'image' || n.type === 'video' || n.type === 'audio' || n.type === 'genconfig') && (
                    <div
                      className="pc-composer"
                      onMouseDown={(e) => e.stopPropagation()}
                      onWheel={(e) => e.stopPropagation()}
                    >
                      {/* 第 1 行：配色 / 风格 / 分镜预设三栏快选 */}
                      <div className="pc-comp-preset-row">
                        {([
                          ['color', '配色', 'palette'],
                          ['style', '风格', 'image'],
                          ['shot', '分镜预设', 'layout'],
                        ] as const).map(([pk, plbl, pic]) => (
                          <button
                            key={pk}
                            className={`pc-preset-pill ${composerPreset === pk ? 'on' : ''}`}
                            onClick={() => setComposerPreset(composerPreset === pk ? null : pk)}
                          >
                            <CanvasIcon name={pic} size={13} />
                            <span>{plbl}</span>
                            <span className="pc-chev">›</span>
                          </button>
                        ))}
                        <button className="pc-preset-close" title="收起编辑面板" onClick={() => setComposerOpen(false)}>⌃</button>
                      </div>

                      {composerPreset && (
                        <div className="pc-preset-pop">
                          {(composerPreset === 'color'
                            ? ['极简纯白棚拍', '美拉德暖咖', '莫兰迪低饱和', '清冷电影青橙', '高级黑金质感']
                            : composerPreset === 'style'
                              ? ['商业静物摄影', '杂志编辑风', '2D 赛璐璐漫剧', '3D 极简渲染', '建筑实景写实']
                              : ['正面中景主图', '45° 微距特写', '广角空间全景', '9:16 竖屏特写', '多机位九宫格']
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

                      {/* 第 2 行：+上传 / 画布参考 / 提炼提示词 快捷行 */}
                      <div className="pc-comp-tools-row">
                        <button
                          className="pc-tool-mini"
                          onClick={() => {
                            nodeFileTargetRef.current = { nodeId: n.id, accept: n.type === 'video' ? 'video/*,image/*' : n.type === 'audio' ? 'audio/*' : 'image/*' };
                            nodeFileRef.current?.click();
                          }}
                        >
                          <CanvasIcon name="plus" size={12.5} />
                          <span>上传</span>
                        </button>
                        <button
                          className="pc-tool-mini"
                          onClick={() => setMentionOpen((v) => !v)}
                        >
                          <CanvasIcon name="web" size={12.5} />
                          <span>画布参考{inNodes.length ? ` (${inNodes.length})` : ''}</span>
                        </button>
                        <button
                          className="pc-tool-mini"
                          disabled={enhancingPrompt}
                          onClick={async () => {
                            if (!nodePromptDraft.trim()) { flash('请先输入一句简单想法再提炼'); return; }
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
                                flash('已提炼为专业提示词');
                              }
                            } catch {
                              flash('提炼提示词暂不可用');
                            } finally {
                              setEnhancingPrompt(false);
                            }
                          }}
                        >
                          <CanvasIcon name="sparkle" size={12} />
                          <span>{enhancingPrompt ? '提炼中…' : '提炼提示词'}</span>
                        </button>
                        {inNodes.map((rn, idx) => (
                          <span key={rn.id} className="pc-ref-chip">
                            @{NODE_META[rn.type]?.label || rn.type}{idx + 1}
                          </span>
                        ))}
                      </div>

                      <textarea
                        className="pc-comp-textarea"
                        rows={3}
                        placeholder={
                          n.type === 'genconfig'
                            ? '描述想要生成的内容，输入 @ 可引用已连接节点…'
                            : n.type === 'image'
                              ? '描述你想要生成的图片…'
                              : n.type === 'video'
                                ? '描述你想要生成的视频（动作、表情、运镜、情绪）…'
                                : '输入需要配音的台词与情绪要求…'
                        }
                        value={nodePromptDraft}
                        onChange={(e) => {
                          const v = e.target.value;
                          setNodePromptDraft(v);
                          if (v.endsWith('@')) setMentionOpen(true);
                          else if (!v.includes('@')) setMentionOpen(false);
                          if (n.type === 'genconfig') {
                            patchNode(n.id, (x) => ({ ...x, generation: { ...gen, prompt: v } }), true);
                          } else {
                            patchNode(n.id, (x) => ({ ...x, metadata: { ...x.metadata, prompt: v } }), true);
                          }
                        }}
                      />
                      {mentionOpen && inNodes.length > 0 && (
                        <div className="pc-mention-bar">
                          {inNodes.map((rn, i) => (
                            <button
                              key={rn.id}
                              onClick={() => {
                                const tag = `${NODE_META[rn.type]?.label || rn.type}${i + 1} `;
                                setNodePromptDraft((prev) => prev + tag);
                                setMentionOpen(false);
                              }}
                            >
                              @{NODE_META[rn.type]?.label}{i + 1}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* 底部参数与 1:1 向上弹出可视化参数面板 + 纯黑圆形 ↑ 发送键 */}
                      <div className="pc-comp-foot" style={{ position: 'relative' }}>
                        {composerParamPop && n.type !== 'audio' && (
                          <div className="pc-param-pop-rich up" onMouseDown={(e) => e.stopPropagation()}>
                            <div className="ppr-sec">
                              <div className="ppr-lbl">比例</div>
                              <div className="ppr-ratio-grid">
                                {([
                                  ['16:9', 22, 13], ['9:16', 12, 20], ['1:1', 16, 16],
                                  ['4:3', 19, 15], ['3:4', 14, 18], ['21:9', 24, 11], ['自适应', 18, 14],
                                ] as const).map(([rt, rw, rh]) => (
                                  <button
                                    key={rt}
                                    className={`ppr-ratio-card ${composerRatio === rt ? 'on' : ''}`}
                                    onClick={() => {
                                      setComposerRatio(rt);
                                      if (n.type === 'genconfig') patchNode(n.id, (x) => ({ ...x, generation: { ...gen, ratio: rt } }));
                                    }}
                                  >
                                    <span className={`ppr-rbox ${rt === '自适应' ? 'dashed' : ''}`} style={{ width: rw, height: rh }} />
                                    <span>{rt}</span>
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
                                {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video') ? ['480P', '720P', '1080P', '2K'] : ['1K', '2K', '4K']).map((rs) => (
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
                                    <button key={c} className={composerCount === c ? 'on' : ''} onClick={() => setComposerCount(c)}>{c} 张</button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="pc-comp-params">
                          {n.type === 'audio' ? (
                            <span className="pc-comp-model-pill">Edge-TTS</span>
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
                          {n.type !== 'audio' && (
                            <button
                              className={`pc-comp-dark-pill ${composerParamPop ? 'on' : ''}`}
                              onClick={() => setComposerParamPop((v) => !v)}
                            >
                              <CanvasIcon name="video" size={12.5} />
                              <span>
                                {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video'))
                                  ? `${composerRatio} · ${composerSecs}s · ${composerRes.toUpperCase()}`
                                  : `${composerRatio} · ${composerRes.toUpperCase()}`}
                              </span>
                              <span style={{ opacity: 0.7 }}>⌄</span>
                            </button>
                          )}
                          {(n.type === 'video' || (n.type === 'genconfig' && gen.type === 'video')) && (
                            <button
                              className={`pc-comp-audio-btn ${composerAudio ? 'on' : ''}`}
                              title={composerAudio ? '已开启生成音频（点击关闭）' : '已关闭生成音频（点击开启）'}
                              onClick={() => setComposerAudio((v) => !v)}
                            >
                              <CanvasIcon name="audio" size={13} />
                            </button>
                          )}
                        </div>

                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          {n.type !== 'audio' && (
                            <button
                              className="pc-comp-cnt-btn"
                              title="切换生成数量"
                              onClick={() => setComposerCount((c) => (c >= 4 ? 1 : c + 1))}
                            >
                              {composerCount} 个
                            </button>
                          )}
                          <button
                            className="pc-comp-send-circle"
                            title={busyNodeId === n.id ? '生成中…' : `生成${meta.label}`}
                            disabled={busyNodeId === n.id}
                            onClick={() => runInlineGenerate(n)}
                          >
                            <CanvasIcon name={busyNodeId === n.id ? 'sparkle' : 'upload'} size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
        </div>

        {/* ==================== 空画布居中引导舞台（1:1 对齐 AI Fantas，黑白双色适配） ==================== */}
        {project.nodes.length === 0 && (
          <div className="pc-empty-hero" onMouseDown={(e) => e.stopPropagation()}>
            <div className="pc-eh-hint">
              <span>双击画布</span>
              <span className="pc-eh-cursor"><CanvasIcon name="cursor" size={14} /></span>
              <span>创建节点</span>
            </div>
            <div className="pc-eh-cards">
              {[
                { type: 'text' as NodeType, icon: 'edit', label: '撰写原创剧本' },
                { type: 'image' as NodeType, icon: 'image', label: '生成图片' },
                { type: 'video' as NodeType, icon: 'video', label: '生成视频' },
                { type: 'audio' as NodeType, icon: 'audio', label: '生成音频' },
              ].map((card) => (
                <button
                  key={card.label}
                  className="pc-eh-card"
                  onClick={() => {
                    spawnNode(card.type);
                    setComposerOpen(true);
                  }}
                >
                  <span className="pc-eh-ic"><CanvasIcon name={card.icon} size={20} /></span>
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
                        x: 160 + (idx % 3) * 340,
                        y: 120 + Math.floor(idx / 3) * 280,
                        width: t === 'genconfig' ? 350 : 280,
                        height: t === 'genconfig' ? 256 : 200,
                        text: pn.text || pn.prompt || pn.title || '',
                        metadata: { prompt: pn.prompt || pn.text || '' },
                      });
                      if (created) createdIds.push(created.id);
                    });
                    for (let i = 0; i + 1 < createdIds.length; i++) {
                      store.connect(createdIds[i], createdIds[i + 1]);
                    }
                    if (createdIds[0]) setSelectedId(createdIds[0]);
                    setHeroPrompt('');
                    flash(`已为你自动编排 ${createdIds.length} 个创作节点`);
                  } else {
                    const created = store.addNode({ type: 'image', x: 320, y: 180, width: 320, height: 240, metadata: { prompt: text } });
                    if (created) { setSelectedId(created.id); setNodePromptDraft(text); setComposerOpen(true); }
                    setHeroPrompt('');
                  }
                } catch {
                  const created = store.addNode({ type: 'image', x: 320, y: 180, width: 320, height: 240, metadata: { prompt: text } });
                  if (created) { setSelectedId(created.id); setNodePromptDraft(text); setComposerOpen(true); }
                  setHeroPrompt('');
                } finally {
                  setHeroBusy(false);
                }
              }}
            >
              <span className="pc-eh-avatar"><PotatoLogo size={22} /></span>
              <input
                value={heroPrompt}
                onChange={(e) => setHeroPrompt(e.target.value)}
                placeholder="告诉我你的创作诉求，我来帮你做"
              />
              <button type="button" className="pc-eh-plus" title="上传参考素材" onClick={() => fileUploadRef.current?.click()}>
                <CanvasIcon name="plus" size={15} />
              </button>
              <button type="submit" className="pc-eh-send" disabled={heroBusy || !heroPrompt.trim()} title="自动编排画布">
                <CanvasIcon name={heroBusy ? 'sparkle' : 'upload'} size={14.5} />
              </button>
            </form>
          </div>
        )}

        {/* 浮动「选择节点」弹出菜单（完全复刻首张截图） */}
        {pickerPos && (
          <div
            className="pc-picker"
            style={{ left: pickerPos.x, top: pickerPos.y }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="pc-picker-head">
              <span>选择节点</span>
              <button onClick={() => setPickerPos(null)}>✕</button>
            </div>
            <div className="pc-picker-list">
              {PICKER_TYPES.map((t) => {
                const m = NODE_META[t];
                return (
                  <button
                    key={t}
                    className="pc-picker-item"
                    onClick={() => spawnNode(t, undefined, pickerPos.canvasX != null ? { x: pickerPos.canvasX, y: pickerPos.canvasY! } : undefined)}
                  >
                    <span className="pc-picker-ic"><CanvasIcon name={m.icon} size={15} /></span>
                    <span className="pc-picker-text">
                      <strong>{m.label}</strong>
                      {t === 'compose' && <small>{m.subtitle}</small>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ==================== 右侧「许愿池 / Agent」面板 & DeepSeek 侧窗总控 ==================== */}
      <WishPoolDrawer open={agentOpen} onClose={() => setAgentOpen(false)} initialPrompt={agentInput} />
      {autopilotOpen && (
        <DeepSeekAutopilotPanel docked canvasId={project.id} onClose={() => setAutopilotOpen(false)} />
      )}

      {/* ==================== 左侧悬浮竖排工具轨（对齐参考图：纯黑 + 按钮 + 快捷节点/工具） ==================== */}
      <div className="pc-left-rail" style={{ left: leftOffset + 16 }}>
        <button
          className="pc-rail-plus"
          title="添加节点（文本 / 图片 / 视频 / 音频 / 生成配置 / 合成）"
          onClick={() => setPickerPos(pickerPos ? null : { x: 68, y: 180 })}
        >
          <CanvasIcon name="plus" size={16} />
        </button>
        <button
          className={canvasMode === 'select' ? 'on' : ''}
          title={canvasMode === 'pan' ? '当前：抓手移动（点击切换选择）' : '当前：指针选择（点击切换移动）'}
          onClick={() => setCanvasMode((m) => (m === 'pan' ? 'select' : 'pan'))}
        >
          <CanvasIcon name={canvasMode === 'pan' ? 'hand' : 'cursor'} size={15.5} />
        </button>
        <button title="快速新建图片节点" onClick={() => spawnNode('image')}><CanvasIcon name="image" size={15.5} /></button>
        <button title="快速新建视频节点" onClick={() => spawnNode('video')}><CanvasIcon name="video" size={15.5} /></button>
        <button title="快速新建文本节点" onClick={() => spawnNode('text')}><CanvasIcon name="text" size={15.5} /></button>
        <button title="上传本地图片 / 视频 / 音频" onClick={() => fileUploadRef.current?.click()}><CanvasIcon name="upload" size={15.5} /></button>
        <button title="新建生成配置节点" onClick={() => spawnNode('genconfig')}><CanvasIcon name="genconfig" size={15.5} /></button>
        <button title="新建编组" onClick={() => spawnNode('group')}><CanvasIcon name="group" size={15.5} /></button>
      </div>

      {/* ==================== 左下角一体化紧凑控制栏（对齐参考图，清爽极简） ==================== */}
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
        <button title="撤销" onClick={() => store.undo()}><CanvasIcon name="undo" size={14.5} /></button>
        <button title="重做" onClick={() => store.redo()}><CanvasIcon name="redo" size={14.5} /></button>
        <i className="pc-dock-sep" />
        <button title="居中聚焦全部节点" onClick={focusAll}><CanvasIcon name="focus" size={14.5} /></button>
        <button title="自动整理布局" onClick={arrangeLayout}><CanvasIcon name="layout" size={14.5} /></button>
        <button className={appearanceOpen ? 'on' : ''} title="画布外观与网格" onClick={() => setAppearanceOpen((v) => !v)}><CanvasIcon name="palette" size={14.5} /></button>
        <i className="pc-dock-sep" />
        <button title="缩小" onClick={() => store.setViewport({ ...vp, k: Math.max(0.25, +(vp.k - 0.1).toFixed(2)) })}><CanvasIcon name="minus" size={13.5} /></button>
        <button className="pc-zoom-pct-btn" title="点击重置 100%" onClick={() => store.setViewport({ ...vp, k: 1 })}>{Math.round(vp.k * 100)}%</button>
        <button title="放大" onClick={() => store.setViewport({ ...vp, k: Math.min(2.5, +(vp.k + 0.1).toFixed(2)) })}><CanvasIcon name="plus" size={13.5} /></button>
        {selectedId && (
          <>
            <i className="pc-dock-sep" />
            <button className="danger" title="删除选中节点" onClick={() => { store.removeNode(selectedId); setSelectedId(null); }}><CanvasIcon name="trash" size={14.5} /></button>
          </>
        )}
      </div>

      {/* 完整 6 页「配置与用户偏好」弹窗 */}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
