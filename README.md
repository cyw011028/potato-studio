<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio Logo" width="76" height="76" />

# Potato Studio

**本地优先、极简高定的一体化 AI 视觉设计、无限画布、漫剧视频生产与多平台分发工作台**

[![License: MIT](https://img.shields.io/badge/License-MIT-111113.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS-18181b.svg)](#快速开始)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A520-27272a.svg)](#环境要求)
[![Python](https://img.shields.io/badge/Python-%E2%89%A53.10-27272a.svg)](#环境要求)

**简体中文** · [English](./README.en.md)

</div>

---

## 简介

**Potato Studio** 是一套完全运行在你本地电脑上的开源全栈 AI 创作工作台（零云端绑定、零预置个人账号与 API Key、全部数据落盘本地）。集成了 **15 大核心创作与分发板块**，涵盖无限节点画布、DeepSeek-V4.1-Flash 四档推理与自动化画布编排、6,970 款参数化 2D/3D 包装刀版台、12 模式室内建筑设计、13 工具电商视觉设计、5–20 分钟长视频与自动漫剧工厂、720p–4K 自定义像素生图、跨平台 FFmpeg 多平台规格转换、1747 提示词社区、自媒体数据看板与 9 平台分发管理。

> **隐私与开源承诺**：本仓库不包含任何个人账号、Cookie、SQLite 数据或预填 API Key。所有模型接口均在启动后通过 `/config` 页面填入你自己的 API Key 或本地服务地址，并仅保存在本地 `./data/`（已加入 `.gitignore`）。

---

## 全功能实机交互演示录屏（54 秒总览）

> 以下为本机 Chrome 实机录制：完整展示无限点阵画布（空画布 4 启动卡 → 22 套商业+漫剧常用提示词 → 按住右侧 `(+)` 拖出实线并松手弹蓝色虚线「选择下游节点」→ 视频节点 7 比例 + 4s–60s 21 档时长 → 黑曜石深色点阵与纯黑许愿池）、包装刀版 2D/3D、室内设计 CAD 3D / 正投影彩平 / 真画笔涂抹、电商 13 工具、自动漫剧工厂、4K 生图与 46 正版官方模型中心。

<div align="center">

![Potato Studio 全功能实机交互演示](./docs/demo/potato-studio-preview.gif)

🎬 **[查看 / 下载 1280×720 高清完整演示视频 (MP4 · 2.05 MB)](./docs/demo/potato-studio-demo.mp4)**

</div>

---

## 界面实拍

| 空画布引导舞台（点阵背景 · 4 大启动卡） | 无限节点画布（拖线弹出蓝色虚线「选择下游节点」三段式菜单） |
| :---: | :---: |
| ![Empty Canvas Hero](./docs/screenshots/canvas-empty.png) | ![Infinite Canvas Light](./docs/screenshots/canvas-light.png) |

| 无限节点画布（黑曜石深色点阵 · 拖线菜单） | 视频节点 7 比例 + 4s–60s 21 档时长全参数面板 |
| :---: | :---: |
| ![Infinite Canvas Dark](./docs/screenshots/canvas-dark.png) | ![Video Params](./docs/screenshots/canvas-video-params.png) |

| 黑白深度视频派生节点与前置校验工作流 | 参数化包装刀版 2D（36 款 3D 棚拍图 + SVG/DXF 导出） |
| :---: | :---: |
| ![Depth Video](./docs/screenshots/canvas-depth-video.png) | ![Packaging 2D](./docs/screenshots/packaging-2d.png) |

| 包装刀版 3D 实时折叠预览与动效 | 室内设计 · CAD 3D 户型与 3D 白模 |
| :---: | :---: |
| ![Packaging 3D](./docs/screenshots/packaging-3d.png) | ![Interior CAD 3D](./docs/screenshots/interior-cad3d.png) |

| 室内设计 · HTML5 画笔局部涂抹 | 电商设计 13 大专属工具 |
| :---: | :---: |
| ![Interior Brush](./docs/screenshots/interior-brush.png) | ![Ecommerce Studio](./docs/screenshots/ecommerce-studio.png) |

| 生图工作台（720p–4K + 自定义 W×H 像素） | 视频工作台（5–20 分钟长视频分章规划） |
| :---: | :---: |
| ![Image 4K](./docs/screenshots/image-4k.png) | ![Video Workbench](./docs/screenshots/video-workbench.png) |

| 46 款正版官方模型 Logo 与万能自动探测 | 素材库多平台 FFmpeg 规格转换器 |
| :---: | :---: |
| ![Model Config Hub](./docs/screenshots/config-model-hub.png) | ![Assets Spec Converter](./docs/screenshots/assets-spec-converter.png) |

---

## 全站 15 大核心板块

| 路由 | 模块 | 核心能力 |
| :--- | :--- | :--- |
| `/` | **对话创作台 + 自动化画布** | 支持 `DeepSeek-V4.1-Flash` 四档推理深度（`Off / Low / High / Max`）、提示词一键扩写创作包、侧窗「自动化画布」自然语言编排并写入多节点 |
| `/canvas/:id` | **无限节点画布** | 黑白双色轻盈点阵背景、52px 左轨导航、左侧「画布 / 资产 / 角色库」三栏、5 键悬浮工具轨、按住左右 `(+)` 拖出实线→松手蓝色虚线「选择下游节点」三段式菜单（`T/G/B/M/H/S/C` 快捷键）、真实 HTML5「画草图」画板与「图像对比」分屏滑块、图片节点「一键电商图 HOT / 标记 / 22 套商业+漫剧常用提示词 / 打光·九宫格·反推」、视频节点「22 套商业+漫剧提示词 / 黑白深度视频 / 7 比例 + 4s–60s 21 档时长 / 下载原视频」、35 个画布 Agent MCP 工具 |
| `/ecommerce` | **电商设计（13 工具）** | 13 套独立差异化电商工作流 + 纯本地 `1200×1200` Canvas2D 高清主图拼图合成 |
| `/packaging` | **参数化包装刀版台** | 6,970 款盒型库、36 张真 Three.js `256×256` 棚拍白卡/牛皮缩略图、L·W·H 实时重算刀线（含斜边防尘翼与出血线）、2D/3D/分屏、真导出 `.SVG` / `.DXF` |
| `/interior` | **室内设计（12 独立模式）** | `CAD 3D`（2D+3D 户型/14 家具/4 机位）、`旧房改造`、`毛坯软装`、`白模线稿`、`CAD 彩平`（黑白线稿↔8 套实时彩平 SVG 滑杆）、`参考洗图`、`局部涂抹`（真画笔遮罩）、`一键清场`、`厨卫换材`（10×10×6 选材）、`AI 打光`、`精修扩图`、`漫游视频` |
| `/video` | **视频生成与复刻（5 模式）** | 视频生成 / 视频复刻 / 8 向动作控制 / 数字人口型（内置 14 音色 Edge-TTS 实时试听） / 3D 深度视频；支持 **5 / 10 / 15 / 20 分钟**长视频 AI 分章规划与 FFmpeg 母版装配 |
| `/pipeline` | **自动漫剧工厂** | 剧本拆解 + 角色连戏锁 + 批量多角色情绪 Edge-TTS 配音 + 10–20 分钟长漫剧自动分章 + 自定义 `W×H px` 规格 |
| `/image` | **生图工作台** | `720p / 1080p / 2K / 4K` × 6 大比例 + 自由可编辑 `宽 × 高 (px)` 像素输出 |
| `/projects` | **项目中心** | 本地 JSON 持久化项目管理、一键直达画布与归档清理 |
| `/assets` | **素材库 & 多平台规格转换器** | 跨平台 FFmpeg（Windows / macOS Homebrew）一键转抖音/红果/TikTok/小红书 `1080×1440`/B 站/YouTube 规格 + 2K/4K 精确像素 PNG（带安全区）真导出 |
| `/prompts` | **1747 提示词社区** | 内置 1,747 条精选图文提示词库 + 本机磁盘缓存代理 `/api/potato/img-proxy`（命中后 `<5ms` 秒出图） |
| `/analytics` | **自媒体数据仪表盘** | 7/14/30 天逐日趋势图 + 6 大 AI 账号诊断工作流 + 独立 `.html` 诊断报告落盘 |
| `/usage` | **Codex 模型用量看板** | 实时统计本地全部大模型对话、生图、视频与转码调用次数、成功率与耗时分布 |
| `/accounts` | **9 平台发布账号** | 支持 9 大主流视频/图文平台；**删号 5 表级联清空**（删除账号立即同步清除该账号下全部作品与统计，零残留）；内置本地/站内视频 HTTP 206 流式预览 + AI 自动生成多语言标题与话题标签 |
| `/config` | **配置与连接器 + 许愿池** | 内置 **46 个正版官方 MIT 模型 SVG Logo**、17 家主流厂商一键快填 + **任意 OpenAI 兼容 Base URL & API Key 自动探测接入**、6 大扩展连接器（ComfyUI / DeepSeek Harness / Gemini / ChatGPT / Antigravity / Tela）、VPN 端口探测、全局许愿池与中英双语/明暗切换 |

---

## 环境要求

- **Node.js** `>= 20.0`（推荐 `22.x`）
- **Python** `>= 3.10`
- **FFmpeg**（用于视频规格转码、长片装配与合成导出；macOS 可用 `brew install ffmpeg`，Windows 可用 `winget install Gyan.FFmpeg`）
- **Google Chrome**（可选，用于独立 App 窗口模式与 Playwright 自动化）

---

## 快速开始

### 1. 克隆仓库并安装依赖

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio

# 安装前端与 Node 微服务依赖
npm install

# 安装 Python 微服务依赖（建议在虚拟环境中执行）
pip install -r requirements.txt
```

### 2. 一键启动（10 引擎本地集群）

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-windows.ps1
```

**macOS / Linux:**
```bash
chmod +x ./scripts/start-mac.sh
./scripts/start-mac.sh
```

启动后自动打开 **`http://localhost:3100`**。

### 3. 接入你自己的模型 API Key（BYOK）

1. 打开左上/左下角 **「配置与连接器」(`/config`)**；
2. 点击 **「万能模型接入」**，选择预设厂商（DeepSeek / OpenAI / Anthropic Claude / Google Gemini / 火山方舟豆包·即梦 / 可灵 / Vidu / 海螺 / SiliconFlow / OpenRouter 等）或填写任意 OpenAI 兼容的 `Base URL` + `API Key`；
3. 点击 **「一键自动探测并注入」**，系统自动拉取可用模型并分类写入对话、生图、视频与画布节点选择器。

> 可选环境变量请参考 [`.env.example`](./.env.example)。

---

## 架构概览

```text
potato-studio/
├── apps/web/                 # React 18 + Vite + TypeScript + Three.js 前端工作台
│   └── public/
│       ├── model-logos/      # 46 个正版 MIT 模型 SVG 图标
│       ├── packaging-thumbs/ # 36 张 Three.js 离屏棚拍 256×256 包装盒型 PNG
│       └── prompts/          # 1,747 条精选提示词数据
├── packages/shared/          # 前后端共享类型定义
├── services/                 # 本地 10 微服务集群（全部默认仅监听 127.0.0.1）
│   ├── web/                  # :3100 统一网关 + FFmpeg 规格转换 + 磁盘图缓存 + 编排
│   ├── agent/                # 画布 35 MCP Agent 工具与许愿池编排
│   ├── merge/                # FFmpeg 视频串接与成片合成
│   ├── pool/                 # 本地多账号/生图/视频统一池接口
│   ├── protocol/             # 协议直连生成适配器
│   ├── pipeline/             # 自动漫剧拆解 + 连戏锁 + 批量配音流水线
│   ├── publisher/            # 多平台发布与 5 表级联 SQLite 账号/数据管理
│   ├── prompts/              # 1747 提示词检索引擎
│   ├── tts/                  # Edge-TTS 多角色情绪语音合成
│   └── license/              # 本地授权与心跳服务
├── scripts/                  # Windows / macOS 一键启动与离屏渲染脚本
├── branding/                 # 原创太极矢量 Logo 与多尺寸桌面图标
└── docs/screenshots/         # 界面实拍截图
```

---

## 开源致谢

本项目在图标、工作流灵感与规范设计上参考并致谢以下优秀开源项目：

- [@lobehub/icons-static-svg](https://github.com/lobehub/lobe-icons) (MIT) — 正版官方大模型 SVG 品牌图标
- [HBAI-Ltd/Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) (MIT) — 漫剧分镜与角色连戏工作流设计参考
- [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) (MIT) — 自动化短视频生产思路
- [steipete/CodexBar](https://github.com/steipete/CodexBar) & [ryoppippi/ccusage](https://github.com/ryoppippi/ccusage) (MIT) — 模型用量看板设计参考
- [dreammis/social-auto-upload](https://github.com/dreammis/social-auto-upload) (MIT) — 多平台视频自动分发思路
- [fengyuanchen/cropperjs](https://github.com/fengyuanchen/cropperjs) & [jwagner/smartcrop.js](https://github.com/jwagner/smartcrop.js) (MIT) — 多平台规格裁切与安全区参考
- [gyoridavid/short-video-maker](https://github.com/gyoridavid/short-video-maker) (MIT) & [WyattBlue/auto-editor](https://github.com/WyattBlue/auto-editor) (Unlicense) — 跨平台 FFmpeg 装配参考

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎 Star、Issue 与 Pull Request！
