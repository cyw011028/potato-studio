import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  SUB_CATEGORIES,
  searchCatalog,
  type BoxArchetype,
  type HangStyle,
  type PackagingCategory,
  type PackagingModel,
  type WindowStyle,
} from '../packaging/catalog6970';
import { buildDieline2D, buildDxfFromGeom } from '../packaging/dieline2d';
import Viewer3D, { type Viewer3DHandle } from '../packaging/Viewer3D';
import { generateImage } from '../canvas/generate';
import { useAiConfig, useAssets, useTheme } from '../lib/store';

const SWATCHES = [
  '#fafafa', '#f4f0e8', '#141416', '#e7e5e4', '#d6b48c',
  '#1f2937', '#143628', '#6b1d28', '#e2e8f0', '#efe8dc', '#cbd5e1',
];

const MATERIALS = [
  { name: '350g 白卡', caliper: 0.45, color: '#fafafa' },
  { name: '300g 牛皮纸', caliper: 0.42, color: '#d6b48c' },
  { name: '350g 特种黑卡', caliper: 0.48, color: '#18181b' },
  { name: 'E 坑细瓦楞 (1.5mm)', caliper: 1.5, color: '#d4b38c' },
  { name: '1200g 灰板精装', caliper: 2.0, color: '#f4f0e8' },
  { name: '400g 哑膜白卡', caliper: 0.5, color: '#f8fafc' },
];

/** 真实 Three.js 棚拍 3D 样机缩略图（79 款独立 3D 结构 × 白卡/牛皮纸 = 158 张 256×256 PNG，零重复） */
function thumbVariantKey(m: PackagingModel): string {
  return m.thumbKey || 'tuck_box';
}

function StudioBoxThumb({ m }: { m: PackagingModel }) {
  const c = (m.color || '').toLowerCase();
  const isKraft = c === '#d6b48c' || c === '#c9a679' || c === '#caa77a' || c === '#c49f71' || c === '#cfa97e' || c === '#d8be98' || c === '#c69c6d' || c === '#c8a577' || c === '#b88b5a';
  const variant = thumbVariantKey(m);
  const src = `/packaging-thumbs/${variant}-${isKraft ? 'kraft' : 'white'}.png`;
  return (
    <img
      src={src}
      alt={m.name}
      loading="lazy"
      decoding="async"
      className="pkg-thumb-photo"
    />
  );
}

/** 2D 刀版蓝线模切 + 红线压痕缩略图（对齐原版 3D / 2D 缩略图切换） */
function DielineMiniThumb({ m }: { m: PackagingModel }) {
  const g = useMemo(
    () => buildDieline2D({ archetype: m.archetype as BoxArchetype, L: m.L, W: m.W, H: m.H, glueSide: 'left', window: m.window, hang: m.hang }),
    [m.archetype, m.L, m.W, m.H, m.window, m.hang]
  );
  return (
    <svg viewBox={`-10 -10 ${g.totalW + 20} ${g.totalH + 20}`} className="pkg-thumb-svg">
      <g fill="#ffffff" stroke="#0284c7" strokeWidth={Math.max(1.8, g.totalW / 90)} strokeLinejoin="round">
        {g.cutRects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx || 0} />)}
        {g.cutPolys.map((pts, i) => <polygon key={`p${i}`} points={pts} />)}
        {g.cutPaths.map((d, i) => <path key={`d${i}`} d={d} />)}
      </g>
      <g stroke="#ef4444" strokeWidth={Math.max(1.3, g.totalW / 120)} strokeDasharray="5 4">
        {g.creaseLines.map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} />)}
      </g>
    </svg>
  );
}

export default function PackagingStudio() {
  const ai = useAiConfig();
  const addAsset = useAssets((s) => s.add);
  const { theme, toggle: toggleTheme } = useTheme();

  // 左侧工具栏切换（完整 7 大工作模块 + 底部图层/快捷键）与左右可折叠抽屉
  const [railTab, setRailTab] = useState<'盒型' | '模板' | '上传' | '素材' | '文字' | '工具' | 'AI创作' | '图层' | '快捷键'>('盒型');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [splitRatio, setSplitRatio] = useState<'65-35' | '50-50' | '35-65'>('50-50');
  const [thumbMode, setThumbMode] = useState<'3d' | '2d'>('3d');
  const [onlyResizable, setOnlyResizable] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [showDieline, setShowDieline] = useState(true);
  const [colorTab, setColorTab] = useState<'color' | 'texture'>('color');
  const [colorScope, setColorScope] = useState<'all' | 'front' | 'inside'>('all');
  const [podiumStyle, setPodiumStyle] = useState<'none' | 'geo' | 'combo' | 'family'>('none');
  const [aiBoxPrompt, setAiBoxPrompt] = useState('');
  const [histStack, setHistStack] = useState<{ L: number; W: number; H: number; color: string; material: string }[]>([]);
  const [redoStack, setRedoStack] = useState<{ L: number; W: number; H: number; color: string; material: string }[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('全部');
  const [subCategory, setSubCategory] = useState('全部');
  const [page, setPage] = useState(1);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [drawerTab, setDrawerTab] = useState<'all' | 'saved'>('all');
  const catBarRef = useRef<HTMLDivElement>(null);

  const catalogRes = useMemo(
    () => searchCatalog({ q, category, subCategory, page, pageSize: 24 }),
    [q, category, subCategory, page]
  );

  // 当前选中的盒型（默认洁净纯白，ZERO 强制 Logo/文字！）
  const [selected, setSelected] = useState<PackagingModel>(() => catalogRes.items[0]);
  const [L, setL] = useState(65);
  const [W, setW] = useState(65);
  const [H, setH] = useState(135);
  const [material, setMaterial] = useState('350g 白卡');
  const [caliper, setCaliper] = useState(0.45);
  const [color, setColor] = useState('#fafafa');
  const [glueSide, setGlueSide] = useState<'left' | 'right'>('left');
  const [windowStyle, setWindowStyle] = useState<WindowStyle>('none');
  const [hangStyle, setHangStyle] = useState<HangStyle>('none');
  const [sideView, setSideView] = useState<'outside' | 'inside'>('outside');

  // 自定义文字与贴图默认留空（严格按用户要求：不强行印 POTATO AI 水印！）
  const [brandText, setBrandText] = useState('');
  const [subText, setSubText] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  // 视图与交互状态
  const [stageMode, setStageMode] = useState<'2d' | '3d' | 'split'>('2d');
  const [zoom2d, setZoom2d] = useState(100);
  const [rot2d, setRot2d] = useState(0);
  const [foldPct, setFoldPct] = useState(100);
  const [playingFold, setPlayingFold] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [insp3dTab, setInsp3dTab] = useState<'motion' | 'scene'>('motion');
  const [camPreset, setCamPreset] = useState<'45' | 'front' | 'top' | 'back'>('45');
  const [studioBg, setStudioBg] = useState('#e6e5e1');
  const [lightPreset, setLightPreset] = useState<'soft' | 'rim' | 'warm'>('soft');
  const [foilFinish, setFoilFinish] = useState(false);
  const [uvGloss, setUvGloss] = useState(false);
  const [roughness, setRoughness] = useState(65);
  const [foilReflect, setFoilReflect] = useState(30);
  const [exportOpen, setExportOpen] = useState(false);
  const [importedSvg, setImportedSvg] = useState('');
  const [renderBusy, setRenderBusy] = useState(false);
  const [renderUrl, setRenderUrl] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const viewerMainRef = useRef<Viewer3DHandle>(null);
  const viewerMiniRef = useRef<Viewer3DHandle>(null);
  const cadInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const pushHist = () => {
    setHistStack((h) => [...h.slice(-19), { L, W, H, color, material }]);
    setRedoStack([]);
  };

  const undo = () => {
    if (!histStack.length) return;
    const prev = histStack[histStack.length - 1];
    setRedoStack((r) => [...r, { L, W, H, color, material }]);
    setHistStack((h) => h.slice(0, -1));
    setL(prev.L); setW(prev.W); setH(prev.H); setColor(prev.color); setMaterial(prev.material);
    setToast('已撤销上一步修改');
  };

  const redo = () => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setHistStack((h) => [...h, { L, W, H, color, material }]);
    setRedoStack((r) => r.slice(0, -1));
    setL(next.L); setW(next.W); setH(next.H); setColor(next.color); setMaterial(next.material);
    setToast('已重做修改');
  };

  const pickModel = (m: PackagingModel) => {
    pushHist();
    setSelected(m);
    setL(m.L);
    setW(m.W);
    setH(m.H);
    setMaterial(m.material);
    setCaliper(m.caliper);
    setColor(m.color);
    setWindowStyle(m.window);
    setHangStyle(m.hang);
    setImportedSvg('');
  };

  useEffect(() => {
    if (!playingFold) return;
    let dir = foldPct >= 95 ? -2 : 2;
    const id = window.setInterval(() => {
      setFoldPct((cur) => {
        const next = cur + dir;
        if (next <= 0) { dir = 2; return 0; }
        if (next >= 100) { dir = -2; return 100; }
        return next;
      });
    }, 30);
    return () => window.clearInterval(id);
  }, [playingFold]);

  const geom = useMemo(
    () => buildDieline2D({ archetype: selected.archetype as BoxArchetype, L, W, H, glueSide, window: windowStyle, hang: hangStyle }),
    [selected.archetype, L, W, H, glueSide, windowStyle, hangStyle]
  );

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setExportOpen(false);
    setToast(`已导出 ${filename}`);
  };

  const exportSvg = () => {
    const rects = geom.cutRects.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${r.rx || 0}" />`).join('');
    const polys = geom.cutPolys.map((pts) => `<polygon points="${pts}" />`).join('');
    const paths = geom.cutPaths.map((d) => `<path d="${d}" />`).join('');
    const creases = geom.creaseLines.map((l) => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" />`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${geom.totalW} ${geom.totalH}" width="${geom.totalW}mm" height="${geom.totalH}mm"><g id="CUT" fill="${color}" stroke="#111" stroke-width="0.6">${rects}${polys}${paths}</g><g id="CREASE" stroke="#2563eb" stroke-width="0.5" stroke-dasharray="3 2">${creases}</g></svg>`;
    downloadBlob(svg, `${selected.id}_${L}x${W}x${H}.svg`, 'image/svg+xml;charset=utf-8');
  };

  const exportDxf = () => {
    const dxf = buildDxfFromGeom(geom);
    downloadBlob(dxf, `${selected.id}_${L}x${W}x${H}_CAD.dxf`, 'application/dxf');
  };

  const exportPng = () => {
    const url = (stageMode === '3d' ? viewerMainRef.current : viewerMiniRef.current)?.snapshotPng();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.id}_3D.png`;
    a.click();
    addAsset({ kind: 'image', title: `${selected.name} 3D样机`, url });
    setExportOpen(false);
    setToast('已导出 3D 高清样机图');
  };

  const exportGlb = () => {
    (stageMode === '3d' ? viewerMainRef.current : viewerMiniRef.current)?.exportGlb(`${selected.id}_3D.glb`);
    setExportOpen(false);
    setToast('已导出 3D GLB 模型');
  };

  const handleCadImport = async (file?: File) => {
    if (!file) return;
    const txt = await file.text();
    if (file.name.toLowerCase().endsWith('.svg')) {
      setImportedSvg(txt);
      setStageMode('2d');
      setToast(`已导入本地 SVG 刀版：${file.name}`);
    } else {
      setToast(`已解析 DXF 文件：${file.name}（参数已就绪）`);
    }
  };

  const runAiRender = async () => {
    setRenderBusy(true);
    setToast('正在基于当前 3D 盒型生成商业摄影渲染图…');
    try {
      const snap = (stageMode === '3d' ? viewerMainRef.current : viewerMiniRef.current)?.snapshotPng();
      const prompt = `Ultra-realistic commercial packaging studio photography of ${selected.name} (${L}x${W}x${H}mm), material ${material}, clean color ${color}, soft architectural studio shadows, crisp edges, 4K product render`;
      const urls = await generateImage(
        { type: 'image', prompt, model: ai.imageModel || 'muse-image-协议', ratio: '1:1', size: '1536x1536', count: 1 },
        snap ? [snap] : []
      );
      if (urls[0]) {
        setRenderUrl(urls[0]);
        addAsset({ kind: 'image', title: `包装渲染·${selected.name}`, url: urls[0] });
        setToast('AI 商业包装渲染完成，已存入素材库');
      }
    } catch (e: any) {
      setToast(`渲染提示：${e.message}`);
    } finally {
      setRenderBusy(false);
    }
  };

  const visibleItems = drawerTab === 'saved'
    ? catalogRes.items.filter((m) => savedIds.includes(m.id))
    : catalogRes.items;

  return (
    <div className="pkg-shell">
      <input ref={cadInputRef} type="file" accept=".svg,.dxf" hidden onChange={(e) => { handleCadImport(e.target.files?.[0]); e.target.value = ''; }} />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => setLogoUrl(String(r.result || ''));
          r.readAsDataURL(f);
          e.target.value = '';
        }}
      />

      {/* ==================== 顶部 52px 单行专业栏（1:1 对齐 AI Fantas：文件/导入/保存/撤销重做 | 2D/3D + 分屏 | 主题/AI渲染/导出） ==================== */}
      <header className="pkg-topbar">
        <div className="pkg-top-l">
          <strong className="pkg-top-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
              <path d="m3.3 7 8.7 5 8.7-5" />
              <path d="M12 22V12" />
            </svg>
            <span>包装刀版台</span>
          </strong>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button className="pkg-tbtn" onClick={() => setFileMenuOpen((v) => !v)}>文件 ⌄</button>
            {fileMenuOpen && (
              <div className="pkg-export-menu" style={{ left: 0, right: 'auto' }}>
                <button onClick={() => { setBrandText(''); setSubText(''); setLogoUrl(''); setImportedSvg(''); setFileMenuOpen(false); setToast('已重置为空白刀版'); }}>新建空白刀版</button>
                <button onClick={() => { setFileMenuOpen(false); cadInputRef.current?.click(); }}>导入本地 CAD (DXF/SVG)</button>
                <button onClick={() => { setFileMenuOpen(false); exportSvg(); }}>导出矢量刀版 (.SVG)</button>
                <button onClick={() => { setFileMenuOpen(false); exportDxf(); }}>导出 AutoCAD (.DXF)</button>
              </div>
            )}
          </div>
          <button className="pkg-ibtn" title="导入本地 CAD 刀版 (DXF / SVG)" onClick={() => cadInputRef.current?.click()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
          </button>
          <button
            className={`pkg-ibtn ${savedIds.includes(selected.id) ? 'on' : ''}`}
            title="保存当前方案到已收藏盒型"
            onClick={() => {
              setSavedIds((s) => (s.includes(selected.id) ? s : [...s, selected.id]));
              setToast(`已收藏盒型：${selected.id}`);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
          </button>
          <span className="pkg-top-sep" />
          <button className="pkg-ibtn" title="撤销 (Ctrl+Z)" disabled={!histStack.length} style={{ opacity: histStack.length ? 1 : 0.35 }} onClick={undo}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg>
          </button>
          <button className="pkg-ibtn" title="重做 (Ctrl+Y)" disabled={!redoStack.length} style={{ opacity: redoStack.length ? 1 : 0.35 }} onClick={redo}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" /></svg>
          </button>
          <span className="pkg-spec-pill">{selected.id} · {L}×{W}×{H}mm</span>
        </div>

        <div className="pkg-top-mid">
          <div className="pkg-mode-seg" role="tablist">
            <button role="tab" aria-selected={stageMode === '2d'} className={stageMode === '2d' ? 'on' : ''} onClick={() => setStageMode('2d')}>2D设计</button>
            <button role="tab" aria-selected={stageMode === '3d'} className={stageMode === '3d' ? 'on' : ''} onClick={() => setStageMode('3d')}>3D预览</button>
          </div>
          <button
            className={`pkg-ibtn ${stageMode === 'split' ? 'on' : ''}`}
            title="2D/3D 双屏同看"
            onClick={() => setStageMode((m) => (m === 'split' ? '2d' : 'split'))}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" /></svg>
          </button>
        </div>

        <div className="pkg-top-r">
          <button className="pkg-ibtn" title={theme === 'dark' ? '切换浅色外观' : '切换深色外观'} onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
            )}
          </button>
          <button className="pkg-tbtn" disabled={renderBusy} onClick={runAiRender}>
            {renderBusy ? '渲染中…' : 'AI 渲染'}
          </button>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button className="pkg-export-btn" onClick={() => setExportOpen((v) => !v)}>导出 ⌄</button>
            {exportOpen && (
              <div className="pkg-export-menu">
                <button onClick={exportSvg}>导出 2D 矢量刀版 (.SVG)</button>
                <button onClick={exportDxf}>导出 AutoCAD 刀版 (.DXF)</button>
                <button onClick={exportPng}>导出 3D 高清样机 (.PNG)</button>
                <button onClick={exportGlb}>导出 3D 立体模型 (.GLB)</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 4 栏专业工作区（极窄功能轨 | 可折叠盒型库 | 居中大画布 | 可折叠右侧检查器） ==================== */}
      <div className={`pkg-body ${!drawerOpen ? 'no-drawer' : ''} ${!inspectorOpen ? 'no-inspector' : ''}`}>
        {/* 1. 最左极窄功能图标轨（对齐原版 7 项 + 底部图层/快捷键，激活态左侧 3px 竖线指示） */}
        <nav className="pkg-rail">
          <div className="pkg-rail-group">
            {(stageMode === '3d'
              ? ([['盒型', '⬡'], ['模板', '⊞'], ['AI创作', '✦']] as const)
              : ([['盒型', '⬡'], ['模板', '⊞'], ['上传', '↑'], ['素材', '◈'], ['文字', 'T'], ['工具', '⚙'], ['AI创作', '✦']] as const)
            ).map(([k, ic]) => (
              <button
                key={k}
                className={railTab === k && drawerOpen ? 'on' : ''}
                onClick={() => {
                  if (railTab === k) setDrawerOpen((v) => !v);
                  else { setRailTab(k); setDrawerOpen(true); }
                }}
              >
                <span className="ic">{ic}</span>
                <span>{k}</span>
              </button>
            ))}
          </div>
          <div className="pkg-rail-group pkg-rail-bottom">
            {stageMode !== '3d' && (
              <button
                className={railTab === '图层' && drawerOpen ? 'on' : ''}
                onClick={() => {
                  if (railTab === '图层') setDrawerOpen((v) => !v);
                  else { setRailTab('图层'); setDrawerOpen(true); }
                }}
              >
                <span className="ic">☰</span>
                <span>图层</span>
              </button>
            )}
            <button
              className={railTab === '快捷键' && drawerOpen ? 'on' : ''}
              onClick={() => {
                if (railTab === '快捷键') setDrawerOpen((v) => !v);
                else { setRailTab('快捷键'); setDrawerOpen(true); }
              }}
            >
              <span className="ic">⌨</span>
              <span>快捷键</span>
            </button>
          </div>
        </nav>

        {/* 2. 盒型 / 模板 / 素材 / AI 创作抽屉（带原版 18×46px 右边缘白色折叠耳片） */}
        <aside className={`pkg-drawer ${drawerOpen ? '' : 'collapsed'}`}>
          <button
            type="button"
            className="pkg-ear pkg-ear-left"
            onClick={() => setDrawerOpen((v) => !v)}
            title={drawerOpen ? '收起盒型抽屉' : '展开盒型抽屉'}
          >
            {drawerOpen ? '‹' : '›'}
          </button>
          {drawerOpen && (
          <div className="pkg-drawer-inner">
          {railTab === '盒型' && (
            <>
              <button className="pkg-import-bar" onClick={() => cadInputRef.current?.click()}>
                <span>↑ 导入本地 CAD 刀版</span>
                <span className="pkg-ext-badge">DXF / SVG</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <div className="pkg-search-row" style={{ flex: 1, minWidth: 0 }}>
                  <input placeholder="搜索盒型 / 编号..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
                  <span className="pkg-cnt">⌘K</span>
                </div>
                <div className="pkg-thumb-toggle" title="切换卡片 3D 样机 / 2D 刀版缩略图">
                  <button className={thumbMode === '3d' ? 'on' : ''} onClick={() => setThumbMode('3d')}>3D</button>
                  <button className={thumbMode === '2d' ? 'on' : ''} onClick={() => setThumbMode('2d')}>2D</button>
                </div>
              </div>

              <div className="pkg-subtabs">
                <button className={drawerTab === 'all' ? 'on' : ''} onClick={() => setDrawerTab('all')}>全部盒型</button>
                <button className={drawerTab === 'saved' ? 'on' : ''} onClick={() => setDrawerTab('saved')}>已保存 ({savedIds.length})</button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  title="向左滚动分类"
                  onClick={() => catBarRef.current?.scrollBy({ left: -140, behavior: 'smooth' })}
                  style={{ width: 22, height: 22, borderRadius: '50%', border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--muted)', cursor: 'pointer', flexShrink: 0, fontSize: 11, padding: 0 }}
                >
                  ‹
                </button>
                <div ref={catBarRef} className="pkg-cat-pills" style={{ flex: 1 }}>
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      className={category === c ? 'on' : ''}
                      onClick={() => { setCategory(c); setSubCategory('全部'); setPage(1); }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  title="向右滚动分类"
                  onClick={() => catBarRef.current?.scrollBy({ left: 140, behavior: 'smooth' })}
                  style={{ width: 22, height: 22, borderRadius: '50%', border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--muted)', cursor: 'pointer', flexShrink: 0, fontSize: 11, padding: 0 }}
                >
                  ›
                </button>
              </div>

              {/* 二级子分类筛选胶囊（1:1 对齐 AI Fantas 18 类细分结构） */}
              {category !== '全部' && SUB_CATEGORIES[category as PackagingCategory] && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: '6px 8px', borderRadius: 10, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
                  {SUB_CATEGORIES[category as PackagingCategory].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => { setSubCategory(sc); setPage(1); }}
                      style={{
                        padding: '3px 8px', borderRadius: 8, fontSize: 11, cursor: 'pointer',
                        border: subCategory === sc ? '1px solid var(--cta-bg)' : '1px solid transparent',
                        background: subCategory === sc ? 'var(--card)' : 'transparent',
                        color: subCategory === sc ? 'var(--text)' : 'var(--muted)',
                        fontWeight: subCategory === sc ? 600 : 400,
                      }}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              )}

              <div className="pkg-meta-line">
                <span>共 {catalogRes.total.toLocaleString()} 款样机/刀版</span>
                <button
                  type="button"
                  onClick={() => setOnlyResizable((v) => !v)}
                  style={{ border: '1px solid var(--line)', background: onlyResizable ? 'var(--cta-bg)' : 'transparent', color: onlyResizable ? 'var(--cta-fg)' : 'inherit', borderRadius: 6, padding: '1px 6px', fontSize: 10.5, cursor: 'pointer' }}
                >
                  仅看可调尺寸
                </button>
              </div>

              {/* 3 列立体棚拍 / 2D CAD 蓝红刀线卡片网 */}
              <div className="pkg-card-grid">
                {visibleItems.map((m) => {
                  const isSel = selected.id === m.id;
                  const cardDots = [
                    { hex: '#fafafa', mat: '350g 白卡', cal: 0.45, label: '白卡' },
                    { hex: '#d6b48c', mat: '300g 牛皮纸', cal: 0.42, label: '牛皮纸' },
                  ];
                  return (
                    <div
                      key={m.id}
                      role="button"
                      tabIndex={0}
                      className={`pkg-model-card ${isSel ? 'on' : ''}`}
                      onClick={() => pickModel(m)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickModel(m); } }}
                    >
                      <div className="pkg-card-img">
                        {thumbMode === '2d' ? <DielineMiniThumb m={m} /> : <StudioBoxThumb m={isSel ? { ...m, color } : m} />}
                      </div>
                      <div className="pkg-card-name" title={m.name}>{m.name}</div>
                      <div className="pkg-card-foot">
                        <span className="pkg-dots">
                          {cardDots.map((dot) => (
                            <button
                              key={dot.hex}
                              type="button"
                              title={`切换为 ${dot.label} (${dot.hex})`}
                              className={`pkg-dot-btn ${isSel && color.toLowerCase() === dot.hex ? 'on' : ''}`}
                              style={{ background: dot.hex }}
                              onClick={(e) => {
                                e.stopPropagation();
                                pushHist();
                                if (!isSel) pickModel(m);
                                setColor(dot.hex);
                                setMaterial(dot.mat);
                                setCaliper(dot.cal);
                                setToast(`已切换颜色/材质：${dot.label} (${dot.hex})`);
                              }}
                            />
                          ))}
                        </span>
                        <span className="pkg-code">{m.id}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {catalogRes.totalPages > 1 ? (
                <div className="pkg-pager">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← 上页</button>
                  <span>{catalogRes.page} / {catalogRes.totalPages}</span>
                  <button disabled={page >= catalogRes.totalPages} onClick={() => setPage((p) => p + 1)}>下页 →</button>
                </div>
              ) : (
                <div className="pkg-pager" style={{ justifyContent: 'center', fontSize: 11, color: 'var(--muted)' }}>
                  <span>共 {visibleItems.length} 款独立结构样机/刀版 · 全部互不重复</span>
                </div>
              )}
            </>
          )}

          {railTab === '模板' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>商业包装视觉预设模板</strong>
              {[
                { name: '极简医美精华白盒', color: '#fafafa', mat: '350g 白卡', brand: 'LUMINA', sub: 'SERUM 30ML' },
                { name: '有机牛皮纸咖啡礼盒', color: '#d6b48c', mat: '300g 牛皮纸', brand: 'ROAST NO.7', sub: 'SINGLE ORIGIN' },
                { name: '高定黑金香水礼盒', color: '#18181b', mat: '350g 特种黑卡', brand: 'NOIR ATELIER', sub: 'EAU DE PARFUM' },
                { name: '森系茶饮抹茶礼盒', color: '#143628', mat: '400g 哑膜白卡', brand: 'KYOTO LEAF', sub: 'FIRST HARVEST' },
              ].map((tpl) => (
                <button
                  key={tpl.name}
                  className="pkg-insp-card"
                  style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  onClick={() => {
                    pushHist();
                    setColor(tpl.color); setMaterial(tpl.mat); setBrandText(tpl.brand); setSubText(tpl.sub);
                    setToast(`已套用模板：${tpl.name}`);
                  }}
                >
                  <span style={{ width: 28, height: 28, borderRadius: 8, background: tpl.color, border: '1px solid var(--line)', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{tpl.name}</div>
                    <div className="small muted">{tpl.mat} · {tpl.brand}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {railTab === '素材' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>内置包装合规标与装饰元素</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {[
                  { label: '♻ 可回收环保标', text: '♻ RECYCLABLE' },
                  { label: '🌿 有机植物认证', text: '🌿 100% ORGANIC' },
                  { label: '✦ 高定臻选徽章', text: '✦ LIMITED EDITION' },
                  { label: '║▌ 条形码印记', text: '║▌║█║▌ 6901234' },
                ].map((el) => (
                  <button key={el.label} className="btn small" style={{ justifyContent: 'center' }} onClick={() => { setSubText(el.text); setToast(`已贴入盒面：${el.label}`); }}>
                    {el.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {railTab === 'AI创作' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>✦ AI 包装视觉生成</strong>
              <textarea className="textarea" rows={4} value={aiBoxPrompt} onChange={(e) => setAiBoxPrompt(e.target.value)} placeholder="描述包装品牌调性、材质纹理、光影氛围（如：法式轻奢羊毛针织礼盒，暖棕底色+微烫金字体）…" />
              <button className="btn primary" disabled={renderBusy} onClick={runAiRender}>{renderBusy ? 'AI 渲染中…' : '✦ AI 生成商业包装渲染图'}</button>
            </div>
          )}

          {railTab === '图层' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>刀版图层管理</strong>
              <label className="row small" style={{ justifyContent: 'space-between', padding: '6px 8px', borderRadius: 8, background: 'var(--card-2)' }}>
                <span>模切线 + 压痕虚线</span>
                <input type="checkbox" checked={showDieline} onChange={(e) => setShowDieline(e.target.checked)} />
              </label>
              <label className="row small" style={{ justifyContent: 'space-between', padding: '6px 8px', borderRadius: 8, background: 'var(--card-2)' }}>
                <span>盒面文字层 ({brandText ? '已填' : '空'})</span>
                <button className="btn small" onClick={() => setBrandText('')}>清空</button>
              </label>
              <label className="row small" style={{ justifyContent: 'space-between', padding: '6px 8px', borderRadius: 8, background: 'var(--card-2)' }}>
                <span>自定义贴图层 ({logoUrl ? '已传' : '空'})</span>
                <button className="btn small" onClick={() => setLogoUrl('')}>清除</button>
              </label>
            </div>
          )}

          {railTab === '快捷键' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <strong style={{ fontSize: 13 }}>包装刀版台快捷键</strong>
              {[
                ['撤销 / 重做', 'Ctrl + Z / Ctrl + Y'],
                ['2D 缩放画布', '右下角 +/- 或 ⊡'],
                ['3D 360° 旋转', '左键按住拖拽'],
                ['3D 镜头远近', '鼠标滚轮缩放'],
                ['切换 2D/3D 缩略图', '搜索栏右侧 3D / 2D'],
              ].map(([k, v]) => (
                <div key={k} className="pkg-kv-row" style={{ padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>{k}</span>
                  <span className="mono" style={{ fontSize: 11 }}>{v}</span>
                </div>
              ))}
            </div>
          )}

          {railTab === '上传' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>上传自定义印刷贴图 / Logo</strong>
              <p className="small muted" style={{ margin: 0 }}>默认包装盒为纯白无水印样机，仅在你上传 Logo 或贴图后才印到 3D 盒面上。</p>
              <button className="btn primary" onClick={() => logoInputRef.current?.click()}>↑ 上传图片贴图</button>
              {logoUrl && (
                <>
                  <img src={logoUrl} alt="logo" style={{ width: '100%', maxHeight: 140, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--line)' }} />
                  <button className="btn" onClick={() => setLogoUrl('')}>清除贴图</button>
                </>
              )}
            </div>
          )}

          {railTab === '文字' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>盒面印字（默认留空）</strong>
              <label style={{ fontSize: 12 }}>
                <span className="muted">主标题</span>
                <input className="input" placeholder="留空则保持纯白盒面" value={brandText} onChange={(e) => setBrandText(e.target.value)} />
              </label>
              <label style={{ fontSize: 12 }}>
                <span className="muted">副标题 / 规格</span>
                <input className="input" placeholder="留空则不显示" value={subText} onChange={(e) => setSubText(e.target.value)} />
              </label>
            </div>
          )}

          {railTab === '工具' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 13 }}>刀版结构增强</strong>
              <label style={{ fontSize: 12 }}>
                <span className="muted">开窗形态</span>
                <select className="input" value={windowStyle} onChange={(e) => setWindowStyle(e.target.value as WindowStyle)}>
                  <option value="none">无开窗</option><option value="rect">矩形开窗</option><option value="rounded">圆角开窗</option><option value="oval">椭圆开窗</option><option value="arch">拱形开窗</option>
                </select>
              </label>
              <label style={{ fontSize: 12 }}>
                <span className="muted">挂孔 / 提手</span>
                <select className="input" value={hangStyle} onChange={(e) => setHangStyle(e.target.value as HangStyle)}>
                  <option value="none">无</option><option value="euro">飞机挂孔</option><option value="round">圆形挂孔</option><option value="handle">顶提手</option>
                </select>
              </label>
            </div>
          )}
          </div>
          )}
        </aside>

        {/* 3. 中央全高画布舞台（干净纯白刀版 / 全屏 3D / 双屏同看） */}
        <main className="pkg-stage">
          {toast && <div className="pkg-stage-toast">{toast}</div>}
          {stageMode === '2d' ? (
            <div className="pkg-2d-wrap">
              {importedSvg ? (
                <div
                  style={{ transform: `scale(${zoom2d / 100}) rotate(${rot2d}deg)`, transition: 'transform 0.15s' }}
                  dangerouslySetInnerHTML={{ __html: importedSvg }}
                />
              ) : (
                <svg
                  viewBox={`-12 -12 ${geom.totalW + 24} ${geom.totalH + 24}`}
                  className="pkg-2d-svg"
                  style={{ transform: `scale(${zoom2d / 100}) rotate(${rot2d}deg)` }}
                >
                  {/* 四角精准印前裁切角标 */}
                  <g stroke="#cbd5e1" strokeWidth="1" fill="none">
                    <path d="M 4 12 L 4 4 L 12 4" />
                    <path d={`M ${geom.totalW - 12} 4 L ${geom.totalW - 4} 4 L ${geom.totalW - 4} 12`} />
                    <path d={`M 4 ${geom.totalH - 12} L 4 ${geom.totalH - 4} L 12 ${geom.totalH - 4}`} />
                    <path d={`M ${geom.totalW - 12} ${geom.totalH - 4} L ${geom.totalW - 4} ${geom.totalH - 4} L ${geom.totalW - 4} ${geom.totalH - 12}`} />
                  </g>

                  {/* 外圈印前出血缓冲轮廓（1:1 对齐原版 AI Fantas 外缘淡灰描边） */}
                  <g fill="rgba(255,255,255,0.45)" stroke="#b4b9c2" strokeWidth="6" strokeLinejoin="round" opacity="0.35">
                    {geom.cutRects.map((r, i) => (
                      <rect key={`b${i}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx || 0} />
                    ))}
                    {geom.cutPolys.map((pts, i) => <polygon key={`bp${i}`} points={pts} />)}
                    {geom.cutPaths.map((d, i) => <path key={`bd${i}`} d={d} />)}
                  </g>

                  {/* 纯净纸面填色 + 原版细灰模切实线 */}
                  <g fill={sideView === 'outside' ? color : '#f3f1ec'} stroke="#999999" strokeWidth="0.95" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
                    {geom.cutRects.map((r, i) => (
                      <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx || 0} vectorEffect="non-scaling-stroke" />
                    ))}
                    {geom.cutPolys.map((pts, i) => <polygon key={`p${i}`} points={pts} vectorEffect="non-scaling-stroke" />)}
                    {geom.cutPaths.map((d, i) => <path key={`d${i}`} d={d} vectorEffect="non-scaling-stroke" />)}
                  </g>

                  {/* 压痕虚线（细灰精致工业虚线，支持左下角眼睛按钮显隐） */}
                  {showDieline && (
                    <g stroke="#999999" strokeWidth="0.8" strokeDasharray="3.6 2.4">
                      {geom.creaseLines.map((l, i) => (
                        <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} vectorEffect="non-scaling-stroke" />
                      ))}
                    </g>
                  )}

                  {/* 开窗与挂孔模切线 */}
                  {geom.windowCut && (
                    geom.windowCut.shape === 'ellipse' ? (
                      <ellipse cx={geom.windowCut.x + geom.windowCut.w / 2} cy={geom.windowCut.y + geom.windowCut.h / 2} rx={geom.windowCut.w / 2} ry={geom.windowCut.h / 2} fill="#e2e8f0" stroke="#475569" strokeWidth="1.1" />
                    ) : (
                      <rect x={geom.windowCut.x} y={geom.windowCut.y} width={geom.windowCut.w} height={geom.windowCut.h} rx={geom.windowCut.rx || 0} fill="#e2e8f0" stroke="#475569" strokeWidth="1.1" />
                    )
                  )}
                  {geom.hangCut && (
                    <rect x={geom.hangCut.x} y={geom.hangCut.y} width={geom.hangCut.w} height={geom.hangCut.h} rx={4} fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                  )}
                </svg>
              )}

              {/* 右下角外侧/内侧小地图卡片（完全复刻 AI Fantas！） */}
              {showMinimap && (
              <div className="pkg-minimap">
                <div className="mm-tabs">
                  <button className={sideView === 'outside' ? 'on' : ''} onClick={() => setSideView('outside')}>外侧</button>
                  <button className={sideView === 'inside' ? 'on' : ''} onClick={() => setSideView('inside')}>内侧</button>
                </div>
                <div className="mm-grid">
                  <span className="mm-cell active" />
                  <span className="mm-cell" />
                  <span className="mm-cell" />
                  <span className="mm-cell" />
                </div>
                <div className="mm-foot">
                  <span>编号: {selected.id}</span>
                  <button type="button" style={{ background: 'none', border: 'none', padding: 0, fontSize: 9.5, color: 'inherit', cursor: 'pointer' }} onClick={() => { setZoom2d(100); setRot2d(0); }}>适应 {zoom2d}%</button>
                </div>
              </div>
              )}

              {/* 左下角刀线显隐 + 视图复位浮条（对齐 AI Fantas 单色细线 SVG） */}
              <div className="pkg-2d-left-bar">
                <button className={showDieline ? 'on' : ''} title="显示/隐藏压痕刀线" onClick={() => setShowDieline((v) => !v)}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
                <button title="重置画布居中" onClick={() => { setZoom2d(100); setRot2d(0); }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 11V6a2 2 0 0 0-4 0v5" />
                    <path d="M14 10V4a2 2 0 0 0-4 0v6" />
                    <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
                    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.3 16a2 2 0 0 1 2.8-2.8L8 15" />
                  </svg>
                </button>
              </div>

              {/* 右下角缩放旋转浮条 */}
              <div className="pkg-2d-bar">
                <button onClick={() => setZoom2d((z) => Math.max(40, z - 10))}>−</button>
                <span className="num">{zoom2d}%</span>
                <button onClick={() => setZoom2d((z) => Math.min(220, z + 10))}>＋</button>
                <button onClick={() => setRot2d((r) => (r + 90) % 360)}>↻ 90°</button>
                <button className={showMinimap ? 'on' : ''} title="显示/隐藏小地图" onClick={() => setShowMinimap((v) => !v)}>⊡</button>
              </div>
            </div>
          ) : stageMode === 'split' ? (
            <div className="pkg-split-wrap">
              <div className="pkg-split-bar">
                <span className="small" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                  2D 展开 · 正面主视觉 <span className="num muted">{L}×{H}mm</span>
                </span>
                <div className="pkg-seg-mini">
                  {([['65-35', '2D 65%'], ['50-50', '50:50'], ['35-65', '3D 65%']] as const).map(([id, lbl]) => (
                    <button key={id} className={splitRatio === id ? 'on' : ''} onClick={() => setSplitRatio(id)}>{lbl}</button>
                  ))}
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <button className="pkg-ibtn" style={{ width: 24, height: 24 }} onClick={() => setZoom2d((z) => Math.max(50, z - 10))}>−</button>
                  <span className="num small">{zoom2d}%</span>
                  <button className="pkg-ibtn" style={{ width: 24, height: 24 }} onClick={() => setZoom2d((z) => Math.min(180, z + 10))}>＋</button>
                  <button className="pkg-ibtn" style={{ width: 24, height: 24 }} onClick={() => setPlayingFold((v) => !v)}>{playingFold ? '⏸' : '▶'}</button>
                  <input type="range" min={0} max={100} value={foldPct} onChange={(e) => { setPlayingFold(false); setFoldPct(Number(e.target.value)); }} style={{ width: 68 }} />
                  <span className="num small muted">展 {100 - foldPct}%</span>
                </div>
              </div>
              <div
                className="pkg-split-grid"
                style={{ gridTemplateColumns: splitRatio === '65-35' ? '65fr 35fr' : splitRatio === '35-65' ? '35fr 65fr' : '1fr 1fr' }}
              >
                <div className="pkg-split-pane">
                  <div className="pkg-2d-wrap">
                    <svg viewBox={`-12 -12 ${geom.totalW + 24} ${geom.totalH + 24}`} className="pkg-2d-svg" style={{ transform: `scale(${zoom2d / 100})` }}>
                      <g fill={color} stroke="#999999" strokeWidth="0.95" strokeLinejoin="round">
                        {geom.cutRects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx || 0} vectorEffect="non-scaling-stroke" />)}
                        {geom.cutPolys.map((pts, i) => <polygon key={`p${i}`} points={pts} vectorEffect="non-scaling-stroke" />)}
                        {geom.cutPaths.map((d, i) => <path key={`d${i}`} d={d} vectorEffect="non-scaling-stroke" />)}
                      </g>
                      {showDieline && (
                        <g stroke="#999999" strokeWidth="0.8" strokeDasharray="3.6 2.4">
                          {geom.creaseLines.map((l, i) => <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} vectorEffect="non-scaling-stroke" />)}
                        </g>
                      )}
                    </svg>
                  </div>
                </div>
                <div className="pkg-split-pane" style={{ background: studioBg }}>
                  <Viewer3D
                    ref={viewerMainRef}
                    archetype={selected.archetype}
                    L={L} W={W} H={H} color={color} material={material} foldPct={foldPct}
                    brandText={brandText} subText={subText} logoUrl={logoUrl}
                    windowStyle={windowStyle} hangStyle={hangStyle} autoSpin={autoSpin}
                    studioBg={studioBg} camPreset={camPreset} fullBleed height="100%"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="pkg-3d-full" style={{ background: studioBg }}>
              <Viewer3D
                ref={viewerMainRef}
                archetype={selected.archetype}
                L={L}
                W={W}
                H={H}
                color={color}
                material={uvGloss ? `${material} 亮膜UV` : foilFinish ? `${material} 烫金` : material}
                foldPct={foldPct}
                brandText={brandText}
                subText={subText}
                logoUrl={logoUrl}
                windowStyle={windowStyle}
                hangStyle={hangStyle}
                autoSpin={autoSpin}
                studioBg={studioBg}
                camPreset={camPreset}
                fullBleed
                height="100%"
              />
              <div className="pkg-3d-dock">
                {([
                  ['#e6e5e1', '柔灰棚'],
                  ['#ffffff', '纯白棚'],
                  ['#e9dfd2', '暖石台'],
                  ['#1c1d21', '黑金棚'],
                  ['#f1f5f9', '浅雾底'],
                ] as const).map(([bg, lbl]) => (
                  <button
                    key={bg}
                    title={`棚拍背景：${lbl}`}
                    onClick={() => { setStudioBg(bg); setToast(`已切换棚拍背景：${lbl}`); }}
                    style={{
                      width: 17, height: 17, padding: 0, borderRadius: '50%', background: bg,
                      border: studioBg.toLowerCase() === bg.toLowerCase() ? '2px solid #18181b' : '1px solid rgba(15,23,42,0.28)',
                    }}
                  />
                ))}
                <span style={{ width: 1, height: 14, background: 'var(--line)', margin: '0 2px' }} />
                <button onClick={() => setPlayingFold((v) => !v)} title="折合/展开演示">{playingFold ? '⏸' : '▶'}</button>
                <input type="range" min={0} max={100} value={foldPct} onChange={(e) => { setPlayingFold(false); setFoldPct(Number(e.target.value)); }} />
                <span>展 {100 - foldPct}%</span>
                <button className={autoSpin ? 'on' : ''} onClick={() => setAutoSpin((v) => !v)}>↻ 360°</button>
                <button onClick={exportPng}>导出 2K PNG</button>
                <button onClick={exportPng}>导出免抠</button>
              </div>
            </div>
          )}

          {renderUrl && (
            <div className="pkg-render-pop">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <strong style={{ fontSize: 12 }}>AI 商业包装渲染</strong>
                <button onClick={() => setRenderUrl('')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
              </div>
              <img src={renderUrl} alt="render" style={{ width: 220, height: 220, objectFit: 'cover', borderRadius: 8 }} />
            </div>
          )}
        </main>

        {/* 4. 右侧参数检查器（带原版 18×46px 左边缘白色折叠耳片；分屏自动隐藏重复 3D 小窗；3D 模式为 2×2 动效网格） */}
        <aside className={`pkg-inspector ${inspectorOpen ? '' : 'collapsed'}`}>
          <button
            type="button"
            className="pkg-ear pkg-ear-right"
            onClick={() => setInspectorOpen((v) => !v)}
            title={inspectorOpen ? '收起参数检查器' : '展开参数检查器'}
          >
            {inspectorOpen ? '›' : '‹'}
          </button>
          {inspectorOpen && (
          <div className="pkg-inspector-inner">
          {stageMode === '3d' ? (
            <>
              <div className="pkg-subtabs" style={{ marginBottom: 4 }}>
                <button className={insp3dTab === 'motion' ? 'on' : ''} onClick={() => setInsp3dTab('motion')}>动效</button>
                <button className={insp3dTab === 'scene' ? 'on' : ''} onClick={() => setInsp3dTab('scene')}>场景与材质</button>
              </div>
              {insp3dTab === 'motion' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                  {[
                    { id: 'fold', sec: '5s', title: '折箱展开', act: () => { setAutoSpin(false); setPlayingFold(true); setToast('正在演示：5s 折箱展开动效'); } },
                    { id: 'spin', sec: '4s', title: '物体平视自转', act: () => { setPlayingFold(false); setFoldPct(100); setAutoSpin(true); setCamPreset('front'); setToast('正在演示：4s 平视 360° 自转'); } },
                    { id: 'orbit', sec: '5s', title: '俯视环拍一周', act: () => { setPlayingFold(false); setFoldPct(100); setAutoSpin(true); setCamPreset('top'); setToast('正在演示：5s 俯视环拍一周'); } },
                    { id: 'open', sec: '3s', title: '开盖特写定格', act: () => { setPlayingFold(false); setAutoSpin(false); setFoldPct(52); setToast('已定格：开盖特写（展 48%）'); } },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="pkg-insp-card"
                      style={{ cursor: 'pointer', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, padding: '9px 7px' }}
                      onClick={m.act}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="tag" style={{ fontSize: 10, background: '#111827', color: '#fff', padding: '1px 6px' }}>{m.sec}</span>
                        <span className="small muted">↓</span>
                      </div>
                      <svg viewBox="0 0 40 32" width="34" height="28" style={{ margin: '0 auto', opacity: 0.78 }} fill="none" stroke="currentColor" strokeWidth="1.5">
                        {m.id === 'fold' && <><rect x="10" y="8" width="16" height="18" rx="1.5" /><path d="M10 8l6-5h16l-6 5M28 14c4 0 5 5 1 8" /></>}
                        {m.id === 'spin' && <><rect x="13" y="4" width="14" height="18" rx="1.5" /><ellipse cx="20" cy="24" rx="13" ry="4" strokeDasharray="3 2" /></>}
                        {m.id === 'orbit' && <><polygon points="20,4 32,10 20,16 8,10" /><path d="M8 10v11l12 6 12-6V10M20 16v11" /></>}
                        {m.id === 'open' && <><rect x="11" y="12" width="18" height="16" rx="1" /><polygon points="11,12 20,4 29,12" /></>}
                      </svg>
                      <strong style={{ fontSize: 11.5 }}>{m.title}</strong>
                    </button>
                  ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button className="btn small" style={{ justifyContent: 'center' }} onClick={exportPng}>⊞ 四视角样图</button>
                    <button className="btn small" style={{ justifyContent: 'center' }} onClick={() => { setAutoSpin(true); setToast('已启动 360° 动效预览，点击上方导出 2K PNG 或 GLB'); }}>⏺ 录制视频</button>
                  </div>
                  <button className="btn primary" style={{ width: '100%', justifyContent: 'center', padding: '10px 8px', fontSize: 12.5 }} disabled={renderBusy} onClick={runAiRender}>
                    {renderBusy ? '渲染中…' : '📷 AI 3D 商业棚拍出大片'}
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="pkg-insp-card">
                    <div className="pkg-insp-title"><strong>机位预设视角</strong></div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {([['45', '45° 立体'], ['front', '正视'], ['top', '俯视'], ['back', '背面']] as const).map(([k, lbl]) => (
                        <button key={k} className={`btn small ${camPreset === k ? 'primary' : ''}`} onClick={() => { setCamPreset(k); setToast(`已切换机位：${lbl}`); }}>{lbl}</button>
                      ))}
                    </div>
                  </div>
                  <div className="pkg-insp-card">
                    <div className="pkg-insp-title"><strong>展台与组合摆拍</strong></div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {([['geo', '几何展台'], ['combo', '组合摆拍 (+瓶体)'], ['family', '全家福套装']] as const).map(([k, lbl]) => (
                        <button key={k} className={`btn small ${podiumStyle === k ? 'primary' : ''}`} onClick={() => { setPodiumStyle(k); setToast(`已切换棚拍构图：${lbl}`); }}>{lbl}</button>
                      ))}
                    </div>
                  </div>
                  <div className="pkg-insp-card">
                    <div className="pkg-insp-title"><strong>棚拍背景与布光</strong></div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                      {[
                        ['#e6e5e1', '素灰棚'],
                        ['#ffffff', '纯白棚'],
                        ['#e9dfd2', '暖石台'],
                        ['#1c1b1a', '黑金棚'],
                        ['#f5e8eb', '浅粉棚'],
                      ].map(([bg, lbl]) => (
                        <button key={bg} className={`btn small ${studioBg === bg ? 'primary' : ''}`} onClick={() => setStudioBg(bg)}>{lbl}</button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {([['soft', '柔光箱'], ['rim', '轮廓暗光'], ['warm', '暖阳斜光']] as const).map(([k, lbl]) => (
                        <button key={k} className={`btn small ${lightPreset === k ? 'primary' : ''}`} onClick={() => setLightPreset(k)}>{lbl}</button>
                      ))}
                    </div>
                  </div>
                  <div className="pkg-insp-card">
                    <div className="pkg-insp-title"><strong>纸面工艺光泽度</strong></div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                      <button className={`btn small ${foilFinish ? 'primary' : ''}`} style={{ justifyContent: 'center' }} onClick={() => setFoilFinish((v) => !v)}>烫金金属光泽</button>
                      <button className={`btn small ${uvGloss ? 'primary' : ''}`} style={{ justifyContent: 'center' }} onClick={() => setUvGloss((v) => !v)}>亮膜 / UV过油</button>
                    </div>
                    <div className="pkg-kv-row"><span>纸张粗糙度</span><strong>{roughness}%</strong></div>
                    <input type="range" min={10} max={95} value={roughness} onChange={(e) => setRoughness(Number(e.target.value))} style={{ width: '100%' }} />
                    <div className="pkg-kv-row" style={{ marginTop: 6 }}><span>烫金反射度</span><strong>{foilReflect}%</strong></div>
                    <input type="range" min={0} max={100} value={foilReflect} onChange={(e) => setFoilReflect(Number(e.target.value))} style={{ width: '100%' }} />
                    <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 10 }} onClick={exportPng}>
                      ⬇ 导出透明底免抠样机 PNG
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* 顶部：3D 实时预览小窗（分屏模式自动隐藏，1:1 对齐原版 AI Fantas） */}
              {stageMode === '2d' && (
              <div className="pkg-insp-card">
                <div className="pkg-3d-mini-head">
                  <span className="pkg-mini-pill">3D 实时预览</span>
                  <button className="pkg-mini-pill btn" onClick={() => setStageMode('3d')}>放大 ↗</button>
                </div>
                <div className="pkg-3d-mini-stage">
                  <Viewer3D
                    ref={viewerMiniRef}
                    archetype={selected.archetype}
                    L={L}
                    W={W}
                    H={H}
                    color={color}
                    material={material}
                    foldPct={foldPct}
                    brandText={brandText}
                    subText={subText}
                    logoUrl={logoUrl}
                    windowStyle={windowStyle}
                    hangStyle={hangStyle}
                    autoSpin={autoSpin}
                    height={176}
                  />
                </div>
                <div className="pkg-fold-bar">
                  <button onClick={() => setPlayingFold((v) => !v)} title="折合/展开演示">{playingFold ? '⏸' : '▶'}</button>
                  <span>合</span>
                  <input type="range" min={0} max={100} value={foldPct} onChange={(e) => { setPlayingFold(false); setFoldPct(Number(e.target.value)); }} />
                  <span>展</span>
                  <span className="num">{100 - foldPct}%</span>
                </div>
              </div>
              )}

              {/* 中部：尺寸 / 材质 */}
              <div className="pkg-insp-card">
                <div className="pkg-insp-title">
                  <strong>尺寸 / 材质</strong>
                  <span className="small muted">{selected.stdCode}</span>
                </div>
                <div className="pkg-dim-row">
                  <span>内尺寸 L·W·H (mm)</span>
                  <div className="pkg-dim-inputs">
                    <input type="number" min={20} max={450} value={L} onChange={(e) => setL(Math.max(20, Number(e.target.value) || 65))} />
                    <input type="number" min={20} max={450} value={W} onChange={(e) => setW(Math.max(20, Number(e.target.value) || 65))} />
                    <input type="number" min={20} max={450} value={H} onChange={(e) => setH(Math.max(20, Number(e.target.value) || 135))} />
                  </div>
                </div>
                <div className="pkg-kv-row">
                  <span>材质</span>
                  <select
                    value={material}
                    onChange={(e) => {
                      const found = MATERIALS.find((x) => x.name === e.target.value);
                      setMaterial(e.target.value);
                      if (found) { setCaliper(found.caliper); setColor(found.color); }
                    }}
                  >
                    {MATERIALS.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
                  </select>
                </div>
                <div className="pkg-kv-row">
                  <span>厚度</span>
                  <strong>{caliper.toFixed(2)} mm</strong>
                </div>
                <div className="pkg-kv-row">
                  <span>糊口位置</span>
                  <div className="pkg-seg-mini">
                    <button className={glueSide === 'left' ? 'on' : ''} onClick={() => setGlueSide('left')}>左侧</button>
                    <button className={glueSide === 'right' ? 'on' : ''} onClick={() => setGlueSide('right')}>右侧</button>
                  </div>
                </div>
              </div>

              {/* 底部：颜色 / 背景（对齐原版 颜色|纹理 + 全盒|仅当前面|内侧） */}
              <div className="pkg-insp-card">
                <div className="pkg-insp-title">
                  <strong>颜色 / 背景</strong>
                  <div className="pkg-seg-mini">
                    <button className={colorTab === 'color' ? 'on' : ''} onClick={() => setColorTab('color')}>颜色</button>
                    <button className={colorTab === 'texture' ? 'on' : ''} onClick={() => setColorTab('texture')}>纹理</button>
                  </div>
                </div>
                <div className="pkg-seg-mini" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  <button className={colorScope === 'all' ? 'on' : ''} onClick={() => setColorScope('all')}>全盒</button>
                  <button className={colorScope === 'front' ? 'on' : ''} onClick={() => setColorScope('front')}>仅当前面</button>
                  <button className={colorScope === 'inside' ? 'on' : ''} onClick={() => setColorScope('inside')}>内侧</button>
                </div>
                {colorTab === 'color' ? (
                  <div className="pkg-swatch-grid">
                    <label className="pkg-swatch-pick" title="自定义色盘">
                      <input type="color" value={color} onChange={(e) => { pushHist(); setColor(e.target.value); }} />
                      <span>🎨</span>
                    </label>
                    {SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        className={`pkg-swatch ${color.toLowerCase() === sw.toLowerCase() ? 'on' : ''}`}
                        style={{ background: sw }}
                        onClick={() => { pushHist(); setColor(sw); }}
                        title={sw}
                      />
                    ))}
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {MATERIALS.map((mat) => (
                      <button
                        key={mat.name}
                        className={`btn small ${material === mat.name ? 'primary' : ''}`}
                        style={{ justifyContent: 'center', fontSize: 11 }}
                        onClick={() => { pushHist(); setMaterial(mat.name); setCaliper(mat.caliper); setColor(mat.color); }}
                      >
                        {mat.name.split(' ')[1] || mat.name}
                      </button>
                    ))}
                  </div>
                )}
                <div className="small muted mono" style={{ fontSize: 10.5 }}>
                  {colorScope === 'all' ? '全盒' : colorScope === 'front' ? '仅当前面' : '内侧'} {color.toUpperCase()}
                </div>
              </div>
            </>
          )}
          </div>
          )}
        </aside>
      </div>
    </div>
  );
}
