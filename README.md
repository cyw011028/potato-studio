<div align="center">

<img src="./branding/potato-logo.svg" alt="Potato Studio" width="68" height="68" />

<p>
  <strong>简体中文</strong> · <a href="./README.en.md">English</a> · <a href="https://cyw011028.github.io/potato-studio/">官网</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html">文档</a>
</p>

<h1>你的本地优先 AI 无限画布、视觉设计与长视频创作工作台。</h1>

<p>
  开源。带上你自己的所有模型：DeepSeek、OpenAI、Claude、Gemini、即梦、可灵、ComfyUI 与任意 OpenAI 兼容接口。<br/>
  零云端绑定、零预置个人 Key、一套软件覆盖无限画布、包装刀版、室内设计、电商商拍、漫剧长视频与多平台分发。
</p>

<p>
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip"><strong>下载 Windows 安装包</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz"><strong>下载 macOS 安装包</strong></a>
  &nbsp;·&nbsp;
  <a href="#怎么安装">怎么安装</a>
  &nbsp;·&nbsp;
  <a href="#怎么部署">怎么部署</a>
  &nbsp;·&nbsp;
  <a href="#怎么使用5-分钟上手教程">怎么使用</a>
  &nbsp;·&nbsp;
  <a href="https://cyw011028.github.io/potato-studio/guide.html"><strong>文档中心 →</strong></a>
</p>

<p>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111113.svg" alt="MIT License" /></a>
  <a href="https://cyw011028.github.io/potato-studio/guide.html"><img src="https://img.shields.io/badge/Local--First-15%20Modules-2563eb.svg" alt="Local-First 15 Modules" /></a>
  <a href="#安装包下载windows--macos"><img src="https://img.shields.io/badge/Windows-x64-18181b.svg" alt="Windows x64" /></a>
  <a href="#安装包下载windows--macos"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-18181b.svg" alt="macOS Universal" /></a>
</p>

<br/>

<img src="./docs/screenshots/hero-showcase.png" alt="Potato Studio 黑白双色无限节点画布" width="96%" />

<br/><br/>

<details>
  <summary><strong>🎬 展开观看 54 秒全功能本机 Chrome 实录动图（或下载 1280×720 高清 MP4）</strong></summary>
  <br/>
  <img src="./docs/demo/potato-studio-preview.gif" alt="Potato Studio 54 秒实机交互演示" width="94%" />
  <p><sub><a href="./docs/demo/potato-studio-demo.mp4">下载 1280×720 高清完整演示视频 (MP4 · 2.05 MB)</a></sub></p>
</details>

</div>

---

## 安装包下载（Windows / macOS）

| 平台 | 适用系统 / 架构 | 安装包直链（GitHub Releases） | 内含桌面程序与启动方式 | 大小 |
| :--- | :--- | :--- | :--- | :---: |
| **Windows 安装包** | Windows 10 / 11 (64 位 x64) | [**Potato Studio-Windows-x64**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip) | 原生 `Potato Studio.exe`（WebView2）+ `启动/停止/检查.bat` + 预编译前端 | `9.93 MB` |
| **macOS 安装包** | macOS 12+（Apple Silicon M1–M4 & Intel 通用） | [**Potato Studio-macOS**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz) | 原生 `Potato Studio.app`（Retina 图标 + Swift WKWebView）+ 首次一键授权脚本 | `9.67 MB` |

---

## 特色

<table>
  <tr>
    <td width="38%" valign="middle">
      <h3>无限点阵画布 · 拖线即选节点</h3>
      <p>轻盈黑白双色微点阵画布。按住节点左右 <code>(+)</code> 拖出平滑贝塞尔曲线，松手在空白处切换为蓝色虚线并弹出「选择下游节点」三段式菜单（快捷键 <code>T/G/B/M/H/S/C</code>），选完自动连线并平滑居中防裁切。</p>
      <p>内置 <strong>22 套图片 + 22 套视频商业与漫剧常用提示词</strong>、一键电商图 HOT、标记、打光/九宫格/反推、真实 HTML5 手绘「画草图」与滑块「图像对比」。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">概述</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#security">安全</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-light.png" alt="无限节点画布拖线选择下游节点" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>对话创作台 · 自动化画布编排</h3>
      <p>接入 <code>DeepSeek-V4.1-Flash</code> 四档推理深度（<code>Off / Low / High / Max</code>）、提示词一键扩写创作包与 35 个画布 Agent MCP 工具，一句话自动编排并写入整条节点流水线。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#autopilot">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/chat-autopilot.png" alt="对话创作台与四档推理" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>黑曜石暗色画布 · 双色自适应</h3>
      <p>全站纯白与黑曜石纯黑高定双主题无缝切换，所有浮窗、参数面板、许愿池抽屉与连线针对暗色高对比度独立调校，长时间创作舒适不刺眼。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#canvas">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-dark.png" alt="黑曜石暗色画布" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>4s–60s 全参数视频控制</h3>
      <p>提供 7 种可视化画幅比例与 <strong>21 档时长（4s–60s）</strong>、480P–2K 分辨率与原生音频开关，向上完整展开零裁切；一键切换文生视频、首帧生视频、首尾帧与全能参考。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#video">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-video-params.png" alt="视频 7 比例与 4s-60s 参数面板" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>黑白深度视频 · 视频复刻与数字人</h3>
      <p>视频节点顶部一键派生「黑白深度视频」并自动校验上游原视频；独立视频工作台支持爆款视频复刻、8 向动作控制与 14 音色 Edge-TTS 数字人口型。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#video">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/canvas-depth-video.png" alt="黑白深度视频派生工作流" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>自动漫剧工厂（5–20 分钟长漫剧）</h3>
      <p>一键剧本拆解、多角色外观连戏锁、批量多角色情绪 Edge-TTS 配音、4s–60s 单镜与 <strong>5 / 10 / 15 / 20 分钟</strong>长漫剧 AI 分章规划与 FFmpeg 母版装配。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#pipeline">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/pipeline-studio.png" alt="自动漫剧工厂" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>参数化包装刀版台（2D / 3D / 分屏）</h3>
      <p>6,970 款盒型库 + 36 张真 Three.js 棚拍白卡/牛皮缩略图，实时改 <code>L × W × H</code> 重算精确刀线、3D 实时折叠动效与生产级 <code>.SVG</code> / <code>.DXF</code> 导出。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#packaging">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/packaging-3d.png" alt="参数化包装刀版 3D 预览" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>室内建筑设计（12 大独立工作台）</h3>
      <p><code>CAD 3D</code> 交互式 2D+3D 户型白模（14 类家具 + 4 机位）、<code>CAD 彩平</code> 8 套实时 SVG 滑杆换色、HTML5 真画笔<code>局部涂抹</code>、厨卫换材与漫游视频。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#interior">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/interior-cad3d.png" alt="室内设计 CAD 3D" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>电商设计（13 工具 &amp; 高清主图拼图）</h3>
      <p>覆盖主图设计、卖点排版、场景替换等 13 套独立工具，支持纯本地 <code>1200×1200</code> Canvas2D 高清拼图合成与画布「一键电商图」无缝联动。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#ecommerce">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/ecommerce-studio.png" alt="电商设计 13 工具" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>720p–4K 生图与多平台规格转换</h3>
      <p>支持 <code>720p / 1080p / 2K / 4K</code> × 6 比例与自由编辑 <code>宽 × 高 (px)</code>；素材库集成跨平台 FFmpeg 一键转换抖音、红果、小红书 <code>1080×1440</code>、B 站与 YouTube 规范成片。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#image">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/image-4k.png" alt="4K 生图工作台" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>1,747 提示词社区（本地磁盘秒开）</h3>
      <p>全量收录 1,747 条精选商业、人像、建筑与漫剧提示词，内置 <code>/api/potato/img-proxy</code> 本机磁盘缓存代理，热加载 <code>&lt;5ms</code> 瞬时出图。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#prompts">文档 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/prompts-community.png" alt="1747 提示词社区" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>Codex 模型用量看板 &amp; 9 平台分发</h3>
      <p>实时统计本地全部文本/图片/视频调用、四档推理分布与耗时；支持 9 大自媒体平台账号管理、AI 自动生成标题/话题、6 大 AI 诊断 HTML 报告与<strong>删号 5 表级联清空</strong>。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#usage">用量看板</a> · <a href="https://cyw011028.github.io/potato-studio/guide.html#accounts">多平台分发 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/usage-dashboard.png" alt="Codex 模型用量看板" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="middle">
      <h3>万能模型连接中心（自带 Key · 46 Logo）</h3>
      <p>内置 <strong>46 个正版 MIT 模型 SVG Logo</strong> 与 17 家主流厂商预设，支持填写任意 OpenAI 兼容 <code>Base URL + API Key</code> 一键自动探测并分类注入全站工作流。</p>
      <p><a href="https://cyw011028.github.io/potato-studio/guide.html#models">配置指南 →</a></p>
    </td>
    <td width="62%" valign="middle">
      <img src="./docs/screenshots/config-model-hub.png" alt="万能模型连接中心" width="100%" />
    </td>
  </tr>
</table>

---

## 盒子里还有

- **空画布 4 大启动卡 + 角色库**：双击空白画布即可建节点，左侧内置「画布 / 资产 / 角色库」三栏，保持多镜头人物形象高度一致。
- **实时 HTML5 手绘「画草图」**：在画布直接起稿，落笔即生成 PNG 参考图供下游 AI 绘图与视频节点直连。
- **包装刀版 2D 工程图纸 + 室内真画笔涂抹**：支持 [包装 2D 精确刀线](./docs/screenshots/packaging-2d.png)、[室内局部涂抹](./docs/screenshots/interior-brush.png) 与 [多平台规格转换器](./docs/screenshots/assets-spec-converter.png)。
- **9 平台发布中心与数据看板**：查看 [发布账号实拍](./docs/screenshots/accounts-publisher.png)，支持 HTTP 206 流式视频预览与 AI 诊断报告本地落盘。
- **Windows & macOS 原生桌面壳源码**：全部桌面壳源码开源在 [`scripts/windows/PotatoApp.cs`](./scripts/windows/PotatoApp.cs) 与 [`scripts/macos/PotatoMacWindow.swift`](./scripts/macos/PotatoMacWindow.swift)。
- **零隐私泄露与 MIT 开源许可**：全部密钥、Cookie、画布与作品仅存本地 `./data/`，CI 自动执行零密钥扫描，MIT 协议免费商用。

---

## 怎么安装

### 运行前提（Windows / macOS 通用，仅需安装一次）
- **Node.js ≥ 20**（[官网下载](https://nodejs.org) 或 `brew install node`）
- **Python ≥ 3.10**（[官网下载](https://www.python.org)，Windows 安装时勾选 `Add Python to PATH`；macOS 运行 `brew install python@3.11`）
- **FFmpeg**（推荐，用于 5–20 分钟长视频装配与多平台规格转换：Windows `winget install Gyan.FFmpeg`，macOS `brew install ffmpeg`）

### 方式一：直接下载双端安装包（推荐，免编译解压即用）

#### Windows 10 / 11 (x64)
1. 下载 [**Potato Studio-Windows-x64**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-Windows-x64.zip)。
2. 解压到任意英文路径（建议非系统盘，例如 `D:\Potato Studio`）。
3. 双击根目录 **`Potato Studio.exe`**（或 **`启动-Potato Studio.bat`**）：首次启动会自动在本地创建独立虚拟环境 `data\venv` 并安装轻量 Python 依赖（不污染系统环境），随后自动拉起 10 个本地服务并打开原生桌面窗口（`http://127.0.0.1:3100`）。
4. 停止服务双击 **`停止-Potato Studio.bat`**；检查 10 引擎健康状态双击 **`检查-Potato Studio 状态.bat`**。

#### macOS（Apple Silicon M1–M4 & Intel 通用）
1. 终端一行装齐基础环境：`brew install node python@3.11 ffmpeg`。
2. 下载 [**Potato Studio-macOS**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-macOS.tar.gz) 并双击解压得到 **`Potato Studio.app`**。
3. **首次运行**双击同目录 **`首次运行一键授权与启动.command`**（或在终端执行 `xattr -cr "Potato Studio.app" && open "Potato Studio.app"`），自动解除未签名提示、初始化独立 Python 虚拟环境并启动原生桌面窗。
4. 之后即可像普通 Mac 软件一样直接双击 **`Potato Studio.app`** 秒开；停止后台服务双击 **`停止-Potato Studio.command`**。

### 方式二：从源码安装运行（适合二次开发）

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio

# 1. 安装前端与 Node 微服务依赖
npm install

# 2. 安装 Python 微服务依赖（建议在虚拟环境中执行）
pip install -r requirements.txt

# 3. 编译前端（也可在 apps/web 下运行 npm run dev 进行热更新开发）
cd apps/web && npm run build && cd ../..
```

- **Windows 启动 / 检查 / 停止（`scripts/windows/`）**：
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\check-windows.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-windows.ps1
  ```
- **macOS / Linux 启动 / 检查 / 停止（`scripts/macos/`）**：
  ```bash
  chmod +x ./scripts/macos/*.sh
  ./scripts/macos/start-mac.sh
  ./scripts/macos/check-mac.sh
  ./scripts/macos/stop-mac.sh
  ```

---

## 怎么部署

### 1. 本机常驻后台部署
- **Windows**：使用 `-NoBrowser -KeepAlive` 参数常驻运行，配合任务计划程序可实现开机自启：
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1 -NoBrowser -KeepAlive
  ```
- **macOS / Linux**：使用 `tmux` / `screen` / `systemd` 或 `nohup` 运行 `./scripts/macos/start-mac.sh`，所有日志自动输出到 `./logs/*.log`。

### 2. 局域网团队共享 / 反向代理部署
Potato Studio 全部 10 个本地微服务默认只监听 `127.0.0.1`，所有前端和 API 请求都统一经过 **网关 `:3100`** 转发。如需在公司内网或自建服务器让团队成员通过浏览器访问，只需用 Nginx / Caddy 反代 `127.0.0.1:3100`（强烈建议套 HTTPS + 基础认证）：

```nginx
server {
    listen 80;
    server_name studio.local;
    client_max_body_size 500M;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 600s;
    }
}
```

### 3. 10 引擎端口架构与环境变量
| 端口 | 服务 | 职责 |
| :--- | :--- | :--- |
| **`3100`** | `services/web` | 统一 Web 网关、前端托管、FFmpeg 规格转码、图片磁盘缓存代理 |
| `27371` | `services/agent` | 无限画布 35 MCP Agent 工具与许愿池编排 |
| `27372` | `services/merge` | FFmpeg 视频串接与多段成片合成 |
| `27373` | `services/license` | 本地离线配置校验 |
| `27380` | `services/pipeline` | 自动漫剧拆解、角色锁与批量流水线 |
| `27381` | `services/prompts` | 1,747 提示词本地检索引擎 |
| `28610` | `services/pool` | 本地多账号 / 图像 / 视频统一接口池 |
| `28611` | `services/protocol` | 协议直连生成适配器 |
| `28612` | `services/publisher` | 9 平台发布器、SQLite 数据看板与 5 表级联删号 |
| `28613` | `services/tts` | Edge-TTS 多角色情绪语音合成引擎 |

- **可选环境变量**（复制 `.env.example` 为 `.env`）：`PORT`（默认 `3100`）、`HTTP_PROXY` / `HTTPS_PROXY`（访问海外模型代理）、`POTATO_FFMPEG_BIN`（指定 FFmpeg 路径）、`COMFYUI_EXE` / `DEEPSEEK_HARNESS_EXE`（本地客户端一键拉起路径）。
- **备份与换机迁移**：所有个人数据均集中在 `./data/`（配置、画布、SQLite）与 `./exports/`（成片与报告），直接拷贝这两个目录即可无损迁移到新电脑。

---

## 怎么使用（5 分钟上手教程）

### 第 1 步：填入你自己的模型 API Key（首次必做）
1. 启动后浏览器/桌面窗会自动打开 `http://127.0.0.1:3100`，点击左侧导航 **「配置与连接器」(`/config`)**。
2. 在 **「万能模型接入」** 中点选常用厂商（DeepSeek / OpenAI / Anthropic Claude / Google Gemini / 火山豆包·即梦 / 可灵 / SiliconFlow / OpenRouter 等），或直接输入任意 OpenAI 兼容的 `Base URL` + `API Key`。
3. 点击 **「一键自动探测并注入」**，系统自动拉取可用模型并写入对话、画布、生图、视频全站选择器（密钥只存本地，不上传任何服务器）。

### 第 2 步：在无限点阵画布中拖线创作（`/canvas/:id`）
1. 点击左侧 **「画布」→ 新建画布**，在空白点阵画布上**双击**或点击居中 **4 大启动卡**（撰写原创剧本 / 生成图片 / 生成视频 / 生成音频）。
2. **图片节点**：点顶部 **`提示词 ▾`** 从 22 套商业+漫剧预设（可按 `漫剧 / 电商 / 行业` 筛选）一键填入；或点 **`一键电商图 HOT`** 传商品图直出主图；或点 **`图片工具 ▾`** 执行 `打光 / 九宫格 / 反推`。
3. **拖线串联下游节点**：按住节点右侧 **`(+)`** 往空白处拖出一条曲线松手，自动弹出蓝色虚线 **`选择下游节点`** 菜单（快捷键 `T/G/B/M/H/S/C`），点 **`AI 视频`**、**`高清放大`**、**`画草图`** 或 **`图像对比`** 自动建节点并连线。
4. **视频节点**：点底栏 **`16:9 · 5s · 720P ▾`** 选择 7 种比例与 **4s–60s 共 21 档时长**；点顶部 **`深度视频`** 一键派生 **`黑白深度视频`** 节点；点击黑圆 **`↑`** 即可生成。

### 第 3 步：自动漫剧工厂与 5–20 分钟长视频（`/pipeline`、`/video`）
1. 打开 **「自动漫剧工厂」(`/pipeline`)**，选择红果/抖音竖屏、小红书、B 站横屏或自定义 `W×H px`，选择单镜时长（`4s–60s`）与目标总时长（`30秒–20分钟`）。
2. 输入剧本或点「按时长自动分章写长剧」→ 锁定角色外观 → 一键批量生成多角色 Edge-TTS 情绪配音与分镜成片。
3. 需要跨平台发布时，进入 **「素材库」(`/assets`)** 的多平台规格转换器，一键用 FFmpeg 转成小红书 `1080×1440`、抖音 `1080×1920`、YouTube `1920×1080` 或 4K PNG。

### 第 4 步：包装刀版、室内设计与电商商拍
- **包装刀版（`/packaging`）**：从左侧选盒型 → 修改内尺寸 `L × W × H` 实时重算刀线 → 切换 `3D预览` / `分屏` 查看折叠动效与材质 → 点击导出生产级 **`.SVG` / `.DXF`**。
- **室内设计（`/interior`）**：顶部 12 大模式一键切换，支持 `CAD 3D` 拖拽摆家具、`CAD 彩平` 实时 8 套方案滑杆对比、`局部涂抹` 用画笔直接涂选重绘区域、`厨卫换材` 实时选板材。
- **电商设计（`/ecommerce`）**：13 套电商工具独立工作区 + 本地 `1200×1200` 主图拼图合成。

### 第 5 步：多平台账号管理、数据复盘与用量看板
- **发布账号（`/accounts`）**：点击平台卡片扫码绑定本地浏览器会话，支持站内视频预览与 AI 一键生成多语言标题/标签；删除账号时自动执行 5 表级联清空，不留任何残留作品。
- **数据仪表盘（`/analytics`）与模型用量（`/usage`）**：查看 7/14/30 天数据趋势并运行 6 大 AI 诊断输出独立 `.html` 报告；在 `/usage` 实时监控各模型调用次数与推理档次消耗。

---

## 常见问题排查（FAQ）

- **Q：macOS 打开提示「已损坏」或「无法验证开发者」怎么办？**  
  A：开源本地包未购买 Apple 商业公证，双击同目录的 `首次运行一键授权与启动.command` 或终端运行 `xattr -cr "Potato Studio.app" && open "Potato Studio.app"` 即可永久放行。
- **Q：端口 `3100` 被占用或服务异常怎么重启？**  
  A：Windows 双击 `停止-Potato Studio.bat` 后重开 `Potato Studio.exe`；macOS 运行 `./scripts/macos/stop-mac.sh` 再运行 `./scripts/macos/start-mac.sh`。
- **Q：为什么点击生图/生视频没有响应或提示未配置模型？**  
  A：开源版不包含作者私人 Key，请先到左侧 **「配置与连接器」(`/config`)** 填入你自己的模型 API Key 并点击「一键自动探测并注入」。
- **Q：国内访问海外 API 或模型图标超时怎么办？**  
  A：在 `/config` 页面点击「探测本地 VPN 代理端口」一键绑定，或在 `.env` 中配置 `HTTP_PROXY` / `HTTPS_PROXY`。

详见 [完整在线文档中心](https://cyw011028.github.io/potato-studio/guide.html) · [参与贡献](./CONTRIBUTING.md) · [安全策略](./SECURITY.md) · [MIT 许可](./LICENSE)。
