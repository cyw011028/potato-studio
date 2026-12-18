# Zaojing Studio自动化部署规范（DEPLOY.md）

> 本文档同时面向人类用户与 AI 编码代理（Codex / Claude Code / Cursor / Antigravity）。
> 仓库地址：`https://github.com/cyw011028/zaojing-studio` · 作者：`cyw011028 <cyw20011028@gmail.com>` ([X: @cyw1028](https://x.com/cyw1028)) · 联合作者：`hhy928905-stack <hhy928905@gmail.com>`

---

## 1. 版本清单与完整性校验

读取本仓库根目录的 [`manifest.json`](manifest.json)，获取最新版本的 `version` 与对应平台压缩包的：
- `downloadUrl`
- `filename`
- `sizeBytes`
- `sha256`

下载完成后，**必须**核对文件字节数与 SHA-256，与 `manifest.json` 完全一致后再解压。

---

## 2. 前置运行环境检查

部署前检查目标机器是否满足以下依赖：
- **Node.js >= 20**（`node -v`）
- **Python >= 3.10**（Windows: `python --version`；macOS: `python3 --version`）
- **FFmpeg（推荐）**（`ffmpeg -version`，用于音频配音合成、视频转码与成片导出）
- 浏览器：Chrome / Edge / Safari（Windows 桌面版使用系统自带 WebView2）

若缺少依赖：
- **Windows**：可通过 `winget install OpenJS.NodeJS.LTS Python.Python.3.12 Gyan.FFmpeg` 安装。
- **macOS**：可通过 `brew install node python@3.11 ffmpeg` 安装。

---

## 3. 安全安装与升级步骤（绝不覆盖已有 `data/` 目录）

### Windows (x64)
1. 建议选择剩余空间较大的**非系统盘**目录（如 `D:\Apps\Zaojing Studio` 或用户指定路径）。
2. 若目标目录已存在旧版本：
   - 先运行旧目录里的 `停止-Zaojing Studio.bat` 停止本机服务并关闭页面；
   - **保留旧目录中的 `data/` 与 `exports/` 文件夹**（内含本地配置、自定义渠道与作品，切勿删除）。
3. 下载 `Zaojing-Studio-Windows-x64.zip`，核对 `sha256`。
4. 压缩包内顶层只有一个 `Zaojing Studio/` 文件夹，解压覆盖程序文件即可（不触碰用户 `data/` 数据）。
5. 启动服务：
   - 桌面使用：双击 `Zaojing Studio\Zaojing Studio.exe`（或在浏览器模式运行 `启动-Zaojing Studio.bat`）。
   - 静默后台启动与校验：
     ```powershell
     powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\windows\start-windows.ps1" -NoBrowser
     ```

### macOS (Apple Silicon M1–M4 / Intel)
1. 下载 `Zaojing-Studio-macOS.tar.gz`，核对 `sha256`。
2. 解压（顶层为 `Zaojing Studio/` 文件夹）：
   ```bash
   tar -xzf Zaojing-Studio-macOS.tar.gz -C "$HOME/Applications"
   ```
3. 首次运行需解除 macOS 未签名隔离属性并初始化本地虚拟环境：
   ```bash
   xattr -dr com.apple.quarantine "$HOME/Applications/Zaojing Studio"
   ```
   或直接双击解压目录中的 `首次运行一键授权与启动.command`。
4. 之后可直接双击 `Zaojing Studio.app` 启动桌面端，或执行 `停止-Zaojing Studio.command` 停止服务。

---

## 4. 启动后健康检查（Health Check）

等待服务初始化（首次运行会自动创建隔离 Python 虚拟环境 `data/venv` 并安装 `requirements.txt`，约 20–60 秒），随后验证：
1. HTTP 页面可达：`GET http://127.0.0.1:3100/` 返回 `200 OK`。
2. 健康接口：`GET http://127.0.0.1:3100/api/health` 返回正常 JSON。
3. 提醒用户：
   - 服务仅监听 `127.0.0.1`，默认无任何预置个人 API Key；
   - 打开左侧 **「配置与连接器」** 填入自己的大模型 API Key（或连接本机 Ollama / ComfyUI）即可使用云端生图/生视频/Agent 能力。

---

## 5. 数据、安全与回滚约定

- 用户数据均存放于安装目录下的 `data/` 与 `exports/`，不写入系统注册表。
- 禁止将 `data/` 中的 `connectors.json`、`custom-channels.json`、`cookies` 等本机凭证提交到 Git 仓库或分享给他人。
- 如遇 360 / Windows Defender 拦截自编译 `Zaojing Studio.exe`，可引导用户添加信任或直接运行 `启动-Zaojing Studio.bat` + 浏览器访问 `http://127.0.0.1:3100`。
