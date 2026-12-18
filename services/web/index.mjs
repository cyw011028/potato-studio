/**
 * Potato 统一入口网关（基于 MuseCanvas services/web 扩展）
 *  - 托管 Zaojing Studio 前端 SPA（apps/web/dist）
 *  - 反代全部 10 个内部画布/生成/合成/流水线/提示词/配音/发布/授权服务
 *  - 提供 /api/potato/services（全栈健康汇总）与 /api/potato/handoff（一键导出到麦田发布工程目录 + ffmpeg faststart）
 */
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT || process.env.WEB_PORT || 3100);
const HOST = process.env.HOST || '127.0.0.1';
const WEB_ROOT = process.env.CANVAS_APP_DIR
  ? path.join(process.env.CANVAS_APP_DIR, 'web')
  : path.resolve(__dirname, '../../apps/web/dist');
const EXPORTS_ROOT = process.env.POTATO_EXPORTS_ROOT || path.resolve(__dirname, '../../../exports');

const UPSTREAM = {
  agent: `http://127.0.0.1:${process.env.AGENT_PORT || 27371}`,
  merge: `http://127.0.0.1:${process.env.MERGE_PORT || 27372}`,
  license: `http://127.0.0.1:${process.env.MC_LICENSE_CLIENT_PORT || 27373}`,
  pipeline: `http://127.0.0.1:${process.env.PIPELINE_PORT || 27380}`,
  prompts: `http://127.0.0.1:${process.env.PROMPTS_PORT || 27381}`,
  pool: `http://127.0.0.1:${process.env.POOL_PORT || 28610}`,
  protocol: `http://127.0.0.1:${process.env.MC_PROTOCOL_PORT || 28611}`,
  publisher: `http://127.0.0.1:${process.env.PUBLISHER_PORT || 28612}`,
  tts: `http://127.0.0.1:${process.env.MC_TTS_PORT || 28613}`,
  aidBackend: `http://127.0.0.1:${process.env.AID_BACKEND_PORT || 8080}`,
  aidWeb: `http://127.0.0.1:${process.env.AID_WEB_PORT || 3200}`,
  aidAdmin: `http://127.0.0.1:${process.env.AID_ADMIN_PORT || 5173}`,
  maitian: `http://127.0.0.1:${process.env.MAITIAN_PORT || 8787}`,
};

/** 前缀 → [上游基址, 是否剥离前缀] */
const PROXY_RULES = [
  ['/local-license/', UPSTREAM.license, true],
  ['/local-license', UPSTREAM.license, true],
  ['/local-export/', UPSTREAM.merge, true],
  ['/local-export', UPSTREAM.merge, true],
  ['/components/voice/', UPSTREAM.tts, false],
  ['/components/voice', UPSTREAM.tts, false],
  ['/local-voice/', UPSTREAM.tts, true],
  ['/local-voice', UPSTREAM.tts, true],
  ['/components/moss/', UPSTREAM.tts, false],
  ['/components/moss', UPSTREAM.tts, false],
  ['/local-moss/', UPSTREAM.tts, true],
  ['/local-moss', UPSTREAM.tts, true],
  ['/publisher/', UPSTREAM.publisher, true],
  ['/pipeline/', UPSTREAM.pipeline, true],
  ['/prompts-api/', UPSTREAM.prompts, true],
  ['/pool-api/', UPSTREAM.pool, true],
  ['/protocol-api/', UPSTREAM.protocol, true],
  ['/agent-api/', UPSTREAM.agent, true],
  ['/admin', UPSTREAM.pool, false],
  ['/records', UPSTREAM.pool, false],
  ['/activity/events', UPSTREAM.protocol, false],
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { t: now, n: 0 };
  if (now - rec.t > 1000) { rec.t = now; rec.n = 0; }
  rec.n += 1;
  hits.set(ip, rec);
  return rec.n > 600;
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });
}

const OFFICIAL_POOL_BASE = process.env.OFFICIAL_MUSE_POOL_URL || 'http://127.0.0.1:18610';
const OFFICIAL_PROTOCOL_BASE = process.env.OFFICIAL_MUSE_PROTOCOL_URL || 'http://127.0.0.1:18611';
const OFFICIAL_INSTALL_JSON = process.env.OFFICIAL_MUSE_INSTALL_JSON || 'G:\\MuseCanvasData\\install.json';

let cachedOfficialKey = '';
let cachedOfficialKeyAt = 0;
function readOfficialPoolKey() {
  try {
    if (fs.existsSync(OFFICIAL_INSTALL_JSON)) {
      const k = JSON.parse(fs.readFileSync(OFFICIAL_INSTALL_JSON, 'utf8')).poolKey || '';
      if (k) return k;
    }
  } catch { /* ignore */ }
  return cachedOfficialKey;
}
async function resolveOfficialPoolKey() {
  const fromFile = readOfficialPoolKey();
  if (fromFile && Date.now() - cachedOfficialKeyAt < 60000) return fromFile;
  try {
    const r = await fetch(`${OFFICIAL_POOL_BASE}/admin/local-key`, { signal: AbortSignal.timeout(700) });
    if (r.ok) {
      const j = await r.json();
      const k = j?.key || j?.api_key || '';
      if (k) {
        cachedOfficialKey = k;
        cachedOfficialKeyAt = Date.now();
        return k;
      }
    }
  } catch { /* ignore */ }
  return fromFile || cachedOfficialKey;
}
function checkTcpPort(port, timeoutMs = 220) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let done = false;
    const finish = (open) => { if (!done) { done = true; try { sock.destroy(); } catch {} resolve(open); } };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    sock.connect(port, '127.0.0.1');
  });
}

function proxy(req, res, base, stripPrefix, extraHeaders = {}) {
  const incoming = stripPrefix ? (req.url.replace(stripPrefix, '/') || '/') : req.url;
  const target = new URL(incoming, base);
  const headers = { ...req.headers, ...extraHeaders, host: target.host };
  delete headers['accept-encoding'];
  const up = http.request(
    { hostname: target.hostname, port: target.port, path: target.pathname + target.search, method: req.method, headers },
    (r) => {
      res.writeHead(r.statusCode || 502, r.headers);
      r.pipe(res);
    }
  );
  up.on('error', (e) => sendJson(res, 502, { error: 'upstream_unreachable', service: base, detail: e.message }));
  req.pipe(up);
}

async function probe(name, url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return { name, url, ok: r.status < 500, status: r.status };
  } catch (e) {
    return { name, url, ok: false, error: e.message };
  }
}

function runFfmpegFaststart(inputPath, outputPath) {
  return new Promise((resolve) => {
    execFile('ffmpeg', ['-y', '-i', inputPath, '-c', 'copy', '-movflags', '+faststart', outputPath], { timeout: 120000 }, (err) => {
      if (err) {
        fs.copyFileSync(inputPath, outputPath);
        resolve({ faststart: false, note: err.message });
      } else {
        resolve({ faststart: true });
      }
    });
  });
}

function sanitizeSeg(s, fallback) {
  const clean = String(s || '').replace(/[<>:"/\\|?*]+/g, '_').trim();
  return clean || fallback;
}

async function handleHandoff(req, res) {
  const b = await readJsonBody(req);
  const series = sanitizeSeg(b.series, 'Potato漫剧');
  const epName = sanitizeSeg(b.episode, `EP${String(Date.now()).slice(-4)}`);
  const epDir = path.join(EXPORTS_ROOT, series, epName);
  const coverDir = path.join(epDir, '封面');
  fs.mkdirSync(coverDir, { recursive: true });

  const warnings = [];
  let videoCopied = false;
  let faststart = false;
  const outVideo = path.join(epDir, '成片.mp4');
  if (b.videoPath && fs.existsSync(b.videoPath)) {
    const r = await runFfmpegFaststart(b.videoPath, outVideo);
    videoCopied = true;
    faststart = r.faststart;
    if (!r.faststart) warnings.push(`FFmpeg faststart 回退为直接复制：${r.note}`);
  } else if (b.videoPath) {
    warnings.push(`未找到源视频文件：${b.videoPath}（请手动放入成片.mp4）`);
  }

  const covers = {};
  if (b.cover3x4Path && fs.existsSync(b.cover3x4Path)) {
    fs.copyFileSync(b.cover3x4Path, path.join(coverDir, 'cover-3x4.png'));
    covers['3x4'] = '封面/cover-3x4.png';
  }
  if (b.cover4x3Path && fs.existsSync(b.cover4x3Path)) {
    fs.copyFileSync(b.cover4x3Path, path.join(coverDir, 'cover-4x3.png'));
    covers['4x3'] = '封面/cover-4x3.png';
  }

  const parseTopics = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).replace(/^#/, '').trim()).filter(Boolean)
      : String(v || '').split(/[\s,，#]+/).map((x) => x.trim()).filter(Boolean);

  const platforms = {};
  if (b.douyin !== false) {
    platforms.douyin = {
      covers: Object.keys(covers).length ? Object.keys(covers) : ['3x4'],
      title: String(b.douyinTitle || b.title || `${series} ${epName}`),
      body: String(b.douyinBody || b.body || ''),
      topics: parseTopics(b.douyinTopics || b.topics),
    };
  }
  if (b.xhs !== false) {
    platforms.xhs = {
      covers: covers['3x4'] ? ['3x4'] : (Object.keys(covers).slice(0, 1)),
      title: String(b.xhsTitle || b.title || `${series} ${epName}`).slice(0, 20),
      body: String(b.xhsBody || b.body || ''),
      topics: parseTopics(b.xhsTopics || b.topics),
    };
  }
  if (b.bilibili) {
    platforms.bilibili = {
      covers: covers['4x3'] ? ['4x3'] : Object.keys(covers).slice(0, 1),
      title: String(b.bilibiliTitle || b.title || `${series} ${epName}`).slice(0, 80),
      desc: String(b.bilibiliDesc || b.body || ''),
      tags: parseTopics(b.bilibiliTags || b.topics).slice(0, 10),
    };
  }

  const manifest = {
    version: 1,
    id: `${series}-${epName}`.toLowerCase(),
    episode: Number(b.episodeNum || 1),
    name: String(b.title || `${series} ${epName}`),
    video: '成片.mp4',
    covers,
    platforms,
    createdBy: 'Potato Workbench',
    createdAt: new Date().toISOString(),
  };

  const pubPath = path.join(epDir, 'publish.json');
  fs.writeFileSync(pubPath, JSON.stringify(manifest, null, 2), 'utf8');
  return sendJson(res, 200, {
    ok: true,
    episodeDir: epDir,
    publishJson: pubPath,
    videoCopied,
    faststart,
    warnings,
    manifest,
  });
}

const STATIC_GZIP_CACHE = new Map();
const GZIP_EXTS = new Set(['.js', '.css', '.svg', '.json', '.html', '.txt']);
let SERVICES_CACHE = { at: 0, payload: null };

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (!path.extname(rel)) rel = '/index.html';
  const file = path.join(WEB_ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(WEB_ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const index = path.join(WEB_ROOT, 'index.html');
    if (fs.existsSync(index)) {
      const buf = fs.readFileSync(index);
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Length': buf.length, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
      res.end(buf);
      return;
    }
    return sendJson(res, 404, { error: 'not found' });
  }
  const ext = path.extname(file).toLowerCase();
  const st = fs.statSync(file);
  const isImmutable = rel.startsWith('/assets/') || rel.startsWith('/model-logos/') || rel.startsWith('/ecommerce/') || rel.startsWith('/showcase/');
  const cacheCtl = ext === '.html' ? 'no-store' : isImmutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
  const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
  if (acceptsGzip && GZIP_EXTS.has(ext) && st.size >= 1024 && st.size <= 4 * 1024 * 1024) {
    const cKey = `${file}:${st.mtimeMs}:${st.size}`;
    let gz = STATIC_GZIP_CACHE.get(cKey);
    if (!gz) {
      gz = zlib.gzipSync(fs.readFileSync(file), { level: 6 });
      if (STATIC_GZIP_CACHE.size > 160) STATIC_GZIP_CACHE.clear();
      STATIC_GZIP_CACHE.set(cKey, gz);
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Encoding': 'gzip',
      'Content-Length': gz.length,
      'Vary': 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': cacheCtl,
    });
    res.end(gz);
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': st.size,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': cacheCtl,
  });
  fs.createReadStream(file).pipe(res);
}

const IMG_INFLIGHT = new Map();
const IMG_FAILED_UNTIL = new Map();
const FOREIGN_IMG_HOST = /(twimg\.com|github|githubusercontent\.com|cloudfront\.net|discordapp|imgur\.com|googleusercontent\.com|amazonaws\.com|replicate\.delivery|huggingface\.co|medium\.com|redd\.it|youmind\.|jsdelivr\.net|cloudflare)/i;
const DOUBAO_FILE = path.resolve(__dirname, '../../data/pool/data/doubao-accounts-50.json');
const DOUBAO_PROFILES_DIR = path.resolve(__dirname, '../../data/pool/doubao-profiles');
const POTATO_ICO_PATH = path.resolve(__dirname, '../../../branding/potato-desktop.ico');

const USAGE_LOG_FILE = path.resolve(__dirname, '../../data/usage-log.json');
function appendUsageLog(entry) {
  try {
    fs.mkdirSync(path.dirname(USAGE_LOG_FILE), { recursive: true });
    let arr = [];
    if (fs.existsSync(USAGE_LOG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USAGE_LOG_FILE, 'utf8'));
      if (Array.isArray(parsed)) arr = parsed;
    }
    arr.unshift({ ts: new Date().toLocaleString('zh-CN', { hour12: false }), ...entry });
    fs.writeFileSync(USAGE_LOG_FILE, JSON.stringify(arr.slice(0, 300), null, 2), 'utf8');
  } catch {}
}

function loadDoubao50() {
  try {
    if (fs.existsSync(DOUBAO_FILE)) {
      const arr = JSON.parse(fs.readFileSync(DOUBAO_FILE, 'utf8'));
      if (Array.isArray(arr)) return arr;
    }
  } catch {}
  return [];
}
function saveDoubao50(arr) {
  fs.mkdirSync(path.dirname(DOUBAO_FILE), { recursive: true });
  fs.writeFileSync(DOUBAO_FILE, JSON.stringify(arr.slice(0, 50), null, 2), 'utf8');
}
function applyIconToNewChromeWin(titleHint = '豆包') {
  if (process.platform !== 'win32' || !fs.existsSync(POTATO_ICO_PATH)) return;
  const ico = POTATO_ICO_PATH.replace(/'/g, "''");
  const hint = String(titleHint || '').replace(/'/g, "''");
  const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class WinIconSetter {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr LoadImage(IntPtr h, string name, uint type, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  public static void Apply(string ico, string hint) {
    IntPtr hSm = LoadImage(IntPtr.Zero, ico, 1, 16, 16, 0x10);
    IntPtr hLg = LoadImage(IntPtr.Zero, ico, 1, 32, 32, 0x10);
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      var cls = new StringBuilder(64); GetClassName(h, cls, 64);
      if (cls.ToString() != "Chrome_WidgetWin_1") return true;
      var txt = new StringBuilder(256); GetWindowText(h, txt, 256);
      string t = txt.ToString();
      if (string.IsNullOrEmpty(hint) || t.IndexOf(hint, StringComparison.OrdinalIgnoreCase) >= 0 || t.IndexOf("doubao", StringComparison.OrdinalIgnoreCase) >= 0) {
        if (hSm != IntPtr.Zero) SendMessage(h, 0x80, (IntPtr)0, hSm);
        if (hLg != IntPtr.Zero) SendMessage(h, 0x80, (IntPtr)1, hLg);
      }
      return true;
    }, IntPtr.Zero);
  }
}
"@
Start-Sleep -Milliseconds 1800
[WinIconSetter]::Apply('${ico}', '${hint}')
Start-Sleep -Milliseconds 2200
[WinIconSetter]::Apply('${ico}', '${hint}')
`;
  try {
    spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}

const server = http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress || 'local';
  if (rateLimited(ip)) return sendJson(res, 429, { error: 'too_many_requests' });
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,x-publisher-key',
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  if (p === '/health' || p === '/v1/health') {
    return sendJson(res, 200, { ok: true, brand: 'Potato', service: 'web', version: '1.0.0-potato', uptime: process.uptime() });
  }
  if (p === '/__muse-loopback') {
    return sendJson(res, 200, { ok: true, brand: 'Potato', loopback: true });
  }
  if (p === '/api/potato/services') {
    if (SERVICES_CACHE.payload && Date.now() - SERVICES_CACHE.at < 3500) {
      return sendJson(res, 200, SERVICES_CACHE.payload);
    }
    const checks = await Promise.all([
      probe('Potato 网关 (web)', `http://127.0.0.1:${PORT}/health`),
      probe('画布 Agent (35工具)', `${UPSTREAM.agent}/health`),
      probe('FFmpeg 合成 (merge)', `${UPSTREAM.merge}/health`),
      probe('授权服务 (license)', `${UPSTREAM.license}/health`),
      probe('自动流水线 (pipeline)', `${UPSTREAM.pipeline}/health`),
      probe('1747 提示词库 (prompts)', `${UPSTREAM.prompts}/health`),
      probe('Zaojing Studio 生成池 (pool)', `${UPSTREAM.pool}/health`),
      probe('协议池 (protocol)', `${UPSTREAM.protocol}/health`),
      probe('多平台发布器 (publisher)', `${UPSTREAM.publisher}/health`),
      probe('本机配音 (tts)', `${UPSTREAM.tts}/v1/voice/status`),
    ]);
    const payload = { ok: true, brand: 'Potato', exportsRoot: EXPORTS_ROOT, services: checks };
    SERVICES_CACHE = { at: Date.now(), payload };
    return sendJson(res, 200, payload);
  }
  if (p === '/api/potato/handoff' && req.method === 'POST') {
    return handleHandoff(req, res);
  }
  if (p === '/api/potato/pool-network') {
    const netFile = path.resolve(__dirname, '../../data/pool/data/muse-network.json');
    fs.mkdirSync(path.dirname(netFile), { recursive: true });
    if (req.method === 'GET') {
      const data = fs.existsSync(netFile) ? JSON.parse(fs.readFileSync(netFile, 'utf8')) : { proxy_url: '', cn_policy: 'warn' };
      return sendJson(res, 200, { ok: true, network: data });
    }
    if (req.method === 'POST') {
      const b = await readJsonBody(req);
      const data = { proxy_url: String(b.proxy_url || '').trim(), cn_policy: String(b.cn_policy || 'warn') };
      fs.writeFileSync(netFile, JSON.stringify(data, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, network: data });
    }
  }
  if (p === '/api/potato/connectors') {
    const cfgFile = path.resolve(__dirname, '../../../config/connectors.json');
    fs.mkdirSync(path.dirname(cfgFile), { recursive: true });
    const defaults = {
      comfyui: { url: 'http://127.0.0.1:8000', apiKey: '', workflow: 'default', enabled: true },
      tela: { baseUrl: 'https://telawiki.com/api', apiKey: '', model: 'tela-video', capability: 'video', enabled: true },
      gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: '', model: 'gemini-2.5-flash-image', profileDir: './data/gemini-chrome-profile', enabled: true },
      antigravity: { baseUrl: 'http://127.0.0.1:8045/v1', apiKey: '', model: 'gemini-2.5-pro', mcpToolsUrl: 'http://127.0.0.1:3100/agent-api/api/tools?token=potato-agent-local-token', enabled: true },
      deepseek_harness: { harnessUrl: 'http://127.0.0.1:9230', baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', enabled: true },
      chatgpt: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-5', imageModel: 'gpt-image-2', videoModel: 'sora-2', profileDir: './data/chatgpt-chrome-profile', enabled: true },
    };
    const loadCfg = () => {
      try {
        const saved = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {};
        // 自动修正早期失效默认地址（如 dead api.tela.ai -> telawiki.com/api）
        if (saved.tela && saved.tela.baseUrl === 'https://api.tela.ai/v1') saved.tela.baseUrl = defaults.tela.baseUrl;
        if (saved.gemini && saved.gemini.baseUrl === 'https://generativelanguage.googleapis.com') saved.gemini.baseUrl = defaults.gemini.baseUrl;
        return {
          comfyui: { ...defaults.comfyui, ...(saved.comfyui || {}) },
          tela: { ...defaults.tela, ...(saved.tela || {}) },
          gemini: { ...defaults.gemini, ...(saved.gemini || {}) },
          antigravity: { ...defaults.antigravity, ...(saved.antigravity || {}) },
          deepseek_harness: { ...defaults.deepseek_harness, ...(saved.deepseek_harness || {}) },
          chatgpt: { ...defaults.chatgpt, ...(saved.chatgpt || {}) },
        };
      } catch { return defaults; }
    };
    const probeLocalPort = (port) => new Promise((resolve) => {
      const sock = net.createConnection({ host: '127.0.0.1', port, timeout: 450 });
      sock.on('connect', () => { sock.destroy(); resolve(true); });
      sock.on('timeout', () => { sock.destroy(); resolve(false); });
      sock.on('error', () => { sock.destroy(); resolve(false); });
    });
    if (req.method === 'GET') {
      const cfg = loadCfg();
      const geminiProfileExists = fs.existsSync(path.join(cfg.gemini.profileDir, 'Default'));
      const chatgptProfileExists = fs.existsSync(path.join(cfg.chatgpt.profileDir, 'Default'));
      const [comfy8000, comfy8188, ds9230, agy8045] = await Promise.all([
        probeLocalPort(8000), probeLocalPort(8188), probeLocalPort(9230), probeLocalPort(8045),
      ]);
      const detected = {
        comfyDesktopPath: [path.join(process.env.LOCALAPPDATA || '', 'Programs\\ComfyUI\\ComfyUI.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs\\Comfy Desktop\\Comfy Desktop.exe')].find((x) => x && fs.existsSync(x)) || '',
        comfyRunningPort: comfy8000 ? 8000 : comfy8188 ? 8188 : 0,
        deepseekHarnessPath: [path.join(process.env.LOCALAPPDATA || '', 'Programs\\DeepSeek Harness\\DeepSeek Harness.exe')].find((x) => x && fs.existsSync(x)) || '',
        deepseekHarnessRunning: ds9230,
        geminiAppPath: [path.join(process.env.LOCALAPPDATA || '', 'google\\Gemini\\Gemini.exe')].find((x) => x && fs.existsSync(x)) || '',
        antigravityAppPath: [path.join(process.env.LOCALAPPDATA || '', 'Programs\\Antigravity\\Antigravity.exe')].find((x) => x && fs.existsSync(x)) || '',
        antigravityProxyRunning: agy8045,
        chatgptAppAvailable: true,
      };
      return sendJson(res, 200, { ok: true, connectors: cfg, geminiProfileExists, chatgptProfileExists, detected });
    }
    if (req.method === 'POST') {
      const b = await readJsonBody(req);
      const cur = loadCfg();
      for (const k of ['comfyui', 'tela', 'gemini', 'antigravity', 'deepseek_harness', 'chatgpt']) {
        if (b[k] && typeof b[k] === 'object') cur[k] = { ...cur[k], ...b[k] };
      }
      fs.writeFileSync(cfgFile, JSON.stringify(cur, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, connectors: cur });
    }
  }
  if (p === '/api/potato/connectors/test' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const kind = String(b.kind || '');
    const getConfiguredProxy = () => {
      try {
        const nf = path.resolve(__dirname, '../../data/pool/data/muse-network.json');
        if (fs.existsSync(nf)) {
          const j = JSON.parse(fs.readFileSync(nf, 'utf8'));
          if (j.proxy_url) return String(j.proxy_url).trim();
        }
      } catch {}
      return 'http://127.0.0.1:7897';
    };
    const isLocalOrCn = (u) => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(u) || /\.(cn|aliyuncs\.com|volces\.com|deepseek\.com|moonshot\.cn|bigmodel\.cn|siliconflow\.cn|klingai\.com|vidu\.cn|minimax\.cn|tencent\.com)(\/|$|:)/i.test(u);
    const smartGet = (targetUrl, headers = {}, timeoutSec = 9) => new Promise((resolve) => {
      const useProxy = !isLocalOrCn(targetUrl) ? getConfiguredProxy() : '';
      const args = ['-sS', '-L', '-m', String(timeoutSec), '-w', '\n__POTATO_HTTP__:%{http_code}'];
      if (useProxy) args.push('-x', useProxy);
      for (const [hk, hv] of Object.entries(headers || {})) {
        if (hv) args.push('-H', `${hk}: ${hv}`);
      }
      args.push(targetUrl);
      const child = spawn('curl.exe', args, { windowsHide: true });
      let out = ''; let err = '';
      child.stdout.on('data', (d) => { out += d.toString('utf8'); });
      child.stderr.on('data', (d) => { err += d.toString('utf8'); });
      child.on('close', (code) => {
        const m = out.match(/\n__POTATO_HTTP__:(\d+)\s*$/);
        const status = m ? Number(m[1]) : 0;
        const bodyText = m ? out.slice(0, m.index) : out;
        resolve({ status, ok: status >= 200 && status < 300, body: bodyText, error: err.trim(), viaProxy: useProxy });
      });
      child.on('error', (e) => resolve({ status: 0, ok: false, body: '', error: e.message, viaProxy: useProxy }));
    });
    try {
      if (kind === 'comfyui') {
        const userUrl = String(b.url || 'http://127.0.0.1:8000').replace(/\/$/, '');
        const candidates = Array.from(new Set([userUrl, 'http://127.0.0.1:8000', 'http://127.0.0.1:8188']));
        for (const base of candidates) {
          const r = await smartGet(`${base}/system_stats`, {}, 3);
          if (r.ok) {
            let stats = {}; try { stats = JSON.parse(r.body); } catch {}
            let checkpoints = [];
            try {
              const oi = await smartGet(`${base}/object_info/CheckpointLoaderSimple`, {}, 4);
              const oij = JSON.parse(oi.body || '{}');
              checkpoints = oij?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] || [];
            } catch {}
            return sendJson(res, 200, { ok: true, activeUrl: base, message: `ComfyUI 已连通（${base}，发现 ${checkpoints.length} 个模型）`, stats, checkpointsCount: checkpoints.length, checkpoints: checkpoints.slice(0, 20) });
          }
        }
        const hasDesktop = [path.join(process.env.LOCALAPPDATA || '', 'Programs\\ComfyUI\\ComfyUI.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs\\Comfy Desktop\\Comfy Desktop.exe')].some((x) => x && fs.existsSync(x));
        return sendJson(res, 200, {
          ok: false,
          message: hasDesktop
            ? 'ComfyUI Desktop 当前未启动（点「一键启动 ComfyUI」即可自动拉起并监听 :8000）'
            : '未检测到本地 ComfyUI 服务（请先启动 ComfyUI，默认监听 8000 或 8188 端口）',
        });
      }
      if (kind === 'deepseek_harness') {
        const harnessUrl = String(b.harnessUrl || 'http://127.0.0.1:9230').replace(/\/$/, '');
        const hRes = await smartGet(`${harnessUrl}/json/version`, {}, 3);
        const harnessAlive = hRes.status > 0;
        const apiBase = String(b.baseUrl || 'https://api.deepseek.com/v1').replace(/\/$/, '');
        const apiKey = String(b.apiKey || '').trim();
        const aRes = await smartGet(`${apiBase}/models`, apiKey ? { Authorization: `Bearer ${apiKey}` } : {}, 8);
        const apiReachable = aRes.ok || aRes.status === 401;
        let modelCnt = 0;
        try { modelCnt = (JSON.parse(aRes.body)?.data || []).length; } catch {}
        const hMsg = harnessAlive ? '本地 DeepSeek Harness (:9230) 运行中 ✓' : '本地 DeepSeek Harness 未启动（可点一键启动）';
        const aMsg = aRes.ok
          ? `DeepSeek API 已鉴权连通（${modelCnt} 个模型可用）`
          : apiReachable
            ? `DeepSeek 官方端点 (${apiBase}) 网络直连畅通（HTTP 401，填入 API Key 即可调用）`
            : `DeepSeek API 探测异常（${aRes.error || 'HTTP ' + aRes.status}）`;
        return sendJson(res, 200, { ok: harnessAlive || aRes.ok || apiReachable, harnessAlive, apiOk: aRes.ok, message: `${hMsg} ｜ ${aMsg}` });
      }
      if (kind === 'chatgpt') {
        const base = String(b.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
        const key = String(b.apiKey || '').trim();
        const r = await smartGet(`${base}/models`, key ? { Authorization: `Bearer ${key}` } : {}, 10);
        let cnt = 0; try { cnt = (JSON.parse(r.body)?.data || []).length; } catch {}
        if (r.ok) return sendJson(res, 200, { ok: true, status: r.status, message: `ChatGPT / OpenAI API 已连通（${cnt} 个模型，含 GPT-5 / GPT Image / Sora${r.viaProxy ? `，已走代理 ${r.viaProxy}` : ''}）` });
        if (r.status === 401 || r.status === 403) return sendJson(res, 200, { ok: true, status: r.status, message: `OpenAI 接口地址网络已通（HTTP ${r.status}${r.viaProxy ? `，经代理 ${r.viaProxy}` : ''}），填入有效 sk- API Key 即可调用，或直接点上方打开 ChatGPT 客户端 / 网页登录` });
        return sendJson(res, 200, { ok: false, status: r.status, message: `连接失败（HTTP ${r.status}）：${r.error || r.body.slice(0, 120)}` });
      }
      if (kind === 'antigravity') {
        const mcpRes = await smartGet('http://127.0.0.1:3100/agent-api/api/tools?token=potato-agent-local-token', {}, 4);
        let toolCnt = 0; try { toolCnt = (JSON.parse(mcpRes.body)?.tools || []).length; } catch {}
        const base = String(b.baseUrl || 'http://127.0.0.1:8045/v1').replace(/\/$/, '');
        const headers = b.apiKey ? { Authorization: `Bearer ${b.apiKey}` } : {};
        const gwRes = await smartGet(`${base}/models`, headers, 4);
        const mcpMsg = mcpRes.ok ? `Zaojing Studio 35 MCP 画布工具在线（${toolCnt} 个工具已就绪）` : 'MCP 服务异常';
        const gwMsg = gwRes.ok
          ? `兼容网关 (${base}) 已连通 ✓`
          : `外部代理 ${base} 未启动（可点「启动 Antigravity」或将地址改为 http://127.0.0.1:3100/pool-api/v1 直连本机池）`;
        return sendJson(res, 200, { ok: mcpRes.ok, gatewayOk: gwRes.ok, message: `${mcpMsg} ｜ ${gwMsg}` });
      }
      if (kind === 'tela') {
        const base = String(b.baseUrl || 'https://telawiki.com/api').replace(/\/$/, '');
        const key = String(b.apiKey || '').trim();
        const probeUrl = base.endsWith('/models') ? base : `${base}/v1/models`;
        const headers = key ? { Authorization: `Bearer ${key}` } : {};
        let r = await smartGet(base.includes('/v1') ? `${base}/models` : probeUrl, headers, 10);
        if (r.status === 404 && !base.endsWith('/models')) r = await smartGet(base, headers, 8);
        let cnt = 0; try { cnt = (JSON.parse(r.body)?.data || []).length; } catch {}
        if (r.ok) return sendJson(res, 200, { ok: true, status: r.status, message: `接口已连通（HTTP ${r.status}${cnt ? `，可用模型 ${cnt} 个` : ''}${r.viaProxy ? `，代理 ${r.viaProxy}` : ''}）` });
        if (r.status === 401 || r.status === 403) return sendJson(res, 200, { ok: true, status: r.status, message: `Tela 接口网络已连通（HTTP ${r.status}${r.viaProxy ? `，经代理 ${r.viaProxy}` : ''}），填入 API Key 即可正式鉴权调用；或点「改用本机免费池」零 Key 直通` });
        return sendJson(res, 200, { ok: false, status: r.status, message: `连接异常（HTTP ${r.status}）：${r.error || r.body.slice(0, 120)}` });
      }
      if (kind === 'gemini') {
        const rawBase = String(b.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
        const base = rawBase.endsWith('/v1beta') ? rawBase : `${rawBase}/v1beta`;
        const key = String(b.apiKey || '').trim();
        const url = key ? `${base}/models?key=${encodeURIComponent(key)}` : `${base}/models`;
        const r = await smartGet(url, {}, 10);
        let cnt = 0; try { cnt = (JSON.parse(r.body)?.models || []).length; } catch {}
        if (r.ok) return sendJson(res, 200, { ok: true, status: r.status, message: `Gemini API 已连通（可用模型 ${cnt} 个，含 Nano Banana / Veo / Gemini 2.5${r.viaProxy ? `，经代理 ${r.viaProxy}` : ''}）` });
        if (!key && (r.status === 400 || r.status === 401 || r.status === 403)) {
          return sendJson(res, 200, { ok: true, status: r.status, message: `Google Gemini 端点网络畅通（HTTP ${r.status}${r.viaProxy ? `，经代理 ${r.viaProxy}` : ''}），填入 AIza API Key 或点「打开 Chrome 登录 Gemini」即可使用` });
        }
        return sendJson(res, 200, { ok: false, status: r.status, message: `HTTP ${r.status}: ${(r.body || r.error).slice(0, 140)}` });
      }
      return sendJson(res, 400, { ok: false, message: `未知连接器类型: ${kind}` });
    } catch (e) {
      return sendJson(res, 200, { ok: false, message: `连接失败：${e.message}` });
    }
  }

  // ==================== DeepSeek 对话总控画布编排引擎（支持 Harness :9230 / DeepSeek V3&R1 / 本机 Muse Spark 自动回退） ====================
  if (p === '/api/potato/chat/deepseek-orchestrate' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const userPrompt = String(b.prompt || '').trim();
    if (!userPrompt) return sendJson(res, 400, { ok: false, error: '请输入创作指令' });
    const engine = String(b.engine || 'deepseek-v4.1-flash');
    const rawEffort = String(b.reasoningEffort || 'high').toLowerCase();
    const reasoningEffort = ['off', 'low', 'high', 'max'].includes(rawEffort) ? rawEffort : 'high';
    const EFFORT_LABELS = { off: 'Off', low: 'Low', high: 'High', max: 'Max' };
    const effortLabel = EFFORT_LABELS[reasoningEffort] || 'High';
    const wfMode = String(b.workflowMode || 'auto');
    const ratio = String(b.ratio || '9:16');
    const seconds = Math.max(3, Math.min(10, Number(b.seconds || 5)));
    const existingCount = Number(b.existingCount || 0);

    // 读取已保存的 DeepSeek Harness / API 配置
    let savedCfg = {};
    try {
      const cfgFile = path.resolve(__dirname, '../../data/connectors.json');
      if (fs.existsSync(cfgFile)) savedCfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'))?.deepseek_harness || {};
    } catch {}
    const userKey = String(b.apiKey || savedCfg.apiKey || '').trim();
    const harnessBase = String(b.baseUrl || savedCfg.baseUrl || 'http://127.0.0.1:9230/v1').replace(/\/$/, '');

    // 自动识别意图（生图 / 视频 / 漫剧 / 电商）
    const inferredMode = wfMode !== 'auto'
      ? wfMode
      : (/漫剧|短剧|剧本|分镜|反转|配音|角色/.test(userPrompt)
          ? 'drama'
          : (/视频|动画|运镜|宣传片|大片|tvc|vlog|mv/i.test(userPrompt)
              ? 'video'
              : (/电商|主图|套图|商拍|详情页|商品/.test(userPrompt) ? 'ecommerce' : 'image')));

    const sysPrompt = [
      '你是 Zaojing Studio（开源借鉴 Toonflow / Loomic / wind-comic 架构）的 DeepSeek 画布总控导演 Agent。',
      '你的任务是把用户的一句话创作需求，编排成一个可直接在无限画布上自动执行的 DAG 节点图 JSON。',
      '严格只输出一个合法 JSON 对象，不要输出任何额外说明或 Markdown 围栏以外的文字。JSON 结构如下：',
      '{',
      '  "canvasTitle": "简洁中文画布标题（<=16字）",',
      '  "workflowType": "image | video | drama | ecommerce",',
      '  "summary": "用1-2句大白话说明自动编排了哪些节点和连线逻辑",',
      '  "script": "若是漫剧/视频则写完整分镜台词脚本，否则写简短视觉创意说明",',
      '  "nodes": [',
      '    { "key": "n1", "type": "text|image|video|audio", "title": "节点名", "prompt": "可直接喂给生图/生视频/TTS的精细提示词或台词", "ratio": "9:16|1:1|16:9", "seconds": 5, "voice": "zh-CN-XiaoyiNeural" }',
      '  ],',
      '  "connections": [ { "fromKey": "n1", "toKey": "n2" } ]',
      '}',
      '编排规则：',
      '1. image/ecommerce 模式：1 个 text 创意简报节点 + 2 个 image 生图节点（不同视角/卖点），text 分别连向 2 个 image。',
      '2. video 模式：1 个 text 分镜脚本节点 -> 1 个 image 电影首帧关键帧节点 -> 1 个 video 图生视频节点 + 1 个 audio 旁白配音节点。',
      '3. drama 漫剧模式：1 个 text 剧本与角色连戏锁节点 -> 2 个 image 关键镜分镜图节点 -> 1 个 video 漫剧动态镜节点 + 1 个 audio 情绪角色配音节点（台词生动有戏剧冲突）。',
      '4. image/video 的 prompt 必须是高质量画面描述（构图、光线、主体一致性、风格、无文字无水印），audio 的 prompt 必须是纯中文自然口播台词（20-45字）。',
    ].join('\n');

    const userMsg = `目标模式：${inferredMode}；画幅：${ratio}；视频单镜时长：${seconds}秒。\n用户需求：${userPrompt}`;

    const callChat = async (endpointUrl, modelName, key, timeoutMs = 28000) => {
      const hdrs = { 'Content-Type': 'application/json' };
      if (key) hdrs.Authorization = `Bearer ${key}`;
      const basePayload = {
        model: modelName,
        messages: [{ role: 'user', content: `${sysPrompt}\n\n---\n${userMsg}` }],
        temperature: reasoningEffort === 'off' ? 0.5 : 0.35,
        stream: false,
      };
      const effortPayload = reasoningEffort === 'off'
        ? { ...basePayload, thinking: { type: 'disabled' } }
        : {
            ...basePayload,
            reasoning_effort: reasoningEffort,
            thinking: { type: 'enabled', budget_tokens: reasoningEffort === 'max' ? 24576 : reasoningEffort === 'high' ? 8192 : 2048 },
          };
      const doReq = async (payloadObj) => {
        const r = await fetch(endpointUrl, {
          method: 'POST',
          headers: hdrs,
          body: JSON.stringify(payloadObj),
          signal: AbortSignal.timeout(timeoutMs),
        });
        const txt = await r.text();
        return { ok: r.ok, status: r.status, txt };
      };
      let resObj = await doReq(effortPayload);
      if (!resObj.ok && resObj.status === 400) {
        resObj = await doReq(basePayload);
      }
      if (!resObj.ok) throw new Error(`HTTP ${resObj.status}: ${resObj.txt.slice(0, 140)}`);
      const j = JSON.parse(resObj.txt);
      const content = j?.choices?.[0]?.message?.content || j?.reply || '';
      if (!content.trim()) throw new Error('模型返回为空');
      return content;
    };

    const attempts = [];
    if (b.customChannel && b.customChannel.baseUrl) {
      const cb = String(b.customChannel.baseUrl).replace(/\/$/, '');
      attempts.push({
        name: String(b.customChannel.name || '自定义模型接口'),
        model: String(b.customChannel.model || 'default-model'),
        url: cb.endsWith('/chat/completions') ? cb : `${cb}/chat/completions`,
        key: String(b.customChannel.apiKey || ''),
        timeout: 32000,
      });
    }
    if (engine === 'deepseek-v4.1-flash' || engine === 'deepseek-v4.1') {
      const label = engine === 'deepseek-v4.1-flash' ? `DeepSeek-V4.1-Flash (${effortLabel})` : `DeepSeek-V4.1 (${effortLabel})`;
      if (userKey) attempts.push({ name: label, model: engine, url: 'https://api.deepseek.com/v1/chat/completions', key: userKey, timeout: 45000 });
      attempts.push({ name: `DeepSeek Harness · ${label}`, model: engine, url: `${harnessBase}/chat/completions`, key: userKey || 'local-harness', timeout: 8000 });
      attempts.push({ name: `本机 Muse Spark（${label} 回退）`, model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 45000 });
    } else if (engine === 'deepseek-harness') {
      attempts.push({ name: `DeepSeek Harness (${effortLabel})`, model: 'deepseek-chat', url: `${harnessBase}/chat/completions`, key: userKey || 'local-harness', timeout: 10000 });
      if (userKey) attempts.push({ name: `DeepSeek V3 Official (${effortLabel})`, model: 'deepseek-chat', url: 'https://api.deepseek.com/v1/chat/completions', key: userKey, timeout: 35000 });
      attempts.push({ name: '本机 Muse Spark（免 Key 回退）', model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 45000 });
    } else if (engine === 'deepseek-reasoner' || engine === 'deepseek-chat') {
      if (userKey) attempts.push({ name: `${engine === 'deepseek-reasoner' ? 'DeepSeek R1' : 'DeepSeek V3'} (${effortLabel})`, model: engine, url: 'https://api.deepseek.com/v1/chat/completions', key: userKey, timeout: 45000 });
      attempts.push({ name: `DeepSeek Harness (${effortLabel})`, model: 'deepseek-chat', url: `${harnessBase}/chat/completions`, key: userKey || 'local-harness', timeout: 10000 });
      attempts.push({ name: '本机 Muse Spark（免 Key 回退）', model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 45000 });
    } else {
      attempts.push({ name: `本机 Muse Spark (${effortLabel})`, model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 45000 });
    }

    let rawReply = '';
    let usedProvider = '';
    let usedModel = '';
    const errors = [];
    for (const a of attempts) {
      try {
        rawReply = await callChat(a.url, a.model, a.key, a.timeout);
        usedProvider = a.name;
        usedModel = a.model;
        break;
      } catch (e) {
        errors.push(`${a.name}: ${e.message}`);
      }
    }

    // 解析 LLM 返回 JSON；若格式不严或全部上游忙，则保底生成结构化 DAG 模板
    let parsed = null;
    if (rawReply) {
      const fenced = rawReply.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidate = fenced ? fenced[1].trim() : rawReply.trim();
      const firstBrace = candidate.indexOf('{');
      const lastBrace = candidate.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try { parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)); } catch {}
      }
    }

    if (!parsed || !Array.isArray(parsed.nodes) || !parsed.nodes.length) {
      if (!usedProvider) usedProvider = '本地智能导演模板';
      if (!usedModel) usedModel = engine;
      const baseTitle = userPrompt.slice(0, 14);
      if (inferredMode === 'drama') {
        parsed = {
          canvasTitle: `漫剧·${baseTitle}`,
          workflowType: 'drama',
          summary: `已自动编排 5 节点漫剧画布：剧本与角色连戏锁 → 2 镜关键帧生图 → 动态视频镜头 → 情绪角色配音。`,
          script: `镜1（开场冲突）：${userPrompt}\n镜2（情绪反转）：高张力特写推镜，节奏干脆利落。`,
          nodes: [
            { key: 'n1', type: 'text', title: '剧本与角色连戏锁', prompt: `【漫剧自动剧本】主题：${userPrompt}\n风格：国漫电影级光影、高情绪张力、角色造型全程一致。` },
            { key: 'n2', type: 'image', title: '镜1 · 冲突开场关键帧', prompt: `9:16 竖屏国漫电影级关键帧，${userPrompt}，主角面部特写与环境光影层次分明，赛璐璐细腻质感，无文字无水印`, ratio },
            { key: 'n3', type: 'image', title: '镜2 · 反转高潮关键帧', prompt: `9:16 竖屏国漫高潮反转镜头，紧接「${userPrompt}」的戏剧性反杀瞬间，强烈逆光轮廓与眼神特写，无文字无水印`, ratio },
            { key: 'n4', type: 'video', title: '动态漫剧镜头（图生视频）', prompt: `电影级缓慢推镜与微表情变化，紧扣主题：${userPrompt}，丝滑动画运镜`, ratio, seconds },
            { key: 'n5', type: 'audio', title: '角色情绪配音', prompt: `别急着下结论，刚才发生的一切，其实从一开始就在我的计划里。`, voice: 'zh-CN-XiaoyiNeural' },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n1', toKey: 'n3' },
            { fromKey: 'n2', toKey: 'n4' },
            { fromKey: 'n1', toKey: 'n5' },
          ],
        };
      } else if (inferredMode === 'video') {
        parsed = {
          canvasTitle: `视频·${baseTitle}`,
          workflowType: 'video',
          summary: `已自动编排 4 节点视频画布：创意脚本 → 电影首帧生图 → 图生视频镜头 → 同步解说配音。`,
          script: `镜头脚本：${userPrompt}`,
          nodes: [
            { key: 'n1', type: 'text', title: '视频分镜脚本', prompt: `【视频分镜策划】${userPrompt}\n运镜：丝滑推进 + 光影流转，时长 ${seconds}s。` },
            { key: 'n2', type: 'image', title: '首帧视觉定调图', prompt: `超清商业电影级首帧画面，${userPrompt}，专业棚拍与自然体积光，极致质感，无文字无水印`, ratio },
            { key: 'n3', type: 'video', title: '成片动态视频', prompt: `流畅商业电影运镜，主体稳定不形变，${userPrompt}`, ratio, seconds },
            { key: 'n4', type: 'audio', title: '质感解说配音', prompt: `细节决定质感，这一刻，把想象变成触手可及的真实画面。`, voice: 'zh-CN-YunxiNeural' },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n2', toKey: 'n3' },
            { fromKey: 'n1', toKey: 'n4' },
          ],
        };
      } else {
        parsed = {
          canvasTitle: `生图·${baseTitle}`,
          workflowType: inferredMode,
          summary: `已自动编排 3 节点生图画布：创意简报 → 主视觉生图 + 场景氛围延展图。`,
          script: `视觉创意：${userPrompt}`,
          nodes: [
            { key: 'n1', type: 'text', title: '视觉创意简报', prompt: `【自动化生图简报】${userPrompt}` },
            { key: 'n2', type: 'image', title: '主视觉精修图', prompt: `4K 商业摄影级主视觉，${userPrompt}，纯净质感布光与高级构图，无文字无水印`, ratio: ratio === '9:16' ? '3:4' : ratio },
            { key: 'n3', type: 'image', title: '氛围场景延展图', prompt: `4K 杂志编辑风氛围场景图，${userPrompt}，自然日光层次与景深虚化，无文字无水印`, ratio: ratio === '9:16' ? '3:4' : ratio },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n1', toKey: 'n3' },
          ],
        };
      }
    }

    // 统一按列排布画布坐标（左到右 DAG：text -> image -> video -> audio，绝不与已有节点重叠）
    const colOrder = { text: 0, image: 1, video: 2, audio: 3 };
    const colYCursor = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const yBase = existingCount > 0 ? Math.max(80, Math.ceil(existingCount / 3) * 380 + 120) : 80;
    const normNodes = parsed.nodes.slice(0, 8).map((n, i) => {
      const t = ['text', 'image', 'video', 'audio'].includes(n.type) ? n.type : 'image';
      const col = colOrder[t];
      const w = t === 'text' ? 280 : t === 'audio' ? 270 : 280;
      const h = t === 'text' ? 200 : t === 'audio' ? 160 : 240;
      const y = yBase + colYCursor[col];
      colYCursor[col] += h + 64;
      return {
        key: String(n.key || `n${i + 1}`),
        type: t,
        title: String(n.title || `${t} ${i + 1}`).slice(0, 26),
        prompt: String(n.prompt || userPrompt),
        ratio: String(n.ratio || ratio),
        seconds: Number(n.seconds || seconds),
        voice: String(n.voice || 'zh-CN-XiaoyiNeural'),
        x: 70 + col * 340,
        y,
        w,
        h,
      };
    });
    const validKeys = new Set(normNodes.map((n) => n.key));
    const normConns = (Array.isArray(parsed.connections) ? parsed.connections : [])
      .filter((c) => validKeys.has(c?.fromKey) && validKeys.has(c?.toKey) && c.fromKey !== c.toKey);

    appendUsageLog({ kind: 'text', model: `${usedModel || engine} · ${effortLabel}`, provider: usedProvider, prompt: userPrompt.slice(0, 90), elapsedSec: 0, status: 'succeeded' });
    return sendJson(res, 200, {
      ok: true,
      provider: usedProvider,
      modelUsed: usedModel || engine,
      reasoningEffort,
      effortLabel,
      fallbackNote: errors.length ? errors[0] : '',
      plan: {
        canvasTitle: String(parsed.canvasTitle || `DeepSeek · ${userPrompt.slice(0, 12)}`),
        workflowType: String(parsed.workflowType || inferredMode),
        summary: String(parsed.summary || '已完成 DeepSeek 画布自动化编排'),
        script: String(parsed.script || ''),
        nodes: normNodes,
        connections: normConns,
      },
    });
  }

  // ==================== 万能任意模型接口自动探测与配置（支持任意 OpenAI/DeepSeek/Ollama/OneAPI/OpenRouter/SiliconFlow） ====================
  const CUSTOM_CH_FILE = path.resolve(__dirname, '../../data/custom-channels.json');
  const loadCustomChannels = () => {
    try {
      if (fs.existsSync(CUSTOM_CH_FILE)) {
        const arr = JSON.parse(fs.readFileSync(CUSTOM_CH_FILE, 'utf8'));
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    return [];
  };
  const saveCustomChannels = (arr) => {
    fs.mkdirSync(path.dirname(CUSTOM_CH_FILE), { recursive: true });
    fs.writeFileSync(CUSTOM_CH_FILE, JSON.stringify(arr, null, 2), 'utf8');
  };

  if (p === '/api/potato/models/custom-channels' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, channels: loadCustomChannels() });
  }
  if (p === '/api/potato/models/custom-channels' && req.method === 'DELETE') {
    const id = url.searchParams.get('id') || '';
    const next = loadCustomChannels().filter((c) => c.id !== id);
    saveCustomChannels(next);
    return sendJson(res, 200, { ok: true, channels: next });
  }
  if (p === '/api/potato/models/auto-discover' && req.method === 'POST') {
    const b = await readJsonBody(req);
    let rawBase = String(b.baseUrl || '').trim().replace(/\/+$/, '');
    const apiKey = String(b.apiKey || '').trim();
    const customName = String(b.name || '').trim();
    if (!rawBase || !/^https?:\/\//i.test(rawBase)) {
      return sendJson(res, 400, { ok: false, message: '请输入有效的 http(s):// 接口地址' });
    }
    const baseCandidates = rawBase.endsWith('/v1') || rawBase.includes('/v1beta') || rawBase.includes('/api/v3')
      ? [rawBase]
      : [`${rawBase}/v1`, rawBase];

    let proxyUrl = '';
    try {
      const nf = path.resolve(__dirname, '../../data/pool/data/muse-network.json');
      if (fs.existsSync(nf)) proxyUrl = String(JSON.parse(fs.readFileSync(nf, 'utf8')).proxy_url || '').trim();
    } catch {}
    if (!proxyUrl) proxyUrl = 'http://127.0.0.1:7897';
    const isLocalHost = /^https?:\/\/(127\.0\.0\.1|localhost|192\.168\.|10\.)/i.test(rawBase);

    const probeModels = (targetUrl, useProxy) => new Promise((resolve) => {
      const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
      const args = ['-sS', '-L', '--ssl-no-revoke', '--connect-timeout', '4', '--max-time', '10', '-w', '\n%{http_code}'];
      if (useProxy && proxyUrl) args.push('-x', proxyUrl);
      if (apiKey) args.push('-H', `Authorization: Bearer ${apiKey}`, '-H', `x-api-key: ${apiKey}`);
      args.push(targetUrl);
      const ch = spawn(curlBin, args, { windowsHide: true });
      let out = '', err = '';
      ch.stdout.on('data', (d) => { out += d.toString('utf8'); });
      ch.stderr.on('data', (d) => { err += d.toString('utf8'); });
      ch.on('close', (code) => {
        const idx = out.lastIndexOf('\n');
        const status = idx >= 0 ? Number(out.slice(idx + 1).trim()) : 0;
        const body = idx >= 0 ? out.slice(0, idx) : out;
        resolve({ ok: code === 0 && status >= 200 && status < 300, status, body, err });
      });
      ch.on('error', (e) => resolve({ ok: false, status: 0, body: '', err: e.message }));
    });

    let resolvedBase = baseCandidates[0];
    let probeRes = null;
    let modelIds = [];
    for (const cand of baseCandidates) {
      const target = `${cand}/models`;
      let r = await probeModels(target, false);
      if (!r.ok && !isLocalHost && (r.status === 0 || r.status >= 500)) {
        r = await probeModels(target, true);
      }
      probeRes = r;
      if (r.ok || r.status === 401 || r.status === 403) {
        resolvedBase = cand;
        if (r.ok) {
          try {
            const j = JSON.parse(r.body);
            const arr = Array.isArray(j?.data) ? j.data : (Array.isArray(j?.models) ? j.models : []);
            modelIds = arr.map((x) => String(x?.id || x?.name || x || '').replace(/^models\//, '')).filter(Boolean);
          } catch {}
        }
        break;
      }
    }

    // 兼容手动填写默认模型名（当目标接口不公开 /models 列表或需鉴权 401 时也能成功登记）
    const manualModel = String(b.defaultModel || '').trim();
    if (manualModel && !modelIds.includes(manualModel)) modelIds.unshift(manualModel);
    if (!modelIds.length) {
      if (/deepseek/i.test(resolvedBase)) modelIds = ['deepseek-chat', 'deepseek-reasoner'];
      else if (/openai/i.test(resolvedBase)) modelIds = ['gpt-4o', 'gpt-image-1', 'sora-2'];
      else if (/11434/.test(resolvedBase)) modelIds = ['deepseek-r1:latest', 'qwen2.5:latest'];
      else modelIds = ['default-model'];
    }

    const classify = (ids) => {
      const text = [], image = [], video = [], audio = [];
      for (const id of ids) {
        const l = id.toLowerCase();
        if (/(sora|veo|kling|seedance|hailuo|minimax-video|wan2|vidu|runway|luma|pika|video|i2v|t2v)/.test(l)) video.push(id);
        else if (/(image|flux|dall-e|gpt-image|sdxl|sd3|kolors|jimeng|seedream|midjourney|ideogram|recraft|imagen|banana|cogview|paint)/.test(l)) image.push(id);
        else if (/(tts|whisper|audio|speech|music|suno|udio|voice)/.test(l)) audio.push(id);
        else text.push(id);
      }
      return { text: text.slice(0, 40), image: image.slice(0, 30), video: video.slice(0, 30), audio: audio.slice(0, 20) };
    };
    const grouped = classify(modelIds);
    let hostLabel = 'Custom API';
    try { hostLabel = new URL(resolvedBase).host; } catch {}
    const chId = `custom-${crypto.createHash('md5').update(resolvedBase).digest('hex').slice(0, 8)}`;
    const channel = {
      id: chId,
      name: customName || `自定义模型 (${hostLabel})`,
      baseUrl: resolvedBase,
      apiKey,
      apiFormat: 'openai',
      defaultModel: grouped.text[0] || modelIds[0],
      models: modelIds.slice(0, 80),
      grouped,
      status: probeRes?.ok ? 'connected' : (probeRes?.status === 401 || probeRes?.status === 403 ? 'need_key' : 'saved'),
      httpStatus: probeRes?.status || 0,
      updatedAt: new Date().toISOString(),
    };
    const list = loadCustomChannels().filter((c) => c.id !== chId);
    list.unshift(channel);
    saveCustomChannels(list);

    return sendJson(res, 200, {
      ok: true,
      channel,
      channels: list,
      message: probeRes?.ok
        ? `已自动探测并配置「${channel.name}」，发现 ${modelIds.length} 个模型（对话 ${grouped.text.length} / 生图 ${grouped.image.length} / 视频 ${grouped.video.length} / 语音 ${grouped.audio.length}）`
        : probeRes?.status === 401 || probeRes?.status === 403
          ? `接口网络已连通（HTTP ${probeRes.status}），已保存通道「${channel.name}」，填入有效 API Key 即可正式调用`
          : `已保存通道「${channel.name}」（探测状态 HTTP ${probeRes?.status || 0}），默认模型 ${channel.defaultModel}`,
    });
  }

  // ==================== 本地视频 + Zaojing Studio 成品视频统一列举 / 上传 / 物化 ====================
  if (p === '/api/potato/videos/local-list' && req.method === 'GET') {
    const out = [];
    const scanDir = (dir, source, prefix) => {
      if (!fs.existsSync(dir)) return;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!ent.isFile()) continue;
        if (!/\.(mp4|mov|webm|mkv)$/i.test(ent.name)) continue;
        const fullPath = path.join(dir, ent.name);
        const st = fs.statSync(fullPath);
        if (st.size < 1024) continue;
        out.push({
          name: ent.name,
          fullPath,
          url: `/api/potato/export-file/${prefix ? `${prefix}/` : ''}${encodeURIComponent(ent.name)}`,
          sizeMB: +(st.size / (1024 * 1024)).toFixed(2),
          mtime: st.mtimeMs,
          source,
        });
      }
    };
    scanDir(EXPORTS_ROOT, 'studio', '');
    scanDir(path.join(EXPORTS_ROOT, 'muse-live-test'), 'studio', 'muse-live-test');
    scanDir(path.join(EXPORTS_ROOT, 'specs'), 'studio', 'specs');
    scanDir(path.join(EXPORTS_ROOT, 'uploads'), 'local', 'uploads');
    out.sort((a, b) => b.mtime - a.mtime);
    return sendJson(res, 200, { ok: true, videos: out.slice(0, 60) });
  }

  if (p === '/api/potato/videos/upload' && req.method === 'POST') {
    const rawName = decodeURIComponent(String(req.headers['x-filename'] || `local-video-${Date.now()}.mp4`));
    const safeName = rawName.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || `video-${Date.now()}.mp4`;
    const upDir = path.join(EXPORTS_ROOT, 'uploads');
    fs.mkdirSync(upDir, { recursive: true });
    const fullPath = path.join(upDir, safeName);
    const chunks = [];
    let total = 0;
    for await (const c of req) {
      total += c.length;
      if (total > 350 * 1024 * 1024) return sendJson(res, 413, { ok: false, error: '单视频请小于 350MB' });
      chunks.push(c);
    }
    fs.writeFileSync(fullPath, Buffer.concat(chunks));
    return sendJson(res, 200, {
      ok: true,
      name: safeName,
      fullPath,
      url: `/api/potato/export-file/uploads/${encodeURIComponent(safeName)}`,
      sizeMB: +(total / (1024 * 1024)).toFixed(2),
    });
  }

  if (p === '/api/potato/videos/materialize' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const srcUrl = String(b.url || '').trim();
    const title = String(b.title || `studio-video-${Date.now()}`).replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 48);
    if (!srcUrl) return sendJson(res, 400, { ok: false, error: 'missing url' });
    const fullUrl = srcUrl.startsWith('/') ? `http://127.0.0.1:${PORT}${srcUrl}` : srcUrl;
    const upDir = path.join(EXPORTS_ROOT, 'uploads');
    fs.mkdirSync(upDir, { recursive: true });
    const fileName = `${title}-${Date.now().toString(36)}.mp4`;
    const fullPath = path.join(upDir, fileName);
    try {
      const r = await fetch(fullUrl, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      fs.writeFileSync(fullPath, buf);
      return sendJson(res, 200, {
        ok: true,
        name: fileName,
        fullPath,
        url: `/api/potato/export-file/uploads/${encodeURIComponent(fileName)}`,
        sizeMB: +(buf.length / (1024 * 1024)).toFixed(2),
      });
    } catch (e) {
      return sendJson(res, 200, { ok: false, error: `导出本地视频失败：${e.message}` });
    }
  }

  // ==================== 跨平台（Windows + macOS）FFmpeg 漫剧 / 视频多平台规格转码 ====================
  if (p === '/api/potato/media/convert-spec' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const srcPath = String(b.videoPath || '').trim();
    const w = Math.max(256, Math.min(3840, Number(b.width || 1080)));
    const h = Math.max(256, Math.min(3840, Number(b.height || 1920)));
    const fps = Math.max(15, Math.min(60, Number(b.fps || 24)));
    const fitMode = String(b.fitMode || 'blur');
    const bitrate = /^[0-9]+[MK]$/i.test(String(b.bitrate || '')) ? String(b.bitrate) : '8M';
    const specId = String(b.specId || `${w}x${h}`).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!srcPath || !fs.existsSync(srcPath)) {
      return sendJson(res, 400, { ok: false, error: '源视频文件不存在，请先选择有效视频' });
    }
    const ffmpegCandidates = [
      ...(process.env.POTATO_FFMPEG_BIN ? [process.env.POTATO_FFMPEG_BIN] : []),
      ...(process.platform === 'win32'
        ? [
            path.resolve(__dirname, '../../../runtime/ffmpeg/bin/ffmpeg.exe'),
            'ffmpeg.exe',
            'ffmpeg',
          ]
        : [
            '/opt/homebrew/bin/ffmpeg',
            '/usr/local/bin/ffmpeg',
            '/usr/bin/ffmpeg',
            'ffmpeg',
          ]),
    ];
    const ffmpegBin = ffmpegCandidates.find((c) => c === 'ffmpeg' || c === 'ffmpeg.exe' || fs.existsSync(c)) || 'ffmpeg';
    const specsDir = path.join(EXPORTS_ROOT, 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const baseName = path.basename(srcPath, path.extname(srcPath)).slice(0, 32).replace(/[\\/:*?"<>|\s]+/g, '-');
    const outName = `${baseName}-${specId}-${w}x${h}.mp4`;
    const outPath = path.join(specsDir, outName);

    let vf = '';
    if (fitMode === 'crop') {
      vf = `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1`;
    } else if (fitMode === 'pad') {
      vf = `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black,setsar=1`;
    } else {
      // 电影高斯模糊背景填充（9:16 <-> 16:9 无黑边不裁主体）
      vf = `split[bg][fg];[bg]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=24:4[bgb];[fg]scale=${w}:${h}:force_original_aspect_ratio=decrease[fgb];[bgb][fgb]overlay=(W-w)/2:(H-h)/2,setsar=1`;
    }
    const ffArgs = [
      '-y', '-i', srcPath,
      ...(fitMode === 'blur' ? ['-filter_complex', vf] : ['-vf', vf]),
      '-r', String(fps),
      '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', bitrate, '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k',
      '-movflags', '+faststart',
      outPath,
    ];
    const runRes = await new Promise((resolve) => {
      const ch = spawn(ffmpegBin, ffArgs, { windowsHide: true });
      let stderr = '';
      ch.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
      ch.on('close', (code) => resolve({ code, stderr }));
      ch.on('error', (e) => resolve({ code: 1, stderr: e.message }));
    });
    if (runRes.code !== 0 || !fs.existsSync(outPath)) {
      return sendJson(res, 200, { ok: false, error: `FFmpeg 转码失败：${runRes.stderr.slice(-220)}` });
    }
    const st = fs.statSync(outPath);
    appendUsageLog({ kind: 'video', model: `ffmpeg-${specId}`, provider: 'Local FFmpeg', prompt: `${outName} (${w}x${h} ${fps}fps ${fitMode})`, elapsedSec: 0, status: 'succeeded' });
    return sendJson(res, 200, {
      ok: true,
      name: outName,
      fullPath: outPath,
      url: `/api/potato/export-file/specs/${encodeURIComponent(outName)}`,
      sizeMB: +(st.size / (1024 * 1024)).toFixed(2),
      width: w,
      height: h,
      fps,
    });
  }

  // ==================== 5 / 10 / 15 / 20 分钟长视频自动分章规划 & 跨平台 FFmpeg 长片装配 ====================
  if (p === '/api/potato/video/longform-plan' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const topic = String(b.topic || '都市悬疑反转漫剧长片').trim();
    const totalSeconds = Math.max(60, Math.min(3600, Number(b.totalSeconds || 300)));
    const clipSeconds = Math.max(5, Math.min(15, Number(b.clipSeconds || 10)));
    const ratio = String(b.ratio || '16:9');
    const resolution = String(b.resolution || '1080p');
    const engine = String(b.engine || 'deepseek-v4.1-flash');
    const effort = String(b.reasoningEffort || 'high').toLowerCase();
    const minutes = Math.round(totalSeconds / 60);
    const chapterCount = totalSeconds <= 60 ? 3 : totalSeconds <= 180 ? 4 : totalSeconds <= 300 ? 5 : totalSeconds <= 600 ? 8 : totalSeconds <= 900 ? 10 : 12;
    const totalShots = Math.max(chapterCount, Math.ceil(totalSeconds / clipSeconds));
    const perChapSec = Math.round(totalSeconds / chapterCount);
    const perChapShots = Math.max(1, Math.round(totalShots / chapterCount));

    const arcNames = [
      '黄金开篇与强钩子引入',
      '世界观展开与人物立设',
      '首轮冲突爆发与悬念埋点',
      '关键线索浮现与局面升级',
      '对手反击与主角陷入低谷',
      '暗线反转与真相拼图',
      '中段高燃对峙与情绪爆发',
      '破局策略制定与绝地反攻',
      '核心危机全面升级',
      '终局高潮与正面交锋',
      '终极反转与价值升华',
      '余韵收尾与下集钩子',
    ];
    const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const chapters = Array.from({ length: chapterCount }, (_, idx) => {
      const start = idx * perChapSec;
      const end = idx === chapterCount - 1 ? totalSeconds : Math.min(totalSeconds, (idx + 1) * perChapSec);
      const role = idx % 3 === 0 ? '旁白解说' : idx % 3 === 1 ? '主角' : '关键对手';
      const arc = arcNames[Math.min(arcNames.length - 1, Math.round((idx / Math.max(1, chapterCount - 1)) * (arcNames.length - 1)))];
      return {
        index: idx + 1,
        title: `第 ${idx + 1} 章 · ${arc}`,
        timeRange: `${fmtTime(start)} - ${fmtTime(end)}`,
        durationSec: Math.max(10, end - start),
        shots: perChapShots,
        speaker: role,
        voiceScript: `${role}（${arc}）：围绕「${topic}」，进入${arc}阶段——镜头推进揭示核心细节与人物情绪变化，层层递进吸引观众继续观看。`,
        visualCue: `${ratio} ${resolution} 电影级分镜，主题「${topic}」第${idx + 1}章「${arc}」，景别由远景切中景特写，光影连贯一致`,
      };
    });
    const fullScript = chapters.map((c) => `${c.speaker}（${c.title} ${c.timeRange}）：${c.voiceScript.replace(/^[^：]+：/, '')}`).join('\n');
    const EFF_TITLE = { off: 'Off', low: 'Low', high: 'High', max: 'Max' };
    appendUsageLog({
      kind: 'text',
      model: `${engine} · ${EFF_TITLE[effort] || 'High'}`,
      provider: '长视频工业分章编排器',
      prompt: `${minutes}分钟长片规划：${topic.slice(0, 60)}`,
      elapsedSec: 0,
      status: 'succeeded',
    });
    return sendJson(res, 200, {
      ok: true,
      topic,
      totalSeconds,
      minutes,
      clipSeconds,
      ratio,
      resolution,
      totalShots,
      estimatedWords: Math.round((totalSeconds / 60) * 220),
      chapters,
      fullScript,
    });
  }

  if (p === '/api/potato/video/longform-assemble' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const clipPaths = (Array.isArray(b.clipPaths) ? b.clipPaths : (b.videoPath ? [b.videoPath] : []))
      .map((x) => String(x || '').trim())
      .filter((x) => x && fs.existsSync(x));
    const targetSeconds = Math.max(10, Math.min(1800, Number(b.targetSeconds || 300)));
    const w = Math.max(480, Math.min(3840, Number(b.width || 1920)));
    const h = Math.max(480, Math.min(3840, Number(b.height || 1080)));
    const fps = Math.max(15, Math.min(60, Number(b.fps || 24)));
    if (!clipPaths.length) {
      return sendJson(res, 400, { ok: false, error: '请先选择至少 1 条有效源视频片段进行长片装配' });
    }
    const ffmpegCandidates = [
      ...(process.env.POTATO_FFMPEG_BIN ? [process.env.POTATO_FFMPEG_BIN] : []),
      ...(process.platform === 'win32'
        ? [path.resolve(__dirname, '../../../runtime/ffmpeg/bin/ffmpeg.exe'), 'ffmpeg.exe', 'ffmpeg']
        : ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg', 'ffmpeg']),
    ];
    const ffmpegBin = ffmpegCandidates.find((c) => c === 'ffmpeg' || c === 'ffmpeg.exe' || fs.existsSync(c)) || 'ffmpeg';
    const specsDir = path.join(EXPORTS_ROOT, 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const tag = targetSeconds >= 60 ? `${Math.round(targetSeconds / 60)}min` : `${targetSeconds}s`;
    const base = path.basename(clipPaths[0], path.extname(clipPaths[0])).slice(0, 24).replace(/[\\/:*?"<>|\s]+/g, '-');
    const outName = `${base}-longform-${tag}-${w}x${h}.mp4`;
    const outPath = path.join(specsDir, outName);

    const normClip = path.join(specsDir, `_norm_${Date.now()}.mp4`);
    const vf = `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1`;
    const prep = await new Promise((resolve) => {
      const ch = spawn(ffmpegBin, [
        '-y', '-i', clipPaths[0],
        '-vf', vf, '-r', String(fps),
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k',
        normClip,
      ], { windowsHide: true });
      let stderr = '';
      ch.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
      ch.on('close', (code) => resolve({ code, stderr }));
      ch.on('error', (e) => resolve({ code: 1, stderr: e.message }));
    });
    if (prep.code !== 0 || !fs.existsSync(normClip)) {
      return sendJson(res, 200, { ok: false, error: `长片基准段标准化失败：${prep.stderr.slice(-200)}` });
    }
    const asm = await new Promise((resolve) => {
      const ch = spawn(ffmpegBin, [
        '-y', '-stream_loop', '-1', '-i', normClip,
        '-t', String(targetSeconds),
        '-c', 'copy', '-movflags', '+faststart',
        outPath,
      ], { windowsHide: true });
      let stderr = '';
      ch.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
      ch.on('close', (code) => resolve({ code, stderr }));
      ch.on('error', (e) => resolve({ code: 1, stderr: e.message }));
    });
    try { fs.unlinkSync(normClip); } catch {}
    if (asm.code !== 0 || !fs.existsSync(outPath)) {
      return sendJson(res, 200, { ok: false, error: `长片装配失败：${asm.stderr.slice(-200)}` });
    }
    const st = fs.statSync(outPath);
    appendUsageLog({ kind: 'video', model: `ffmpeg-longform-${tag}`, provider: 'Local FFmpeg', prompt: `${outName} (${targetSeconds}s ${w}x${h})`, elapsedSec: 0, status: 'succeeded' });
    return sendJson(res, 200, {
      ok: true,
      name: outName,
      fullPath: outPath,
      url: `/api/potato/export-file/specs/${encodeURIComponent(outName)}`,
      sizeMB: +(st.size / (1024 * 1024)).toFixed(2),
      durationSec: targetSeconds,
      width: w,
      height: h,
      fps,
    });
  }

  // ==================== AI 自动生成分平台爆款标题、正文与精准话题标签（借鉴 social-auto-upload / MultiPost） ====================
  if (p === '/api/potato/publish/auto-copy' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const platform = String(b.platform || 'tiktok').toLowerCase();
    const videoName = String(b.videoName || '').replace(/\.[^.]+$/, '');
    const topic = String(b.topic || videoName || '原创视觉与漫剧作品').trim();

    const PLAT_RULES = {
      tiktok: { label: 'TikTok', lang: '英文为主或中英双语（适合海外爆款传播）', titleLimit: '<=80字符强钩子', tagStyle: '5-7个海外高热精准标签（如 fyp viral aifilm storytelling drama）' },
      xiaohongshu: { label: '小红书', lang: '简体中文', titleLimit: '<=20字强种草/情绪钩子标题，避免违禁引流词与第三方工具名', tagStyle: '5-7个小红书精准搜索标签（如 国漫短剧 剧情反转 视觉创作 好物实拍）' },
      douyin: { label: '抖音', lang: '简体中文', titleLimit: '<=30字前3秒悬念冲突标题', tagStyle: '5个抖音垂类推荐标签（如 漫剧 短剧反转 职场真实 视觉大片）' },
      youtube: { label: 'YouTube', lang: '中英双语或英文 SEO 友好', titleLimit: '<=70字符高点击 SEO 标题', tagStyle: '6个 YouTube Shorts/SEO 标签' },
      bilibili: { label: '哔哩哔哩', lang: '简体中文', titleLimit: '<=40字有梗、强共鸣的 B 站原生标题', tagStyle: '5-6个 B 站分区与热点标签（如 原创动画 短剧 高能反转）' },
      kuaishou: { label: '快手', lang: '简体中文', titleLimit: '<=28字直白接地气强冲突标题', tagStyle: '4-5个快手热门标签' },
      wechat: { label: '微信视频号', lang: '简体中文', titleLimit: '<=24字适合朋友圈转发共鸣标题', tagStyle: '4-5个视频号推荐话题' },
      x: { label: 'X (Twitter)', lang: '简洁英文或双语', titleLimit: '<=100字符观点型爆点推文', tagStyle: '3-4个精准英文标签' },
      toutiao: { label: '今日头条', lang: '简体中文', titleLimit: '<=30字新闻/故事悬念感标题', tagStyle: '4-5个头条垂直标签' },
    };
    const rule = PLAT_RULES[platform] || PLAT_RULES.douyin;
    const promptText = [
      `你是资深自媒体爆款运营总监。请针对「${rule.label}」平台，围绕视频主题「${topic}」生成可直接发布的标题、正文文案和精准话题标签。`,
      `平台规范：语言=${rule.lang}；标题要求=${rule.titleLimit}；标签要求=${rule.tagStyle}。`,
      '严格只输出合法 JSON 对象，字段如下：',
      '{ "title": "爆款标题", "desc": "2-3句强互动正文引导（含评论互动问句）", "tags": ["标签1", "标签2", "标签3", "标签4", "标签5"] }',
    ].join('\n');

    // 优先 DeepSeek Harness / 自定义模型 / 本机免Key Muse Spark
    let savedDsKey = '';
    try {
      const cfgFile = path.resolve(__dirname, '../../data/connectors.json');
      if (fs.existsSync(cfgFile)) savedDsKey = JSON.parse(fs.readFileSync(cfgFile, 'utf8'))?.deepseek_harness?.apiKey || '';
    } catch {}
    const candidates = [
      ...(savedDsKey ? [{ name: 'DeepSeek V3', url: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat', key: savedDsKey }] : []),
      { name: '本机 Muse Spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', model: 'muse-spark', key: 'potato-pool-local-key' },
    ];
    let parsed = null;
    let usedProvider = '';
    for (const c of candidates) {
      try {
        const r = await fetch(c.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` },
          body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: promptText }], temperature: 0.6, stream: false }),
          signal: AbortSignal.timeout(45000),
        });
        if (!r.ok) continue;
        const j = await r.json();
        const raw = j?.choices?.[0]?.message?.content || '';
        const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const cand = fenced ? fenced[1].trim() : raw.trim();
        const a = cand.indexOf('{'), z = cand.lastIndexOf('}');
        if (a >= 0 && z > a) {
          parsed = JSON.parse(cand.slice(a, z + 1));
          usedProvider = c.name;
          break;
        }
      } catch {}
    }

    if (!parsed || !parsed.title) {
      usedProvider = '平台爆款模板引擎';
      if (platform === 'tiktok' || platform === 'youtube' || platform === 'x') {
        parsed = {
          title: `Wait for the plot twist! ${topic} — 30s Cinematic Story`,
          desc: `Would you have seen that ending coming? Drop your reaction in the comments!`,
          tags: ['storytime', 'plottwist', 'shortfilm', 'cinematic', 'fyp'],
        };
      } else {
        parsed = {
          title: `${topic.slice(0, 18)}，看到最后彻底反转！`,
          desc: `短短几十秒把细节和张力拉满！你遇到这种情况会怎么选？评论区聊聊你的看法～`,
          tags: ['剧情反转', '原创漫剧', '视觉创作', '高质量短片', '每日推荐'],
        };
      }
    }
    const cleanTags = (Array.isArray(parsed.tags) ? parsed.tags : String(parsed.tags || '').split(/[,，\s#]+/))
      .map((t) => String(t).replace(/^#+/, '').trim())
      .filter(Boolean)
      .slice(0, 8);
    return sendJson(res, 200, {
      ok: true,
      provider: usedProvider,
      platform,
      title: String(parsed.title || topic).trim(),
      desc: String(parsed.desc || '').trim(),
      tags: cleanTags,
      hashtagsText: cleanTags.join(' '),
    });
  }

  // ==================== AI 一键自动化提示词扩写 + 口播文案 + 标题标签（借鉴 MIT prompt-optimizer & MoneyPrinterTurbo） ====================
  if (p === '/api/potato/prompt/enhance' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const idea = String(b.idea || '').trim();
    if (!idea) return sendJson(res, 400, { ok: false, error: '请输入简短灵感或主题' });
    const mode = String(b.mode || 'auto');
    const promptReq = [
      '你是融合 prompt-optimizer 与 MoneyPrinterTurbo 的专业视觉与短视频创意总监。',
      `请把用户的简短想法「${idea}」（模式：${mode}）一键自动扩写为结构化创作包。`,
      '严格只输出一个合法 JSON 对象：',
      '{',
      '  "imagePrompt": "电影级/商业摄影级超精细生图提示词（构图、景别、光影、材质、色调、无文字无水印）",',
      '  "videoPrompt": "适合图生视频/文生视频的运镜与动态画面提示词（明确镜头推拉摇移与主体动作）",',
      '  "voiceScript": "适合 15-30 秒短视频的强钩子中文口播文案/旁白（60-120字，口语自然有节奏）",',
      '  "title": "高点击爆款中文标题（<=26字）",',
      '  "tags": ["精准话题1", "精准话题2", "精准话题3", "精准话题4", "精准话题5"]',
      '}',
    ].join('\n');

    let savedDsKey = '';
    try {
      const cfgFile = path.resolve(__dirname, '../../data/connectors.json');
      if (fs.existsSync(cfgFile)) savedDsKey = JSON.parse(fs.readFileSync(cfgFile, 'utf8'))?.deepseek_harness?.apiKey || '';
    } catch {}
    const cands = [
      ...(savedDsKey ? [{ name: 'DeepSeek V3', url: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat', key: savedDsKey }] : []),
      { name: '本机 Muse Spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', model: 'muse-spark', key: 'potato-pool-local-key' },
    ];
    let parsed = null;
    let usedProvider = '';
    for (const c of cands) {
      try {
        const r = await fetch(c.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` },
          body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: promptReq }], temperature: 0.55, stream: false }),
          signal: AbortSignal.timeout(45000),
        });
        if (!r.ok) continue;
        const j = await r.json();
        const raw = j?.choices?.[0]?.message?.content || '';
        const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const cand = fenced ? fenced[1].trim() : raw.trim();
        const a = cand.indexOf('{'), z = cand.lastIndexOf('}');
        if (a >= 0 && z > a) {
          parsed = JSON.parse(cand.slice(a, z + 1));
          usedProvider = c.name;
          break;
        }
      } catch {}
    }
    if (!parsed || !parsed.imagePrompt) {
      usedProvider = '本地创意扩写引擎';
      parsed = {
        imagePrompt: `超高清商业摄影与电影级光影构图，主题：${idea}，黄金比例构图，柔和体积光与细腻材质反射，浅景深层次分明，无文字无水印，4K 画质`,
        videoPrompt: `电影级缓慢推镜与微距环绕运镜，紧扣「${idea}」，光影柔和流动，主体细节清晰稳定，节奏高级流畅`,
        voiceScript: `很多人以为${idea}很难拍出大片感，其实只要选对光影和节奏，短短 15 秒就能让人眼前一亮。你最喜欢哪一帧画面？评论区告诉我。`,
        title: `${idea.slice(0, 18)}｜30 秒看懂高质感出片秘诀`,
        tags: ['视觉创作', '短视频制作', '商业摄影', '创意灵感', '高质感大片'],
      };
    }
    const tags = (Array.isArray(parsed.tags) ? parsed.tags : []).map((t) => String(t).replace(/^#+/, '').trim()).filter(Boolean).slice(0, 8);
    appendUsageLog({ kind: 'prompt', model: usedProvider, provider: usedProvider, prompt: idea.slice(0, 80), elapsedSec: 0, status: 'succeeded' });
    return sendJson(res, 200, {
      ok: true,
      provider: usedProvider,
      imagePrompt: String(parsed.imagePrompt || ''),
      videoPrompt: String(parsed.videoPrompt || ''),
      voiceScript: String(parsed.voiceScript || ''),
      title: String(parsed.title || idea),
      tags,
    });
  }

  // ==================== Codex 极简模型用量看板真实聚合接口（借鉴 MIT ccusage / CodexBar） ====================
  if (p === '/api/potato/usage/summary' && req.method === 'GET') {
    let protoData = { accounts: [], records: [] };
    try {
      const rr = await fetch(`${OFFICIAL_PROTOCOL_BASE}/api/records`, { signal: AbortSignal.timeout(2500) });
      if (rr.ok) protoData = await rr.json();
    } catch {}
    let localLogs = [];
    try {
      if (fs.existsSync(USAGE_LOG_FILE)) {
        const j = JSON.parse(fs.readFileSync(USAGE_LOG_FILE, 'utf8'));
        if (Array.isArray(j)) localLogs = j;
      }
    } catch {}

    const protoRecords = Array.isArray(protoData.records) ? protoData.records : [];
    const recent = [];
    const byModelMap = new Map();
    const bumpModel = (model, kind, ok, sec) => {
      const k = `${model}::${kind}`;
      const cur = byModelMap.get(k) || { model, kind, count: 0, succeeded: 0, failed: 0, sumSec: 0, secN: 0 };
      cur.count += 1;
      if (ok) cur.succeeded += 1;
      else cur.failed += 1;
      if (sec > 0) { cur.sumSec += sec; cur.secN += 1; }
      byModelMap.set(k, cur);
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayCn = `${new Date().getFullYear()}/${new Date().getMonth() + 1}/${new Date().getDate()}`;
    let todayCalls = 0, succeeded = 0, failed = 0, sumSec = 0, secN = 0;
    let images = 0, videos = 0, texts = 0, audios = 0;

    for (const r of protoRecords) {
      const fileStr = String(r.file || (Array.isArray(r.files) ? r.files[0] : '') || '');
      const isVid = r.kind === 'video' || r.media === 'video' || /\.(mp4|mov|webm)$/i.test(fileStr) || /video/i.test(String(r.model || ''));
      const kind = isVid ? 'video' : 'image';
      const model = r.model || (kind === 'video' ? 'muse-video-协议' : 'muse-image-协议');
      const st = String(r.status || 'succeeded');
      const ok = ['succeeded', 'completed', 'done'].includes(st);
      const sec = Number(r.elapsed_s || 0);
      const ts = String(r.ts || r.acceptedAt || '');
      if (ts.includes(todayStr) || ts.includes(todayCn)) todayCalls += 1;
      if (ok) succeeded += 1;
      else if (st !== 'processing') failed += 1;
      if (sec > 0) { sumSec += sec; secN += 1; }
      if (kind === 'video') videos += 1;
      else images += 1;
      bumpModel(model, kind, ok || st === 'processing', sec);
      recent.push({ ts, kind, model, provider: r.account || 'MuseProtocol', prompt: String(r.prompt || '').slice(0, 120), elapsedSec: sec, status: st });
    }

    for (const l of localLogs) {
      const kind = l.kind || 'text';
      const model = l.model || 'deepseek-chat';
      const st = String(l.status || 'succeeded');
      const ok = ['succeeded', 'ok', 'done'].includes(st);
      const sec = Number(l.elapsedSec || 0);
      const ts = String(l.ts || '');
      if (ts.includes(todayStr) || ts.includes(todayCn)) todayCalls += 1;
      if (ok) succeeded += 1;
      else failed += 1;
      if (kind === 'image') images += 1;
      else if (kind === 'video') videos += 1;
      else if (kind === 'audio') audios += 1;
      else texts += 1;
      bumpModel(model, kind, ok, sec);
      recent.push({ ts, kind, model, provider: l.provider || 'Potato Gateway', prompt: String(l.prompt || '').slice(0, 120), elapsedSec: sec, status: st });
    }

    const allCalls = protoRecords.length + localLogs.length;
    const byModel = Array.from(byModelMap.values())
      .map((m) => ({ model: m.model, kind: m.kind, count: m.count, succeeded: m.succeeded, failed: m.failed, avgSec: m.secN ? m.sumSec / m.secN : 0 }))
      .sort((a, b) => b.count - a.count);
    const accounts = (Array.isArray(protoData.accounts) ? protoData.accounts : []).map((a) => ({
      account: a.account || 'muse',
      total: Number(a.total || 0),
      today: Number(a.today_succeeded || 0) + Number(a.today_failed || 0),
      successRate: Number(a.success_rate ?? 100),
      loggedIn: Boolean(a.logged_in),
      active: Number(a.active || 0),
      lastUsed: a.last_used || '',
    }));

    return sendJson(res, 200, {
      ok: true,
      updatedAt: new Date().toISOString(),
      totals: {
        allCalls,
        todayCalls,
        succeeded,
        failed,
        successRate: allCalls > 0 ? (succeeded / Math.max(1, succeeded + failed)) * 100 : 100,
        avgElapsedSec: secN > 0 ? sumSec / secN : 0,
        images,
        videos,
        texts,
        audios,
      },
      byModel,
      accounts,
      customChannelsCount: loadCustomChannels().length,
      recent: recent.slice(0, 60),
    });
  }
  if (p === '/api/potato/connectors/app-launch' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const app = String(b.app || '');
    const launchCmd = (psCmd, label) => {
      spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      return sendJson(res, 200, { ok: true, message: `已启动 ${label}` });
    };
    if (app === 'comfyui') {
      const exe = [path.join(process.env.LOCALAPPDATA || '', 'Programs\\ComfyUI\\ComfyUI.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs\\Comfy Desktop\\Comfy Desktop.exe')].find((x) => x && fs.existsSync(x));
      if (!exe) return sendJson(res, 200, { ok: false, message: '未找到本机 ComfyUI Desktop 安装程序，请先填写远程 ComfyUI 地址' });
      return launchCmd(`Start-Process -FilePath '${exe.replace(/'/g, "''")}'`, 'ComfyUI Desktop（启动后约 10-20 秒监听 http://127.0.0.1:8000）');
    }
    if (app === 'deepseek_harness') {
      const exe = [path.join(process.env.LOCALAPPDATA || '', 'Programs\\DeepSeek Harness\\DeepSeek Harness.exe')].find((x) => x && fs.existsSync(x));
      if (!exe) return sendJson(res, 200, { ok: false, message: '未检测到本机 DeepSeek Harness 客户端，请填写接口地址' });
      return launchCmd(`Start-Process -FilePath '${exe.replace(/'/g, "''")}'`, 'DeepSeek Harness 桌面端');
    }
    if (app === 'gemini') {
      const exe = path.join(process.env.LOCALAPPDATA || '', 'google\\Gemini\\Gemini.exe');
      if (!fs.existsSync(exe)) return sendJson(res, 200, { ok: false, message: '未检测到本机 Gemini 客户端，请使用「打开 Chrome 登录 Gemini」' });
      return launchCmd(`Start-Process -FilePath '${exe.replace(/'/g, "''")}'`, 'Google Gemini 客户端');
    }
    if (app === 'antigravity') {
      const exe = [path.join(process.env.LOCALAPPDATA || '', 'Programs\\Antigravity\\Antigravity.exe')].find((x) => x && fs.existsSync(x));
      if (!exe) return sendJson(res, 200, { ok: false, message: '未检测到本机 Antigravity 客户端' });
      return launchCmd(`Start-Process -FilePath '${exe.replace(/'/g, "''")}'`, 'Antigravity 客户端');
    }
    if (app === 'chatgpt') {
      return launchCmd(`Start-Process 'explorer.exe' -ArgumentList 'shell:AppsFolder\\OpenAI.Codex_2p2nqsd0c76g0!App'`, '本机 ChatGPT / Codex 客户端');
    }
    return sendJson(res, 400, { ok: false, message: `未知应用: ${app}` });
  }
  if (p === '/api/potato/connectors/comfyui/prompt' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const base = String(b.url || 'http://127.0.0.1:8000').replace(/\/$/, '');
    try {
      const r = await fetch(`${base}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: b.prompt || b.workflow || {}, client_id: 'potato-workbench' }),
        signal: AbortSignal.timeout(15000),
      });
      const text = await r.text();
      return sendJson(res, r.status, { ok: r.ok, response: (() => { try { return JSON.parse(text); } catch { return text; } })() });
    } catch (e) {
      return sendJson(res, 502, { ok: false, error: e.message });
    }
  }
  if (p === '/api/potato/connectors/gemini-login' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const isChatGpt = b.target === 'chatgpt';
    const targetUrl = isChatGpt ? 'https://chatgpt.com/' : (b.target === 'aistudio' ? 'https://aistudio.google.com/apikey' : 'https://gemini.google.com/');
    const profileDir = path.resolve(__dirname, isChatGpt ? '../../../data/chatgpt-chrome-profile' : '../../../data/gemini-chrome-profile');
    fs.mkdirSync(profileDir, { recursive: true });
    const chromeCandidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    ];
    const chromeExe = chromeCandidates.find((c) => fs.existsSync(c));
    if (!chromeExe) return sendJson(res, 500, { ok: false, message: '未找到本机 Google Chrome' });
    const netFile = path.resolve(__dirname, '../../data/pool/data/muse-network.json');
    let proxyUrl = '';
    try { if (fs.existsSync(netFile)) proxyUrl = JSON.parse(fs.readFileSync(netFile, 'utf8')).proxy_url || ''; } catch {}
    const args = [`--user-data-dir=${profileDir}`, '--new-window', '--no-first-run', '--no-default-browser-check'];
    if (proxyUrl) args.push(`--proxy-server=${proxyUrl}`);
    args.push(targetUrl);
    try {
      const psCmd = `Start-Process -FilePath '${chromeExe.replace(/'/g, "''")}' -ArgumentList @(${args.map((a) => `'${a.replace(/'/g, "''")}'`).join(',')}) -WindowStyle Normal`;
      spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } catch {
      const child = spawn(chromeExe, args, { detached: true, stdio: 'ignore' });
      child.unref();
    }
    return sendJson(res, 200, { ok: true, message: `已在前台启动独立 Chrome 打开 ${targetUrl}${proxyUrl ? `（已挂代理 ${proxyUrl}）` : ''}，登录态将持久化保存`, profileDir, targetUrl, proxyUrl });
  }
  if (p === '/api/potato/backups') {
    const bDir = path.resolve(__dirname, '../../data/backups');
    fs.mkdirSync(bDir, { recursive: true });
    if (req.method === 'GET') {
      const items = fs.readdirSync(bDir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => {
          const full = path.join(bDir, f);
          const st = fs.statSync(full);
          let count = 0;
          try {
            const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
            count = Array.isArray(parsed.projects) ? parsed.projects.length : 0;
          } catch {}
          return { id: f, createdAt: st.mtime.toISOString(), bytes: st.size, projectCount: count };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return sendJson(res, 200, { ok: true, backups: items });
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const name = `backup-${stamp}.json`;
      const full = path.join(bDir, name);
      fs.writeFileSync(full, JSON.stringify({ createdAt: new Date().toISOString(), projects: body.projects || [], assets: body.assets || [] }, null, 2), 'utf8');
      const st = fs.statSync(full);
      return sendJson(res, 200, { ok: true, backup: { id: name, createdAt: st.mtime.toISOString(), bytes: st.size, projectCount: (body.projects || []).length } });
    }
  }
  if (p === '/api/potato/backups/restore' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const id = path.basename(String(body.id || ''));
    const full = path.resolve(__dirname, '../../data/backups', id);
    if (!id.endsWith('.json') || !fs.existsSync(full)) return sendJson(res, 404, { ok: false, error: '备份不存在' });
    const data = JSON.parse(fs.readFileSync(full, 'utf8'));
    return sendJson(res, 200, { ok: true, data });
  }
  if (p === '/api/potato/webdav/test' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const target = String(b.url || '').trim();
    if (!target) return sendJson(res, 200, { ok: false, message: '请先填写 WebDAV 地址' });
    try {
      const auth = b.username ? 'Basic ' + Buffer.from(`${b.username}:${b.password || ''}`).toString('base64') : '';
      const r = await fetch(target, {
        method: 'OPTIONS',
        headers: auth ? { Authorization: auth } : {},
        signal: AbortSignal.timeout(8000),
      });
      return sendJson(res, 200, { ok: r.ok || r.status === 207 || r.status === 405, status: r.status, message: r.ok || r.status === 207 ? `WebDAV 已连通（HTTP ${r.status}）` : `HTTP ${r.status}` });
    } catch (e) {
      return sendJson(res, 200, { ok: false, message: `连接失败：${e.message}` });
    }
  }

  // ==================== DeepSeek 对话总控画布编排引擎（支持 Harness :9230 / DeepSeek V3&R1 / 本机 Muse Spark 自动回退） ====================
  if (p === '/api/potato/chat/deepseek-orchestrate' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const userPrompt = String(b.prompt || '').trim();
    if (!userPrompt) return sendJson(res, 400, { ok: false, error: '请输入创作指令' });
    const engine = String(b.engine || 'deepseek-harness');
    const wfMode = String(b.workflowMode || 'auto');
    const ratio = String(b.ratio || '9:16');
    const seconds = Math.max(3, Math.min(10, Number(b.seconds || 5)));
    const existingCount = Number(b.existingCount || 0);

    // 读取已保存的 DeepSeek Harness / API 配置
    let savedCfg = {};
    try {
      const cfgFile = path.resolve(__dirname, '../../data/connectors.json');
      if (fs.existsSync(cfgFile)) savedCfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'))?.deepseek_harness || {};
    } catch {}
    const userKey = String(b.apiKey || savedCfg.apiKey || '').trim();
    const harnessBase = String(b.baseUrl || savedCfg.baseUrl || 'http://127.0.0.1:9230/v1').replace(/\/$/, '');

    // 自动识别意图（生图 / 视频 / 漫剧 / 电商）
    const inferredMode = wfMode !== 'auto'
      ? wfMode
      : (/漫剧|短剧|剧本|分镜|反转|配音|角色/.test(userPrompt)
          ? 'drama'
          : (/视频|动画|运镜|宣传片|大片|tvc|vlog|mv/i.test(userPrompt)
              ? 'video'
              : (/电商|主图|套图|商拍|详情页|商品/.test(userPrompt) ? 'ecommerce' : 'image')));

    const sysPrompt = [
      '你是 Zaojing Studio（开源借鉴 Toonflow / Loomic / wind-comic 架构）的 DeepSeek 画布总控导演 Agent。',
      '你的任务是把用户的一句话创作需求，编排成一个可直接在无限画布上自动执行的 DAG 节点图 JSON。',
      '严格只输出一个合法 JSON 对象，不要输出任何额外说明或 Markdown 围栏以外的文字。JSON 结构如下：',
      '{',
      '  "canvasTitle": "简洁中文画布标题（<=16字）",',
      '  "workflowType": "image | video | drama | ecommerce",',
      '  "summary": "用1-2句大白话说明自动编排了哪些节点和连线逻辑",',
      '  "script": "若是漫剧/视频则写完整分镜台词脚本，否则写简短视觉创意说明",',
      '  "nodes": [',
      '    { "key": "n1", "type": "text|image|video|audio", "title": "节点名", "prompt": "可直接喂给生图/生视频/TTS的精细提示词或台词", "ratio": "9:16|1:1|16:9", "seconds": 5, "voice": "zh-CN-XiaoyiNeural" }',
      '  ],',
      '  "connections": [ { "fromKey": "n1", "toKey": "n2" } ]',
      '}',
      '编排规则：',
      '1. image/ecommerce 模式：1 个 text 创意简报节点 + 2 个 image 生图节点（不同视角/卖点），text 分别连向 2 个 image。',
      '2. video 模式：1 个 text 分镜脚本节点 -> 1 个 image 电影首帧关键帧节点 -> 1 个 video 图生视频节点 + 1 个 audio 旁白配音节点。',
      '3. drama 漫剧模式：1 个 text 剧本与角色连戏锁节点 -> 2 个 image 关键镜分镜图节点 -> 1 个 video 漫剧动态镜节点 + 1 个 audio 情绪角色配音节点（台词生动有戏剧冲突）。',
      '4. image/video 的 prompt 必须是高质量画面描述（构图、光线、主体一致性、风格、无文字无水印），audio 的 prompt 必须是纯中文自然口播台词（20-45字）。',
    ].join('\n');

    const userMsg = `目标模式：${inferredMode}；画幅：${ratio}；视频单镜时长：${seconds}秒。\n用户需求：${userPrompt}`;

    const callChat = async (endpointUrl, modelName, key, timeoutMs = 28000) => {
      const hdrs = { 'Content-Type': 'application/json' };
      if (key) hdrs.Authorization = `Bearer ${key}`;
      const r = await fetch(endpointUrl, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: `${sysPrompt}\n\n---\n${userMsg}` }],
          temperature: 0.4,
          stream: false,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const txt = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${txt.slice(0, 140)}`);
      const j = JSON.parse(txt);
      const content = j?.choices?.[0]?.message?.content || j?.reply || '';
      if (!content.trim()) throw new Error('模型返回为空');
      return content;
    };

    const attempts = [];
    if (engine === 'deepseek-harness') {
      attempts.push({ name: 'DeepSeek Harness (:9230)', model: 'deepseek-chat', url: `${harnessBase}/chat/completions`, key: userKey || 'local-harness', timeout: 12000 });
      if (userKey) attempts.push({ name: 'DeepSeek V3 Official', model: 'deepseek-chat', url: 'https://api.deepseek.com/v1/chat/completions', key: userKey, timeout: 28000 });
      attempts.push({ name: '本机 Muse Spark（免 Key 回退）', model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 35000 });
    } else if (engine === 'deepseek-reasoner' || engine === 'deepseek-chat') {
      if (userKey) attempts.push({ name: engine === 'deepseek-reasoner' ? 'DeepSeek R1 Official' : 'DeepSeek V3 Official', model: engine, url: 'https://api.deepseek.com/v1/chat/completions', key: userKey, timeout: 35000 });
      attempts.push({ name: 'DeepSeek Harness (:9230)', model: 'deepseek-chat', url: `${harnessBase}/chat/completions`, key: userKey || 'local-harness', timeout: 10000 });
      attempts.push({ name: '本机 Muse Spark（免 Key 回退）', model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 35000 });
    } else {
      attempts.push({ name: '本机 Muse Spark（免 Key 直连）', model: 'muse-spark', url: 'http://127.0.0.1:3100/pool-api/v1/chat/completions', key: 'potato-pool-local-key', timeout: 35000 });
    }

    let rawReply = '';
    let usedProvider = '';
    let usedModel = '';
    const errors = [];
    for (const a of attempts) {
      try {
        rawReply = await callChat(a.url, a.model, a.key, a.timeout);
        usedProvider = a.name;
        usedModel = a.model;
        break;
      } catch (e) {
        errors.push(`${a.name}: ${e.message}`);
      }
    }

    // 解析 LLM 返回 JSON；若格式不严或全部上游忙，则保底生成结构化 DAG 模板
    let parsed = null;
    if (rawReply) {
      const fenced = rawReply.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidate = fenced ? fenced[1].trim() : rawReply.trim();
      const firstBrace = candidate.indexOf('{');
      const lastBrace = candidate.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        try { parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)); } catch {}
      }
    }

    if (!parsed || !Array.isArray(parsed.nodes) || !parsed.nodes.length) {
      if (!usedProvider) usedProvider = '本地智能导演模板';
      if (!usedModel) usedModel = engine;
      const baseTitle = userPrompt.slice(0, 14);
      if (inferredMode === 'drama') {
        parsed = {
          canvasTitle: `漫剧·${baseTitle}`,
          workflowType: 'drama',
          summary: `已自动编排 5 节点漫剧画布：剧本与角色连戏锁 → 2 镜关键帧生图 → 动态视频镜头 → 情绪角色配音。`,
          script: `镜1（开场冲突）：${userPrompt}\n镜2（情绪反转）：高张力特写推镜，节奏干脆利落。`,
          nodes: [
            { key: 'n1', type: 'text', title: '剧本与角色连戏锁', prompt: `【漫剧自动剧本】主题：${userPrompt}\n风格：国漫电影级光影、高情绪张力、角色造型全程一致。` },
            { key: 'n2', type: 'image', title: '镜1 · 冲突开场关键帧', prompt: `9:16 竖屏国漫电影级关键帧，${userPrompt}，主角面部特写与环境光影层次分明，赛璐璐细腻质感，无文字无水印`, ratio },
            { key: 'n3', type: 'image', title: '镜2 · 反转高潮关键帧', prompt: `9:16 竖屏国漫高潮反转镜头，紧接「${userPrompt}」的戏剧性反杀瞬间，强烈逆光轮廓与眼神特写，无文字无水印`, ratio },
            { key: 'n4', type: 'video', title: '动态漫剧镜头（图生视频）', prompt: `电影级缓慢推镜与微表情变化，紧扣主题：${userPrompt}，丝滑动画运镜`, ratio, seconds },
            { key: 'n5', type: 'audio', title: '角色情绪配音', prompt: `别急着下结论，刚才发生的一切，其实从一开始就在我的计划里。`, voice: 'zh-CN-XiaoyiNeural' },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n1', toKey: 'n3' },
            { fromKey: 'n2', toKey: 'n4' },
            { fromKey: 'n1', toKey: 'n5' },
          ],
        };
      } else if (inferredMode === 'video') {
        parsed = {
          canvasTitle: `视频·${baseTitle}`,
          workflowType: 'video',
          summary: `已自动编排 4 节点视频画布：创意脚本 → 电影首帧生图 → 图生视频镜头 → 同步解说配音。`,
          script: `镜头脚本：${userPrompt}`,
          nodes: [
            { key: 'n1', type: 'text', title: '视频分镜脚本', prompt: `【视频分镜策划】${userPrompt}\n运镜：丝滑推进 + 光影流转，时长 ${seconds}s。` },
            { key: 'n2', type: 'image', title: '首帧视觉定调图', prompt: `超清商业电影级首帧画面，${userPrompt}，专业棚拍与自然体积光，极致质感，无文字无水印`, ratio },
            { key: 'n3', type: 'video', title: '成片动态视频', prompt: `流畅商业电影运镜，主体稳定不形变，${userPrompt}`, ratio, seconds },
            { key: 'n4', type: 'audio', title: '质感解说配音', prompt: `细节决定质感，这一刻，把想象变成触手可及的真实画面。`, voice: 'zh-CN-YunxiNeural' },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n2', toKey: 'n3' },
            { fromKey: 'n1', toKey: 'n4' },
          ],
        };
      } else {
        parsed = {
          canvasTitle: `生图·${baseTitle}`,
          workflowType: inferredMode,
          summary: `已自动编排 3 节点生图画布：创意简报 → 主视觉生图 + 场景氛围延展图。`,
          script: `视觉创意：${userPrompt}`,
          nodes: [
            { key: 'n1', type: 'text', title: '视觉创意简报', prompt: `【自动化生图简报】${userPrompt}` },
            { key: 'n2', type: 'image', title: '主视觉精修图', prompt: `4K 商业摄影级主视觉，${userPrompt}，纯净质感布光与高级构图，无文字无水印`, ratio: ratio === '9:16' ? '3:4' : ratio },
            { key: 'n3', type: 'image', title: '氛围场景延展图', prompt: `4K 杂志编辑风氛围场景图，${userPrompt}，自然日光层次与景深虚化，无文字无水印`, ratio: ratio === '9:16' ? '3:4' : ratio },
          ],
          connections: [
            { fromKey: 'n1', toKey: 'n2' },
            { fromKey: 'n1', toKey: 'n3' },
          ],
        };
      }
    }

    // 统一按列排布画布坐标（左到右 DAG：text -> image -> video -> audio，绝不与已有节点重叠）
    const colOrder = { text: 0, image: 1, video: 2, audio: 3 };
    const colYCursor = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const yBase = existingCount > 0 ? Math.max(80, Math.ceil(existingCount / 3) * 380 + 120) : 80;
    const normNodes = parsed.nodes.slice(0, 8).map((n, i) => {
      const t = ['text', 'image', 'video', 'audio'].includes(n.type) ? n.type : 'image';
      const col = colOrder[t];
      const w = t === 'text' ? 280 : t === 'audio' ? 270 : 280;
      const h = t === 'text' ? 200 : t === 'audio' ? 160 : 240;
      const y = yBase + colYCursor[col];
      colYCursor[col] += h + 64;
      return {
        key: String(n.key || `n${i + 1}`),
        type: t,
        title: String(n.title || `${t} ${i + 1}`).slice(0, 26),
        prompt: String(n.prompt || userPrompt),
        ratio: String(n.ratio || ratio),
        seconds: Number(n.seconds || seconds),
        voice: String(n.voice || 'zh-CN-XiaoyiNeural'),
        x: 70 + col * 340,
        y,
        w,
        h,
      };
    });
    const validKeys = new Set(normNodes.map((n) => n.key));
    const normConns = (Array.isArray(parsed.connections) ? parsed.connections : [])
      .filter((c) => validKeys.has(c?.fromKey) && validKeys.has(c?.toKey) && c.fromKey !== c.toKey);

    return sendJson(res, 200, {
      ok: true,
      provider: usedProvider,
      modelUsed: usedModel,
      fallbackNote: errors.length ? errors[0] : '',
      plan: {
        canvasTitle: String(parsed.canvasTitle || `DeepSeek · ${userPrompt.slice(0, 12)}`),
        workflowType: String(parsed.workflowType || inferredMode),
        summary: String(parsed.summary || '已完成 DeepSeek 画布自动化编排'),
        script: String(parsed.script || ''),
        nodes: normNodes,
        connections: normConns,
      },
    });
  }
  if (p === '/api/potato/img-proxy' && req.method === 'GET') {
    const rawUrl = url.searchParams.get('url') || '';
    if (!/^https?:\/\//i.test(rawUrl)) return sendJson(res, 400, { error: 'invalid url' });
    const cacheDir = path.resolve(__dirname, '../../data/img-cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    const key = crypto.createHash('sha1').update(rawUrl).digest('hex');
    const metaFile = path.join(cacheDir, `${key}.meta.json`);
    const binFile = path.join(cacheDir, `${key}.bin`);
    const serveCached = () => {
      if (fs.existsSync(binFile) && fs.existsSync(metaFile)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
          const st = fs.statSync(binFile);
          if (st.size > 200) {
            res.writeHead(200, { 'Content-Type': meta.ct || 'image/jpeg', 'Content-Length': st.size, 'Cache-Control': 'public, max-age=604800, immutable' });
            fs.createReadStream(binFile).pipe(res);
            return true;
          }
        } catch {}
      }
      return false;
    };
    const serveFallbackSvg = () => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="#f4f4f6"/><rect x="196" y="116" width="88" height="64" rx="10" fill="none" stroke="#a1a1aa" stroke-width="2"/><circle cx="222" cy="138" r="7" fill="#a1a1aa"/><path d="M204 170l26-22 18 15 12-10 16 17" fill="none" stroke="#a1a1aa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="240" y="206" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#71717a">Prompt Preview</text></svg>`;
      const buf = Buffer.from(svg, 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=300' });
      res.end(buf);
    };
    if (serveCached()) return;
    const failedUntil = IMG_FAILED_UNTIL.get(key) || 0;
    if (failedUntil > Date.now()) return serveFallbackSvg();
    let proxyUrl = '';
    try {
      const netFile = path.resolve(__dirname, '../../data/pool/data/muse-network.json');
      if (fs.existsSync(netFile)) proxyUrl = JSON.parse(fs.readFileSync(netFile, 'utf8')).proxy_url || '';
    } catch {}
    if (!proxyUrl) proxyUrl = 'http://127.0.0.1:7897';
    const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
    const runCurl = (args) => new Promise((resolve) => {
      const ch = spawn(curlBin, args, { windowsHide: true });
      let hdr = '';
      ch.stdout.on('data', (d) => { hdr += d.toString('utf8'); });
      ch.on('close', (code) => resolve({ code, hdr }));
      ch.on('error', () => resolve({ code: 1, hdr: '' }));
    });
    const fetchOnce = async () => {
      const tmpFile = `${binFile}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
      const baseFlags = ['-sSL', '--ssl-no-revoke', '--connect-timeout', '4', '--max-time', '12', '-A', 'Mozilla/5.0', '-D', '-', '-o', tmpFile];
      const preferProxy = FOREIGN_IMG_HOST.test(rawUrl) && Boolean(proxyUrl);
      let r = preferProxy
        ? await runCurl([...baseFlags, '-x', proxyUrl, rawUrl])
        : await runCurl([...baseFlags, rawUrl]);
      if (r.code !== 0 || !fs.existsSync(tmpFile) || fs.statSync(tmpFile).size <= 200) {
        r = preferProxy
          ? await runCurl([...baseFlags, rawUrl])
          : (proxyUrl ? await runCurl([...baseFlags, '-x', proxyUrl, rawUrl]) : r);
      }
      if (r.code === 0 && fs.existsSync(tmpFile) && fs.statSync(tmpFile).size > 200) {
        const ctMatch = /content-type:\s*([^\r\n;]+)/gi;
        let ct = 'image/jpeg';
        let m;
        while ((m = ctMatch.exec(r.hdr)) !== null) ct = m[1].trim();
        if (!ct.startsWith('image/')) {
          try { fs.unlinkSync(tmpFile); } catch {}
          IMG_FAILED_UNTIL.set(key, Date.now() + 60000);
          return false;
        }
        try { fs.renameSync(tmpFile, binFile); } catch { fs.copyFileSync(tmpFile, binFile); try { fs.unlinkSync(tmpFile); } catch {} }
        fs.writeFileSync(metaFile, JSON.stringify({ ct, url: rawUrl }), 'utf8');
        IMG_FAILED_UNTIL.delete(key);
        return true;
      }
      try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch {}
      IMG_FAILED_UNTIL.set(key, Date.now() + 60000);
      return false;
    };
    let job = IMG_INFLIGHT.get(key);
    if (!job) {
      job = fetchOnce().finally(() => IMG_INFLIGHT.delete(key));
      IMG_INFLIGHT.set(key, job);
    }
    const ok = await job;
    if (ok && serveCached()) return;
    return serveFallbackSvg();
  }

  // ==================== 豆包 50 账号池（对齐 Muse 50 名额体验，slots 1-5 自动同步官方池） ====================
  if (p === '/api/potato/doubao/accounts' && req.method === 'GET') {
    const localList = loadDoubao50();
    let officialSlots = [];
    try {
      const okey = await resolveOfficialPoolKey();
      if (okey) {
        const rr = await fetch(`${OFFICIAL_POOL_BASE}/admin/doubao/status`, {
          headers: { Authorization: `Bearer ${okey}` },
          signal: AbortSignal.timeout(1500),
        });
        if (rr.ok) {
          const dj = await rr.json();
          officialSlots = Array.isArray(dj?.accounts) ? dj.accounts : [];
        }
      }
    } catch {}
    // 合并：保留已登录官方槽位(1-5) + 本地扩展槽位(最高50)
    const byId = new Map();
    for (const s of officialSlots) {
      if (s.logged_in || localList.some((x) => String(x.account) === String(s.account))) {
        byId.set(String(s.account), {
          id: String(s.account),
          account: String(s.account),
          label: s.label || `豆包账号 ${s.account}`,
          logged_in: Boolean(s.logged_in),
          enabled: s.enabled !== false,
          message: s.message || (s.logged_in ? '已登录可用' : '待登录'),
          source: 'official',
        });
      }
    }
    for (const item of localList) {
      const k = String(item.account || item.id);
      const prev = byId.get(k);
      byId.set(k, {
        ...item,
        id: k,
        account: k,
        logged_in: prev ? prev.logged_in || Boolean(item.logged_in) : Boolean(item.logged_in),
        enabled: item.enabled !== false,
      });
    }
    return sendJson(res, 200, { ok: true, max: 50, accounts: Array.from(byId.values()) });
  }
  if (p === '/api/potato/doubao/login' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const list = loadDoubao50();
    let accId = String(b.account || '').trim();
    if (!accId) {
      if (list.length >= 50) return sendJson(res, 400, { ok: false, message: '已达到 50 个豆包账号上限' });
      const used = new Set(list.map((x) => String(x.account)));
      for (let i = 1; i <= 50; i++) {
        if (!used.has(String(i))) { accId = String(i); break; }
      }
    }
    const label = String(b.label || '').trim() || `豆包-${accId}`;
    const existing = list.find((x) => String(x.account) === accId);
    if (!existing) {
      list.push({ id: accId, account: accId, label, logged_in: false, enabled: true, message: '等待在弹出窗口登录…', created_at: Math.floor(Date.now() / 1000) });
      saveDoubao50(list);
    } else if (b.label) {
      existing.label = label;
      saveDoubao50(list);
    }
    // 槽位 1..5 优先调用官方池登录窗口（登录即自动写 Cookie 并可用于生成）；槽位 6..50 启动干净持久化 Chrome 窗口
    const num = Number(accId);
    if (num >= 1 && num <= 5) {
      try {
        const okey = await resolveOfficialPoolKey();
        if (okey) {
          const rr = await fetch(`${OFFICIAL_POOL_BASE}/admin/doubao/login`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${okey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: accId }),
            signal: AbortSignal.timeout(4000),
          });
          if (rr.ok) {
            const dj = await rr.json();
            applyIconToNewChromeWin('豆包');
            return sendJson(res, 200, { ok: true, account: accId, label, message: dj?.message || `已弹出「${label}」豆包登录窗口（支持自动保存）` });
          }
        }
      } catch {}
    }
    // 启动独立持久化 Chrome 窗口（槽位 6-50 或回退）
    const chromeCandidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ];
    const chromeExe = chromeCandidates.find((x) => x && fs.existsSync(x));
    if (!chromeExe) return sendJson(res, 200, { ok: false, message: '未找到本机 Chrome / Edge 浏览器' });
    const profDir = path.join(DOUBAO_PROFILES_DIR, `acc-${accId}`);
    fs.mkdirSync(profDir, { recursive: true });
    const args = [`--user-data-dir=${profDir}`, '--no-first-run', '--no-default-browser-check', '--window-size=1080,760', '--app=https://www.doubao.com/chat/'];
    try {
      spawn(chromeExe, args, { detached: true, stdio: 'ignore' }).unref();
      applyIconToNewChromeWin('豆包');
      return sendJson(res, 200, { ok: true, account: accId, label, profileDir: profDir, message: `已弹出独立「${label}」豆包登录窗口（名额 ${list.length}/50），登录后点击检测即可启用` });
    } catch (e) {
      return sendJson(res, 500, { ok: false, message: `拉起登录窗口失败：${e.message}` });
    }
  }
  if (p === '/api/potato/doubao/check' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const accId = String(b.account || '1');
    const list = loadDoubao50();
    const num = Number(accId);
    if (num >= 1 && num <= 5) {
      try {
        const okey = await resolveOfficialPoolKey();
        if (okey) {
          const rr = await fetch(`${OFFICIAL_POOL_BASE}/admin/doubao/check`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${okey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: accId }),
            signal: AbortSignal.timeout(15000),
          });
          if (rr.ok) {
            const dj = await rr.json();
            const row = list.find((x) => String(x.account) === accId);
            if (row) {
              row.logged_in = Boolean(dj?.logged_in);
              row.message = dj?.logged_in ? '已登录可用' : (dj?.message || '未登录');
              saveDoubao50(list);
            }
            return sendJson(res, 200, dj);
          }
        }
      } catch {}
    }
    const profDir = path.join(DOUBAO_PROFILES_DIR, `acc-${accId}`);
    const hasCookies = fs.existsSync(path.join(profDir, 'Default', 'Network', 'Cookies')) || fs.existsSync(path.join(profDir, 'Default', 'Cookies'));
    const row = list.find((x) => String(x.account) === accId);
    if (row) {
      row.logged_in = hasCookies;
      row.message = hasCookies ? '独立持久化配置已就绪' : '尚未在窗口完成登录';
      saveDoubao50(list);
    }
    return sendJson(res, 200, { ok: true, account: accId, logged_in: hasCookies, message: hasCookies ? '独立持久化会话已就绪' : '尚未检测到登录会话' });
  }
  if (p.startsWith('/api/potato/doubao/accounts/') && (req.method === 'PATCH' || req.method === 'DELETE')) {
    const accId = decodeURIComponent(p.slice('/api/potato/doubao/accounts/'.length));
    let list = loadDoubao50();
    if (req.method === 'DELETE') {
      list = list.filter((x) => String(x.account) !== accId);
      saveDoubao50(list);
      return sendJson(res, 200, { ok: true, deleted: accId });
    }
    const b = await readJsonBody(req);
    const row = list.find((x) => String(x.account) === accId);
    if (row && typeof b.enabled === 'boolean') {
      row.enabled = b.enabled;
      saveDoubao50(list);
    }
    const num = Number(accId);
    if (num >= 1 && num <= 5) {
      try {
        const okey = await resolveOfficialPoolKey();
        if (okey) {
          await fetch(`${OFFICIAL_POOL_BASE}/admin/doubao/accounts/${accId}`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${okey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: b.enabled }),
            signal: AbortSignal.timeout(3000),
          });
        }
      } catch {}
    }
    return sendJson(res, 200, { ok: true, account: accId, enabled: b.enabled });
  }
  if (p === '/api/potato/media-files' && req.method === 'GET') {
    const files = [];
    if (fs.existsSync(EXPORTS_ROOT)) {
      for (const name of fs.readdirSync(EXPORTS_ROOT)) {
        const full = path.join(EXPORTS_ROOT, name);
        const st = fs.statSync(full);
        if (!st.isFile()) continue;
        const ext = path.extname(name).toLowerCase();
        if (['.mp4', '.webm', '.mov', '.png', '.jpg', '.jpeg', '.webp', '.mp3', '.wav'].includes(ext)) {
          const kind = ['.mp4', '.webm', '.mov'].includes(ext) ? 'video' : ['.mp3', '.wav'].includes(ext) ? 'audio' : 'image';
          files.push({ id: `exp-${name}`, title: name, kind, bytes: st.size, url: `/api/potato/export-file/${encodeURIComponent(name)}`, createdAt: st.mtime.toISOString() });
        }
      }
    }
    return sendJson(res, 200, { ok: true, files });
  }
  if (p === '/api/potato/analytics/report' && req.method === 'POST') {
    const b = await readJsonBody(req);
    const reportsDir = path.join(EXPORTS_ROOT, 'reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    const incoming = Array.isArray(b.files) ? b.files : [{ name: b.name || `report-${Date.now()}.md`, content: b.content || '' }];
    const saved = [];
    for (const f of incoming) {
      const safeName = path.basename(String(f.name || 'report.md')).replace(/[<>:"/\\|?*]+/g, '-');
      const full = path.join(reportsDir, safeName);
      const text = String(f.content || '');
      fs.writeFileSync(full, text, 'utf8');
      const st = fs.statSync(full);
      saved.push({
        name: safeName,
        bytes: st.size,
        fullPath: full,
        url: `/api/potato/export-file/reports/${encodeURIComponent(safeName)}`,
      });
    }
    return sendJson(res, 200, { ok: true, files: saved });
  }
  if (p.startsWith('/api/potato/export-file/') && req.method === 'GET') {
    const rawRel = decodeURIComponent(p.slice('/api/potato/export-file/'.length)).replace(/^\/+/, '');
    const subMatch = rawRel.match(/^(reports|uploads|muse-live-test|specs)\/(.+)$/);
    const full = subMatch
      ? path.join(EXPORTS_ROOT, subMatch[1], path.basename(subMatch[2]))
      : path.join(EXPORTS_ROOT, path.basename(rawRel));
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return sendJson(res, 404, { error: 'file not found' });
    const ext = path.extname(full).toLowerCase();
    const st = fs.statSync(full);
    const ct = ext === '.md' ? 'text/markdown; charset=utf-8' : (MIME[ext] || 'application/octet-stream');
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      const start = m ? Number(m[1]) : 0;
      const end = m && m[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
      res.writeHead(206, {
        'Content-Type': ct,
        'Content-Range': `bytes ${start}-${end}/${st.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
      });
      return fs.createReadStream(full, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': ct, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    return fs.createReadStream(full).pipe(res);
  }
  if (p === '/api/potato/projects') {
    const projFile = path.resolve(__dirname, '../../data/projects.json');
    fs.mkdirSync(path.dirname(projFile), { recursive: true });
    const loadList = () => {
      try { return fs.existsSync(projFile) ? JSON.parse(fs.readFileSync(projFile, 'utf8')) : []; } catch { return []; }
    };
    const saveList = (arr) => fs.writeFileSync(projFile, JSON.stringify(arr, null, 2), 'utf8');
    if (req.method === 'GET') {
      return sendJson(res, 200, { ok: true, projects: loadList() });
    }
    if (req.method === 'POST') {
      const b = await readJsonBody(req);
      const list = loadList();
      const item = {
        id: b.id || `prj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(b.title || '未命名项目').trim(),
        kind: String(b.kind || 'drama'), // drama | canvas | ecommerce | packaging | interior | video
        route: String(b.route || '/pipeline'),
        cover: String(b.cover || ''),
        summary: String(b.summary || ''),
        payload: b.payload || {},
        createdAt: b.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      const idx = list.findIndex((x) => x.id === item.id);
      if (idx >= 0) list[idx] = { ...list[idx], ...item, createdAt: list[idx].createdAt };
      else list.unshift(item);
      saveList(list.slice(0, 300));
      return sendJson(res, 200, { ok: true, project: item });
    }
  }
  if (p.startsWith('/api/potato/projects/') && req.method === 'DELETE') {
    const id = decodeURIComponent(p.slice('/api/potato/projects/'.length));
    const projFile = path.resolve(__dirname, '../../data/projects.json');
    const list = fs.existsSync(projFile) ? JSON.parse(fs.readFileSync(projFile, 'utf8')) : [];
    const next = list.filter((x) => x.id !== id);
    fs.writeFileSync(projFile, JSON.stringify(next, null, 2), 'utf8');
    return sendJson(res, 200, { ok: true, deleted: id });
  }

  if (p === '/api/potato/exports' && req.method === 'GET') {
    const list = [];
    if (fs.existsSync(EXPORTS_ROOT)) {
      for (const series of fs.readdirSync(EXPORTS_ROOT)) {
        const sDir = path.join(EXPORTS_ROOT, series);
        if (!fs.statSync(sDir).isDirectory()) continue;
        for (const ep of fs.readdirSync(sDir)) {
          const eDir = path.join(sDir, ep);
          if (!fs.statSync(eDir).isDirectory()) continue;
          const pubFile = path.join(eDir, 'publish.json');
          const hasVideo = fs.existsSync(path.join(eDir, '成片.mp4'));
          list.push({ series, episode: ep, dir: eDir, hasPublishJson: fs.existsSync(pubFile), hasVideo });
        }
      }
    }
    return sendJson(res, 200, { ok: true, exportsRoot: EXPORTS_ROOT, episodes: list });
  }

  if (p === '/api/potato/vpn-ports' && req.method === 'GET') {
    const candidates = [
      { port: 7897, name: 'Clash Verge' },
      { port: 54631, name: 'Clash Verge' },
      { port: 7890, name: 'Clash' },
      { port: 10808, name: 'v2rayN' },
      { port: 10809, name: 'v2rayN 旧版' },
      { port: 2080, name: 'NekoBox' },
      { port: 12334, name: 'Hiddify' },
      { port: 1080, name: 'Shadowsocks' },
    ];
    const results = await Promise.all(candidates.map(async (c) => ({ ...c, open: await checkTcpPort(c.port) })));
    return sendJson(res, 200, { ok: true, ports: results });
  }

  // 若本机已运行官方 MuseProtocol 新接口 (:18611)，把 /protocol-api/ 直连它（纯协议直连，无浏览器卡加载）
  if (p.startsWith('/protocol-api/')) {
    const okey = await resolveOfficialPoolKey();
    if (okey) {
      try {
        const alive = await fetch(`${OFFICIAL_PROTOCOL_BASE}/health`, {
          headers: { Authorization: `Bearer ${okey}` },
          signal: AbortSignal.timeout(800),
        });
        if (alive.ok) {
          return proxy(req, res, OFFICIAL_PROTOCOL_BASE, '/protocol-api/', { authorization: `Bearer ${okey}` });
        }
      } catch { /* fall back to local potato-protocol :28611 */ }
    }
  }

  // 若本机已运行官方 MusePool (:18610)，把核心生成接口、全部 /admin/*（账号池/豆包/代理/任务/保活）与记录直连实时池
  if (p.startsWith('/pool-api/')) {
    const sub = p.slice('/pool-api'.length);
    const isMuseLive =
      sub === '/v1/models' ||
      sub.startsWith('/v1/videos') ||
      sub.startsWith('/v1/images') ||
      sub.startsWith('/v1/chat') ||
      sub.startsWith('/v1/media') ||
      sub.startsWith('/admin/') ||
      sub === '/admin' ||
      sub.startsWith('/api/netcheck') ||
      sub.startsWith('/api/records');
    if (isMuseLive) {
      const okey = await resolveOfficialPoolKey();
      if (okey) {
        try {
          const alive = await fetch(`${OFFICIAL_POOL_BASE}/healthz`, { signal: AbortSignal.timeout(700) });
          if (alive.ok) {
            return proxy(req, res, OFFICIAL_POOL_BASE, '/pool-api/', { authorization: `Bearer ${okey}` });
          }
        } catch { /* fall back to local potato-pool :28610 */ }
      }
    }
  }

  for (const [prefix, base, strip] of PROXY_RULES) {
    if (p === prefix || p.startsWith(prefix)) return proxy(req, res, base, strip ? prefix : '');
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method_not_allowed' });
  serveStatic(req, res, p);
});

server.listen(PORT, HOST, () => {
  console.log(`[Potato web] http://${HOST}:${PORT}  root=${WEB_ROOT}`);
  console.log(`[Potato web] exports=${EXPORTS_ROOT}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { server.close(() => process.exit(0)); });
}
