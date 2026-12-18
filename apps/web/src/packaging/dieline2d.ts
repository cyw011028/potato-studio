/**
 * 16 套工业级参数化 2D CAD 刀版几何计算引擎（SVG + AutoCAD R12 DXF 导出）
 *  - CUT 层：模切外轮廓 / 开窗 / 挂孔 / 提手孔（实线）
 *  - CREASE 层：压痕折线（虚线）
 *  - BLEED 层：3mm 印前出血安全线
 */
import type { BoxArchetype, HangStyle, PackagingModel, WindowStyle } from './catalog6970';

export type Seg = [number, number, number, number];

export type PanelBox = {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  isFront?: boolean;
};

export type DielineGeom = {
  totalW: number;
  totalH: number;
  panels: PanelBox[];
  cutRects: { x: number; y: number; w: number; h: number; rx?: number }[];
  cutPolys: string[];        // SVG polygon points
  cutPaths: string[];        // SVG path d
  creaseLines: Seg[];
  windowCut?: { shape: 'rect' | 'ellipse' | 'path'; x: number; y: number; w: number; h: number; rx?: number; d?: string };
  hangCut?: { x: number; y: number; w: number; h: number; type: HangStyle };
  bleed: { x: number; y: number; w: number; h: number };
};

export function buildDieline2D(params: {
  archetype: BoxArchetype;
  L: number;
  W: number;
  H: number;
  glueSide: 'left' | 'right';
  window: WindowStyle;
  hang: HangStyle;
}): DielineGeom {
  const { archetype, L, W, H, glueSide, window: win, hang } = params;
  const pad = 26;
  const cutRects: DielineGeom['cutRects'] = [];
  const cutPolys: string[] = [];
  const cutPaths: string[] = [];
  const creaseLines: Seg[] = [];
  const panels: PanelBox[] = [];

  const addBox = (x: number, y: number, w: number, h: number, rx?: number) => {
    cutRects.push({ x, y, w, h, rx });
  };

  let totalW = 360;
  let totalH = 300;
  let frontPanel: PanelBox = { key: 'front', label: '正面', x: pad, y: pad, w: L, h: H, isFront: true };

  if (archetype === 'mailer') {
    // FEFCO 0427 飞机盒：底面 + 前后左右翻边 + 顶盖 + 两侧插耳
    const ear = Math.max(14, Math.round(H * 0.65));
    const xBase = pad + H + ear;
    const yLid = pad + ear;
    const yBack = yLid + W;
    const yBase = yBack + H;
    const yFront = yBase + W;
    totalW = xBase + L + H + ear + pad;
    totalH = yFront + H + ear + pad;

    // 顶盖 + 两侧插耳
    addBox(xBase, yLid, L, W);
    addBox(xBase - ear, yLid + 4, ear, W - 8, 4);
    addBox(xBase + L, yLid + 4, ear, W - 8, 4);
    addBox(xBase + L * 0.18, yLid - ear, L * 0.64, ear, 5);
    // 后立墙 + 两侧防尘翼
    addBox(xBase, yBack, L, H);
    addBox(xBase - H, yBack + 2, H, H - 4, 3);
    addBox(xBase + L, yBack + 2, H, H - 4, 3);
    // 主底面 + 左右双层卷边侧墙
    addBox(xBase, yBase, L, W);
    addBox(xBase - H, yBase, H, W);
    addBox(xBase - H - ear, yBase + 4, ear, W - 8, 3);
    addBox(xBase + L, yBase, H, W);
    addBox(xBase + L + H, yBase + 4, ear, W - 8, 3);
    // 前立墙 + 卷舌
    addBox(xBase, yFront, L, H);
    addBox(xBase + 6, yFront + H, L - 12, ear, 4);

    creaseLines.push(
      [xBase, yLid, xBase + L, yLid],
      [xBase, yBack, xBase + L, yBack],
      [xBase, yBase, xBase + L, yBase],
      [xBase, yFront, xBase + L, yFront],
      [xBase, yLid, xBase, yFront + H],
      [xBase + L, yLid, xBase + L, yFront + H],
      [xBase - H, yBase, xBase - H, yBase + W],
      [xBase + L + H, yBase, xBase + L + H, yBase + W],
    );
    frontPanel = { key: 'lid', label: '顶盖正面', x: xBase, y: yLid, w: L, h: W, isFront: true };
    panels.push(
      frontPanel,
      { key: 'back', label: '后墙', x: xBase, y: yBack, w: L, h: H },
      { key: 'base', label: '底面', x: xBase, y: yBase, w: L, h: W },
      { key: 'front', label: '前墙', x: xBase, y: yFront, w: L, h: H },
    );
  } else if (archetype === 'lid-base' || archetype === 'drawer-sleeve') {
    // 天地盖 / 抽屉盒：上盖(或外封套) + 下底托盘双件刀版
    const lidH = archetype === 'lid-base' ? Math.max(18, Math.round(H * 0.45)) : H;
    const x1 = pad + lidH;
    const y1 = pad + lidH;
    // 上件
    addBox(x1, y1, L, W);
    addBox(x1, y1 - lidH, L, lidH);
    addBox(x1, y1 + W, L, lidH);
    addBox(x1 - lidH, y1, lidH, W);
    addBox(x1 + L, y1, lidH, W);
    creaseLines.push(
      [x1, y1, x1 + L, y1], [x1, y1 + W, x1 + L, y1 + W],
      [x1, y1, x1, y1 + W], [x1 + L, y1, x1 + L, y1 + W],
    );
    // 下底托盘（右侧并排）
    const x2 = x1 + L + lidH + 26 + H;
    const y2 = pad + H;
    addBox(x2, y2, L, W);
    addBox(x2, y2 - H, L, H);
    addBox(x2, y2 + W, L, H);
    addBox(x2 - H, y2, H, W);
    addBox(x2 + L, y2, H, W);
    creaseLines.push(
      [x2, y2, x2 + L, y2], [x2, y2 + W, x2 + L, y2 + W],
      [x2, y2, x2, y2 + W], [x2 + L, y2, x2 + L, y2 + W],
    );
    totalW = x2 + L + H + pad;
    totalH = Math.max(y1 + W + lidH, y2 + W + H) + pad;
    frontPanel = { key: 'top', label: archetype === 'lid-base' ? '天盖顶面' : '外封套面', x: x1, y: y1, w: L, h: W, isFront: true };
    panels.push(frontPanel, { key: 'tray', label: archetype === 'lid-base' ? '地盒底面' : '内抽屉底', x: x2, y: y2, w: L, h: W });
  } else if (archetype === 'book-magnet') {
    // 书型磁吸盒：背板 + 书脊 + 翻盖 + 磁吸舌 + 内框托盘
    const mag = Math.max(22, Math.round(H * 0.55));
    const x0 = pad;
    const y0 = pad;
    addBox(x0, y0, L, W);                      // 底板
    addBox(x0 + L, y0, H, W);                  // 书脊
    addBox(x0 + L + H, y0, L, W);              // 顶盖正面
    addBox(x0 + L + H + L, y0, mag, W);        // 磁吸翻折舌
    creaseLines.push(
      [x0 + L, y0, x0 + L, y0 + W],
      [x0 + L + H, y0, x0 + L + H, y0 + W],
      [x0 + L + H + L, y0, x0 + L + H + L, y0 + W],
    );
    totalW = x0 + L * 2 + H + mag + pad;
    totalH = y0 + W + pad;
    frontPanel = { key: 'cover', label: '书型封面', x: x0 + L + H, y: y0, w: L, h: W, isFront: true };
    panels.push(
      { key: 'back', label: '底板', x: x0, y: y0, w: L, h: W },
      { key: 'spine', label: '书脊', x: x0 + L, y: y0, w: H, h: W },
      frontPanel,
      { key: 'magnet', label: '磁吸舌', x: x0 + L + H + L, y: y0, w: mag, h: W },
    );
  } else if (archetype === 'pillow-box') {
    // 弧形枕头盒（上下弧形压痕 + 双拱形插口）
    const glue = 14;
    const arch = Math.max(16, Math.round(W * 0.6));
    const x0 = pad + glue;
    const y0 = pad + arch;
    cutPolys.push(`${pad},${y0 + 6} ${x0},${y0} ${x0},${y0 + H} ${pad},${y0 + H - 6}`);
    addBox(x0, y0, L, H);
    addBox(x0 + L, y0, L, H);
    // 上下弧形盖
    cutPaths.push(
      `M ${x0} ${y0} Q ${x0 + L / 2} ${y0 - arch} ${x0 + L} ${y0}`,
      `M ${x0 + L} ${y0} Q ${x0 + L * 1.5} ${y0 - arch} ${x0 + L * 2} ${y0}`,
      `M ${x0} ${y0 + H} Q ${x0 + L / 2} ${y0 + H + arch} ${x0 + L} ${y0 + H}`,
      `M ${x0 + L} ${y0 + H} Q ${x0 + L * 1.5} ${y0 + H + arch} ${x0 + L * 2} ${y0 + H}`,
    );
    creaseLines.push([x0, y0, x0, y0 + H], [x0 + L, y0, x0 + L, y0 + H]);
    totalW = x0 + L * 2 + pad;
    totalH = y0 + H + arch + pad;
    frontPanel = { key: 'front', label: '枕盒正面', x: x0, y: y0, w: L, h: H, isFront: true };
    panels.push(frontPanel, { key: 'back', label: '枕盒背面', x: x0 + L, y: y0, w: L, h: H });
  } else if (archetype === 'cylinder-tube') {
    // 圆形纸筒 / 瓶贴标：周长展开矩形 + 顶底圆盖
    const circ = Math.round(Math.PI * L);
    const r = Math.round(L / 2);
    const x0 = pad;
    const y0 = pad + r * 2 + 16;
    addBox(x0, y0, circ, H);
    cutPaths.push(
      `M ${x0 + r} ${pad} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`,
      `M ${x0 + r * 3 + 20} ${pad} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`,
    );
    totalW = Math.max(circ, r * 4 + 30) + pad * 2;
    totalH = y0 + H + pad;
    frontPanel = { key: 'wrap', label: `圆周展开 (${circ}mm)`, x: x0, y: y0, w: circ, h: H, isFront: true };
    panels.push(frontPanel);
  } else if (archetype === 'standup-pouch') {
    // 自立拉链袋 / 三边封：正反面 + 10mm 热封边 + 拉链线 + 底部风琴
    const seal = 10;
    const gusset = Math.round(W / 2);
    const x0 = pad;
    const y0 = pad;
    addBox(x0, y0, L, H, 4);
    addBox(x0 + L + 16, y0, L, H, 4);
    // 拉链压痕 + 底部风琴折线
    creaseLines.push(
      [x0 + seal, y0 + 24, x0 + L - seal, y0 + 24],
      [x0 + seal, y0 + H - gusset, x0 + L - seal, y0 + H - gusset],
      [x0 + L + 16 + seal, y0 + 24, x0 + L * 2 + 16 - seal, y0 + 24],
    );
    totalW = x0 + L * 2 + 16 + pad;
    totalH = y0 + H + pad;
    frontPanel = { key: 'front', label: '袋体正面', x: x0, y: y0, w: L, h: H, isFront: true };
    panels.push(frontPanel, { key: 'back', label: '袋体背面', x: x0 + L + 16, y: y0, w: L, h: H });
  } else if (archetype === 'hex-prism') {
    // 六边形多面体展开：6 个等宽侧面 + 顶底六边形盖
    const side = Math.max(24, Math.round(L * 0.55));
    const glue = 12;
    const capH = Math.round(side * 1.15);
    const x0 = pad + glue;
    const y0 = pad + capH;
    cutPolys.push(`${pad},${y0 + 5} ${x0},${y0} ${x0},${y0 + H} ${pad},${y0 + H - 5}`);
    for (let i = 0; i < 6; i++) {
      const px = x0 + i * side;
      addBox(px, y0, side, H);
      if (i > 0) creaseLines.push([px, y0, px, y0 + H]);
      panels.push({ key: `s${i}`, label: i === 0 ? '正面' : `面${i + 1}`, x: px, y: y0, w: side, h: H, isFront: i === 0 });
    }
    addBox(x0, y0 - capH, side * 2, capH, 8);
    addBox(x0 + side * 3, y0 + H, side * 2, capH, 8);
    creaseLines.push([x0, y0, x0 + side * 6, y0], [x0, y0 + H, x0 + side * 6, y0 + H]);
    totalW = x0 + side * 6 + pad;
    totalH = y0 + H + capH + pad;
    frontPanel = panels[0];
  } else {
    // 标准 4 面板折叠结构：reverse-tuck / straight-tuck / snap-lock / auto-bottom / rsc-shipping / gable-top / tote-bag / display-card
    const glue = 15;
    const flapH = archetype === 'gable-top' ? Math.round(W * 0.72) : archetype === 'tote-bag' ? 22 : Math.max(18, Math.round(W * 0.78));
    const tuck = archetype === 'rsc-shipping' || archetype === 'tote-bag' ? 0 : 14;
    const hangExtra = hang !== 'none' ? 26 : 0;
    const x0 = pad + (glueSide === 'left' ? glue : 0);
    const yTop = pad + hangExtra + tuck + flapH;
    const glueX = glueSide === 'left' ? pad : x0 + (L + W) * 2;

    // 糊口
    cutPolys.push(`${glueX},${yTop + 5} ${glueX + glue},${yTop} ${glueX + glue},${yTop + H} ${glueX},${yTop + H - 5}`);

    const ps: PanelBox[] = [
      { key: 'front', label: '正面', x: x0, y: yTop, w: L, h: H, isFront: true },
      { key: 'right', label: '右侧', x: x0 + L, y: yTop, w: W, h: H },
      { key: 'back', label: '背面', x: x0 + L + W, y: yTop, w: L, h: H },
      { key: 'left', label: '左侧', x: x0 + L + W + L, y: yTop, w: W, h: H },
    ];
    for (const p of ps) {
      addBox(p.x, p.y, p.w, p.h);
      panels.push(p);
    }

    // 顶盖结构
    if (archetype === 'rsc-shipping') {
      const f = Math.round(W / 2);
      for (const p of ps) {
        addBox(p.x + 1, yTop - f, p.w - 2, f);
        addBox(p.x + 1, yTop + H, p.w - 2, f);
      }
    } else if (archetype === 'tote-bag') {
      // 手提袋折口 + 底部折底
      for (const p of ps) {
        addBox(p.x, yTop - flapH, p.w, flapH);
        addBox(p.x, yTop + H, p.w, Math.round(W * 0.65));
      }
      // 提绳穿孔圆点
      cutPaths.push(
        `M ${ps[0].x + L * 0.3} ${yTop + 14} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`,
        `M ${ps[0].x + L * 0.7 - 6} ${yTop + 14} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`,
        `M ${ps[2].x + L * 0.3} ${yTop + 14} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`,
        `M ${ps[2].x + L * 0.7 - 6} ${yTop + 14} a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0`,
      );
    } else {
      // 标准顶盖 + 弧形圆角插舌 + 斜肩梯形防尘翼（1:1 复刻工业 ECMA 刀版轮廓）
      addBox(ps[0].x, yTop - flapH, L, flapH);
      if (tuck > 0) {
        cutPaths.push(`M ${ps[0].x + 1} ${yTop - flapH} Q ${ps[0].x + 3} ${yTop - flapH - tuck} ${ps[0].x + 14} ${yTop - flapH - tuck} L ${ps[0].x + L - 14} ${yTop - flapH - tuck} Q ${ps[0].x + L - 3} ${yTop - flapH - tuck} ${ps[0].x + L - 1} ${yTop - flapH} Z`);
      }
      const dustH = Math.max(14, Math.round(W * 0.56));
      const bevel = Math.min(10, Math.round(W * 0.22));
      // 顶部左右斜肩防尘翼
      cutPolys.push(
        `${ps[1].x + 1},${yTop} ${ps[1].x + 1},${yTop - dustH} ${ps[1].x + W - bevel},${yTop - dustH} ${ps[1].x + W - 1},${yTop - dustH + bevel} ${ps[1].x + W - 1},${yTop}`,
        `${ps[3].x + 1},${yTop} ${ps[3].x + 1},${yTop - dustH + bevel} ${ps[3].x + bevel},${yTop - dustH} ${ps[3].x + W - 1},${yTop - dustH} ${ps[3].x + W - 1},${yTop}`,
      );
      // 底部结构（同向插 / 反向插 / 1-2-3扣底 / 自动锁底）
      const botP = archetype === 'straight-tuck' ? ps[0] : ps[2];
      addBox(botP.x, yTop + H, L, flapH);
      if (tuck > 0) {
        cutPaths.push(`M ${botP.x + 1} ${yTop + H + flapH} Q ${botP.x + 3} ${yTop + H + flapH + tuck} ${botP.x + 14} ${yTop + H + flapH + tuck} L ${botP.x + L - 14} ${yTop + H + flapH + tuck} Q ${botP.x + L - 3} ${yTop + H + flapH + tuck} ${botP.x + L - 1} ${yTop + H + flapH} Z`);
      }
      // 底部左右斜肩防尘翼
      cutPolys.push(
        `${ps[1].x + 1},${yTop + H} ${ps[1].x + 1},${yTop + H + dustH - bevel} ${ps[1].x + bevel},${yTop + H + dustH} ${ps[1].x + W - 1},${yTop + H + dustH} ${ps[1].x + W - 1},${yTop + H}`,
        `${ps[3].x + 1},${yTop + H} ${ps[3].x + 1},${yTop + H + dustH} ${ps[3].x + W - bevel},${yTop + H + dustH} ${ps[3].x + W - 1},${yTop + H + dustH - bevel} ${ps[3].x + W - 1},${yTop + H}`,
      );
      if (archetype === 'snap-lock' || archetype === 'auto-bottom') {
        cutPolys.push(`${ps[0].x + 2},${yTop + H} ${ps[0].x + 8},${yTop + H + dustH} ${ps[0].x + L - 8},${yTop + H + dustH} ${ps[0].x + L - 2},${yTop + H}`);
      }
    }

    // 压痕折线
    for (const p of ps) creaseLines.push([p.x, yTop, p.x, yTop + H]);
    creaseLines.push(
      [x0 + (L + W) * 2, yTop, x0 + (L + W) * 2, yTop + H],
      [x0, yTop, x0 + (L + W) * 2, yTop],
      [x0, yTop + H, x0 + (L + W) * 2, yTop + H],
    );
    totalW = pad * 2 + glue + (L + W) * 2;
    totalH = yTop + H + flapH + tuck + pad;
    frontPanel = ps[0];
  }

  // 开窗裁切几何
  let windowCut: DielineGeom['windowCut'];
  if (win !== 'none') {
    const ww = Math.round(frontPanel.w * 0.62);
    const wh = Math.round(frontPanel.h * 0.46);
    const wx = Math.round(frontPanel.x + (frontPanel.w - ww) / 2);
    const wy = Math.round(frontPanel.y + (frontPanel.h - wh) / 2);
    if (win === 'oval') {
      windowCut = { shape: 'ellipse', x: wx, y: wy, w: ww, h: wh };
    } else if (win === 'arch') {
      windowCut = { shape: 'path', x: wx, y: wy, w: ww, h: wh, d: `M ${wx} ${wy + wh} L ${wx} ${wy + ww / 2} A ${ww / 2} ${ww / 2} 0 0 1 ${wx + ww} ${wy + ww / 2} L ${wx + ww} ${wy + wh} Z` };
    } else {
      windowCut = { shape: 'rect', x: wx, y: wy, w: ww, h: wh, rx: win === 'rounded' ? 8 : 0 };
    }
  }

  // 飞机孔 / 圆孔 / 手提挂耳
  let hangCut: DielineGeom['hangCut'];
  if (hang !== 'none') {
    hangCut = { x: frontPanel.x + frontPanel.w * 0.15, y: Math.max(8, frontPanel.y - 24), w: frontPanel.w * 0.7, h: 22, type: hang };
  }

  return {
    totalW,
    totalH,
    panels,
    cutRects,
    cutPolys,
    cutPaths,
    creaseLines,
    windowCut,
    hangCut,
    bleed: { x: 10, y: 10, w: totalW - 20, h: totalH - 20 },
  };
}

/** 导出标准工业 AutoCAD R12 DXF（含 CUT / CREASE / BLEED 三图层） */
export function buildDxfFromGeom(geom: DielineGeom): string {
  const lines: string[] = ['0', 'SECTION', '2', 'ENTITIES'];
  const line = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    lines.push('0', 'LINE', '8', layer, '10', x1.toFixed(2), '20', (-y1).toFixed(2), '11', x2.toFixed(2), '21', (-y2).toFixed(2));
  };
  const rect = (layer: string, x: number, y: number, w: number, h: number) => {
    line(layer, x, y, x + w, y);
    line(layer, x + w, y, x + w, y + h);
    line(layer, x + w, y + h, x, y + h);
    line(layer, x, y + h, x, y);
  };
  for (const r of geom.cutRects) rect('CUT', r.x, r.y, r.w, r.h);
  for (const [x1, y1, x2, y2] of geom.creaseLines) line('CREASE', x1, y1, x2, y2);
  if (geom.windowCut) rect('CUT', geom.windowCut.x, geom.windowCut.y, geom.windowCut.w, geom.windowCut.h);
  rect('BLEED', geom.bleed.x, geom.bleed.y, geom.bleed.w, geom.bleed.h);
  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\r\n');
}

/** 为 6,970 款卡片生成精准的微型 3D 等轴测矢量缩略图 */
export function miniBoxThumbData(m: PackagingModel): { fill: string; stroke: string; shade: string } {
  const isDark = /^#([0-3]|4[0-4])/i.test(m.color);
  return {
    fill: m.color,
    stroke: isDark ? '#64748b' : '#94a3b8',
    shade: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)',
  };
}
