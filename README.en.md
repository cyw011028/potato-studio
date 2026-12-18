# Zaojing Studio (造境工坊) · Local-First Edition for Windows & macOS

<p>
  <img src="branding/potato-logo-256x256.png" width="40" height="40" align="absmiddle" alt="Zaojing Studio" />
  &nbsp;&nbsp;
  <strong>Author: <code>hhy928905-stack</code></strong> · Email: <code>hhy928905@gmail.com</code> · MIT License ·
  <a href="https://cyw011028.github.io/potato-studio/">Homepage</a> ·
  <a href="https://cyw011028.github.io/potato-studio/guide.html">Full Docs</a> ·
  <a href="https://github.com/cyw011028/potato-studio/releases/latest">Releases</a> ·
  <a href="README.md">简体中文</a>
</p>

A local-first AI creative workstation combining an infinite node canvas, 79 zero-duplicate parametric packaging dielines (2D/3D), 12 interior design studios, 13 e-commerce design tools, and an automated drama pipeline — bring your own API keys or local Ollama / ComfyUI engines.

- **Unified Mainstream Model Hub (BYOK)**: OpenAI, Claude, Gemini / Nano Banana, DeepSeek, Seedream/Seedance, Kling, Qwen/Wan, MiniMax Hailuo, Vidu, FLUX, Runway, SiliconFlow, OpenRouter, plus local Ollama / LM Studio / ComfyUI. Zero bundled personal keys.
- **Infinite Node Canvas**: Drag-wire node picker, interactive HTML5 sketch pad, image compare slider, 4s–60s video parameters, 35 MCP canvas tools, and multi-character consistency lock.
- **Zero-Duplicate Packaging CAD & Interior / E-Commerce Studios**: 18 categories / 79 unique 2D/3D packaging models exporting real `.SVG / .DXF / .PNG / .GLB`; 12 interior modes (CAD 3D white model, colorplan slider, brush inpaint); 13 e-commerce tools + 1,747 prompts library.
- **100% Local-First Privacy**: Runs entirely on `127.0.0.1` loopback with zero telemetry and zero cloud lock-in.

**Windows v1.9.2**: [Download `Zaojing-Studio-Windows-x64.zip`](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Zaojing-Studio-Windows-x64.zip) — extracts to a single `造境工坊/` folder; launch `造境工坊.exe` (or `启动-造境工坊.bat`).

**macOS v1.9.2 (Apple Silicon & Intel)**: [Download `Zaojing-Studio-macOS.tar.gz`](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Zaojing-Studio-macOS.tar.gz) — run `首次运行一键授权与启动.command` once, then open `造境工坊.app`.

---

## One-Line Prompt for AI Coding Agents

```text
Please read DEPLOY.md and manifest.json from https://github.com/cyw011028/potato-studio, verify the SHA-256 checksum, install and launch Zaojing Studio locally on my machine without overwriting existing data/ or exports/ directories, and verify http://127.0.0.1:3100 is healthy.
```

---

## Pure Light-Mode Preview & Walkthrough

<div align="center">
  <img src="docs/screenshots/hero-showcase.png" width="940" alt="Zaojing Studio Overview" />
  <br /><br />
  <img src="docs/demo/potato-studio-preview.gif" width="840" alt="Zaojing Studio Interactive Demo" />
  <br />
  <sub><a href="docs/demo/potato-studio-demo.mp4">Watch 1280×720 HD MP4 Demo</a></sub>
</div>

---

## Core Feature Highlights

<table>
  <tr>
    <td width="46%" valign="middle">
      <h3>Infinite Node Canvas &amp; Drag-Wire Builder</h3>
      <p>Clean dot-grid canvas with drag-out Bezier wiring, 3-section downstream picker, HTML5 sketch node, 4s–60s video panel, and 35 MCP tools.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/canvas-wire-picker.png" width="520" alt="Infinite Canvas" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Parametric Packaging CAD (18 Categories · 79 Unique)</h3>
      <p>Zero-duplicate 3D structural thumbnails, live <code>L×W×H</code> dielines, Three.js folding preview, and real <code>.SVG / .DXF / .PNG / .GLB</code> exports.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/packaging-2d.png" width="520" alt="Packaging CAD Studio" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>12-Mode Interior &amp; 13-Tool E-Commerce Studios</h3>
      <p>CAD 3D furniture placement, orthographic colorplan slider, HTML5 inpainting brush, and local 1200×1200 collage engine.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/interior-cad.png" width="520" alt="Interior Design Studio" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Mainstream Model Hub (Zero Bundled Secrets)</h3>
      <p>One-click official presets with authentic MIT SVGs and auto-probe support for any OpenAI-compatible or local Ollama / ComfyUI endpoint.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/config-model-hub.png" width="520" alt="Model Hub" /></td>
  </tr>
</table>

---

## Features & Prerequisites

| Feature | Requirements |
| :--- | :--- |
| Infinite Canvas, Sketch Pad, 79 Packaging 2D/3D + SVG/DXF, Interior CAD/Colorplan/Brush, 1,747 Prompts | Built-in, works 100% offline out of the box |
| 1200×1200 E-Commerce Collage, Edge-TTS Voiceover, FFmpeg Merge/Transcode | Node.js ≥ 20, Python ≥ 3.10, FFmpeg (recommended) |
| Cloud AI Image / Video / Script / Autopilot | Your own API key configured in `/config` (or local Ollama / ComfyUI) |

## Data, Privacy & Author

- Runtime credentials, custom channels, and works live strictly under local `data/` and `exports/`. Never publish your runtime `data/` folder.
- Official release bundles are audited to contain zero API keys, accounts, cookies, or private media. Services bind strictly to `127.0.0.1`.
- Third-party open-source licenses are listed in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- **Author**: `hhy928905-stack` (`hhy928905@gmail.com`) · **License**: [MIT](LICENSE)
