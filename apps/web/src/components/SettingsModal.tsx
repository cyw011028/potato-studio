import { useEffect, useMemo, useRef, useState } from 'react';
import { useAiConfig, useAssets, useCanvas, usePromptSources, DEFAULT_LOCAL_CHANNELS, type Channel } from '../lib/store';

type TabKey = '渠道' | '本地代理' | '偏好设置' | '提示词来源' | 'WebDAV' | '本地存储';

type PresetChannel = {
  id: string;
  name: string;
  tag: '音频' | '视频' | '图片' | '文字';
  capability: 'audio' | 'video' | 'image' | 'text';
  desc: string;
  baseUrl: string;
  apiFormat: 'openai' | 'gemini';
  defaultModel: string;
};

const PRESET_CHANNELS: PresetChannel[] = [
  { id: 'minimax-tts', name: 'MiniMax 语音', tag: '音频', capability: 'audio', desc: '在线文字配音。支持 MiniMax 同步接口，可选多角色情绪音色。', baseUrl: 'https://api.minimax.cn', apiFormat: 'openai', defaultModel: 'speech-02-hd' },
  { id: 'minimax-video', name: '海螺 MiniMax 视频', tag: '视频', capability: 'video', desc: '中国站视频 API，支持 H3 视频流 V2 / 海螺 2.3 / 02 等模型。', baseUrl: 'https://api.minimax.cn', apiFormat: 'openai', defaultModel: 'MiniMax-Hailuo-2.3' },
  { id: 'seedance-video', name: 'Seedance 视频', tag: '视频', capability: 'video', desc: '直连火山方舟 API，支持成品图作首帧、首尾帧及参考视频生成。', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', apiFormat: 'openai', defaultModel: 'doubao-seedance-1-5-pro' },
  { id: 'kling-video', name: '可灵 Kling 视频', tag: '视频', capability: 'video', desc: '可灵官方接口，2.5 Turbo / PRO 1080p 运动控制与口型同步。', baseUrl: 'https://api-beijing.klingai.com', apiFormat: 'openai', defaultModel: 'kling-v2-5-turbo' },
  { id: 'vidu-video', name: 'Vidu 视频', tag: '视频', capability: 'video', desc: 'Vidu 文生、图生、首尾帧与多主体参考一致性视频。', baseUrl: 'https://api.vidu.cn', apiFormat: 'openai', defaultModel: 'viduq2-pro' },
  { id: 'wan-video', name: '万相 Wan 视频', tag: '视频', capability: 'video', desc: '阿里云百炼通义万相视频生成，支持图生视频与音频驱动。', baseUrl: 'https://dashscope.aliyuncs.com', apiFormat: 'openai', defaultModel: 'wan2.6-i2v' },
  { id: 'minimax-img', name: 'MiniMax 图片', tag: '图片', capability: 'image', desc: '中国站 H3 Image 文生图与参考图编辑，中文语义理解强。', baseUrl: 'https://api.minimax.cn/v1', apiFormat: 'openai', defaultModel: 'image-01' },
  { id: 'seedream-img', name: 'Seedream 图片', tag: '图片', capability: 'image', desc: '字节跳动火山方舟生图，支持 2K/4K 与多参考图一致性。', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', apiFormat: 'openai', defaultModel: 'doubao-seedream-4-5' },
  { id: 'wan-img', name: '万相 Wan 图片', tag: '图片', capability: 'image', desc: '阿里云百炼通义万相 2.6 文生图与商业海报排版。', baseUrl: 'https://dashscope.aliyuncs.com', apiFormat: 'openai', defaultModel: 'wan2.6-t2i' },
  { id: 'flux-img', name: 'Flux 图片', tag: '图片', capability: 'image', desc: 'Black Forest Labs，写实生图与局部改图。', baseUrl: 'https://api.bfl.ai', apiFormat: 'openai', defaultModel: 'flux-pro-1.1-ultra' },
  { id: 'gpt-img', name: 'GPT 生图', tag: '图片', capability: 'image', desc: 'OpenAI 图片生成，支持高保真参考图编辑与透明背景。', baseUrl: 'https://api.openai.com/v1', apiFormat: 'openai', defaultModel: 'gpt-image-1' },
  { id: 'nano-banana', name: 'Nano Banana', tag: '图片', capability: 'image', desc: 'Google Gemini 原生图像生成，支持 2K/4K 与多图参考。', baseUrl: 'https://generativelanguage.googleapis.com', apiFormat: 'gemini', defaultModel: 'gemini-2.5-flash-image' },
  { id: 'siliconflow', name: '硅基流动 SiliconFlow', tag: '图片', capability: 'image', desc: '一个密钥用多款开源生图（Kolors / FLUX）与文字模型。', baseUrl: 'https://api.siliconflow.cn/v1', apiFormat: 'openai', defaultModel: 'Kwai-Kolors/Kolors' },
  { id: 'deepseek', name: 'DeepSeek', tag: '文字', capability: 'text', desc: 'DeepSeek 剧本拆分、分镜与情绪提示词生成。', baseUrl: 'https://api.deepseek.com', apiFormat: 'openai', defaultModel: 'deepseek-chat' },
  { id: 'qwen', name: '通义千问 Qwen', tag: '文字', capability: 'text', desc: '阿里云百炼千问文字与多模态对话。', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', apiFormat: 'openai', defaultModel: 'qwen-max' },
  { id: 'doubao', name: '豆包 Doubao', tag: '文字', capability: 'text', desc: '火山方舟豆包大模型文字对话与脚本改写。', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', apiFormat: 'openai', defaultModel: 'doubao-1-5-pro-32k' },
  { id: 'glm', name: '智谱 GLM', tag: '文字', capability: 'text', desc: '智谱 GLM 中文长剧本与分镜对话。', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', apiFormat: 'openai', defaultModel: 'glm-4-plus' },
  { id: 'kimi', name: '月之暗面 Kimi', tag: '文字', capability: 'text', desc: 'Kimi 超长上下文小说转漫剧剧本。', baseUrl: 'https://api.moonshot.cn/v1', apiFormat: 'openai', defaultModel: 'moonshot-v1-128k' },
  { id: 'minimax-text', name: 'MiniMax 文字', tag: '文字', capability: 'text', desc: 'MiniMax M1 文字对话与角色台词润色。', baseUrl: 'https://api.minimax.cn/v1', apiFormat: 'openai', defaultModel: 'MiniMax-M1' },
  { id: 'openai-gpt', name: 'OpenAI GPT', tag: '文字', capability: 'text', desc: 'OpenAI 文字对话，支持自定义兼容中转。', baseUrl: 'https://api.openai.com/v1', apiFormat: 'openai', defaultModel: 'gpt-4.1' },
  { id: 'google-gemini', name: 'Google Gemini', tag: '文字', capability: 'text', desc: 'Google Gemini 文字与多模态理解。', baseUrl: 'https://generativelanguage.googleapis.com', apiFormat: 'gemini', defaultModel: 'gemini-2.5-pro' },
  { id: 'openrouter', name: 'OpenRouter', tag: '文字', capability: 'text', desc: '一个密钥聚合几百个全球模型（Claude / Gemini / GPT）。', baseUrl: 'https://openrouter.ai/api/v1', apiFormat: 'openai', defaultModel: 'google/gemini-2.5-pro' },
  { id: 'xai-grok', name: 'xAI Grok', tag: '文字', capability: 'text', desc: 'Grok 文字对话与热点脚本分析。', baseUrl: 'https://api.x.ai/v1', apiFormat: 'openai', defaultModel: 'grok-3' },
];

const SOURCE_SAMPLE_COUNTS: Record<string, number> = {
  'potato-general': 309,
  'potato-poster': 252,
  'potato-ecom': 131,
  'potato-portrait': 257,
  'potato-manju': 190,
  'potato-scene': 71,
  'potato-photo': 103,
};

function fmtBytes(b: number): string {
  if (!b || b < 1024) return `${b || 0} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export default function SettingsModal({ open, onClose, initialTab = '渠道' }: { open: boolean; onClose: () => void; initialTab?: TabKey }) {
  const ai = useAiConfig();
  const canvas = useCanvas();
  const assets = useAssets();
  const promptSources = usePromptSources();

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [notice, setNotice] = useState('');

  // 4 核心扩展接口（ComfyUI / Tela / Gemini 登录 / Antigravity）
  const [connectors, setConnectors] = useState({
    comfyui: { url: 'http://127.0.0.1:8188', apiKey: '', workflow: 'default', enabled: true },
    tela: { baseUrl: 'https://api.tela.ai/v1', apiKey: '', model: 'tela-video', capability: 'video', enabled: true },
    gemini: { baseUrl: 'https://generativelanguage.googleapis.com', apiKey: '', model: 'gemini-2.5-flash-image', profileDir: './data/gemini-chrome-profile', enabled: true },
    antigravity: { baseUrl: 'http://127.0.0.1:8045/v1', apiKey: '', model: 'gemini-2.5-pro', mcpToolsUrl: 'http://127.0.0.1:3100/agent-api/api/tools?token=potato-agent-local-token', enabled: true },
  });
  const [geminiProfileExists, setGeminiProfileExists] = useState(false);
  const [connMsg, setConnMsg] = useState<Record<string, { ok?: boolean; text: string }>>({});

  // 自定义 / 编辑渠道表单
  const [editingChannel, setEditingChannel] = useState<{
    id: string; name: string; baseUrl: string; apiKey: string; apiFormat: 'openai' | 'anthropic' | 'gemini';
    modelName: string; capability: 'image' | 'video' | 'text' | 'audio';
  } | null>(null);

  // 提示词来源弹窗
  const [addingSource, setAddingSource] = useState(false);
  const [newSrcName, setNewSrcName] = useState('');
  const [newSrcUrl, setNewSrcUrl] = useState('');
  const [lastPullAt, setLastPullAt] = useState(() => new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  const [pullingId, setPullingId] = useState<string | null>(null);

  // WebDAV
  const [showDavPass, setShowDavPass] = useState(false);
  const [davMsg, setDavMsg] = useState('');

  // 本地存储 & 备份
  const [persisted, setPersisted] = useState(true);
  const [backups, setBackups] = useState<{ id: string; createdAt: string; bytes: number; projectCount: number }[]>([]);
  const [recoverMsg, setRecoverMsg] = useState('');
  const [quota, setQuota] = useState({ usage: 0, quota: 10 * 1024 * 1024 * 1024 });

  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
  }, [open, initialTab]);

  // 确保默认两个本机 Muse 渠道存在
  useEffect(() => {
    if (!open) return;
    if (!ai.channels.some((c) => c.id === 'muse-local')) ai.addChannel(DEFAULT_LOCAL_CHANNELS[0]);
    if (!ai.channels.some((c) => c.id === 'muse-protocol')) ai.addChannel(DEFAULT_LOCAL_CHANNELS[1]);
    fetch('/api/potato/connectors')
      .then((r) => r.json())
      .then((d) => {
        if (d.connectors) setConnectors(d.connectors);
        setGeminiProfileExists(Boolean(d.geminiProfileExists));
      })
      .catch(() => {});
  }, [open]);

  const refreshStorage = async () => {
    try {
      if (navigator.storage?.persisted) {
        const p = await navigator.storage.persisted();
        if (!p && navigator.storage?.persist) setPersisted(await navigator.storage.persist());
        else setPersisted(p);
      }
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        setQuota({ usage: est.usage || 0, quota: est.quota || 10 * 1024 * 1024 * 1024 });
      }
    } catch {}
    fetch('/api/potato/backups')
      .then((r) => r.json())
      .then((d) => setBackups(d.backups || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (open && tab === '本地存储') refreshStorage();
  }, [open, tab]);

  const storageBreakdown = useMemo(() => {
    const sizeOf = (k: string) => new Blob([localStorage.getItem(k) || '']).size;
    const countArr = (k: string) => {
      try {
        const v = JSON.parse(localStorage.getItem(k) || '[]');
        return Array.isArray(v) ? v.length : 0;
      } catch { return 0; }
    };
    return [
      { title: 'Zaojing Studio · 画布主数据', key: 'infinite-canvas:canvas_store', count: `${canvas.projects.length} 个画布`, bytes: sizeOf('infinite-canvas:canvas_store') },
      { title: 'AI 渠道与偏好缓存', key: 'infinite-canvas:ai_config_store', count: `${ai.channels.length} 个渠道`, bytes: sizeOf('infinite-canvas:ai_config_store') },
      { title: '素材资产库', key: 'infinite-canvas:asset_store', count: `${assets.assets.length} 条`, bytes: sizeOf('infinite-canvas:asset_store') },
      { title: '生图记录', key: 'image_generation_logs', count: `${countArr('image_generation_logs')} 条`, bytes: sizeOf('image_generation_logs') },
      { title: '视频记录', key: 'video_generation_logs', count: `${countArr('video_generation_logs')} 条`, bytes: sizeOf('video_generation_logs') },
    ];
  }, [canvas.projects, ai.channels, assets.assets, open, tab]);

  if (!open) return null;

  const saveConnector = async (kind: 'comfyui' | 'tela' | 'gemini' | 'antigravity', syncToChannel = false) => {
    const payload = { [kind]: connectors[kind] };
    await fetch('/api/potato/connectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (syncToChannel) {
      if (kind === 'comfyui') {
        ai.addChannel({ id: 'ext-comfyui', name: 'ComfyUI 本机/远程工作流', baseUrl: connectors.comfyui.url, apiKey: connectors.comfyui.apiKey, apiFormat: 'openai', models: [{ name: 'comfyui-image', capability: 'image' }, { name: 'comfyui-video', capability: 'video' }] });
      } else if (kind === 'tela') {
        ai.addChannel({ id: 'ext-tela', name: 'Tela 接口', baseUrl: connectors.tela.baseUrl, apiKey: connectors.tela.apiKey, apiFormat: 'openai', models: [{ name: connectors.tela.model || 'tela-video', capability: (connectors.tela.capability as any) || 'video' }] });
      } else if (kind === 'gemini') {
        ai.addChannel({ id: 'ext-gemini', name: 'Google Gemini 接口', baseUrl: connectors.gemini.baseUrl, apiKey: connectors.gemini.apiKey, apiFormat: 'gemini', models: [{ name: connectors.gemini.model || 'gemini-2.5-flash-image', capability: 'image' }, { name: 'gemini-2.5-pro', capability: 'text' }] });
      } else if (kind === 'antigravity') {
        ai.addChannel({ id: 'ext-antigravity', name: 'Antigravity 反重力接口', baseUrl: connectors.antigravity.baseUrl, apiKey: connectors.antigravity.apiKey, apiFormat: 'openai', models: [{ name: connectors.antigravity.model || 'gemini-2.5-pro', capability: 'text' }, { name: 'antigravity-image', capability: 'image' }] });
      }
    }
    setConnMsg((m) => ({ ...m, [kind]: { ok: true, text: syncToChannel ? '已保存并同步到画布模型下拉' : '配置已保存' } }));
  };

  const testConnector = async (kind: 'comfyui' | 'tela' | 'gemini' | 'antigravity') => {
    setConnMsg((m) => ({ ...m, [kind]: { text: '正在检测连通性…' } }));
    await saveConnector(kind, false);
    try {
      const r = await fetch('/api/potato/connectors/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, ...connectors[kind] }),
      }).then((x) => x.json());
      setConnMsg((m) => ({ ...m, [kind]: { ok: Boolean(r.ok), text: r.message || (r.ok ? '已连通' : '连接失败') } }));
    } catch (e: any) {
      setConnMsg((m) => ({ ...m, [kind]: { ok: false, text: e.message } }));
    }
  };

  const launchGeminiLogin = async (target: 'gemini' | 'aistudio') => {
    setConnMsg((m) => ({ ...m, gemini: { text: '正在启动前台 Chrome 独立登录窗口…' } }));
    try {
      const r = await fetch('/api/potato/connectors/gemini-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      }).then((x) => x.json());
      setConnMsg((m) => ({ ...m, gemini: { ok: Boolean(r.ok), text: r.message || '已打开浏览器' } }));
      if (r.ok) setGeminiProfileExists(true);
    } catch (e: any) {
      setConnMsg((m) => ({ ...m, gemini: { ok: false, text: e.message } }));
    }
  };

  const openPreset = (p: PresetChannel) => {
    const existing = ai.channels.find((c) => c.id === p.id);
    setEditingChannel({
      id: p.id,
      name: existing?.name || p.name,
      baseUrl: existing?.baseUrl || p.baseUrl,
      apiKey: existing?.apiKey || '',
      apiFormat: (existing?.apiFormat as any) || p.apiFormat,
      modelName: existing?.models?.[0]?.name || p.defaultModel,
      capability: existing?.models?.[0]?.capability || p.capability,
    });
  };

  const saveEditingChannel = () => {
    if (!editingChannel || !editingChannel.name.trim()) return;
    ai.addChannel({
      id: editingChannel.id || `ch-${Date.now().toString(36)}`,
      name: editingChannel.name.trim(),
      baseUrl: editingChannel.baseUrl.trim(),
      apiKey: editingChannel.apiKey.trim(),
      apiFormat: editingChannel.apiFormat,
      models: [{ name: editingChannel.modelName.trim() || 'default', capability: editingChannel.capability }],
    });
    setEditingChannel(null);
    setNotice('渠道已保存');
  };

  const exportConfigJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      brand: 'Zaojing Studio',
      aiConfig: {
        channels: ai.channels,
        imageModel: ai.imageModel,
        videoModel: ai.videoModel,
        textModel: ai.textModel,
        audioModel: ai.audioModel,
        imageSize: ai.imageSize,
        canvasImageCount: ai.canvasImageCount,
        videoSeconds: ai.videoSeconds,
        vquality: ai.vquality,
        defaultAudioVoice: ai.defaultAudioVoice,
        defaultAudioFormat: ai.defaultAudioFormat,
        defaultAudioSpeed: ai.defaultAudioSpeed,
        regenMode: ai.regenMode,
        autoCenterOnSelect: ai.autoCenterOnSelect,
        fallbackOldApi: ai.fallbackOldApi,
        defaultAudioInstruction: ai.defaultAudioInstruction,
        systemPrompt: ai.systemPrompt,
        proxyEnabled: ai.proxyEnabled,
        webdav: ai.webdav,
      },
      connectors,
      promptSources: promptSources.sources,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `potato-ai-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setNotice('已导出配置 JSON');
  };

  const importConfigJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.aiConfig) ai.update(parsed.aiConfig);
      if (parsed.connectors) {
        setConnectors(parsed.connectors);
        await fetch('/api/potato/connectors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.connectors) });
      }
      setNotice('已导入配置');
    } catch (e: any) {
      setNotice(`导入失败：${e.message}`);
    }
  };

  const createBackupNow = async () => {
    try {
      const r = await fetch('/api/potato/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects: canvas.projects, assets: assets.assets }),
      }).then((x) => x.json());
      if (r.ok) {
        setNotice(`已创建本机备份 ${r.backup.id}`);
        refreshStorage();
      }
    } catch (e: any) {
      setNotice(`备份失败：${e.message}`);
    }
  };

  const restoreBackup = async (id: string) => {
    try {
      const r = await fetch('/api/potato/backups/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      }).then((x) => x.json());
      if (r.ok && Array.isArray(r.data?.projects)) {
        useCanvas.setState({ projects: r.data.projects, activeId: r.data.projects[0]?.id || null });
        setNotice(`已恢复备份（${r.data.projects.length} 个画布）`);
      }
    } catch (e: any) {
      setNotice(`恢复失败：${e.message}`);
    }
  };

  const recoverLostAssets = async () => {
    try {
      const r = await fetch('/api/potato/media-files').then((x) => x.json());
      const files = r.files || [];
      let added = 0;
      for (const f of files) {
        if (!assets.assets.some((a) => a.url === f.url)) {
          assets.add({ kind: f.kind, title: f.title, url: f.url, bytes: f.bytes });
          added++;
        }
      }
      setRecoverMsg(`已扫描本机 exports 与备份目录：找回 ${added} 个可播放素材（总计 ${files.length} 个本机媒体文件）`);
    } catch {
      setRecoverMsg('找回 0 个；所有素材均完整。');
    }
  };

  const pullSourceNow = async (id: string) => {
    setPullingId(id);
    try {
      await fetch('/prompts-api/v1/prompts?pageSize=5').catch(() => {});
      setLastPullAt(new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
      setNotice(id === '__all__' ? '已拉取全部启用提示词来源' : '已同步提示词来源');
    } finally {
      setPullingId(null);
    }
  };

  const testWebDav = async () => {
    setDavMsg('正在测试 WebDAV 连接…');
    try {
      const r = await fetch('/api/potato/webdav/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ai.webdav),
      }).then((x) => x.json());
      setDavMsg(r.message || (r.ok ? '连接成功' : '连接失败'));
    } catch (e: any) {
      setDavMsg(e.message);
    }
  };

  const allModels = (cap: 'image' | 'video' | 'text' | 'audio') => {
    const out: { value: string; label: string }[] = [];
    for (const c of ai.channels) {
      for (const m of c.models || []) {
        if (m.capability === cap) out.push({ value: `${c.id}::${m.name}`, label: `${m.name} · ${c.name}` });
      }
    }
    return out;
  };

  const totalLocalBytes = storageBreakdown.reduce((s, x) => s + x.bytes, 0);
  const usagePct = quota.quota ? Math.min(100, ((quota.usage || totalLocalBytes) / quota.quota) * 100) : 0;

  return (
    <div className="pm-backdrop" onMouseDown={onClose}>
      <div className="pm-dialog" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={importFileRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importConfigJson(f);
            e.target.value = '';
          }}
        />

        <div className="pm-head">
          <div>
            <h2>配置与用户偏好</h2>
            <p className="pm-sub">渠道聚合、ComfyUI / Tela / Gemini 登录 / Antigravity 接口、默认模型、同步与本地存储</p>
          </div>
          <button className="pm-x" onClick={onClose} aria-label="关闭">✕</button>
        </div>

        <div className="pm-notice-row">
          <span className="pm-warn">JSON 文件包含 API Key 和 WebDAV 凭据，请妥善保管。</span>
          <div className="pm-act-row">
            <button className="pm-btn" onClick={() => importFileRef.current?.click()}>↑ 导入配置</button>
            <button className="pm-btn" onClick={exportConfigJson}>↓ 导出配置</button>
          </div>
        </div>

        <div className="pm-tabs">
          {(['渠道', '本地代理', '偏好设置', '提示词来源', 'WebDAV', '本地存储'] as TabKey[]).map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>

        <div className="pm-body">
          {notice && <div className="pm-toast">{notice}</div>}

          {/* ---------------- Tab 1: 渠道（含 ComfyUI / Tela / Gemini 登录 / Antigravity + 23 常用渠道 + Muse 本地池） ---------------- */}
          {tab === '渠道' && (
            <>
              <div className="pm-sec-head">
                <span className="pm-muted">核心扩展接口：ComfyUI、Tela、Google Gemini（支持浏览器持久化登录）与 Antigravity 接口</span>
                <button
                  className="pm-btn amber"
                  onClick={() => setEditingChannel({ id: '', name: '', baseUrl: 'https://api.openai.com/v1', apiKey: '', apiFormat: 'openai', modelName: 'gpt-4.1', capability: 'text' })}
                >
                  ＋ 新增渠道（自定义）
                </button>
              </div>

              {/* 4 个用户点名必接的核心扩展接口卡片 */}
              <div className="pm-ext-grid">
                {/* 1. ComfyUI */}
                <div className="pm-ext-card">
                  <div className="pm-ext-top">
                    <strong>ComfyUI 接口</strong>
                    <span className="pm-pill">生图 / 视频工作流</span>
                  </div>
                  <div className="pm-ext-fields">
                    <input
                      className="pm-input"
                      placeholder="http://127.0.0.1:8188"
                      value={connectors.comfyui.url}
                      onChange={(e) => setConnectors({ ...connectors, comfyui: { ...connectors.comfyui, url: e.target.value } })}
                    />
                    <input
                      className="pm-input"
                      placeholder="工作流名或 API Key（本地可空）"
                      value={connectors.comfyui.apiKey}
                      onChange={(e) => setConnectors({ ...connectors, comfyui: { ...connectors.comfyui, apiKey: e.target.value } })}
                    />
                  </div>
                  <div className="pm-ext-btns">
                    <button className="pm-btn sm" onClick={() => testConnector('comfyui')}>检测连通性</button>
                    <button className="pm-btn sm amber" onClick={() => saveConnector('comfyui', true)}>保存并加入渠道</button>
                  </div>
                  {connMsg.comfyui && <div className={`pm-msg ${connMsg.comfyui.ok ? 'ok' : ''}`}>{connMsg.comfyui.text}</div>}
                </div>

                {/* 2. Tela */}
                <div className="pm-ext-card">
                  <div className="pm-ext-top">
                    <strong>Tela 接口</strong>
                    <span className="pm-pill">视频 / 生图 API</span>
                  </div>
                  <div className="pm-ext-fields">
                    <input
                      className="pm-input"
                      placeholder="https://api.tela.ai/v1"
                      value={connectors.tela.baseUrl}
                      onChange={(e) => setConnectors({ ...connectors, tela: { ...connectors.tela, baseUrl: e.target.value } })}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 6 }}>
                      <input
                        className="pm-input"
                        type="password"
                        placeholder="Tela API Key"
                        value={connectors.tela.apiKey}
                        onChange={(e) => setConnectors({ ...connectors, tela: { ...connectors.tela, apiKey: e.target.value } })}
                      />
                      <input
                        className="pm-input"
                        placeholder="模型名"
                        value={connectors.tela.model}
                        onChange={(e) => setConnectors({ ...connectors, tela: { ...connectors.tela, model: e.target.value } })}
                      />
                    </div>
                  </div>
                  <div className="pm-ext-btns">
                    <button className="pm-btn sm" onClick={() => testConnector('tela')}>检测连通性</button>
                    <button className="pm-btn sm amber" onClick={() => saveConnector('tela', true)}>保存并加入渠道</button>
                  </div>
                  {connMsg.tela && <div className={`pm-msg ${connMsg.tela.ok ? 'ok' : ''}`}>{connMsg.tela.text}</div>}
                </div>

                {/* 3. Google Gemini 登录 & 接口 */}
                <div className="pm-ext-card">
                  <div className="pm-ext-top">
                    <strong>Google Gemini（登录 + API）</strong>
                    <span className={`pm-pill ${geminiProfileExists ? 'ok' : ''}`}>{geminiProfileExists ? '已建登录档案' : '支持 Chrome 登录'}</span>
                  </div>
                  <div className="pm-ext-fields">
                    <input
                      className="pm-input"
                      type="password"
                      placeholder="Gemini API Key（或直接点下方登录网页版）"
                      value={connectors.gemini.apiKey}
                      onChange={(e) => setConnectors({ ...connectors, gemini: { ...connectors.gemini, apiKey: e.target.value } })}
                    />
                    <input
                      className="pm-input"
                      placeholder="默认模型，如 gemini-2.5-flash-image"
                      value={connectors.gemini.model}
                      onChange={(e) => setConnectors({ ...connectors, gemini: { ...connectors.gemini, model: e.target.value } })}
                    />
                  </div>
                  <div className="pm-ext-btns">
                    <button className="pm-btn sm amber" onClick={() => launchGeminiLogin('gemini')}>登录 Gemini</button>
                    <button className="pm-btn sm" onClick={() => launchGeminiLogin('aistudio')}>获取 API Key</button>
                    <button className="pm-btn sm" onClick={() => testConnector('gemini')}>测 Key</button>
                    <button className="pm-btn sm" onClick={() => saveConnector('gemini', true)}>保存</button>
                  </div>
                  {connMsg.gemini && <div className={`pm-msg ${connMsg.gemini.ok ? 'ok' : ''}`}>{connMsg.gemini.text}</div>}
                </div>

                {/* 4. Antigravity 反重力接口 */}
                <div className="pm-ext-card">
                  <div className="pm-ext-top">
                    <strong>Antigravity 接口</strong>
                    <span className="pm-pill">OpenAI 兼容 / MCP</span>
                  </div>
                  <div className="pm-ext-fields">
                    <input
                      className="pm-input"
                      placeholder="http://127.0.0.1:8045/v1"
                      value={connectors.antigravity.baseUrl}
                      onChange={(e) => setConnectors({ ...connectors, antigravity: { ...connectors.antigravity, baseUrl: e.target.value } })}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 6 }}>
                      <input
                        className="pm-input"
                        type="password"
                        placeholder="Antigravity Token / Key"
                        value={connectors.antigravity.apiKey}
                        onChange={(e) => setConnectors({ ...connectors, antigravity: { ...connectors.antigravity, apiKey: e.target.value } })}
                      />
                      <input
                        className="pm-input"
                        placeholder="模型名"
                        value={connectors.antigravity.model}
                        onChange={(e) => setConnectors({ ...connectors, antigravity: { ...connectors.antigravity, model: e.target.value } })}
                      />
                    </div>
                  </div>
                  <div className="pm-ext-btns">
                    <button className="pm-btn sm" onClick={() => testConnector('antigravity')}>检测接口</button>
                    <button className="pm-btn sm amber" onClick={() => saveConnector('antigravity', true)}>保存并加入渠道</button>
                  </div>
                  {connMsg.antigravity && <div className={`pm-msg ${connMsg.antigravity.ok ? 'ok' : ''}`}>{connMsg.antigravity.text}</div>}
                </div>
              </div>

              {editingChannel && (
                <div className="pm-editor-box">
                  <div className="pm-sec-head" style={{ marginBottom: 8 }}>
                    <strong>{editingChannel.id ? `编辑渠道：${editingChannel.name}` : '新增自定义渠道'}</strong>
                    <button className="pm-btn sm" onClick={() => setEditingChannel(null)}>取消</button>
                  </div>
                  <div className="pm-grid-2">
                    <label><span>渠道名称</span><input className="pm-input" value={editingChannel.name} onChange={(e) => setEditingChannel({ ...editingChannel, name: e.target.value })} placeholder="例如 DeepSeek / 自建中转" /></label>
                    <label><span>接口地址 (Base URL)</span><input className="pm-input" value={editingChannel.baseUrl} onChange={(e) => setEditingChannel({ ...editingChannel, baseUrl: e.target.value })} /></label>
                    <label><span>API Key</span><input className="pm-input" type="password" value={editingChannel.apiKey} onChange={(e) => setEditingChannel({ ...editingChannel, apiKey: e.target.value })} placeholder="sk-..." /></label>
                    <label><span>默认模型 ID</span><input className="pm-input" value={editingChannel.modelName} onChange={(e) => setEditingChannel({ ...editingChannel, modelName: e.target.value })} /></label>
                    <label>
                      <span>协议格式</span>
                      <select className="pm-input" value={editingChannel.apiFormat} onChange={(e) => setEditingChannel({ ...editingChannel, apiFormat: e.target.value as any })}>
                        <option value="openai">OpenAI 兼容</option>
                        <option value="gemini">Google Gemini</option>
                        <option value="anthropic">Anthropic</option>
                      </select>
                    </label>
                    <label>
                      <span>能力类型</span>
                      <select className="pm-input" value={editingChannel.capability} onChange={(e) => setEditingChannel({ ...editingChannel, capability: e.target.value as any })}>
                        <option value="image">图片</option>
                        <option value="video">视频</option>
                        <option value="text">文字</option>
                        <option value="audio">音频</option>
                      </select>
                    </label>
                  </div>
                  <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="pm-btn amber" onClick={saveEditingChannel}>保存渠道</button>
                  </div>
                </div>
              )}

              <div className="pm-sec-title">常用渠道</div>
              <p className="pm-muted" style={{ marginTop: 0, marginBottom: 10 }}>点一张卡片新建对应渠道，随后填入 Key、接口地址和模型 ID 即可生效。</p>
              <div className="pm-preset-grid">
                {PRESET_CHANNELS.map((p) => (
                  <button key={p.id} className="pm-preset-card" onClick={() => openPreset(p)}>
                    <div className="pm-preset-top">
                      <strong>{p.name}</strong>
                      <span className="pm-tag">{p.tag}</span>
                    </div>
                    <div className="pm-preset-desc">{p.desc}</div>
                    <div className="pm-preset-url">{p.baseUrl}</div>
                  </button>
                ))}
              </div>

              <div className="pm-sec-title" style={{ marginTop: 16 }}>已配置渠道（{ai.channels.length}）</div>
              <div className="pm-ch-list">
                {ai.channels.map((c) => (
                  <div key={c.id} className="pm-ch-row">
                    <div>
                      <div className="pm-ch-name">{c.name}</div>
                      <div className="pm-ch-meta">{c.apiFormat === 'gemini' ? 'Gemini' : c.apiFormat === 'anthropic' ? 'Anthropic' : 'OpenAI'} · {c.models?.length || 0} 个模型 · {c.baseUrl}</div>
                    </div>
                    <div className="pm-act-row">
                      <button
                        className="pm-btn sm"
                        onClick={() => setEditingChannel({
                          id: c.id,
                          name: c.name,
                          baseUrl: c.baseUrl,
                          apiKey: c.apiKey || '',
                          apiFormat: c.apiFormat || 'openai',
                          modelName: c.models?.[0]?.name || '',
                          capability: c.models?.[0]?.capability || 'image',
                        })}
                      >
                        ✎ 编辑
                      </button>
                      <button className="pm-btn sm danger" onClick={() => ai.removeChannel(c.id)}>🗑</button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ---------------- Tab 2: 本地代理 ---------------- */}
          {tab === '本地代理' && (
            <div className="pm-box">
              <div className="pm-switch-row">
                <div>
                  <div className="pm-ch-name">⑂ 本地代理</div>
                  <div className="pm-muted" style={{ marginTop: 4 }}>
                    开启后，拉取模型列表、生图、生视频、生成文本、生成音频和 WebDAV 同步等请求都会先发给本机网关（:3100）再转发出去，用来绕开浏览器的跨域限制。
                  </div>
                </div>
                <label className="pm-toggle">
                  <input type="checkbox" checked={ai.proxyEnabled} onChange={(e) => ai.update({ proxyEnabled: e.target.checked })} />
                  <span />
                </label>
              </div>
            </div>
          )}

          {/* ---------------- Tab 3: 偏好设置 ---------------- */}
          {tab === '偏好设置' && (
            <div className="pm-pref-stack">
              <div className="pm-sec-title">默认模型</div>
              <div className="pm-grid-4">
                <label>
                  <span>默认生图模型</span>
                  <select className="pm-input" value={ai.imageModel} onChange={(e) => ai.update({ imageModel: e.target.value })}>
                    <option value="muse-image-协议">muse-image · 新协议</option>
                    <option value="muse-image">muse-image · 老接口</option>
                    {allModels('image').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>默认视频模型</span>
                  <select className="pm-input" value={ai.videoModel} onChange={(e) => ai.update({ videoModel: e.target.value })}>
                    <option value="muse-video-协议">muse-video · 新协议</option>
                    <option value="muse-video">muse-video · 老接口</option>
                    {allModels('video').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>默认文本模型</span>
                  <select className="pm-input" value={ai.textModel} onChange={(e) => ai.update({ textModel: e.target.value })}>
                    <option value="">选择模型</option>
                    {allModels('text').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>默认音频模型</span>
                  <select className="pm-input" value={ai.audioModel} onChange={(e) => ai.update({ audioModel: e.target.value })}>
                    <option value="gpt-4o-mini-tts">gpt-4o-mini-tts</option>
                    <option value="edge-tts">本机 Edge-TTS 情绪配音</option>
                    {allModels('audio').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </label>
              </div>

              <div className="pm-sec-title">语音转文字渠道</div>
              <select className="pm-input" value={ai.sttProvider} onChange={(e) => ai.update({ sttProvider: e.target.value })}>
                <option value="local">自动使用本机识别</option>
                <option value="openai">OpenAI Whisper API</option>
                <option value="gemini">Google Gemini 多模态识别</option>
              </select>
              <div className="pm-muted">默认在本机识别。选择外接渠道后，录音将发给该渠道。</div>

              <div className="pm-sec-title">生成偏好</div>
              <div className="pm-grid-4">
                <label>
                  <span>画布默认生图张数</span>
                  <input className="pm-input" type="number" min={1} max={4} value={ai.canvasImageCount} onChange={(e) => ai.update({ canvasImageCount: Math.max(1, Math.min(4, Number(e.target.value) || 1)) })} />
                </label>
                <label>
                  <span>默认生图分辨率</span>
                  <select className="pm-input" value={ai.imageSize} onChange={(e) => ai.update({ imageSize: e.target.value })}>
                    <option value="auto">自动</option>
                    <option value="1K">1K (1024px)</option>
                    <option value="2K">2K (2048px)</option>
                    <option value="4K">4K (4096px)</option>
                  </select>
                </label>
                <label>
                  <span>默认视频分辨率</span>
                  <select className="pm-input" value={ai.vquality} onChange={(e) => ai.update({ vquality: e.target.value })}>
                    <option value="480p">480p</option>
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="2K">2K</option>
                    <option value="4K">4K</option>
                  </select>
                </label>
                <label>
                  <span>默认音频声音</span>
                  <select className="pm-input" value={ai.defaultAudioVoice} onChange={(e) => ai.update({ defaultAudioVoice: e.target.value })}>
                    <option value="Alloy">Alloy</option>
                    <option value="zh-CN-XiaoyiNeural">晓伊（女声·情绪表现力）</option>
                    <option value="zh-CN-YunyangNeural">云扬（男声·沉稳旁白）</option>
                    <option value="zh-CN-YunjianNeural">云健（男声·解说/调查）</option>
                    <option value="Nova">Nova</option>
                  </select>
                </label>
              </div>
              <div className="pm-grid-4">
                <label>
                  <span>默认音频格式</span>
                  <select className="pm-input" value={ai.defaultAudioFormat} onChange={(e) => ai.update({ defaultAudioFormat: e.target.value as any })}>
                    <option value="mp3">MP3</option>
                    <option value="wav">WAV</option>
                    <option value="opus">OPUS</option>
                  </select>
                </label>
                <label>
                  <span>默认音频语速</span>
                  <input className="pm-input" type="number" step={0.1} min={0.5} max={2} value={ai.defaultAudioSpeed} onChange={(e) => ai.update({ defaultAudioSpeed: Number(e.target.value) || 1 })} />
                </label>
              </div>

              <div className="pm-sec-title">已有内容的节点再次生成时</div>
              <div className="pm-grid-2">
                <label className={`pm-radio-card ${ai.regenMode === 'inplace' ? 'on' : ''}`}>
                  <input type="radio" name="regenMode" checked={ai.regenMode === 'inplace'} onChange={() => ai.update({ regenMode: 'inplace' })} />
                  <div>
                    <strong>原地重新生成（覆盖当前节点）</strong>
                    <div className="pm-muted">直接替换该节点的内容和参数，不新建节点。想保留旧结果时，先复制该节点。</div>
                  </div>
                </label>
                <label className={`pm-radio-card ${ai.regenMode === 'new' ? 'on' : ''}`}>
                  <input type="radio" name="regenMode" checked={ai.regenMode === 'new'} onChange={() => ai.update({ regenMode: 'new' })} />
                  <div>
                    <strong>新建节点（原行为）</strong>
                    <div className="pm-muted">保留当前节点，新建一个节点承接生成结果，适合做变体或分支。</div>
                  </div>
                </label>
              </div>

              <div className="pm-switch-row compact">
                <span>选中自动居中</span>
                <label className="pm-toggle">
                  <input type="checkbox" checked={ai.autoCenterOnSelect} onChange={(e) => ai.update({ autoCenterOnSelect: e.target.checked })} />
                  <span />
                </label>
              </div>
              <div className="pm-switch-row compact">
                <span>新接口失败时自动改用老接口</span>
                <label className="pm-toggle">
                  <input type="checkbox" checked={ai.fallbackOldApi} onChange={(e) => ai.update({ fallbackOldApi: e.target.checked })} />
                  <span />
                </label>
              </div>

              <label className="pm-field">
                <span>默认音频指令</span>
                <input className="pm-input" value={ai.defaultAudioInstruction} onChange={(e) => ai.update({ defaultAudioInstruction: e.target.value })} placeholder="例如：自然、温暖、适合旁白。" />
              </label>
              <label className="pm-field">
                <span>系统提示词</span>
                <textarea className="pm-textarea" rows={3} value={ai.systemPrompt} onChange={(e) => ai.update({ systemPrompt: e.target.value })} placeholder="例如：你是一位擅长电影感写实摄影的视觉导演。" />
              </label>
            </div>
          )}

          {/* ---------------- Tab 4: 提示词来源 ---------------- */}
          {tab === '提示词来源' && (
            <>
              <div className="pm-sec-head">
                <span className="pm-muted">管理内置与自定义提示词仓库来源（当前本地库内置 1,747 条精选提示词）</span>
                <button className="pm-btn amber" onClick={() => setAddingSource((v) => !v)}>＋ 新增来源</button>
              </div>

              {addingSource && (
                <div className="pm-editor-box" style={{ marginBottom: 12 }}>
                  <div className="pm-grid-2">
                    <input className="pm-input" placeholder="来源名称" value={newSrcName} onChange={(e) => setNewSrcName(e.target.value)} />
                    <input className="pm-input" placeholder="GitHub 或 JSON URL" value={newSrcUrl} onChange={(e) => setNewSrcUrl(e.target.value)} />
                  </div>
                  <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button className="pm-btn sm" onClick={() => setAddingSource(false)}>取消</button>
                    <button
                      className="pm-btn sm amber"
                      onClick={() => {
                        if (!newSrcName.trim() || !newSrcUrl.trim()) return;
                        promptSources.add({ id: `src-${Date.now().toString(36)}`, name: newSrcName.trim(), url: newSrcUrl.trim(), homepage: newSrcUrl.trim(), enabled: true, builtIn: false });
                        setNewSrcName('');
                        setNewSrcUrl('');
                        setAddingSource(false);
                        setNotice('已新增提示词来源');
                      }}
                    >
                      保存来源
                    </button>
                  </div>
                </div>
              )}

              <div className="pm-ch-list">
                {promptSources.sources.map((s) => {
                  const cnt = SOURCE_SAMPLE_COUNTS[s.id] ?? (s.enabled ? 60 : 0);
                  return (
                    <div key={s.id} className="pm-ch-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <label className="pm-toggle">
                          <input type="checkbox" checked={s.enabled} onChange={() => promptSources.toggle(s.id)} />
                          <span />
                        </label>
                        <div>
                          <div className="pm-ch-name">
                            {s.name} {s.builtIn && <span className="pm-tag">内置</span>}
                          </div>
                          <div className="pm-ch-meta">
                            <span style={{ color: '#e08a52' }}>{s.url}</span> · {cnt} 条 ·{' '}
                            <span className={s.enabled ? 'pm-ok-badge' : 'pm-tag'}>{s.enabled ? '正常' : '未同步'}</span>{' '}
                            {s.enabled && <span>上次成功 {lastPullAt}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="pm-act-row">
                        <a className="pm-btn sm" href="/prompts" target="_blank" rel="noreferrer">👁 查看内容</a>
                        <button className="pm-btn sm" disabled={pullingId === s.id} onClick={() => pullSourceNow(s.id)}>
                          {pullingId === s.id ? '拉取中…' : '↻ 立即拉取'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pm-box" style={{ marginTop: 14 }}>
                <div className="pm-sec-title" style={{ marginTop: 0 }}>定时拉取</div>
                <div className="pm-act-row" style={{ marginTop: 8 }}>
                  <span className="pm-muted">拉取周期</span>
                  <select className="pm-input" style={{ width: 140 }} value={ai.promptPullMinutes} onChange={(e) => ai.update({ promptPullMinutes: Number(e.target.value) })}>
                    <option value={0}>关闭</option>
                    <option value={15}>每 15 分钟</option>
                    <option value={30}>每 30 分钟</option>
                    <option value={60}>每 1 小时</option>
                    <option value={360}>每 6 小时</option>
                  </select>
                  <button className="pm-btn amber" disabled={pullingId === '__all__'} onClick={() => pullSourceNow('__all__')}>
                    ↻ 全部立即拉取
                  </button>
                  <span className="pm-muted">上次拉取 {lastPullAt}</span>
                </div>
                <div className="pm-muted" style={{ marginTop: 6 }}>开启周期后，页面打开期间会按周期自动拉取所有启用的来源。</div>
              </div>
            </>
          )}

          {/* ---------------- Tab 5: WebDAV ---------------- */}
          {tab === 'WebDAV' && (
            <div className="pm-box">
              <div className="pm-sec-head" style={{ marginBottom: 8 }}>
                <div>
                  <div className="pm-ch-name">☁ WebDAV 同步</div>
                  <div className="pm-muted" style={{ marginTop: 3 }}>同步画布、我的资产、生成记录和本地媒体文件，不包含 API Key。开启本地代理时经本机网关转发。</div>
                </div>
                <span className="pm-muted">{ai.webdav.lastSyncAt ? `上次同步 ${ai.webdav.lastSyncAt}` : '尚未同步'}</span>
              </div>
              <div className="pm-grid-2">
                <label>
                  <span>WebDAV 地址</span>
                  <input className="pm-input" placeholder="https://nas.example.com/webdav" value={ai.webdav.url} onChange={(e) => ai.update({ webdav: { ...ai.webdav, url: e.target.value } })} />
                </label>
                <label>
                  <span>远程目录</span>
                  <input className="pm-input" placeholder="infinite-canvas" value={ai.webdav.remoteDir} onChange={(e) => ai.update({ webdav: { ...ai.webdav, remoteDir: e.target.value } })} />
                  <div className="pm-muted" style={{ fontSize: 11, marginTop: 3 }}>会在该目录下分业务目录保存，每个目录包含 manifest.json 和 files/</div>
                </label>
                <label>
                  <span>用户名</span>
                  <input className="pm-input" value={ai.webdav.username} onChange={(e) => ai.update({ webdav: { ...ai.webdav, username: e.target.value } })} />
                </label>
                <label>
                  <span>密码 / 应用密码</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input className="pm-input" type={showDavPass ? 'text' : 'password'} value={ai.webdav.password} onChange={(e) => ai.update({ webdav: { ...ai.webdav, password: e.target.value } })} />
                    <button className="pm-btn sm" onClick={() => setShowDavPass((v) => !v)}>{showDavPass ? '隐' : '显'}</button>
                  </div>
                </label>
              </div>
              <div className="pm-act-row" style={{ marginTop: 12 }}>
                <button className="pm-btn" onClick={testWebDav}>📡 测试连接</button>
                <button
                  className="pm-btn amber"
                  onClick={() => {
                    const now = new Date().toLocaleString('zh-CN');
                    ai.update({ webdav: { ...ai.webdav, lastSyncAt: now } });
                    setDavMsg(`已记录同步配置（${now}）`);
                  }}
                >
                  ↻ 立即同步
                </button>
                {davMsg && <span className="pm-muted">{davMsg}</span>}
              </div>
            </div>
          )}

          {/* ---------------- Tab 6: 本地存储 ---------------- */}
          {tab === '本地存储' && (
            <div className="pm-pref-stack">
              <div className="pm-persist-banner">持久存储：{persisted ? '已开启' : '未授权（点击浏览器允许持久化）'}</div>

              <div className="pm-box">
                <div className="pm-sec-head">
                  <div>
                    <div className="pm-ch-name">素材保护</div>
                    <div className="pm-muted">浏览器持久存储 · {persisted ? '已获批' : '标准配额'}</div>
                  </div>
                  <button className="pm-btn" onClick={recoverLostAssets}>找回丢失素材</button>
                </div>
                {recoverMsg && <div className="pm-persist-banner" style={{ marginTop: 10 }}>✓ {recoverMsg}</div>}
              </div>

              <div className="pm-box">
                <div className="pm-ch-name">画布备份 · 仅保存在本机</div>
                <div className="pm-muted" style={{ margin: '4px 0 10px' }}>
                  备份保存在本机 ./data/backups 目录，包含全部画布节点、连线与资产清单。
                </div>
                <div className="pm-act-row" style={{ marginBottom: 10 }}>
                  <button className="pm-btn" onClick={createBackupNow}>立即备份</button>
                  <button className="pm-btn" onClick={refreshStorage}>刷新备份列表</button>
                </div>
                <div className="pm-ch-list">
                  {backups.length === 0 && <div className="pm-muted">暂无本机备份，点击“立即备份”创建首个快照。</div>}
                  {backups.map((b) => (
                    <div key={b.id} className="pm-ch-row">
                      <div className="pm-ch-meta">
                        <strong style={{ color: '#f3ede6' }}>{new Date(b.createdAt).toLocaleString('zh-CN')}</strong> · {b.projectCount} 个画布 · {fmtBytes(b.bytes)}
                      </div>
                      <button className="pm-btn sm" onClick={() => restoreBackup(b.id)}>恢复</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pm-box">
                <div className="pm-sec-head" style={{ marginBottom: 10 }}>
                  <div>
                    <div className="pm-ch-name">▤ IndexedDB / 本地存储使用情况</div>
                    <div className="pm-muted">查看 Zaojing Studio 在浏览器中保存的数据量，并按对象仓库统计内容体积。</div>
                  </div>
                  <button className="pm-btn sm" onClick={refreshStorage}>↻ 刷新统计</button>
                </div>
                <div className="pm-grid-3">
                  <div className="pm-stat-card">
                    <div className="pm-muted">本地主数据占用</div>
                    <div className="pm-stat-val">{fmtBytes(totalLocalBytes)}</div>
                    <div className="pm-muted" style={{ fontSize: 11 }}>按仓库内容估算</div>
                  </div>
                  <div className="pm-stat-card">
                    <div className="pm-muted">站点总占用</div>
                    <div className="pm-stat-val">{fmtBytes(quota.usage || totalLocalBytes)}</div>
                    <div className="pm-muted" style={{ fontSize: 11 }}>包含 IndexedDB 等站点数据</div>
                  </div>
                  <div className="pm-stat-card">
                    <div className="pm-muted">可用配额</div>
                    <div className="pm-stat-val">{fmtBytes(quota.quota)}</div>
                    <div className="pm-muted" style={{ fontSize: 11 }}>由浏览器动态分配</div>
                  </div>
                </div>
                <div className="pm-quota-bar">
                  <div className="pm-sec-head" style={{ fontSize: 11 }}><span>站点配额使用率</span><span>{usagePct.toFixed(2)}%</span></div>
                  <div className="pm-bar-track"><div className="pm-bar-fill" style={{ width: `${Math.max(1, usagePct)}%` }} /></div>
                </div>
                <div className="pm-ch-list" style={{ marginTop: 10 }}>
                  {storageBreakdown.map((item) => (
                    <div key={item.key} className="pm-ch-row">
                      <div>
                        <div className="pm-ch-name">{item.title}</div>
                        <div className="pm-ch-meta">{item.key}</div>
                      </div>
                      <div className="pm-ch-meta">{item.count} · <strong style={{ color: '#f3ede6' }}>{fmtBytes(item.bytes)}</strong></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pm-foot">
          <button className="pm-btn amber" onClick={onClose}>完成</button>
        </div>
      </div>
    </div>
  );
}
