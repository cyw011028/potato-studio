/**
 * UsageDashboard —— Codex 极简风格模型用量与配额看板
 * 数据 100% 来自本机真实服务（MuseProtocol :18611 记录 + MusePool :18610 账号 + 网关 DeepSeek/扩写/文案调用日志），零编造。
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandIcon, guessBrand } from '../components/ModelPicker';

type UsageSummary = {
  ok: boolean;
  updatedAt: string;
  totals: {
    allCalls: number;
    todayCalls: number;
    succeeded: number;
    failed: number;
    successRate: number;
    avgElapsedSec: number;
    images: number;
    videos: number;
    texts: number;
    audios: number;
  };
  byModel: {
    model: string;
    kind: string;
    count: number;
    succeeded: number;
    failed: number;
    avgSec: number;
  }[];
  accounts: {
    account: string;
    total: number;
    today: number;
    successRate: number;
    loggedIn: boolean;
    active: number;
    lastUsed?: string;
  }[];
  customChannelsCount: number;
  recent: {
    ts: string;
    kind: string;
    model: string;
    provider: string;
    prompt: string;
    elapsedSec: number;
    status: string;
  }[];
};

const KIND_LABEL: Record<string, string> = {
  image: '生图',
  video: '视频',
  text: '对话/编排',
  audio: '配音',
  copy: '标题/文案',
  prompt: '提示词扩写',
};

export default function UsageDashboard() {
  const [data, setData] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterKind, setFilterKind] = useState<'all' | 'image' | 'video' | 'text'>('all');

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/potato/usage/summary').then((x) => x.json());
      if (r?.ok) setData(r);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const totals = data?.totals || {
    allCalls: 0, todayCalls: 0, succeeded: 0, failed: 0, successRate: 100,
    avgElapsedSec: 0, images: 0, videos: 0, texts: 0, audios: 0,
  };
  const models = data?.byModel || [];
  const maxModelCnt = Math.max(1, ...models.map((m) => m.count));
  const recentRows = (data?.recent || []).filter((r) => {
    if (filterKind === 'all') return true;
    if (filterKind === 'text') return ['text', 'copy', 'prompt'].includes(r.kind);
    return r.kind === filterKind;
  });

  return (
    <main className="page">
      <div className="hero-header" style={{ alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>模型用量看板</h1>
          <p className="page-sub" style={{ margin: '4px 0 0' }}>
            实时统计本机全部大模型对话、画布生图、视频生成与自动化文案的真实调用次数、成功率与耗时分布。
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/config" className="btn">配置模型与接口</Link>
          <button type="button" className="btn primary" disabled={loading} onClick={load}>
            {loading ? '同步中…' : '刷新真实用量'}
          </button>
        </div>
      </div>

      {/* 4 格 Codex 极简自适应 KPI（窄屏 2×2 / 宽屏 4×1，不挤字不断行） */}
      <div className="usage-kpi-grid">
        <div className="usage-kpi-card">
          <div className="usage-kpi-lbl">累计真实调用</div>
          <div className="usage-kpi-val">{totals.allCalls}</div>
          <div className="usage-kpi-sub">
            今日已执行 <strong style={{ color: 'var(--fg)', fontWeight: 600 }}>{totals.todayCalls}</strong> 次
          </div>
        </div>
        <div className="usage-kpi-card">
          <div className="usage-kpi-lbl">任务成功率</div>
          <div className="usage-kpi-val" style={{ color: totals.successRate >= 90 ? 'var(--ok)' : 'var(--fg)' }}>
            {totals.successRate.toFixed(1)}%
          </div>
          <div className="usage-kpi-sub">
            成功 {totals.succeeded} · 异常 {totals.failed}
          </div>
        </div>
        <div className="usage-kpi-card">
          <div className="usage-kpi-lbl">多模态分布</div>
          <div className="usage-kpi-val" style={{ fontSize: 21, paddingTop: 3 }}>
            {totals.images} 图 · {totals.videos} 视 · {totals.texts} 文
          </div>
          <div className="usage-kpi-sub">
            自定义接入渠道 {data?.customChannelsCount || 0} 个
          </div>
        </div>
        <div className="usage-kpi-card">
          <div className="usage-kpi-lbl">平均单次耗时</div>
          <div className="usage-kpi-val">
            {totals.avgElapsedSec > 0 ? `${totals.avgElapsedSec.toFixed(1)}s` : '—'}
          </div>
          <div className="usage-kpi-sub">
            更新于 {data?.updatedAt ? new Date(data.updatedAt).toLocaleTimeString('zh-CN', { hour12: false }) : '—'}
          </div>
        </div>
      </div>

      {/* 中栏：自适应双栏（分模型用量条 + 账号池配额健康） */}
      <div className="usage-split-grid">
        <section className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>按模型用量分布</h3>
            <span className="small muted num">{models.length} 个活跃模型</span>
          </div>
          {models.length === 0 ? (
            <p className="small muted">暂无调用记录，去对话或画布执行一次生图/视频后自动统计。</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {models.map((m) => {
                const pct = Math.max(6, Math.round((m.count / maxModelCnt) * 100));
                const rate = m.count > 0 ? Math.round((m.succeeded / m.count) * 100) : 100;
                return (
                  <div key={`${m.model}-${m.kind}`} className="usage-model-row">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'nowrap' }}>
                      <div className="row" style={{ gap: 8, minWidth: 0, flexWrap: 'nowrap', flex: 1 }}>
                        <BrandIcon brand={guessBrand(m.model)} size={16} />
                        <span style={{ fontSize: 13, fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.model}
                        </span>
                        <span className="tag">{KIND_LABEL[m.kind] || m.kind}</span>
                      </div>
                      <span className="num small muted" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                        <strong style={{ color: 'var(--fg)', fontWeight: 600 }}>{m.count}</strong> 次 · {rate}%{m.avgSec > 0 ? ` · ${m.avgSec.toFixed(1)}s` : ''}
                      </span>
                    </div>
                    <div style={{ height: 4, borderRadius: 999, background: 'var(--card-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--fg)', borderRadius: 999, opacity: 0.8 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>账号池与本地引擎状态</h3>
            <Link to="/config" className="small muted" style={{ whiteSpace: 'nowrap', textDecoration: 'underline' }}>管理账号池 →</Link>
          </div>
          {(data?.accounts || []).length === 0 ? (
            <p className="small muted">未检测到活跃池账号，请前往配置中心登录或导入。</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(data?.accounts || []).map((a) => (
                <div key={a.account} className="usage-acc-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 7, flexWrap: 'nowrap' }}>
                      <i className={`dot ${a.loggedIn ? 'ok' : 'err'}`} style={{ flexShrink: 0 }} />
                      <strong style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.account}</strong>
                      {a.active > 0 && <span className="tag ok">并发 {a.active}</span>}
                    </div>
                    <div className="small muted num" style={{ marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      最近使用 {a.lastUsed || '—'} · 成功率 {a.successRate.toFixed(1)}%
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap' }}>
                    <div className="num" style={{ fontWeight: 600, fontSize: 14 }}>今日 {a.today} 次</div>
                    <div className="small muted num" style={{ marginTop: 2 }}>累计 {a.total} 次</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 下栏：实时调用流水表 */}
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>最近真实调用明细（{recentRows.length} 条）</h3>
          <div className="row" style={{ gap: 6 }}>
            {([
              ['all', '全部'],
              ['image', '生图'],
              ['video', '视频'],
              ['text', '对话/编排/文案'],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`btn ${filterKind === k ? 'primary' : 'ghost'}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setFilterKind(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="an-table">
            <thead>
              <tr>
                <th style={{ whiteSpace: 'nowrap' }}>时间</th>
                <th style={{ whiteSpace: 'nowrap' }}>类型</th>
                <th style={{ whiteSpace: 'nowrap' }}>模型 / 引擎</th>
                <th style={{ whiteSpace: 'nowrap' }}>提示词 / 指令摘要</th>
                <th style={{ whiteSpace: 'nowrap' }}>耗时</th>
                <th style={{ whiteSpace: 'nowrap' }}>状态</th>
              </tr>
            </thead>
            <tbody>
              {recentRows.length === 0 ? (
                <tr><td colSpan={6} className="muted" style={{ textAlign: 'center', padding: 24 }}>暂无该分类调用记录</td></tr>
              ) : recentRows.slice(0, 40).map((r, i) => (
                <tr key={i}>
                  <td className="mono small muted" style={{ whiteSpace: 'nowrap' }}>{r.ts}</td>
                  <td><span className="tag">{KIND_LABEL[r.kind] || r.kind}</span></td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      <BrandIcon brand={guessBrand(`${r.model} ${r.provider}`)} size={14} />
                      <span className="mono small">{r.model}</span>
                    </div>
                  </td>
                  <td style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.prompt}>
                    {r.prompt || '—'}
                  </td>
                  <td className="mono small">{r.elapsedSec > 0 ? `${r.elapsedSec.toFixed(1)}s` : '—'}</td>
                  <td>
                    <span className={`tag ${['succeeded', 'completed', 'done', 'ok'].includes(r.status) ? 'ok' : r.status === 'processing' ? '' : 'err'}`}>
                      {['succeeded', 'completed', 'done', 'ok'].includes(r.status) ? '成功' : r.status === 'processing' ? '执行中' : r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
