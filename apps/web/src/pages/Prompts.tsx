import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAssets } from '../lib/store';
import type { PromptItem } from '../../../../packages/shared/src/types';

const API = (window as any).__RUNTIME_CONFIG__?.promptsUrl || '/prompts-api';

type Resp = { total: number; items: PromptItem[]; page: number; pageSize: number };

function fastDirectUrl(raw: string): string {
  // 开源通用极速加载：raw.githubusercontent.com 改走全球 jsDelivr HTTP/2 边缘节点；pbs.twimg.com 改取 35KB small 缩略图
  const gh = raw.match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i);
  if (gh) return `https://cdn.jsdelivr.net/gh/${gh[1]}/${gh[2]}@${gh[3]}/${gh[4]}`;
  if (/pbs\.twimg\.com\/media\//i.test(raw)) {
    if (/[?&]name=/.test(raw)) return raw.replace(/([?&]name=)[^&]+/i, '$1small');
    return raw + (raw.includes('?') ? '&name=small' : '?name=small');
  }
  return raw;
}

function buildCoverChain(item: PromptItem): string[] {
  const rawList = [item.coverUrl, ...((item as any).referenceImageUrls || [])].filter(Boolean) as string[];
  const out: string[] = [];
  for (const u of rawList) {
    if (u.startsWith('/') || u.startsWith('data:')) {
      out.push(u);
      continue;
    }
    const direct = fastDirectUrl(u);
    const proxyUrl = `/api/potato/img-proxy?url=${encodeURIComponent(direct)}`;
    // 所有外站封面图统一优先走本机磁盘缓存+代理接口，命中后 <5ms 秒开、彻底消除海外慢源卡顿
    out.push(proxyUrl);
    out.push(direct);
    if (direct !== u) out.push(u);
  }
  return Array.from(new Set(out));
}

function PromptCover({ item }: { item: PromptItem; eager?: boolean }) {
  const candidates = buildCoverChain(item);
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const curUrl = candidates[idx] || '';

  useEffect(() => {
    setIdx(0);
    setLoaded(false);
  }, [item.id]);

  if (!curUrl) {
    return (
      <div
        style={{
          width: '100%',
          height: 168,
          borderRadius: 10,
          background: 'var(--card-2)',
          border: '1px solid var(--line)',
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <span className="tag" style={{ alignSelf: 'flex-start' }}>{item.category_zh || '精选提示词'}</span>
        <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
          {item.prompt_zh || item.prompt}
        </div>
      </div>
    );
  }
  return (
    <div style={{ position: 'relative', width: '100%', height: 168, borderRadius: 10, overflow: 'hidden', background: 'var(--card-2)', border: '1px solid var(--line)' }}>
      {!loaded && (
        <div style={{ position: 'absolute', inset: 0, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <span className="tag" style={{ alignSelf: 'flex-start' }}>{item.category_zh || '精选提示词'}</span>
          <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
            {item.prompt_zh || item.prompt}
          </div>
        </div>
      )}
      <img
        src={curUrl}
        alt={item.title_zh || item.title}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => { setLoaded(false); setIdx((n) => n + 1); }}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: loaded ? 1 : 0, transition: 'opacity 0.14s ease' }}
      />
    </div>
  );
}

const CLEAN_STYLE_TAG_RE = /^(写实|人像|摄影|插画|3D|动漫|漫剧|赛博朋克|电商|海报|产品|建筑|室内|国风|极简|商业|设计|绘本|电影|科幻|创意|风景|美食|UI|图标|Logo|品牌|包装|复古|光影|手绘|二次元|国潮|油画|水彩|扁平|像素)$/i;
function itemCategoryTag(it: PromptItem) {
  const cleanTags = (it.tags || []).filter((t) => CLEAN_STYLE_TAG_RE.test(String(t).trim())).slice(0, 2);
  const pills = Array.from(new Set([it.category_zh || '精选提示词', ...cleanTags]));
  return pills.map((t) => <span key={t} className="tag">{t}</span>);
}

export default function Prompts() {
  const nav = useNavigate();
  const [items, setItems] = useState<PromptItem[]>([]);
  const [total, setTotal] = useState(0);
  const [cats, setCats] = useState<[string, number][]>([]);
  const [tags, setTags] = useState<[string, number][]>([]);
  const [cat, setCat] = useState('全部');
  const [tag, setTag] = useState('全部');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [mode, setMode] = useState<'service' | 'offline'>('service');
  const [note, setNote] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const addAsset = useAssets((s) => s.add);

  const allTotal = cats.reduce((sum, [, n]) => sum + n, 0) || total;

  useEffect(() => {
    (async () => {
      try {
        const [c, t] = await Promise.all([
          fetch(`${API}/v1/categories`).then((r) => r.json()),
          fetch(`${API}/v1/tags`).then((r) => r.json()),
        ]);
        setCats(Object.entries(c.categories || {}).sort((a: any, b: any) => b[1] - a[1]) as [string, number][]);
        const dedupMap = new Map<string, [string, number]>();
        for (const [k, v] of Object.entries(t.tags || {}) as [string, number][]) {
          const clean = String(k).trim();
          if (!CLEAN_STYLE_TAG_RE.test(clean)) continue;
          const low = clean.toLowerCase();
          const canon = low === '3d' ? '3D' : low === 'ui' ? 'UI' : low === 'logo' ? 'Logo' : clean;
          const prev = dedupMap.get(low);
          dedupMap.set(low, [canon, Math.max(prev?.[1] || 0, v)]);
        }
        setTags(Array.from(dedupMap.values()).sort((a, b) => b[1] - a[1]).slice(0, 28));
        setMode('service');
      } catch {
        setMode('offline');
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const url = `${API}/v1/prompts?q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}&tag=${encodeURIComponent(tag)}&page=${page}&pageSize=${pageSize}`;
        const r = await fetch(url);
        if (!r.ok) throw new Error(String(r.status));
        const d: Resp = await r.json();
        setItems(d.items || []);
        setTotal(d.total || 0);
        setMode('service');
        setNote('');
      } catch {
        try {
          const all: PromptItem[] = await fetch('/prompts/prompts.json').then((r) => r.json());
          const needle = q.trim().toLowerCase();
          const filtered = all
            .filter((it) => (cat === '全部' ? true : (it.category_zh || '其他') === cat))
            .filter((it) => (tag === '全部' ? true : (it.tags || []).includes(tag)))
            .filter((it) => (!needle ? true : `${it.title_zh || it.title} ${it.prompt_zh || it.prompt} ${(it.tags || []).join(' ')}`.toLowerCase().includes(needle)));
          setCats(
            (Object.entries(all.reduce((m: Record<string, number>, it) => {
              const k = it.category_zh || '其他';
              m[k] = (m[k] || 0) + 1;
              return m;
            }, {})) as [string, number][]).sort((a, b) => b[1] - a[1])
          );
          setTotal(filtered.length);
          setItems(filtered.slice((page - 1) * pageSize, page * pageSize));
          setMode('offline');
          setNote('提示词服务未启动，正在用离线数据（1747 条）');
        } catch (e: any) {
          setNote(`数据未就位：${e.message}`);
        }
      }
    })();
  }, [q, cat, tag, page, pageSize]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  const copy = async (it: PromptItem) => {
    await navigator.clipboard.writeText(it.prompt_zh || it.prompt);
    setCopiedId(it.id);
    setTimeout(() => setCopiedId(''), 1500);
    fetch(`${API}/v1/prompts/${encodeURIComponent(it.id)}/copy`, { method: 'POST' }).catch(() => {});
  };

  const saveToAssets = async (it: PromptItem) => {
    try {
      const r = await fetch(`${API}/v1/prompts/${encodeURIComponent(it.id)}/save`, { method: 'POST' }).then((x) => x.json());
      const a = r.asset || { title: it.title_zh || it.title, text: it.prompt_zh || it.prompt };
      addAsset({ kind: 'text', title: a.title, url: a.text });
    } catch {
      addAsset({ kind: 'text', title: it.title_zh || it.title, url: it.prompt_zh || it.prompt });
    }
  };

  return (
    <main className="page">
      <h1 className="page-title">提示词中心</h1>
      <p className="page-sub">
        库内共 <b>{allTotal}</b> 条精选提示词 · 当前筛选命中 <b>{total}</b> 条 · {mode === 'service' ? '服务端检索 + 本机代理缓存出图' : '离线数据'}
        {note && <span className="muted"> · {note}</span>}
      </p>

      <div className="grid" style={{ gridTemplateColumns: '220px 1fr' }}>
        <aside className="card">
          <span className="label">分类</span>
          {[['全部', allTotal], ...cats].map(([c, n]) => (
            <div
              key={String(c)}
              className="list-item"
              onClick={() => {
                setCat(String(c));
                if (String(c) === '全部') setTag('全部');
                setPage(1);
              }}
              style={cat === String(c) ? { background: 'var(--cta-bg)', color: 'var(--cta-fg)' } : undefined}
            >
              <span className="b" style={cat === String(c) ? { color: 'var(--cta-fg)' } : undefined}>{c}</span>{' '}
              <span className="small muted" style={cat === String(c) ? { color: 'var(--cta-fg)', opacity: 0.78 } : undefined}>{n}</span>
            </div>
          ))}
          <hr className="sep" />
          <span className="label">标签</span>
          <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
            {['全部', ...tags.map(([t]) => t)].slice(0, 26).map((t) => (
              <button
                key={t}
                className={'btn' + (tag === t ? ' primary' : ' ghost')}
                style={{ padding: '3px 8px', fontSize: 12 }}
                onClick={() => { setTag(t); setPage(1); }}
              >
                {t}
              </button>
            ))}
          </div>
        </aside>

        <section>
          <div className="row" style={{ marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="搜索标题、内容、标签或作者"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
            />
            {(cat !== '全部' || tag !== '全部' || q.trim()) && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => { setCat('全部'); setTag('全部'); setQ(''); setPage(1); }}
              >
                清除筛选 ({cat !== '全部' ? cat : ''}{tag !== '全部' ? ` #${tag}` : ''}) ×
              </button>
            )}
            <select
              className="select"
              style={{ width: 120 }}
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              {[12, 24, 48, 96].map((n) => <option key={n} value={n}>{n} 条/页</option>)}
            </select>
          </div>

          <div className="grid auto">
            {items.map((it, idx) => (
              <article key={it.id} className="card">
                <PromptCover item={it} eager={idx < 12} />
                <h3 style={{ marginTop: 10, fontSize: 14 }}>{it.title_zh || it.title}</h3>
                <p className="small">{(it.prompt_zh || it.prompt).slice(0, 120)}…</p>
                <div className="row" style={{ marginTop: 6 }}>
                  {itemCategoryTag(it)}
                </div>
                <div className="row" style={{ marginTop: 10, gap: 6 }}>
                  <button className="btn" onClick={() => copy(it)}>{copiedId === it.id ? '已复制 ✓' : '复制'}</button>
                  <button
                    className="btn primary"
                    onClick={() => {
                      try { sessionStorage.setItem('zaojing_image_prompt', it.prompt_zh || it.prompt); } catch {}
                      nav('/image');
                    }}
                  >
                    去生图
                  </button>
                  <button className="btn ghost" onClick={() => saveToAssets(it)}>存资产</button>
                </div>
              </article>
            ))}
          </div>
          {items.length === 0 && <p className="muted">没有匹配的提示词。</p>}

          <div className="row" style={{ marginTop: 16, justifyContent: 'center' }}>
            <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
            <span className="small muted">{page} / {pages}</span>
            <button className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button>
          </div>
        </section>
      </div>
    </main>
  );
}
