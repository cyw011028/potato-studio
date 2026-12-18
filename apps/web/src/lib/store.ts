/**
 * 状态层：键名与逆向结果一致（infinite-canvas:* ），便于与旧数据互通。
 * 画布采用「操作即入栈」的 undo/redo：每次变更 push 快照（节流）。
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CanvasProject, CanvasNode, CanvasConnection, Asset, PromptSource, Viewport } from '../../../../packages/shared/src/types';

const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------------- 主题 / 语言 ---------------- */
type ThemeState = { theme: 'dark' | 'light'; toggle: () => void; setTheme: (t: 'dark' | 'light') => void };
export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      toggle: () => {
        const t = get().theme === 'dark' ? 'light' : 'dark';
        document.documentElement.classList.toggle('dark', t === 'dark');
        document.documentElement.style.colorScheme = t;
        set({ theme: t });
      },
      setTheme: (t) => {
        document.documentElement.classList.toggle('dark', t === 'dark');
        document.documentElement.style.colorScheme = t;
        set({ theme: t });
      },
    }),
    { name: 'infinite-canvas:theme_store' }
  )
);

type LocaleState = { locale: 'zh' | 'en'; setLocale: (l: 'zh' | 'en') => void };
export const useLocale = create<LocaleState>()(
  persist((set) => ({ locale: 'zh', setLocale: (locale) => set({ locale }) }), { name: 'infinite-canvas:locale' })
);

/* ---------------- 画布 ---------------- */
type CanvasState = {
  projects: CanvasProject[];
  activeId: string | null;
  past: CanvasProject[][];
  future: CanvasProject[][];
  create: (title?: string) => CanvasProject;
  remove: (id: string) => void;
  setActive: (id: string) => void;
  active: () => CanvasProject | undefined;
  patch: (id: string, fn: (p: CanvasProject) => CanvasProject) => void;
  patchSilent: (id: string, fn: (p: CanvasProject) => CanvasProject) => void;
  rename: (id: string, title: string) => void;
  addNode: (node: Partial<CanvasNode> & { type: CanvasNode['type'] }, at?: { x: number; y: number }) => CanvasNode | undefined;
  moveNode: (id: string, x: number, y: number) => void;
  removeNode: (id: string) => void;
  connect: (from: string, to: string, kind?: CanvasConnection['kind']) => void;
  disconnect: (connectionId: string) => void;
  setViewport: (v: Viewport) => void;
  undo: () => void;
  redo: () => void;
};

export const useCanvas = create<CanvasState>()(
  persist(
    (set, get) => ({
      projects: [],
      activeId: null,
      past: [],
      future: [],

      create: (title) => {
        const p: CanvasProject = {
          id: uid(),
          title: title || `画布 ${get().projects.length + 1}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          nodes: [],
          connections: [],
          chatSessions: [],
          activeChatId: null,
          backgroundMode: 'dots',
          showImageInfo: false,
          viewport: { x: 0, y: 0, k: 1 },
        };
        set({ projects: [...get().projects, p], activeId: p.id });
        return p;
      },
      remove: (id) => set({ projects: get().projects.filter((p) => p.id !== id), activeId: get().activeId === id ? null : get().activeId }),
      setActive: (id) => set({ activeId: id }),
      active: () => get().projects.find((p) => p.id === get().activeId),

      patch: (id, fn) => {
        const snapshot = get().projects;
        set({
          past: [...get().past.slice(-30), snapshot],
          future: [],
          projects: snapshot.map((p) => (p.id === id ? { ...fn(p), updatedAt: new Date().toISOString() } : p)),
        });
      },
      patchSilent: (id, fn) => {
        set({
          projects: get().projects.map((p) => (p.id === id ? fn(p) : p)),
        });
      },
      rename: (id, title) => {
        get().patch(id, (p) => ({ ...p, title: title.trim() || p.title }));
      },

      addNode: (node, at) => {
        const active = get().active();
        if (!active) return undefined;
        const sizeMap: Record<string, [number, number]> = {
          text: [280, 180],
          image: [420, 290],
          video: [440, 290],
          audio: [300, 118],
          genconfig: [332, 236],
          group: [560, 380],
          compose: [360, 246],
          web: [340, 220],
          draw: [420, 300],
          compare: [440, 300],
        };
        const [dw, dh] = sizeMap[node.type] || [300, 200];
        const n: CanvasNode = {
          id: uid(),
          x: at?.x ?? 180 + (active.nodes.length % 6) * 44,
          y: at?.y ?? 140 + (active.nodes.length % 6) * 38,
          width: node.width ?? dw,
          height: node.height ?? dh,
          text: node.text ?? '',
          ...(node.type === 'genconfig' && !node.generation
            ? {
                generation: {
                  type: 'image',
                  prompt: '',
                  model: 'muse-image-协议',
                  ratio: '1:1',
                  resolution: '2K',
                  size: '2048x2048',
                  count: 1,
                  seconds: 5,
                },
              }
            : {}),
          ...node,
        } as CanvasNode;
        get().patch(active.id, (p) => ({ ...p, nodes: [...p.nodes, n] }));
        return n;
      },
      moveNode: (id, x, y) => {
        const active = get().active();
        if (!active) return;
        get().patchSilent(active.id, (p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) }));
      },
      removeNode: (id) => {
        const active = get().active();
        if (!active) return;
        get().patch(active.id, (p) => ({
          ...p,
          nodes: p.nodes.filter((n) => n.id !== id),
          connections: p.connections.filter((c) => c.fromNodeId !== id && c.toNodeId !== id),
        }));
      },
      connect: (from, to, kind = 'default') => {
        const active = get().active();
        if (!active || from === to) return;
        if (active.connections.some((c) => c.fromNodeId === from && c.toNodeId === to)) return;
        get().patch(active.id, (p) => ({ ...p, connections: [...p.connections, { id: uid(), fromNodeId: from, toNodeId: to, kind }] }));
      },
      disconnect: (connectionId) => {
        const active = get().active();
        if (!active) return;
        get().patch(active.id, (p) => ({ ...p, connections: p.connections.filter((c) => c.id !== connectionId) }));
      },
      setViewport: (v) => {
        const active = get().active();
        if (!active) return;
        get().patchSilent(active.id, (p) => ({ ...p, viewport: v }));
      },

      undo: () => {
        const { past, projects, future } = get();
        if (!past.length) return;
        const prev = past[past.length - 1];
        set({ projects: prev, past: past.slice(0, -1), future: [projects, ...future].slice(0, 30) });
      },
      redo: () => {
        const { future, projects, past } = get();
        if (!future.length) return;
        const next = future[0];
        set({ projects: next, future: future.slice(1), past: [...past, projects].slice(-30) });
      },
    }),
    {
      name: 'infinite-canvas:canvas_store',
      partialize: (s) => ({ projects: s.projects, activeId: s.activeId }) as any,
    }
  )
);

/* ---------------- 资产 ---------------- */
type AssetState = {
  assets: Asset[];
  add: (a: Omit<Asset, 'id' | 'createdAt'>) => void;
  remove: (id: string) => void;
};
export const useAssets = create<AssetState>()(
  persist(
    (set, get) => ({
      assets: [],
      add: (a) => set({ assets: [{ ...a, id: uid(), createdAt: new Date().toISOString() } as Asset, ...get().assets] }),
      remove: (id) => set({ assets: get().assets.filter((x) => x.id !== id) }),
    }),
    { name: 'infinite-canvas:asset_store' }
  )
);

/* ---------------- AI 配置 ---------------- */
export type Channel = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  apiFormat: 'openai' | 'anthropic' | 'gemini';
  models: { name: string; capability: 'image' | 'video' | 'text' | 'audio' }[];
};

export const DEFAULT_LOCAL_CHANNELS: Channel[] = [
  {
    id: 'muse-local',
    name: 'Muse 本机生成池 · 老接口',
    baseUrl: '/pool-api',
    apiKey: '',
    apiFormat: 'openai',
    models: [
      { name: 'muse-spark', capability: 'text' },
      { name: 'muse-image', capability: 'image' },
      { name: 'muse-image-pro', capability: 'image' },
      { name: 'muse-video', capability: 'video' },
      { name: 'muse-video-fast', capability: 'video' },
      { name: 'muse-video-pro', capability: 'video' },
    ],
  },
  {
    id: 'muse-protocol',
    name: 'Muse 本机新接口 · 协议',
    baseUrl: '/protocol-api',
    apiKey: '',
    apiFormat: 'openai',
    models: [
      { name: 'muse-image-协议', capability: 'image' },
      { name: 'muse-video-协议', capability: 'video' },
    ],
  },
];

export type WebDavConfig = {
  url: string;
  remoteDir: string;
  username: string;
  password: string;
  lastSyncAt?: string;
};

type AiConfigState = {
  channels: Channel[];
  model: string;
  imageModel: string;
  videoModel: string;
  textModel: string;
  audioModel: string;
  imageSize: string;
  canvasImageCount: number;
  videoSeconds: string;
  vquality: string;
  defaultAudioVoice: string;
  defaultAudioFormat: 'mp3' | 'wav' | 'opus';
  defaultAudioSpeed: number;
  regenMode: 'inplace' | 'new';
  autoCenterOnSelect: boolean;
  fallbackOldApi: boolean;
  defaultAudioInstruction: string;
  systemPrompt: string;
  sttProvider: string;
  proxyEnabled: boolean;
  promptPullMinutes: number;
  webdav: WebDavConfig;
  addChannel: (c: Channel) => void;
  removeChannel: (id: string) => void;
  update: (patch: Partial<AiConfigState>) => void;
};
export const useAiConfig = create<AiConfigState>()(
  persist(
    (set, get) => ({
      channels: DEFAULT_LOCAL_CHANNELS,
      model: '',
      imageModel: 'muse-image-协议',
      videoModel: 'muse-video-协议',
      textModel: 'muse-local::muse-spark',
      audioModel: 'edge-tts',
      imageSize: 'auto',
      canvasImageCount: 3,
      videoSeconds: '5',
      vquality: '720p',
      defaultAudioVoice: 'Alloy',
      defaultAudioFormat: 'mp3',
      defaultAudioSpeed: 1,
      regenMode: 'new',
      autoCenterOnSelect: false,
      fallbackOldApi: true,
      defaultAudioInstruction: '',
      systemPrompt: '',
      sttProvider: 'local',
      proxyEnabled: false,
      promptPullMinutes: 30,
      webdav: { url: '', remoteDir: 'infinite-canvas', username: '', password: '' },
      addChannel: (c) => set({ channels: [...get().channels.filter((x) => x.id !== c.id), c] }),
      removeChannel: (id) => set({ channels: get().channels.filter((x) => x.id !== id) }),
      update: (patch) => set(patch as any),
    }),
    { name: 'infinite-canvas:ai_config_store' }
  )
);

/* ---------------- Potato AI 内置提示词频道 ---------------- */
export const BUILTIN_SOURCES: PromptSource[] = [
  { id: 'potato-general', name: 'Potato 精选通用提示词库', url: '/prompts-api/v1/prompts?category=创意趣味', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-poster', name: 'Potato 商业海报与排版库', url: '/prompts-api/v1/prompts?category=海报广告', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-ecom', name: 'Potato 电商商拍与包装库', url: '/prompts-api/v1/prompts?category=电商商品', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-portrait', name: 'Potato 人像与角色设定库', url: '/prompts-api/v1/prompts?category=人像写真', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-manju', name: 'Potato 漫剧分镜与插画库', url: '/prompts-api/v1/prompts?category=插画绘本', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-scene', name: 'Potato 场景建筑与室内库', url: '/prompts-api/v1/prompts?category=场景建筑', homepage: '/prompts', enabled: true, builtIn: true },
  { id: 'potato-photo', name: 'Potato 电影摄影光影库', url: '/prompts-api/v1/prompts?category=摄影风格', homepage: '/prompts', enabled: true, builtIn: true },
];

type PromptSourceState = { sources: PromptSource[]; toggle: (id: string) => void; add: (s: PromptSource) => void; remove: (id: string) => void };
export const usePromptSources = create<PromptSourceState>()(
  persist(
    (set, get) => ({
      sources: BUILTIN_SOURCES,
      toggle: (id) => set({ sources: get().sources.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)) }),
      add: (s) => set({ sources: [...get().sources, s] }),
      remove: (id) => set({ sources: get().sources.filter((s) => s.id !== id) }),
    }),
    { name: 'infinite-canvas:prompt_source_store_v4' }
  )
);
