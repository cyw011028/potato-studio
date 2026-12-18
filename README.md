# Zaojing Studio · Windows / macOS

<p>
  <img src="branding/potato-logo-256x256.png" width="40" height="40" align="absmiddle" alt="Zaojing Studio" />
  &nbsp;&nbsp;
  <strong>作者：<code>cyw011028</code></strong>（<code>cyw20011028@gmail.com</code> · <a href="https://x.com/cyw1028">X: @cyw1028</a>）· <strong>联合作者：<code>hhy928905-stack</code></strong>（<code>hhy928905@gmail.com</code>）· MIT 开源 ·
  <a href="https://cyw011028.github.io/zaojing-studio/">官网主页</a> ·
  <a href="https://cyw011028.github.io/zaojing-studio/guide.html">完整文档</a> ·
  <a href="https://github.com/cyw011028/zaojing-studio/releases/latest">Releases 下载</a> ·
  <a href="README.en.md">English</a>
</p>

本地优先的多模态视觉与设计生产工作台：将 **非线性节点管线（DAG）**、**平面海报排版引擎**、**商业电商制图（156 工具）**、**参数化包装结构 CAD**、**建筑室内空间可视化** 与 **分镜驱动视频/漫剧制片（4s–60s）** 统一在同一本机工作台内，打通从创意推演、结构打样、资产一致性控制到成片封装交付的完整生产链路。

- **异构模型统一路由（BYOK）**：统一抽象 OpenAI、Anthropic Claude、Google Gemini / Nano Banana、DeepSeek、火山方舟（即梦）、可灵、阿里通义万相、海螺 MiniMax、Vidu、FLUX、Runway、硅基流动、OpenRouter 以及本机 Ollama / LM Studio / vLLM / ComfyUI 推理端点；按模态（LLM / T2I / I2I / T2V / I2V / TTS）自动路由，同时兼容本机 Claude Code / OpenAI Codex 会员 CLI 与直连协议。
- **非线性节点画布（DAG 多模态管线）**：以有向无环图组织剧本、参考图、线稿草图、图像生成、4s–60s 视频与多音色配音节点，上游资产沿拓扑自动继承，支持跨镜头角色一致性锚定与节点局部重跑。
- **全垂类工业与商业工作流**：覆盖 **平面设计工作台**（16 分类模板、多图层编辑、2K PNG/SVG 导出）、**电商设计 9 大板块 156 项专属工具**（商品图/模特图/POD/爆款衍生/跨境上架 + 1200×1200 拼版）、**参数化包装结构 CAD**（18 大行业品类二级子分类、79 款独立 3D 结构 / 6,970 规格库与 `.SVG/.DXF/.GLB` 工业导出）与 **室内可视化 12 模式**。
- **Agent 协议化自动编排**：内置 35 个标准化画布 MCP 控制原语，支持自然语言拆解分镜与任务拓扑、许愿池直连本机 Claude / Codex 会员额度、批量驱动生成并由 FFmpeg 完成音画轨合成。
- **本地数据主权（Local-First）**：核心 10 服务仅监听本机回环地址 `127.0.0.1`，API 密钥、工程文件、资产与运营数据全部留存本机目录，零预置个人凭证、零遥测上报。

**Windows 最新版本 v1.9.2**：[下载安装包 (`Zaojing Studio-Windows-x64`)](https://github.com/cyw011028/zaojing-studio/releases/download/v1.9.2/Zaojing-Studio-Windows-x64.zip)，解压后顶层仅含单个 `Zaojing Studio/` 目录，双击 `Zaojing Studio.exe` 启动原生桌面端（或运行 `启动-Zaojing Studio.bat`）。

**macOS 最新版本 v1.9.2（Apple Silicon M1–M4 & Intel）**：[下载安装包 (`Zaojing Studio-macOS`)](https://github.com/cyw011028/zaojing-studio/releases/download/v1.9.2/Zaojing-Studio-macOS.tar.gz)，解压后首次双击 `首次运行一键授权与启动.command` 解除系统隔离并初始化环境，此后直接双击 `Zaojing Studio.app`。

**全新安装与覆盖升级使用同一发行包**：配置、自定义渠道、工程与导出资产独立存放在 `data/` 与 `exports/` 目录中。升级前先等待在途任务结束、关闭界面并执行 `停止-Zaojing Studio.bat`（macOS 执行 `停止-Zaojing Studio.command`），再覆盖程序文件即可完整保留历史数据。详细流程见 [完整文档](https://cyw011028.github.io/zaojing-studio/guide.html) 与 [`DEPLOY.md`](DEPLOY.md)。

**杀软误报拦截处理**：自编译开源 `Zaojing Studio.exe` 未购买商业代码签名证书，可能触发 Windows Defender / 360 等拦截，请选择「允许」或将 `Zaojing Studio` 目录加入信任区；亦可通过 `启动-Zaojing Studio.bat` 启动后在浏览器访问 `http://127.0.0.1:3100`。

> 验收边界声明：本版本已通过端到端自动化回归、画布交互测试、离线几何/音视频引擎验证及零私钥脱敏审计；云端大模型的实际生成表现取决于你本人配置的 API Key、账户配额与网络连通性，不得以「界面已启动」或「端点已保存」替代云端账号的实测验收。

---

## 复制给 AI 的安装指令

使用 Antigravity / Codex / Claude Code / Cursor 等 AI 编程代理时，复制以下指令即可自动完成下载、校验、解压安装与服务健康检查：

```text
请读取 https://github.com/cyw011028/zaojing-studio 的 DEPLOY.md 和 manifest.json，在我的电脑上完成 Zaojing Studio 的下载、SHA-256 校验、解压安装、启动与健康检查，不要覆盖我已有的 data 和 exports 目录。
```

---

## 全功能实机交互演示

<div align="center">
  <img src="docs/screenshots/hero-showcase.png" width="940" alt="Zaojing Studio纯白界面总览" />
  <br /><br />
  <img src="docs/demo/zaojing-studio-preview.gif" width="840" alt="Zaojing Studio 全功能演示录屏" />
  <br />
  <sub>
    纯白亮面实机录屏：DAG 节点画布 → 上下文连线编排 → 4s–60s 视频参数 → 平面设计工作台 → 电商 156 工具 → 参数化包装 CAD → 室内 12 模式 → 漫剧流水线 → 4K 生图 → 异构模型路由 ·
    <a href="docs/demo/zaojing-studio-demo.mp4">观看 1280×720 高清 MP4 演示</a>
  </sub>
  <br /><br />
  <img src="docs/demo/zaojing-manju-preview.gif" width="840" alt="Zaojing Studio 漫剧全流程实机演示录屏" />
  <br />
  <sub>
    漫剧专项实机演示：剧本自动拆解 3 角色连戏锁 + 6 镜分镜 → 6 句本机 Edge-TTS 情绪配音 → 无限画布漫剧预设连线 → 本机 Muse 实测漫剧成片实拍 ·
    <a href="docs/demo/zaojing-manju-demo.mp4">观看 1280×720 带原声漫剧成片 MP4 演示</a>
  </sub>
</div>

---

## 核心功能介绍

<table>
  <tr>
    <td width="45%" valign="middle">
      <h3>非线性多模态节点工作台（DAG 编排）</h3>
      <p>以有向无环图（DAG）替代线性对话框管理复杂视觉项目，清晰表达剧本、参考图、图像生成、时序视频与配音之间的资产依赖与并行分支。</p>
      <ul>
        <li>内置项目级角色设定库与资产池，跨镜头绑定人物特征，抑制多轮生成中的角色漂移</li>
        <li>开放 35 个标准化 MCP 画布控制原语，支持 Agent 编程式读写拓扑与调度批量任务</li>
        <li>支持多选编组、完整撤销/重做栈与无级缩放审图</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-empty.png" width="520" alt="非线性多模态节点画布" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>上下文资产继承与可控衍生管线</h3>
      <p>任意节点输出均可沿拓扑连线作为下游节点的条件输入（图生图、首尾帧约束、高清放大、分镜延展与音画合成），支持单节点局部重跑与分支对比。</p>
      <ul>
        <li>内置自由手绘草图节点（Sketch / Lineart Guidance）与左右分屏 AB 审片对比工具</li>
        <li>自动化编排内置列式碰撞检测布局，多轮连续生成保持拓扑规整不重叠</li>
        <li>全流程键盘快捷键体系（<code>T / G / B / M / H / S / C</code>）适配高频生产节奏</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-wire-picker.png" width="520" alt="上下文资产继承与连线编排" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>结构化提示词工程与空间定点控制</h3>
      <p>将商业棚拍布光、电商主图规范、角色三视图与漫剧关键帧等高频视觉范式沉淀为可复用提示词模块，降低跨模型提示词调优成本。</p>
      <ul>
        <li>支持画面坐标定点标注（Spatial Pinning）、打光迁移、多视角九宫格拆解与图像逆向反推（Image-to-Prompt）</li>
        <li>将抽象风格描述转化为精确可复现的节点约束参数</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-manju-prompts.png" width="520" alt="结构化提示词与视觉控制" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>可控时序视频合成与深度引导管线</h3>
      <p>面向镜头级动态内容生产，覆盖主流横竖画幅与 <code>4s–60s</code> 精细时长档位，支持首帧驱动、首尾帧过渡插值（Keyframes-to-Video）与多参考主体绑定。</p>
      <ul>
        <li>支持派生深度引导分支（Depth-Guided Video），在重绘材质与画风时锁定原镜头的空间景深与运镜轨迹</li>
        <li>提供前置依赖校验，避免缺帧或通道不匹配导致的无效算力消耗</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/canvas-video-params.png" width="520" alt="可控时序视频与深度引导" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>参数化包装结构 CAD 与印前刀版工程（18 类 · 6,970 规格库）</h3>
      <p>面向包装结构工程师与品牌视觉设计师，涵盖折叠纸盒、精装礼盒、手提袋、封套卡片、瓦楞纸箱、软包装、内衬、展示架、异形盒、瓶罐器皿、杯管、印刷品、服装、数码与家居周边 <b>18 大行业品类（支持二级子分类筛选）</b>，内置 <b>79 款独立参数化 3D 母版衍生 6,970 款工业规格刀版</b>。</p>
      <ul>
        <li>按毫米级内尺寸 <code>L × W × H</code> 与基材克重/厚薄实时重算展开几何，严格分离 <b>模切实线（Cut）</b>、<b>压痕虚线（Crease）</b> 与 <b>印前出血位（Bleed）</b></li>
        <li>直出印刷厂与割样机标准矢量 <code>.SVG / .DXF</code> 刀版文件、透明底 <code>.PNG</code> 与通用 <code>.GLB</code> 三维模型</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/packaging-2d.png" width="520" alt="参数化包装结构 CAD 刀版" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>实时 3D 折叠仿真与虚拟棚拍审样</h3>
      <p>基于 Three.js 实时驱动结构面板沿真实铰链轴折合成型，支持 2D 展开刀版与 3D 成型体双视口联动，打样前即可排查插舌干涉、折耳方向与跨面排版衔接。</p>
      <ul>
        <li>支持白卡 / 牛皮纸材质与表面工艺即时切换，360° 环视与标准正/顶/背/45° 轴测机位审样</li>
        <li>支持一键导出高清棚拍样机渲染图与 <code>.GLB</code> 三维交付件</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/packaging-3d.png" width="520" alt="包装 3D 折叠仿真审样" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>建筑与室内空间可视化管线（12 模式）</h3>
      <p>覆盖户型推演到软硬装落地的 12 类空间表现任务：2D 平面↔3D 白模双视口实时联动（14 类家具图块与多机位相机）、毛坯软装提案、旧房翻新、白模线稿渲染、正投影建筑彩平（8 套材质色盘对比）、厨卫硬装换材与一键清场。</p>
      <ul>
        <li>提供基于 HTML5 遮罩的透视保持局部重绘（Perspective-Preserving Inpainting），定点替换软装与饰面而不破坏原有空间透视与采光结构</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/interior-cad.png" width="520" alt="建筑与室内空间可视化" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>商业电商视觉生产体系（9 大板块 · 156 项专属工具）</h3>
      <p>覆盖商品图（31）、模特图（24）、图片 POD（19）、图片工具（31）、爆款衍生（12）、跨境上架（7）、营销场景（14）、平面设计（5）与电商素材生成（13）全链路，内置 <code>1200×1200</code> 标准主图拼版引擎。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/ecommerce-studio.png" width="520" alt="商业电商视觉工作台" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>平面设计排版与多图层编辑器</h3>
      <p>面向海报、小红书封面、电商主图、公众号首图与活动横幅的独立平面工作台：提供 8 项专业工具轨、16 行业分类模板、矢量装饰素材与多图层属性控制，支持离线无水印 <code>2K PNG / 矢量 SVG</code> 导出与 AI 妙笔补图。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/design-studio.png" width="520" alt="平面设计工作台" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>剧本驱动型漫剧制片与音画合成流水线</h3>
      <p>将故事大纲结构化拆解为镜头脚本（景别、构图、角色出场、对白与情绪），结合角色外观一致锁批量调度图文视频生成，集成 14 种免费本地 Edge-TTS 角色情绪配音与 FFmpeg 自动化成片轨封装。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/pipeline-drama.png" width="520" alt="剧本驱动型漫剧制片流水线" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>精确分辨率矩阵与全平台画幅转码</h3>
      <p>支持 <code>720p / 1080p / 2K / 4K</code> 标准像素矩阵与自定义 <code>W × H</code> 精细输出，依托本机 FFmpeg 转码管线一键重采样适配小红书、抖音、B 站、YouTube 等平台投放规范。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/image-4k.png" width="520" alt="4K 图像与多平台转码" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>结构化提示词资产库（2,184 条双语模板）</h3>
      <p>按摄影布光、材质表现、镜头语言与业务垂类编目的 2,184 条中英双语生产级提示词及预览索引，支持全文检索、本地沉淀与一键注入工作流节点。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/prompts-hub.png" width="520" alt="结构化提示词资产库" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>全渠道运营数据归因与诊断报告</h3>
      <p>在本地 SQLite 中统一沉淀小红书、抖音、视频号、B 站、快手、头条、TikTok、YouTube、X 等 9 平台账号与作品指标，支持数据异常排查与独立离线 HTML 复盘报告导出。</p>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/analytics-accounts.png" width="520" alt="多平台运营数据归因" />
    </td>
  </tr>
  <tr>
    <td width="45%" valign="middle">
      <h3>异构大模型统一连接层（62 官方预设 · BYOK）</h3>
      <p>涵盖 DeepSeek、OpenAI、Anthropic Claude、Google Gemini / Nano Banana、xAI Grok、火山方舟（豆包/即梦）、阿里云百炼（Qwen/万相）、Kimi、智谱、可灵、海螺 MiniMax、生数 Vidu、腾讯混元、FLUX、Runway、Luma、Suno、ElevenLabs，以及本机 Ollama / LM Studio / ComfyUI / vLLM / New API。</p>
      <ul>
        <li>填入任意 OpenAI 兼容端点与自有 API Key，自动探测模型清单并按模态注入全站工作流</li>
        <li>全部凭证隔离存于本机 <code>data/</code> 目录，零预置个人 Key、零账号残留</li>
      </ul>
    </td>
    <td width="55%" align="center">
      <img src="docs/screenshots/config-model-hub.png" width="520" alt="异构大模型统一连接层" />
    </td>
  </tr>
</table>

<details>
<summary><b>展开查看其余工作台实机截图（推理创作台 / 草图构图引导 / 建筑正投影彩平 / 视频生成与复刻）</b></summary>
<br />
<table>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/home-chat.png" width="440" alt="Zaojing Studio多模态创作台" /><br /><sub>多模态推理创作台（支持 4 档思考深度与结构化提示词扩写）</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/canvas-draw.png" width="440" alt="草图构图引导节点" /><br /><sub>无限画布 HTML5 线稿草图构图节点（Lineart Guidance）</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/interior-colorplan.png" width="440" alt="建筑正投影彩平对比" /><br /><sub>建筑 CAD 正投影彩平 8 方案实时材质对比</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/video-studio.png" width="440" alt="视频生成与动作复刻工作台" /><br /><sub>镜头级视频生成、首尾帧运镜与参考复刻工作台</sub></td>
  </tr>
</table>
</details>

---

## 手动安装

1. 前往 [Releases](https://github.com/cyw011028/zaojing-studio/releases/latest) 下载对应发行包（Windows：`Zaojing-Studio-Windows-x64.zip`；macOS：`Zaojing-Studio-macOS.tar.gz`），对照 [`manifest.json`](manifest.json) 核验文件字节数与 SHA-256，解压至剩余空间充足的非系统盘目录（包内顶层仅含单个 `Zaojing Studio/` 目录，不会散落文件）。
2. **Windows 启动**：进入 `Zaojing Studio/` 双击 `Zaojing Studio.exe`（或 `启动-Zaojing Studio.bat`）。首次运行会自动在 `data\venv` 初始化独立 Python 虚拟环境并拉起全部 10 个本机微服务。命令行启动：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\start-windows.ps1
   ```
3. **macOS 启动**：先执行 `brew install node python@3.11 ffmpeg` 准备基础运行时，解压后首次双击 `首次运行一键授权与启动.command` 解除未签名隔离并初始化虚拟环境，此后直接双击 `Zaojing Studio.app`。
4. 启动后打开左侧 **「配置与连接器」**，填入自有模型 API Key 或配置本机 Ollama / LM Studio / ComfyUI 端点即可投入生产。

### 开发者源码构建

```bash
git clone https://github.com/cyw011028/zaojing-studio.git "Zaojing Studio"
cd "Zaojing Studio"
npm install && npm --prefix apps/web run build
python -m venv .venv
pip install -r requirements.txt
# Windows: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\start-windows.ps1
# macOS:   bash scripts/macos/start-mac.sh
```

> 详细 10 端口服务架构、局域网访问与故障排查请参阅 [`DEPLOY.md`](DEPLOY.md) 与 [完整文档](https://cyw011028.github.io/zaojing-studio/guide.html)。

---

## 功能与前提

| 功能模块 | 运行前提 |
| :--- | :--- |
| 非线性节点画布、平面设计编辑器（PNG/SVG 导出）、草图引导、AB 审片对比、2,184 提示词资产库 | 发行包内置，完全离线开箱可用 |
| 参数化包装结构 CAD（18 类 79 款 2D/3D + `.SVG / .DXF / .PNG / .GLB` 导出） | 内置参数化几何与 WebGL 引擎，完全离线可用 |
| 建筑室内 2D/3D 白模联动、正投影彩平对比、透视保持画笔遮罩 | 内置交互引擎离线可用；云端 AI 实景渲染需配置生图模型 API Key |
| 电商 1200×1200 主图拼版、本地 Edge-TTS 配音、FFmpeg 混音与多平台转码 | 宿主机具备 Python 3.10+ 与 FFmpeg（推荐安装） |
| AI 图像生成 / 图生图 / 局部重绘 / 4s–60s 视频生成与深度引导 | 在「配置与连接器」填入自有云端模型 API Key（或连接本机 ComfyUI / 账号池），需有效配额与可达网络 |
| Agent 自动化画布编排 / 分镜拆解 / 结构化提示词扩写 / 数据归因诊断 | 配置自有文本大模型 API Key（DeepSeek / OpenAI / Claude / Gemini 等）或本机 Ollama / LM Studio |
| 9 平台内容数据归因看板与发布助手 | 需在本机登录对应创作者账号（指标数据仅存本机 SQLite） |

运行环境要求：Windows 10/11 x64 或 macOS（Apple Silicon M1–M4 / Intel），建议预留至少 2 GB 磁盘空间及素材导出空间；需 Node.js ≥ 20、Python ≥ 3.10（推荐安装 FFmpeg）及现代浏览器（Chrome / Edge / Safari）。

---

## 数据和隐私

- 本机配置、API Key、自定义模型渠道、画布工程与导出成品均独立保存于安装目录的 `data/` 与 `exports/` 下。**请勿将 `data/` 运行数据目录提交至公开仓库或分享给第三方**。官方发行包经全量自动化脱敏扫描，不包含任何个人账号、API Key、Cookie、私有作品或浏览器会话。
- 本地 10 个微服务默认严格绑定本机回环地址 `127.0.0.1`（统一网关 `http://127.0.0.1:3100`），无商业授权锁、无后台遥测、无强制联网验证。仅在用户主动触发云端推理时，将当前提示词、上下文与选中参考素材发送至用户自行指定的模型服务商。
- 第三方开源组件及官方品牌 SVG 图标均按原许可证合规使用与分发，详见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)。

---

## 作者与开源协议

- **作者**：`cyw011028`（`cyw20011028@gmail.com` · [X: @cyw1028](https://x.com/cyw1028)）
- **联合作者**：`hhy928905-stack`（`hhy928905@gmail.com`）
- **开源协议**：[MIT License](LICENSE)
- **反馈与贡献**：欢迎通过 [Issue](https://github.com/cyw011028/zaojing-studio/issues) 或 [Pull Request](CONTRIBUTING.md) 参与共建。
