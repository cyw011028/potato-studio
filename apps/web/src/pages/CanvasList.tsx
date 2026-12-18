import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCanvas } from '../lib/store';

export default function CanvasList() {
  const { projects, create, remove, setActive } = useCanvas();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const newCanvas = () => {
    const p = create();
    nav(`/canvas/${p.id}`);
  };

  const importCanvas = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    try {
      const data = JSON.parse(text);
      const st = useCanvas.getState();
      const p = {
        ...(Array.isArray(data) ? data[0] : data),
        id: Math.random().toString(36).slice(2, 10),
        title: (Array.isArray(data) ? data[0] : data).title || '导入的画布',
      };
      useCanvas.setState({ projects: [...st.projects, p], activeId: p.id });
      nav(`/canvas/${p.id}`);
    } catch {
      alert('导入失败：不是合法的画布 JSON');
    }
  };

  return (
    <main className="page">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <p className="small muted">画布库</p>
          <h1 className="page-title" style={{ margin: 0 }}>我的画布</h1>
        </div>
        <div className="row">
          <button className="btn" onClick={() => fileRef.current?.click()}>导入画布</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => importCanvas(e.target.files?.[0])} />
          <button className="btn primary" onClick={newCanvas}>＋ 新建画布</button>
        </div>
      </div>

      <hr className="sep" />

      {projects.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 60 }}>
          <h3>还没有画布</h3>
          <p>新建一个画布后，就可以独立保存节点、连线和画布外观。</p>
          <button className="btn primary" onClick={newCanvas}>＋ 新建画布</button>
        </div>
      ) : (
        <div className="grid auto">
          {projects.map((p) => {
            const imgCount = p.nodes.filter((n) => n.type === 'image' && Boolean(n.metadata?.url || n.assetId)).length;
            const vidCount = p.nodes.filter((n) => n.type === 'video' && Boolean(n.metadata?.url || n.assetId)).length;
            const audCount = p.nodes.filter((n) => n.type === 'audio' && Boolean(n.metadata?.url || n.assetId)).length;
            const coverImg = p.nodes.find((n) => n.type === 'image' && Boolean(n.metadata?.url || n.assetId));
            const coverVid = p.nodes.find((n) => n.type === 'video' && Boolean(n.metadata?.url || n.assetId));
            const coverImgUrl = String(coverImg?.metadata?.url || coverImg?.assetId || '');
            const coverVidUrl = String(coverVid?.metadata?.url || coverVid?.assetId || '');
            return (
              <div key={p.id} className="card" onClick={() => { setActive(p.id); nav(`/canvas/${p.id}`); }} style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ height: 148, borderRadius: 10, overflow: 'hidden', position: 'relative', background: 'var(--card-2)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-2)', fontSize: 12.5, fontWeight: 500 }}>
                  {coverImgUrl ? (
                    <img src={coverImgUrl} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : coverVidUrl ? (
                    <video src={coverVidUrl} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <span>{p.nodes.length} 节点 · {p.connections.length} 连线</span>
                  )}
                  <div style={{ position: 'absolute', left: 8, bottom: 8, display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <span className="tag" style={{ background: 'rgba(15,23,42,0.72)', color: '#fff', border: 'none', fontSize: 10.5 }}>
                      {p.nodes.length} 节点 · {p.connections.length} 连线
                    </span>
                    {imgCount > 0 && <span className="tag" style={{ background: 'rgba(15,23,42,0.72)', color: '#fff', border: 'none', fontSize: 10.5 }}>图片 {imgCount}</span>}
                    {vidCount > 0 && <span className="tag" style={{ background: 'rgba(15,23,42,0.72)', color: '#fff', border: 'none', fontSize: 10.5 }}>视频 {vidCount}</span>}
                    {audCount > 0 && <span className="tag" style={{ background: 'rgba(15,23,42,0.72)', color: '#fff', border: 'none', fontSize: 10.5 }}>配音 {audCount}</span>}
                  </div>
                </div>
                <h3 style={{ margin: 0 }}>{p.title}</h3>
                <div className="row small muted" style={{ justifyContent: 'space-between' }}>
                  <span>{new Date(p.updatedAt).toLocaleString()}</span>
                  <button className="btn ghost" style={{ padding: '2px 8px' }} onClick={(e) => { e.stopPropagation(); remove(p.id); }}>删除</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
