# Zaojing Studio · Local-First Multimodal Creative & Design Workstation

<p>
  <img src="branding/potato-logo-256x256.png" width="40" height="40" align="absmiddle" alt="Zaojing Studio" />
  &nbsp;&nbsp;
  <strong>Author: <code>cyw011028</code></strong> (<code>cyw20011028@gmail.com</code> · <a href="https://x.com/cyw1028">X: @cyw1028</a>) · <strong>Co-Author: <code>hhy928905-stack</code></strong> (<code>hhy928905@gmail.com</code>) · MIT License ·
  <a href="https://cyw011028.github.io/zaojing-studio/">Homepage</a> ·
  <a href="https://cyw011028.github.io/zaojing-studio/guide.html">Documentation</a> ·
  <a href="https://github.com/cyw011028/zaojing-studio/releases/latest">Releases</a> ·
  <a href="README.md">简体中文</a>
</p>

A local-first multimodal production workstation unifying a **DAG node-based AI workflow canvas**, **multi-layer graphic design editor**, **156-tool commercial e-commerce studio**, **parametric structural packaging CAD**, **architectural & interior visualization pipelines**, and **script-driven episodic video synthesis (4s–60s)** — with zero bundled credentials and full local data sovereignty.

- **Unified Heterogeneous Model Router (BYOK)**: Abstracts OpenAI, Anthropic Claude, Google Gemini / Nano Banana, DeepSeek, Seedream/Seedance, Kling, Qwen/Wan, MiniMax Hailuo, Vidu, FLUX, Runway, SiliconFlow, OpenRouter, plus local Ollama / LM Studio / vLLM / ComfyUI endpoints and local Claude Code / OpenAI Codex CLI subscriptions.
- **Non-Linear DAG Node Canvas**: Expresses script, sketch/lineart guidance, reference assets, image/video synthesis (4s–60s), and voiceover as explicit dependency graphs with downstream context inheritance, character consistency locking, and 35 MCP canvas control primitives.
- **Production-Ready Vertical Pipelines**: Graphic design editor (16 template categories, multi-layer PNG/SVG export); 156 e-commerce studio tools across 9 suites; parametric packaging CAD (18 categories with sub-category filters, 79 distinct 3D structures / 6,970 specs, `.SVG / .DXF / .PNG / .GLB`); 12-mode interior visualization; 2,184 structured prompts.
- **100% Local-First Sovereignty**: All 10 microservices bind strictly to `127.0.0.1` loopback with zero telemetry, zero forced licensing calls, and zero bundled personal keys.

**Windows v1.9.2**: [Download `Zaojing-Studio-Windows-x64.zip`](https://github.com/cyw011028/zaojing-studio/releases/download/v1.9.2/Zaojing-Studio-Windows-x64.zip) — extracts to a single `Zaojing Studio/` directory; launch `Zaojing Studio.exe` or `启动-Zaojing Studio.bat`.

**macOS v1.9.2 (Apple Silicon & Intel)**: [Download `Zaojing-Studio-macOS.tar.gz`](https://github.com/cyw011028/zaojing-studio/releases/download/v1.9.2/Zaojing-Studio-macOS.tar.gz) — run `首次运行一键授权与启动.command` once to clear quarantine & initialize venv, then launch `Zaojing Studio.app`.

---

## One-Line Prompt for AI Coding Agents

```text
Please read DEPLOY.md and manifest.json from https://github.com/cyw011028/zaojing-studio, verify the SHA-256 checksum, install and launch Zaojing Studio locally without overwriting existing data/ or exports/ directories, and confirm http://127.0.0.1:3100 is healthy.
```

---

## Live Pure Light-Mode Walkthrough

<div align="center">
  <img src="docs/screenshots/hero-showcase.png" width="940" alt="Zaojing Studio Overview" />
  <br /><br />
  <img src="docs/demo/zaojing-studio-preview.gif" width="840" alt="Zaojing Studio Interactive Demo" />
  <br />
  <sub><a href="docs/demo/zaojing-studio-demo.mp4">Watch 1280×720 HD Full Workstation Walkthrough (MP4)</a></sub>
  <br /><br />
  <img src="docs/demo/zaojing-manju-preview.gif" width="840" alt="Zaojing Studio Comic-Drama Production Demo" />
  <br />
  <sub><a href="docs/demo/zaojing-manju-demo.mp4">Watch 1280×720 Comic-Drama Pipeline &amp; Real Local Muse Output Walkthrough (MP4 with Audio)</a></sub>
</div>

---

## Core Architecture & Capabilities

<table>
  <tr>
    <td width="46%" valign="middle">
      <h3>Non-Linear DAG Canvas &amp; Asset Inheritance</h3>
      <p>Chain text scripts, lineart sketches, reference sheets, image synthesis, 4s–60s keyframe/depth-guided video, and emotional TTS in a single reproducible graph with 35 MCP agent primitives.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/canvas-wire-picker.png" width="520" alt="DAG Node Canvas" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Parametric Packaging CAD &amp; 3D Folding Simulation</h3>
      <p>79 distinct industry structures across 18 categories. Real-time millimeter <code>L×W×H</code> recalculation with separated Cut/Crease/Bleed geometry, Three.js structural folding, and press-ready <code>.SVG / .DXF / .PNG / .GLB</code> exports.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/packaging-2d.png" width="520" alt="Parametric Packaging CAD" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Architectural Visualization &amp; E-Commerce Pipelines</h3>
      <p>2D↔3D floorplan white-model modeling, 8-palette orthographic colored floorplans, perspective-preserving HTML5 mask inpainting, and lighting-consistent commercial product staging.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/interior-cad.png" width="520" alt="Interior Visualization Pipeline" /></td>
  </tr>
  <tr>
    <td width="46%" valign="middle">
      <h3>Heterogeneous Model Router (62 Presets · BYOK)</h3>
      <p>Zero bundled secrets. Auto-probe any OpenAI-compatible or local Ollama / LM Studio / ComfyUI endpoint and route models by modality across the entire workstation.</p>
    </td>
    <td width="54%" align="center"><img src="docs/screenshots/config-model-hub.png" width="520" alt="Heterogeneous Model Router" /></td>
  </tr>
</table>

---

## Capabilities & Prerequisites

| Capability | Requirements |
| :--- | :--- |
| DAG Canvas, Lineart Sketch Pad, 79 Packaging CAD + `.SVG/.DXF/.GLB`, Interior CAD/Colorplan/Mask, 2,184 Prompts | Built-in; runs 100% offline out of the box |
| 1200×1200 Main-Image Collage, Local Edge-TTS, FFmpeg Mixing & Platform Transcoding | Node.js ≥ 20, Python ≥ 3.10, FFmpeg (recommended) |
| Cloud Multimodal Generation (Image / Video / Script / Autopilot) | Your own API key configured in `/config` (or local Ollama / ComfyUI) |

## Data Sovereignty, Privacy & Author

- All runtime credentials, custom channels, projects, and exports stay under local `data/` and `exports/`. Never commit or publish your runtime `data/` directory.
- Official release bundles pass automated zero-secret auditing and bind exclusively to `127.0.0.1`. Third-party open-source notices are listed in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- **Author**: `cyw011028` (`cyw20011028@gmail.com` · [X: @cyw1028](https://x.com/cyw1028)) · **Co-Author**: `hhy928905-stack` (`hhy928905@gmail.com`) · **License**: [MIT](LICENSE)
