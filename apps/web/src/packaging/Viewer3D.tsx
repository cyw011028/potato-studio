import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { BoxArchetype, HangStyle, WindowStyle } from './catalog6970';

export type Viewer3DProps = {
  archetype: BoxArchetype;
  L: number;
  W: number;
  H: number;
  color: string;
  material: string;
  foldPct: number; // 0 = 展开/打开, 100 = 闭合/折合
  brandText: string;
  subText: string;
  logoUrl: string;
  windowStyle: WindowStyle;
  hangStyle: HangStyle;
  autoSpin: boolean;
  height?: number | string;
  studioBg?: string;
  camPreset?: '45' | 'front' | 'top' | 'back';
  fullBleed?: boolean;
};

export type Viewer3DHandle = {
  snapshotPng: () => string;
  exportGlb: (filename: string) => void;
};

function makeFrontTexture(
  color: string,
  brandText: string,
  subText: string,
  windowStyle: WindowStyle,
  logoImg: HTMLImageElement | null
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1024, 1024);

  // 细腻纸张肌理噪点
  ctx.fillStyle = 'rgba(128,128,128,0.035)';
  for (let i = 0; i < 1600; i++) {
    ctx.fillRect((i * 197) % 1024, (i * 353) % 1024, 2, 2);
  }

  const isDark = /^#([0-3]|4[0-4])/i.test(color);
  const ink = isDark ? '#f8fafc' : '#18181b';
  const mutedInk = isDark ? 'rgba(248,250,252,0.65)' : 'rgba(24,24,27,0.58)';

  if (windowStyle !== 'none') {
    ctx.save();
    ctx.fillStyle = isDark ? 'rgba(56,189,248,0.18)' : 'rgba(14,165,233,0.14)';
    ctx.strokeStyle = isDark ? 'rgba(125,211,252,0.6)' : 'rgba(2,132,199,0.5)';
    ctx.lineWidth = 8;
    if (windowStyle === 'oval') {
      ctx.beginPath();
      ctx.ellipse(512, 560, 260, 220, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const r = windowStyle === 'rounded' || windowStyle === 'arch' ? 48 : 4;
      const x = 220, y = 350, w = 584, h = 440;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (logoImg) {
    const maxW = 360;
    const maxH = 220;
    const sc = Math.min(maxW / logoImg.width, maxH / logoImg.height);
    const dw = logoImg.width * sc;
    const dh = logoImg.height * sc;
    ctx.drawImage(logoImg, (1024 - dw) / 2, windowStyle === 'none' ? 230 : 100, dw, dh);
  }

  if (brandText) {
    ctx.fillStyle = ink;
    ctx.font = '700 84px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ty = windowStyle !== 'none' ? 235 : logoImg ? 545 : 460;
    ctx.fillText(brandText.slice(0, 16), 512, ty);
  }
  if (subText) {
    ctx.fillStyle = mutedInk;
    ctx.font = '500 38px "Source Han Sans SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(subText.slice(0, 28), 512, windowStyle !== 'none' ? 865 : 585);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const Viewer3D = forwardRef<Viewer3DHandle, Viewer3DProps>(function Viewer3D(props, ref) {
  const { archetype, L, W, H, color, material, foldPct, brandText, subText, logoUrl, windowStyle, autoSpin, height = 430, studioBg, camPreset, fullBleed = false } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const foldAnimRef = useRef<(pct: number) => void>(() => {});
  const camSetRef = useRef<(preset: '45' | 'front' | 'top' | 'back') => void>(() => {});
  const spinRef = useRef(autoSpin);
  spinRef.current = autoSpin;

  useImperativeHandle(ref, () => ({
    snapshotPng: () => rendererRef.current?.domElement.toDataURL('image/png') || '',
    exportGlb: (filename: string) => {
      if (!rootGroupRef.current) return;
      const exporter = new GLTFExporter();
      exporter.parse(
        rootGroupRef.current,
        (res) => {
          const blob = res instanceof ArrayBuffer
            ? new Blob([res], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(res)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = filename.endsWith('.glb') ? filename : `${filename}.glb`;
          a.click();
        },
        () => {},
        { binary: true }
      );
    },
  }));

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 100);
    camera.position.set(2.9, 2.25, 4.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 棚拍高质感三点布光 + 真实接触阴影（对齐高定白卡棚拍立体层次）
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdbe2ec, 0.92));
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.35);
    key.position.set(3.6, 5.8, 4.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xeef2f7, 0.42);
    fill.position.set(-4.8, 2.2, 2.8);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.52);
    rim.position.set(-1.5, 4.2, -5.2);
    scene.add(rim);

    // 规范化尺寸（最大边 ~ 1.65）
    const maxDim = Math.max(L, W, H, 40);
    const sL = (L / maxDim) * 1.65;
    const sW = (W / maxDim) * 1.65;
    const sH = (H / maxDim) * 1.65;
    const t = Math.max(0.012, Math.min(0.032, sL * 0.018));

    // 地面柔影接收盘紧贴盒底（无悬空断层）
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -sH / 2 - 0.025;
    floor.receiveShadow = true;
    scene.add(floor);

    const root = new THREE.Group();
    scene.add(root);
    rootGroupRef.current = root;

    const rough = /哑|牛皮|瓦楞|灰板/.test(material) ? 0.82 : /银|金|玻璃/.test(material) ? 0.24 : 0.52;
    const metal = /银|金|铝箔/.test(material) ? 0.35 : 0.04;

    const baseMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal, side: THREE.DoubleSide });
    const innerMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).offsetHSL(0, 0, -0.05), roughness: 0.9, side: THREE.DoubleSide });
    const isDarkBox = /^#([0-3]|4[0-4])/i.test(color);
    const edgeMat = new THREE.LineBasicMaterial({ color: isDarkBox ? 0x64748b : 0x94a3b8, transparent: true, opacity: isDarkBox ? 0.38 : 0.32 });

    const buildWithLogo = (logoImg: HTMLImageElement | null) => {
      root.clear();
      const frontTex = makeFrontTexture(color, brandText, subText, windowStyle, logoImg);
      const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: rough, metalness: metal, side: THREE.DoubleSide });

      const panel = (w: number, h: number, mat: THREE.Material = baseMat) => {
        const geo = new THREE.BoxGeometry(w, h, t);
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
        m.add(edges);
        return m;
      };

      if (archetype === 'cylinder-tube') {
        const rad = sL * 0.5;
        const bodyH = sH * 0.78;
        const capH = sH * 0.26;
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad, bodyH, 48, 1, false),
          [frontMat, baseMat, baseMat]
        );
        body.position.y = -sH * 0.1;
        body.castShadow = true;
        root.add(body);

        const lid = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.03, rad * 1.03, capH, 48), baseMat);
        lid.castShadow = true;
        root.add(lid);
        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          lid.position.y = bodyH / 2 - sH * 0.1 + capH * 0.22 + open * (sH * 0.45);
        };
      } else if (archetype === 'hex-prism') {
        const rad = sL * 0.56;
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad, sH * 0.85, 6),
          [frontMat, baseMat, baseMat]
        );
        body.position.y = -sH * 0.06;
        body.castShadow = true;
        root.add(body);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.04, sH * 0.22, 6), baseMat);
        cap.castShadow = true;
        root.add(cap);
        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          cap.position.y = sH * 0.36 + open * (sH * 0.45);
        };
      } else if (archetype === 'pillow-box') {
        const geo = new THREE.SphereGeometry(0.5, 36, 24);
        geo.scale(sL, sH, Math.max(0.32, sW * 1.1));
        const mesh = new THREE.Mesh(geo, frontMat);
        mesh.castShadow = true;
        root.add(mesh);
        foldAnimRef.current = (pct: number) => {
          const flat = 0.25 + (pct / 100) * 0.75;
          mesh.scale.set(1, 1, flat);
        };
      } else if (archetype === 'standup-pouch') {
        const geo = new THREE.BoxGeometry(sL, sH, Math.max(0.28, sW), 8, 12, 4);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const yNorm = (pos.getY(i) + sH / 2) / sH; // 0 at bottom, 1 at top
          const z = pos.getZ(i);
          const pinch = Math.max(0.06, 1 - yNorm * 0.92);
          pos.setZ(i, z * pinch);
        }
        geo.computeVertexNormals();
        const mats = [baseMat, baseMat, baseMat, baseMat, frontMat, baseMat];
        const pouch = new THREE.Mesh(geo, mats);
        pouch.castShadow = true;
        root.add(pouch);
        foldAnimRef.current = (pct: number) => {
          pouch.scale.z = 0.15 + (pct / 100) * 0.85;
        };
      } else if (archetype === 'tote-bag') {
        const mats = [baseMat, baseMat, innerMat, baseMat, frontMat, baseMat];
        const bag = new THREE.Mesh(new THREE.BoxGeometry(sL, sH, sW), mats);
        bag.position.y = -0.1;
        bag.castShadow = true;
        root.add(bag);
        // 双侧 3D 提绳弧环
        const ropeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
        const handleGeo = new THREE.TorusGeometry(sL * 0.22, 0.022, 12, 28, Math.PI);
        const h1 = new THREE.Mesh(handleGeo, ropeMat);
        h1.position.set(0, sH / 2 - 0.1, sW / 2 - 0.02);
        const h2 = new THREE.Mesh(handleGeo, ropeMat);
        h2.position.set(0, sH / 2 - 0.1, -sW / 2 + 0.02);
        root.add(h1, h2);
        foldAnimRef.current = (pct: number) => {
          const zScale = 0.18 + (pct / 100) * 0.82;
          bag.scale.z = zScale;
          h1.position.z = (sW * zScale) / 2 - 0.02;
          h2.position.z = -(sW * zScale) / 2 + 0.02;
        };
      } else if (archetype === 'lid-base') {
        // 天地盖精装礼盒：地盒 + 独立上升天盖
        const baseBox = new THREE.Mesh(new THREE.BoxGeometry(sL, sH, sW), [baseMat, baseMat, innerMat, baseMat, baseMat, baseMat]);
        baseBox.position.y = -0.15;
        baseBox.castShadow = true;
        const lidH = Math.max(0.16, sH * 0.42);
        const lidBox = new THREE.Mesh(new THREE.BoxGeometry(sL * 1.04, lidH, sW * 1.04), [baseMat, baseMat, frontMat, innerMat, baseMat, baseMat]);
        lidBox.castShadow = true;
        root.add(baseBox, lidBox);
        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          lidBox.position.y = -0.15 + sH / 2 - lidH * 0.35 + open * (sH * 0.72);
        };
      } else if (archetype === 'drawer-sleeve') {
        // 抽屉抽拉礼盒：外封套 + 滑动内抽屉
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(sL * 1.03, sH * 1.04, sW), [baseMat, baseMat, frontMat, baseMat, baseMat, baseMat]);
        sleeve.castShadow = true;
        const tray = new THREE.Mesh(new THREE.BoxGeometry(sL * 0.96, sH * 0.92, sW * 0.94), innerMat);
        tray.castShadow = true;
        root.add(sleeve, tray);
        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          tray.position.x = open * (sL * 0.82);
        };
      } else if (archetype === 'book-magnet' || archetype === 'mailer') {
        // 书型磁吸盒 / 飞机盒：底盒体 + 真实铰链翻转顶盖
        const tray = new THREE.Mesh(new THREE.BoxGeometry(sL, sH, sW), [baseMat, baseMat, innerMat, baseMat, baseMat, baseMat]);
        tray.position.y = -0.12;
        tray.castShadow = true;
        root.add(tray);

        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, -0.12 + sH / 2, -sW / 2);
        const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(sL * 1.02, t * 1.4, sW * 1.02), [baseMat, baseMat, frontMat, innerMat, baseMat, baseMat]);
        lidMesh.position.set(0, 0, sW / 2);
        lidMesh.castShadow = true;
        lidPivot.add(lidMesh);

        const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(sL * 1.02, sH * 0.65, t * 1.4), baseMat);
        flapMesh.position.set(0, -sH * 0.32, sW);
        lidPivot.add(flapMesh);
        root.add(lidPivot);

        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          lidPivot.rotation.x = -open * Math.PI * 0.72;
        };
      } else if (archetype === 'gable-top') {
        const lower = new THREE.Mesh(new THREE.BoxGeometry(sL, sH * 0.68, sW), [baseMat, baseMat, baseMat, baseMat, frontMat, baseMat]);
        lower.position.y = -sH * 0.16;
        lower.castShadow = true;
        const roofGeo = new THREE.CylinderGeometry(0.01, sL * 0.72, sH * 0.34, 4);
        roofGeo.rotateY(Math.PI / 4);
        roofGeo.scale(1, 1, sW / Math.max(0.2, sL));
        const roof = new THREE.Mesh(roofGeo, baseMat);
        roof.position.y = sH * 0.35;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(sL * 0.9, sH * 0.14, t * 1.8), baseMat);
        blade.position.y = sH * 0.54;
        root.add(lower, roof, blade);
        foldAnimRef.current = (pct: number) => {
          const s = 0.2 + (pct / 100) * 0.8;
          root.scale.z = s;
        };
      } else if (archetype === 'display-card') {
        // PDQ 展示盒 / 挂卡：高背板 + 低前围展示槽
        const base = new THREE.Mesh(new THREE.BoxGeometry(sL, sH * 0.35, sW), [baseMat, baseMat, innerMat, baseMat, frontMat, baseMat]);
        base.position.y = -sH * 0.32;
        base.castShadow = true;
        const backHeader = new THREE.Mesh(new THREE.BoxGeometry(sL, sH, t * 1.8), [baseMat, baseMat, baseMat, baseMat, frontMat, baseMat]);
        backHeader.position.set(0, 0, -sW / 2);
        backHeader.castShadow = true;
        root.add(base, backHeader);
        foldAnimRef.current = (pct: number) => {
          const open = (100 - pct) / 100;
          backHeader.rotation.x = -open * Math.PI * 0.45;
        };
      } else {
        // 标准分层铰链 3D 折叠纸盒（ECMA 反向插 / 同向插 / 扣底 / 锁底 / FEFCO 0201 快递箱）
        // 真实 6 面枢轴树：正面固定 → 右侧铰链 → 背面铰链；左侧铰链；顶盖铰链；底盖铰链
        const front = panel(sL, sH, frontMat);
        root.add(front);

        const rightPivot = new THREE.Group();
        rightPivot.position.set(sL / 2, 0, 0);
        const rightMesh = panel(sW, sH);
        rightMesh.position.set(sW / 2, 0, 0);
        rightPivot.add(rightMesh);

        const backPivot = new THREE.Group();
        backPivot.position.set(sW, 0, 0);
        const backMesh = panel(sL, sH);
        backMesh.position.set(sL / 2, 0, 0);
        backPivot.add(backMesh);
        rightPivot.add(backPivot);
        root.add(rightPivot);

        const leftPivot = new THREE.Group();
        leftPivot.position.set(-sL / 2, 0, 0);
        const leftMesh = panel(sW, sH);
        leftMesh.position.set(-sW / 2, 0, 0);
        leftPivot.add(leftMesh);
        root.add(leftPivot);

        const topPivot = new THREE.Group();
        topPivot.position.set(0, sH / 2, 0);
        const topMesh = panel(sL, sW);
        topMesh.position.set(0, sW / 2, 0);
        topPivot.add(topMesh);
        // 顶盖插舌（折叠时自然折入盒内，展开时可见标准圆角插舌）
        const topTonguePivot = new THREE.Group();
        topTonguePivot.position.set(0, sW, 0);
        const topTongue = panel(sL * 0.94, Math.min(sH * 0.22, sW * 0.38));
        topTongue.position.set(0, Math.min(sH * 0.22, sW * 0.38) / 2, 0);
        topTonguePivot.add(topTongue);
        topPivot.add(topTonguePivot);
        root.add(topPivot);

        const botPivot = new THREE.Group();
        botPivot.position.set(0, -sH / 2, 0);
        const botMesh = panel(sL, sW);
        botMesh.position.set(0, -sW / 2, 0);
        botPivot.add(botMesh);
        const botTonguePivot = new THREE.Group();
        botTonguePivot.position.set(0, -sW, 0);
        const botTongue = panel(sL * 0.94, Math.min(sH * 0.22, sW * 0.38));
        botTongue.position.set(0, -Math.min(sH * 0.22, sW * 0.38) / 2, 0);
        botTonguePivot.add(botTongue);
        botPivot.add(botTonguePivot);
        root.add(botPivot);

        foldAnimRef.current = (pct: number) => {
          const f = pct / 100;
          const wallAng = Math.min(1, f * 1.25) * (Math.PI / 2);
          const lidAng = Math.max(0, (f - 0.22) / 0.78) * (Math.PI / 2);
          const tongueAng = Math.max(0, (f - 0.45) / 0.55) * (Math.PI / 2);
          rightPivot.rotation.y = -wallAng;
          backPivot.rotation.y = -wallAng;
          leftPivot.rotation.y = wallAng;
          // 修正右手定则方向：+Y 绕 +X 转 +90° 向 -Z 闭合顶盖；-Y 绕 +X 转 -90° 向 -Z 闭合底盖
          topPivot.rotation.x = lidAng;
          topTonguePivot.rotation.x = tongueAng;
          botPivot.rotation.x = -lidAng;
          botTonguePivot.rotation.x = -tongueAng;
          // 居中偏移，保证折合后盒体精确居于轨道旋转中心
          front.position.z = 0;
          root.position.z = (sW / 2) * Math.sin(wallAng);
        };
      }

      foldAnimRef.current(foldPct);
    };

    if (logoUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => buildWithLogo(img);
      img.onerror = () => buildWithLogo(null);
      img.src = logoUrl;
    } else {
      buildWithLogo(null);
    }

    // 鼠标拖拽 360° 轨道旋转 + 滚轮缩放
    let dragging = false;
    let lx = 0;
    let ly = 0;
    let yaw = 0.54;
    let pitch = 0.26;
    let dist = fullBleed ? 4.95 : 4.25;
    camSetRef.current = (p) => {
      if (p === 'front') { yaw = 0; pitch = 0.06; dist = 4.7; }
      else if (p === 'top') { yaw = 0.25; pitch = 1.05; dist = 5.1; }
      else if (p === 'back') { yaw = Math.PI; pitch = 0.14; dist = 4.7; }
      else { yaw = 0.54; pitch = 0.26; dist = fullBleed ? 4.95 : 4.25; }
    };

    const onDown = (e: PointerEvent) => { dragging = true; lx = e.clientX; ly = e.clientY; el.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lx) * 0.008;
      pitch = Math.max(-1.1, Math.min(1.2, pitch + (e.clientY - ly) * 0.007));
      lx = e.clientX;
      ly = e.clientY;
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = Math.max(2.1, Math.min(7.5, dist + e.deltaY * 0.0025));
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!el || !el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(el);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (spinRef.current && !dragging) yaw += 0.0055;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.15,
        Math.cos(yaw) * Math.cos(pitch) * dist
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onUp);
      el.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [archetype, L, W, H, color, material, brandText, subText, logoUrl, windowStyle]);

  // 折叠滑块实时响应（无需重建 Three.js 场景，60fps 丝滑！）
  useEffect(() => {
    foldAnimRef.current(foldPct);
  }, [foldPct]);

  useEffect(() => {
    if (camPreset) camSetRef.current(camPreset);
  }, [camPreset]);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        height,
        borderRadius: fullBleed ? 0 : 12,
        background: studioBg
          ? `radial-gradient(circle at 50% 38%, color-mix(in srgb, ${studioBg} 88%, #ffffff 12%), ${studioBg})`
          : 'radial-gradient(circle at 50% 35%, #eeede9, #e2e1dc)',
        cursor: 'grab',
        position: 'relative',
        overflow: 'hidden',
      }}
      title="按住左键拖拽 360° 旋转 · 滚轮缩放"
    />
  );
});

export default Viewer3D;
