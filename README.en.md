<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio" width="68" height="68" />

<p>
  <a href="./README.md">简体中文</a> · <strong>English</strong> · <a href="https://cyw011028.github.io/potato-studio/">Website</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html">Docs</a>
</p>

<h1>Your Local-First Infinite Canvas, AI Visual Design &amp; Long-Form Video Studio.</h1>

<p>
  Open source. Bring all your own models: DeepSeek, OpenAI, Claude, Gemini, Seedance, Kling, ComfyUI, or any OpenAI-compatible API.<br/>
  Zero cloud lock-in, zero pre-bound personal keys — one studio for infinite canvas, 2D/3D packaging CAD, 12-mode interior design, e-commerce visuals, comic/video production &amp; publishing.
</p>

<p>
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip"><strong>Download for Windows</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz"><strong>Download for macOS</strong></a>
  &nbsp;·&nbsp;
  <a href="#installation">Install</a>
  &nbsp;·&nbsp;
  <a href="#deployment">Deploy</a>
  &nbsp;·&nbsp;
  <a href="#quick-usage-guide">How to Use</a>
  &nbsp;·&nbsp;
  <a href="https://cyw011028.github.io/potato-studio/guide.html"><strong>Docs →</strong></a>
</p>

<p>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111113.svg" alt="MIT License" /></a>
  <a href="https://cyw011028.github.io/potato-studio/guide.html"><img src="https://img.shields.io/badge/Local--First-15%20Modules-2563eb.svg" alt="Local-First 15 Modules" /></a>
  <a href="#downloads-windows--macos"><img src="https://img.shields.io/badge/Windows-x64-18181b.svg" alt="Windows x64" /></a>
  <a href="#downloads-windows--macos"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-18181b.svg" alt="macOS Universal" /></a>
</p>

<br/>

<img src="./docs/screenshots/hero-showcase.png" alt="Potato Studio Dual-Theme Infinite Canvas" width="96%" />

<br/><br/>

<details>
  <summary><strong>🎬 Expand 54s live Chrome walkthrough GIF (or download 1280×720 HD MP4)</strong></summary>
  <br/>
  <img src="./docs/demo/potato-studio-preview.gif" alt="Potato Studio 54s Walkthrough" width="94%" />
  <p><sub><a href="./docs/demo/potato-studio-demo.mp4">Download 1280×720 HD Video (MP4 · 2.05 MB)</a></sub></p>
</details>

</div>

---

## Downloads (Windows / macOS)

| Platform | Target System / Arch | Direct Download | Included Desktop App & Launchers | Size |
| :--- | :--- | :--- | :--- | :---: |
| **Windows Installer** | Windows 10 / 11 (x64) | [**Potato Studio-Windows-x64**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip) | Native `Potato Studio.exe` (WebView2) + Start/Stop/Health `.bat` + Prebuilt Frontend | `9.93 MB` |
| **macOS Installer** | macOS 12+ (Apple Silicon M1–M4 & Intel) | [**Potato Studio-macOS**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz) | Native `Potato Studio.app` (Retina ICNS + Swift WKWebView) + First-Run Command | `9.67 MB` |

---

## Features

<table>
  <tr>
    <td width="38%" valign="middle">
      <h3>Infinite Dot-Grid Canvas &amp; Drag-to-Spawn</h3>
      <p>Drag from any node's left/right <code>(+)</code> port with a smooth Bezier wire; drop on empty canvas to open the blue-dashed 3-section <strong>Downstream Node Picker</strong> (<code>T/G/B/M/H/S/C</code>) with auto-connect and auto-centering.</p>
      <p>Includes <strong>22 Image + 22 Video commercial &amp; Manju comic prompts</strong>, 1-Click E-Commerce Hero, Pin Markup, Relight/9-Grid/Reverse-Prompt tools, interactive HTML5 <strong>Sketchpad</strong>, and split-slider <strong>Image Compare</strong>.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">Overview</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#security">Security</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-light.png" alt="Infinite Canvas Drag to Spawn" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Chat Studio &amp; Autopilot Orchestration</h3>
      <p>Powered by <code>DeepSeek-V4.1-Flash</code> 4-tier reasoning (<code>Off / Low / High / Max</code>), prompt enhancement packs, and 35 Canvas Agent MCP tools that build multi-node workflows from natural language.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#autopilot">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/chat-autopilot.png" alt="Chat Studio & Autopilot" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Obsidian Dark Mode</h3>
      <p>Seamless pure Light &amp; Obsidian Dark themes tuned across every floating popover, parameter panel, Wish Pool drawer, and wire curve.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-dark.png" alt="Obsidian Dark Canvas" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>4s–60s Shot Controls &amp; Depth Video</h3>
      <p>7 visual aspect ratios, <strong>21 shot durations (4s–60s)</strong>, 480P–2K resolution, native audio toggle, and one-click B&amp;W Depth Video derivation with source-video preflight checks.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#video">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-video-params.png" alt="Video Parameters 4s to 60s" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Auto Comic Factory (5–20 Min Long-Form)</h3>
      <p>Script breakdown, character continuity locks, batch multi-character Edge-TTS voice synthesis, and <strong>5 / 10 / 15 / 20-minute</strong> chapter planning with local FFmpeg master assembly.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#pipeline">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/pipeline-studio.png" alt="Auto Comic Factory" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Parametric Packaging CAD (2D / 3D / Split)</h3>
      <p>6,970 parametric box structures, 36 studio-lit Three.js White/Kraft thumbnails, live <code>L × W × H</code> dielines, 3D folding animations, and production <code>.SVG</code> / <code>.DXF</code> export.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#packaging">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/packaging-3d.png" alt="Packaging CAD 3D Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Interior Architecture · 12 Distinct Modes</h3>
      <p><code>CAD 3D</code> 2D+3D floorplan (14 furniture items + 4 cameras), <code>CAD Colored Plan</code> live SVG slider, HTML5 <code>Brush Inpaint</code>, Kitchen/Bath Material Swap, and Walkthrough Video.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#interior">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/interior-cad3d.png" alt="Interior CAD 3D Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>E-Commerce Studio · 13 Tools &amp; Collage</h3>
      <p>13 purpose-built e-commerce visual tool workspaces plus local <code>1200×1200</code> Canvas2D main-image collage synthesis.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#ecommerce">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/ecommerce-studio.png" alt="E-Commerce Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>720p–4K Image Studio &amp; Spec Converter</h3>
      <p><code>720p / 1080p / 2K / 4K</code> + editable <code>W × H (px)</code> outputs and cross-platform FFmpeg transcoding for TikTok, YouTube, Bilibili, and Xiaohongshu <code>1080×1440</code>.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#image">Docs →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/image-4k.png" alt="4K Image Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>1,747 Prompt Community &amp; Model Usage</h3>
      <p>Built-in local disk-caching proxy (<code>&lt;5ms</code> warm reload) for 1,747 prompts, plus Codex-style live model usage tracking and 9-platform publishing with 5-table cascading account deletion.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#prompts">Prompts</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#usage">Usage →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/prompts-community.png" alt="1747 Prompts Community" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Universal Model Hub (BYOK · 46 Official Logos)</h3>
      <p>46 official MIT model SVG logos, 17 provider presets, and automatic model discovery for any OpenAI-compatible <code>Base URL + API Key</code>. Zero pre-bound credentials.</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#models">Setup Guide →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/config-model-hub.png" alt="Universal Model Hub" width="100%" />
    </td>
  </tr>
</table>

---

## Also Included

- **Native Desktop Wrapper Sources**: Open-source Windows WebView2 shell ([`scripts/windows/PotatoApp.cs`](./scripts/windows/PotatoApp.cs)) and macOS Swift WKWebView shell ([`scripts/macos/PotatoMacWindow.swift`](./scripts/macos/PotatoMacWindow.swift)).
- **Interactive Sketchpad & Image Compare Nodes**: Draw reference sketches directly on the canvas and compare before/after renders with a live split slider.
- **Character Library & 9-Platform Publisher**: Keep personas consistent across multi-shot stories and manage multi-platform publishing with HTTP 206 video preview & HTML diagnosis reports.
- **Zero-Secret CI Verification**: Automated GitHub Actions build + secret hygiene checks on every push and pull request.

## Installation

**Prerequisites**: Node.js ≥ 20, Python ≥ 3.10, and optionally FFmpeg (`winget install Gyan.FFmpeg` on Windows / `brew install ffmpeg` on macOS).

### Option A: Prebuilt Installers (Recommended)
- **Windows 10/11 (x64)**: Download [**Potato Studio-Windows-x64**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip), extract, and double-click **`Potato Studio.exe`** (or `启动-Potato Studio.bat`). First launch creates an isolated `data\venv` automatically and opens `http://127.0.0.1:3100`.
- **macOS (Apple Silicon & Intel)**: Run `brew install node python@3.11 ffmpeg`, download & extract [**Potato Studio-macOS**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz), double-click **`首次运行一键授权与启动.command`** once (or run `xattr -cr "Potato Studio.app" && open "Potato Studio.app"`), then launch **`Potato Studio.app`** directly anytime.

### Option B: From Source
```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio
npm install
pip install -r requirements.txt
cd apps/web && npm run build && cd ../..
```
- **Windows**: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1`
- **macOS / Linux**: `chmod +x ./scripts/macos/*.sh && ./scripts/macos/start-mac.sh`

---

## Deployment

- **Local Daemon Mode**: On Windows pass `-NoBrowser -KeepAlive` to `scripts/windows/start-windows.ps1`; on macOS/Linux run `scripts/macos/start-mac.sh` under `tmux` or `systemd`. Logs are written to `./logs/`.
- **LAN / Team Reverse Proxy**: All 10 microservices bind strictly to `127.0.0.1` (`3100` gateway + `27371–28613` internal workers). To expose safely on a LAN/server, reverse-proxy only `http://127.0.0.1:3100` via Nginx/Caddy with HTTPS & auth (`client_max_body_size 500M; proxy_read_timeout 600s;`).
- **Environment & Backup**: Copy `.env.example` to `.env` for optional `PORT`, `HTTP_PROXY`/`HTTPS_PROXY`, or `POTATO_FFMPEG_BIN`. Back up `./data/` and `./exports/` to migrate cleanly between machines.

---

## Quick Usage Guide

1. **Connect Your API Keys (`/config`)**: Pick any preset provider (DeepSeek, OpenAI, Claude, Gemini, Seedance, Kling, SiliconFlow, OpenRouter) or enter any OpenAI-compatible `Base URL + API Key`, then click **Auto-Discover & Inject**.
2. **Create on Infinite Canvas (`/canvas/:id`)**: Double-click empty dot-grid canvas or pick one of the 4 starter cards → choose from 22 Image / 22 Video prompts (including Manju presets) → drag from any node's `(+)` port and drop on empty canvas to open the blue-dashed **Downstream Node Picker** (`T/G/B/M/H/S/C`) → click `↑` to generate.
3. **Long-Form Video & Auto Comic Factory (`/pipeline`, `/video`)**: Pick `4s–60s` shot durations and `5–20 min` target chapter plans, synthesize multi-character Edge-TTS voiceovers, assemble with FFmpeg, and convert formats in `/assets`.
4. **Packaging CAD, Interior & E-Commerce (`/packaging`, `/interior`, `/ecommerce`)**: Edit `L × W × H` dimensions to export `.SVG`/`.DXF` dielines, paint live inpaint masks or edit `CAD 3D` floorplans, or build `1200×1200` main-image collages.
5. **Publishing, Analytics & Usage (`/accounts`, `/analytics`, `/usage`)**: Bind social sessions locally (5-table cascading account delete), generate AI HTML diagnosis reports, and monitor local model usage.

See [Documentation Hub](https://cyw011028.github.io/potato-studio/guide.html) · [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [MIT License](./LICENSE).
