/**
 * services/agent —— Zaojing Studio 本机 Agent 桥（端口 27371）
 *
 * 支持：
 *   - 鉴权：?token= 或 Authorization: Bearer
 *   - 画布：/canvas/state /canvas/activate /canvas/detach /canvas/result /canvas/tool-check
 *   - Codex / Claude 许愿池双引擎：真实转发前端配置的 OpenAI / Anthropic / Gemini 上游渠道，
 *     并支持零配置直连本机 Muse Spark（/pool-api/v1/chat/completions），同时支持 JSON 与 SSE 输出。
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

const PORT = Number(process.env.PORT || 17371);
const HOST = process.env.HOST || '127.0.0.1';
const STATE_DIR = process.env.CANVAS_STATE_DIR || path.resolve('.agent-state');
const TOKEN = process.env.CANVAS_AGENT_TOKEN || crypto.randomBytes(24).toString('hex');
const WEB_PORT = Number(process.env.WEB_PORT || 3100);
const LOCAL_MUSE_CHAT_URL = process.env.LOCAL_MUSE_CHAT_URL || `http://127.0.0.1:${WEB_PORT}/pool-api/v1/chat/completions`;
const UP = {
  baseUrl: process.env.AGENT_UPSTREAM_BASEURL || '',
  key: process.env.AGENT_UPSTREAM_KEY || '',
  model: process.env.AGENT_UPSTREAM_MODEL || 'muse-spark',
};

fs.mkdirSync(STATE_DIR, { recursive: true });
const DB_FILE = path.join(STATE_DIR, 'agent-db.json');
const db = fs.existsSync(DB_FILE)
  ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
  : { threads: [], logs: [], skills: [], origins: [], workspace: { activeThreadId: null }, cliPaths: {} };
if (!db.cliPaths || typeof db.cliPaths !== 'object') db.cliPaths = {};
const save = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));

/* ---------------- 本机 Claude Code / OpenAI Codex CLI 会员直连探测与执行 ---------------- */
function scanExtensionCli(names) {
  const home = os.homedir();
  const roots = [
    path.join(home, '.vscode', 'extensions'),
    path.join(home, '.antigravity', 'extensions'),
    path.join(home, '.cursor', 'extensions'),
  ];
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    try {
      const entries = fs.readdirSync(r).filter((d) => /openai\.chatgpt|anthropic\.claude/i.test(d)).sort().reverse();
      for (const d of entries) {
        const base = path.join(r, d);
        const subCands = [
          path.join(base, 'bin', 'windows-x86_64'),
          path.join(base, 'bin', 'darwin-arm64'),
          path.join(base, 'bin', 'darwin-x86_64'),
          path.join(base, 'bin', 'linux-x86_64'),
          path.join(base, 'bin'),
          path.join(base, 'resources', 'native-binary'),
        ];
        for (const sc of subCands) {
          for (const nm of names) {
            const fp = path.join(sc, nm);
            if (fs.existsSync(fp)) return fp;
          }
        }
      }
    } catch { /* ignore */ }
  }
  return null;
}

function findInPath(cmdName) {
  try {
    const tool = process.platform === 'win32' ? 'where.exe' : 'which';
    const r = spawnSync(tool, [cmdName], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    if (r.status === 0 && r.stdout) {
      const first = r.stdout.split(/\r?\n/).map((s) => s.trim()).find((s) => s && fs.existsSync(s));
      if (first) return first;
    }
  } catch { /* ignore */ }
  return null;
}

function detectLocalCli(engine) {
  const isWin = process.platform === 'win32';
  const home = os.homedir();
  const custom = db.cliPaths?.[engine];
  if (custom && fs.existsSync(custom)) return custom;

  const fromPath = findInPath(engine);
  if (fromPath) return fromPath;

  const candidates = engine === 'claude'
    ? (isWin
      ? [
          path.join(home, '.local', 'bin', 'claude.exe'),
          path.join(process.env.LOCALAPPDATA || '', 'Programs', 'claude', 'claude.exe'),
          path.join(process.env.APPDATA || '', 'npm', 'claude.cmd'),
          path.join(home, '.claude', 'local', 'claude.exe'),
        ]
      : [
          path.join(home, '.local', 'bin', 'claude'),
          '/opt/homebrew/bin/claude',
          '/usr/local/bin/claude',
          path.join(home, '.npm-global', 'bin', 'claude'),
        ])
    : (isWin
      ? [
          path.join(process.env.APPDATA || '', 'npm', 'codex.cmd'),
          path.join(home, '.local', 'bin', 'codex.exe'),
          path.join(home, '.cargo', 'bin', 'codex.exe'),
          path.join(process.env.LOCALAPPDATA || '', 'Programs', 'codex', 'codex.exe'),
        ]
      : [
          '/opt/homebrew/bin/codex',
          '/usr/local/bin/codex',
          path.join(home, '.local', 'bin', 'codex'),
          path.join(home, '.npm-global', 'bin', 'codex'),
          path.join(home, '.cargo', 'bin', 'codex'),
        ]);

  for (const fp of candidates) {
    if (fp && fs.existsSync(fp)) return fp;
  }
  return scanExtensionCli(
    engine === 'claude'
      ? (isWin ? ['claude.exe', 'claude.cmd'] : ['claude'])
      : (isWin ? ['codex.exe', 'codex.cmd'] : ['codex'])
  );
}

function detectCliAuth(engine) {
  const home = os.homedir();
  if (engine === 'codex') {
    const authFp = path.join(home, '.codex', 'auth.json');
    if (fs.existsSync(authFp)) {
      try {
        const j = JSON.parse(fs.readFileSync(authFp, 'utf8'));
        const hasOauth = Boolean(j?.tokens?.access_token || j?.tokens?.refresh_token || j?.auth_mode === 'chatgpt');
        const hasKey = Boolean(j?.OPENAI_API_KEY);
        if (hasOauth) return { loggedIn: true, authMode: 'subscription', label: 'ChatGPT Plus/Pro 订阅会员' };
        if (hasKey) return { loggedIn: true, authMode: 'apikey', label: 'Codex 本地 Key 配置' };
      } catch { /* ignore */ }
    }
    return { loggedIn: false, authMode: 'none', label: '未登录 Codex 会员' };
  }
  const credFp = path.join(home, '.claude', '.credentials.json');
  const claudeJson = path.join(home, '.claude.json');
  if (fs.existsSync(credFp)) {
    try {
      const j = JSON.parse(fs.readFileSync(credFp, 'utf8'));
      const sub = j?.claudeAiOauth?.subscriptionType || j?.subscriptionType || '';
      if (j?.claudeAiOauth?.accessToken || j?.claudeAiOauth?.refreshToken || sub) {
        return { loggedIn: true, authMode: 'subscription', label: sub ? `Claude ${sub} 会员` : 'Claude Pro/Max 订阅会员' };
      }
    } catch { /* ignore */ }
  }
  if (fs.existsSync(claudeJson)) {
    try {
      const j = JSON.parse(fs.readFileSync(claudeJson, 'utf8'));
      if (j?.oauthAccount?.emailAddress || j?.oauthAccount?.accountUuid) {
        return { loggedIn: true, authMode: 'subscription', label: 'Claude Code OAuth 会员' };
      }
    } catch { /* ignore */ }
  }
  return { loggedIn: false, authMode: 'none', label: '未登录 Claude 会员' };
}

function getCliStatus(engine) {
  const binPath = detectLocalCli(engine);
  const auth = detectCliAuth(engine);
  let version = '';
  if (binPath) {
    try {
      const r = spawnSync(binPath, ['--version'], { encoding: 'utf8', timeout: 4000, windowsHide: true, shell: /\.cmd$|\.bat$/i.test(binPath) });
      if (r.status === 0) version = String(r.stdout || r.stderr || '').trim().split(/\r?\n/)[0].slice(0, 48);
    } catch { /* ignore */ }
  }
  return {
    engine,
    installed: Boolean(binPath),
    path: binPath || null,
    version,
    loggedIn: auth.loggedIn,
    authMode: auth.authMode,
    authLabel: auth.label,
    ready: Boolean(binPath && auth.loggedIn),
    installCmd: engine === 'claude' ? 'npm install -g @anthropic-ai/claude-code' : 'npm install -g @openai/codex',
    loginCmd: engine === 'claude' ? 'claude' : 'codex login',
  };
}

function launchTerminalCmd(title, command) {
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', title, 'cmd.exe', '/k', command], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true, launched: true, command };
  }
  if (process.platform === 'darwin') {
    const script = `tell application "Terminal" to do script "${command.replace(/"/g, '\\"')}"`;
    spawn('osascript', ['-e', script], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true, launched: true, command };
  }
  return { ok: true, launched: false, command };
}

async function callLocalCli(engine, messages, opts = {}) {
  const st = getCliStatus(engine);
  if (!st.installed || !st.path) {
    throw new Error(`本机未检测到 ${engine === 'claude' ? 'Claude Code (claude)' : 'OpenAI Codex (codex)'} CLI，请先在许愿池点「安装 CLI」或指定可执行路径`);
  }
  const sysText = messages.filter((m) => m.role === 'system').map((m) => String(m.content || '')).join('\n').trim();
  const convo = messages
    .filter((m) => m.role !== 'system')
    .map((m) => `${m.role === 'assistant' ? '助手' : '用户'}：${String(m.content || '')}`)
    .join('\n\n');
  const fullPrompt = `${sysText ? `[系统指令]\n${sysText}\n\n` : ''}${convo}\n\n请直接给出最终回复（简体中文）：`;

  // 严格剥离 API Key 环境变量，确保消费的是用户本机 Claude Pro/Max 或 ChatGPT Plus/Pro 订阅会员 OAuth 额度
  const childEnv = { ...process.env };
  if (engine === 'claude' && st.authMode === 'subscription') delete childEnv.ANTHROPIC_API_KEY;
  if (engine === 'codex' && st.authMode === 'subscription') delete childEnv.OPENAI_API_KEY;

  const useShell = process.platform === 'win32' && /\.cmd$|\.bat$/i.test(st.path);
  const tmpOut = path.join(os.tmpdir(), `zaojing-${engine}-${crypto.randomUUID()}.txt`);
  const cliModel = String(opts.cliModel || '').trim();

  let args;
  if (engine === 'claude') {
    args = ['-p', '--output-format', 'text'];
    if (cliModel && !/^local-cli|muse/i.test(cliModel)) args.push('--model', cliModel);
  } else {
    args = ['exec', '--skip-git-repo-check', '--output-last-message', tmpOut];
    if (cliModel && !/^local-cli|muse/i.test(cliModel)) args.push('--model', cliModel);
    const effortMap = { '极速': 'low', '默认': 'medium', '深度': 'high' };
    const ef = effortMap[String(opts.thinking || '')] || 'medium';
    args.push('-c', `model_reasoning_effort="${ef}"`, '-');
  }

  return await new Promise((resolve, reject) => {
    const child = spawn(st.path, args, {
      env: childEnv,
      cwd: STATE_DIR,
      shell: useShell,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      reject(new Error(`${engine} CLI 执行超时（120s），请检查本机登录状态或网络代理`));
    }, 120000);

    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (err) => {
      clearTimeout(timer);
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch { /* ignore */ }
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      let finalText = '';
      if (engine === 'codex' && fs.existsSync(tmpOut)) {
        try { finalText = fs.readFileSync(tmpOut, 'utf8').trim(); } catch { /* ignore */ }
        try { fs.unlinkSync(tmpOut); } catch { /* ignore */ }
      }
      if (!finalText) finalText = stdout.trim();
      if (code !== 0 && !finalText) {
        return reject(new Error(`${engine} CLI 退出码 ${code}: ${(stderr || stdout).trim().slice(0, 220)}`));
      }
      if (!finalText) {
        return reject(new Error(`${engine} CLI 返回为空，请确认已完成会员登录（${st.loginCmd}）`));
      }
      resolve({
        text: finalText,
        provider: engine === 'claude' ? `Claude Code (${st.authLabel})` : `OpenAI Codex (${st.authLabel})`,
        model: cliModel && !/^local-cli|muse/i.test(cliModel) ? cliModel : `${engine}-subscription`,
      });
    });
    try {
      child.stdin.write(fullPrompt, 'utf8');
      child.stdin.end();
    } catch { /* ignore */ }
  });
}

/* ---------------- MCP 工具面（与逆向一致） ---------------- */
const T = (name, description, props = {}, required = []) => ({
  name, description,
  inputSchema: { type: 'object', properties: props, required },
});
const NODE_IDS = { type: 'array', items: { type: 'string' }, description: '画布节点 id 列表' };
const TOOLS = [
  T('canvas_get_state', '读当前画布（节点多时精简，传 nodeIds 取全量）', { nodeIds: NODE_IDS }),
  T('canvas_get_selection', '读当前选中的节点', {}),
  T('canvas_list_projects', '列出用户的画布', {}),
  T('site_navigate', '跳转页面', { path: { type: 'string', enum: ['/', '/canvas', '/canvas/:id', '/image', '/video', '/prompts', '/assets', '/config'] } }, ['path']),
  T('canvas_apply_ops', '批量修改画布（增删改节点/连线）', { ops: { type: 'array', items: { type: 'object' } } }, ['ops']),
  T('canvas_generate_image', '在画布上建图片生成配置节点并发起', { prompt: { type: 'string' }, referenceNodeIds: NODE_IDS, size: { type: 'string' }, count: { type: 'number' }, title: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' } }, ['prompt']),
  T('canvas_generate_video', '在画布上建视频生成配置节点并发起', { prompt: { type: 'string' }, referenceNodeIds: NODE_IDS, mode: { type: 'string', enum: ['frames', 'reference'] }, seconds: { type: 'number' }, resolution: { type: 'string' }, title: { type: 'string' } }, ['prompt']),
  T('canvas_generate_audio', '配音（声音复刻）', { prompt: { type: 'string' }, referenceNodeIds: NODE_IDS, audioVoice: { type: 'string' } }, ['prompt']),
  T('canvas_generate_text', '用文本模型生成文本节点', { prompt: { type: 'string' }, messages: { type: 'array', items: { type: 'object' } } }, ['prompt']),
  T('canvas_run_generation', '在原节点重试生成', { nodeId: { type: 'string' } }, ['nodeId']),
  T('generation_get_status', '按 nodeIds 批量查进度', { nodeIds: NODE_IDS }, ['nodeIds']),
  T('canvas_get_outputs', '由配置节点取结果节点', { nodeId: { type: 'string' } }, ['nodeId']),
  T('canvas_connect_nodes', '连线（kind:audio 表示声音线）', { fromNodeId: { type: 'string' }, toNodeId: { type: 'string' }, kind: { type: 'string', enum: ['default', 'audio'] } }, ['fromNodeId', 'toNodeId']),
  T('canvas_compose_video', '按镜头合成成片', { segments: { type: 'array', items: { type: 'object' } }, musicNodeId: { type: 'string' }, musicVolume: { type: 'number', default: 0.2 }, fit: { type: 'string', enum: ['audio', 'video'], default: 'audio' } }, ['segments']),
  T('canvas_trim_video', '裁剪单个视频时长', { nodeId: { type: 'string' }, startMs: { type: 'number' }, endMs: { type: 'number' } }, ['nodeId']),
  T('canvas_split_replica', '把参考视频按原片切点拆段复刻', { nodeId: { type: 'string' }, prompt: { type: 'string' } }, ['nodeId']),
  T('canvas_tail_continue', '尾帧续接长视频', { nodeId: { type: 'string' }, prompt: { type: 'string' }, prompts: { type: 'array', items: { type: 'string' } }, references: { type: 'array', items: { type: 'object' } }, operationId: { type: 'string' } }, ['nodeId']),
  T('canvas_merge_export', '把多个视频节点按顺序合成导出', { nodeIds: NODE_IDS }, ['nodeIds']),
  T('canvas_move_nodes', '移动节点（整理布局）', { moves: { type: 'array', items: { type: 'object' } } }, ['moves']),
  T('canvas_tidy_layout', '一键整理布局', {}),
  T('canvas_create_text_node', '在画布上创建文本节点', { text: { type: 'string' }, title: { type: 'string' } }, ['text']),
  T('canvas_create_attachment_nodes', '把聊天附件建成真实图片节点', { attachments: { type: 'array', items: { type: 'object' } } }, ['attachments']),
  T('canvas_read_media', '读取图片/视频关键帧', { nodeId: { type: 'string' } }, ['nodeId']),
  T('canvas_import_from_link', '从链接导入素材到画布', { url: { type: 'string' } }, ['url']),
  T('canvas_publish', '发布成片到平台（默认 confirm）', { platform: { type: 'string' }, account: { type: 'string' }, videoNodeId: { type: 'string' }, title: { type: 'string' }, desc: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, coverNodeId: { type: 'string' }, useFrameCover: { type: 'boolean' } }, ['platform', 'videoNodeId']),
  T('canvas_publish_status', '查发布状态', { itemId: { type: 'string' } }),
  T('publisher_status', '发布账号与平台限制', {}),
  T('prompts_search', '搜提示词库', { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'number' } }),
  T('assets_search', '搜我的资产', { query: { type: 'string' }, kind: { type: 'string' } }),
  T('assets_add', '把结果存进我的资产', { nodeId: { type: 'string' } }, ['nodeId']),
  T('skills_search', '搜技能', { query: { type: 'string' } }),
  T('skills_read', '读技能全文', { name: { type: 'string' } }, ['name']),
  T('skills_add', '添加技能（弹确认卡片）', { name: { type: 'string' }, content: { type: 'string' } }, ['name']),
  T('workbench_image_generate', '生图工作台生成', { prompt: { type: 'string' } }, ['prompt']),
  T('workbench_video_generate', '视频工作台生成', { prompt: { type: 'string' } }, ['prompt']),
];

/* ---------------- SSE ---------------- */
const clients = new Set();
function broadcast(ev) {
  const line = `data: ${JSON.stringify(ev)}\n\n`;
  for (const c of clients) { try { c.write(line); } catch { clients.delete(c); } }
}
function log(level, text, extra = {}) {
  const rec = { ts: Date.now(), level, text, ...extra };
  db.logs.push(rec);
  if (db.logs.length > 2000) db.logs.splice(0, db.logs.length - 2000);
  save();
  broadcast({ type: 'server.request', level, text, ...extra });
}

/* ---------------- 鉴权 ---------------- */
function authorized(req, url) {
  const q = url.searchParams.get('token');
  const h = req.headers.authorization || '';
  const bearer = h.startsWith('Bearer ') ? h.slice(7) : '';
  return q === TOKEN || bearer === TOKEN;
}
function rememberOrigin(req) {
  const origin = req.headers.origin;
  if (origin && !db.origins.includes(origin)) { db.origins.push(origin); save(); }
}

/* ---------------- 上游调用（多协议 + 本机 Muse Spark 直连） ---------------- */
async function callMuseSpark(messages, onDelta) {
  const poolKey = process.env.MUSE2API_KEY || 'potato-pool-local-key';
  // 将 system 指令合并进首条 user 消息，兼容 Muse Spark 网页池且避免空上下文异常
  const sysText = messages.filter((m) => m.role === 'system').map((m) => String(m.content || '')).join('\n').trim();
  const chatMsgs = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
  if (sysText && chatMsgs.length) {
    chatMsgs[0] = { role: 'user', content: `[系统要求]\n${sysText}\n\n[用户指令]\n${chatMsgs[0].content}` };
  }
  const payload = JSON.stringify({ model: 'muse-spark', messages: chatMsgs.length ? chatMsgs : messages, stream: false });
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(LOCAL_MUSE_CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${poolKey}` },
        body: payload,
        signal: AbortSignal.timeout(95000),
      });
      const raw = await res.text();
      if (!res.ok) {
        lastErr = new Error(`Muse Spark ${res.status}: ${raw.slice(0, 200)}`);
        if (attempt === 0 && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 2200));
          continue;
        }
        throw lastErr;
      }
      let j = {};
      try { j = JSON.parse(raw); } catch { /* ignore */ }
      const text = j.choices?.[0]?.message?.content || j.reply || j.text || '';
      if (!text) throw new Error('Muse Spark 返回为空，请检查配置中心的 Muse 账号池登录状态');
      if (onDelta) onDelta(text);
      return { text, provider: 'Muse Spark (本机账号池)', model: 'muse-spark' };
    } catch (e) {
      lastErr = e;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 2200));
        continue;
      }
      throw e;
    }
  }
  throw lastErr || new Error('Muse Spark 调用失败');
}

async function callConfiguredUpstream(messages, onDelta, upstream) {
  const fmt = String(upstream.apiFormat || 'openai').toLowerCase();
  const base = String(upstream.baseUrl || '').replace(/\/+$/, '');
  const key = String(upstream.apiKey || '').trim();
  const model = String(upstream.model || UP.model || 'gpt-4o-mini').trim();
  const label = upstream.name || base;

  if (fmt === 'anthropic') {
    const endpoint = base.endsWith('/messages') ? base : base.endsWith('/v1') ? `${base}/messages` : `${base}/v1/messages`;
    const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const chat = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model, max_tokens: 2048, system: sys || undefined, messages: chat }),
      signal: AbortSignal.timeout(60000),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(`${label} ${res.status}: ${raw.slice(0, 180)}`);
    const j = JSON.parse(raw);
    const text = (j.content || []).map((c) => c.text || '').join('');
    if (onDelta && text) onDelta(text);
    return { text, provider: label, model };
  }

  if (fmt === 'gemini') {
    const cleanModel = model.replace(/^models\//, '');
    const endpoint = `${base}/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(key)}`;
    const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(sys ? { systemInstruction: { parts: [{ text: sys }] } } : {}),
        contents,
      }),
      signal: AbortSignal.timeout(60000),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(`${label} ${res.status}: ${raw.slice(0, 180)}`);
    const j = JSON.parse(raw);
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    if (onDelta && text) onDelta(text);
    return { text, provider: label, model: cleanModel };
  }

  // OpenAI 兼容协议（DeepSeek / Kimi / GLM / Antigravity / Tela / 自定义 / Muse）
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: false }),
    signal: AbortSignal.timeout(60000),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`${label} ${res.status}: ${raw.slice(0, 180)}`);
  const j = JSON.parse(raw);
  const text = j.choices?.[0]?.message?.content || j.reply || j.text || '';
  if (onDelta && text) onDelta(text);
  return { text, provider: label, model };
}

async function callUpstream(messages, onDelta, opts = {}) {
  const up = opts.upstream || null;
  const reqModel = String(opts.model || up?.model || '').trim();
  const eng = opts.engine === 'claude' ? 'claude' : 'codex';
  const wantsLocalCli = Boolean(opts.useLocalCli) || /^local-cli::(claude|codex)/i.test(reqModel) || /^local-cli::/i.test(String(up?.id || ''));

  if (wantsLocalCli) {
    const targetEng = /claude/i.test(reqModel) || opts.engine === 'claude' ? 'claude' : 'codex';
    const resCli = await callLocalCli(targetEng, messages, { cliModel: opts.cliModel, thinking: opts.thinking });
    if (onDelta && resCli.text) onDelta(resCli.text);
    return resCli;
  }

  const wantsMuse =
    !up && !UP.baseUrl ||
    /muse-spark/i.test(reqModel) ||
    /muse-local|muse-spark/i.test(String(up?.id || ''));

  if (wantsMuse) {
    // 若用户本机已安装且登录对应 Claude/Codex 会员 CLI 且未指定 Muse，则优先提示或按需直连
    return await callMuseSpark(messages, onDelta);
  }

  const target = up && up.baseUrl
    ? up
    : { name: '环境变量上游', baseUrl: UP.baseUrl, apiKey: UP.key, apiFormat: 'openai', model: reqModel || UP.model };

  // 本地免密通道（Antigravity/Ollama/pool-api）允许空 key；公网服务商无 key 时直接走本机 Muse Spark 兜底
  const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(target.baseUrl) || target.baseUrl.startsWith('/');
  if (!isLocal && !String(target.apiKey || '').trim()) {
    const fb = await callMuseSpark(messages, onDelta);
    return {
      ...fb,
      fallbackNotice: `当前模型「${target.name || target.model}」未填写 API Key，已自动切换至本机 Muse Spark 免费完成回复`,
    };
  }

  try {
    return await callConfiguredUpstream(messages, onDelta, target);
  } catch (err) {
    if (opts.fallbackMuse !== false) {
      const fb = await callMuseSpark(messages, onDelta);
      return {
        ...fb,
        fallbackNotice: `上游「${target.name || target.model}」调用失败（${String(err.message || err).slice(0, 80)}），已自动切至本机 Muse Spark 完成回复`,
      };
    }
    throw err;
  }
}

async function handleAgentTurn(req, res, engine) {
  const b = await body(req);
  let thread = db.threads.find((t) => t.id === b.threadId);
  if (!thread) {
    thread = { id: b.threadId || crypto.randomUUID(), title: (b.text || '').slice(0, 24) || '新会话', engine, createdAt: Date.now(), messages: [] };
    db.threads.push(thread);
    broadcast({ type: 'thread.started', threadId: thread.id, engine });
  }
  const turnId = crypto.randomUUID();
  const userText = String(b.text || '').trim();
  thread.messages.push({ role: 'user', content: userText });
  thread.updatedAt = Date.now();
  save();
  broadcast({ type: 'turn.started', threadId: thread.id, turnId, engine });
  const itemId = crypto.randomUUID();
  broadcast({ type: 'item.started', threadId: thread.id, turnId, item: { id: itemId, kind: 'message' } });

  const ctx = b.canvasContext && typeof b.canvasContext === 'object' ? b.canvasContext : null;
  const ctxLine = ctx
    ? `当前画布「${ctx.projectTitle || '未命名'}」，共 ${ctx.nodeCount || 0} 个节点${ctx.summary ? `（${ctx.summary}）` : ''}。`
    : '';
  const systemPrompt = [
    `你是 Zaojing Studio 许愿池创作助手（当前模式：${engine === 'claude' ? 'Claude 创作导演' : 'Codex 编排执行'}，思考深度：${b.thinking || '默认'}）。`,
    '能力覆盖：漫剧剧本拆镜与首尾帧续接、电商主图/套图设计、参数化包装 2D/3D 刀版、室内设计改造、视频复刻、生图/4s-60s 视频生成与 Edge-TTS 情绪配音。',
    ctxLine,
    '请直接用简洁清晰的简体中文给出可执行方案、分镜/提示词或下一步动作；如果用户让你写提示词或脚本，给出可以直接用于画布/生图/生视频的成品内容，不要空谈。',
  ].filter(Boolean).join('\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    ...thread.messages.slice(-16).map((m) => ({ role: m.role, content: m.content })),
  ];

  const wantJson = b.json === true || b.stream === false || String(req.headers.accept || '').includes('application/json');
  if (wantJson) {
    try {
      const result = await callUpstream(messages, null, {
        engine,
        model: b.model,
        cliModel: b.cliModel,
        thinking: b.thinking,
        useLocalCli: b.useLocalCli,
        upstream: b.upstream,
        fallbackMuse: b.fallbackMuse,
      });
      thread.messages.push({ role: 'assistant', content: result.text });
      thread.updatedAt = Date.now();
      save();
      broadcast({ type: 'item.completed', threadId: thread.id, turnId, item: { id: itemId, kind: 'message', text: result.text } });
      broadcast({ type: 'turn.completed', threadId: thread.id, turnId });
      return json(res, 200, {
        ok: true,
        engine,
        threadId: thread.id,
        turnId,
        model: result.model,
        provider: result.provider,
        fallbackNotice: result.fallbackNotice || '',
        reply: result.text,
        text: result.text,
      });
    } catch (e) {
      broadcast({ type: 'turn.completed', threadId: thread.id, turnId, error: String(e.message || e) });
      return json(res, 200, { ok: false, fallback: true, error: String(e.message || e) });
    }
  }

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
  const push = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
  try {
    const result = await callUpstream(messages, (delta) => {
      push({ type: 'item.updated', threadId: thread.id, turnId, item: { id: itemId, kind: 'message', delta } });
    }, { model: b.model, upstream: b.upstream, fallbackMuse: b.fallbackMuse });
    thread.messages.push({ role: 'assistant', content: result.text });
    thread.updatedAt = Date.now();
    save();
    push({ type: 'item.completed', threadId: thread.id, turnId, item: { id: itemId, kind: 'message', text: result.text, provider: result.provider, model: result.model } });
    push({ type: 'usage.updated', threadId: thread.id, turnId, usage: { input_tokens: 0, output_tokens: result.text.length } });
    push({ type: 'turn.completed', threadId: thread.id, turnId });
  } catch (e) {
    push({ type: 'item.completed', threadId: thread.id, turnId, item: { id: itemId, kind: 'error', text: String(e.message || e) } });
    push({ type: 'turn.completed', threadId: thread.id, turnId, error: String(e.message || e) });
  }
  res.end();
}

/* ---------------- HTTP ---------------- */
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

const body = (req) => new Promise((resolve) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({ raw }); } });
});
const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
};

/* 健康 / 事件 */
route('GET', '/health', (req, res) => json(res, 200, { ok: true, service: 'agent', threads: db.threads.length, tools: TOOLS.length }));
route('GET', '/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
  res.write(': connected\n\n');
  clients.add(res);
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15000);
  req.on('close', () => { clearInterval(keepAlive(0)); clearInterval(ping); clients.delete(res); });
  function keepAlive() { return 0; }
});

/* 画布 */
route('GET', '/canvas/state', async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const projectId = url.searchParams.get('projectId') || '';
  json(res, 200, { ok: true, projectId, nodes: [], connections: [], note: '前端把画布快照 POST /canvas/state 同步到此处；此处只读回放' });
});
route('POST', '/canvas/state', async (req, res) => {
  const b = await body(req);
  db.canvas = { ...b, updatedAt: Date.now() };
  save();
  broadcast({ type: 'canvas.updated', nodeCount: (b.nodes || []).length });
  json(res, 200, { ok: true });
});
route('POST', '/canvas/activate', async (req, res) => {
  const b = await body(req);
  db.canvas = { ...(db.canvas || {}), ...b, active: true };
  save();
  log('info', '画布已激活', { projectId: b.projectId });
  json(res, 200, { ok: true, active: true, projectId: b.projectId || '' });
});
route('POST', '/canvas/detach', async (req, res) => { db.canvas = null; save(); json(res, 200, { ok: true }); });
route('POST', '/canvas/result', async (req, res) => { json(res, 200, { ok: true }); });
route('GET', '/canvas/tool-check', (req, res) => json(res, 200, { ok: true, tools: TOOLS.map((t) => t.name) }));

/* 通用 */
route('GET', '/api/tools', (req, res) => json(res, 200, { tools: TOOLS }));
route('GET', '/v1/models', (req, res) => json(res, 200, { data: [{ id: UP.model, object: 'model' }] }));

/* Codex */
route('GET', '/agent/codex/models', (req, res) => json(res, 200, { ok: true, models: [{ id: UP.model, name: UP.model, default: true }], activeId: UP.model }));
route('GET', '/agent/codex/threads', (req, res) => json(res, 200, { ok: true, threads: db.threads.map((t) => ({ id: t.id, title: t.title, updatedAt: t.updatedAt })) }));
route('POST', '/agent/codex/threads/new', async (req, res) => {
  const t = { id: crypto.randomUUID(), title: '新会话', createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
  db.threads.push(t);
  db.workspace.activeThreadId = t.id;
  save();
  broadcast({ type: 'thread.started', threadId: t.id });
  json(res, 200, { ok: true, thread: t });
});
route('POST', '/agent/codex/threads/reset', (req, res) => { db.threads = []; db.workspace.activeThreadId = null; save(); json(res, 200, { ok: true }); });
route('GET', '/agent/codex/threads/:id', (req, res, params) => {
  const t = db.threads.find((x) => x.id === params.id);
  if (!t) return json(res, 404, { ok: false, error: 'thread_not_found' });
  json(res, 200, { ok: true, thread: t });
});
route('POST', '/agent/codex/threads/:id/delete', (req, res, params) => {
  db.threads = db.threads.filter((x) => x.id !== params.id);
  save();
  json(res, 200, { ok: true });
});
route('POST', '/agent/codex/threads/:id/resume', (req, res, params) => {
  db.workspace.activeThreadId = params.id; save();
  json(res, 200, { ok: true, activeThreadId: params.id });
});

route('POST', '/agent/codex/turn', async (req, res) => handleAgentTurn(req, res, 'codex'));
route('POST', '/v1/turn', async (req, res) => {
  req.headers.accept = 'application/json';
  return handleAgentTurn(req, res, 'codex');
});
route('POST', '/agent/codex/interrupt', (req, res) => { broadcast({ type: 'turn.completed', interrupted: true }); json(res, 200, { ok: true }); });
route('POST', '/agent/codex/approval', async (req, res) => { const b = await body(req); broadcast({ type: 'approval.result', ...b }); json(res, 200, { ok: true }); });
route('POST', '/agent/codex/history/ack', (req, res) => json(res, 200, { ok: true }));
route('GET', '/agent/codex/workspace', (req, res) => json(res, 200, { ok: true, workspace: db.workspace }));
route('GET', '/agent/codex/network', (req, res) => json(res, 200, { ok: true, network: { enabled: true, allowed: ['registry.npmjs.org', 'github.com'] } }));
route('GET', '/agent/codex/startup-diagnostics', (req, res) => json(res, 200, { ok: true, ready: true, checks: [] }));
route('POST', '/agent/codex/startup/retry', (req, res) => json(res, 200, { ok: true }));

/* 技能 */
route('GET', '/agent/codex/skills', (req, res) => json(res, 200, { ok: true, skills: db.skills }));
route('POST', '/agent/codex/skills', async (req, res) => {
  const b = await body(req);
  const name = b.name;
  if (!name) return json(res, 400, { ok: false, error: 'name_required' });
  const exist = db.skills.find((s) => s.name === name);
  if (exist) { exist.enabled = b.enabled !== false; exist.description = b.description || exist.description; exist.body = b.body || exist.body; }
  else db.skills.push({ name, description: b.description || '', body: b.body || '', enabled: b.enabled !== false, builtin: !!b.builtin });
  save();
  broadcast({ type: 'skills.changed' });
  json(res, 200, { ok: true, skills: db.skills });
});
route('GET', '/agent/codex/skills/:name', (req, res, p) => {
  const s = db.skills.find((x) => x.name === p.name);
  s ? json(res, 200, { ok: true, skill: s }) : json(res, 404, { ok: false, error: 'skill_not_found' });
});
route('POST', '/agent/codex/skills/:name/enabled', async (req, res, p) => {
  const b = await body(req);
  const s = db.skills.find((x) => x.name === p.name);
  if (!s) return json(res, 404, { ok: false, error: 'skill_not_found' });
  s.enabled = b.enabled !== false; save();
  broadcast({ type: 'skills.changed' });
  json(res, 200, { ok: true, skill: s });
});
route('POST', '/agent/codex/skills/:name/delete', (req, res, p) => {
  db.skills = db.skills.filter((x) => x.name !== p.name); save();
  json(res, 200, { ok: true });
});
route('POST', '/agent/codex/skills/draft', async (req, res) => {
  const b = await body(req);
  const from = b.from || 'blank';
  const canvas = db.canvas || {};
  const nodes = (canvas.nodes || []).map((n) => `${n.type}:${n.title || n.id}`);
  const bodyMd = [
    `---`, `name: draft-${Date.now().toString(36)}`, `description: "从${from === 'canvas' ? '当前画布' : from === 'thread' ? '当前对话' : '空白'}生成的草稿"`, `---`, ``,
    `# 技能草稿`, ``, `## 何时使用`, `…`, ``, `## 步骤`, `1. 用 canvas_get_state 读画布（当前节点：${nodes.join('、') || '无'}）`, `2. …`,
  ].join('\n');
  json(res, 200, { ok: true, draft: { from, body: bodyMd } });
});

/* 技能建议 */
route('GET', '/agent/skill-suggestions', (req, res) => json(res, 200, { ok: true, suggestions: db.skills.slice(0, 5).map((s) => ({ id: s.name, name: s.name, description: s.description })) }));
route('POST', '/agent/skill-suggestions/:id', (req, res) => json(res, 200, { ok: true }));

/* 本机 Claude Code / OpenAI Codex 会员 CLI 统一探测、登录、安装与自定义路径 */
route('GET', '/agent/cli/status', (req, res) => json(res, 200, {
  ok: true,
  claude: getCliStatus('claude'),
  codex: getCliStatus('codex'),
}));
route('POST', '/agent/cli/select', async (req, res) => {
  const b = await body(req);
  const eng = b.engine === 'claude' ? 'claude' : 'codex';
  const p = String(b.path || '').trim();
  if (!p) {
    delete db.cliPaths[eng];
    save();
    return json(res, 200, { ok: true, status: getCliStatus(eng) });
  }
  if (!fs.existsSync(p)) return json(res, 400, { ok: false, error: `路径不存在：${p}` });
  db.cliPaths[eng] = p;
  save();
  json(res, 200, { ok: true, status: getCliStatus(eng) });
});
route('POST', '/agent/cli/login', async (req, res) => {
  const b = await body(req);
  const eng = b.engine === 'claude' ? 'claude' : 'codex';
  const st = getCliStatus(eng);
  if (!st.installed || !st.path) {
    return json(res, 200, { ok: false, error: `未检测到 ${eng} CLI，请先安装（${st.installCmd}）`, installCmd: st.installCmd });
  }
  const cmd = eng === 'claude' ? `"${st.path}"` : `"${st.path}" login`;
  const r = launchTerminalCmd(eng === 'claude' ? 'Claude Code 会员登录' : 'OpenAI Codex 会员登录', cmd);
  json(res, 200, { ...r, message: `已在终端启动 ${eng === 'claude' ? 'Claude Code' : 'OpenAI Codex'} 官方会员登录，请在弹出窗口完成浏览器 OAuth 授权后点「刷新状态」` });
});
route('POST', '/agent/cli/install', async (req, res) => {
  const b = await body(req);
  const eng = b.engine === 'claude' ? 'claude' : 'codex';
  const cmd = eng === 'claude' ? 'npm install -g @anthropic-ai/claude-code' : 'npm install -g @openai/codex';
  const r = launchTerminalCmd(eng === 'claude' ? '安装 Claude Code CLI' : '安装 OpenAI Codex CLI', cmd);
  json(res, 200, { ...r, message: `已在终端启动安装命令：${cmd}，安装完成后点「刷新状态」并登录你的会员账号` });
});

/* Claude 侧（真实探测本机 Claude Code CLI 与会员状态） */
route('GET', '/agent/claude/cli', (req, res) => json(res, 200, { ok: true, ...getCliStatus('claude') }));
route('POST', '/agent/claude/cli/install', (req, res) => {
  const r = launchTerminalCmd('安装 Claude Code CLI', 'npm install -g @anthropic-ai/claude-code');
  json(res, 200, { ...r, message: '已在终端启动 Claude Code 官方安装命令' });
});
route('POST', '/agent/claude/cli/redetect', (req, res) => json(res, 200, { ok: true, ...getCliStatus('claude') }));
route('POST', '/agent/claude/cli/select', async (req, res) => {
  const b = await body(req);
  if (b.path && fs.existsSync(b.path)) { db.cliPaths.claude = b.path; save(); }
  json(res, 200, { ok: true, ...getCliStatus('claude') });
});
route('GET', '/agent/claude/login/status', (req, res) => json(res, 200, { ok: true, ...getCliStatus('claude') }));
route('POST', '/agent/claude/login', (req, res) => {
  const st = getCliStatus('claude');
  if (!st.installed || !st.path) return json(res, 200, { ok: false, error: 'claude_cli_missing', installCmd: st.installCmd });
  const r = launchTerminalCmd('Claude Code 会员登录', `"${st.path}"`);
  json(res, 200, { ...r });
});
route('POST', '/agent/claude/login/code', (req, res) => json(res, 200, { ok: true }));
route('POST', '/agent/claude/login/cancel', (req, res) => json(res, 200, { ok: true }));
route('GET', '/agent/claude/models', (req, res) => json(res, 200, {
  ok: true,
  models: [
    { id: 'local-cli::claude', name: 'Claude Code 本机会员额度 (CLI)', default: true },
    { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6' },
    { id: 'claude-opus-4-6', name: 'Claude Opus 4.6' },
  ],
  activeId: 'local-cli::claude',
}));
route('POST', '/agent/claude/models/active', (req, res) => json(res, 200, { ok: true }));
route('POST', '/agent/claude/models/test', (req, res) => json(res, 200, { ok: true, ...getCliStatus('claude') }));
route('POST', '/agent/claude/models/delete', (req, res) => json(res, 200, { ok: true }));
route('GET', '/agent/claude/options', (req, res) => json(res, 200, { ok: true, options: { effort: ['low', 'medium', 'high'] } }));
route('POST', '/agent/claude/turn', async (req, res) => handleAgentTurn(req, res, 'claude'));
route('POST', '/agent/claude/interrupt', (req, res) => json(res, 200, { ok: true }));
route('GET', '/agent/:engine/account', (req, res, p) => {
  const eng = p.engine === 'claude' ? 'claude' : 'codex';
  json(res, 200, { ok: true, ...getCliStatus(eng) });
});

/* 其它 */
route('GET', '/agent/skill-suggestions/:id', (req, res) => json(res, 200, { ok: true }));
route('GET', '/agent/attachments/:id', (req, res) => json(res, 404, { ok: false, error: 'attachment_not_found' }));
route('POST', '/agent/local-file/reveal', (req, res) => json(res, 200, { ok: false, error: 'not_supported_in_headless' }));
route('POST', '/agent/replica-describe', async (req, res) => { const b = await body(req); json(res, 200, { ok: true, description: b.description || '' }); });
route('POST', '/agent/tail-story', async (req, res) => { const b = await body(req); json(res, 200, { ok: true, story: b.story || '' }); });

/* OpenAI / Anthropic 兼容代理 */
route('POST', '/chat/completions', async (req, res) => {
  const b = await body(req);
  try {
    const r = await fetch(`${UP.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${UP.key}` }, body: JSON.stringify(b),
    });
    json(res, r.status, await r.json());
  } catch (e) { json(res, 502, { error: String(e.message || e) }); }
});
route('POST', '/v1/messages', async (req, res) => {
  const b = await body(req);
  // Anthropic 形状 → OpenAI 形状的简易转译
  const messages = (b.messages || []).map((m) => ({ role: m.role, content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }));
  try {
    const r = await fetch(`${UP.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${UP.key}` },
      body: JSON.stringify({ model: b.model || UP.model, messages }),
    });
    const j = await r.json();
    json(res, 200, { type: 'message', role: 'assistant', content: [{ type: 'text', text: j.choices?.[0]?.message?.content || '' }] });
  } catch (e) { json(res, 502, { error: String(e.message || e) }); }
});

/* ---------------- 分发 ---------------- */
function match(method, pathname) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const rp = r.pattern.split('/');
    const pp = pathname.split('/');
    if (rp.length !== pp.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < rp.length; i++) {
      if (rp[i].startsWith(':')) params[rp[i].slice(1)] = decodeURIComponent(pp[i]);
      else if (rp[i] !== pp[i]) { ok = false; break; }
    }
    if (ok) return { handler: r.handler, params };
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (url.pathname === '/health') return json(res, 200, { ok: true, service: 'agent', tools: TOOLS.length });
  if (!authorized(req, url)) return json(res, 401, { ok: false, error: 'invalid token' });
  rememberOrigin(req);

  const m = match(req.method, url.pathname);
  if (!m) return json(res, 404, { ok: false, error: 'not_found', path: url.pathname });
  try { await m.handler(req, res, m.params); }
  catch (e) { if (!res.headersSent) json(res, 500, { ok: false, error: String(e.message || e) }); }
});

server.listen(PORT, HOST, () => {
  console.log(`[agent] http://${HOST}:${PORT}  token=${TOKEN}`);
  console.log(`[agent] tools=${TOOLS.length} upstream=${UP.baseUrl || '(未配置，使用占位回复)'}`);
});
