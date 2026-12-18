import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { agentApi } from '../lib/api';
import { useAiConfig, useAssets, useCanvas } from '../lib/store';
import { generateAudio, generateImage, generateVideo } from '../canvas/generate';
import PotatoLogo from './PotatoLogo';
import ModelPicker from './ModelPicker';

type WishEngine = 'claude' | 'codex';

type WishMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  notice?: string;
  media?: { kind: 'image' | 'video' | 'audio'; url: string; label: string }[];
};

type QuickProvider = {
  id: string;
  label: string;
  format: 'openai' | 'anthropic' | 'gemini';
  baseUrl: string;
  model: string;
};

type CliEngineStatus = {
  engine: 'claude' | 'codex';
  installed: boolean;
  path: string | null;
  version: string;
  loggedIn: boolean;
  authMode: 'subscription' | 'apikey' | 'none';
  authLabel: string;
  ready: boolean;
  installCmd: string;
  loginCmd: string;
};

const QUICK_APIS: QuickProvider[] = [
  { id: 'local-codex', label: 'Codex 本机会员额度 (CLI)', format: 'openai', baseUrl: 'local-cli://codex', model: 'local-cli::codex' },
  { id: 'local-claude', label: 'Claude 本机会员额度 (CLI)', format: 'anthropic', baseUrl: 'local-cli://claude', model: 'local-cli::claude' },
  { id: 'deepseek', label: 'DeepSeek', format: 'openai', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { id: 'kimi', label: 'Kimi (月之暗面)', format: 'openai', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-128k' },
  { id: 'glm', label: '智谱 GLM', format: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-plus' },
  { id: 'gemini', label: 'Google Gemini', format: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-2.5-pro' },
  { id: 'anthropic', label: 'Anthropic 官方 API', format: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-4-6' },
  { id: 'ollama', label: '本机 Ollama', format: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:14b' },
  { id: 'custom', label: '自定义填写', format: 'openai', baseUrl: '', model: '' },
];

const QUICK_WISHES = [
  { icon: '▸', text: '写一个 30 秒爆款都市反转漫剧分镜剧本（6镜×5秒），带人物表情和台词' },
  { icon: '▸', text: '把这条视频拆段复刻并列出逐镜运镜提示词' },
  { icon: '▸', text: '给这段文字配上情绪化角色配音并给出节奏建议' },
  { icon: '▸', text: '按极简高定棚拍风优化一张护肤精华商业主图提示词' },
];

const SLASH_SKILLS = [
  { cmd: '/漫剧剧本', fill: '帮我写一个 30 秒 9:16 竖屏反转漫剧剧本（6 镜，每镜 5 秒），含角色外貌连戏锁和情绪台词：' },
  { cmd: '/电商主图', fill: '帮我写一段高转化极简杂志风 3:4 电商主图摄影提示词（保留商品原结构与颜色，零文字水印）：' },
  { cmd: '/拆段复刻', fill: '把参考视频拆成 4 个镜头做同款复刻，给出每镜运镜与动作提示词：' },
  { cmd: '/爆款标题', fill: '给这条视频生成小红书、抖音、TikTok、B站四平台差异化标题、封面文案与标签：' },
];

export default function WishPoolDrawer({
  open,
  onClose,
  initialPrompt = '',
}: {
  open: boolean;
  onClose: () => void;
  initialPrompt?: string;
}) {
  const navigate = useNavigate();
  const ai = useAiConfig();
  const canvas = useCanvas();
  const addAsset = useAssets((s) => s.add);
  const [engine, setEngine] = useState<WishEngine>('codex');
  const [view, setView] = useState<'chat' | 'model'>('chat');
  const [genOpen, setGenOpen] = useState(true);
  const [thinking, setThinking] = useState('默认');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [messages, setMessages] = useState<WishMessage[]>([]);
  const [online, setOnline] = useState(true);
  const [museBadge, setMuseBadge] = useState('');
  const [cliMap, setCliMap] = useState<{ claude?: CliEngineStatus; codex?: CliEngineStatus }>({});
  const [cliTip, setCliTip] = useState('');
  const [customCliPath, setCustomCliPath] = useState('');
  const [useSubMode, setUseSubMode] = useState(true);

  // 添加模型表单
  const [apiKey, setApiKey] = useState('');
  const [apiFormat, setApiFormat] = useState<'openai' | 'anthropic' | 'gemini'>('openai');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelName, setModelName] = useState('');
  const [extraModels, setExtraModels] = useState('');
  const [customName, setCustomName] = useState('');
  const [maxTokens, setMaxTokens] = useState('');
  const [modelStatus, setModelStatus] = useState('');

  useEffect(() => {
    if (initialPrompt) setInput((prev) => (prev ? `${prev} ${initialPrompt}` : initialPrompt));
  }, [initialPrompt]);

  const refreshCliStatus = async () => {
    try {
      const r: any = await agentApi.cliStatus();
      if (r?.ok) setCliMap({ claude: r.claude, codex: r.codex });
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!open) return;
    fetch('/agent-api/health')
      .then((r) => setOnline(r.ok))
      .catch(() => setOnline(false));
    refreshCliStatus();
    fetch('/protocol-api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const acc = (d?.accounts || []).find((a: any) => a.logged_in && !a.auth_failed);
        setMuseBadge(acc ? `账号池已连 · ${acc.name}` : '');
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const curCli = cliMap[engine];
  const activeTextModel = ai.textModel || ai.model || `local-cli::${engine}`;
  const isUsingCliSub = useSubMode && (activeTextModel.startsWith('local-cli::') || Boolean(curCli?.ready));

  const resolveUpstream = (ref: string) => {
    if (!ref || /muse-spark|muse-local/i.test(ref)) {
      return { id: 'muse-local', name: 'Muse Spark (本机免费)', baseUrl: '/pool-api/v1', apiKey: '', apiFormat: 'openai', model: 'muse-spark' };
    }
    const [chId, mod] = ref.split('::');
    if (mod) {
      const ch = ai.channels.find((c) => c.id === chId);
      if (ch) {
        return { id: ch.id, name: ch.name, baseUrl: ch.baseUrl, apiKey: ch.apiKey || '', apiFormat: ch.apiFormat || 'openai', model: mod };
      }
    }
    const found = ai.channels.find((c) => (c.models || []).some((m) => m.name === ref));
    if (found) {
      return { id: found.id, name: found.name, baseUrl: found.baseUrl, apiKey: found.apiKey || '', apiFormat: found.apiFormat || 'openai', model: ref };
    }
    return undefined;
  };

  const ensureCanvasProject = () => {
    let cur = canvas.active();
    if (!cur) cur = canvas.create('许愿池创作画布');
    return cur;
  };

  const sendWish = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || busy) return;
    setInput('');
    const uid = Math.random().toString(36).slice(2, 9);
    setMessages((m) => [...m, { id: `u-${uid}`, role: 'user', text }]);
    setBusy(true);
    try {
      const curProj = canvas.active();
      const canvasContext = curProj
        ? {
            projectTitle: curProj.title,
            nodeCount: curProj.nodes.length,
            summary: curProj.nodes.slice(0, 6).map((n) => `${n.type}:${(n.text || n.metadata?.prompt || n.id).toString().slice(0, 20)}`).join('；'),
          }
        : undefined;
      const upstream = resolveUpstream(activeTextModel);
      const runCli = activeTextModel === `local-cli::${engine}` || (useSubMode && Boolean(curCli?.ready) && (!upstream || upstream.id === 'muse-local'));
      const r: any = await agentApi.turn({
        engine,
        text,
        thinking,
        useLocalCli: runCli,
        model: runCli ? `local-cli::${engine}` : (upstream?.model || activeTextModel),
        upstream: runCli ? undefined : upstream,
        canvasContext,
        json: true,
        fallbackMuse: !runCli,
      });
      if (r?.ok === false) throw new Error(r.error || 'Agent 返回异常');
      setMessages((m) => [
        ...m,
        {
          id: `a-${uid}`,
          role: 'assistant',
          text: r?.reply || r?.text || '（已完成，无文本输出）',
          provider: r?.provider || upstream?.name || 'Muse Spark',
          notice: r?.fallbackNotice || '',
        },
      ]);
    } catch (e: any) {
      setMessages((m) => [...m, { id: `e-${uid}`, role: 'assistant', text: `执行提示：${e.message || e}` }]);
    } finally {
      setBusy(false);
    }
  };

  const runMessageAction = async (msgId: string, kind: 'canvas-text' | 'muse-image' | 'muse-video' | 'tts' | 'pipeline', sourceText: string) => {
    const cleanPrompt = sourceText.replace(/[#*`]/g, '').trim().slice(0, 420);
    if (kind === 'canvas-text') {
      ensureCanvasProject();
      canvas.addNode({ type: 'text', text: sourceText });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, notice: '✓ 已写入当前画布文本节点' } : m)));
      return;
    }
    if (kind === 'pipeline') {
      try { sessionStorage.setItem('potato_draft_prompt', sourceText); } catch {}
      onClose();
      navigate('/pipeline');
      return;
    }
    setActionBusy(`${msgId}:${kind}`);
    try {
      if (kind === 'muse-image') {
        const urls = await generateImage(
          { type: 'image', prompt: cleanPrompt, model: ai.imageModel || 'muse-image-协议', ratio: '3:4', size: '1200x1600', count: 1 },
          []
        );
        if (urls[0]) {
          ensureCanvasProject();
          canvas.addNode({ type: 'image', assetId: urls[0], metadata: { url: urls[0], prompt: cleanPrompt, actualModel: ai.imageModel || 'muse-image-协议' }, status: 'succeeded' });
          addAsset({ kind: 'image', title: cleanPrompt.slice(0, 20), url: urls[0] });
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, notice: '✓ Muse 出图完成，已同步到画布与素材库', media: [...(m.media || []), { kind: 'image', url: urls[0], label: 'Muse 实测出图' }] } : m))
          );
        }
      } else if (kind === 'muse-video') {
        const urls = await generateVideo(
          { type: 'video', prompt: cleanPrompt, model: ai.videoModel || 'muse-video-协议', ratio: '9:16', resolution: '720p', seconds: 5 },
          { refs: [] }
        );
        if (urls[0]) {
          ensureCanvasProject();
          canvas.addNode({ type: 'video', assetId: urls[0], metadata: { url: urls[0], prompt: cleanPrompt, actualModel: ai.videoModel || 'muse-video-协议' }, status: 'succeeded' });
          addAsset({ kind: 'video', title: cleanPrompt.slice(0, 20), url: urls[0] });
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, notice: '✓ Muse 出视频完成，已同步到画布与素材库', media: [...(m.media || []), { kind: 'video', url: urls[0], label: 'Muse 实测视频' }] } : m))
          );
        }
      } else if (kind === 'tts') {
        const urls = await generateAudio({
          type: 'audio',
          prompt: cleanPrompt.slice(0, 140),
          model: 'edge-tts',
          voice: 'zh-CN-XiaoyiNeural',
          speed: 1.05,
        });
        if (urls[0]) {
          ensureCanvasProject();
          canvas.addNode({ type: 'audio', assetId: urls[0], metadata: { url: urls[0], prompt: cleanPrompt.slice(0, 80) }, status: 'succeeded' });
          addAsset({ kind: 'audio', title: `配音·${cleanPrompt.slice(0, 14)}`, url: urls[0] });
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, notice: '✓ 本机 Edge-TTS 配音完成，已加入画布', media: [...(m.media || []), { kind: 'audio', url: urls[0], label: '本机情绪配音' }] } : m))
          );
        }
      }
    } catch (e: any) {
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, notice: `执行提示：${e.message || e}` } : m)));
    } finally {
      setActionBusy('');
    }
  };

  const applyQuickApi = (p: QuickProvider) => {
    if (p.id === 'local-codex' || p.id === 'local-claude') {
      const targetEng: WishEngine = p.id === 'local-claude' ? 'claude' : 'codex';
      setEngine(targetEng);
      setUseSubMode(true);
      ai.update({ textModel: `local-cli::${targetEng}`, model: `local-cli::${targetEng}` });
      setModelStatus(`已切换为本机 ${targetEng === 'claude' ? 'Claude Code' : 'OpenAI Codex'} 订阅会员直连 ✓`);
      setTimeout(() => setView('chat'), 350);
      return;
    }
    setUseSubMode(false);
    setApiFormat(p.format);
    setBaseUrl(p.baseUrl);
    setModelName(p.model);
    setCustomName(p.id === 'custom' ? '' : p.label);
    setModelStatus(`已填充 ${p.label} 模板，填入 API Key 即可测试并保存`);
  };

  const triggerCliAction = async (kind: 'login' | 'install') => {
    setCliTip(kind === 'login' ? '正在终端打开官方会员登录窗口…' : '正在终端启动官方 CLI 安装…');
    try {
      const r: any = kind === 'login' ? await agentApi.cliLogin(engine) : await agentApi.cliInstall(engine);
      setCliTip(r?.message || r?.error || '已发送终端命令');
      setTimeout(refreshCliStatus, 1800);
    } catch (e: any) {
      setCliTip(`操作失败：${e?.message || e}`);
    }
  };

  const saveCustomCliPath = async () => {
    try {
      const r: any = await agentApi.cliSelectPath(engine, customCliPath.trim());
      if (r?.ok) {
        setCliTip(`已保存 ${engine} CLI 路径 ✓`);
        refreshCliStatus();
      } else {
        setCliTip(r?.error || '路径保存失败');
      }
    } catch (e: any) {
      setCliTip(e?.message || '路径保存失败');
    }
  };

  const testCustomModel = async () => {
    if (!baseUrl.trim()) { setModelStatus('请先填写接口地址'); return; }
    setModelStatus('正在测试连通性…');
    try {
      const kind = apiFormat === 'gemini' ? 'gemini' : 'antigravity';
      const r = await fetch('/api/potato/connectors/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, baseUrl: baseUrl.trim(), apiKey: apiKey.trim() }),
      }).then((x) => x.json());
      setModelStatus(r.ok ? `验证通过 ✓：${r.message}` : `测试提示：${r.message}`);
    } catch (e: any) {
      setModelStatus(`测试失败：${e.message}`);
    }
  };

  const saveAndUseModel = () => {
    if (!modelName.trim() || !baseUrl.trim()) {
      setModelStatus('请填写接口地址和模型名');
      return;
    }
    const id = `wish-${Date.now().toString(36)}`;
    const names = [modelName.trim(), ...extraModels.split(/[,，]/).map((s) => s.trim()).filter(Boolean)];
    ai.addChannel({
      id,
      name: customName.trim() || modelName.trim(),
      baseUrl: baseUrl.trim(),
      apiKey: apiKey.trim(),
      apiFormat,
      models: names.map((n) => ({ name: n, capability: 'text' })),
    });
    ai.update({ textModel: `${id}::${modelName.trim()}`, model: `${id}::${modelName.trim()}` });
    setModelStatus('已保存并切换为当前模型 ✓');
    setTimeout(() => setView('chat'), 500);
  };

  const openGeminiBrowser = async (target: 'gemini' | 'aistudio') => {
    setModelStatus('正在前台启动 Chrome 登录窗口…');
    try {
      const r = await fetch('/api/potato/connectors/gemini-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      }).then((x) => x.json());
      setModelStatus(r.message || '已打开浏览器');
    } catch (e: any) {
      setModelStatus(e.message);
    }
  };

  const activeNodes = canvas.active()?.nodes || [];

  return (
    <aside className="wp-drawer" onMouseDown={(e) => e.stopPropagation()}>
      {/* 头部 */}
      <div className="wp-head">
        <div className="wp-brand">
          <PotatoLogo size={22} />
          <strong>许愿池</strong>
          <i className={`wp-dot ${online ? 'ok' : ''}`} title={online ? 'Agent 已在线' : 'Agent 离线'} />
          {museBadge && <span className="wp-muse-pill">{museBadge}</span>}
        </div>
        <div className="wp-head-acts">
          <button className="wp-ic" title="清空会话" onClick={() => setMessages([])}>↺</button>
          <button className="wp-new-btn" onClick={() => { setMessages([]); setView('chat'); }}>＋ 许新愿</button>
          <button className="wp-ic" title="关闭" onClick={onClose}>✕</button>
        </div>
      </div>

      {/* Claude / Codex 会员引擎切换 */}
      <div className="wp-eng-tabs">
        <button
          className={engine === 'claude' ? 'on' : ''}
          onClick={() => {
            setEngine('claude');
            if (activeTextModel.startsWith('local-cli::')) ai.update({ textModel: 'local-cli::claude', model: 'local-cli::claude' });
          }}
        >
          ✦ Claude {cliMap.claude?.ready ? '· 会员' : ''}
        </button>
        <button
          className={engine === 'codex' ? 'on' : ''}
          onClick={() => {
            setEngine('codex');
            if (activeTextModel.startsWith('local-cli::')) ai.update({ textModel: 'local-cli::codex', model: 'local-cli::codex' });
          }}
        >
          ◫ Codex {cliMap.codex?.ready ? '· 会员' : ''}
        </button>
      </div>

      {/* 本机 Claude / Codex 会员额度直连状态条 */}
      <div style={{ padding: '7px 12px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 11.5, background: 'var(--card-2)' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: curCli?.ready ? '#15803d' : 'var(--muted)' }}>
          {curCli?.ready
            ? `● ${curCli.authLabel}已就绪`
            : curCli?.installed
              ? `◐ 已装 ${engine} CLI · 待登录会员`
              : curCli?.loggedIn
                ? `◐ 已有 ${curCli.authLabel}凭证 · 缺 ${engine} CLI`
                : `○ 未检测到本机 ${engine === 'claude' ? 'Claude Code' : 'Codex'} CLI`}
        </span>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {!curCli?.installed && (
            <button type="button" onClick={() => triggerCliAction('install')} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--text)', cursor: 'pointer' }}>
              装 CLI
            </button>
          )}
          {curCli?.installed && !curCli?.loggedIn && (
            <button type="button" onClick={() => triggerCliAction('login')} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--cta-bg)', color: 'var(--cta-fg)', cursor: 'pointer' }}>
              登录会员
            </button>
          )}
          <button type="button" title="重新检测本机 CLI 与会员状态" onClick={refreshCliStatus} style={{ fontSize: 11, padding: '2px 6px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--muted)', cursor: 'pointer' }}>
            ↻
          </button>
        </div>
      </div>
      {cliTip && <div style={{ padding: '5px 12px', fontSize: 11, color: '#0284c7', borderBottom: '1px solid var(--line)', background: 'var(--card)' }}>{cliTip}</div>}

      {/* 当前模型条 */}
      <div className="wp-model-bar">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 230 }}>
          ⚙ 模型: <b>{isUsingCliSub ? `${engine === 'claude' ? 'Claude Code' : 'OpenAI Codex'} 本机会员额度` : activeTextModel === 'muse-local::muse-spark' ? 'Muse Spark (本机)' : activeTextModel}</b>
        </span>
        <button onClick={() => setView(view === 'model' ? 'chat' : 'model')}>
          {view === 'model' ? '返回聊天' : '切换 / 添加模型'}
        </button>
      </div>

      {view === 'chat' ? (
        <>
          <div className="wp-body">
            {messages.length === 0 ? (
              <div className="wp-hero">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                  <PotatoLogo size={60} rounded={false} className="wp-hero-img" />
                </div>
                <h3>说出你的愿望，<br />剩下的交给我。</h3>
                <p>写剧本 → 出图 → 出视频 → 配音 → 合成，全自动一条龙；每一步都能直接落到画布上改。</p>
                <div className="wp-quick-list">
                  {QUICK_WISHES.map((q) => (
                    <button key={q.text} className="wp-quick-item" onClick={() => sendWish(q.text)}>
                      <span>{q.icon} {q.text}</span>
                      <span>›</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="wp-msg-list">
                {messages.map((m) => (
                  <div key={m.id} className={`wp-msg ${m.role}`}>
                    {m.role === 'assistant' && m.provider && (
                      <div className="wp-msg-meta">✦ {m.provider}</div>
                    )}
                    <div>{m.text}</div>
                    {m.notice && <div className="wp-msg-notice">{m.notice}</div>}
                    {m.media && m.media.length > 0 && (
                      <div className="wp-media-stack">
                        {m.media.map((md, i) => (
                          <div key={i} className="wp-media-card">
                            <div className="wp-media-lbl">{md.label}</div>
                            {md.kind === 'image' && <img src={md.url} alt={md.label} style={{ width: '100%', borderRadius: 8, display: 'block' }} />}
                            {md.kind === 'video' && <video src={md.url} controls playsInline style={{ width: '100%', borderRadius: 8, display: 'block' }} />}
                            {md.kind === 'audio' && <audio src={md.url} controls style={{ width: '100%' }} />}
                          </div>
                        ))}
                      </div>
                    )}
                    {m.role === 'assistant' && (
                      <div className="wp-msg-acts">
                        <button onClick={() => runMessageAction(m.id, 'canvas-text', m.text)}>＋ 写入画布</button>
                        <button disabled={Boolean(actionBusy)} onClick={() => runMessageAction(m.id, 'muse-image', m.text)}>
                          {actionBusy === `${m.id}:muse-image` ? '出图中…' : '🖼 Muse 出图'}
                        </button>
                        <button disabled={Boolean(actionBusy)} onClick={() => runMessageAction(m.id, 'muse-video', m.text)}>
                          {actionBusy === `${m.id}:muse-video` ? '出视频中…' : '🎬 Muse 出视频'}
                        </button>
                        <button disabled={Boolean(actionBusy)} onClick={() => runMessageAction(m.id, 'tts', m.text)}>
                          {actionBusy === `${m.id}:tts` ? '配音中…' : '🎙 情绪配音'}
                        </button>
                        <button onClick={() => runMessageAction(m.id, 'pipeline', m.text)}>⚡ 漫剧工厂</button>
                      </div>
                    )}
                  </div>
                ))}
                {busy && <div className="wp-thinking">◉ 正在调用 {activeTextModel.includes('muse') ? '本机 Muse Spark' : activeTextModel} 分析并编排任务…</div>}
              </div>
            )}
          </div>

          {/* 生成接口配置折叠区（带品牌图标全模型选择器） */}
          <div className="wp-gen-bar">
            <button className="wp-gen-toggle" onClick={() => setGenOpen((v) => !v)}>
              <span>生成接口（全模型直连）</span>
              <span>{genOpen ? '收起 ⌃' : '展开 ⌄'}</span>
            </button>
            {genOpen && (
              <div className="wp-gen-grid">
                <label>
                  <span>🎬 视频</span>
                  <ModelPicker kind="video" value={ai.videoModel} onChange={(v) => ai.update({ videoModel: v })} compact dark />
                </label>
                <label>
                  <span>🖼 图片</span>
                  <ModelPicker kind="image" value={ai.imageModel} onChange={(v) => ai.update({ imageModel: v })} compact dark />
                </label>
                <label>
                  <span>♪ 配音</span>
                  <ModelPicker kind="audio" value={ai.audioModel} onChange={(v) => ai.update({ audioModel: v })} compact dark />
                </label>
                <label>
                  <span>T 文本</span>
                  <ModelPicker kind="text" value={ai.textModel || 'muse-local::muse-spark'} onChange={(v) => ai.update({ textModel: v, model: v })} compact dark />
                </label>
              </div>
            )}
          </div>

          {/* 底部输入栏（支持 / 技能快捷填充 & @ 画布节点引用） */}
          <div className="wp-input-box">
            {input.startsWith('/') && (
              <div className="wp-slash-bar">
                {SLASH_SKILLS.map((s) => (
                  <button key={s.cmd} onClick={() => setInput(s.fill)}>{s.cmd}</button>
                ))}
              </div>
            )}
            {input.includes('@') && activeNodes.length > 0 && (
              <div className="wp-slash-bar">
                {activeNodes.slice(0, 5).map((n) => (
                  <button key={n.id} onClick={() => setInput((prev) => `${prev}[@${n.type}:${(n.text || n.id).slice(0, 12)}] `)}>
                    @{n.type}:{(n.text || n.id).slice(0, 10)}
                  </button>
                ))}
              </div>
            )}
            <textarea
              rows={3}
              placeholder={engine === 'claude' ? '跟 Claude 说要做什么（Enter 发送，Shift+Enter 换行）' : '询问 Codex，输入 / 使用技能，@ 引用画布素材'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendWish();
                }
              }}
            />
            <div className="wp-input-foot">
              <div className="wp-input-tools">
                <button onClick={() => setView('model')}>模型 ⌄</button>
                <button title="插入快捷技能" onClick={() => setInput((p) => (p.startsWith('/') ? p : `/${p}`))}>/ 技能</button>
                <select value={thinking} onChange={(e) => setThinking(e.target.value)}>
                  <option value="默认">思考 · 默认</option>
                  <option value="深度">思考 · 深度</option>
                  <option value="极速">思考 · 极速</option>
                </select>
              </div>
              <button className="wp-send" disabled={busy || !input.trim()} onClick={() => sendWish()}>↑</button>
            </div>
          </div>
        </>
      ) : (
        <div className="wp-body wp-model-view">
          <div className="wp-sec-card">
            <div className="wp-sec-head">
              <strong>→] 已有 Claude / Codex 会员？直接调用本机订阅额度（免 API 计费）</strong>
            </div>
            <p className="wp-muted">
              通过本机官方 CLI（<code>claude</code> / <code>codex</code>）直接复用你的 Claude Pro/Max 或 ChatGPT Plus/Pro 订阅会员 OAuth 登录态，执行时自动剥离 API Key 环境变量避免误扣 API 余额。
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              <button className="pm-btn amber" style={{ justifyContent: 'center' }} onClick={() => applyQuickApi(QUICK_APIS[0])}>
                ◫ 启用本机 OpenAI Codex 会员额度 {cliMap.codex?.ready ? '(已就绪 ✓)' : cliMap.codex?.loggedIn ? '(已登录 · 待装 CLI)' : '(待配置)'}
              </button>
              <button className="pm-btn amber" style={{ justifyContent: 'center' }} onClick={() => applyQuickApi(QUICK_APIS[1])}>
                ✦ 启用本机 Claude Code 会员额度 {cliMap.claude?.ready ? '(已就绪 ✓)' : cliMap.claude?.loggedIn ? '(已登录 · 待装 CLI)' : '(待配置)'}
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="pm-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => triggerCliAction('install')}>
                  一键安装 {engine === 'claude' ? 'Claude' : 'Codex'} CLI
                </button>
                <button className="pm-btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => triggerCliAction('login')}>
                  终端登录 {engine === 'claude' ? 'Claude' : 'Codex'} 会员
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="pm-input"
                  style={{ flex: 1 }}
                  placeholder={`手动指定 ${engine}.exe / ${engine} 路径（选填）`}
                  value={customCliPath}
                  onChange={(e) => setCustomCliPath(e.target.value)}
                />
                <button className="pm-btn" onClick={saveCustomCliPath}>保存路径</button>
              </div>
              <button className="pm-btn" style={{ justifyContent: 'center' }} onClick={() => openGeminiBrowser('gemini')}>
                登录 Google Gemini（独立浏览器持久态）
              </button>
            </div>
          </div>

          <div className="wp-sec-card">
            <strong>常用 API，一键填好</strong>
            <p className="wp-muted">点一个，下面「添加模型」会自动填好地址和模型名，只填 Key 即可。</p>
            <div className="wp-chip-wrap">
              {QUICK_APIS.map((q) => (
                <button key={q.id} className="pm-btn sm" onClick={() => applyQuickApi(q)}>{q.label}</button>
              ))}
            </div>
          </div>

          <div className="wp-sec-card">
            <strong>＋ 添加模型（其他服务商自己填）</strong>
            <p className="wp-muted">1. 选择接口格式，填接口地址、API Key 和模型名。2. 点「测试」后再「保存并使用」。</p>
            <div className="wp-form">
              <input className="pm-input" type="password" placeholder="API Key" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
              <select className="pm-input" value={apiFormat} onChange={(e) => setApiFormat(e.target.value as any)}>
                <option value="openai">OpenAI 兼容（DeepSeek / Kimi / GLM / Antigravity / Tela）</option>
                <option value="anthropic">Anthropic 兼容（Claude）</option>
                <option value="gemini">Google Gemini</option>
              </select>
              <input className="pm-input" placeholder="接口地址（按服务商文档填写）" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
              <input className="pm-input" placeholder="模型名（如 deepseek-chat / gemini-2.5-pro）" value={modelName} onChange={(e) => setModelName(e.target.value)} />
              <input className="pm-input" placeholder="其他可选型号（用逗号分开）" value={extraModels} onChange={(e) => setExtraModels(e.target.value)} />
              <input className="pm-input" placeholder="名字（选填，方便自己认）" value={customName} onChange={(e) => setCustomName(e.target.value)} />
              <input className="pm-input" placeholder="最大上下文 tokens（选填）" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} />
              {modelStatus && <div className="pm-msg ok">{modelStatus}</div>}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="pm-btn" onClick={testCustomModel}>⚡ 测试</button>
                <button className="pm-btn amber" style={{ flex: 1, justifyContent: 'center' }} onClick={saveAndUseModel}>保存并使用</button>
              </div>
              <div className="wp-muted" style={{ fontSize: 11 }}>🔒 凭据仅保存在本机，不会上传到第三方服务器。</div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
