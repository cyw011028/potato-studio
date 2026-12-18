<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio Logo" width="76" height="76" />

# Potato Studio

**Local-First, Minimalist All-in-One AI Design, Infinite Canvas, Long-Form Comic/Video & Multi-Platform Publishing Workbench**

[![License: MIT](https://img.shields.io/badge/License-MIT-111113.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS-18181b.svg)](#quick-start)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A520-27272a.svg)](#prerequisites)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.10-27272a.svg)](#prerequisites)

[简体中文](./README.md) · **English**

</div>

---

## Live Interactive Walkthrough (54s Demo)

<div align="center">

![Potato Studio Interactive Walkthrough](./docs/demo/potato-studio-preview.gif)

🎬 **[Watch / Download Full 1280×720 HD Walkthrough Video (MP4 · 2.05 MB)](./docs/demo/potato-studio-demo.mp4)**

</div>

---

## Overview

**Potato Studio** is a local-first open-source full-stack AI creative studio running entirely on your own machine (zero cloud lock-in, zero pre-bound personal accounts or API keys). It brings together **15 specialized modules** in a clean, dual-theme (Light & Dark) minimalist interface:

- **Chat Studio & Autopilot Canvas (`/`)**: `DeepSeek-V4.1-Flash` with 4-tier reasoning effort (`Off / Low / High / Max`), prompt enhancement packs, and a docked Autopilot Canvas side-panel that orchestrates multi-node workflows automatically.
- **Infinite Node Canvas (`/canvas/:id`)**: Airy light/dark dot-grid workspace, 52px slim module rail, `Canvas / Assets / Character Library` sidebar, 5-button floating tool rail, drag-from-`(+)` live Bezier wire releasing into a blue-dashed **Downstream Node Picker** (`T/G/B/M/H/S/C` shortcuts), interactive HTML5 **Sketchpad** (`draw`) & split-slider **Image Compare** (`compare`) nodes, **1-Click E-Commerce Hero**, **Pin Markup**, **Image Tools** (`Relight / 9-Grid / Reverse Prompt`), **22 Image + 22 Video Curated Prompts** (including dedicated **Manju / Comic Drama** presets), **B&W Depth Video**, **7 Aspect Ratios + 21 Durations (`4s–60s`)**, and 35 Canvas Agent MCP tools.
- **Parametric Packaging CAD & 3D Studio (`/packaging`)**: 6,970 parametric box structures, 36 studio-lit Three.js `256×256` White/Kraft thumbnails, live `L × W × H` dieline recalculation (slanted dust flaps + bleed contours), 2D/3D/Split preview, and real `.SVG` / `.DXF` CAD export.
- **Interior Architecture Studio (`/interior`)**: 12 genuinely independent workspaces (`CAD 3D` interactive 2D+3D floorplan/14 furniture/4 cameras, `Renovation`, `Bare Shell`, `White Model`, `CAD Colored Floorplan` live SVG slider, `Reference Style Transfer`, `Brush Inpaint` live HTML5 Canvas mask painter, `Room Clear`, `Kitchen/Bath Material Swap`, `AI Relight`, `Upscale/Outpaint`, and `Walkthrough Video`).
- **E-Commerce Design Studio (`/ecommerce`)**: 13 dedicated tool layouts + local `1200×1200` Canvas2D main-image collage synthesis.
- **Video Workbench & Auto Comic Factory (`/video`, `/pipeline`)**: 5 video modes + built-in Edge-TTS multi-character voice preview, **5 / 10 / 15 / 20-minute** long-form AI chapter planning & FFmpeg master assembly, character continuity locks, and custom `W × H (px)` pixel specs.
- **Image Studio & Multi-Platform Spec Converter (`/image`, `/assets`)**: `720p / 1080p / 2K / 4K` + editable custom `W × H (px)` outputs, cross-platform FFmpeg video transcoding (TikTok / YouTube / Bilibili / Xiaohongshu `1080×1440`), and pixel-accurate PNG export with safe-zone overlays.
- **1,747 Prompt Community (`/prompts`)**: Built-in curated prompt library backed by an atomic local disk-caching image proxy (`/api/potato/img-proxy`).
- **Analytics, Usage Dashboard & 9-Platform Publisher (`/analytics`, `/usage`, `/accounts`)**: 30-day trend charts, 6 AI diagnosis workflows exporting standalone `.html` reports, Codex-style model usage tracker, AI title/hashtag generator, HTTP 206 video preview, and strict 5-table cascading account deletion.
- **Universal Model Hub & Wish Pool (`/config`)**: 46 official MIT model SVG logos, 17 provider presets, automatic discovery for **any** OpenAI-compatible `Base URL + API Key`, 6 local/remote connectors, and bilingual (`ZH / EN`) + Light/Dark switching.

---

## Prerequisites

- **Node.js** `>= 20.0`
- **Python** `>= 3.10`
- **FFmpeg** on `PATH` (macOS: `brew install ffmpeg`, Windows: `winget install Gyan.FFmpeg`)

---

## Quick Start

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio

npm install
pip install -r requirements.txt
```

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-windows.ps1
```

**macOS / Linux:**
```bash
chmod +x ./scripts/start-mac.sh
./scripts/start-mac.sh
```

Then open **`http://localhost:3100`**, go to **`/config`**, and enter your own API keys (DeepSeek, OpenAI, Claude, Gemini, ComfyUI, or any OpenAI-compatible endpoint). All keys and local data remain strictly inside `./data/` (gitignored).

---

## License

Released under the [MIT License](./LICENSE).
