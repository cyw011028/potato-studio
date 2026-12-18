import { useEffect, useRef, useState } from 'react';
import type { CanvasNode } from '../../../../packages/shared/src/types';

/** 真实可绘图的「画草图」画布节点（实时导出 PNG DataURL 供下游 AI 绘图 / 视频节点直接作为参考图） */
export function SketchNodeCanvas({
  node,
  onSaveDataUrl,
}: {
  node: CanvasNode;
  onSaveDataUrl: (url: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState('#18181b');
  const [brushSize, setBrushSize] = useState(4);
  const [eraser, setEraser] = useState(false);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const existing = String(node.metadata?.url || node.assetId || '');
    if (existing.startsWith('data:image/')) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, cv.width, cv.height);
      img.src = existing;
    }
  }, [node.id]);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / Math.max(1, r.width)) * cv.width,
      y: ((e.clientY - r.top) / Math.max(1, r.height)) * cv.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    cv.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPt(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraser ? '#ffffff' : color;
    ctx.lineWidth = eraser ? brushSize * 3.2 : brushSize;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.stopPropagation();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPt(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.stopPropagation();
    drawingRef.current = false;
    const cv = canvasRef.current;
    if (cv) onSaveDataUrl(cv.toDataURL('image/png'));
  };

  const clearBoard = () => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    onSaveDataUrl(cv.toDataURL('image/png'));
  };

  return (
    <div className="pc-sketch-wrap" onMouseDown={(e) => e.stopPropagation()}>
      <div className="pc-sketch-bar">
        <div className="pc-sketch-colors">
          {['#18181b', '#ef4444', '#3b82f6', '#10b981', '#f59e0b'].map((c) => (
            <button
              key={c}
              className={`pc-swatch ${!eraser && color === c ? 'on' : ''}`}
              style={{ background: c }}
              title="切换画笔颜色"
              onClick={() => { setEraser(false); setColor(c); }}
            />
          ))}
        </div>
        <div className="pc-sketch-tools">
          {[2, 5, 10].map((sz) => (
            <button
              key={sz}
              className={!eraser && brushSize === sz ? 'on' : ''}
              onClick={() => { setEraser(false); setBrushSize(sz); }}
            >
              {sz}px
            </button>
          ))}
          <button className={eraser ? 'on' : ''} onClick={() => setEraser((v) => !v)}>橡皮</button>
          <button onClick={clearBoard}>清空</button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={640}
        height={400}
        className="pc-sketch-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
    </div>
  );
}

/** 真实可拖拽分屏的「图像对比」节点（自动接入上游 2 张图或支持对比任意两张生成图） */
export function CompareNodeCanvas({
  upstreamUrls,
}: {
  upstreamUrls: string[];
}) {
  const [split, setSplit] = useState(50);
  const wrapRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const imgA = upstreamUrls[0] || '';
  const imgB = upstreamUrls[1] || '';

  const updateFromClientX = (clientX: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const pct = Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100));
    setSplit(Math.round(pct));
  };

  if (!imgA && !imgB) {
    return (
      <div className="pc-empty-media">
        <span className="pc-empty-title">图像对比</span>
        <span className="pc-empty-sub">从左侧连接 2 个「图片」节点（原图与生成图），即可拖动滑块实时对比细节。</span>
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="pc-compare-wrap"
      onMouseDown={(e) => {
        e.stopPropagation();
        draggingRef.current = true;
        updateFromClientX(e.clientX);
      }}
      onMouseMove={(e) => {
        if (!draggingRef.current) return;
        e.stopPropagation();
        updateFromClientX(e.clientX);
      }}
      onMouseUp={(e) => {
        e.stopPropagation();
        draggingRef.current = false;
      }}
      onMouseLeave={() => { draggingRef.current = false; }}
    >
      {imgB ? (
        <img src={imgB} alt="对比图 B" className="pc-compare-img" draggable={false} />
      ) : (
        <div className="pc-compare-empty-half">再连入第 2 张图片进行对比</div>
      )}
      {imgA && (
        <div className="pc-compare-overlay" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <img src={imgA} alt="原图 A" className="pc-compare-img" draggable={false} />
        </div>
      )}
      <div className="pc-compare-line" style={{ left: `${split}%` }}>
        <span className="pc-compare-knob">↔</span>
      </div>
      <span className="pc-compare-lbl left">原图 A</span>
      <span className="pc-compare-lbl right">结果 B · {split}%</span>
    </div>
  );
}
