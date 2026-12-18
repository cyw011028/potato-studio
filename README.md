<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio" width="72" height="72" />

<p>
  <strong>简体中文</strong> · <a href="./README.en.md">English</a>
</p>

<h1>你的本地优先 AI 无限画布、视觉设计与长视频创作工作台。</h1>

<p>
  开源。带上你自己的所有模型：DeepSeek、OpenAI、Claude、Gemini、即梦、可灵、ComfyUI 与任意 OpenAI 兼容接口。<br/>
  零云端绑定、零预置个人 Key、一套软件覆盖无限画布、包装刀版、室内设计、电商商拍、漫剧长视频与多平台分发。
</p>

<p>
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip"><strong>⬇ 下载 Windows 安装包 (.zip)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz"><strong>⬇ 下载 macOS 安装包 (.tar.gz)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/latest"><strong>全部发行版 (v1.9.2)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://cyw011028.github.io/potato-studio/"><strong>官网与下载页 →</strong></a>
</p>

<p>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111113.svg" alt="MIT License" /></a>
  <a href="https://github.com/cyw011028/potato-studio/releases/latest"><img src="https://img.shields.io/badge/Release-v1.9.2-2563eb.svg" alt="Release v1.9.2" /></a>
  <a href="#安装包下载windows--macos"><img src="https://img.shields.io/badge/Windows-x64-18181b.svg" alt="Windows x64" /></a>
  <a href="#安装包下载windows--macos"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-18181b.svg" alt="macOS Universal" /></a>
</p>

<br/>

<img src="./docs/demo/potato-studio-preview.gif" alt="Potato Studio 54 秒全功能实机演示" width="96%" />

<p>
  <sub>🎬 54 秒本机 Chrome 全流程实录 · <a href="./docs/demo/potato-studio-demo.mp4">观看 / 下载 1280×720 高清完整演示视频 (MP4 · 2.05 MB)</a></sub>
</p>

</div>

---

## 安装包下载（Windows / macOS）

所有安装包均由脱敏开源源码独立编译打包，**零个人账号、零预设 API Key、零本地私密路径**，解压即可本地运行：

| 平台 | 适用系统 / 架构 | 安装包直链（GitHub Releases `v1.9.2`） | 内含桌面程序与启动方式 | 大小 |
| :--- | :--- | :--- | :--- | :---: |
| **Windows 安装包** | Windows 10 / 11 (64 位 x64) | [**Potato-Studio-v1.9.2-Windows-x64.zip**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip) | 原生 `Potato Studio.exe`（WebView2）+ `启动/停止/检查.bat` + 预编译前端 | `9.93 MB` |
| **macOS 安装包** | macOS 12+（Apple Silicon M1–M4 & Intel 通用） | [**Potato-Studio-v1.9.2-macOS-Universal.tar.gz**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz) | 原生 `Potato Studio.app`（Retina 图标 + Swift WKWebView）+ 首次一键授权脚本 | `9.67 MB` |
| **校验清单** | SHA-256 完整性校验 | [**SHA256SUMS.txt**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/SHA256SUMS.txt) | 核对下载文件哈希值 | `1 KB` |

> **运行前提**：Windows / macOS 均需安装 **Node.js ≥ 20** 与 **Python ≥ 3.10**（推荐安装 **FFmpeg** 解锁长视频装配与多平台规格转码）。首次启动会自动在独立虚拟环境中装好轻量 Python 依赖，不污染系统环境。

---

## 特色

<table>
  <tr>
    <td width="38%" valign="middle">
      <h3>无限点阵画布 · 拖线即选节点</h3>
      <p>轻盈黑白双色微点阵画布。按住节点左右 <code>(+)</code> 拖出平滑贝塞尔曲线，松手在空白处切换为蓝色虚线并弹出「选择下游节点」三段式菜单（支持 <code>T/G/B/M/H/S/C</code> 快捷键），选完自动连线并平滑居中防裁切。</p>
      <p>内置 <strong>22 套图片 + 22 套视频商业与漫剧常用提示词</strong>、一键电商图、图片标记、打光/九宫格/反推工具、真实 HTML5 手绘「画草图」与分屏滑块「图像对比」。</p>
      <p><a href="#从源码运行">快速开始 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-light.png" alt="无限节点画布拖线选择下游节点" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>黑曜石暗色画布 · 自动化编排与许愿池</h3>
      <p>全站纯白 / 黑曜石纯黑高定双主题自适应，字体与层次全面对齐极简专业工具标准。接入 <code>DeepSeek-V4.1-Flash</code> 四档推理（<code>Off / Low / High / Max</code>）与 35 个画布 Agent MCP 工具，一句话自动编排并写入整条创作流水线。</p>
      <p><a href="#从源码运行">配置模型 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-dark.png" alt="黑曜石暗色画布与下游菜单" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>4s–60s 单镜与 5–20 分钟长漫剧生产</h3>
      <p>画布与漫剧工厂同步提供 7 种可视化画幅比例与 <strong>21 档时长（4s–60s）</strong>及 480P–2K 分辨率控制；支持 <strong>5 / 10 / 15 / 20 分钟</strong>长视频 AI 自动分章规划、多角色情绪 Edge-TTS 批量配音与本地 FFmpeg 母版装配。</p>
      <p><a href="#安装与启动指南">了解漫剧工厂 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-video-params.png" alt="视频 7 比例与 4s-60s 21 档参数面板" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>黑白深度视频 · 视频复刻与 5 大模式</h3>
      <p>在视频节点顶部一键派生「黑白深度视频」节点并自带前置原视频校验；独立视频工作台完整支持文/图生视频、爆款视频复刻、8 向动作控制、14 音色数字人口型与 3D 深度视频。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-depth-video.png" alt="黑白深度视频派生工作流" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>参数化包装刀版台（2D / 3D / 分屏）</h3>
      <p>收录 6,970 款参数化盒型结构与 36 张 Three.js 离屏棚拍白卡/牛皮缩略图。修改 <code>L × W × H</code> 实时重算精确刀线、压痕线与出血线，支持 3D 实时折叠动效与一键真导出生产级 <code>.SVG</code> / <code>.DXF</code> 刀版图。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/packaging-3d.png" alt="参数化包装刀版 3D 实时折叠预览" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>室内建筑设计 · 12 大独立专业模式</h3>
      <p>从 <code>CAD 3D</code> 交互式 2D+3D 户型白模（14 类家具 + 4 机位）、<code>CAD 彩平</code>（黑白线稿 ↔ 8 套实时彩平 SVG 滑杆）、HTML5 真实画笔<code>局部涂抹</code>，到厨卫换材、AI 打光与漫游视频，12 套模式各配独立工作区。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/interior-cad3d.png" alt="室内设计 CAD 3D 户型与白模" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>电商设计 · 13 大工具与高清拼图</h3>
      <p>针对淘宝、天猫、小红书、TikTok 等场景内置 13 套独立视觉工作流，并支持纯本地 <code>1200×1200</code> 高清主图拼图合成与画布「一键电商图」联动。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/ecommerce-studio.png" alt="电商设计 13 大专属工具" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>720p–4K 自定义生图与多平台规格转换</h3>
      <p>生图工作台支持 <code>720p / 1080p / 2K / 4K</code> × 6 比例与自由输入 <code>宽 × 高 (px)</code>；素材库内置跨平台 FFmpeg 一键转换红果、抖音、小红书 <code>1080×1440</code>、B 站、YouTube 等规范成片。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/image-4k.png" alt="4K 生图工作台与自定义像素" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>万能模型连接中心（自带 API Key）</h3>
      <p>内置 <strong>46 个正版 MIT 模型 SVG Logo</strong> 与 17 家主流厂商预设，支持填写任意 OpenAI 兼容 <code>Base URL + API Key</code> 一键自动探测并分类注入对话、生图、视频与画布选择器。绝不预存任何私人密钥。</p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/config-model-hub.png" alt="万能模型连接中心 46 正版 Logo" width="100%" />
    </td>
  </tr>
</table>

---

## 盒子里还有

- **1,747 条提示词社区（`/prompts`）**：内置精选图文提示词与 `/api/potato/img-proxy` 本地磁盘缓存，二次加载 `<5ms` 秒出图，一键存入素材库。
- **空画布 4 大启动卡 + 角色库**：双击空白画布即可建节点，左侧内置「画布 / 资产 / 角色库」三栏，保持多镜头人物高度一致。
- **Codex 风格模型用量看板（`/usage`）**：实时统计全部本地大模型文本、生图、视频与转码调用次数、四档推理分布、成功率与耗时。
- **自媒体数据仪表盘与 9 平台发布管理（`/analytics`、`/accounts`）**：7/14/30 天逐日趋势、6 大 AI 账号诊断落盘独立 HTML 报告、HTTP 206 流式视频预览、AI 多语言标题/话题生成，以及**删号 5 表级联清空零残留**。
- **本地优先与隐私隔离**：全部配置、API Key、画布快照与导出成片仅保存于本机 `./data/` 与 `./exports/`，MIT 开源协议，免费个人与商业使用。

---

## 安装与启动指南

### 方式一：直接下载双端安装包（推荐）

#### Windows 10 / 11 (x64)
1. 下载 [**Potato-Studio-v1.9.2-Windows-x64.zip**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip) 并解压到非系统盘目录（如 `D:\Potato-Studio`）。
2. 确保已安装 Node.js ≥ 20 与 Python ≥ 3.10（可选 `winget install Gyan.FFmpeg`）。
3. 直接双击 **`Potato Studio.exe`** 或 **`启动-Potato Studio.bat`**，首次运行自动初始化本地独立虚拟环境并打开原生桌面窗口（`http://127.0.0.1:3100`）。
4. 停止全部服务：双击 **`停止-Potato Studio.bat`**；检查 10 引擎状态：双击 **`检查-Potato Studio 状态.bat`**。

#### macOS（Apple Silicon M1–M4 & Intel 通用）
1. 下载 [**Potato-Studio-v1.9.2-macOS-Universal.tar.gz**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz) 并双击解压得到 **`Potato Studio.app`**。
2. 如未安装基础运行环境，终端执行一行命令：`brew install node python@3.11 ffmpeg`。
3. 首次运行双击同目录的 **`首次运行一键授权与启动.command`**（或在终端执行 `xattr -cr "Potato Studio.app" && open "Potato Studio.app"`），自动解除未签名隔离、初始化独立 Python 环境并启动原生 **Potato Studio** 桌面窗。
4. 之后可像普通 Mac 应用一样直接双击 **`Potato Studio.app`** 启动；停止服务双击 **`停止-Potato Studio.command`**。

---

### 方式二：从源码运行

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio

# 安装前端与 Node 微服务依赖
npm install

# 安装 Python 微服务依赖
pip install -r requirements.txt
```

**Windows 启动 / 停止 / 检查（`scripts/windows/`）：**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\check-windows.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-windows.ps1
```

**macOS / Linux 启动 / 停止 / 检查（`scripts/macos/`）：**
```bash
chmod +x ./scripts/macos/*.sh
./scripts/macos/start-mac.sh
./scripts/macos/check-mac.sh
./scripts/macos/stop-mac.sh
```

> 启动后打开左侧 **「配置与连接器」(`/config`)** 填入你自己的 API Key 即可开始使用。可选环境变量参见 [`.env.example`](./.env.example)。

---

## 目录结构

```text
potato-studio/
├── apps/web/                 # React 18 + Vite + TypeScript + Three.js 前端工作台
├── packages/shared/          # 前后端共享类型契约
├── services/                 # 本地 10 微服务集群（仅监听 127.0.0.1）
├── scripts/
│   ├── windows/              # Windows 专用启动/停止/检查脚本 + PotatoApp.cs 原生桌面壳源码
│   └── macos/                # macOS 专用启动/停止/检查脚本 + PotatoMacWindow.swift 原生桌面壳源码
├── branding/                 # 品牌太极矢量图标与桌面 ICO
└── docs/                     # 官网下载页 (GitHub Pages)、54s 演示视频/GIF 与全站实拍图
```

---

## 参与贡献与许可

欢迎提交 Issue 或 Pull Request，详情请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [SECURITY.md](./SECURITY.md)。  
本项目采用 [MIT License](./LICENSE) 开源许可。
