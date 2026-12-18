import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCanvas } from '../lib/store';

export type ProjectKind = 'drama' | 'canvas' | 'ecommerce' | 'packaging' | 'interior' | 'video' | 'analytics';

export type UnifiedProject = {
  id: string;
  title: string;
  kind: ProjectKind;
  route: string;
  cover?: string;
  summary?: string;
  createdAt: number;
  updatedAt: number;
  isCanvas?: boolean;
};

const KIND_META: Record<ProjectKind, { label: string; route: string; icon: string; defaultCover: string; desc: string; bg: string }> = {
  drama: { label: '漫剧流水线', route: '/pipeline', icon: '⚡', defaultCover: '/showcase/showcase-manju.jpg', desc: '剧本拆镜、角色连戏锁、批量生图与图生视频', bg: 'linear-gradient(135deg,#1d243b,#2b3a67)' },
  canvas: { label: '无限画布', route: '/canvas', icon: '❖', defaultCover: '/showcase/showcase-skills.jpg', desc: '节点连线编排、Agent 协作与多镜头合成', bg: 'linear-gradient(135deg,#1f2438,#2b3352)' },
  ecommerce: { label: '电商设计', route: '/ecommerce', icon: '🛍️', defaultCover: '/showcase/showcase-publish.jpg', desc: '商品套图、详情页、模特上身图、爆款图复刻', bg: 'linear-gradient(135deg,#17323f,#165c78)' },
  packaging: { label: '包装刀版', route: '/packaging', icon: '📦', defaultCover: '/showcase/showcase-director.jpg', desc: '参数化 2D CAD 刀版设计、3D 折叠预览与 AI 渲染', bg: 'linear-gradient(135deg,#2d223f,#513285)' },
  interior: { label: '室内设计', route: '/interior', icon: '🏠', defaultCover: '/interior/after-vintage.jpg', desc: '旧房改造、毛坯软装、白模渲染、CAD 彩平与打光', bg: 'linear-gradient(135deg,#35241a,#6d4123)' },
  video: { label: '视频生成/复刻', route: '/video', icon: '▶', defaultCover: '/showcase/showcase-director.jpg', desc: '首尾帧运镜、主体参考、动作控制与爆款复刻', bg: 'linear-gradient(135deg,#2a1f3d,#4c2a85)' },
  analytics: { label: '数据分析报告', route: '/analytics', icon: '📊', defaultCover: '', desc: '账号全面诊断、封面标题点击诊断、风格资产与下周选题', bg: 'linear-gradient(135deg,#0f2922,#115e59)' },
};

const ANALYTICS_CARD_STYLES: Record<string, { bg: string; tag: string; emoji: string }> = {
  '账号全面诊断': { bg: 'linear-gradient(135deg,#0f172a,#1e3a8a 60%,#2563eb)', tag: '全面健康诊断', emoji: '🩺' },
  '跨平台表现对比': { bg: 'linear-gradient(135deg,#1e1b4b,#5b21b6 60%,#7c3aed)', tag: '跨平台对照', emoji: '⇄' },
  '封面与标题': { bg: 'linear-gradient(135deg,#431407,#9a3412 60%,#ea580c)', tag: '封面与点击诊断', emoji: '🎯' },
  '提炼频道风格': { bg: 'linear-gradient(135deg,#0c1e37,#5c4033 60%,#ab897e)', tag: 'Design Style 资产', emoji: '🎨' },
  '近期复盘': { bg: 'linear-gradient(135deg,#064e3b,#047857 60%,#10b981)', tag: '复盘与沉淀记忆', emoji: '📝' },
  '爆款规律': { bg: 'linear-gradient(135deg,#4c0519,#9f1239 60%,#e11d48)', tag: '爆款与下周选题', emoji: '🔥' },
};

const FILTERS: { id: ProjectKind | 'all'; label: string }[] = [
  { id: 'all', label: '全部项目' },
  { id: 'drama', label: '漫剧流水线' },
  { id: 'canvas', label: '无限画布' },
  { id: 'ecommerce', label: '电商设计' },
  { id: 'packaging', label: '包装刀版' },
  { id: 'interior', label: '室内设计' },
  { id: 'video', label: '视频生成/复刻' },
  { id: 'analytics', label: '数据分析' },
];

export default function Projects() {
  const nav = useNavigate();
  const canvasStore = useCanvas();
  const [serverProjects, setServerProjects] = useState<UnifiedProject[]>([]);
  const [filter, setFilter] = useState<ProjectKind | 'all'>('all');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState<ProjectKind>('drama');

  const load = async () => {
    try {
      const r = await fetch('/api/potato/projects').then((x) => x.json());
      if (r?.ok) setServerProjects(r.projects || []);
    } catch { /* ignore */ }
  };

  useEffect(() => { load(); }, []);

  const allProjects = useMemo<UnifiedProject[]>(() => {
    const canvasItems: UnifiedProject[] = canvasStore.projects.map((p) => ({
      id: p.id,
      title: p.title,
      kind: 'canvas',
      route: `/canvas/${p.id}`,
      cover: '/showcase/showcase-skills.jpg',
      summary: `${p.nodes.length} 个节点 · ${p.connections.length} 条连线`,
      createdAt: Date.parse(p.createdAt) || Date.now(),
      updatedAt: Date.parse(p.updatedAt) || Date.now(),
      isCanvas: true,
    }));
    const rawMerged = [...serverProjects, ...canvasItems].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    // 自动按标题去重相同日期的重复分析记录，保持项目列表清爽
    const seenTitle = new Set<string>();
    return rawMerged.filter((p) => {
      if (p.kind !== 'analytics' && !String(p.route || '').startsWith('/analytics')) return true;
      const k = `${p.title}::${p.summary || ''}`;
      if (seenTitle.has(k)) return false;
      seenTitle.add(k);
      return true;
    });
  }, [serverProjects, canvasStore.projects]);

  const shown = useMemo(
    () =>
      allProjects
        .filter((p) => (filter === 'all' ? true : p.kind === filter))
        .filter((p) => (!q ? true : `${p.title} ${p.summary || ''}`.toLowerCase().includes(q.toLowerCase()))),
    [allProjects, filter, q]
  );

  const createProject = async (kind: ProjectKind, titleText?: string) => {
    const meta = KIND_META[kind];
    const title = (titleText ?? newTitle).trim() || `${meta.label} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    if (kind === 'canvas') {
      const p = canvasStore.create(title);
      setCreating(false);
      setNewTitle('');
      nav(`/canvas/${p.id}`);
      return;
    }
    try {
      const r = await fetch('/api/potato/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          kind,
          route: meta.route,
          cover: meta.defaultCover,
          summary: meta.desc,
        }),
      }).then((x) => x.json());
      if (r?.ok) {
        await load();
        setCreating(false);
        setNewTitle('');
        nav(meta.route);
      }
    } catch {
      nav(meta.route);
    }
  };

  const deleteProject = async (p: UnifiedProject) => {
    if (p.isCanvas) {
      canvasStore.remove(p.id);
      return;
    }
    await fetch(`/api/potato/projects/${encodeURIComponent(p.id)}`, { method: 'DELETE' });
    await load();
  };

  return (
    <main className="page">
      <div className="hero-header">
        <div>
          <span className="eyebrow">PROJECTS · 全部项目工作流</span>
          <h1 className="page-title">项目中心</h1>
          <p className="page-sub">统一管理漫剧、无限画布、电商设计、包装刀版、室内设计与视频复刻全部项目，一键新建或继续创作。</p>
        </div>
        <div className="row">
          <input
            className="input"
            style={{ width: 230 }}
            placeholder="搜索项目名称..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button className="btn" onClick={() => setView(view === 'grid' ? 'list' : 'grid')}>
            {view === 'grid' ? '☰ 列表' : '⊞ 网格'}
          </button>
          <button className="btn primary" onClick={() => setCreating((v) => !v)}>＋ 新建项目</button>
        </div>
      </div>

      {/* 新建项目快速选择面板 */}
      {creating && (
        <section className="card" style={{ marginBottom: 18, borderColor: 'var(--accent)' }}>
          <h3>选择工作流并新建项目</h3>
          <div className="row" style={{ marginBottom: 12 }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="输入项目名称（留空自动命名）"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <button className="btn primary" onClick={() => createProject(newKind)}>创建并进入 →</button>
            <button className="btn ghost" onClick={() => setCreating(false)}>取消</button>
          </div>
          <div className="grid three">
            {(Object.keys(KIND_META) as ProjectKind[]).map((k) => {
              const m = KIND_META[k];
              return (
                <div
                  key={k}
                  onClick={() => setNewKind(k)}
                  style={{
                    cursor: 'pointer',
                    padding: 12,
                    borderRadius: 12,
                    background: 'var(--card-2)',
                    border: newKind === k ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                  }}
                >
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                    <b>{m.icon} {m.label}</b>
                    {newKind === k && <span className="tag ok">已选</span>}
                  </div>
                  <div className="small muted">{m.desc}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 分类筛选胶囊 */}
      <div className="pill-tabs" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f.id} className={`pill-tab ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)}>
            {f.label} ({f.id === 'all' ? allProjects.length : allProjects.filter((p) => p.kind === f.id).length})
          </button>
        ))}
      </div>

      {/* 快速启动 6 大垂直工作流入口 */}
      {shown.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h3>还没有该分类的项目</h3>
          <p className="muted">直接点下方任意工作流即可一键创建并进入：</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
            {(Object.keys(KIND_META) as ProjectKind[]).map((k) => (
              <button key={k} className="btn" onClick={() => createProject(k)}>
                {KIND_META[k].icon} 新建{KIND_META[k].label}
              </button>
            ))}
          </div>
        </div>
      ) : view === 'grid' ? (
        <div className="showcase-grid">
          {shown.map((p) => {
            const normKind: ProjectKind = p.kind in KIND_META ? p.kind : (String(p.route || '').startsWith('/analytics') ? 'analytics' : 'drama');
            const meta = KIND_META[normKind];
            const anEntry = Object.entries(ANALYTICS_CARD_STYLES).find(([kw]) => p.title.includes(kw))?.[1];
            const isAnalytics = normKind === 'analytics';
            return (
              <div key={p.id} className="showcase-card" style={{ cursor: 'pointer' }} onClick={() => nav(p.route)}>
                {isAnalytics ? (
                  <div
                    className="showcase-thumb"
                    style={{
                      background: anEntry?.bg || meta.bg,
                      display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 14, color: '#fff',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', zIndex: 2 }}>
                      <span className="cat">{anEntry?.emoji || '📊'} {anEntry?.tag || meta.label}</span>
                      <span style={{ fontSize: 11, opacity: 0.8 }}>HTML 报告</span>
                    </div>
                    <div style={{ zIndex: 2, marginTop: 'auto' }}>
                      <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35, marginBottom: 4 }}>{p.title}</div>
                      <div style={{ fontSize: 11.5, opacity: 0.82 }}>{p.summary || '点击打开数据看板与 AI 诊断报告 →'}</div>
                    </div>
                  </div>
                ) : (
                  <div className="showcase-thumb">
                    <img src={p.cover || meta.defaultCover} alt={p.title} loading="lazy" />
                    <span className="cat">{meta.icon} {meta.label}</span>
                    <span className="small go-label">打开项目 →</span>
                  </div>
                )}
                <div className="showcase-body">
                  <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                    <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</b>
                    <button
                      className="btn ghost small"
                      style={{ padding: '2px 7px' }}
                      onClick={(e) => { e.stopPropagation(); deleteProject(p); }}
                    >
                      删
                    </button>
                  </div>
                  <span>{p.summary || meta.desc} · {new Date(p.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          {shown.map((p) => {
            const meta = KIND_META[p.kind] || KIND_META.drama;
            return (
              <div
                key={p.id}
                className="list-item"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}
                onClick={() => nav(p.route)}
              >
                <div className="row">
                  <span className="tag">{meta.icon} {meta.label}</span>
                  <b className="b">{p.title}</b>
                  <span className="small muted">{p.summary}</span>
                </div>
                <div className="row">
                  <span className="small muted">{new Date(p.updatedAt).toLocaleString()}</span>
                  <button className="btn ghost small" onClick={(e) => { e.stopPropagation(); deleteProject(p); }}>删除</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
