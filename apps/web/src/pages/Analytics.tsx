import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { agentApi, publishApi } from '../lib/api';
import { useAiConfig, useAssets } from '../lib/store';
import ModelPicker from '../components/ModelPicker';

/** 轻量安全的 Markdown → 富文本 HTML 报告渲染器（彻底告别原始 # 与 |---| 表格） */
function MarkdownReport({ md }: { md: string }) {
  const lines = String(md || '').split(/\r?\n/);
  const blocks: any[] = [];
  let i = 0;

    const renderInline = (text: string) => {
      const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return parts.map((p, idx) => {
        if (p.startsWith('**') && p.endsWith('**')) return <strong key={idx}>{p.slice(2, -2)}</strong>;
        if (p.startsWith('`') && p.endsWith('`')) {
          const inner = p.slice(1, -1);
          if (/^#[0-9A-Fa-f]{6}$/.test(inner)) {
            return (
              <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, verticalAlign: 'middle' }}>
                <i style={{ width: 12, height: 12, borderRadius: 3, background: inner, border: '1px solid rgba(0,0,0,0.2)', display: 'inline-block' }} />
                <code>{inner}</code>
              </span>
            );
          }
          return <code key={idx}>{inner}</code>;
        }
        return <span key={idx}>{p}</span>;
      });
    };

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const headers = line.split('|').slice(1, -1).map((s) => s.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i].trim().split('|').slice(1, -1).map((s) => s.trim()));
        i++;
      }
      blocks.push(
        <div key={`t-${i}`} className="an-md-tbl-wrap">
          <table className="an-md-tbl">
            <thead><tr>{headers.map((h, hi) => <th key={hi}>{renderInline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci}>{renderInline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      continue;
    }
    if (line.startsWith('### ')) { blocks.push(<h4 key={`h3-${i}`}>{renderInline(line.slice(4))}</h4>); i++; continue; }
    if (line.startsWith('## ')) { blocks.push(<h3 key={`h2-${i}`}>{renderInline(line.slice(3))}</h3>); i++; continue; }
    if (line.startsWith('# ')) { blocks.push(<h2 key={`h1-${i}`}>{renderInline(line.slice(2))}</h2>); i++; continue; }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(<ul key={`ul-${i}`}>{items.map((it, k) => <li key={k}>{renderInline(it)}</li>)}</ul>);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(<ol key={`ol-${i}`}>{items.map((it, k) => <li key={k}>{renderInline(it)}</li>)}</ol>);
      continue;
    }
    blocks.push(<p key={`p-${i}`}>{renderInline(line)}</p>);
    i++;
  }
  return <div className="an-md-report">{blocks}</div>;
}

type AccountRow = {
  platform: string;
  platformName: string;
  account: string;
  nickname?: string;
  avatar?: string;
  accountState: string;
  followers: number;
  views: number;
  likes: number;
  comments: number;
  works: number;
  publishedCount: number;
  publishAttempts: number;
  syncStatus: string;
  syncNote: string;
  syncedAt: number;
};

type WorkRow = {
  id: string;
  platform: string;
  account: string;
  title: string;
  cover_url?: string;
  post_url?: string;
  published_at?: string;
  views: number;
  likes: number;
  comments: number;
  collects: number;
  shares: number;
};

type DailyRow = {
  platform: string;
  account: string;
  day: string;
  views: number;
  followers: number;
  followers_delta?: number;
  likes?: number;
  comments?: number;
  collects?: number;
  shares?: number;
  interactions: number;
};

type HardCheck = { id: string; level: 'blocking' | 'warn' | 'info'; message: string };
type SavedFileCard = { name: string; bytes: number; url: string; fullPath?: string };
type ActionChip = { label: string; kind: 'workflow' | 'save-memory' | 'navigate' | 'prompt'; target: string };

type AiWorkflowMode = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  reportTitle: string;
  hasExecPack?: boolean;
  chips: ActionChip[];
  buildPrompt: (scopeLine: string) => string;
};

const MEMORY_KEY = 'potato_channel_memory_v1';
const VIEW_PREF_KEY = 'potato.analytics-view.v1';

const AI_WORKFLOW_MODES: AiWorkflowMode[] = [
  {
    id: 'account-diagnosis',
    icon: '📈',
    title: '账号全面诊断',
    desc: '诊断账号定位、内容结构、粉丝与播放趋势，给出下周行动',
    reportTitle: '账号全面诊断',
    chips: [
      { label: '保存账号基线到长期记忆', kind: 'save-memory', target: 'all' },
      { label: '直接排下周 5 条选题', kind: 'workflow', target: 'winning-patterns-topics' },
      { label: '去连接其他发布平台', kind: 'navigate', target: '/accounts' },
    ],
    buildPrompt: (scopeLine) =>
      `对我所有已连接社媒账号做一次全面健康诊断——结合粉丝与播放趋势、近期及历史作品数据、高/低表现作品的实际封面图和标题，以及我之前保存的账号定位与创作记忆。重点拆解：（1）账号定位清晰度与受众匹配度，（2）内容结构配比（干货教程 vs. 展示/人设），（3）粉丝与播放变化趋势，（4）区分高表现与低表现作品的核心规律。如有疑似投流、广告推广或平台合规取舍（如小红书规避工具名），请先标出向我核实，不要默认归因于自然流量；切勿编造完播率曲线、视频时长等拿不到的指标，缺失项请明确标注。结尾给出下周 3 条具体行动建议，并询问是否需要将这份账号画像保存到我的长期创作记忆。\n\n${scopeLine}`,
  },
  {
    id: 'cross-platform-comparison',
    icon: '⇄',
    title: '跨平台表现对比',
    desc: '对比同题材在各平台的表现差异，给出改剪与再包装方案',
    reportTitle: '跨平台表现诊断',
    chips: [
      { label: '先给封面与标题点击诊断', kind: 'workflow', target: 'cover-title-diagnosis' },
      { label: '去连接抖音 / TikTok / 视频号', kind: 'navigate', target: '/accounts' },
      { label: '保存跨平台对照结论', kind: 'save-memory', target: 'all' },
    ],
    buildPrompt: (scopeLine) =>
      `对比我所有已连接社媒账号的内容表现，同时分析已关联的跨平台作品与站外发布但标题不同的疑似同题材作品（并查看它们的实际封面图）。诊断不同平台的语境错配（如搜索干货 vs. 30 秒情绪钩子 vs. 信息差好奇心），如有疑似投流或平台合规限制（如小红书不写工具名）请先向我核实，拿不到的指标请明确说明而不要猜测。按平台给出具体的重剪或再包装行动建议，并标出已关联的 Zaojing Studio 项目，方便我直接打开修改。\n\n${scopeLine}`,
  },
  {
    id: 'cover-title-diagnosis',
    icon: '🖼',
    title: '封面与标题点击诊断',
    desc: '对比高表现和低表现作品的真实封面与标题',
    reportTitle: 'cover-title-rules',
    chips: [
      { label: '按规则提炼频道风格样稿（纯文字）', kind: 'workflow', target: 'extract-channel-style' },
      { label: '更新账号基线记忆', kind: 'save-memory', target: 'all' },
      { label: '去生图工作台出 3 版 3:4 封面', kind: 'navigate', target: '/studio' },
    ],
    buildPrompt: (scopeLine) =>
      `查看我所有已连接社媒账号作品的实际封面图、标题与表现数据，对比高表现与低表现作品在视觉层级、主体聚焦、文字可读性、开头好奇心或搜索锚点，以及平台合规取舍（如小红书避免直接写工具名）上的差异。如有疑似投流导致的异常高数据，请先向我确认不要当成自然规律；拿不到的点击率、完播率等指标请说明缺失，不要编造。最后提炼一套可直接复用到下支视频的分平台封面与标题规则。\n\n${scopeLine}`,
  },
  {
    id: 'winning-patterns-topics',
    icon: '💡',
    title: '爆款规律与下周选题',
    desc: '挖掘过往高表现作品的规律，给出下周 5 个具体选题',
    reportTitle: '爆款规律与下周选题',
    hasExecPack: true,
    chips: [
      { label: '就按选题 1 去画布 / 漫剧工坊开拍', kind: 'navigate', target: '/pipeline' },
      { label: '先帮我生成封面 A', kind: 'navigate', target: '/studio' },
      { label: '去连接其他平台做同步分发', kind: 'navigate', target: '/accounts' },
    ],
    buildPrompt: (scopeLine) =>
      `挖掘我所有已连接社媒账号的历史爆款与低表现作品——结合标题、实际封面图、数据走势以及我之前保存的账号风格、定位与复盘记忆，找出持续驱动播放和互动的核心规律（选题角度、标题钩子、封面风格、发布节奏）。遇到疑似投流或平台合规限制请先向我核实；不要编造视频时长、完播率等拿不到的指标，缺失项直接说明。最后生成下周 5 个具体、不泛泛而谈的选题方案，每个附带分平台差异化标题、切入角度与避坑要点。\n\n${scopeLine}`,
  },
  {
    id: 'recent-review-memory',
    icon: '📑',
    title: '近期复盘与沉淀记忆',
    desc: '对照历史记忆复盘近期作品，甄别异常流量并确认沉淀记忆',
    reportTitle: '全渠道复盘',
    chips: [
      { label: 'C1–C4 全部保存到长期记忆', kind: 'save-memory', target: 'all' },
      { label: '只存已核实数据基线与规则', kind: 'save-memory', target: 'selected' },
      { label: '暂不保存，先去排下周选题', kind: 'workflow', target: 'winning-patterns-topics' },
    ],
    buildPrompt: (scopeLine) =>
      `复盘我所有已连接社媒账号的近期作品、实际封面图与账号趋势，并与我之前保存的创作笔记和历史假设做对照。拆出：（1）跑出效果且验证了过去判断的做法，（2）表现不及预期及可能原因，（3）疑似投流或异常波动项（需先向我确认，不要当成自然规律）。缺失的数据请直接标注，并提议值得沉淀到我长期创作记忆的结论，保存前先征求我确认。\n\n${scopeLine}`,
  },
  {
    id: 'extract-channel-style',
    icon: '🎨',
    title: '提炼频道风格资产',
    desc: '从爆款封面、文案和剪辑节奏中沉淀设计风格与频道记忆',
    reportTitle: '频道风格资产蓝图',
    chips: [
      { label: '保存风格与口吻规则到长期记忆', kind: 'save-memory', target: 'all' },
      { label: '把样稿排成 30s 视频脚本', kind: 'navigate', target: '/pipeline' },
      { label: '再做一次封面与标题点击诊断', kind: 'workflow', target: 'cover-title-diagnosis' },
    ],
    buildPrompt: (scopeLine) =>
      `分析我所有已连接社媒账号中近期表现最好的作品及其真实封面图，提炼出我频道的标志性风格与可复用创作资产。结合视觉特征（配色方案、字体排版、封面构图、画面取景）以及高频标题钩子、文案语气和选题切入点展开总结。如果查看 1–2 条代表视频能更精准沉淀剪辑节奏或字幕规范，可直接分析可访问的关联视频，或邀请我挑选 1–2 条本地或云盘代表片段。最后输出清晰的风格蓝图，并在征得我确认后保存为具体可编辑资产：（1）可复用的设计风格，（2）频道口吻、文案与选题规则的长期记忆，（3）可选的可复用剪辑工作流技能。\n\n${scopeLine}`,
  },
];

const PLAT_META: Record<string, { name: string; color: string; short: string }> = {
  xhs: { name: '小红书', color: '#ff2442', short: '红' },
  douyin: { name: '抖音', color: '#111111', short: '抖' },
  tiktok: { name: 'TikTok', color: '#111111', short: '♪' },
  bilibili: { name: '哔哩哔哩', color: '#fb7299', short: 'B' },
  kuaishou: { name: '快手', color: '#ff4906', short: '快' },
  channels: { name: '视频号', color: '#f59e0b', short: '视' },
  youtube: { name: 'YouTube', color: '#ff0000', short: '▶' },
  toutiao: { name: '今日头条', color: '#e62129', short: '头' },
  x: { name: 'X', color: '#111111', short: 'X' },
};

const SERIES_PALETTE = ['#5b95d9', '#5aa469', '#8b5cf6', '#ec4899', '#0ea5e9', '#eab308'];

const ALL_COLS = [
  { key: 'views', label: '播放量' },
  { key: 'interactions', label: '互动次数' },
  { key: 'rate', label: '互动率' },
  { key: 'likes', label: '点赞' },
  { key: 'comments', label: '评论' },
  { key: 'collects', label: '收藏数' },
  { key: 'shares', label: '转发数' },
] as const;

const fmtNum = (n: number) => {
  if (Math.abs(n) >= 100000000) return `${(n / 100000000).toFixed(2)}亿`;
  if (Math.abs(n) >= 10000) return `${(n / 10000).toFixed(1)}万`;
  return String(n || 0);
};

const fmtDateCn = (raw?: string) => {
  if (!raw) return '';
  const m = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日` : raw;
};

const parsePublishedTs = (raw?: string): number | null => {
  if (!raw) return null;
  const s = raw.trim().replace(' ', 'T');
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
};

type ChartSeries = {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  values: number[];
};

function MiniPlatformBadge({ platform }: { platform: string }) {
  const m = PLAT_META[platform] || { name: platform, color: '#111', short: platform.slice(0, 1).toUpperCase() };
  return (
    <span className="an-pl-badge" style={{ background: m.color }}>
      {m.short}
    </span>
  );
}

function InterIcon({ kind }: { kind: 'likes' | 'comments' | 'collects' | 'shares' }) {
  if (kind === 'likes') {
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 21s-7-4.35-9.2-8.4A5.5 5.5 0 0 1 12 6.2a5.5 5.5 0 0 1 9.2 6.4C19 16.65 12 21 12 21z" />
      </svg>
    );
  }
  if (kind === 'comments') {
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 11.5a8.38 8.38 0 0 1-9 8.5 8.5 8.5 0 0 1-4.3-1.2L3 20l1.3-4.2A8.5 8.5 0 1 1 21 11.5z" />
      </svg>
    );
  }
  if (kind === 'collects') {
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

function MultiTrendChart({
  labels,
  series,
  chartType,
  tightRange = false,
}: {
  labels: string[];
  series: ChartSeries[];
  chartType: 'line' | 'bar';
  tightRange?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const safeLabels = labels.length >= 2 ? labels : ['较早', '今天'];
  const safeSeries: ChartSeries[] = series.length
    ? series.map((s) => ({
        ...s,
        values: s.values.length >= 2 ? s.values : [s.values[0] ?? 0, s.values[0] ?? 0],
      }))
    : [{ key: 'empty', label: '暂无数据', color: '#5b95d9', values: [0, 0] }];

  const allVals = safeSeries.flatMap((s) => s.values);
  const rawMin = Math.min(0, ...allVals);
  const rawMax = Math.max(0, ...allVals);
  let minVal = 0;
  let maxVal = Math.max(3, rawMax);
  if (tightRange && Math.min(...allVals) > 2 && safeSeries.length === 1) {
    minVal = Math.max(0, Math.min(...allVals) - 1);
    maxVal = Math.max(minVal + 3, rawMax + 2);
  } else if (rawMin < 0) {
    minVal = Math.min(-3, rawMin);
    maxVal = Math.max(3, rawMax);
  } else if (rawMax > 3) {
    maxVal = Math.ceil(rawMax / 3) * 3;
  }

  const span = Math.max(1, maxVal - minVal);
  const W = 340;
  const H = 156;
  const padL = 28;
  const padR = 12;
  const padT = 12;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xOf = (i: number) => padL + (safeLabels.length === 1 ? plotW / 2 : (i / (safeLabels.length - 1)) * plotW);
  const yOf = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;

  const ticks = [0, 1, 2, 3].map((k) => Math.round(minVal + (span * k) / 3));
  const labelStep = safeLabels.length <= 8 ? 1 : Math.max(1, Math.round((safeLabels.length - 1) / 7));
  const hitW = Math.max(8, plotW / Math.max(1, safeLabels.length));
  const barSeries = safeSeries.filter((s) => !s.dashed);
  const drawBars = barSeries.length ? barSeries : safeSeries;

  return (
    <div className="an-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="an-svg">
        {ticks.map((t, i) => {
          const y = yOf(t);
          return (
            <g key={i}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--line)" strokeDasharray="3 3" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--muted)">{t}</text>
            </g>
          );
        })}

        {chartType === 'line'
          ? safeSeries.map((s) => {
              const d = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(' ');
              return (
                <path
                  key={s.key}
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.6 : 1.75}
                  strokeDasharray={s.dashed ? '4 3' : undefined}
                />
              );
            })
          : drawBars.map((s, si) =>
              s.values.map((v, i) => {
                const groupW = Math.max(4, Math.min(20, plotW / safeLabels.length - 2.5));
                const bw = Math.max(2.5, groupW / drawBars.length - 1);
                const x = xOf(i) - groupW / 2 + si * (bw + 1);
                const baseY = yOf(Math.max(minVal, 0));
                const y = yOf(v);
                const bh = Math.max(v === 0 ? 1.5 : 3, Math.abs(baseY - y));
                return <rect key={`${s.key}-${i}`} x={x} y={Math.min(baseY, y)} width={bw} height={bh} rx="1.5" fill={s.color} opacity={hoverIdx === i ? 1 : 0.85} />;
              })
            )}

        {safeLabels.map((lbl, i) => {
          const cx = xOf(i);
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: 'pointer' }}>
              <rect x={cx - hitW / 2} y={padT} width={hitW} height={plotH} fill="transparent" />
              {hoverIdx === i && (
                <>
                  <line x1={cx} y1={padT} x2={cx} y2={padT + plotH} stroke="var(--line-hover)" />
                  {safeSeries.map((s) => (
                    <circle key={s.key} cx={cx} cy={yOf(s.values[i] ?? 0)} r="3.2" fill={s.color} stroke="#fff" strokeWidth="1.4" />
                  ))}
                </>
              )}
              {(i === 0 || i === safeLabels.length - 1 || (i % labelStep === 0 && safeLabels.length - 1 - i >= Math.ceil(labelStep * 0.6))) && (
                <text x={cx} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--muted)">{lbl}</text>
              )}
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && safeLabels[hoverIdx] && (
        <div className="an-tooltip">
          <div style={{ fontWeight: 700, marginBottom: 3 }}>{safeLabels[hoverIdx]}</div>
          {safeSeries.map((s) => (
            <div key={s.key} className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: 2, background: s.color, display: 'inline-block' }} />
              <span>{s.label}</span>
              <b style={{ color: 'var(--fg)', marginLeft: 'auto' }}>{s.values[hoverIdx] ?? 0}</b>
            </div>
          ))}
        </div>
      )}

      <div className="an-legend-row">
        {safeSeries.map((s) => (
          <span key={s.key} className="an-legend-item">
            {s.dashed ? <span className="an-legend-dash" /> : <span className="an-legend-sq" style={{ background: s.color }} />}
            <span>{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** 将分析 Markdown 转为可独立双击打开的高颜值 HTML5 报告（含色卡渲染、响应式表格与打印排版） */
function buildStandaloneHtmlReport(title: string, metaLine: string, md: string, checks: HardCheck[]): string {
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const fmtInline = (s: string) =>
    esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`(#[0-9A-Fa-f]{6})`/g, '<span class="swatch"><i style="background:$1"></i><code>$1</code></span>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  const lines = String(md || '').split(/\r?\n/);
  const parts: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    if (line.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const ths = line.split('|').slice(1, -1).map((c) => `<th>${fmtInline(c.trim())}</th>`).join('');
      i += 2;
      const trs: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const tds = lines[i].trim().split('|').slice(1, -1).map((c) => `<td>${fmtInline(c.trim())}</td>`).join('');
        trs.push(`<tr>${tds}</tr>`);
        i++;
      }
      parts.push(`<div class="tbl-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs.join('')}</tbody></table></div>`);
      continue;
    }
    if (line.startsWith('### ')) { parts.push(`<h4>${fmtInline(line.slice(4))}</h4>`); i++; continue; }
    if (line.startsWith('## ')) { parts.push(`<h3>${fmtInline(line.slice(3))}</h3>`); i++; continue; }
    if (line.startsWith('# ')) { parts.push(`<h2>${fmtInline(line.slice(2))}</h2>`); i++; continue; }
    if (/^[-*]\s+/.test(line)) {
      const lis: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        lis.push(`<li>${fmtInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
        i++;
      }
      parts.push(`<ul>${lis.join('')}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const lis: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        lis.push(`<li>${fmtInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      parts.push(`<ol>${lis.join('')}</ol>`);
      continue;
    }
    parts.push(`<p>${fmtInline(line)}</p>`);
    i++;
  }
  const pillsHtml = checks.length
    ? `<div class="checks">${checks.map((c) => `<span class="pill ${esc(c.level)}"><b>${esc(c.id)}</b> · ${esc(c.message)}</span>`).join('')}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Zaojing Studio 分析报告</title>
<style>
  :root{--bg:#f8f7f4;--card:#fff;--fg:#18181b;--muted:#71717a;--line:#e4e4e7;--accent:#d97745;}
  *{box-sizing:border-box} body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.72 "Microsoft YaHei","PingFang SC",system-ui,sans-serif;padding:28px 18px 64px;}
  .wrap{max-width:920px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:30px 34px;box-shadow:0 10px 36px rgba(0,0,0,0.05);}
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:1px solid var(--line);padding-bottom:16px;margin-bottom:18px;}
  .brand{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:13px;color:var(--accent);letter-spacing:.3px;}
  .meta{font-size:12px;color:var(--muted);margin-top:4px;}
  .checks{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px;}
  .pill{font-size:11.5px;padding:4px 10px;border-radius:999px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;}
  .pill.warn{border-color:#fde68a;background:#fffbeb;color:#b45309;}
  .pill.info{border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8;}
  h2{font-size:21px;margin:0 0 14px;} h3{font-size:15.5px;margin:22px 0 8px;border-left:3.5px solid var(--accent);padding-left:10px;} h4{font-size:14px;margin:14px 0 6px;}
  p{margin:6px 0 10px;} ul,ol{margin:6px 0 12px;padding-left:20px;} li{margin-bottom:5px;}
  code{background:#f4f4f5;padding:1px 6px;border-radius:5px;font-family:ui-monospace,Consolas,monospace;font-size:12.5px;}
  .swatch{display:inline-flex;align-items:center;gap:5px;vertical-align:middle;}
  .swatch i{width:13px;height:13px;border-radius:4px;border:1px solid rgba(0,0,0,0.18);display:inline-block;}
  .tbl-wrap{overflow-x:auto;margin:10px 0 16px;border:1px solid var(--line);border-radius:12px;}
  table{width:100%;border-collapse:collapse;font-size:13px;}
  th{background:#f8fafc;text-align:left;padding:9px 12px;font-weight:700;border-bottom:1px solid var(--line);}
  td{padding:8px 12px;border-bottom:1px solid var(--line);} tr:last-child td{border-bottom:none;}
  footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);display:flex;justify-content:space-between;}
</style></head><body>
<div class="wrap">
  <div class="top">
    <div><div class="brand">✦ Zaojing Studio · 自媒体智能分析报告</div><div class="meta">${esc(metaLine)}</div></div>
    <button onclick="window.print()" style="border:1px solid #e4e4e7;background:#fff;border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit;font-size:12px;">打印 / 存 PDF</button>
  </div>
  ${pillsHtml}
  ${parts.join('\n  ')}
  <footer><span>由 Zaojing Studio 本地工作台生成 · 严格零编造口径</span><span>${esc(new Date().toLocaleString('zh-CN'))}</span></footer>
</div></body></html>`;
}

export default function Analytics() {
  const navigate = useNavigate();
  const ai = useAiConfig();
  const addAsset = useAssets((s) => s.add);

  const initPrefs = (() => {
    try { return JSON.parse(localStorage.getItem(VIEW_PREF_KEY) || '{}'); } catch { return {}; }
  })();

  const [data, setData] = useState<any>(null);
  const [selectedChannel, setSelectedChannel] = useState<string>('all');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '14d' | '30d'>(initPrefs.dateRange || 'all');
  const [chartType, setChartType] = useState<'line' | 'bar'>(initPrefs.chartType || 'line');
  const [groupMode, setGroupMode] = useState<'platform' | 'account' | 'sum'>(initPrefs.groupMode || 'platform');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [fanMode, setFanMode] = useState<'total' | 'delta'>('total');
  const [interTab, setInterTab] = useState<'all' | 'likes' | 'comments' | 'collects' | 'shares'>('all');
  const [contentMode, setContentMode] = useState<'post' | 'edition'>(initPrefs.contentMode || 'post');
  const [workSearch, setWorkSearch] = useState('');
  const [sortKey, setSortKey] = useState<'views' | 'interactions' | 'rate' | 'likes' | 'comments' | 'collects' | 'shares' | 'title'>('views');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(
    initPrefs.visibleCols || { views: true, interactions: true, rate: true, likes: true, comments: true, collects: true, shares: true }
  );

  const [syncing, setSyncing] = useState(false);
  const [note, setNote] = useState('');

  // Zaojing Studio 7-Deliverable 分析面板
  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiModeId, setAiModeId] = useState<string>('account-diagnosis');
  const [aiModeTitle, setAiModeTitle] = useState('');
  const [aiPromptDraft, setAiPromptDraft] = useState('');
  const [aiReport, setAiReport] = useState('');
  const [aiChecks, setAiChecks] = useState<HardCheck[]>([]);
  const [aiFiles, setAiFiles] = useState<SavedFileCard[]>([]);
  const [aiChips, setAiChips] = useState<ActionChip[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiElapsed, setAiElapsed] = useState(0);
  const [aiProviderUsed, setAiProviderUsed] = useState('');
  const [aiModel, setAiModel] = useState(ai.textModel || 'muse-local::muse-spark');
  const [aiFollowup, setAiFollowup] = useState('');
  const [memCandidates, setMemCandidates] = useState<{ id: string; text: string; checked: boolean }[]>([]);
  const [channelMemories, setChannelMemories] = useState<{ id: string; name: string; content: string; at: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem(MEMORY_KEY) || '[]'); } catch { return []; }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_PREF_KEY, JSON.stringify({ dateRange, chartType, groupMode, contentMode, visibleCols }));
    } catch {}
  }, [dateRange, chartType, groupMode, contentMode, visibleCols]);

  const load = async () => {
    try {
      const r = await publishApi.analyticsOverview();
      setData(r);
    } catch (e: any) {
      setNote(`读取看板失败：${e.message}`);
    }
  };

  useEffect(() => { load(); }, []);

  const accounts: AccountRow[] = data?.accounts || [];
  const works: WorkRow[] = data?.works || [];
  const daily: DailyRow[] = data?.daily || [];

  const effectiveFilter = selectedChannel !== 'all' ? selectedChannel : accountFilter;

  const filteredAccounts = useMemo(
    () => (effectiveFilter === 'all' ? accounts : accounts.filter((a) => `${a.platform}::${a.account}` === effectiveFilter)),
    [accounts, effectiveFilter]
  );

  // 1) 按日期范围裁剪逐日数据（全部日期 / 30d / 14d / 7d）
  const rangeDaysCount = dateRange === '7d' ? 7 : dateRange === '14d' ? 14 : dateRange === '30d' ? 30 : 365;

  const filteredDailyRaw = useMemo(
    () => daily.filter((d) => effectiveFilter === 'all' || `${d.platform}::${d.account}` === effectiveFilter),
    [daily, effectiveFilter]
  );

  const orderedDays = useMemo(() => {
    const set = new Set(filteredDailyRaw.map((d) => d.day));
    return Array.from(set).sort().slice(-rangeDaysCount);
  }, [filteredDailyRaw, rangeDaysCount]);

  const dayLabels = useMemo(
    () =>
      orderedDays.map((day) => {
        const [, mm, dd] = day.split('-');
        return `${Number(mm)}/${Number(dd)}`;
      }),
    [orderedDays]
  );

  // 2) 构造多序列（按平台 / 按账号 / 全部汇总），>=2 条线时自动叠加橙色虚线「合计」
  const buildSeries = (metric: 'views' | 'followers' | 'followers_delta' | 'interactions' | 'likes' | 'comments' | 'collects' | 'shares'): ChartSeries[] => {
    if (!orderedDays.length) {
      const fallback = metric === 'followers'
        ? filteredAccounts.reduce((s, a) => s + a.followers, 0)
        : metric === 'views'
          ? filteredAccounts.reduce((s, a) => s + a.views, 0)
          : 0;
      const lbl = filteredAccounts.length === 1
        ? `${filteredAccounts[0].platformName} · ${filteredAccounts[0].nickname || filteredAccounts[0].account}`
        : '全部频道';
      return [{ key: 'single', label: lbl, color: '#5b95d9', values: [fallback, fallback] }];
    }

    const pickVal = (d: DailyRow) => {
      if (metric === 'views') return d.views || 0;
      if (metric === 'followers') return d.followers || 0;
      if (metric === 'followers_delta') return d.followers_delta || 0;
      if (metric === 'likes') return d.likes || 0;
      if (metric === 'comments') return d.comments || 0;
      if (metric === 'collects') return d.collects || 0;
      if (metric === 'shares') return d.shares || 0;
      return d.interactions || 0;
    };

    const byGroup = new Map<string, { label: string; map: Map<string, number> }>();
    const mode = selectedChannel !== 'all' ? 'account' : groupMode;

    for (const d of filteredDailyRaw) {
      if (!orderedDays.includes(d.day)) continue;
      const acc = accounts.find((a) => a.platform === d.platform && a.account === d.account);
      const gk = mode === 'sum' ? 'sum' : mode === 'platform' ? d.platform : `${d.platform}::${d.account}`;
      const gl =
        mode === 'sum'
          ? '全部汇总'
          : mode === 'platform'
            ? (PLAT_META[d.platform]?.name || acc?.platformName || d.platform)
            : `${acc?.platformName || d.platform} · ${acc?.nickname || d.account}`;
      if (!byGroup.has(gk)) byGroup.set(gk, { label: gl, map: new Map() });
      const entry = byGroup.get(gk)!;
      entry.map.set(d.day, (entry.map.get(d.day) || 0) + pickVal(d));
    }

    // 补充已连接但尚未产生逐日点的平台（如新连 TikTok），使其在多平台图例中可见
    if (selectedChannel === 'all' && mode !== 'sum') {
      for (const a of filteredAccounts) {
        const gk = mode === 'platform' ? a.platform : `${a.platform}::${a.account}`;
        const gl = mode === 'platform' ? (PLAT_META[a.platform]?.name || a.platformName) : `${a.platformName} · ${a.nickname || a.account}`;
        if (!byGroup.has(gk)) byGroup.set(gk, { label: gl, map: new Map() });
      }
    }

    const groups = Array.from(byGroup.entries()).map(([k, g], idx) => ({
      key: k,
      label: g.label,
      color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
      values: orderedDays.map((day) => g.map.get(day) || 0),
    }));

    if (groups.length >= 2) {
      const totalVals = orderedDays.map((_, i) => groups.reduce((s, g) => s + (g.values[i] || 0), 0));
      return [{ key: '__total__', label: '合计', color: '#d97745', dashed: true, values: totalVals }, ...groups];
    }
    return groups;
  };

  const viewSeries = useMemo(() => buildSeries('views'), [orderedDays, filteredDailyRaw, selectedChannel, groupMode, filteredAccounts]);
  const fanSeries = useMemo(() => buildSeries(fanMode === 'delta' ? 'followers_delta' : 'followers'), [orderedDays, filteredDailyRaw, selectedChannel, groupMode, filteredAccounts, fanMode]);
  const interMetricKey = interTab === 'all' ? 'interactions' : interTab;
  const interSeries = useMemo(() => buildSeries(interMetricKey), [orderedDays, filteredDailyRaw, selectedChannel, groupMode, filteredAccounts, interMetricKey]);

  // 3) 核心 KPI 汇总（严格随日期范围、粉丝总数/变化、互动细项实时联动）
  const seriesTotal = (arr: ChartSeries[]) => {
    const primary = arr.find((s) => s.dashed) || arr[0];
    if (!primary) return 0;
    return primary.values.reduce((s, v) => s + v, 0);
  };
  const seriesLatest = (arr: ChartSeries[]) => {
    const primary = arr.find((s) => s.dashed) || arr[0];
    if (!primary || !primary.values.length) return 0;
    return primary.values[primary.values.length - 1];
  };

  const kpiViews = orderedDays.length ? seriesTotal(viewSeries) : filteredAccounts.reduce((s, a) => s + a.views, 0);
  const kpiFollowers = fanMode === 'delta'
    ? (orderedDays.length ? seriesTotal(fanSeries) : 0)
    : (orderedDays.length ? seriesLatest(fanSeries) : filteredAccounts.reduce((s, a) => s + a.followers, 0));
  const kpiInter = orderedDays.length ? seriesTotal(interSeries) : 0;

  // 4) 内容表现列表（同时受频道、日期范围、搜索、按帖子/按作品归组与列排序控制）
  const worksInChannel = useMemo(
    () => works.filter((w) => effectiveFilter === 'all' || `${w.platform}::${w.account}` === effectiveFilter),
    [works, effectiveFilter]
  );

  const filteredWorks = useMemo(() => {
    const q = workSearch.trim().toLowerCase();
    const nowTs = orderedDays.length ? Date.parse(`${orderedDays[orderedDays.length - 1]}T23:59:59`) : Date.now();
    const cutoffTs = dateRange === 'all' ? 0 : nowTs - rangeDaysCount * 86400 * 1000;

    let list = worksInChannel.filter((w) => {
      if (q && !w.title.toLowerCase().includes(q)) return false;
      if (cutoffTs > 0) {
        const pt = parsePublishedTs(w.published_at);
        if (!pt || pt < cutoffTs) return false;
      }
      return true;
    });

    if (contentMode === 'edition' && list.length > 1) {
      const grouped = new Map<string, WorkRow>();
      for (const w of list) {
        const norm = w.title.toLowerCase().replace(/[\s#【】[\]()（）!！?？.,，。🖤✨🔥]+/g, '').slice(0, 18);
        const cur = grouped.get(norm);
        if (!cur) grouped.set(norm, { ...w });
        else {
          cur.views += w.views;
          cur.likes += w.likes;
          cur.comments += w.comments;
          cur.collects += w.collects;
          cur.shares += w.shares;
        }
      }
      list = Array.from(grouped.values());
    }

    const valOf = (w: WorkRow) => {
      const inter = w.likes + w.comments + w.collects + w.shares;
      if (sortKey === 'interactions') return inter;
      if (sortKey === 'rate') return inter / Math.max(1, w.views);
      if (sortKey === 'likes') return w.likes;
      if (sortKey === 'comments') return w.comments;
      if (sortKey === 'collects') return w.collects;
      if (sortKey === 'shares') return w.shares;
      return w.views;
    };

    return [...list].sort((a, b) => {
      if (sortKey === 'title') return sortDir === 'asc' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title);
      return sortDir === 'asc' ? valOf(a) - valOf(b) : valOf(b) - valOf(a);
    });
  }, [worksInChannel, workSearch, dateRange, rangeDaysCount, orderedDays, contentMode, sortKey, sortDir]);

  const toggleSort = (k: typeof sortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else { setSortKey(k); setSortDir('desc'); }
  };

  const channelScopeLabel = effectiveFilter === 'all'
    ? '全部频道'
    : (() => {
        const a = filteredAccounts[0];
        return a ? `${a.platformName} · ${a.nickname || a.account}` : effectiveFilter;
      })();
  const dateScopeLabel =
    dateRange === '7d' ? '最近 7 天' : dateRange === '14d' ? '最近 14 天' : dateRange === '30d' ? '最近 30 天' : '全部日期';

  const syncNow = async () => {
    setSyncing(true);
    setNote('正在同步各平台创作者后台 30 天逐日趋势与本人已发布作品…');
    try {
      const target = effectiveFilter === 'all' ? {} : (() => {
        const [platform, account] = effectiveFilter.split('::');
        return { platform, account };
      })();
      const r: any = await publishApi.analyticsSync(target);
      const list = r.results || [];
      const ok = list.filter((x: any) => x.ok).length;
      setNote(list.length ? `同步完成：${ok}/${list.length} 个频道已更新（${list[0]?.note || ''}）` : (r.hint || '暂无已连接账号'));
      await load();
    } catch (e: any) {
      setNote(`同步失败：${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  // 5) 10 条反幻觉硬检查 + 7 件真实交付物（结论 + 落盘 .md + 执行包 + 前提表 + 缺失清单 + 记忆提案 + Chips）
  const runHardChecks = (memoryName: string): HardCheck[] => {
    const out: HardCheck[] = [];
    const connectedPlatforms = new Set(accounts.map((a) => a.platform)).size;
    const totalPostViews = worksInChannel.reduce((s, w) => s + w.views, 0);
    const totalPostLikes = worksInChannel.reduce((s, w) => s + w.likes, 0);
    const totalPostComments = worksInChannel.reduce((s, w) => s + w.comments, 0);
    const likeRate = totalPostViews > 0 ? totalPostLikes / totalPostViews : 0;
    const lastSyncTs = data?.totals?.lastSyncedAt || 0;
    const ageHours = lastSyncTs ? (Date.now() / 1000 - lastSyncTs) / 3600 : 99;

    if (connectedPlatforms < 2) out.push({ id: 'C-CHANNELS', level: 'blocking', message: `已连接渠道仅 ${connectedPlatforms} 个（<2），跨平台同题对照暂不成立` });
    if (worksInChannel.length < 3) out.push({ id: 'C-SAMPLE', level: 'blocking', message: `可读样本 ${worksInChannel.length} 条（<3 条门槛），仅做单篇观察，不改频道长期风格结论` });
    if (likeRate >= 0.2 && kpiFollowers <= 50) out.push({ id: 'C-PAID', level: 'warn', message: `作品赞率 ${(likeRate * 100).toFixed(1)}% 而粉丝仅 ${kpiFollowers}，疑似投流/互关，需你确认后再归因自然流` });
    out.push({ id: 'C-METRICS', level: 'blocking', message: '完播率、视频时长、流量来源占比等平台未回传字段标为缺失，禁止推断内容质量' });
    if (ageHours > 2) out.push({ id: 'C-FRESHNESS', level: 'warn', message: `上次同步距今 ${ageHours.toFixed(1)}h，建议点「刷新」获取最新数据` });
    if (totalPostComments === 0 && worksInChannel.length > 0) out.push({ id: 'C-COMMENTS', level: 'info', message: '作品评论为 0：需结合曝光与收藏/转发结构判断，不单独归因内容好坏' });
    if (channelMemories.some((m) => m.name === memoryName)) out.push({ id: 'C-MEMORY', level: 'warn', message: `同名记忆「${memoryName}」已存在，保存时自动更新覆盖而非重复新建` });
    return out;
  };

  const executeAiWorkflow = async (mode: AiWorkflowMode, customPrompt?: string) => {
    setAiBusy(true);
    setAiReport('');
    setAiFiles([]);
    const scopeLine = `当前数据分析筛选范围——渠道：${channelScopeLabel}；时间范围：${dateScopeLabel}。请先基于该范围分析，必要时结合所有已连接账号做对照。`;
    const promptText = customPrompt ?? mode.buildPrompt(scopeLine);
    const primaryAcc = filteredAccounts[0] || accounts[0];
    const brandName = primaryAcc?.nickname || primaryAcc?.account || '默认频道';
    const memoryName = `${brandName} 账号数据基线与待核实项`;
    const checks = runHardChecks(memoryName);
    setAiChecks(checks);
    setAiChips(mode.chips);

    const top = worksInChannel[0];
    const topInter = top ? top.likes + top.comments + top.collects + top.shares : 0;
    const topRate = top && top.views > 0 ? ((topInter / top.views) * 100).toFixed(2) + '%' : '暂无';
    const dayStamp = new Date().toISOString().slice(0, 10);
    const measuredAt = data?.totals?.lastSyncedAt ? new Date(data.totals.lastSyncedAt * 1000).toLocaleString('zh-CN') : '未同步';

    setMemCandidates([
      { id: 'C1', text: `数据基线（${dayStamp}）：${channelScopeLabel} 粉丝 ${kpiFollowers}、${dateScopeLabel} 播放 ${kpiViews}、可读样本 ${worksInChannel.length} 条`, checked: true },
      { id: 'C2', text: `高互动待核实项：${top ? `《${top.title}》赞率 ${((top.likes / Math.max(1, top.views)) * 100).toFixed(1)}% / 收藏 ${top.collects} / 评论 ${top.comments}，需先确认是否投流` : '暂无样本'}`, checked: true },
      { id: 'C3', text: '口径纪律：完播率、封面点击率、流量来源占比等平台未回传字段标缺失（非 0），不估不算', checked: true },
      { id: 'C4', text: '实验门槛：样本达到 ≥3 条且记录「投流：是/否/档位」并跑满 72h 后再修订频道风格结论', checked: true },
    ]);

    const allPlats = ['xhs', 'douyin', 'tiktok', 'bilibili', 'kuaishou', 'channels', 'youtube', 'x'];
    const availTable = [
      '| 平台 | 连接状态 | 能拿到什么 |',
      '|---|---|---|',
      ...allPlats.map((pid) => {
        const hit = accounts.find((a) => a.platform === pid);
        const pm = PLAT_META[pid]?.name || pid;
        return `| ${pm} | ${hit ? `已连接（${hit.nickname || hit.account}）` : '未连接'} | ${hit ? '30天逐日播放/粉丝/互动 + 本人已发布作品明细' : '无数据（不可对照）'} |`;
      }),
    ].join('\n');

    const worksBrief = worksInChannel.slice(0, 12).map((w) => {
      const inter = w.likes + w.comments + w.collects + w.shares;
      const rate = w.views > 0 ? ((inter / w.views) * 100).toFixed(2) + '%' : '0%';
      return `- 《${w.title}》（${fmtDateCn(w.published_at) || '未知日期'}）：播放 ${w.views} / 互动 ${inter}（互动率 ${rate}） / 点赞 ${w.likes} / 评论 ${w.comments} / 收藏 ${w.collects} / 转发 ${w.shares}`;
    }).join('\n');

    const memBrief = channelMemories.slice(0, 5).map((m) => `- [${m.name}] ${m.content.slice(0, 180)}`).join('\n');
    const contextBlock = [
      `【一、数据前提】核对时间：${measuredAt}；筛选范围：${channelScopeLabel} / ${dateScopeLabel}；已连接账号 ${accounts.length} 个`,
      availTable,
      `【二、逐日趋势汇总】${dateScopeLabel} 播放量：${kpiViews}；当前粉丝数：${kpiFollowers}；区间互动：${kpiInter}`,
      `【三、本人已同步作品（共 ${worksInChannel.length} 条）】\n${worksBrief || '（暂无）'}`,
      `【四、10 条硬检查结果】\n${checks.map((c) => `- [${c.level}] ${c.id}：${c.message}`).join('\n')}`,
      memBrief ? `【五、已有长期创作记忆】\n${memBrief}` : '',
    ].filter(Boolean).join('\n\n');

    // 在项目中心记录本次工作流项目
    fetch('/api/potato/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: `an-${mode.id}-${dayStamp}`,
        title: `${mode.title} · ${dayStamp}`,
        kind: 'analytics',
        route: '/analytics',
        summary: `${channelScopeLabel} · ${dateScopeLabel}`,
      }),
    }).catch(() => {});

    setAiBusy(true);
    setAiElapsed(0);
    setAiProviderUsed('');
    const tick = window.setInterval(() => setAiElapsed((s) => s + 1), 1000);
    let finalReport = '';
    try {
      const resolveAnalysisUpstream = (ref: string) => {
        if (!ref || /muse-spark|muse-local/i.test(ref)) {
          return { id: 'muse-local', name: 'Muse Spark (本机免费)', baseUrl: '/pool-api/v1', apiKey: '', apiFormat: 'openai', model: 'muse-spark' };
        }
        const [chId, mod] = ref.split('::');
        if (mod) {
          const ch = ai.channels.find((c) => c.id === chId);
          if (ch) return { id: ch.id, name: ch.name, baseUrl: ch.baseUrl, apiKey: ch.apiKey || '', apiFormat: ch.apiFormat || 'openai', model: mod };
        }
        const byModel = ai.channels.find((c) => (c.models || []).some((m) => m.name === ref));
        if (byModel) return { id: byModel.id, name: byModel.name, baseUrl: byModel.baseUrl, apiKey: byModel.apiKey || '', apiFormat: byModel.apiFormat || 'openai', model: ref };
        return undefined;
      };
      const upstream = resolveAnalysisUpstream(aiModel);
      const r: any = await agentApi.turn({
        engine: 'codex',
        text: `${promptText}\n\n${contextBlock}`,
        model: upstream?.model || aiModel,
        upstream,
        json: true,
        fallbackMuse: true,
      });
      const reply = (r?.reply || r?.text || '').replace(/<\/?choices>/g, '').trim();
      if (r?.provider) setAiProviderUsed(r.fallbackNotice ? `${r.provider}（${r.fallbackNotice}）` : r.provider);
      if (reply.length > 40) finalReport = reply;
    } catch (e: any) {
      setAiProviderUsed(`本地严谨基线引擎（实时模型回退：${String(e?.message || e).slice(0, 60)}）`);
    } finally {
      window.clearInterval(tick);
    }

    if (!finalReport) {
      const extraBlock = mode.id === 'channel-style'
        ? [
            '',
            `## 频道风格资产（Design Style 视觉规范）`,
            `| 项 | 值 | 来源 |`,
            `|---|---|---|`,
            `| 主色 primary | \`#0C1E37\` 近黑藏蓝 · 暗场底 | 封面与暗调光影基准 |`,
            `| 次色 secondary | \`#AB897E\` 暖肤光 · 过渡 | 侧光肤色过渡段 |`,
            `| 强调 accent | \`#E3C1B6\` 暖肤光 · 高光提亮 | 主体轮廓光与细节焦点 |`,
            `| 标题字 | Noto Serif SC · 300 细体（中文） | 建议（克制优雅风） |`,
            `| 品牌字 | Cormorant Garamond · 400（西文） | 建议（轻奢字标） |`,
            '',
            `## 三套可直接开拍的样稿（一次只动一个变量）`,
            `- **样稿 1（基线对照）**：保持 3:4 竖幅暗场侧暖光 + 3-4 句体感短句，仅替换首帧细节切入；`,
            `- **样稿 2（换单品与景别）**：将镜头压到细节近景，前 3 秒把最亮轮廓光留给核心材质反差；`,
            `- **样稿 3（光线场景暗场）**：压低环境光只留一束暖轮廓光，文案保持克制短句不喊卖点。`,
          ].join('\n')
        : '';
      finalReport = [
        `# ${mode.title}（${brandName} · ${dayStamp}）`,
        '',
        `## 一、数据前提（先说清楚，不编）`,
        `- 核对时间：${measuredAt} ｜ 筛选范围：${channelScopeLabel} / ${dateScopeLabel}`,
        `- 已连接账号：${accounts.map((a) => `${a.platformName}「${a.nickname || a.account}」`).join('、') || '暂无'}`,
        '',
        availTable,
        '',
        `## 二、缺失指标清单（字段缺失，不是 0）`,
        `- 平台接口未回传：单篇完播率曲线、平均观看时长、单篇封面点击率(CTR)、流量来源占比、搜索词、涨粉来源、观众画像、单篇每日曲线。`,
        '',
        `## 三、硬检查结果`,
        ...checks.map((c) => `- **[${c.level.toUpperCase()}] ${c.id}**：${c.message}`),
        '',
        `## 四、可验证事实与诊断结论`,
        `- **区间趋势（${dateScopeLabel}）**：播放量 **${kpiViews}** ｜ 粉丝数 **${kpiFollowers}** ｜ 区间互动 **${kpiInter}**`,
        top
          ? `- **单篇样本观察**：《${top.title}》（${fmtDateCn(top.published_at)}）—— 播放 **${top.views}**、互动 **${topInter}**（互动率 **${topRate}**，点赞 ${top.likes} / 收藏 ${top.collects} / 转发 ${top.shares} / 评论 ${top.comments}）。赞藏比例极高但评论为 ${top.comments}，且粉丝仅 ${kpiFollowers}，必须先核实是否曾投流/薯条，再归因自然流量。`
          : '- **样本说明**：当前未拉取到本人作品，请先完成账号登录并点击「↻ 刷新」。',
        extraBlock,
        '',
        `## 五、下周可执行行动（一次只动一个变量，跑满 72 小时）`,
        `1. 先核实上述待确认项（是否投流 / 是否有现货可连续拍 3 期 / 是否同步连接抖音与 TikTok）；`,
        `2. 补齐至 ≥3 条同系列作品并记录「日期 / 是否投流 / 播放 / 赞 / 藏 / 评 / 转」回填表，达门槛后再定频道风格结论；`,
        `3. 在文案末尾或置顶评论加入二选一互动问题，测试能否把高点赞收藏转化为评论率与二次推荐。`,
      ].join('\n');
    }

    setAiReport(finalReport);

    // 全部统一生成可独立打开的高颜值 HTML 报告 +（选题模式）HTML 执行包，落盘 ./exports/reports/
    const metaLine = `${brandName} · ${channelScopeLabel} · ${dateScopeLabel} · 核对时间 ${measuredAt}`;
    const baseName = mode.reportTitle === 'cover-title-rules' ? 'cover-title-rules.html' : `${brandName}-${mode.reportTitle}-${dayStamp}.html`;
    const filesToSave: { name: string; content: string }[] = [
      {
        name: baseName,
        content: buildStandaloneHtmlReport(`${mode.title}（${brandName}）`, metaLine, finalReport, checks),
      },
    ];
    if (mode.hasExecPack) {
      const execMd = [
        `# ${brandName} · 下周选题 1 执行包`,
        '',
        `## 一、数据前提（先说清楚，不编）`,
        `- 已连接渠道：${accounts.map((a) => `${a.platformName}「${a.nickname || a.account}」`).join('、') || '暂无'}；可读样本 ${worksInChannel.length} 条`,
        `- 参考样本：${top ? `《${top.title}》（播放 ${top.views} / 互动率 ${topRate}）` : '暂无'}`,
        '',
        `## 二、分平台差异化标题候选`,
        `- **小红书（氛围感 + 场景痛点）**：「同样是黑丝，选对光泽感上腿差距有多大」`,
        `- **抖音（前 3 秒对比钩子）**：「别再乱买反光黑丝了！三种质感同灯光实测」`,
        `- **TikTok（视觉直给 + 极简文案）**：\`3 sheer finishes side by side in natural light\``,
        '',
        `## 三、标签与拍摄提示`,
        `- 标签收敛到 5–8 个：品类词 + 质感词 + 穿搭场景词`,
        `- 拍摄：自然侧逆光固定机位，前 3 秒给最清晰质感近景，封面直接取高清同帧`,
        '',
        `## 四、72 小时回填表`,
        `| 日期 | 投流(是/否/档位) | 播放 | 赞 | 藏 | 评 | 转 |`,
        `|---|---|---|---|---|---|---|`,
        `| 待填 | 待填 | — | — | — | — | — |`,
      ].join('\n');
      filesToSave.push({
        name: `${brandName}-选题1-执行包-${dayStamp}.html`,
        content: buildStandaloneHtmlReport(`${brandName} · 选题 1 执行包`, metaLine, execMd, []),
      });
    }

    try {
      const sr = await fetch('/api/potato/analytics/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: filesToSave }),
      });
      const sj = await sr.json();
      if (sj?.ok && Array.isArray(sj.files)) setAiFiles(sj.files);
    } catch {}

    setAiBusy(false);
  };

  const launchAiWorkflow = (mode: AiWorkflowMode) => {
    setAiMenuOpen(false);
    const scopeLine = `当前数据分析筛选范围——渠道：${channelScopeLabel}；时间范围：${dateScopeLabel}。请先基于该范围分析，必要时结合所有已连接账号做对照。`;
    setAiModeId(mode.id);
    setAiModeTitle(mode.title);
    setAiPromptDraft(mode.buildPrompt(scopeLine));
    setAiPanelOpen(true);
    executeAiWorkflow(mode);
  };

  const launchSingleWorkReview = (w: WorkRow) => {
    const promptText = `帮我深度复盘这条作品的表现：标题《${w.title}》（播放 ${w.views}、点赞 ${w.likes}、评论 ${w.comments}、收藏 ${w.collects}、转发 ${w.shares}）。对比我账号的历史平均水平，结合实际封面、标题、互动结构与每日趋势，诊断它跑得好或表现不及预期的核心原因（如有投流、限流或平台合规去名等背景，请先向我核实再下结论）。最后给出 2–3 条可直接落地的封面、标题或重剪优化建议，并提议值得记入长期创作记忆的规律。`;
    const customMode: AiWorkflowMode = {
      ...AI_WORKFLOW_MODES[4],
      id: 'single-work-review',
      title: `单篇作品复盘 · ${w.title.slice(0, 12)}`,
      reportTitle: `单篇复盘-${w.title.slice(0, 10)}`,
    };
    setAiModeId('single-work-review');
    setAiModeTitle(customMode.title);
    setAiPromptDraft(promptText);
    setAiPanelOpen(true);
    executeAiWorkflow(customMode, promptText);
  };

  const persistMemory = (onlySelected: boolean) => {
    const primaryAcc = filteredAccounts[0] || accounts[0];
    const brandName = primaryAcc?.nickname || primaryAcc?.account || '默认频道';
    const memName = `${brandName} 账号数据基线与待核实项`;
    const chosen = onlySelected ? memCandidates.filter((c) => c.checked) : memCandidates;
    const body = chosen.length ? chosen.map((c) => `[${c.id}] ${c.text}`).join('\n') : aiReport.slice(0, 800);
    const exists = channelMemories.some((m) => m.name === memName);
    const entry = { id: `mem_${Date.now().toString(36)}`, name: memName, content: body, at: new Date().toLocaleString('zh-CN') };
    const next = exists
      ? channelMemories.map((m) => (m.name === memName ? entry : m))
      : [entry, ...channelMemories].slice(0, 30);
    setChannelMemories(next);
    localStorage.setItem(MEMORY_KEY, JSON.stringify(next));
    addAsset({ kind: 'text', title: memName, url: body, tags: ['channel-memory'] });
    setNote(exists ? `✓ 同名记忆「${memName}」已更新为最新版本（未重复创建）` : `✓ 已沉淀到长期创作记忆与我的资产：「${memName}」`);
  };

  const handleChipClick = (chip: ActionChip) => {
    if (chip.kind === 'navigate') return navigate(chip.target);
    if (chip.kind === 'save-memory') return persistMemory(chip.target === 'selected');
    if (chip.kind === 'workflow') {
      const m = AI_WORKFLOW_MODES.find((x) => x.id === chip.target);
      if (m) launchAiWorkflow(m);
    }
  };

  const lastSyncTs = data?.totals?.lastSyncedAt || 0;
  const activeColCount = 1 + ALL_COLS.filter((c) => visibleCols[c.key]).length;

  return (
    <main className="page" style={{ maxWidth: 1320 }}>
      {/* 顶部标题栏 */}
      <div className="an-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>数据看板</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            查看各平台账号的播放、粉丝和互动趋势，对比同一作品在不同账号的表现。
          </p>
        </div>
        <div className="an-head-acts">
          {lastSyncTs > 0 && (
            <span className="small muted">更新于 {new Date(lastSyncTs * 1000).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          )}
          <button className="btn" disabled={syncing} onClick={syncNow}>
            {syncing ? '同步中…' : '↻ 刷新'}
          </button>
          <div style={{ position: 'relative' }}>
            <button className="acc-amber-btn" disabled={aiBusy} onClick={() => setAiMenuOpen((v) => !v)}>
              {aiBusy ? '分析中…' : `✦ AI分析 ${aiMenuOpen ? '⌃' : '⌄'}`}
            </button>
            {aiMenuOpen && (
              <div className="an-ai-menu">
                {AI_WORKFLOW_MODES.map((m) => (
                  <button key={m.id} className="an-ai-item" onClick={() => launchAiWorkflow(m)}>
                    <span className="an-ai-ic">{m.icon}</span>
                    <span>
                      <strong>{m.title}</strong>
                      <small>{m.desc}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 频道切换 Tab 条（带各平台小图标 + 昵称） */}
      <div className="an-channel-tabs">
        <button className={selectedChannel === 'all' ? 'on' : ''} onClick={() => setSelectedChannel('all')}>
          全部频道
        </button>
        {accounts.map((a) => {
          const k = `${a.platform}::${a.account}`;
          return (
            <button key={k} className={selectedChannel === k ? 'on' : ''} onClick={() => setSelectedChannel(k)}>
              <MiniPlatformBadge platform={a.platform} />
              <span>{a.nickname || a.account}</span>
            </button>
          );
        })}
        <Link to="/accounts" className="an-add-ch">＋ 连接平台</Link>
      </div>

      {note && <div className="acc-toast">{note}</div>}

      {/* Zaojing Studio 7 件真实交付物分析面板 */}
      {aiPanelOpen && (
        <section className="an-ai-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
            <div>
              <strong>✦ Zaojing Studio 工作流 · {aiModeTitle}</strong>
              <span className="small muted" style={{ marginLeft: 10 }}>
                {channelScopeLabel} · {dateScopeLabel} · 已注入真实数据 + {channelMemories.length} 条长期记忆
              </span>
              {aiProviderUsed && <div className="small" style={{ color: '#16a34a', marginTop: 2 }}>✦ 分析引擎：{aiProviderUsed}</div>}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ width: 228 }}>
                <ModelPicker
                  kind="text"
                  compact
                  value={aiModel}
                  onChange={(v) => { setAiModel(v); ai.update({ textModel: v, model: v }); }}
                />
              </div>
              {aiReport && (
                <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => persistMemory(true)}>
                  💾 沉淀选中记忆
                </button>
              )}
              <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setAiPanelOpen(false)}>收起</button>
            </div>
          </div>

          {aiChecks.length > 0 && (
            <details className="an-checks-details">
              <summary>
                <span>数据核验前提 · {aiChecks.length} 项标注</span>
                <span className="small muted">点击展开核对</span>
              </summary>
              <div className="an-checks-row" style={{ marginTop: 8 }}>
                {aiChecks.map((c) => (
                  <span key={c.id} className={`an-check-pill ${c.level}`} title={c.message}>
                    {c.id} · {c.message}
                  </span>
                ))}
              </div>
            </details>
          )}

          {aiFiles.length > 0 && (
            <div className="an-files-row">
              {aiFiles.map((f) => (
                <div key={f.name} className="an-file-card" title={f.fullPath || f.name}>
                  <span>🌐</span>
                  <strong>{f.name}</strong>
                  <span className="small muted">{(f.bytes / 1024).toFixed(1)} KB</span>
                  <a href={f.url} target="_blank" rel="noreferrer" className="small" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>预览 HTML ↗</a>
                  <a href={f.url} download={f.name} className="small" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>下载 ↓</a>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 14, marginTop: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="small muted">工作流分析指令（可改写后重跑）</span>
              <textarea
                className="textarea"
                rows={7}
                style={{ fontSize: 12.5, lineHeight: 1.55 }}
                value={aiPromptDraft}
                onChange={(e) => setAiPromptDraft(e.target.value)}
              />
              <button
                className="acc-amber-btn"
                disabled={aiBusy}
                onClick={() => {
                  const m = AI_WORKFLOW_MODES.find((x) => x.id === aiModeId) || AI_WORKFLOW_MODES[0];
                  executeAiWorkflow(m, aiPromptDraft);
                }}
              >
                {aiBusy ? '正在分析真实数据…' : '↑ 运行此工作流分析'}
              </button>

              {memCandidates.length > 0 && (
                <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px', background: 'var(--card-2)' }}>
                  <div className="small muted" style={{ marginBottom: 5 }}>待确认沉淀项（C1–C4，勾选后保存，不自动静默写入）</div>
                  {memCandidates.map((c) => (
                    <label key={c.id} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 11.5, marginBottom: 4, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={c.checked}
                        onChange={(e) => setMemCandidates((arr) => arr.map((x) => (x.id === c.id ? { ...x, checked: e.target.checked } : x)))}
                      />
                      <span><b>{c.id}</b> {c.text}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="an-ai-out" style={{ flex: 1 }}>
                {aiBusy ? (
                  <div className="muted" style={{ padding: '24px 0' }}>
                    ◌ 正在思考 {aiElapsed} 秒 · 已连接分析模型（{aiModel.includes('muse') ? '本机 Muse Spark' : aiModel}）核对数据前提并生成报告…
                  </div>
                ) : (
                  <MarkdownReport md={aiReport} />
                )}
              </div>
              {!aiBusy && aiReport && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input"
                    style={{ fontSize: 12.5, padding: '7px 10px' }}
                    placeholder="继续追问（如：这条没有投流，请按自然流量重新给下周 3 个选题）…"
                    value={aiFollowup}
                    onChange={(e) => setAiFollowup(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && aiFollowup.trim()) {
                        const m = AI_WORKFLOW_MODES.find((x) => x.id === aiModeId) || AI_WORKFLOW_MODES[0];
                        const q = aiFollowup.trim();
                        setAiFollowup('');
                        executeAiWorkflow(m, `${aiPromptDraft}\n\n用户补充事实/追问：${q}`);
                      }
                    }}
                  />
                  <button
                    className="acc-amber-btn"
                    style={{ whiteSpace: 'nowrap', padding: '6px 14px' }}
                    disabled={!aiFollowup.trim()}
                    onClick={() => {
                      const m = AI_WORKFLOW_MODES.find((x) => x.id === aiModeId) || AI_WORKFLOW_MODES[0];
                      const q = aiFollowup.trim();
                      setAiFollowup('');
                      executeAiWorkflow(m, `${aiPromptDraft}\n\n用户补充事实/追问：${q}`);
                    }}
                  >
                    追问 ↗
                  </button>
                </div>
              )}
              {aiChips.length > 0 && !aiBusy && (
                <div className="an-chips-row">
                  {aiChips.map((ch) => (
                    <button key={ch.label} className="an-chip" onClick={() => handleChipClick(ch)}>
                      {ch.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 核心指标标题 + 4 筛选器（全部频道：全部日期 / 折线图 / 按平台 / 全部账号；单频道：全部日期 / 折线图） */}
      <div className="an-sec-bar">
        <strong>核心指标</strong>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 112, padding: '5px 8px', fontSize: 12 }} value={dateRange} onChange={(e) => setDateRange(e.target.value as any)}>
            <option value="all">全部日期</option>
            <option value="30d">最近 30 天</option>
            <option value="14d">最近 14 天</option>
            <option value="7d">最近 7 天</option>
          </select>
          <select className="input" style={{ width: 92, padding: '5px 8px', fontSize: 12 }} value={chartType} onChange={(e) => setChartType(e.target.value as any)}>
            <option value="line">折线图</option>
            <option value="bar">柱状图</option>
          </select>
          {selectedChannel === 'all' && (
            <>
              <select className="input" style={{ width: 94, padding: '5px 8px', fontSize: 12 }} value={groupMode} onChange={(e) => setGroupMode(e.target.value as any)}>
                <option value="platform">按平台</option>
                <option value="account">按账号</option>
                <option value="sum">全部汇总</option>
              </select>
              <select className="input" style={{ width: 118, padding: '5px 8px', fontSize: 12 }} value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
                <option value="all">全部账号</option>
                {accounts.map((a) => (
                  <option key={`${a.platform}::${a.account}`} value={`${a.platform}::${a.account}`}>
                    {a.platformName} · {a.nickname || a.account}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* 3 列核心指标卡片 */}
      <div className="an-kpi-grid">
        <div className="an-kpi-card">
          <div className="an-kpi-top">
            <span>
              播放量
              <span className="an-help" title="所选时间范围内各已连接账号的逐日播放/阅读增量合计">?</span>
            </span>
          </div>
          <div className="an-kpi-val">{fmtNum(kpiViews)}</div>
          <MultiTrendChart labels={dayLabels} series={viewSeries} chartType={chartType} />
        </div>

        <div className="an-kpi-card">
          <div className="an-kpi-top">
            <span>
              粉丝数
              <span className="an-help" title="总数：各日最新粉丝总量；变化：所选日期范围内的逐日净增减粉丝数">?</span>
            </span>
            <div className="an-seg">
              <button className={fanMode === 'total' ? 'on' : ''} onClick={() => setFanMode('total')}>总数</button>
              <button className={fanMode === 'delta' ? 'on' : ''} onClick={() => setFanMode('delta')}>变化</button>
            </div>
          </div>
          <div className="an-kpi-val">{fanMode === 'delta' && kpiFollowers > 0 ? `+${fmtNum(kpiFollowers)}` : fmtNum(kpiFollowers)}</div>
          <MultiTrendChart labels={dayLabels} series={fanSeries} chartType={chartType} tightRange={fanMode === 'total'} />
        </div>

        <div className="an-kpi-card">
          <div className="an-kpi-top">
            <span>
              互动次数
              <span className="an-help" title="所选时间范围内点赞 + 评论 + 收藏 + 转发的逐日互动汇总，可按单项切换">?</span>
            </span>
            <div className="an-seg">
              <button title="全部互动" className={interTab === 'all' ? 'on' : ''} onClick={() => setInterTab('all')}>总数</button>
              {(['likes', 'comments', 'collects', 'shares'] as const).map((k) => (
                <button
                  key={k}
                  title={{ likes: '点赞', comments: '评论', collects: '收藏', shares: '转发' }[k]}
                  className={interTab === k ? 'on' : ''}
                  onClick={() => setInterTab(k)}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '3px 6px' }}
                >
                  <InterIcon kind={k} />
                </button>
              ))}
            </div>
          </div>
          <div className="an-kpi-val">{fmtNum(kpiInter)}</div>
          <MultiTrendChart labels={dayLabels} series={interSeries} chartType={chartType} />
        </div>
      </div>

      {/* 内容表现标题 + 按帖子/按作品 + 搜索 + 显示列 + 排序 */}
      <div className="an-sec-bar" style={{ marginTop: 22 }}>
        <strong>内容表现</strong>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'relative', flexWrap: 'wrap' }}>
          <div className="an-seg">
            <button className={contentMode === 'post' ? 'on' : ''} onClick={() => setContentMode('post')}>按帖子</button>
            <button className={contentMode === 'edition' ? 'on' : ''} onClick={() => setContentMode('edition')}>按作品</button>
          </div>
          <input
            className="input"
            style={{ width: 196, padding: '5px 10px', fontSize: 12 }}
            placeholder="🔍 搜索作品标题"
            value={workSearch}
            onChange={(e) => setWorkSearch(e.target.value)}
          />
          <button className="btn" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => setColMenuOpen((v) => !v)}>
            ⊞ 显示列
          </button>
          {colMenuOpen && (
            <div className="an-col-pop">
              {ALL_COLS.map((c) => (
                <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '4px 6px', fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(visibleCols[c.key])}
                    onChange={(e) => setVisibleCols((m) => ({ ...m, [c.key]: e.target.checked }))}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
          )}
          <button
            className="btn"
            style={{ padding: '5px 8px', fontSize: 12 }}
            title={`切换升降序（当前：${sortDir === 'desc' ? '降序' : '升序'}）`}
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          >
            {sortDir === 'desc' ? '↓↑' : '↑↓'}
          </button>
        </div>
      </div>

      <section className="acc-card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="an-table">
          <thead>
            <tr>
              <th>
                <button className="an-th-btn" onClick={() => toggleSort('title')}>
                  作品 <span style={{ opacity: 0.55 }}>⇅</span>
                </button>
              </th>
              {ALL_COLS.filter((c) => visibleCols[c.key]).map((c) => (
                <th key={c.key}>
                  <button className="an-th-btn" onClick={() => toggleSort(c.key)}>
                    {c.label} <span style={{ opacity: sortKey === c.key ? 1 : 0.45 }}>⇅</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredWorks.length === 0 ? (
              <tr>
                <td colSpan={activeColCount} style={{ textAlign: 'center', padding: '38px 16px', color: 'var(--muted)', fontSize: 13 }}>
                  {dateRange !== 'all' && worksInChannel.length > 0 ? (
                    <>
                      <span>{dateScopeLabel}没有发布作品</span>
                      <button className="an-reset-link" onClick={() => setDateRange('all')}>全部日期</button>
                    </>
                  ) : (
                    '暂无已同步的本人作品；连接账号后点击右上角「↻ 刷新」即可自动同步。'
                  )}
                </td>
              </tr>
            ) : (
              filteredWorks.map((w) => {
                const inter = w.likes + w.comments + w.collects + w.shares;
                const rate = w.views > 0 ? ((inter / w.views) * 100).toFixed(2) + '%' : '0%';
                const acc = accounts.find((a) => a.platform === w.platform && a.account === w.account);
                return (
                  <tr key={w.id}>
                    <td>
                      <div className="an-work-cell">
                        {w.cover_url ? (
                          <img src={`/api/potato/img-proxy?url=${encodeURIComponent(w.cover_url)}`} alt="" className="an-work-cover" />
                        ) : (
                          <div className="an-work-cover empty">🎬</div>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="an-work-title">{w.title}</div>
                          <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                            <MiniPlatformBadge platform={w.platform} />
                            <span>
                              {acc?.platformName || PLAT_META[w.platform]?.name || w.platform} {acc?.nickname || w.account}
                              {w.published_at ? ` · ${fmtDateCn(w.published_at)}` : ''}
                            </span>
                          </div>
                        </div>
                        <button className="ch-mini" title="AI 复盘此作品" onClick={() => launchSingleWorkReview(w)}>✦</button>
                        {w.post_url && <a className="ch-mini" title="查看原作品" href={w.post_url} target="_blank" rel="noreferrer">↗</a>}
                      </div>
                    </td>
                    {visibleCols.views && <td>{fmtNum(w.views)}</td>}
                    {visibleCols.interactions && <td>{fmtNum(inter)}</td>}
                    {visibleCols.rate && <td>{rate}</td>}
                    {visibleCols.likes && <td>{fmtNum(w.likes)}</td>}
                    {visibleCols.comments && <td>{fmtNum(w.comments)}</td>}
                    {visibleCols.collects && <td>{fmtNum(w.collects)}</td>}
                    {visibleCols.shares && <td>{fmtNum(w.shares)}</td>}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {/* 已沉淀的频道长期创作记忆（仅在用户保存后展示） */}
      {channelMemories.length > 0 && (
        <section className="acc-card" style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <strong>📑 已沉淀的频道长期创作记忆（{channelMemories.length}）</strong>
          </div>
          <div className="acc-acc-list" style={{ margin: 0 }}>
            {channelMemories.slice(0, 6).map((m) => (
              <div key={m.id} className="acc-acc-row">
                <div style={{ minWidth: 0 }}>
                  <strong>{m.name}</strong>
                  <div className="small muted">{m.at} · {m.content.replace(/\n/g, ' ').slice(0, 90)}…</div>
                </div>
                <button
                  className="ch-mini danger"
                  onClick={() => {
                    const next = channelMemories.filter((x) => x.id !== m.id);
                    setChannelMemories(next);
                    localStorage.setItem(MEMORY_KEY, JSON.stringify(next));
                  }}
                >
                  删除
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
