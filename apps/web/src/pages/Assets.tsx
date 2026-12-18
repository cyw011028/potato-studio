import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAssets, isValidMediaUrl } from '../lib/store';
import type { AssetKind } from '../../../../packages/shared/src/types';
import { MediaSpecConverter } from '../components/MediaSpecBar';

const KINDS: { id: AssetKind | 'all' | 'subject' | 'product' | 'scene'; label: string }[] = [
  { id: 'all', label: '全部素材' },
  { id: 'subject', label: '主体/角色' },
  { id: 'product', label: '商品图' },
  { id: 'scene', label: '场景/室内' },
  { id: 'image', label: '全部图片' },
  { id: 'video', label: '视频' },
  { id: 'audio', label: '音频' },
  { id: 'text', label: '文案/脚本' },
];

export default function Assets() {
  const nav = useNavigate();
  const { assets, add, remove } = useAssets();
  const [kind, setKind] = useState<string>('all');
  const [uploadTag, setUploadTag] = useState<'subject' | 'product' | 'scene' | 'general'>('subject');
  const [q, setQ] = useState('');
  const [autoSave, setAutoSave] = useState(true);
  const [tip, setTip] = useState('');
  const [studioVideos, setStudioVideos] = useState<{ name: string; fullPath: string; url: string; sizeMB: number }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadStudioVideos = () => {
    fetch('/api/potato/videos/local-list')
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d?.videos)) setStudioVideos(d.videos); })
      .catch(() => {});
  };

  useEffect(() => {
    loadStudioVideos();
  }, []);

  const shown = useMemo(
    () =>
      assets
        .filter((a) => isValidMediaUrl(a.url))
        .filter((a) => {
          if (kind === 'all') return true;
          if (kind === 'subject' || kind === 'product' || kind === 'scene') {
            return (a.tags || []).includes(kind);
          }
          return a.kind === kind;
        })
        .filter((a) => (!q ? true : `${a.title || ''} ${(a.tags || []).join(' ')}`.toLowerCase().includes(q.toLowerCase()))),
    [assets, kind, q]
  );

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    let count = 0;
    for (const f of Array.from(files)) {
      const url = await new Promise<string>((res) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.readAsDataURL(f);
      });
      const k: AssetKind = f.type.startsWith('image') ? 'image' : f.type.startsWith('video') ? 'video' : f.type.startsWith('audio') ? 'audio' : 'text';
      add({ kind: k, title: f.name, url, bytes: f.size, tags: uploadTag === 'general' ? [] : [uploadTag] });
      count++;
    }
    setTip(`已上传 ${count} 个素材到素材库`);
  };

  const sendToStudio = (a: any, route: string, key: string) => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ title: a.title, url: a.url, kind: a.kind }));
    } catch { /* ignore */ }
    nav(route);
  };

  const exportAll = () => {
    const blob = new Blob([JSON.stringify(assets, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `potato-assets-${Date.now()}.json`;
    a.click();
  };

  return (
    <main className="page">
      <div className="hero-header">
        <div>
          <span className="eyebrow">ASSET LIBRARY · 全工作流共享素材库</span>
          <h1 className="page-title">素材库</h1>
          <p className="page-sub">统一管理主体角色、商品图、室内底图、视频与配音，一键直发电商设计、室内设计、视频生成/复刻与无限画布。</p>
        </div>
        <div className="row">
          <select className="select" style={{ width: 135 }} value={uploadTag} onChange={(e) => setUploadTag(e.target.value as any)}>
            <option value="subject">标签：主体/角色</option>
            <option value="product">标签：商品图</option>
            <option value="scene">标签：场景/室内</option>
            <option value="general">标签：通用</option>
          </select>
          <button className="btn primary" onClick={() => fileRef.current?.click()}>＋ 上传本地素材</button>
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <button className="btn" onClick={exportAll}>导出索引</button>
        </div>
      </div>

      <MediaSpecConverter
        studioVideos={studioVideos}
        onConvertedVideo={(v) => {
          add({ kind: 'video', title: v.name, url: v.url, tags: ['spec'] });
          loadStudioVideos();
        }}
      />

      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="pill-tabs">
          {KINDS.map((k) => (
            <button key={k.id} className={`pill-tab ${kind === k.id ? 'active' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="row">
          <input className="input" style={{ width: 220 }} placeholder="搜索素材名称或标签..." value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="row small muted">
            <input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} /> 生成后自动入库
          </label>
        </div>
      </div>

      {tip && <p className="small" style={{ color: 'var(--accent-2)', marginBottom: 10 }}>{tip}</p>}

      {shown.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 54 }}>
          <p className="muted" style={{ marginBottom: 14 }}>当前分类还没有素材，点上方「＋ 上传本地素材」或在其他工作台生成后会自动归档到这里。</p>
          <button className="btn primary" onClick={() => fileRef.current?.click()}>上传第一批素材</button>
        </div>
      ) : (
        <div className="grid auto">
          {shown.map((a) => (
            <div key={a.id} className="card" style={{ padding: 12 }}>
              {a.kind === 'image' && <img src={a.url} alt="" style={{ width: '100%', height: 156, objectFit: 'cover', borderRadius: 10 }} />}
              {a.kind === 'video' && <video src={a.url} controls style={{ width: '100%', height: 156, objectFit: 'cover', borderRadius: 10 }} />}
              {a.kind === 'audio' && <audio src={a.url} controls style={{ width: '100%', marginTop: 20 }} />}
              {a.kind === 'text' && <p className="mono" style={{ maxHeight: 156, overflow: 'auto', margin: 0 }}>{String(a.url).slice(0, 360)}</p>}
              <div style={{ marginTop: 10, fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title || '(无标题)'}</div>
              <div className="row small muted" style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <div className="row" style={{ gap: 4 }}>
                  <span className="tag">{a.kind}</span>
                  {(a.tags || []).map((t) => <span key={t} className="tag ok">{t}</span>)}
                </div>
                <button className="btn ghost small" style={{ padding: '2px 7px' }} onClick={() => remove(a.id)}>删</button>
              </div>
              {a.kind === 'image' && (
                <div className="row" style={{ gap: 5, marginTop: 8 }}>
                  <button className="btn ghost small" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => sendToStudio(a, '/ecommerce', 'potato_ecom_product')}>电商</button>
                  <button className="btn ghost small" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => sendToStudio(a, '/interior', 'potato_interior_base')}>室内</button>
                  <button className="btn ghost small" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => sendToStudio(a, '/video', 'potato_video_ref')}>视频主体</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
