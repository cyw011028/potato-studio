import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCanvas, useAssets, useAiConfig, useLocale } from '../lib/store';
import ModelPicker, { ReasoningEffortPicker, type ReasoningEffort } from '../components/ModelPicker';
import DeepSeekAutopilotPanel, { type AutopilotEngine } from '../components/DeepSeekAutopilotPanel';
import { resolveImagePixels, type ImageQualityTier } from '../lib/mediaSpecs';

type Svc = { name: string; ok: boolean };

const SKILL_CAPSULES = [
  { label: '电影级镜头运镜', to: '/video' },
  { label: '短剧剧本拆镜', to: '/pipeline' },
  { label: '商拍棚景精修', to: '/ecommerce' },
  { label: '包装 2D/3D 刀版', to: '/packaging' },
  { label: '旧房改造/毛坯软装', to: '/interior' },
  { label: '首尾帧转场导演', to: '/video' },
  { label: '1747 提示词社区', to: '/prompts' },
];

const VERTICAL_MATRIX = [
  { to: '/pipeline', icon: '⚡', bg: 'linear-gradient(135deg,#1d243b,#2b3a67)', t: '短剧剧本拆镜', d: '输入故事大纲，一键拆分镜头、锁角色外貌并批量出图成片' },
  { to: '/ecommerce', icon: '◫', bg: 'linear-gradient(135deg,#17323f,#165c78)', t: '电商设计与套图', d: '商品套图、详情页、模特上身图、爆款图复刻一站搞定' },
  { to: '/packaging', icon: '⬡', bg: 'linear-gradient(135deg,#2d223f,#513285)', t: '包装刀版 CAD', d: '6,970 款 2D/3D 参数化刀版、SVG/DXF/GLB 导出与 AI 渲染' },
  { to: '/interior', icon: '⌂', bg: 'linear-gradient(135deg,#35241a,#6d4123)', t: '室内设计与改造', d: '旧房改造、毛坯软装、白模渲染、12 大模式与前后对比滑块' },
];

const BENTO_TASKS = [
  { to: '/video', icon: '▶', bg: 'linear-gradient(135deg,#2a1f3d,#4c2a85)', t: '视频生成 / 复刻', d: '首尾帧运镜、主体 @引用、2K/4K、模板一键做同款' },
  { to: '/canvas', icon: '❖', bg: 'linear-gradient(135deg,#1f2438,#2b3352)', t: '无限画布编排', d: '节点连线 + 35 工具 Agent + FFmpeg 合成导出' },
  { to: '/projects', icon: '◰', bg: 'linear-gradient(135deg,#1c2e38,#184e68)', t: '项目与素材中心', d: '跨工作流统一管理全部项目与共享主体/商品素材' },
  { to: '/prompts', icon: '◈', bg: 'linear-gradient(135deg,#33221a,#6b3a1e)', t: '1747 提示词社区', d: '中英双语分类提示词资产，一键复制或存入素材库' },
  { to: '/analytics', icon: '▤', bg: 'linear-gradient(135deg,#183029,#0f5c43)', t: '自媒体数据仪表盘', d: '9 平台原生登录、一键填表发布与实时数据同步' },
  { to: '/config', icon: '⚙', bg: 'linear-gradient(135deg,#22242a,#383c47)', t: '扩展连接器中心', d: 'Muse 账号池 · ComfyUI · Tela · Gemini · 反重力' },
];

const SHOWCASE_ITEMS = [
  {
    cat: '自动化工厂',
    tab: 'templates',
    img: '/showcase/showcase-manju.jpg',
    title: '9:16 竖屏漫剧全自动生产流',
    meta: '剧本解析 → 连戏锁 → 批量生图 → 图生视频 → 成片',
    to: '/pipeline',
  },
  {
    cat: '电商 & 包装',
    tab: 'ecommerce',
    img: '/showcase/showcase-publish.jpg',
    title: '智能电商套图 + 参数化包装刀版',
    meta: '商品套图 / 模特换景 / 3D 折叠盒型 / DXF 导出',
    to: '/ecommerce',
  },
  {
    cat: '室内 & 空间',
    tab: 'interior',
    img: '/showcase/showcase-director.jpg',
    title: '旧房改造 · 毛坯软装 · 白模渲染',
    meta: '12 种室内模式 · 8 大风格 · 前后对比滑块',
    to: '/interior',
  },
  {
    cat: 'MIT 技能包',
    tab: 'skills',
    img: '/showcase/showcase-skills.jpg',
    title: 'Drama Skills 12 套漫剧工业技能',
    meta: '小说拆解 → 连戏锁 → 提示词 → 审核成片',
    to: '/pipeline',
  },
];

export default function Home() {
  const nav = useNavigate();
  const projects = useCanvas((s) => s.projects);
  const assets = useAssets((s) => s.assets);
  const addAsset = useAssets((s) => s.add);
  const ai = useAiConfig();
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const { channels } = ai;

  const [prompt, setPrompt] = useState('');
  const [modePill, setModePill] = useState<'generate' | 'autopilot' | 'canvas'>('generate');
  const [autopilotCanvasId, setAutopilotCanvasId] = useState<string | null>(null);
  const [autopilotCmd, setAutopilotCmd] = useState<{ prompt: string; engine?: AutopilotEngine; reasoningEffort?: ReasoningEffort; ts: number } | null>(null);
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>('max');
  const [enhanceBusy, setEnhanceBusy] = useState(false);
  const [enhancedPack, setEnhancedPack] = useState<{ provider: string; imagePrompt: string; videoPrompt: string; voiceScript: string; title: string; tags: string[] } | null>(null);
  const [createType, setCreateType] = useState<'agent' | 'image' | 'video'>('agent');
  const [target, setTarget] = useState<'/pipeline' | '/ecommerce' | '/packaging' | '/interior' | '/video' | '/image' | '/canvas'>('/pipeline');
  const [ratio, setRatio] = useState('9:16');
  const [resolution, setResolution] = useState<ImageQualityTier>('2K');
  const [genCount, setGenCount] = useState<1 | 2 | 4>(1);
  const [openPop, setOpenPop] = useState<'' | 'agent' | 'refs' | 'ratio' | 'skills' | 'connectors'>('');
  const [pickedRefs, setPickedRefs] = useState<string[]>([]);
  const [skills, setSkills] = useState<{ id: string; title: string; description: string }[]>([]);
  const [showStrip, setShowStrip] = useState(true);
  const [galleryTab, setGalleryTab] = useState<'all' | 'templates' | 'ecommerce' | 'interior' | 'skills'>('all');
  const [services, setServices] = useState<Svc[]>([]);
  const refInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/potato/services')
      .then((r) => r.json())
      .then((d) => setServices(d.services || []))
      .catch(() => {});
    fetch('/pipeline/v1/skills')
      .then((r) => r.json())
      .then((d) => setSkills(d.skills || []))
      .catch(() => {});
  }, []);

  const onUploadRef = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).slice(0, 6).forEach((f) => {
      const r = new FileReader();
      r.onload = () => {
        const u = String(r.result || '');
        if (!u) return;
        addAsset({ kind: 'image', title: f.name.replace(/\.[^.]+$/, '').slice(0, 18), url: u });
        setPickedRefs((prev) => [...prev, u].slice(0, 6));
      };
      r.readAsDataURL(f);
    });
  };

  const okCount = services.filter((s) => s.ok).length;

  const runPromptEnhance = async () => {
    const idea = prompt.trim() || '一款磨砂琥珀精华护肤瓶的极简日光质感广告短片';
    setEnhanceBusy(true);
    try {
      const r = await fetch('/api/potato/prompt/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, mode: createType }),
      }).then((x) => x.json());
      if (r?.ok) {
        setEnhancedPack(r);
        if (!prompt.trim()) setPrompt(idea);
      }
    } catch { /* ignore */ }
    finally { setEnhanceBusy(false); }
  };

  const launch = () => {
    const clean = prompt.trim();
    if (clean) {
      try { sessionStorage.setItem('potato_draft_prompt', clean); } catch { /* ignore */ }
    }
    if (modePill === 'autopilot' || (createType === 'agent' && clean && /画布|deepseek|自动.*(生图|视频|漫剧)/i.test(clean))) {
      setModePill('autopilot');
      if (clean) setAutopilotCmd({ prompt: clean, engine: 'deepseek-v4.1-flash', reasoningEffort, ts: Date.now() });
      return;
    }
    nav(modePill === 'canvas' ? '/canvas' : target);
  };

  const activeSplitCanvas = autopilotCanvasId
    ? projects.find((p) => p.id === autopilotCanvasId) || projects[projects.length - 1]
    : projects[projects.length - 1];

  // Antigravity 同款分屏：左侧 DeepSeek 侧窗总控 + 右侧实时交互画布预览
  if (modePill === 'autopilot') {
    const nodes = activeSplitCanvas?.nodes || [];
    const conns = activeSplitCanvas?.connections || [];
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    return (
      <div className="ds-split-stage">
        <DeepSeekAutopilotPanel
          canvasId={activeSplitCanvas?.id || null}
          onCanvasReady={(cid) => setAutopilotCanvasId(cid)}
          initialCommand={autopilotCmd}
          onClose={() => setModePill('generate')}
        />
        <section className="ds-live-canvas">
          <div className="ds-canvas-head">
            <div className="row" style={{ gap: 8, minWidth: 0, flexWrap: 'nowrap' }}>
              <strong style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeSplitCanvas?.title || '自动化画布 · 实时预览'}
              </strong>
              <span className="tag" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{nodes.length} 节点 · {conns.length} 连线</span>
            </div>
            <div className="row" style={{ gap: 6, flexShrink: 0, flexWrap: 'nowrap' }}>
              {activeSplitCanvas && (
                <button type="button" className="btn primary" style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} onClick={() => nav(`/canvas/${activeSplitCanvas.id}`)}>
                  全屏画布 →
                </button>
              )}
              <button type="button" className="btn" style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} onClick={() => setModePill('generate')}>
                返回
              </button>
            </div>
          </div>

          <div className="ds-canvas-board">
            {nodes.length === 0 ? (
              <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 420, padding: 32 }}>
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.7 }}>
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <path d="M17.5 14v7M14 17.5h7" />
                </svg>
                <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>左侧下达一句话，右侧画布实时自动编排</h3>
                <p className="small muted">支持接入任意大模型拆解剧本、自动建节点连线，并实时调用生图、图生视频与情绪配音。</p>
              </div>
            ) : (
              <div style={{ position: 'relative', minWidth: 1120, minHeight: 720, padding: 24 }}>
                <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                  {conns.map((c) => {
                    const a = nodeById.get(c.fromNodeId);
                    const b = nodeById.get(c.toNodeId);
                    if (!a || !b) return null;
                    const x1 = a.x + a.width;
                    const y1 = a.y + a.height / 2;
                    const x2 = b.x;
                    const y2 = b.y + b.height / 2;
                    const mx = (x1 + x2) / 2;
                    return (
                      <path
                        key={c.id}
                        d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke="var(--line-hover)"
                        strokeWidth="1.8"
                        strokeDasharray="4 3"
                      />
                    );
                  })}
                </svg>
                {nodes.map((n) => {
                  const mediaUrl = String(n.metadata?.url || n.assetId || '');
                  return (
                    <div
                      key={n.id}
                      className={`ds-node-card ${n.status || 'idle'}`}
                      style={{ left: n.x, top: n.y, width: n.width, minHeight: Math.min(n.height, 220) }}
                    >
                      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6, flexWrap: 'nowrap' }}>
                        <strong style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(n.metadata?.title || n.type)}</strong>
                        <span className={`tag ${n.status === 'succeeded' ? 'ok' : n.status === 'failed' ? 'err' : ''}`} style={{ fontSize: 10, padding: '1px 6px' }}>
                          {n.status === 'running' ? '生成中…' : n.status === 'succeeded' ? '已完成' : n.status === 'failed' ? '失败' : '待执行'}
                        </span>
                      </div>
                      {n.type === 'text' && (
                        <div style={{ fontSize: 11.5, color: 'var(--fg-2)', lineHeight: 1.5, whiteSpace: 'pre-wrap', maxHeight: 145, overflow: 'auto' }}>
                          {n.text || String(n.metadata?.prompt || '')}
                        </div>
                      )}
                      {n.type === 'image' && (
                        mediaUrl ? (
                          <img src={mediaUrl} alt={String(n.metadata?.title || '')} style={{ width: '100%', height: 158, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                        ) : (
                          <div className="ds-node-placeholder">{n.status === 'running' ? '正在调用生图模型…' : String(n.metadata?.prompt || '').slice(0, 72)}</div>
                        )
                      )}
                      {n.type === 'video' && (
                        mediaUrl ? (
                          <video src={mediaUrl} controls style={{ width: '100%', height: 158, objectFit: 'cover', borderRadius: 8, display: 'block', background: '#000' }} />
                        ) : (
                          <div className="ds-node-placeholder">{n.status === 'running' ? '正在调用图生视频模型…' : String(n.metadata?.prompt || '').slice(0, 72)}</div>
                        )
                      )}
                      {n.type === 'audio' && (
                        mediaUrl ? (
                          <div style={{ paddingTop: 6 }}>
                            <audio src={mediaUrl} controls style={{ width: '100%', height: 34 }} />
                            <div className="small muted" style={{ fontSize: 11, marginTop: 6 }}>{String(n.metadata?.prompt || '').slice(0, 52)}</div>
                          </div>
                        ) : (
                          <div className="ds-node-placeholder" style={{ height: 84 }}>{n.status === 'running' ? '正在合成情绪配音…' : String(n.metadata?.prompt || '').slice(0, 60)}</div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  const filteredShowcase = galleryTab === 'all'
    ? SHOWCASE_ITEMS
    : SHOWCASE_ITEMS.filter((x) => x.tab === galleryTab);

  return (
    <main className="chat-stage">
      {showStrip && (
        <div className="upgrade-strip">
          <div className="row" style={{ gap: 8 }}>
            <span className="spark">✦</span>
            <span>
              <b>Potato Studio</b> 全栈创作工坊 · 漫剧流水线 · 电商设计 · 包装刀版 · 室内设计 · 视频复刻 · 9 平台数据同步
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Link to="/projects" style={{ color: 'var(--accent-2)', fontWeight: 600 }}>进入项目中心 →</Link>
            <button className="sb-icon-btn" style={{ width: 22, height: 22 }} onClick={() => setShowStrip(false)}>×</button>
          </div>
        </div>
      )}

      <h1 className="hero-greeting">{isEn ? 'Hi, what would you like to create today?' : '你好，今天想要创作什么？'}</h1>

      {/* 生成 | DeepSeek 控制画布 | 画布 三态分段切换 */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <div style={{ display: 'inline-flex', background: 'var(--card-2)', border: '1px solid var(--line)', borderRadius: 999, padding: 3, gap: 4 }}>
          <button
            className={`pill-tab ${modePill === 'generate' ? 'active' : ''}`}
            style={{ border: 'none', minWidth: 96 }}
            onClick={() => setModePill('generate')}
          >{isEn ? 'Generate' : '生成'}</button>
          <button
            className="pill-tab"
            style={{ border: 'none', minWidth: 118, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => setModePill('autopilot')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M17.5 14v7M14 17.5h7" />
            </svg>
            <span>{isEn ? 'Auto Canvas' : '自动化画布'}</span>
          </button>
          <button
            className={`pill-tab ${modePill === 'canvas' ? 'active' : ''}`}
            style={{ border: 'none', minWidth: 96 }}
            onClick={() => setModePill('canvas')}
          >{isEn ? `Canvas (${projects.length})` : `画布 (${projects.length})`}</button>
        </div>
      </div>

      {/* 极简 Prompt Composer 卡片 */}
      <section className="composer-box">
        <textarea
          className="composer-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) launch();
          }}
          placeholder="输入想法、剧本、商品需求或空间改造描述（Ctrl+Enter 启动）—— 支持漫剧拆镜、电商套图、包装刀版、室内设计与视频复刻..."
        />
        <input ref={refInput} type="file" accept="image/*" multiple hidden onChange={(e) => { onUploadRef(e.target.files); e.target.value = ''; }} />
        {pickedRefs.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 2px 8px' }}>
            {pickedRefs.map((u, idx) => (
              <div key={idx} style={{ position: 'relative' }}>
                <img src={u} alt="" style={{ width: 46, height: 46, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }} />
                <button
                  type="button"
                  onClick={() => setPickedRefs((p) => p.filter((_, i) => i !== idx))}
                  style={{ position: 'absolute', top: -5, right: -5, width: 16, height: 16, borderRadius: '50%', border: 'none', background: '#111', color: '#fff', fontSize: 10, cursor: 'pointer', padding: 0 }}
                >×</button>
              </div>
            ))}
          </div>
        )}
        <div className="composer-bar" style={{ position: 'relative' }}>
          <div className="composer-left">
            <button type="button" className="chip" onClick={() => setOpenPop((p) => (p === 'refs' ? '' : 'refs'))}>
              📎 参考素材 ({pickedRefs.length || assets.length})
            </button>
            <button type="button" className="chip agent" onClick={() => setOpenPop((p) => (p === 'agent' ? '' : 'agent'))}>
              {createType === 'agent' ? '✦ Agent 模式 ⌄' : createType === 'image' ? '🖼 图片生成 ⌄' : '🎬 视频生成 ⌄'}
            </button>
            <button type="button" className="chip" onClick={() => setOpenPop((p) => (p === 'ratio' ? '' : 'ratio'))}>
              ⚙ 创作设置 · {ratio} · {resolution} ⌄
            </button>
            <button type="button" className="chip" onClick={() => setOpenPop((p) => (p === 'skills' ? '' : 'skills'))}>
              🧩 {skills.length || 16} 技能 ⌄
            </button>
            <button
              type="button"
              className="chip"
              disabled={enhanceBusy}
              onClick={runPromptEnhance}
              title="借鉴 MIT prompt-optimizer + MoneyPrinterTurbo：一键自动扩写生图提示词、视频运镜、口播文案与标题话题"
            >
              <span>{enhanceBusy ? '扩写中…' : '✦ 扩写提示词 & 文案'}</span>
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setModePill('autopilot');
                if (prompt.trim()) setAutopilotCmd({ prompt: prompt.trim(), engine: 'deepseek-v4.1-flash', reasoningEffort, ts: Date.now() });
              }}
              title="打开自动化画布侧窗总控，接入 DeepSeek-V4.1-Flash 或任意模型自动建节点并生图/视频/漫剧"
            >
              <span>❖ 自动化画布</span>
            </button>
            <ReasoningEffortPicker value={reasoningEffort} onChange={setReasoningEffort} compact />
            <button type="button" className="chip" onClick={() => setOpenPop((p) => (p === 'connectors' ? '' : 'connectors'))}>
              🔌 连接器 ({channels.length}) ⌄
            </button>
          </div>
          <div className="composer-right">
            <div style={{ width: 204 }}>
              <ModelPicker
                kind={target === '/video' || target === '/pipeline' ? 'video' : 'image'}
                compact
                value={target === '/video' || target === '/pipeline' ? (ai.videoModel || 'muse-video-协议') : (ai.imageModel || 'muse-image-协议')}
                onChange={(v) => ai.update(target === '/video' || target === '/pipeline' ? { videoModel: v } : { imageModel: v })}
              />
            </div>
            <select
              className="chip"
              value={target}
              onChange={(e) => { setModePill('generate'); setTarget(e.target.value as any); }}
              style={{ paddingRight: 8 }}
            >
              <option value="/pipeline">自动漫剧工厂</option>
              <option value="/ecommerce">电商设计</option>
              <option value="/packaging">包装刀版</option>
              <option value="/interior">室内设计</option>
              <option value="/video">视频生成/复刻</option>
              <option value="/image">AI 生图台</option>
              <option value="/canvas">无限画布</option>
            </select>
            <button className="composer-send" onClick={launch} title="立即启动创作">
              ↑
            </button>
          </div>

          {openPop && (
            <div
              style={{
                position: 'absolute', left: 0, top: 'calc(100% + 8px)', zIndex: 80,
                background: 'var(--card)', border: '1px solid var(--line-hover)', borderRadius: 14,
                padding: 12, boxShadow: '0 14px 36px rgba(0,0,0,0.18)', minWidth: 320, maxWidth: 520,
              }}
            >
              {openPop === 'agent' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200 }}>
                  <div className="small muted" style={{ padding: '2px 6px 4px', fontWeight: 600 }}>创作类型</div>
                  {([
                    ['agent', '✦ Agent 模式', '/pipeline'],
                    ['image', '🖼 图片生成', '/image'],
                    ['video', '🎬 视频生成', '/video'],
                  ] as const).map(([k, lbl, dest]) => (
                    <button
                      key={k}
                      type="button"
                      className="btn ghost"
                      style={{ justifyContent: 'space-between', padding: '7px 10px', fontWeight: createType === k ? 700 : 500 }}
                      onClick={() => { setCreateType(k); setModePill('generate'); setTarget(dest); setOpenPop(''); }}
                    >
                      <span>{lbl}</span>
                      {createType === k && <span style={{ color: '#16a34a' }}>✓</span>}
                    </button>
                  ))}
                </div>
              )}

              {openPop === 'refs' && (
                <div>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 13 }}>参考素材（上传或选用素材库）</strong>
                    <button className="btn small primary" onClick={() => refInput.current?.click()}>＋ 上传图片</button>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    {assets.filter((a) => a.kind === 'image').slice(0, 8).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => { setPickedRefs((p) => (p.includes(a.url) ? p : [...p, a.url].slice(0, 6))); setOpenPop(''); }}
                        style={{ padding: 0, border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden', cursor: 'pointer', background: 'none' }}
                      >
                        <img src={a.url} alt={a.title} style={{ width: 52, height: 52, objectFit: 'cover', display: 'block' }} />
                      </button>
                    ))}
                    {assets.filter((a) => a.kind === 'image').length === 0 && <span className="small muted">暂无图片素材，点右上角上传即可</span>}
                  </div>
                </div>
              )}

              {openPop === 'ratio' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <div className="small muted" style={{ marginBottom: 6, fontWeight: 600 }}>画幅比例</div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].map((val) => (
                        <button key={val} className={`btn small ${ratio === val ? 'primary' : ''}`} onClick={() => setRatio(val)}>
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="small muted" style={{ marginBottom: 6, fontWeight: 600 }}>生图 / 视频清晰度</div>
                    <div className="row" style={{ gap: 6 }}>
                      {(['720p', '1080p', '2K', '4K'] as const).map((r) => (
                        <button
                          key={r}
                          className={`btn small ${resolution === r ? 'primary' : ''}`}
                          onClick={() => {
                            setResolution(r);
                            const px = resolveImagePixels(r, ratio);
                            ai.update({ imageSize: `${px.width}x${px.height}` });
                          }}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="small muted" style={{ marginBottom: 6, fontWeight: 600 }}>生成数量</div>
                    <div className="row" style={{ gap: 6 }}>
                      {([1, 2, 4] as const).map((n) => (
                        <button key={n} className={`btn small ${genCount === n ? 'primary' : ''}`} onClick={() => { setGenCount(n); setOpenPop(''); }}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {openPop === 'skills' && (
                <div>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 13 }}>全部 {skills.length || 16} 套创作技能（点击插入提示词）</strong>
                    <Link to="/pipeline" className="small" onClick={() => setOpenPop('')}>管理技能 →</Link>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {(skills.length ? skills : SKILL_CAPSULES.map((c, i) => ({ id: `sk-${i}`, title: c.label, description: '一键套用工作流技能' }))).map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        className="btn ghost small"
                        style={{ justifyContent: 'flex-start', textAlign: 'left', flexDirection: 'column', alignItems: 'flex-start', padding: '6px 9px' }}
                        onClick={() => {
                          setPrompt((prev) => `${prev ? `${prev}\n` : ''}[/${sk.title}] `);
                          setOpenPop('');
                        }}
                      >
                        <b>/{sk.title}</b>
                        <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>{(sk.description || '').slice(0, 26)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {openPop === 'connectors' && (
                <div>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 13 }}>已接入模型 API 与连接器（{channels.length}）</strong>
                    <Link to="/config" className="small" onClick={() => setOpenPop('')}>＋ 添加/管理 →</Link>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {channels.map((ch) => (
                      <div key={ch.id} className="row" style={{ justifyContent: 'space-between', padding: '6px 9px', borderRadius: 8, background: 'var(--card-2)', border: '1px solid var(--line)', fontSize: 12 }}>
                        <div>
                          <b>{ch.name}</b>
                          <div className="small muted">{(ch.models || []).map((m) => m.name).join(' · ')}</div>
                        </div>
                        <span className="tag ok">{ch.apiKey ? '已配 Key' : ch.id.startsWith('muse') ? '免费直连' : '已接入'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {enhancedPack && (
        <section className="card" style={{ maxWidth: 880, margin: '12px auto 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="row" style={{ gap: 8 }}>
              <strong style={{ fontSize: 13.5 }}>✦ 自动扩写创作包（提示词 · 文案 · 标题与话题）</strong>
              <span className="tag ok">{enhancedPack.provider}</span>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn primary"
                style={{ padding: '4px 11px', fontSize: 12 }}
                onClick={() => {
                  const fullCmd = `按以下扩写方案在画布自动生图、配音并建视频节点：\n标题：${enhancedPack.title}\n画面：${enhancedPack.imagePrompt}\n动态：${enhancedPack.videoPrompt}\n口播：${enhancedPack.voiceScript}`;
                  setModePill('autopilot');
                  setAutopilotCmd({ prompt: fullCmd, engine: 'deepseek-harness', ts: Date.now() });
                }}
              >
                交给自动化画布自动建节点执行 →
              </button>
              <button type="button" className="btn ghost" style={{ padding: '3px 8px', fontSize: 12 }} onClick={() => setEnhancedPack(null)}>收起</button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12 }}>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="small muted" style={{ marginBottom: 4 }}>生图提示词</div>
              <div>{enhancedPack.imagePrompt}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="small muted" style={{ marginBottom: 4 }}>视频运镜提示词</div>
              <div>{enhancedPack.videoPrompt}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="small muted" style={{ marginBottom: 4 }}>自动口播文案</div>
              <div>{enhancedPack.voiceScript}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="small muted" style={{ marginBottom: 4 }}>爆款标题 &amp; 话题标签</div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>{enhancedPack.title}</div>
              <div className="row" style={{ gap: 4 }}>{enhancedPack.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>
            </div>
          </div>
        </section>
      )}

      {/* 快捷技能胶囊 */}
      <div className="skill-capsules">
        {SKILL_CAPSULES.map((c) => (
          <Link key={c.label} to={c.to} className="skill-capsule">
            <span className="slash">/</span>
            <span>{c.label}</span>
          </Link>
        ))}
      </div>

      {/* 垂直创作能力矩阵（对齐 AI Fantas 4 列能力卡） */}
      <section className="showcase-section" style={{ marginTop: 26 }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <b style={{ fontSize: 15 }}>垂直创作能力矩阵</b>
          <span className="small muted">一键进入专业垂直工作台</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14 }}>
          {VERTICAL_MATRIX.map((item) => (
            <Link key={item.to} to={item.to} className="bento-task" style={{ height: 92 }}>
              <div className="thumb" style={{ background: item.bg, color: '#fff', width: 66 }}>
                {item.icon}
              </div>
              <div className="meta">
                <b>{item.t}</b>
                <span>{item.d}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4 列 Bento 工作流网格 */}
      <section className="bento-grid">
        <Link to="/pipeline" className="bento-featured">
          <span className="f-badge">✦ Agent 全案流水线</span>
          <div>
            <h3>全自动漫剧工厂</h3>
            <p>剧本拆解 → 角色连戏锁 → 批量关键帧生图 → 图生视频 + 多角色情绪配音 → FFmpeg 9:16 成片</p>
          </div>
        </Link>

        {BENTO_TASKS.map((item) => (
          <Link key={item.to} to={item.to} className="bento-task">
            <div className="thumb" style={{ background: item.bg, color: '#fff' }}>
              {item.icon}
            </div>
            <div className="meta">
              <b>{item.t}</b>
              <span>{item.d}</span>
            </div>
          </Link>
        ))}
      </section>

      {/* 精选工作流与全栈引擎状态 */}
      <section className="showcase-section">
        <div className="showcase-bar">
          <div className="pill-tabs">
            <button className={`pill-tab ${galleryTab === 'all' ? 'active' : ''}`} onClick={() => setGalleryTab('all')}>全部推荐</button>
            <button className={`pill-tab ${galleryTab === 'templates' ? 'active' : ''}`} onClick={() => setGalleryTab('templates')}>漫剧流水线</button>
            <button className={`pill-tab ${galleryTab === 'ecommerce' ? 'active' : ''}`} onClick={() => setGalleryTab('ecommerce')}>电商与包装</button>
            <button className={`pill-tab ${galleryTab === 'interior' ? 'active' : ''}`} onClick={() => setGalleryTab('interior')}>室内设计</button>
            <button className={`pill-tab ${galleryTab === 'skills' ? 'active' : ''}`} onClick={() => setGalleryTab('skills')}>开源技能包</button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <Link className="pill" to="/projects">全部项目 →</Link>
            <Link className="pill" to="/analytics">数据仪表盘 →</Link>
          </div>
        </div>

        <div className="showcase-grid">
          {filteredShowcase.map((card) => (
            <Link key={card.title} to={card.to} className="showcase-card">
              <div className="showcase-thumb">
                <img src={card.img} alt={card.title} loading="lazy" />
                <span className="cat">{card.cat}</span>
                <span className="small go-label">点击进入 →</span>
              </div>
              <div className="showcase-body">
                <b>{card.title}</b>
                <span>{card.meta}</span>
              </div>
            </Link>
          ))}
        </div>

        <div className="card" style={{ marginTop: 18, padding: '12px 16px' }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <b style={{ fontSize: 13 }}>本地全栈微服务状态（{okCount}/{services.length || 13} 在线）</b>
            <span className="small muted">全部项目、资产与登录态保存在本机 ./</span>
          </div>
          <div className="row" style={{ gap: 12 }}>
            {services.map((s) => (
              <span key={s.name} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <i className={`dot ${s.ok ? 'ok' : 'err'}`} />
                {s.name.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
