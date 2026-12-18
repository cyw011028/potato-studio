/**
 * 共享类型：与逆向得到的接口契约一一对应。
 * 来源：MuseCanvas 0.23.7 前端 bundle、各服务路由表、publisher.sqlite3 schema、运行期存储实测。
 */

/* ---------------- 画布 ---------------- */
export type NodeType = 'text' | 'image' | 'video' | 'audio' | 'genconfig' | 'group' | 'compose' | 'web' | 'draw' | 'compare';

export interface Viewport { x: number; y: number; k: number }

export interface CanvasNode {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  width: number;
  height: number;
  z?: number;
  locked?: boolean;
  hidden?: boolean;
  /** 文本节点正文 */
  text?: string;
  /** 图片/视频/音频节点引用的资产 */
  assetId?: string;
  /** 生成配置（配置节点） */
  generation?: GenerationConfig;
  /** 结果节点元数据（Agent 用它核对配音/镜头时长） */
  metadata?: {
    durationMs?: number;
    actualModel?: string;
    actualVoice?: string;
    prompt?: string;
    ratio?: string;
    resolution?: string;
    seconds?: number;
    [k: string]: unknown;
  };
  status?: GenerationState;
}

export interface CanvasConnection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  /** audio 表示声音线（canvas_connect_nodes 的 kind） */
  kind?: 'default' | 'audio';
}

export interface CanvasProject {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  nodes: CanvasNode[];
  connections: CanvasConnection[];
  chatSessions: unknown[];
  activeChatId: string | null;
  /** 实测值：lines */
  backgroundMode: string;
  showImageInfo: boolean;
  viewport: Viewport;
  revision?: number;
}

/* ---------------- 生成 ---------------- */
export type GenerationType = 'image' | 'video' | 'audio' | 'text';
export type GenerationState = 'idle' | 'queued' | 'running' | 'succeeded' | 'failed' | 'canceled';

export interface GenerationConfig {
  type: GenerationType;
  prompt: string;
  model: string;
  channelId?: string;
  size?: string;
  ratio?: string;
  resolution?: string;
  seconds?: number;
  count?: number;
  quality?: string;
  generateAudio?: boolean;
  watermark?: boolean;
  mode?: 'frames' | 'reference';
  referenceNodeIds?: string[];
  /** 音频 */
  voice?: string;
  format?: string;
  speed?: number;
  instructions?: string;
}

export interface GenerationJob {
  id: string;
  type: GenerationType;
  status: GenerationState;
  provider: string;
  model: string;
  prompt: string;
  params: Record<string, unknown>;
  projectId?: string;
  nodeId?: string;
  outputNodeIds?: string[];
  outputs?: { url: string; kind: string; thumbUrl?: string }[];
  error?: string;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
}

/* ---------------- 供应商 ---------------- */
export interface ProviderRequest {
  (opts: {
    method: 'get' | 'post' | 'delete';
    url: string;
    headers?: Record<string, string>;
    data?: unknown;
    responseType?: 'json' | 'blob' | 'text';
  }): Promise<any>;
}

export interface ImageAdapter {
  generateImage(args: {
    prompt: string;
    images: string[];
    params: { size?: string; quality?: string; count?: number; background?: string };
    model: string;
    baseUrl: string;
    apiKey: string;
    request: ProviderRequest;
  }): Promise<string[]>;
}

export interface VideoAdapter {
  generateVideo(args: {
    prompt: string;
    images: string[];
    videos: unknown[];
    audios: unknown[];
    params: {
      mode?: 'frames' | 'reference';
      seconds?: number;
      size?: string;
      resolution?: string;
      generateAudio?: boolean;
      watermark?: boolean;
    };
    model: string;
    baseUrl: string;
    apiKey: string;
    request: ProviderRequest;
    poll: <T>(fn: () => Promise<T | null>, done: (v: T) => unknown, opts: { intervalMs: number; timeoutMs: number }) => Promise<unknown>;
  }): Promise<{ url: string } | Blob>;
}

export interface TextAdapter {
  generateText(args: {
    messages: { role: string; content: string }[];
    model: string;
    baseUrl: string;
    apiKey: string;
    reasoningEffort?: string;
    request: ProviderRequest;
    onDelta: (t: string) => void;
  }): Promise<string>;
}

/* ---------------- 资产 / 提示词 ---------------- */
export type AssetKind = 'image' | 'video' | 'audio' | 'text';

export interface Asset {
  id: string;
  kind: AssetKind;
  title: string;
  url: string;
  thumbUrl?: string;
  bytes?: number;
  seconds?: number;
  hash?: string;
  folder?: string;
  tags?: string[];
  source?: string;
  createdAt: string;
}

export interface PromptItem {
  id: string;
  sourceId: string;
  title: string;
  prompt: string;
  description: string;
  coverUrl: string;
  referenceImageUrls: string[];
  tags: string[];
  author: string;
  sourceUrl: string;
  createdAt: string;
  imageMode: string;
  imageModel: string;
  prompt_zh?: string;
  title_zh?: string;
  category_zh?: string;
}

export interface PromptSource {
  id: string;
  name: string;
  url: string;
  homepage: string;
  enabled: boolean;
  builtIn: boolean;
}

/* ---------------- Agent ---------------- */
export type AgentEngine = 'codex' | 'claude';

export interface AgentEvent {
  type:
    | 'thread.started' | 'thread.closed'
    | 'turn.started' | 'turn.completed'
    | 'item.started' | 'item.updated' | 'item.completed'
    | 'usage.updated' | 'plan.updated'
    | 'mcp.startup' | 'mcp.complete'
    | 'codex.preparing' | 'codex.progress' | 'codex.prepare_failed'
    | 'server.request';
  threadId?: string;
  turnId?: string;
  item?: { id: string; kind: string; text?: string; [k: string]: unknown };
  [k: string]: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

/* ---------------- 发布 ---------------- */
export type PublishState = 'queued' | 'running' | 'submitted' | 'verified' | 'failed' | 'canceled';

export interface PublishTarget {
  platform: string;
  account: string;
  videoAssetId: string;
  title: string;
  desc: string;
  tags: string[];
  coverAssetId?: string;
  useFrameCover?: boolean;
  mode?: 'confirm' | 'direct';
  scheduleAt?: string;
}

export interface PlatformSpec {
  id: string;
  name: string;
  titleMax: number;
  descMax: number;
  supportsCustomCover: boolean;
  supportsSchedule: boolean;
  enabled: boolean;
}

/* ---------------- 授权 ---------------- */
export interface LicenseStatus {
  licensed: boolean;
  plan?: 'trial' | 'pro' | 'team';
  expiresAt?: string;
  deviceId?: string;
  enforce?: boolean;
  features?: Record<string, boolean>;
  reason?: string;
}
