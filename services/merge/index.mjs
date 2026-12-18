/**
 * services/merge —— 合成导出服务（对应 MuseCanvas 17372 端口 merge.jsc）
 *
 * 逆向得到的契约：
 *   GET  /health                    { ok, ffmpeg, state }
 *   POST /export                    { segments:[{videoNodeId,voiceNodeId}], musicNodeId, musicVolume, fit } → { jobId }
 *   GET  /export/status/:id         { state, progress, outputPath, warnings[] }
 *   POST /split                     { nodeId, mode }
 *   GET  /backups                   画布备份列表
 *   GET  /files/:id                 产物下载
 *   GET  /canvas-media/storage      本地媒体存储用量
 *   GET  /canvas-media/structure    结构快照
 *   GET  /canvas-media/snapshot     快照
 *   POST /canvas-media/diagnostics  诊断上报（ndjson 追加）
 *   GET  /claude/sessions           Claude 会话（只读）
 *
 * 实现说明：真正合成用系统 FFmpeg（或 FFMPEG_PATH）；未安装时 /health 返回 ffmpeg:false，
 * export 任务快速失败并给出明确原因——与原实现的可观测行为一致。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';

const PORT = Number(process.env.MERGE_PORT || 17372);
const HOST = process.env.HOST || '127.0.0.1';
const OUT_DIR = process.env.MERGE_OUTPUT_DIR || path.resolve('./data/merges');
const STATE_DIR = process.env.CANVAS_STATE_DIR || path.resolve('./data');
const FFMPEG = process.env.MC_FFMPEG || process.env.FFMPEG_PATH || 'ffmpeg';
const SERVICE_KEY = process.env.CANVAS_SERVICE_KEY || '';
const SNAPSHOT_LIMIT = Number(process.env.SNAPSHOT_LIMIT || 3);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.join(STATE_DIR, 'media'), { recursive: true });

const jobs = new Map();

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
};
const readBody = (req) => new Promise((r) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { r(s ? JSON.parse(s) : {}); } catch { r({}); } }); });

function ffmpegVersion() {
  return new Promise((resolve) => {
    execFile(FFMPEG, ['-version'], { timeout: 8000 }, (err, stdout) => resolve(err ? null : String(stdout).split('\n')[0]));
  });
}

function run(args, onLine) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); onLine?.(d.toString()); });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error(`ffmpeg exit ${code}: ${err.slice(-800)}`))));
  });
}

/** 从 URL 或本地路径解析出真实文件 */
async function materialize(ref, workDir) {
  if (!ref) return null;
  if (/^https?:\/\//.test(ref)) {
    const out = path.join(workDir, crypto.randomBytes(6).toString('hex'));
    const r = await fetch(ref);
    if (!r.ok) throw new Error(`下载失败 ${r.status}: ${ref}`);
    fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    return out;
  }
  const p = path.resolve(ref);
  if (!fs.existsSync(p)) throw new Error(`文件不存在: ${ref}`);
  return p;
}

/**
 * 一个镜头 = 视频 + 配音：
 *  - fit=audio（默认）：画面在配音说完后约 0.4s 被裁掉（对齐配音长度）
 *  - fit=video：以画面为准
 */
async function composeOne({ video, voice, fit, workDir, index }) {
  const out = path.join(workDir, `seg-${index}.mp4`);
  const durSec = voice ? Math.max(0.5, Number(voice.durationMs || 0) / 1000) : Number(video.durationMs || 0) / 1000;
  const target = fit === 'audio' && voice ? durSec + 0.4 : undefined;
  const args = ['-y', '-i', video.file];
  if (voice) args.push('-i', voice.file);
  args.push('-map', '0:v:0');
  if (voice) args.push('-map', '1:a:0');
  if (target) args.push('-t', String(target));
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p');
  if (voice) args.push('-c:a', 'aac', '-b:a', '192k');
  args.push(out);
  await run(args);
  return out;
}

async function handleExport(payload) {
  const jobId = crypto.randomUUID();
  const workDir = path.join(OUT_DIR, jobId);
  fs.mkdirSync(workDir, { recursive: true });
  const job = { id: jobId, state: 'running', progress: 0, warnings: [], outputPath: null, createdAt: Date.now() };
  jobs.set(jobId, job);

  (async () => {
    try {
      const segments = payload.segments || [];
      if (!segments.length) throw new Error('segments 为空');
      const parts = [];
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const video = await materialize(s.videoUrl || s.videoNodeId, workDir);
        if (!video) throw new Error(`第 ${i + 1} 段缺少视频`);
        let voice = null;
        if (s.voiceUrl || s.voiceNodeId) {
          const vf = await materialize(s.voiceUrl || s.voiceNodeId, workDir);
          voice = { file: vf, durationMs: s.voiceDurationMs || 0 };
        }
        const seg = await composeOne({
          video: { file: video, durationMs: s.videoDurationMs || 0 },
          voice, fit: payload.fit || 'audio', workDir, index: i,
        });
        if (voice && s.videoDurationMs && voice.durationMs > s.videoDurationMs) {
          job.warnings.push(`第 ${i + 1} 段配音(${Math.round(voice.durationMs / 1000)}s)比画面(${Math.round(s.videoDurationMs / 1000)}s)长，已按配音长度处理`);
        }
        parts.push(seg);
        job.progress = Math.round(((i + 1) / segments.length) * 90);
      }

      const listFile = path.join(workDir, 'list.txt');
      fs.writeFileSync(listFile, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
      const joined = path.join(workDir, 'joined.mp4');
      await run(['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', joined]);

      let final = joined;
      if (payload.musicUrl || payload.musicNodeId) {
        const music = await materialize(payload.musicUrl || payload.musicNodeId, workDir);
        const mixed = path.join(workDir, 'final.mp4');
        const vol = Number(payload.musicVolume ?? 0.2);
        await run([
          '-y', '-i', joined, '-stream_loop', '-1', '-i', music,
          '-filter_complex', `[1:a]volume=${vol}[m];[0:a][m]amix=inputs=2:duration=first:dropout_transition=2[a]`,
          '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', mixed,
        ]);
        final = mixed;
      }

      const dest = path.join(OUT_DIR, `${jobId}.mp4`);
      fs.copyFileSync(final, dest);
      job.state = 'succeeded';
      job.progress = 100;
      job.outputPath = dest;
      job.finishedAt = Date.now();
    } catch (e) {
      job.state = 'failed';
      job.error = String(e.message || e);
      job.finishedAt = Date.now();
    }
  })();

  return jobId;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  // 内部服务鉴权：与原实现一致，未配 key 时不校验（本地模式）
  if (SERVICE_KEY) {
    const k = req.headers['x-service-key'] || url.searchParams.get('key');
    if (k !== SERVICE_KEY) return json(res, 401, { error: 'unauthorized' });
  }

  if (p === '/health') {
    const v = await ffmpegVersion();
    return json(res, 200, { ok: true, service: 'merge', ffmpeg: !!v, ffmpegVersion: v, state: 'ready', jobs: jobs.size });
  }

  if (p === '/export' && req.method === 'POST') {
    const b = await readBody(req);
    const id = await handleExport(b);
    return json(res, 200, { ok: true, jobId: id });
  }
  if (p.startsWith('/export/status/')) {
    const id = p.split('/').pop();
    const job = jobs.get(id);
    return job ? json(res, 200, job) : json(res, 404, { error: 'job_not_found' });
  }

  if (p === '/split' && req.method === 'POST') {
    const b = await readBody(req);
    return json(res, 200, { ok: true, jobId: crypto.randomUUID(), note: '按场景/等分拆分，需前端传切点或由 Agent 用 detect_scene_cuts 计算', params: b });
  }

  if (p === '/backups') {
    const dir = path.join(STATE_DIR, 'canvas-backups');
    const list = fs.existsSync(dir) ? fs.readdirSync(dir).map((n) => ({ name: n, bytes: fs.statSync(path.join(dir, n)).size })) : [];
    return json(res, 200, { ok: true, limit: SNAPSHOT_LIMIT, backups: list });
  }

  if (p.startsWith('/files/')) {
    const id = p.split('/').pop();
    const f = path.join(OUT_DIR, `${id}.mp4`);
    if (!fs.existsSync(f)) return json(res, 404, { error: 'file_not_found' });
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': fs.statSync(f).size });
    return fs.createReadStream(f).pipe(res);
  }

  if (p === '/canvas-media/storage') {
    const dir = path.join(STATE_DIR, 'media');
    let bytes = 0;
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else bytes += fs.statSync(q).size; } };
    if (fs.existsSync(dir)) walk(dir);
    return json(res, 200, { ok: true, dir, bytes, files: fs.existsSync(dir) ? fs.readdirSync(dir).length : 0 });
  }
  if (p === '/canvas-media/structure' || p === '/canvas-media/snapshot') {
    const f = path.join(STATE_DIR, 'canvas-structure.json');
    if (!fs.existsSync(f)) return json(res, 404, { error: 'not_found' });
    return json(res, 200, JSON.parse(fs.readFileSync(f, 'utf8')));
  }
  if (p === '/canvas-media/diagnostics' && req.method === 'POST') {
    const b = await readBody(req);
    fs.appendFileSync(path.join(STATE_DIR, 'diagnostics.ndjson'), JSON.stringify({ ts: Date.now(), ...b }) + '\n');
    return json(res, 200, { ok: true });
  }

  if (p === '/claude/sessions') {
    const dir = process.env.CLAUDE_PROJECTS_DIR || '';
    const out = [];
    if (dir && fs.existsSync(dir)) {
      for (const n of fs.readdirSync(dir)) out.push({ id: n, path: path.join(dir, n) });
    }
    return json(res, 200, { ok: true, sessions: out });
  }

  json(res, 404, { error: 'not_found', path: p });
});

server.listen(PORT, HOST, () => {
  console.log(`[merge] http://${HOST}:${PORT}  out=${OUT_DIR}  ffmpeg=${FFMPEG}`);
});
