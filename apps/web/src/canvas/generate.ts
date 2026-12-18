/**
 * 画布生图/生视频脚本（前端执行层）
 *
 * 作用：把画布上「生成配置节点」变成真正的出图/出片 —— 取参考图（上游连线）→ 解析渠道 →
 *       调生成接口 → 轮询 → 把结果写成画布上的结果节点 → 记账（生成记录/资产）。
 *
 * 逆向依据（app.pretty.js 的 provider 适配器 + 画布生成上下文）：
 *   * OpenAI 兼容：无参考图 POST {base}/images/generations（JSON, response_format=b64_json）
 *                  有参考图 POST {base}/images/edits（multipart, image[] / image）
 *   * 本地池：POST {pool}/v1/images/tasks → 轮询 GET /v1/images/tasks/{id}
 *             视频 POST {pool}/v1/videos → GET /v1/videos/{id}
 *   * 比例映射：'adaptive' | '21:9' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16'
 *   * 首尾帧：mode=frames 时取两个图片节点分别当 first_frame / last_frame
 */
import type { CanvasConnection, CanvasNode, CanvasProject, GenerationConfig } from '../../../../packages/shared/src/types';
import { agentApi, POOL_URL, PROTOCOL_URL, RUNTIME } from '../lib/api';
import { useAiConfig, useAssets } from '../lib/store';

type Channel = { id: string; baseUrl: string; apiKey: string; apiFormat?: string };

const POLL_MS = 1500;
const TIMEOUT_MS = 30 * 60 * 1000;

function normalizeLocalChannel(ch: Channel): Channel {
  const b = String(ch.baseUrl || '');
  if (ch.id === 'muse-protocol' || /^https?:\/\/(127\.0\.0\.1|localhost):(18611|28611)\b/i.test(b)) {
    return { ...ch, baseUrl: PROTOCOL_URL, apiKey: ch.apiKey || RUNTIME.protocolChannel?.apiKey || '' };
  }
  if (ch.id === 'muse-local' || /^https?:\/\/(127\.0\.0\.1|localhost):(18610|28610)\b/i.test(b)) {
    return { ...ch, baseUrl: POOL_URL, apiKey: ch.apiKey || RUNTIME.channel?.apiKey || '' };
  }
  return ch;
}

/** 从 "ch-xxx::model-name" 或纯模型名解析渠道与模型 */
export function resolveChannel(modelRef: string): { channel: Channel; model: string; poolMode: boolean } {
  const { channels } = useAiConfig.getState();
  if (/协议|protocol/i.test(String(modelRef || ''))) {
    const cleanModel = String(modelRef).includes('::') ? String(modelRef).split('::')[1] : String(modelRef);
    return { channel: { id: 'muse-protocol', baseUrl: PROTOCOL_URL, apiKey: RUNTIME.protocolChannel?.apiKey || '' }, model: cleanModel, poolMode: true };
  }
  const [maybeCh, maybeModel] = String(modelRef || '').split('::');
  if (maybeModel) {
    const ch = channels.find((c) => c.id === maybeCh);
    if (ch) return { channel: normalizeLocalChannel(ch as Channel), model: maybeModel, poolMode: /muse-(local|protocol)/.test(ch.id) };
    if (/^muse-(local|protocol)$/.test(maybeCh)) {
      return { channel: { id: maybeCh, baseUrl: maybeCh === 'muse-protocol' ? PROTOCOL_URL : POOL_URL, apiKey: RUNTIME.channel?.apiKey || '' }, model: maybeModel, poolMode: true };
    }
  }
  const first = channels[0];
  if (first) return { channel: normalizeLocalChannel(first as Channel), model: modelRef || first.models[0]?.name, poolMode: /muse-(local|protocol)/.test(first.id) };
  return { channel: { id: 'muse-local', baseUrl: POOL_URL, apiKey: RUNTIME.channel?.apiKey || '' }, model: modelRef || 'muse-image', poolMode: true };
}

/** 收集上游参考图（连线指向本节点的 image 节点，按连线顺序） */
export function collectRefs(project: CanvasProject, nodeId: string, kind: 'default' | 'audio' = 'default'): CanvasNode[] {
  const inbound = project.connections.filter((c) => c.toNodeId === nodeId && (c.kind || 'default') === kind);
  return inbound
    .map((c) => project.nodes.find((n) => n.id === c.fromNodeId))
    .filter((n): n is CanvasNode => !!n && n.type === 'image');
}

const refUrl = (n: CanvasNode) => (n.assetId ? n.assetId : (n.metadata?.url as string) || '');
const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();

export function isValidMediaUrl(u: unknown): boolean {
  if (typeof u !== 'string') return false;
  const s = u.trim();
  if (!s) return false;
  if (/^data:[^;]+;base64,\s*$/i.test(s)) return false;
  if (s.startsWith('data:')) {
    const comma = s.indexOf(',');
    if (comma < 0 || s.length - comma - 1 < 48) return false;
  }
  return /^(https?:\/\/|\/|data:|blob:)/i.test(s);
}

function extractApiError(payload: any, fallback: string): string {
  const msg =
    payload?.detail?.error?.message ||
    payload?.error?.message ||
    (typeof payload?.detail === 'string' ? payload.detail : '') ||
    (typeof payload?.error === 'string' ? payload.error : '') ||
    payload?.message;
  return msg ? String(msg) : fallback;
}

function normalizeMediaUrl(u: string, basePrefix = POOL_URL): string {
  if (/^https?:\/\/(127\.0\.0\.1|localhost):(18611|28611)\//i.test(u)) {
    return u.replace(/^https?:\/\/(127\.0\.0\.1|localhost):(18611|28611)/i, PROTOCOL_URL);
  }
  if (/^https?:\/\/(127\.0\.0\.1|localhost):(18610|28610)\//i.test(u)) {
    return u.replace(/^https?:\/\/(127\.0\.0\.1|localhost):(18610|28610)/i, POOL_URL);
  }
  if (u.startsWith('/v1/')) {
    return `${basePrefix.replace(/\/$/, '')}${u}`;
  }
  return u;
}

function extractPoolUrls(st: any, basePrefix = POOL_URL): string[] {
  const out: string[] = [];
  const walk = (x: any) => {
    if (!x) return;
    if (typeof x === 'string') {
      if (/^(https?:\/\/|\/pool-api\/|\/protocol-api\/|\/v1\/media\/|\/v1\/videos\/|data:)/i.test(x)) {
        const norm = normalizeMediaUrl(x, basePrefix);
        if (isValidMediaUrl(norm)) out.push(norm);
      }
      return;
    }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (typeof x === 'object') {
      if (typeof x.b64_json === 'string' && x.b64_json.trim().length >= 48) {
        out.push(`data:image/png;base64,${x.b64_json.trim()}`);
      }
      for (const k of ['url', 'video_url', 'image_url', 'download_url', 'src']) {
        if (typeof x[k] === 'string' && x[k]) {
          const norm = normalizeMediaUrl(x[k], basePrefix);
          if (isValidMediaUrl(norm)) out.push(norm);
        }
      }
      for (const k of ['outputs', 'data', 'result', 'videos', 'images', 'items']) {
        if (x[k]) walk(x[k]);
      }
    }
  };
  walk(st);
  return Array.from(new Set(out));
}

/* ---------------- 图片 ---------------- */
async function callPoolImage(cfg: GenerationConfig, model: string, refs: string[], channel: Channel): Promise<string[]> {
  const headers: Record<string, string> = channel.apiKey ? { Authorization: `Bearer ${channel.apiKey}` } : {};
  const payload = {
    prompt: cfg.prompt, model, size: cfg.size || '1024x1024', aspect_ratio: cfg.ratio || undefined,
    count: cfg.count || 1, n: cfg.count || 1, reference_images: refs, images: refs,
  };
  // 有参考图且走协议池 (:18611) 时优先调 /v1/images/edits（multipart FormData）
  let created: any = null;
  if (refs.length > 0 && channel.id === 'muse-protocol') {
    try {
      const form = new FormData();
      form.set('prompt', cfg.prompt);
      form.set('model', model);
      form.set('size', cfg.size || '1024x1024');
      if (cfg.ratio) form.set('aspect_ratio', cfg.ratio);
      form.set('n', String(cfg.count || 1));
      for (let i = 0; i < refs.length; i++) {
        form.append('image', await dataUrlToBlob(refs[i]), `ref_${i + 1}.png`);
      }
      const er = await fetch(`${channel.baseUrl}/v1/images/edits`, { method: 'POST', headers, body: form });
      if (er.ok) created = await er.json();
    } catch { /* fallback below */ }
  }
  if (!created) {
    // 协议池 (:18611) 直接走 /v1/images/generations 避免 404 探测；本地池 (:18610) 优先走异步 /v1/images/tasks
    if (channel.id === 'muse-protocol') {
      created = await fetch(`${channel.baseUrl}/v1/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      }).then((r) => r.json());
    } else {
      created = await fetch(`${channel.baseUrl}/v1/images/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
      }).then((r) => (r.ok ? r.json() : { __status: r.status })).catch(() => ({ __status: 500 }));
      if (created?.__status === 404 || created?.__status === 405) {
        created = await fetch(`${channel.baseUrl}/v1/images/generations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(payload),
        }).then((r) => r.json());
      }
    }
  }
  const directUrls = extractPoolUrls(created, channel.baseUrl);
  if (directUrls.length) return directUrls;
  const id = created?.id || created?.task_id;
  if (!id) throw new Error(extractApiError(created, `生图服务未返回有效图片或任务 ID`));
  const t0 = Date.now();
  for (;;) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    if (Date.now() - t0 > TIMEOUT_MS) throw new Error('生成超时（30 分钟）');
    const st = await fetch(`${channel.baseUrl}/v1/images/tasks/${id}`, { headers }).then((r) => r.json());
    const state = st.state || st.status;
    if (state === 'succeeded' || state === 'completed' || state === 'done') {
      const urls = extractPoolUrls(st, channel.baseUrl);
      if (urls.length) return urls;
      throw new Error('任务已完成但未返回图片链接');
    }
    if (state === 'failed' || state === 'error') throw new Error(st.error || '生成失败');
  }
}

async function callOpenAIImage(cfg: GenerationConfig, model: string, refs: string[], channel: Channel): Promise<string[]> {
  const base = channel.baseUrl.replace(/\/$/, '');
  const headers: Record<string, string> = { Authorization: `Bearer ${channel.apiKey}` };
  if (!refs.length) {
    const resp = await fetch(`${base}/images/generations`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, prompt: cfg.prompt, n: cfg.count || 1, size: cfg.size || '1024x1024',
        quality: cfg.quality || 'high', response_format: 'b64_json',
      }),
    });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(extractApiError(d, `生图接口返回 HTTP ${resp.status}`));
    const urls = (d.data || [])
      .map((x: any) => (x.b64_json && x.b64_json.length >= 48 ? `data:image/png;base64,${x.b64_json}` : x.url))
      .filter(isValidMediaUrl);
    if (!urls.length) throw new Error(extractApiError(d, '生图接口未返回有效图片'));
    return urls;
  }
  const form = new FormData();
  form.set('model', model);
  form.set('prompt', cfg.prompt);
  form.set('n', String(cfg.count || 1));
  form.set('size', cfg.size || '1024x1024');
  form.set('response_format', 'b64_json');
  const field = refs.length > 1 ? 'image[]' : 'image';
  for (const u of refs) form.append(field, await dataUrlToBlob(u), 'ref.png');
  const d = await fetch(`${base}/images/edits`, { method: 'POST', headers, body: form }).then((r) => r.json());
  return (d.data || []).map((x: any) => (x.b64_json ? `data:image/png;base64,${x.b64_json}` : x.url)).filter(Boolean);
}

export async function generateImage(cfg: GenerationConfig, refs: string[]): Promise<string[]> {
  const { channel, model, poolMode } = resolveChannel(cfg.model);
  if (!poolMode) return callOpenAIImage(cfg, model, refs, channel);
  try {
    return await callPoolImage(cfg, model, refs, channel);
  } catch (err) {
    if (channel.id === 'muse-protocol' && useAiConfig.getState().fallbackOldApi) {
      return callPoolImage(cfg, 'muse-image', refs, { id: 'muse-local', baseUrl: POOL_URL, apiKey: channel.apiKey });
    }
    throw err;
  }
}

/* ---------------- 视频 ---------------- */
export async function generateVideo(cfg: GenerationConfig, frames: { first?: string; last?: string; refs: string[] }): Promise<string[]> {
  const { channel, model, poolMode } = resolveChannel(cfg.model);
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(channel.apiKey ? { Authorization: `Bearer ${channel.apiKey}` } : {}) };
  if (!poolMode) {
    // 非池渠道：走 OpenAI 兼容 /v1/videos（表单）
    const form = new FormData();
    form.set('model', model);
    form.set('prompt', cfg.prompt);
    form.set('seconds', String(cfg.seconds || 10));
    form.set('size', cfg.size || '1280x720');
    form.set('resolution_name', cfg.resolution || '720p');
    form.set('mode', frames.first ? 'frames' : 'reference');
    if (frames.first) form.append('first_frame', await dataUrlToBlob(frames.first), 'first.png');
    if (frames.last) form.append('last_frame', await dataUrlToBlob(frames.last), 'last.png');
    for (const u of frames.refs) form.append('image[]', await dataUrlToBlob(u), 'ref.png');
    const created = await fetch(`${channel.baseUrl.replace(/\/$/, '')}/videos`, {
      method: 'POST', headers: { Authorization: `Bearer ${channel.apiKey}` }, body: form,
    }).then((r) => r.json());
    const id = created.id;
    if (!id) throw new Error('/v1/videos 未返回 id');
    const t0 = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 3000));
      if (Date.now() - t0 > TIMEOUT_MS) throw new Error('视频超时');
      const st = await fetch(`${channel.baseUrl.replace(/\/$/, '')}/videos/${id}`, { headers: { Authorization: `Bearer ${channel.apiKey}` } }).then((r) => r.json());
      if (st.status === 'failed') throw new Error(st.error?.message || '视频生成失败');
      const u = st.video_url || st.url;
      if (u) return [u];
    }
  }
  const submitPoolVideo = async (targetChannel: Channel, targetModel: string): Promise<string[]> => {
    const created = await fetch(`${targetChannel.baseUrl}/v1/videos`, {
      method: 'POST', headers,
      body: JSON.stringify({
        prompt: cfg.prompt, model: targetModel, seconds: cfg.seconds || 5, duration: cfg.seconds || 5,
        resolution: cfg.resolution || '720p', aspect_ratio: cfg.ratio || undefined,
        mode: frames.first ? 'frames' : 'reference',
        first_frame: frames.first, last_frame: frames.last, images: frames.refs,
      }),
    }).then((r) => r.json());
    const id = created?.id || created?.task_id;
    if (!id) throw new Error(extractApiError(created, `视频服务未返回有效任务 ID`));
    const t0 = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 2500));
      if (Date.now() - t0 > TIMEOUT_MS) throw new Error('视频超时（30 分钟）');
      const st = await fetch(`${targetChannel.baseUrl}/v1/videos/${id}`, { headers }).then((r) => r.json());
      const state = st.state || st.status;
      if (state === 'succeeded' || state === 'completed' || state === 'done') {
        const urls = extractPoolUrls(st, targetChannel.baseUrl);
        if (urls.length) return urls;
        if (targetChannel.id === 'muse-protocol') return [`${targetChannel.baseUrl}/v1/videos/${id}/content`];
        throw new Error('视频任务完成但未返回播放地址');
      }
      if (state === 'failed' || state === 'error') throw new Error(st.error || '视频生成失败');
    }
  };
  try {
    return await submitPoolVideo(channel, model);
  } catch (err) {
    if (channel.id === 'muse-protocol' && useAiConfig.getState().fallbackOldApi) {
      return submitPoolVideo({ id: 'muse-local', baseUrl: POOL_URL, apiKey: channel.apiKey }, 'muse-video');
    }
    throw err;
  }
}

/* ---------------- 画布写入 ---------------- */
const uid = () => Math.random().toString(36).slice(2, 10);

type Store = {
  projects: CanvasProject[];
  patch: (id: string, fn: (p: CanvasProject) => CanvasProject) => void;
};

function logGeneration(entry: Record<string, unknown>) {
  try {
    const key = entry.type === 'video' ? 'video_generation_logs' : 'image_generation_logs';
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    arr.unshift({ ...entry, at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(arr.slice(0, 200)));
  } catch { /* 配额满时忽略 */ }
}

/**
 * 跑一个生成配置节点：
 *   1) 状态置 running
 *   2) 收集参考图（连线）
 *   3) 调接口
 *   4) 结果写成配置节点下方的结果节点（原地模式则覆盖本节点）
 *   5) 记账（生成记录 + 资产）
 */
export async function generateAudio(cfg: GenerationConfig): Promise<string[]> {
  const resp = await fetch('/local-voice/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.model || 'edge-tts',
      input: cfg.prompt,
      voice: cfg.voice || 'zh-CN-XiaoyiNeural',
      speed: cfg.speed || 1,
      response_format: 'mp3',
    }),
  });
  if (!resp.ok) throw new Error(`配音服务返回 ${resp.status}`);
  const blob = await resp.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
  return [dataUrl];
}

export async function runNodeGeneration(store: Store, projectId: string, nodeId: string, opts: { mode?: 'new' | 'inplace' } = {}) {
  const project = store.projects.find((p) => p.id === projectId);
  const node = project?.nodes.find((n) => n.id === nodeId);
  if (!project || !node?.generation) throw new Error('节点没有生成配置');
  const upstreamTexts = project.connections
    .filter((c) => c.toNodeId === nodeId)
    .map((c) => project.nodes.find((x) => x.id === c.fromNodeId))
    .filter((x): x is CanvasNode => !!x && x.type === 'text' && Boolean(x.text?.trim()))
    .map((x) => x.text!.trim());
  const mergedPrompt = [node.generation.prompt?.trim(), ...upstreamTexts].filter(Boolean).join('\n');
  const cfg: GenerationConfig = { ...node.generation, prompt: mergedPrompt || '高质量电影感画面，细节清晰' };
  const mode = opts.mode || 'new';

  store.patch(projectId, (p) => ({
    ...p,
    nodes: p.nodes.map((n) => (n.id === nodeId ? { ...n, status: 'running' } : n)),
  }));

  try {
    let urls: string[] = [];
    if (cfg.type === 'image') {
      const refs = collectRefs(project, nodeId).map(refUrl).filter(Boolean);
      urls = await generateImage(cfg, refs.concat((cfg.referenceNodeIds || []).map((id) => {
        const rn = project.nodes.find((x) => x.id === id);
        return rn ? refUrl(rn) : '';
      }).filter(Boolean)));
    } else if (cfg.type === 'video') {
      const refNodes = collectRefs(project, nodeId);
      const first = refNodes[0] ? refUrl(refNodes[0]) : undefined;
      const last = cfg.mode === 'frames' && refNodes[1] ? refUrl(refNodes[1]) : undefined;
      urls = await generateVideo(cfg, { first, last, refs: refNodes.slice(cfg.mode === 'frames' ? 2 : 0).map(refUrl) });
    } else if (cfg.type === 'audio') {
      urls = await generateAudio(cfg);
    } else if (cfg.type === 'text') {
      const r: any = await agentApi.turn({ text: cfg.prompt, model: cfg.model || undefined, json: true });
      const outText = r?.reply || r?.text || cfg.prompt;
      const txtNode: CanvasNode = {
        id: uid(),
        type: 'text',
        x: node.x + node.width + 80,
        y: node.y,
        width: 300,
        height: 190,
        text: outText,
        metadata: { prompt: cfg.prompt, actualModel: cfg.model || 'agent' },
        status: 'succeeded',
      };
      store.patch(projectId, (p) => ({
        ...p,
        nodes: [...p.nodes.map((n) => (n.id === nodeId ? { ...n, status: 'succeeded' as const } : n)), txtNode],
        connections: [...p.connections, { id: uid(), fromNodeId: nodeId, toNodeId: txtNode.id, kind: 'default' as const }],
        updatedAt: new Date().toISOString(),
      }));
      return [outText];
    } else {
      throw new Error(`暂不支持的生成类型：${cfg.type}`);
    }
    if (!urls.length) throw new Error('没有返回任何结果');

    const results: CanvasNode[] = urls.map((u, i) => ({
      id: uid(),
      type: cfg.type as CanvasNode['type'],
      x: node.x + (mode === 'inplace' ? 0 : node.width + 80),
      y: node.y + i * 240,
      width: cfg.type === 'video' ? 340 : cfg.type === 'audio' ? 290 : 300,
      height: cfg.type === 'video' ? 210 : cfg.type === 'audio' ? 112 : 210,
      assetId: u,
      metadata: {
        url: u, prompt: cfg.prompt, ratio: cfg.ratio || cfg.size,
        resolution: cfg.resolution, seconds: cfg.seconds, actualModel: cfg.model,
      },
      status: 'succeeded',
    }));

    store.patch(projectId, (p) => ({
      ...p,
      nodes: mode === 'inplace'
        ? p.nodes.map((n) => (n.id === nodeId ? { ...n, status: 'succeeded' as const, metadata: { ...n.metadata, url: urls[0] } } : n))
        : [
            ...p.nodes.map((n) => (n.id === nodeId ? { ...n, status: 'succeeded' as const } : n)),
            ...results,
          ],
      connections: mode === 'inplace'
        ? p.connections
        : [...p.connections, ...results.map((r) => ({ id: uid(), fromNodeId: nodeId, toNodeId: r.id, kind: 'default' as const }))],
      updatedAt: new Date().toISOString(),
    }));

    const addAsset = useAssets.getState().add;
    for (const u of urls) addAsset({ kind: cfg.type as any, title: cfg.prompt.slice(0, 24), url: u });
    logGeneration({ nodeId, type: cfg.type, prompt: cfg.prompt, model: cfg.model, urls });

    return urls;
  } catch (e: any) {
    store.patch(projectId, (p) => ({
      ...p,
      nodes: p.nodes.map((n) => (n.id === nodeId ? { ...n, status: 'failed', metadata: { ...n.metadata, error: String(e.message || e) } } : n)),
    }));
    logGeneration({ nodeId, type: cfg.type, prompt: cfg.prompt, error: String(e.message || e) });
    throw e;
  }
}

/** 在原节点重试（不新建节点） */
export async function retryNodeGeneration(store: Store, projectId: string, nodeId: string) {
  const p = store.projects.find((x) => x.id === projectId);
  const n = p?.nodes.find((x) => x.id === nodeId);
  if (!n?.generation) throw new Error('该节点没有可重试的生成配置');
  return runNodeGeneration(store, projectId, nodeId, { mode: 'new' });
}

/** 把选中节点批量跑一遍（工具栏「生成选中」） */
export async function runSelected(store: Store, projectId: string, nodeIds: string[]) {
  const out: { nodeId: string; ok: boolean; error?: string }[] = [];
  for (const id of nodeIds) {
    try {
      await runNodeGeneration(store, projectId, id);
      out.push({ nodeId: id, ok: true });
    } catch (e: any) {
      out.push({ nodeId: id, ok: false, error: String(e.message || e) });
    }
  }
  return out;
}
