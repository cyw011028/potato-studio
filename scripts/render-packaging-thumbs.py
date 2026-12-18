# -*- coding: utf-8 -*-
r"""
Render 36 crisp 256x256 photorealistic 3D studio box thumbnails (18 structural variants × White & Kraft cardstock)
using local Three.js + headless Google Chrome WebGL into:
  apps/web/public/packaging-thumbs/
"""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
THREE_DIR = REPO_ROOT / "node_modules" / "three" / "build"
if not (THREE_DIR / "three.module.js").exists():
    THREE_DIR = REPO_ROOT / "apps" / "web" / "node_modules" / "three" / "build"
OUT_DIR = REPO_ROOT / "apps" / "web" / "public" / "packaging-thumbs"
OUT_DIR.mkdir(parents=True, exist_ok=True)

HTML = """<!doctype html><html><body style="margin:0;background:#f2f3f6;">
<canvas id="c" width="256" height="256"></canvas>
<script type="module">
import * as THREE from 'http://127.0.0.1:3100/__three/three.module.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setSize(256, 256, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

function makePaperTex(isKraft, labelText) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = isKraft ? '#caa171' : '#f4f4f2';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle natural paper grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    ctx.fillStyle = isKraft ? (i % 2 ? 'rgba(90,56,22,0.06)' : 'rgba(255,240,210,0.05)') : 'rgba(15,23,42,0.018)';
    ctx.fillRect(x, y, 2, 1.5);
  }
  // Subtle clean studio print hint (like AI Fantas minimal graphic watermark)
  if (labelText) {
    ctx.fillStyle = isKraft ? 'rgba(65,40,18,0.42)' : 'rgba(30,41,59,0.24)';
    ctx.textAlign = 'center';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('YOUR', 256, 236);
    ctx.fillText('DESIGN', 256, 264);
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText('HERE', 256, 290);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStudioScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f2f3f6');

  const amb = new THREE.AmbientLight(0xffffff, 0.88);
  scene.add(amb);

  const key = new THREE.DirectionalLight(0xfffdf8, 1.15);
  key.position.set(3.2, 5.2, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xeef4ff, 0.45);
  fill.position.set(-4, 2.5, 2.5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 0.35);
  rim.position.set(-1, 3, -4);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.ShadowMaterial({ opacity: 0.14 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.001;
  floor.receiveShadow = true;
  scene.add(floor);
  return scene;
}

function addEdges(mesh, opacity = 0.13) {
  const eg = new THREE.EdgesGeometry(mesh.geometry, 25);
  const ln = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity }));
  mesh.add(ln);
}

function buildVariant(variant, isKraft) {
  const grp = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    map: makePaperTex(isKraft, false),
    roughness: isKraft ? 0.88 : 0.72,
    metalness: 0.02,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: makePaperTex(isKraft, true),
    roughness: isKraft ? 0.88 : 0.72,
    metalness: 0.02,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1f26, roughness: 0.55, metalness: 0.08 });
  const innerMat = new THREE.MeshStandardMaterial({ color: isKraft ? 0x9b7449 : 0xe2e4e9, roughness: 0.9 });

  const boxMats = [baseMat, baseMat, baseMat, baseMat, frontMat, baseMat];

  if (variant === 'reverse-tuck' || variant === 'straight-tuck' || variant === 'auto-bottom' || variant === 'flat-seal') {
    const w = variant === 'flat-seal' ? 1.05 : 0.82;
    const h = 1.62;
    const d = variant === 'flat-seal' ? 0.48 : 0.78;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats);
    body.position.y = h / 2;
    body.castShadow = true; body.receiveShadow = true;
    addEdges(body, isKraft ? 0.16 : 0.12);
    grp.add(body);
    if (variant === 'straight-tuck') {
      // Slightly raised top tuck seam hint
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 0.99, 0.03, d * 0.99), baseMat);
      lid.position.set(0, h + 0.015, 0);
      lid.rotation.x = -0.06;
      addEdges(lid, 0.14);
      grp.add(lid);
    }
    if (variant === 'auto-bottom') {
      // Slightly ajar lid angle for silhouette distinctiveness
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, d), baseMat);
      lid.position.set(0, h + 0.08, -d * 0.44);
      lid.rotation.x = -0.32;
      lid.position.z += Math.cos(-0.32) * d * 0.44;
      addEdges(lid, 0.14);
      grp.add(lid);
    }
  } else if (variant === 'snap-lock') {
    // Open-top box showing interior flaps (like AF-C003!)
    const w = 0.86, h = 1.48, d = 0.82;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [baseMat, baseMat, innerMat, baseMat, frontMat, baseMat]);
    body.position.y = h / 2;
    body.castShadow = true; addEdges(body, 0.13);
    grp.add(body);
    // Open back lid tilted upward + 2 small dust flaps
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d * 0.88), baseMat);
    lid.position.set(0, h + 0.28, -d * 0.36);
    lid.rotation.x = -0.78;
    lid.castShadow = true; addEdges(lid, 0.14);
    grp.add(lid);
    const lFlap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, d * 0.55), baseMat);
    lFlap.position.set(-w / 2 - 0.05, h + 0.1, 0);
    lFlap.rotation.z = 0.35;
    addEdges(lFlap, 0.12);
    grp.add(lFlap);
  } else if (variant === 'window-box') {
    // Window display box with realistic amber glass serum bottle inside!
    const w = 0.88, h = 1.66, d = 0.8;
    const frameThick = 0.14;
    // Left, right, back, bottom, top walls
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), innerMat);
    back.position.set(0, h / 2, -d / 2 + 0.02); back.castShadow = true; grp.add(back);
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, d), baseMat);
    leftW.position.set(-w / 2 + 0.02, h / 2, 0); leftW.castShadow = true; addEdges(leftW, 0.1); grp.add(leftW);
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, d), baseMat);
    rightW.position.set(w / 2 - 0.02, h / 2, 0); rightW.castShadow = true; addEdges(rightW, 0.1); grp.add(rightW);
    const topW = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), baseMat);
    topW.position.set(0, h - 0.02, 0); addEdges(topW, 0.12); grp.add(topW);
    const botW = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), baseMat);
    botW.position.set(0, 0.02, 0); grp.add(botW);
    // Front frame bars
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, 0.04), baseMat);
    fTop.position.set(0, h - 0.12, d / 2 - 0.02); addEdges(fTop, 0.1); grp.add(fTop);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 0.04), baseMat);
    fBot.position.set(0, 0.15, d / 2 - 0.02); addEdges(fBot, 0.1); grp.add(fBot);
    const fL = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, 0.04), baseMat);
    fL.position.set(-w / 2 + frameThick / 2, h / 2, d / 2 - 0.02); grp.add(fL);
    const fR = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, 0.04), baseMat);
    fR.position.set(w / 2 - frameThick / 2, h / 2, d / 2 - 0.02); grp.add(fR);
    // Amber glass dropper bottle inside!
    const bottleMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.2, metalness: 0.1 });
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.64, 24), bottleMat);
    bottle.position.set(0, 0.44, 0); grp.add(bottle);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.16, 20), darkMat);
    neck.position.set(0, 0.84, 0); grp.add(neck);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 16), darkMat);
    bulb.position.set(0, 1.0, 0); grp.add(bulb);
  } else if (variant === 'hang-box') {
    const w = 0.86, h = 1.44, d = 0.56;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats);
    body.position.y = h / 2; body.castShadow = true; addEdges(body, 0.12); grp.add(body);
    const header = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, 0.03), baseMat);
    header.position.set(0, h + 0.18, -d / 2 + 0.02); addEdges(header, 0.13); grp.add(header);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.04), new THREE.MeshBasicMaterial({ color: 0xd8dce3 }));
    hole.position.set(0, h + 0.21, -d / 2 + 0.02); grp.add(hole);
  } else if (variant === 'gable-top') {
    const w = 1.15, h = 0.92, d = 0.85;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats);
    body.position.y = h / 2; body.castShadow = true; addEdges(body, 0.12); grp.add(body);
    // Sloped roof + top handle bar
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-d / 2, 0); roofShape.lineTo(d / 2, 0); roofShape.lineTo(0.07, 0.42); roofShape.lineTo(-0.07, 0.42); roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: w, bevelEnabled: false });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-w / 2, h, 0);
    const roof = new THREE.Mesh(roofGeo, baseMat);
    roof.castShadow = true; addEdges(roof, 0.12); grp.add(roof);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.05), darkMat);
    handle.position.set(0, h + 0.47, 0); grp.add(handle);
  } else if (variant === 'drawer-sleeve') {
    // Sleek horizontal white outer sleeve + black inner drawer sliding out! (Like AF-C009!)
    const w = 1.25, h = 0.44, d = 0.88;
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [innerMat, innerMat, frontMat, baseMat, baseMat, baseMat]);
    sleeve.position.set(-0.22, h / 2, 0); sleeve.castShadow = true; addEdges(sleeve, 0.12); grp.add(sleeve);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.75, h * 0.9, d * 0.92), darkMat);
    tray.position.set(0.48, h / 2, 0); tray.castShadow = true; addEdges(tray, 0.2); grp.add(tray);
  } else if (variant === 'mailer') {
    const w = 1.48, h = 0.48, d = 1.12;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [baseMat, baseMat, innerMat, baseMat, baseMat, baseMat]);
    base.position.y = h / 2; base.castShadow = true; addEdges(base, 0.16); grp.add(base);
    // Open mailer lid hinged at back!
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, d), baseMat);
    lid.position.set(0, h + 0.48, -d * 0.42);
    lid.rotation.x = -0.95;
    lid.castShadow = true; addEdges(lid, 0.15); grp.add(lid);
  } else if (variant === 'lid-base') {
    const w = 1.38, h = 0.56, d = 1.12;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h, d * 0.96), baseMat);
    base.position.y = h / 2; base.castShadow = true; addEdges(base, 0.13); grp.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.48, d), [baseMat, baseMat, frontMat, baseMat, baseMat, baseMat]);
    lid.position.y = h - h * 0.12; lid.castShadow = true; addEdges(lid, 0.14); grp.add(lid);
  } else if (variant === 'book-magnet') {
    const w = 1.35, h = 0.42, d = 1.1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [baseMat, baseMat, frontMat, baseMat, baseMat, baseMat]);
    body.position.y = h / 2; body.castShadow = true; addEdges(body, 0.14); grp.add(body);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.6, 0.04), baseMat);
    flap.position.set(0, h * 0.65, d / 2 + 0.02); addEdges(flap, 0.16); grp.add(flap);
  } else if (variant === 'tote-bag') {
    const w = 1.12, h = 1.38, d = 0.52;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats);
    body.position.y = h / 2; body.castShadow = true; addEdges(body, 0.12); grp.add(body);
    const ropeGeo = new THREE.TorusGeometry(0.24, 0.024, 12, 28, Math.PI);
    const r1 = new THREE.Mesh(ropeGeo, darkMat); r1.position.set(0, h, d * 0.25); grp.add(r1);
    const r2 = new THREE.Mesh(ropeGeo, darkMat); r2.position.set(0, h, -d * 0.25); grp.add(r2);
  } else if (variant === 'pillow-box') {
    const geo = new THREE.CylinderGeometry(0.46, 0.46, 1.48, 32);
    geo.scale(1, 1, 0.45);
    geo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, baseMat);
    mesh.position.y = 0.46; mesh.castShadow = true; addEdges(mesh, 0.08); grp.add(mesh);
  } else if (variant === 'cylinder-tube') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.56, 40), baseMat);
    body.position.y = 0.78; body.castShadow = true; grp.add(body);
    const seam = new THREE.Mesh(new THREE.CylinderGeometry(0.495, 0.495, 0.34, 40), baseMat);
    seam.position.y = 1.39; grp.add(seam);
  } else if (variant === 'standup-pouch') {
    const geo = new THREE.BoxGeometry(1.12, 1.52, 0.34);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setZ(i, pos.getZ(i) * 0.16);
    }
    geo.computeVertexNormals();
    const pouch = new THREE.Mesh(geo, boxMats);
    pouch.position.y = 0.76; pouch.castShadow = true; addEdges(pouch, 0.1); grp.add(pouch);
  } else if (variant === 'hex-prism') {
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.52, 6), baseMat);
    hex.position.y = 0.76; hex.castShadow = true; addEdges(hex, 0.13); grp.add(hex);
  } else {
    // display-card / PDQ tray
    const w = 1.32, h = 0.55, d = 0.92;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMats);
    tray.position.y = h / 2; tray.castShadow = true; addEdges(tray, 0.14); grp.add(tray);
    const header = new THREE.Mesh(new THREE.BoxGeometry(w, 0.92, 0.06), frontMat);
    header.position.set(0, h + 0.42, -d / 2 + 0.03); header.castShadow = true; addEdges(header, 0.14); grp.add(header);
  }
  return grp;
}

window.renderVariant = (variant, isKraft) => {
  const scene = makeStudioScene();
  const obj = buildVariant(variant, isKraft);
  scene.add(obj);

  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const dist = maxDim * 2.55;
  const lowAngle = ['drawer-sleeve', 'mailer', 'lid-base', 'book-magnet', 'pillow-box'].includes(variant);
  cam.position.set(center.x + dist * 0.56, center.y + dist * (lowAngle ? 0.52 : 0.34), center.z + dist * 0.76);
  cam.lookAt(center.x, center.y - maxDim * 0.03, center.z);
  renderer.render(scene, cam);
  return canvas.toDataURL('image/png');
};
window.__READY = true;
</script></body></html>
"""

VARIANTS = [
    "reverse-tuck", "straight-tuck", "snap-lock", "auto-bottom",
    "window-box", "hang-box", "gable-top", "flat-seal",
    "drawer-sleeve", "mailer", "lid-base", "book-magnet",
    "tote-bag", "pillow-box", "cylinder-tube", "standup-pouch",
    "hex-prism", "display-card",
]


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--use-gl=angle", "--enable-webgl"])
        ctx = browser.new_context(viewport={"width": 256, "height": 256})
        page = ctx.new_page()
        page.on("pageerror", lambda e: print("PAGEERR:", e))
        page.on("console", lambda m: print("CON:", m.text) if m.type == "error" else None)
        def serve_three(route):
            fname = route.request.url.split("/__three/")[-1]
            fp = THREE_DIR / fname
            route.fulfill(status=200, content_type="application/javascript", body=fp.read_text(encoding="utf-8"))
        page.route("http://127.0.0.1:3100/__three/*", serve_three)
        page.route("http://127.0.0.1:3100/__thumb_host", lambda route: route.fulfill(status=200, content_type="text/html", body=HTML))
        page.goto("http://127.0.0.1:3100/__thumb_host")
        page.wait_for_function("() => window.__READY === true", timeout=15000)

        count = 0
        for v in VARIANTS:
            for suffix, is_kraft in (("white", False), ("kraft", True)):
                data_url = page.evaluate("([v, k]) => window.renderVariant(v, k)", [v, is_kraft])
                b64 = data_url.split(",", 1)[1]
                out_file = OUT_DIR / f"{v}-{suffix}.png"
                out_file.write_bytes(base64.b64decode(b64))
                count += 1
        browser.close()
    total_kb = sum(f.stat().st_size for f in OUT_DIR.glob("*.png")) // 1024
    print(f"RENDERED_3D_THUMBS: {count} PNGs in {OUT_DIR} ({total_kb} KB total)")


if __name__ == "__main__":
    main()
