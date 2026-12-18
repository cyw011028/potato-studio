import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { generateImage } from '../canvas/generate';
import { useAiConfig, useAssets } from '../lib/store';
import ModelPicker from '../components/ModelPicker';
import { IMAGE_QUALITY_TIERS, IMAGE_RATIOS, resolveImagePixels, type ImageQualityTier } from '../lib/mediaSpecs';

type Job = { id: string; prompt: string; urls: string[]; state: string; model: string; size: string; tier: ImageQualityTier; at: string };

const SHOWCASE_PRESETS = [
  {
    id: 'amber-serum',
    title: '琥珀精萃',
    subtitle: '产品静物 · 暖调自然光影',
    img: '/ecommerce/ecom-scene.jpg',
    ratio: '3:4',
    tier: '2K' as ImageQualityTier,
    prompt: '暖色午后斜阳下，一瓶琥珀玻璃滴管精华置于浅米色洞石台面，柔和光影折射，商业级产品静物摄影，85mm 浅景深，极简高级杂志质感，无文字水印。',
  },
  {
    id: 'studio-minimal',
    title: '极简棚拍',
    subtitle: '商业静物 · 纯净柔光布光',
    img: '/ecommerce/ecom-poster.jpg',
    ratio: '1:1',
    tier: '2K' as ImageQualityTier,
    prompt: '极简莫兰迪石材展台上的护肤品主视觉，柔和棚拍顶光与清晰玻璃质感反光，留白构图，高定品牌画册摄影，细节锐利。',
  },
  {
    id: 'vintage-room',
    title: '暖光居室',
    subtitle: '空间摄影 · 焦糖复古自然光',
    img: '/interior/after-vintage.jpg',
    ratio: '16:9',
    tier: '2K' as ImageQualityTier,
    prompt: '午后自然光洒入焦糖复古风客厅，浅色亚麻沙发搭配胡桃木茶几与温润微水泥墙面，建筑室内实拍摄影，真实材质纹理与柔和层次光影。',
  },
  {
    id: 'fashion-look',
    title: '棚拍人像',
    subtitle: '商业穿搭 · 柔和影棚质感',
    img: '/ecommerce/ecom-model2.jpg',
    ratio: '3:4',
    tier: '2K' as ImageQualityTier,
    prompt: '极简高级灰背景影棚时尚穿搭人像，自然柔和主光勾勒面料垂坠纹理与真实肤质细节，商业广告大片构图。',
  },
];

export default function ImageWorkbench() {
  const [prompt, setPrompt] = useState('');
  const [refs, setRefs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [note, setNote] = useState('');
  const [qualityTier, setQualityTier] = useState<ImageQualityTier>('2K');
  const [ratio, setRatio] = useState<string>('1:1');
  const [customW, setCustomW] = useState<number>(2048);
  const [customH, setCustomH] = useState<number>(2048);
  const [activeShowcaseIdx, setActiveShowcaseIdx] = useState<number>(0);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { imageModel, imageSize } = useAiConfig();
  const addAsset = useAssets((s) => s.add);
  const curModel = imageModel || 'muse-image-协议';
  const targetPx = resolveImagePixels(qualityTier, ratio);
  const effectiveSize = `${customW || targetPx.width}x${customH || targetPx.height}`;

  useEffect(() => {
    try {
      const draft = sessionStorage.getItem('zaojing_image_prompt') || sessionStorage.getItem('potato_image_prompt');
      if (draft) {
        setPrompt(draft);
        sessionStorage.removeItem('zaojing_image_prompt');
        sessionStorage.removeItem('potato_image_prompt');
      }
    } catch { /* ignore */ }
  }, []);

  const applyTierAndRatio = (nextTier: ImageQualityTier, nextRatio: string) => {
    setQualityTier(nextTier);
    setRatio(nextRatio);
    const px = resolveImagePixels(nextTier, nextRatio);
    setCustomW(px.width);
    setCustomH(px.height);
    useAiConfig.getState().update({ imageSize: `${px.width}x${px.height}` });
  };

  const updateCustomDims = (w: number, h: number) => {
    const nw = Math.max(256, Math.min(4096, Math.round(w) || 1024));
    const nh = Math.max(256, Math.min(4096, Math.round(h) || 1024));
    setCustomW(nw);
    setCustomH(nh);
    useAiConfig.getState().update({ imageSize: `${nw}x${nh}` });
  };

  const applyShowcasePrompt = (idx: number) => {
    const item = SHOWCASE_PRESETS[idx] || SHOWCASE_PRESETS[0];
    setActiveShowcaseIdx(idx);
    setPrompt(item.prompt);
    applyTierAndRatio(item.tier, item.ratio);
    setNote(`已填入「${item.title}」示例提示词（${item.tier} · ${item.ratio}）`);
  };

  const pasteRefImage = async () => {
    try {
      if (!navigator.clipboard?.read) {
        setNote('当前浏览器不支持读取剪贴板图片，请点击虚线框上传本地图片');
        return;
      }
      const items = await navigator.clipboard.read();
      for (const ci of items) {
        const imgType = ci.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await ci.getType(imgType);
          const url = await new Promise<string>((res) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result || ''));
            r.readAsDataURL(blob);
          });
          if (url) {
            setRefs((p) => [...p, url].slice(0, 6));
            setNote('已从剪贴板粘贴 1 张参考图 ✓');
            return;
          }
        }
      }
      setNote('剪贴板中暂无图片');
    } catch {
      setNote('请直接点击或拖拽图片至参考图区域');
    }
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
      a.download = `zaojing-${label}-${tw}x${th}.png`;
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
    if (!prompt.trim()) return setNote('请先填写画面提示词或点右侧「用这个提示词」');
    setBusy(true);
    setNote(`正在调用 ${curModel} 生成图片（${qualityTier} · ${effectiveSize}）…`);
    try {
      const sizeVal = imageSize && imageSize !== 'auto' ? effectiveSize : effectiveSize;
      const urls = await generateImage(
        { type: 'image', prompt: prompt.trim(), model: curModel, size: sizeVal, ratio, count: 1 },
        refs
      );
      const id = `img-${Date.now().toString(36)}`;
      setJobs((j) => [{ id, prompt: prompt.trim(), urls, state: 'succeeded', model: curModel, size: sizeVal, tier: qualityTier, at: new Date().toLocaleTimeString() }, ...j]);
      urls.forEach((u: string) => addAsset({ kind: 'image', title: prompt.trim().slice(0, 20), url: u }));
      setNote(`✓ 完成：${urls.length} 张（请求规格 ${qualityTier} · ${sizeVal}，已存入素材库，支持一键导出精确像素 PNG）`);
    } catch (e: any) {
      setNote(`请求失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const activeShowcase = SHOWCASE_PRESETS[activeShowcaseIdx] || SHOWCASE_PRESETS[0];
  const secondaryShowcases = SHOWCASE_PRESETS
    .map((item, idx) => ({ item, idx }))
    .filter(({ idx }) => idx !== activeShowcaseIdx)
    .slice(0, 2);

  return (
    <main className="page">
      <div style={{ marginBottom: 16 }}>
        <h1 className="page-title" style={{ marginBottom: 4 }}>生图工作台</h1>
        <p className="page-sub" style={{ margin: 0 }}>写下你想要的画面，也可上传参考图进行风格与结构控制。</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 0.94fr) minmax(420px, 1.36fr)', gap: 18, alignItems: 'start' }}>
        {/* 左栏：描述你的画面（精简紧凑，无重复控件） */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>｜描述你的画面</h3>
            <Link to="/prompts" className="small" style={{ color: 'var(--accent-2)', fontWeight: 500 }}>查看提示词库 ↗</Link>
          </div>

          <div>
            <span className="label" style={{ marginTop: 0 }}>提示词</span>
            <textarea
              className="textarea"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="例如：暖色阳光下，一瓶香水放在浅色细沙上，产品静物摄影，浅景深。"
            />
            <div className="row small muted" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <button type="button" className="btn ghost" style={{ padding: '3px 9px', fontSize: 12 }} onClick={() => applyShowcasePrompt(activeShowcaseIdx)}>
                填入示例
              </button>
              <span className="num">{prompt.length} 字</span>
            </div>
          </div>

          <div>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="label" style={{ margin: 0 }}>参考图 <span className="muted" style={{ fontWeight: 400 }}>选填（最多 6 张）</span></span>
              <div className="row" style={{ gap: 10 }}>
                <button type="button" className="small" style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: 0 }} onClick={pasteRefImage}>粘贴</button>
                <Link to="/assets" className="small" style={{ color: 'var(--muted)' }}>查看我的资产</Link>
              </div>
            </div>
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onPick(e.dataTransfer.files); }}
              style={{
                border: '1px dashed var(--line-strong, var(--line))',
                borderRadius: 12,
                padding: refs.length ? '10px' : '18px 12px',
                background: 'var(--card-2)',
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPick(e.target.files)} />
              {refs.length === 0 ? (
                <span className="small muted">＋ 点击添加或拖入图片</span>
              ) : (
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} onClick={(e) => e.stopPropagation()}>
                  {refs.map((r, i) => (
                    <div key={i} style={{ position: 'relative' }}>
                      <img src={r} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }} />
                      <button
                        type="button"
                        onClick={() => setRefs((arr) => arr.filter((_, idx) => idx !== i))}
                        style={{ position: 'absolute', top: -6, right: -6, width: 18, height: 18, borderRadius: '50%', border: 'none', background: '#111113', color: '#fff', fontSize: 11, cursor: 'pointer' }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {refs.length < 6 && (
                    <button type="button" className="btn" style={{ height: 52, padding: '0 12px' }} onClick={() => fileRef.current?.click()}>＋</button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <span className="label" style={{ marginTop: 0 }}>模型</span>
            <ModelPicker kind="image" value={curModel} onChange={(v) => useAiConfig.getState().update({ imageModel: v })} />
          </div>

          {/* 统一分辨率、比例与精确像素配置（无重复面板） */}
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="small" style={{ fontWeight: 600 }}>分辨率与画幅规格</span>
              <span className="num small muted">{effectiveSize} px · {ratio}</span>
            </div>
            <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
              {IMAGE_QUALITY_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn ${qualityTier === t.id ? 'primary' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  title={t.desc}
                  onClick={() => applyTierAndRatio(t.id, ratio)}
                >
                  {t.label}
                </button>
              ))}
              <span style={{ width: 1, height: 16, background: 'var(--line)', margin: '0 2px' }} />
              {IMAGE_RATIOS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`btn ${ratio === r ? 'primary' : ''}`}
                  style={{ padding: '4px 8px', fontSize: 11.5 }}
                  onClick={() => applyTierAndRatio(qualityTier, r)}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <span className="small muted">自定义像素 (px)：</span>
              <input
                aria-label="宽度像素"
                type="number"
                className="input num"
                style={{ width: 84, padding: '4px 8px', fontSize: 12 }}
                value={customW}
                onChange={(e) => updateCustomDims(Number(e.target.value), customH)}
              />
              <span className="small muted">×</span>
              <input
                aria-label="高度像素"
                type="number"
                className="input num"
                style={{ width: 84, padding: '4px 8px', fontSize: 12 }}
                value={customH}
                onChange={(e) => updateCustomDims(customW, Number(e.target.value))}
              />
              <span className="small muted" style={{ marginLeft: 'auto' }}>{customW}×{customH}</span>
            </div>
          </div>

          <div>
            <button className="btn primary" disabled={busy} onClick={generate} style={{ width: '100%', padding: '11px 0', fontSize: 14 }}>
              {busy ? '生成中…' : '✦ 生成图片'}
            </button>
            <p className="small muted" style={{ margin: '6px 0 0', textAlign: 'center' }}>
              {note || '填写提示词或点右侧示例即可开始生成'}
            </p>
          </div>
        </section>

        {/* 右栏：生成结果 & 精美摄影示例大舞台 */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>生成结果</h3>
            <span className="tag" style={{ fontSize: 11.5 }}>
              {jobs.length === 0 ? '• 暂无作品' : `• 已生成 ${jobs.reduce((s, j) => s + j.urls.length, 0)} 张`}
            </span>
          </div>

          {jobs.length === 0 ? (
            <>
              {/* 主示例大卡（1:1 复刻标杆展示舞台，亮暗自适应） */}
              <div
                style={{
                  position: 'relative',
                  borderRadius: 16,
                  overflow: 'hidden',
                  height: 368,
                  border: '1px solid var(--line)',
                  background: 'var(--card-2)',
                }}
              >
                <img
                  src={activeShowcase.img}
                  alt={activeShowcase.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: 14,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: 'rgba(17, 17, 19, 0.68)',
                    color: '#ffffff',
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  示例图片
                </span>
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    padding: '42px 20px 18px',
                    background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.68) 100%)',
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                      {activeShowcase.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.82)', marginTop: 4 }}>
                      {activeShowcase.subtitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyShowcasePrompt(activeShowcaseIdx)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#ffffff',
                      color: '#111113',
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
                    }}
                  >
                    用这个提示词 →
                  </button>
                </div>
              </div>

              {/* 下方 2 张快捷切换示例卡 */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {secondaryShowcases.map(({ item, idx }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyShowcasePrompt(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 8,
                      borderRadius: 12,
                      border: '1px solid var(--line)',
                      background: 'var(--card-2)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <img
                      src={item.img}
                      alt={item.title}
                      style={{ width: 46, height: 46, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{item.title}</div>
                      <div className="small muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.subtitle}
                      </div>
                    </div>
                    <span className="muted" style={{ fontSize: 14, paddingRight: 4 }}>›</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {jobs.map((j) => (
                <div key={j.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--card-2)' }}>
                  <div className="row small muted" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontWeight: 600, color: 'var(--text)' }}>{j.prompt.slice(0, 48)}</span>
                    <span className="num">{j.tier} · {j.size} · {j.at}</span>
                  </div>
                  <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                    {j.urls.map((u) => (
                      <div key={u} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <img src={u} alt="" style={{ width: 240, borderRadius: 10, border: '1px solid var(--line)', display: 'block' }} />
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => downloadExactPixelPng(u, j.size, j.tier)}
                        >
                          导出 {j.tier} ({j.size}) PNG ↓
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 底部全宽「生成记录」条 */}
      <section className="card" style={{ marginTop: 16, padding: '14px 18px' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', cursor: 'pointer' }}
          onClick={() => setHistoryOpen((v) => !v)}
        >
          <strong style={{ fontSize: 14 }}>生成记录</strong>
          <span className="small muted">
            {jobs.length === 0 ? '暂无生成记录 ›' : `共 ${jobs.length} 条记录 ${historyOpen ? '⌄' : '›'}`}
          </span>
        </div>
        {historyOpen && jobs.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {jobs.map((j) => (
              <div key={'r' + j.id} className="row small" style={{ justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--line)' }}>
                <span className="muted num">{j.at} · {j.tier} · {j.size} · {j.state}</span>
                <span>{j.prompt.slice(0, 60)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
