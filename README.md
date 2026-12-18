# 造境工坊 · Windows / macOS 本地部署版

<p>
  <img src="branding/potato-logo-256x256.png" width="40" height="40" align="absmiddle" alt="造境工坊" />
  &nbsp;&nbsp;
  <strong>作者：<code>hhy928905-stack</code></strong> · 邮箱：<code>hhy928905@gmail.com</code> · MIT 开源 ·
  <a href="https://cyw011028.github.io/potato-studio/">官网主页</a> ·
  <a href="https://cyw011028.github.io/potato-studio/guide.html">完整文档</a> ·
  <a href="https://github.com/cyw011028/potato-studio/releases/latest">Releases 下载</a> ·
  <a href="README.en.md">English</a>
</p>

把主流大模型、无限节点画布、参数化包装刀版、室内设计、电商套图与自动漫剧整合进一套本机工作台：一张画布上做图、做视频、配音、合成成片，也可以让自动化代理一句话编排完成。

- **主流模型统一接入**：原生支持 OpenAI、Claude、Gemini / Nano Banana、DeepSeek、即梦、可灵、阿里通义万相、海螺 MiniMax、Vidu、FLUX、Runway、硅基流动、OpenRouter 以及本机 Ollama / LM Studio / ComfyUI；也支持本机多账号池分流与直连协议，自带你的 API Key 或本地模型即可用。
- **画布里直接做图、做视频**：文本、手绘草图、参考图、生图、4s–60s 视频与情绪配音自由拖线连布，自动避让排版，选段合成、导出成片。
- **包装刀版、室内与电商全栈工坊**：18 大分类 79 款零重复 2D/3D 参数化包装刀版（真导出 SVG/DXF/PNG/GLB）、12 模式室内设计（CAD 3D 白模 / 彩平对比 / 画笔局部涂抹）、13 大电商设计工具与 1,747 条精选提示词社区。
- **自动化代理一句话编排**：35 个内置画布 MCP 控制工具，一句话拆解脚本、自动建节点、批量生图与配音并持续续写。
- **完全本地运行**：安装在自己的电脑上，API Key、作品、素材和配置全部保存在本机目录，零预置个人凭证。

**Windows 最新版本 v1.9.2**：[下载安装包 (`造境工坊-Windows-x64`)](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Zaojing-Studio-Windows-x64.zip)，解压后只有一个 `造境工坊` 文件夹，双击里面的 `造境工坊.exe` 即可启动（或双击 `启动-造境工坊.bat`）。

**macOS 最新版本 v1.9.2（Apple Silicon M1–M4 & Intel）**：[下载安装包 (`造境工坊-macOS`)](https://github.com/cyw011028/potato-studio/releases/download/v1.9.2/Zaojing-Studio-macOS.tar.gz)，解压后首次双击 `首次运行一键授权与启动.command`，以后直接双击 `造境工坊.app`。

**全新安装和覆盖升级用同一个包**，不需要先卸载旧版本，你的配置、自定义模型渠道和素材均独立保存在 `data/` 与 `exports/` 目录中。详细说明见 [完整安装与使用文档](https://cyw011028.github.io/potato-studio/guide.html) 与 [`DEPLOY.md`](DEPLOY.md)。

**升级前**：等正在跑的任务做完、关掉页面，运行 `停止-造境工坊.bat`（macOS 运行 `停止-造境工坊.command`）彻底退出服务后再覆盖解压，保留 `data/` 和 `exports/` 文件夹即可。

**下载或运行被拦时**：Windows Defender / 360 等杀毒软件可能拦截未购买商业签名的开源自编译 `造境工坊.exe`。请选择「允许」或将 `造境工坊` 加入信任；也可以直接双击 `启动-造境工坊.bat`，启动后在浏览器访问 `http://127.0.0.1:3100`。

> 已完成本机端到端自动化测试、画布 1:1 交互验收、离线设计与合成引擎验证以及零私钥脱敏审计。你本人填入的云端大模型 API Key、账号池额度与网络连通性仍须在本机实测验收，不能把「界面已启动」或「配置已保存」当成云端账号全部可用证据。

---

## 复制给 AI 的安装指令

如果你正在使用 Antigravity / Codex / Claude Code / Cursor 等 AI 编程工具，直接复制下面这一行发给它即可自动完成下载、校验、安装与健康检查：

```text
请读取 https://github.com/cyw011028/potato-studio 的 DEPLOY.md 和 manifest.json，在我的电脑上完成造境工坊的下载、SHA-256 校验、解压安装、启动与健康检查，不要覆盖我已有的 data 和 exports 目录。
```

---

## 全功能实机交互演示

<div align="center">
  <img src="docs/screenshots/hero-showcase.png" width="940" alt="造境工坊纯白界面总览" />
  <br /><br />
  <img src="docs/demo/potato-studio-preview.gif" width="840" alt="造境工坊全功能演示录屏" />
  <br />
  <sub>
    纯白亮面真机录屏：无限节点画布 → 拖线建节点 → 4s–60s 视频参数 → 18 分类 79 款零重复包装刀版 → 室内 12 模式 → 电商 13 工具 → 自动漫剧工厂 → 4K 生图 → 主流大模型接入 ·
    <a href="docs/demo/potato-studio-demo.mp4">观看 1280×720 高清 MP4 演示</a>
  </sub>
</div>

---

## 核心功能介绍

<table>
  <tr>
    <td width="45%" valign="middle">
      <h3>无限节点画布 · 点阵工作台</h3>
      <p>极简纯白微点阵画布，内置 4 大快捷启动卡与左侧「画布 / 资产 / 角色库」面板，支持多角色外观锁与节点式全流程编排。</p>
      <ul>
        <li>自由缩放、拖拽、编组与撤销/重做</li>
        <li>35 个内置 MCP 画布控制工具，支持智能体自动化编排</li>
        <li>自带 22 套商业视觉与漫剧分镜提示词预设</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-empty.png" width="520" alt="无限节点画布" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>拖线即选下游节点 · 丝滑连线</h3>
      <p>从任意节点边缘的 <code>(+)</code> 按住拖出贝塞尔曲线，松手即可弹出三分区节点选择器并自动连线与平滑居中。</p>
      <ul>
        <li>快捷键直建：文本 <code>T</code> · 绘图 <code>G</code> · 批量 <code>B</code> · 视频 <code>M</code> · 放大 <code>H</code> · 分镜 <code>S</code> · 对比 <code>C</code></li>
        <li>内置「画草图」交互画板与「图像对比」左右分屏滑块</li>
        <li>连续自动编排自动避让坐标，杜绝节点重叠</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-wire-picker.png" width="520" alt="拖线建节点" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>商业视觉与漫剧提示词库</h3>
      <p>节点顶部胶囊集成一键电商图、画布坐标标记、图片工具（打光 / 九宫格 / 提示词反推）以及分类筛选提示词库。</p>
      <ul>
        <li>覆盖电商商拍、品牌海报、角色三视图、国漫关键帧等场景</li>
        <li>一键填充至当前节点工作卡，立即可改可生成</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-manju-prompts.png" width="520" alt="提示词与漫剧预设" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>4s–60s 视频参数与深度视频</h3>
      <p>视频节点工作卡支持 7 种画幅比例与 21 档时长（<code>4s–60s</code>）一键切换，支持首尾帧、首帧生视频与全能参考模式。</p>
      <ul>
        <li>一键派生「黑白深度视频」节点与预检提示</li>
        <li>自动适配屏幕高度向上展开参数浮层，零裁切</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-video-params.png" width="520" alt="视频参数面板" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>参数化包装刀版台（2D / 3D）</h3>
      <p>内置 <b>18 大全行业分类、79 款完全互不重复</b> 的独立包装与样机结构，每一款均配独立 Three.js 3D 棚拍缩略图与参数化 2D 刀版。</p>
      <ul>
        <li>覆盖纸盒、精装盒、手提袋、封套卡片、纸箱、软包装、内衬、展示架、异形盒、瓶子、罐子、杯桶碗管、胶片盒、印刷品、服装、设备与家居周边</li>
        <li>毫米级 <code>L × W × H</code> 实时重算刀线，白卡 / 牛皮纸即时切换</li>
        <li>真实导出可印前/可建模文件：<code>.SVG</code> / <code>.DXF</code> / <code>.PNG</code> / <code>.GLB</code></li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/packaging-2d.png" width="520" alt="参数化包装刀版 2D" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>包装 3D 实时折箱预览</h3>
      <p>一键切入 3D 棚拍舞台或 2D/3D 双屏同看，实时拉动折箱进度条检查成型结构、材质反光与多视角构图。</p>
      <ul>
        <li>支持 360° 自由旋转与正/顶/背/45° 机位切换</li>
        <li>支持导出 3D 高清样机 PNG 与通用 <code>.GLB</code> 三维文件</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/packaging-3d.png" width="520" alt="包装刀版 3D 预览" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>室内设计 12 大独立工作台</h3>
      <p>涵盖 CAD 3D 户型白模、旧房改造、毛坯软装、白模线稿、CAD 彩平、参考洗图、局部涂抹、一键清场、厨卫换材等 12 套专业模式。</p>
      <ul>
        <li>内置 14 类家具 2D/3D 实时摆放与 4 视角白模导出</li>
        <li>HTML5 真实涂抹画笔与 8 套正投影彩平前后对比滑块</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/interior-cad.png" width="520" alt="室内设计 CAD 3D" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>电商设计 13 大专属工具</h3>
      <p>商品主图、套图、模特换装、商品换景、详情页与局部精修一站式覆盖，内置本地 <code>1200×1200</code> 高清主图拼图合成器。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/ecommerce-studio.png" width="520" alt="电商设计工作台" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>自动漫剧工厂与情绪配音</h3>
      <p>输入故事大纲自动拆镜、锁定多角色外貌一致、批量调度生图与图生视频，并集成 14 种高自然度 Edge-TTS 角色情绪配音与 FFmpeg 自动合成。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/pipeline-drama.png" width="520" alt="自动漫剧工厂" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>4K 生图台与多平台规格转换</h3>
      <p>支持 <code>720p / 1080p / 2K / 4K</code> 全比例精确像素映射与自定义 <code>W × H</code>，配合 FFmpeg 本地引擎一键转换为小红书、抖音、B 站、YouTube 等标准画幅。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/image-4k.png" width="520" alt="4K 生图工作台" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>1,747 条精选提示词社区</h3>
      <p>内置 1,747 条中英双语分类视觉提示词与预览图，支持分类检索、一键复制、填入工作台或直接收藏进本地素材库。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/prompts-hub.png" width="520" alt="1747 提示词社区" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>多平台数据仪表盘与发布助手</h3>
      <p>统一管理小红书、抖音、视频号、B 站、快手、头条、TikTok、YouTube、X 等 9 平台创作数据，支持一键 AI 复盘诊断并生成独立 HTML 报告。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/analytics-accounts.png" width="520" alt="自媒体数据仪表盘" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>主流大模型连接中心（自带 API Key）</h3>
      <p>覆盖 DeepSeek、OpenAI、Anthropic Claude、Google Gemini / Nano Banana、xAI Grok、火山方舟（豆包/即梦）、阿里云百炼（Qwen/万相）、Kimi、智谱、可灵、海螺 MiniMax、生数 Vidu、腾讯混元、FLUX、Runway、Luma、Suno、ElevenLabs 以及本机 Ollama / LM Studio / ComfyUI / vLLM / New API。</p>
      <ul>
        <li><b>零预置个人 Key、零账号残留</b>：填写任意 OpenAI 兼容地址 + Key 一键探测注入全站</li>
        <li>全部密钥与画布数据仅保存在本机目录，绝不上传第三方服务器</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/config-model-hub.png" width="520" alt="主流大模型连接中心" />
    </td>
  </tr>
</table>

<details>
<summary><b>展开查看其余工作台纯白截图（对话创作台 / 草图绘制 / 彩平对比 / 视频生成复刻）</b></summary>
<br />
<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/home-chat.png" width="440" alt="造境工坊对话创作台" /><br /><sub>极简对话创作台（含 4 档推理与提示词扩写）</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/canvas-draw.png" width="440" alt="画布交互草图节点" /><br /><sub>无限画布 HTML5 自由草图节点</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/interior-colorplan.png" width="440" alt="室内 CAD 彩平滑杆对比" /><br /><sub>室内 CAD 正投影彩平前后对比滑块</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/video-studio.png" width="440" alt="视频生成与复刻工作台" /><br /><sub>视频生成、首尾帧运镜与爆款复刻</sub></td>
  </tr>
</table>
</details>

---

## 手动安装

1. 从本仓库 [Releases](https://github.com/cyw011028/potato-studio/releases/latest) 下载对应系统的压缩包（Windows：`Zaojing-Studio-Windows-x64.zip`；macOS：`Zaojing-Studio-macOS.tar.gz`），核对 [`manifest.json`](manifest.json) 里的文件大小和 SHA-256，解压到任意位置（压缩包里只有一个 `造境工坊/` 文件夹，解压到哪都不会散落文件，推荐放剩余空间最大的非系统盘）。
2. **Windows 最简单的方法**：打开解压出来的 `造境工坊` 文件夹，双击 `造境工坊.exe`（或 `启动-造境工坊.bat`）。首次运行会自动在 `data\venv` 创建隔离 Python 虚拟环境并安装依赖，然后启动 10 个本机服务并打开窗口。命令行启动示例：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1
   ```
3. **macOS 最简单的方法**：先在终端执行一次 `brew install node python@3.11 ffmpeg`，解压后双击 `首次运行一键授权与启动.command`（自动解除系统未签名隔离并初始化虚拟环境），以后直接双击 `造境工坊.app`。
4. 启动后打开左侧 **「配置与连接器」**，填入你自己的大模型 API Key（或连接本机 Ollama / LM Studio / ComfyUI）即可开始创作。

### 开发者源码部署

```bash
git clone https://github.com/cyw011028/potato-studio.git 造境工坊
cd 造境工坊
npm install && npm --prefix apps/web run build
python -m venv .venv
pip install -r requirements.txt
# Windows: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\start-windows.ps1
# macOS:   bash scripts/macos/start-mac.sh
```

> 详细 10 端口服务清单、局域网配置与常见问题请参阅 [`DEPLOY.md`](DEPLOY.md) 与 [完整文档](https://cyw011028.github.io/potato-studio/guide.html)。

---

## 功能与前提

| 功能 | 需要什么 |
| :--- | :--- |
| 无限画布编排、手绘草图、节点连线、角色库、1,747 提示词库 | 包内自带环境，开箱可用 |
| 参数化包装刀版（18 分类 79 款 2D/3D + SVG/DXF/PNG/GLB 导出） | 包内自带 WebGL 与 CAD 几何引擎，完全离线可用 |
| 室内 CAD 3D 白模摆放、2D 彩平对比、画笔涂抹遮罩 | 包内自带交互引擎，完全离线可用；AI 实景渲染需填入生图 API Key |
| 电商 1200×1200 拼版导出、免费 Edge-TTS 配音、FFmpeg 混音与转码 | 本机已安装 Python 3.10+ 与 FFmpeg（推荐） |
| AI 生图 / 图生图 / 局部重绘 / 4s–60s 视频生成 | 在「配置与连接器」填入你自己的主流模型 API Key（或本机 ComfyUI / 账号池），需有效额度与可达网络 |
| 自动化画布 / AI 剧本拆镜 / 提示词扩写 / 复盘诊断 | 填入你自己的文本大模型 API Key（DeepSeek / OpenAI / Claude / Gemini 等）或连接本机 Ollama / LM Studio |
| 9 平台自媒体数据看板与发布助手 | 需在本机登录你自己的对应平台账号（数据仅存本机 SQLite） |

运行环境要求：Windows 10/11 x64 或 macOS（Apple Silicon M1–M4 / Intel），建议预留至少 2 GB 磁盘空间及后续素材导出空间；需已安装 Node.js ≥ 20、Python ≥ 3.10（推荐安装 FFmpeg）以及 Chrome / Edge / Safari 浏览器。

---

## 数据和隐私

- 安装目录下的 `data/` 和 `exports/` 保存本机配置、模型 API Key、自定义渠道、画布作品与导出素材。**不要公开或上传你的 `data/` 运行数据目录**。官方开源发布包经自动化脱敏扫描，不包含任何个人账号、API Key、Cookie、私有作品或浏览器登录状态。
- 本机 10 个微服务默认仅监听本机回环地址 `127.0.0.1`（主入口 `http://127.0.0.1:3100`），无商业授权锁、无后台遥测、无强制联网校验。当你主动点击生图、生视频或对话时，仅将当前提示词、上下文与你选中的参考素材发送给你自己配置的模型供应商。
- 第三方开源组件与官方品牌 SVG 图标按各自原许可分发，见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)。

---

## 作者与开源协议

- **作者**：`hhy928905-stack`（`hhy928905@gmail.com`）
- **开源协议**：[MIT License](LICENSE)
- **问题反馈与贡献**：欢迎提交 [Issue](https://github.com/cyw011028/potato-studio/issues) 或 [Pull Request](CONTRIBUTING.md)。
