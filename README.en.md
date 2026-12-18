<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio" width="72" height="72" />

<p>
  <a href="./README.md">简体中文</a> · <strong>English</strong>
</p>

<h1>Your Local-First Infinite Canvas, AI Visual Design &amp; Long-Form Video Studio.</h1>

<p>
  Open source. Bring all your own models: DeepSeek, OpenAI, Claude, Gemini, Seedance, Kling, ComfyUI, or any OpenAI-compatible API.<br/>
  Zero cloud lock-in, zero pre-bound personal keys — one studio for infinite node canvas, 2D/3D packaging CAD, 12-mode interior design, e-commerce visuals, comic/video production &amp; publishing.
</p>

<p>
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip"><strong>⬇ Download for Windows (.zip)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz"><strong>⬇ Download for macOS (.tar.gz)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/latest"><strong>All Releases (v1.9.2)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://cyw011028.github.io/potato-studio/"><strong>Website &amp; Downloads →</strong></a>
</p>

<p>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111113.svg" alt="MIT License" /></a>
  <a href="https://github.com/cyw011028/potato-studio/releases/latest"><img src="https://img.shields.io/badge/Release-v1.9.2-2563eb.svg" alt="Release v1.9.2" /></a>
  <a href="#downloads-windows--macos"><img src="https://img.shields.io/badge/Windows-x64-18181b.svg" alt="Windows x64" /></a>
  <a href="#downloads-windows--macos"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-18181b.svg" alt="macOS Universal" /></a>
</p>

<br/>

<img src="./docs/demo/potato-studio-preview.gif" alt="Potato Studio 54s Interactive Walkthrough" width="96%" />

<p>
  <sub>🎬 54s live Chrome walkthrough · <a href="./docs/demo/potato-studio-demo.mp4">Watch / Download 1280×720 HD Video (MP4 · 2.05 MB)</a></sub>
</p>

</div>

---

## Downloads (Windows / macOS)

All release packages are built cleanly from sanitized open-source code with **zero personal accounts, zero API keys, and zero hardcoded paths**:

| Platform | Target System / Arch | Direct Download (`v1.9.2`) | Included Desktop App & Launchers | Size |
| :--- | :--- | :--- | :--- | :---: |
| **Windows Installer** | Windows 10 / 11 (x64) | [**Potato-Studio-v1.9.2-Windows-x64.zip**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip) | Native `Potato Studio.exe` (WebView2) + Start/Stop/Health `.bat` + Prebuilt Frontend | `9.93 MB` |
| **macOS Installer** | macOS 12+ (Apple Silicon M1–M4 & Intel) | [**Potato-Studio-v1.9.2-macOS-Universal.tar.gz**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz) | Native `Potato Studio.app` (Retina ICNS + Swift WKWebView) + First-Run Command | `9.67 MB` |
| **Checksums** | SHA-256 Verification | [**SHA256SUMS.txt**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/SHA256SUMS.txt) | Verify package integrity | `1 KB` |

> **Prerequisites**: Node.js ≥ 20, Python ≥ 3.10, and optionally FFmpeg (`winget install Gyan.FFmpeg` / `brew install ffmpeg`). First run automatically creates an isolated local Python virtual environment.

---

## Features

<table>
  <tr>
    <td width="38%" valign="middle">
      <h3>Infinite Dot-Grid Canvas &amp; Drag-to-Spawn</h3>
      <p>Drag from any node's left/right <code>(+)</code> port with a smooth Bezier wire; drop on empty canvas to turn it blue-dashed and open the 3-section <strong>Downstream Node Picker</strong> (shortcuts <code>T/G/B/M/H/S/C</code>) with auto-connect and auto-centering.</p>
      <p>Includes <strong>22 Image + 22 Video curated commercial &amp; Manju comic prompts</strong>, 1-Click E-Commerce Hero, Pin Markup, Relight/9-Grid/Reverse-Prompt tools, interactive HTML5 <strong>Sketchpad</strong>, and split-slider <strong>Image Compare</strong>.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-light.png" alt="Infinite Canvas Drag to Spawn" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Obsidian Dark Mode &amp; Autopilot Orchestration</h3>
      <p>Seamless pure Light &amp; Obsidian Dark themes. Powered by <code>DeepSeek-V4.1-Flash</code> 4-tier reasoning (<code>Off / Low / High / Max</code>) and 35 Canvas Agent MCP tools to orchestrate multi-node workflows from natural language.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-dark.png" alt="Obsidian Dark Canvas" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>4s–60s Shots &amp; 5–20 Min Long-Form Video</h3>
      <p>Unclipped upward parameter panel with 7 visual aspect ratios, <strong>21 shot durations (4s–60s)</strong>, and 480P–2K resolution. Plan and assemble <strong>5 / 10 / 15 / 20-minute</strong> multi-chapter comic dramas with multi-character Edge-TTS voiceovers and FFmpeg.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-video-params.png" alt="Video Parameters 4s to 60s" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>B&amp;W Depth Video &amp; 5 Video Modes</h3>
      <p>One-click B&amp;W Depth Video derivation with upstream source-video preflight checks, plus dedicated video cloning, 8-way motion control, 14-voice lip-sync avatars, and 3D depth generation.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-depth-video.png" alt="B&W Depth Video Workflow" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Parametric Packaging CAD (2D / 3D / Split)</h3>
      <p>6,970 parametric box structures, 36 studio-lit Three.js White/Kraft thumbnails, live <code>L × W × H</code> dieline recalculation, real-time 3D folding animations, and production <code>.SVG</code> / <code>.DXF</code> export.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/packaging-3d.png" alt="Packaging CAD 3D Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Interior Architecture · 12 Distinct Modes</h3>
      <p><code>CAD 3D</code> interactive 2D+3D floorplan (14 furniture items + 4 cameras), <code>CAD Colored Plan</code> live 8-scheme SVG slider, HTML5 <code>Brush Inpaint</code>, Kitchen/Bath Material Swap, AI Relight, and Walkthrough Video.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/interior-cad3d.png" alt="Interior CAD 3D Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>E-Commerce Studio · 13 Tools &amp; Collage</h3>
      <p>13 purpose-built e-commerce visual tool workspaces plus local <code>1200×1200</code> Canvas2D main-image collage synthesis.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/ecommerce-studio.png" alt="E-Commerce Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>720p–4K Image Studio &amp; Spec Converter</h3>
      <p><code>720p / 1080p / 2K / 4K</code> + editable <code>W × H (px)</code> outputs and cross-platform FFmpeg transcoding for TikTok, YouTube, Bilibili, and Xiaohongshu <code>1080×1440</code>.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/image-4k.png" alt="4K Image Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Universal Model Hub (BYOK · 46 Official Logos)</h3>
      <p>46 official MIT model SVG logos, 17 provider presets, and automatic model discovery for any OpenAI-compatible <code>Base URL + API Key</code>. Zero pre-bound credentials.</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/config-model-hub.png" alt="Universal Model Hub" width="100%" />
    </td>
  </tr>
</table>

---

## Also Included

- **1,747 Curated Prompt Community (`/prompts`)**: Built-in local disk-caching proxy (`/api/potato/img-proxy`) for `<5ms` warm reloads.
- **Character Consistency Library**: Dedicated `Canvas / Assets / Characters` sidebar keeping personas consistent across multi-shot stories.
- **Codex-Style Model Usage Dashboard (`/usage`)**: Live call counts, reasoning tier breakdown, success rate, and latency tracking.
- **Analytics & 9-Platform Publisher (`/analytics`, `/accounts`)**: 30-day trends, 6 AI diagnosis HTML reports, HTTP 206 video preview, AI title/tag generator, and 5-table cascading account deletion.

---

## Run From Source

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio
npm install
pip install -r requirements.txt
```

- **Windows (`scripts/windows/`)**: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1`
- **macOS / Linux (`scripts/macos/`)**: `chmod +x ./scripts/macos/*.sh && ./scripts/macos/start-mac.sh`

See [CONTRIBUTING.md](./CONTRIBUTING.md), [SECURITY.md](./SECURITY.md), and [MIT License](./LICENSE).
