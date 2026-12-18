/**
 * MediaSpecBar —— 漫剧 / 视频 / 图片平台规格快选条 & 一键多规格转换器（Windows + macOS 双端通用）
 */
import { useState } from 'react';
import {
  DRAMA_SPECS,
  IMAGE_QUALITY_TIERS,
  IMAGE_RATIOS,
  IMAGE_SPECS,
  VIDEO_SPECS,
  resolveImagePixels,
  type ImageQualityTier,
  type MediaSpec,
  type MediaSpecKind,
} from '../lib/mediaSpecs';

type BarProps = {
  kind: MediaSpecKind;
  activeRatio?: string;
  onSelect: (spec: MediaSpec) => void;
};

export function MediaSpecBar({ kind, activeRatio, onSelect }: BarProps) {
  const list = kind === 'drama' ? DRAMA_SPECS : kind === 'video' ? VIDEO_SPECS : IMAGE_SPECS;
  const [pickedId, setPickedId] = useState<string>('');
  const active = list.find((s) => s.id === pickedId) || list.find((s) => s.ratio === activeRatio) || list[0];
  const [tier, setTier] = useState<ImageQualityTier>('1080p');
  const [customW, setCustomW] = useState<number>(active.width);
  const [customH, setCustomH] = useState<number>(active.height);

  const emitCustom = (w: number, h: number, ratioStr?: string, labelStr?: string) => {
    const cw = Math.max(256, Math.min(4096, Math.round(w) || 1080));
    const ch = Math.max(256, Math.min(4096, Math.round(h) || 1920));
    setCustomW(cw);
    setCustomH(ch);
    onSelect({
      ...active,
      id: `custom-${cw}x${ch}`,
      name: labelStr || `自定义规格 ${cw}×${ch}`,
      ratio: ratioStr || active.ratio,
      width: cw,
      height: ch,
    });
  };

  const applyTier = (nextTier: ImageQualityTier) => {
    setTier(nextTier);
    const px = resolveImagePixels(nextTier, active.ratio);
    setPickedId('');
    emitCustom(px.width, px.height, active.ratio, `${nextTier} (${active.ratio})`);
  };

  return (
    <div style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card-2)', marginBottom: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 7, gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600 }}>
          {kind === 'drama' ? '漫剧工业规格与尺寸预设' : kind === 'video' ? '视频平台规格与尺寸预设' : '图片 / 封面规格与尺寸预设'}
        </span>
        <span className="num small muted">
          {customW}×{customH} px · {active.ratio}{active.fps ? ` · ${active.fps}fps` : ''}
        </span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {list.map((s) => {
          const isOn = s.id === active.id && customW === s.width && customH === s.height;
          return (
            <button
              key={s.id}
              type="button"
              className="btn"
              style={{
                padding: '4px 9px',
                fontSize: 11.5,
                background: isOn ? 'var(--cta-bg)' : 'var(--card)',
                color: isOn ? 'var(--cta-fg)' : 'var(--fg-2)',
                borderColor: isOn ? 'transparent' : 'var(--line)',
              }}
              onClick={() => {
                setPickedId(s.id);
                setCustomW(s.width);
                setCustomH(s.height);
                onSelect(s);
              }}
            >
              <span>{s.name}</span>
              <span className="num" style={{ opacity: 0.72, fontSize: 10.5 }}>{s.width}×{s.height}</span>
            </button>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--line)', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
          <span className="small muted">清晰度：</span>
          {IMAGE_QUALITY_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn ${tier === t.id ? 'primary' : ''}`}
              style={{ padding: '2px 8px', fontSize: 11 }}
              onClick={() => applyTier(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 5, flexWrap: 'nowrap' }}>
          <span className="small muted">自定义尺寸 (px)：</span>
          <input
            type="number"
            className="input num"
            min={256}
            max={4096}
            step={16}
            value={customW}
            onChange={(e) => emitCustom(Number(e.target.value), customH)}
            style={{ width: 76, height: 26, padding: '2px 6px', fontSize: 11.5 }}
            aria-label="宽度像素"
          />
          <span className="small muted">×</span>
          <input
            type="number"
            className="input num"
            min={256}
            max={4096}
            step={16}
            value={customH}
            onChange={(e) => emitCustom(customW, Number(e.target.value))}
            style={{ width: 76, height: 26, padding: '2px 6px', fontSize: 11.5 }}
            aria-label="高度像素"
          />
        </div>
      </div>
      <div className="small muted" style={{ marginTop: 5, fontSize: 11.5 }}>
        安全区提示：{active.safeZoneNote}
      </div>
    </div>
  );
}

/** 一站式多平台视频 / 图片规格转换器（调用本机跨平台 FFmpeg 转视频 + 浏览器 Canvas2D 无损转图片） */
export function MediaSpecConverter({
  studioVideos,
  onConvertedVideo,
}: {
  studioVideos: { name: string; fullPath: string; url: string; sizeMB: number }[];
  onConvertedVideo?: (v: { name: string; fullPath: string; url: string; sizeMB: number }) => void;
}) {
  const [tab, setTab] = useState<'video' | 'image'>('video');
  const [vidPath, setVidPath] = useState(studioVideos[0]?.fullPath || '');
  const [vidSpecId, setVidSpecId] = useState(DRAMA_SPECS[0].id);
  const [fitMode, setFitMode] = useState<'crop' | 'blur' | 'pad'>('blur');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [outVid, setOutVid] = useState<{ name: string; fullPath: string; url: string; sizeMB: number; spec: string } | null>(null);

  // 图片无损规格转换（Canvas2D，Windows / macOS 通用零延迟，支持 720p / 1080p / 2K / 4K 任意比例）
  const [imgSrc, setImgSrc] = useState('/ecommerce/ecom-poster.jpg');
  const [imgSpecId, setImgSpecId] = useState(IMAGE_SPECS[0].id);
  const [imgQuality, setImgQuality] = useState<ImageQualityTier | 'preset'>('preset');
  const [imgRatio, setImgRatio] = useState<string>('3:4');
  const [imgFit, setImgFit] = useState<'cover' | 'contain'>('cover');
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [outImgUrl, setOutImgUrl] = useState('');

  const allVidSpecs = [...DRAMA_SPECS, ...VIDEO_SPECS];
  const curVidSpec = allVidSpecs.find((s) => s.id === vidSpecId) || DRAMA_SPECS[0];
  const presetImgSpec = IMAGE_SPECS.find((s) => s.id === imgSpecId) || IMAGE_SPECS[0];
  const curImgSpec: MediaSpec = imgQuality === 'preset'
    ? presetImgSpec
    : (() => {
        const px = resolveImagePixels(imgQuality, imgRatio);
        return {
          id: `img-${imgQuality.toLowerCase()}-${imgRatio.replace(':', 'x')}`,
          kind: 'image',
          name: `${imgQuality} 精确像素 (${imgRatio})`,
          platform: `${imgQuality} 标准`,
          ratio: imgRatio,
          width: px.width,
          height: px.height,
          safeZoneNote: `按 ${imgQuality} (${px.width}×${px.height}) 高品质无损重采样导出`,
        };
      })();

  const runVideoConvert = async () => {
    const src = vidPath || studioVideos[0]?.fullPath || '';
    if (!src) { setMsg('请先选择一条站内视频或先导入本地视频'); return; }
    setBusy(true);
    setMsg(`正在调用本机 FFmpeg 将视频转为「${curVidSpec.name}」(${curVidSpec.width}×${curVidSpec.height} · ${curVidSpec.fps || 24}fps)…`);
    try {
      const r = await fetch('/api/potato/media/convert-spec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoPath: src,
          specId: curVidSpec.id,
          specName: curVidSpec.name,
          width: curVidSpec.width,
          height: curVidSpec.height,
          fps: curVidSpec.fps || 24,
          bitrate: curVidSpec.bitrate || '8M',
          fitMode,
        }),
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '转码失败');
      setOutVid({ name: r.name, fullPath: r.fullPath, url: r.url, sizeMB: r.sizeMB, spec: `${curVidSpec.width}×${curVidSpec.height} · ${curVidSpec.fps || 24}fps` });
      setMsg(`✓ 规格转换完成：${r.name}（${r.sizeMB} MB · ${curVidSpec.width}×${curVidSpec.height}），已自动入库可直接发片`);
      onConvertedVideo?.({ name: r.name, fullPath: r.fullPath, url: r.url, sizeMB: r.sizeMB });
    } catch (e: any) {
      setMsg(`规格转换提示：${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const runImageConvert = async () => {
    setBusy(true);
    setMsg('');
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('原图加载失败'));
        img.src = imgSrc;
      });
      const cv = document.createElement('canvas');
      cv.width = curImgSpec.width;
      cv.height = curImgSpec.height;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const scale = imgFit === 'cover'
        ? Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight)
        : Math.min(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
      const dataUrl = cv.toDataURL('image/png');
      setOutImgUrl(dataUrl);
      setMsg(`✓ 已输出精确像素规格 ${curImgSpec.width}×${curImgSpec.height}（${curImgSpec.name}）`);
    } catch (e: any) {
      setMsg(`图片转换失败：${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" style={{ marginBottom: 18 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 15 }}>漫剧 · 视频 · 图片多平台规格转换器（Win &amp; Mac 通用）</h3>
          <p className="small muted" style={{ margin: '3px 0 0' }}>
            一键将任意成片或图片无损转换为红果/抖音 9:16、B站/YouTube 16:9、小红书 3:4、天猫 800×800、详情页 790px 等平台精确规格。
          </p>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className={`btn ${tab === 'video' ? 'primary' : ''}`} onClick={() => setTab('video')}>漫剧 / 视频规格转码</button>
          <button type="button" className={`btn ${tab === 'image' ? 'primary' : ''}`} onClick={() => setTab('image')}>图片 / 封面像素规格</button>
        </div>
      </div>

      {tab === 'video' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.3fr 1fr auto', gap: 8, alignItems: 'end' }}>
            <div>
              <label className="label">选择要转换规格的视频（站内成品库）</label>
              <select className="select" value={vidPath || studioVideos[0]?.fullPath || ''} onChange={(e) => setVidPath(e.target.value)}>
                {studioVideos.length === 0 && <option value="">暂无站内 MP4（请先生成或在发片页导入）</option>}
                {studioVideos.map((v) => (
                  <option key={v.fullPath} value={v.fullPath}>{v.name} ({v.sizeMB} MB)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">目标平台漫剧 / 视频规格</label>
              <select className="select" value={vidSpecId} onChange={(e) => setVidSpecId(e.target.value)}>
                <optgroup label="漫剧工业规格">
                  {DRAMA_SPECS.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.width}×{s.height} · {s.fps}fps)</option>)}
                </optgroup>
                <optgroup label="短视频平台规格">
                  {VIDEO_SPECS.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.width}×{s.height} · {s.fps}fps)</option>)}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="label">画幅适配模式</label>
              <select className="select" value={fitMode} onChange={(e) => setFitMode(e.target.value as any)}>
                <option value="blur">电影高斯模糊填充（推荐）</option>
                <option value="crop">居中智能满屏裁切</option>
                <option value="pad">黑边等比留白不裁切</option>
              </select>
            </div>
            <button type="button" className="btn primary" disabled={busy} onClick={runVideoConvert} style={{ height: 36 }}>
              {busy ? 'FFmpeg 转码中…' : '一键转目标规格'}
            </button>
          </div>
          <div className="small muted">安全区规范：{curVidSpec.safeZoneNote}</div>
          {msg && <div className="small" style={{ color: 'var(--fg-2)' }}>{msg}</div>}
          {outVid && (
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, borderRadius: 10, background: 'var(--card-2)', border: '1px solid var(--line)', flexWrap: 'wrap' }}>
              <video src={outVid.url} controls style={{ maxHeight: 150, maxWidth: 240, borderRadius: 8, background: '#000' }} />
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{outVid.name}</div>
                <div className="small muted num" style={{ marginTop: 4 }}>{outVid.spec} · {outVid.sizeMB} MB</div>
                <div className="mono small muted" style={{ marginTop: 4, wordBreak: 'break-all' }}>{outVid.fullPath}</div>
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  <a className="btn primary" href={outVid.url} download={outVid.name} style={{ padding: '4px 12px', fontSize: 12 }}>下载成片 ↓</a>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr auto', gap: 8, alignItems: 'end' }}>
            <div>
              <label className="label">上传本地图片（或默认用示范图测试）</label>
              <label className="btn" style={{ width: '100%', height: 36, cursor: 'pointer' }}>
                选择电脑本地图片
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const rd = new FileReader();
                    rd.onload = () => setImgSrc(String(rd.result || ''));
                    rd.readAsDataURL(f);
                  }}
                />
              </label>
            </div>
            <div>
              <label className="label">目标图片 / 封面规格</label>
              <select
                className="select"
                value={imgQuality === 'preset' ? imgSpecId : '__tier__'}
                onChange={(e) => {
                  if (e.target.value !== '__tier__') {
                    setImgQuality('preset');
                    setImgSpecId(e.target.value);
                  }
                }}
              >
                {imgQuality !== 'preset' && <option value="__tier__">{curImgSpec.name} ({curImgSpec.width}×{curImgSpec.height})</option>}
                {IMAGE_SPECS.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.width}×{s.height})</option>)}
              </select>
            </div>
            <div>
              <label className="label">构图方式</label>
              <select className="select" value={imgFit} onChange={(e) => setImgFit(e.target.value as any)}>
                <option value="cover">居中裁切满屏</option>
                <option value="contain">等比白底完整保留</option>
              </select>
            </div>
            <button type="button" className="btn primary" disabled={busy} onClick={runImageConvert} style={{ height: 36 }}>
              导出精确规格图
            </button>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="small muted">快捷清晰度：</span>
            {IMAGE_QUALITY_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn ${imgQuality === t.id ? 'primary' : ''}`}
                style={{ padding: '3px 9px', fontSize: 11.5 }}
                onClick={() => setImgQuality(t.id)}
              >
                {t.label}
              </button>
            ))}
            {imgQuality !== 'preset' && (
              <>
                <span className="small muted" style={{ marginLeft: 4 }}>比例：</span>
                {IMAGE_RATIOS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`btn ${imgRatio === r ? 'primary' : ''}`}
                    style={{ padding: '3px 8px', fontSize: 11.5 }}
                    onClick={() => setImgRatio(r)}
                  >
                    {r}
                  </button>
                ))}
              </>
            )}
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">{curImgSpec.safeZoneNote}</span>
            <label className="row small muted" style={{ gap: 5, cursor: 'pointer' }}>
              <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} />
              <span>预览安全区参考框</span>
            </label>
          </div>
          {msg && <div className="small" style={{ color: 'var(--fg-2)' }}>{msg}</div>}
          {outImgUrl && (
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, borderRadius: 10, background: 'var(--card-2)', border: '1px solid var(--line)', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', maxHeight: 190, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line)' }}>
                <img src={outImgUrl} alt="规格导出预览" style={{ maxHeight: 190, display: 'block' }} />
                {showSafeZone && (
                  <div style={{ position: 'absolute', inset: '10% 8% 18% 8%', border: '1.5px dashed rgba(255,255,255,0.85)', borderRadius: 4, pointerEvents: 'none' }} />
                )}
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{curImgSpec.name}</div>
                <div className="small muted num" style={{ marginTop: 4 }}>{curImgSpec.width} × {curImgSpec.height} px · {curImgSpec.ratio}</div>
                <a
                  className="btn primary"
                  style={{ marginTop: 10, padding: '5px 12px', fontSize: 12 }}
                  href={outImgUrl}
                  download={`${curImgSpec.id}-${curImgSpec.width}x${curImgSpec.height}.png`}
                >
                  下载精确规格 PNG ↓
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
