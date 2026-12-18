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
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip"><strong>下载 Windows 安装包</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz"><strong>下载 macOS 安装包</strong></a>
  &nbsp;·&nbsp;
  <a href="https://cyw011028.github.io/potato-studio/guide.html"><strong>探索文档 →</strong></a>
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
| **Windows 安装包** | Windows 10 / 11 (64 位 x64) | [**Potato-Studio-Windows-x64.zip**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip) | 原生 `Potato Studio.exe`（WebView2）+ `启动/停止/检查.bat` + 预编译前端 | `9.93 MB` |
| **macOS 安装包** | macOS 12+（Apple Silicon M1–M4 & Intel 通用） | [**Potato-Studio-macOS-Universal.tar.gz**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz) | 原生 `Potato Studio.app`（Retina 图标 + Swift WKWebView）+ 首次一键授权脚本 | `9.67 MB` |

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

## 安装与从源码运行

### 方式一：直接下载双端安装包（推荐）

- **Windows 10 / 11 (x64)**：下载 [**Potato-Studio-Windows-x64.zip**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-Windows-x64.zip) → 解压后双击 **`Potato Studio.exe`**（或 `启动-Potato Studio.bat`），停止双击 `停止-Potato Studio.bat`。
- **macOS (Apple Silicon & Intel)**：先运行 `brew install node python@3.11 ffmpeg` → 下载 [**Potato-Studio-macOS-Universal.tar.gz**](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Potato-Studio-v1.9.2-macOS-Universal.tar.gz) → 解压后首次双击 **`首次运行一键授权与启动.command`**，之后直接双击 **`Potato Studio.app`**。

### 方式二：从源码运行

```bash
git clone https://github.com/cyw011028/potato-studio.git
cd potato-studio
npm install
pip install -r requirements.txt
```

- **Windows (`scripts/windows/`)**：`powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1`
- **macOS / Linux (`scripts/macos/`)**：`chmod +x ./scripts/macos/*.sh && ./scripts/macos/start-mac.sh`

详见 [完整文档中心](https://cyw011028.github.io/potato-studio/guide.html) · [参与贡献](./CONTRIBUTING.md) · [安全策略](./SECURITY.md) · [MIT 许可](./LICENSE)。
