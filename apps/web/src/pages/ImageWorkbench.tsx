import { useRef, useState } from 'react';
import { generateImage } from '../canvas/generate';
import { useAiConfig, useAssets } from '../lib/store';
import ModelPicker from '../components/ModelPicker';
import { MediaSpecBar } from '../components/MediaSpecBar';
import { IMAGE_QUALITY_TIERS, IMAGE_RATIOS, resolveImagePixels, type ImageQualityTier } from '../lib/mediaSpecs';

type Job = { id: string; prompt: string; urls: string[]; state: string; model: string; size: string; tier: ImageQualityTier; at: string };

export default function ImageWorkbench() {
  const [prompt, setPrompt] = useState('');
  const [refs, setRefs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [note, setNote] = useState('');
  const [qualityTier, setQualityTier] = useState<ImageQualityTier>('2K');
  const [ratio, setRatio] = useState<string>('1:1');
  const fileRef = useRef<HTMLInputElement>(null);
  const { imageModel, imageSize } = useAiConfig();
  const addAsset = useAssets((s) => s.add);
  const curModel = imageModel || 'muse-image-协议';
  const targetPx = resolveImagePixels(qualityTier, ratio);
  const effectiveSize = imageSize && imageSize !== 'auto' ? imageSize : `${targetPx.width}x${targetPx.height}`;

  const applyTierAndRatio = (nextTier: ImageQualityTier, nextRatio: string) => {
    setQualityTier(nextTier);
    setRatio(nextRatio);
    const px = resolveImagePixels(nextTier, nextRatio);
    useAiConfig.getState().update({ imageSize: `${px.width}x${px.height}` });
  };

  const downloadExactPixelPng = async (srcUrl: string, sizeStr: string, label: string) => {
    const [tw, th] = sizeStr.split('x').map((n) => Number(n) || 1080);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('图片读取失败'));
        img.src = srcUrl;
      });
      const cv = document.createElement('canvas');
      cv.width = tw;
      cv.height = th;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const scale = Math.max(tw / img.naturalWidth, th / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (tw - dw) / 2, (th - dh) / 2, dw, dh);
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = `potato-${label}-${tw}x${th}.png`;
      a.click();
      setNote(`✓ 已导出精确像素规格 ${tw}×${th} PNG（原图 ${img.naturalWidth}×${img.naturalHeight}）`);
    } catch (e: any) {
      setNote(`导出失败：${e?.message || e}`);
    }
  };

  const onPick = async (files: FileList | null) => {
    if (!files) return;
    const arr = await Promise.all(
      Array.from(files).slice(0, 6).map(
        (f) =>
          new Promise<string>((res) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result));
            r.readAsDataURL(f);
          })
      )
    );
    setRefs((p) => [...p, ...arr].slice(0, 6));
  };

  const generate = async () => {
    if (!prompt.trim()) return setNote('先写提示词');
    setBusy(true);
    setNote(`正在调用 ${curModel} 生成图片（支持本机 Muse 协议直连与多模型渠道）…`);
    try {
      const sizeVal = effectiveSize;
      const urls = await generateImage(
        { type: 'image', prompt: prompt.trim(), model: curModel, size: sizeVal, ratio, count: 1 },
        refs
      );
      const id = `img-${Date.now().toString(36)}`;
      setJobs((j) => [{ id, prompt: prompt.trim(), urls, state: 'succeeded', model: curModel, size: sizeVal, tier: qualityTier, at: new Date().toLocaleTimeString() }, ...j]);
      urls.forEach((u: string) => addAsset({ kind: 'image', title: prompt.trim().slice(0, 20), url: u }));
      setNote(`✓ 完成：${urls.length} 张（请求规格 ${qualityTier} · ${sizeVal}，已存入素材库，支持下方一键导出精确像素 PNG）`);
    } catch (e: any) {
      setNote(`请求失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <h1 className="page-title">生图工作台</h1>
      <p className="page-sub">写下你想要的画面，也可以添一张参考图。</p>

      <div className="grid two">
        <section className="card">
          <h3>｜描述你的画面</h3>
          <MediaSpecBar
            kind="image"
            activeRatio={ratio}
            onSelect={(spec) => {
              setRatio(spec.ratio);
              if (spec.width >= 3000 || spec.height >= 3000) setQualityTier('4K');
              else if (spec.width >= 2000 || spec.height >= 2000) setQualityTier('2K');
              else if (spec.width >= 1080 || spec.height >= 1080) setQualityTier('1080p');
              else setQualityTier('720p');
              useAiConfig.getState().update({ imageSize: `${spec.width}x${spec.height}` });
              setNote(`已套用「${spec.name}」规格（${spec.width}×${spec.height}）`);
            }}
          />
          <span className="label">提示词</span>
          <textarea className="textarea" value={prompt} onChange={(e) => setPrompt(e.target.value)}
            placeholder="例如：暖色阳光下，一瓶香水放在浅色细沙上。" />
          <div className="row small muted" style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <button className="btn ghost" onClick={() => setPrompt('暖色阳光下，一瓶香水放在浅色细沙上，产品静物摄影，浅景深，柔和阴影。')}>填入示例</button>
            <span>{prompt.length} 字</span>
          </div>

          <hr className="sep" />
          <span className="label">参考图（可选，最多 6 张）</span>
          <div className="row">
            <button className="btn" onClick={() => fileRef.current?.click()}>＋ 添加图片</button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPick(e.target.files)} />
            {refs.map((r, i) => (
              <img key={i} src={r} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8 }} />
            ))}
          </div>

          <hr className="sep" />
          <div style={{ marginBottom: 12 }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="label" style={{ margin: 0 }}>清晰度规格（720p / 1080p / 2K / 4K）</span>
              <span className="num small muted">{effectiveSize} px · {ratio}</span>
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {IMAGE_QUALITY_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn ${qualityTier === t.id ? 'primary' : ''}`}
                  style={{ padding: '4px 11px', fontSize: 12 }}
                  title={t.desc}
                  onClick={() => applyTierAndRatio(t.id, ratio)}
                >
                  {t.label}
                </button>
              ))}
              <span className="small muted" style={{ marginLeft: 4 }}>比例：</span>
              {IMAGE_RATIOS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`btn ${ratio === r ? 'primary' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 11.5 }}
                  onClick={() => applyTierAndRatio(qualityTier, r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid two">
            <div>
              <span className="label">模型（已含本机 Muse · 豆包 · 商业模型）</span>
              <ModelPicker kind="image" value={curModel} onChange={(v) => useAiConfig.getState().update({ imageModel: v })} />
            </div>
            <div>
              <span className="label">精确尺寸（可手动微调）</span>
              <select className="select" value={effectiveSize} onChange={(e) => useAiConfig.getState().update({ imageSize: e.target.value })}>
                {[
                  '720p 1:1 (720x720)', '720p 9:16 (720x1280)', '720p 16:9 (1280x720)',
                  '1080p 1:1 (1080x1080)', '1080p 3:4 (1080x1440)', '1080p 9:16 (1080x1920)', '1080p 16:9 (1920x1080)',
                  '2K 1:1 (2048x2048)', '2K 3:4 (1536x2048)', '2K 9:16 (1440x2560)', '2K 16:9 (2560x1440)',
                  '4K 1:1 (4096x4096)', '4K 3:4 (3072x4096)', '4K 9:16 (2160x3840)', '4K 16:9 (3840x2160)',
                  '小红书封面 (1242x1660)', '天猫主图 (800x800)', '详情页切片 (790x1185)',
                ].map((label) => {
                  const val = label.match(/\(([^)]+)\)/)?.[1] || label;
                  return <option key={label} value={val}>{label}</option>;
                })}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <button className="btn primary" disabled={busy} onClick={generate} style={{ width: '100%' }}>
              {busy ? '生成中…' : '✦ 生成图片'}
            </button>
            {note && <p className="small muted" style={{ marginTop: 8 }}>{note}</p>}
          </div>
        </section>

        <section className="card">
          <h3>生成结果</h3>
          {jobs.length === 0 && <p className="muted">还没有作品。</p>}
          {jobs.map((j) => (
            <div key={j.id} style={{ marginBottom: 14 }}>
              <div className="row small muted" style={{ justifyContent: 'space-between' }}>
                <span>{j.prompt.slice(0, 40)}</span>
                <span>{j.at}</span>
              </div>
              <div className="row" style={{ gap: 10, marginTop: 6 }}>
                {j.urls.map((u) => (
                  <div key={u} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <img src={u} alt="" style={{ width: 190, borderRadius: 10, border: '1px solid var(--line)' }} />
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      onClick={() => downloadExactPixelPng(u, j.size, j.tier)}
                    >
                      导出 {j.tier} ({j.size}) PNG ↓
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <hr className="sep" />
          <h3>生成记录</h3>
          {jobs.length === 0 ? <p className="muted">暂无生成记录。</p> : jobs.map((j) => (
            <div key={'r' + j.id} className="row small" style={{ justifyContent: 'space-between' }}>
              <span className="muted">{j.at} · {j.state}</span>
              <span>{j.prompt.slice(0, 30)}</span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
