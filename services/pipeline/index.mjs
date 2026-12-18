/**
 * services/pipeline —— Potato 全自动 AI 漫剧生图/生视频/配音/合成流水线
 *
 * 融合开源能力：
 *  - MuseCanvas 原生规则：配音与媒体并发、fit=audio(+0.4s)、单镜原地重试、拆段复刻、尾帧续接
 *  - zenstory-ai/drama-skills (MIT)：12 套漫剧技能包、角色连戏锁（Consistency Lock）、先预览确认再批量消耗
 *  - LocalMiniDrama / AIComicBuilder (MIT/Apache-2.0)：首尾关键帧驱动（先批量生图 → 图生视频）、ComfyUI/Pool/商业多渠道路由、多角色情绪配音 + 字幕 + FFmpeg 成片
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const PORT = Number(process.env.PIPELINE_PORT || 27380);
const HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.PIPELINE_DATA || path.resolve('./data/pipeline');
const SKILLS_DIR = process.env.SKILLS_DIR || path.resolve('./data/skills');
const JOBS = path.join(DATA, 'jobs');
const MEDIA = path.join(DATA, 'media');
fs.mkdirSync(JOBS, { recursive: true });
fs.mkdirSync(MEDIA, { recursive: true });

const WEB_GATEWAY = process.env.WEB_GATEWAY_URL || `http://127.0.0.1:${process.env.WEB_PORT || 3100}`;
const POOL = process.env.POOL_URL || `${WEB_GATEWAY}/protocol-api`;
const POOL_FALLBACK = `${WEB_GATEWAY}/pool-api`;
const POOL_KEY = process.env.MUSE2API_KEY || 'potato-pool-local-key';
const TTS = process.env.TTS_URL || 'http://127.0.0.1:28613';
const MERGE = process.env.MERGE_URL || 'http://127.0.0.1:27372';
const PUBLISHER = process.env.PUBLISHER_URL || 'http://127.0.0.1:28612';
const PUBLISHER_KEY = process.env.MC_PUBLISHER_KEY || 'potato-pub-local-key';
const UP = {
  base: process.env.AGENT_UPSTREAM_BASEURL || '',
  key: process.env.AGENT_UPSTREAM_KEY || '',
  model: process.env.AGENT_UPSTREAM_MODEL || 'gpt-4o-mini',
};

const T = {
  videoWarnMs: 30 * 60 * 1000,
  voiceTimeoutMs: 10 * 60 * 1000,
  composeTimeoutMs: 10 * 60 * 1000,
  pollMs: 2500,
  maxImageConcurrent: Number(process.env.IMAGE_CONCURRENCY || 3),
  maxVideoConcurrent: Number(process.env.VIDEO_CONCURRENCY || 3),
  voiceTailGapSec: 1,
  composeTailPadSec: 0.4,
  musicVolume: 0.2,
};

const STYLE_PRESETS = {
  '2d-cel': '2D flat cel-shaded modern viral manju animation, crisp dark outlines, expressive facial acting, vivid studio lighting, vertical 9:16 composition, no text, no subtitles, no watermark',
  'anime-cinematic': 'high-budget Japanese anime film still, Makoto Shinkai atmospheric lighting, rich emotions, sharp character design, cinematic depth of field, no text, no subtitles',
  '3d-guoman': '3D Chinese donghua Unreal Engine 5 render, realistic silk & skin subsurface scattering, dramatic rim lighting, dynamic camera, no text, no subtitles',
  'realistic-drama': 'cinematic 4K short drama live-action film still, anamorphic lens, natural skin texture, moody lighting, expressive close-up acting, no text, no subtitles',
  'ink-wuxia': 'Chinese guofeng ink-wash xianxia animation, gold & teal palette, flowing robes, dramatic brush stroke atmosphere, no text, no subtitles',
};

const VOICE_POOL = [
  'zh-CN-XiaoyiNeural',
  'zh-CN-YunxiNeural',
  'zh-CN-YunjianNeural',
  'zh-CN-XiaoxiaoNeural',
  'zh-CN-YunyangNeural',
  'zh-CN-YunxiaNeural',
];

const uid = () => crypto.randomBytes(8).toString('hex');
const now = () => Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const json = (res, code, obj) => {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
};

const readBody = (req) =>
  new Promise((r) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => {
      try { r(s ? JSON.parse(s) : {}); } catch { r({}); }
    });
  });

async function api(url, opts = {}) {
  const r = await fetch(url, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const text = await r.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!r.ok) {
    throw new Error(`${r.status} ${typeof body === 'string' ? body.slice(0, 220) : JSON.stringify(body).slice(0, 220)}`);
  }
  return body;
}

const poolHeaders = () => (POOL_KEY ? { Authorization: `Bearer ${POOL_KEY}` } : {});

const clients = new Set();
function emit(job, event, data = {}) {
  persist(job);
  const line = `data: ${JSON.stringify({ jobId: job.id, event, at: now(), state: job.state, ...data })}\n\n`;
  for (const c of clients) {
    try { c.write(line); } catch { clients.delete(c); }
  }
}

const jobPath = (id) => path.join(JOBS, `${id}.json`);
const persist = (job) => {
  job.updatedAt = now();
  fs.writeFileSync(jobPath(job.id), JSON.stringify(job, null, 2), 'utf8');
};
const load = (id) => (fs.existsSync(jobPath(id)) ? JSON.parse(fs.readFileSync(jobPath(id), 'utf8')) : null);
const listJobs = () =>
  fs.readdirSync(JOBS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(JOBS, f), 'utf8')); } catch { return null; }
    })
    .filter(Boolean)
    .sort((a, b) => b.createdAt - a.createdAt);

function listInstalledSkills() {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  const out = [];
  for (const dir of fs.readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const skillMd = path.join(SKILLS_DIR, dir.name, 'SKILL.md');
    let title = dir.name;
    let desc = '';
    if (fs.existsSync(skillMd)) {
      const txt = fs.readFileSync(skillMd, 'utf8').slice(0, 1200);
      const dm = txt.match(/description:\s*["']?([^\r\n"']+)/i);
      if (dm) desc = dm[1].trim();
      const hm = txt.match(/^#\s+(.+)$/m);
      if (hm) title = hm[1].trim();
    }
    const source = dir.name.startsWith('short-drama') ? 'Zaojing Studio 漫剧技能' : 'Zaojing Studio 内置';
    out.push({ id: dir.name, title, description: desc || title, source });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

function wavDurationMs(buf) {
  try {
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return null;
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.toString('ascii', off, off + 4);
      const size = buf.readUInt32LE(off + 4);
      if (id === 'fmt ') {
        const byteRate = buf.readUInt32LE(off + 8 + 8);
        let p = off + 8 + size + (size % 2);
        while (p + 8 <= buf.length) {
          const id2 = buf.toString('ascii', p, p + 4);
          const size2 = buf.readUInt32LE(p + 4);
          if (id2 === 'data') return Math.round((size2 / byteRate) * 1000);
          p += 8 + size2 + (size2 % 2);
        }
      }
      off += 8 + size + (size % 2);
    }
    return null;
  } catch { return null; }
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: 180000 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message || '').slice(-400)));
      else resolve({ stdout, stderr });
    });
  });
}

/* ------------------------------------------------------------------ */
/* 智能漫剧剧本解析 + 角色连戏锁（Drama Skills / AIComicBuilder 范式） */
/* ------------------------------------------------------------------ */
function inferEmotionMeta(text, explicitMood = '') {
  const src = `${explicitMood} ${text}`;
  if (/强势|压迫|威胁|冷硬|不耐烦|怒|质问|训斥|威严/.test(src)) {
    return { emotion: explicitMood || '强势压迫、冷硬', expression: '挑眉冷笑、眼神凌厉、下巴微抬', camera: '微仰拍中近景推进', motion: '身体微前倾手指轻敲桌面，嘴角压迫感上扬' };
  }
  if (/错愕|惊讶|震惊|怀疑|不解|皱眉|什么|居然/.test(src)) {
    return { emotion: explicitMood || '错愕怀疑、眉头紧锁', expression: '瞳孔微缩、皱眉错愕、嘴微张', camera: '快速推近面部特写', motion: '微微后仰摇头，手部停顿，眼神惊疑不定' };
  }
  if (/举报|急切|严肃|违法|果断|坚定|权威|调查员|出动/.test(src)) {
    return { emotion: explicitMood || '坚定果断、紧迫专业', expression: '目光炯炯、神情严肃、语气斩钉截铁', camera: '平视稳定中景转特写', motion: '握紧手机/文件迅速起身记录，节奏干脆利落' };
  }
  if (/贪婪|自得|得意|敷衍|画饼|放松警惕|笑/.test(src)) {
    return { emotion: explicitMood || '贪婪自得、放松警惕', expression: '嘴角得意上扬、眼神发亮、放松大意', camera: '缓慢侧移中近景', motion: '伸手准备接过钞票，眼神锁定现金，浑然不觉危机' };
  }
  if (/平静|克制|顺从|暗藏|镇定|有底气|演戏/.test(src)) {
    return { emotion: explicitMood || '表面平静克制、暗藏锋芒', expression: '面色沉静、眼底闪过一丝锐利与底气', camera: '慢速推镜过肩镜头', motion: '微微颔首，眼神短暂停留后冷静转身' };
  }
  return { emotion: explicitMood || '自然叙事、情绪饱满', expression: '神态自然专注、微表情生动', camera: '电影感中景慢推', motion: '人物自然呼吸与手势动作，画面流畅稳定' };
}

function defaultCharacterLock(name, idx) {
  if (/女主|女|姐|妈|姑/i.test(name)) {
    return '26岁亚洲女性角色，干净利落现代穿搭，自然黑发，五官立体富有表现力，始终保持同一张脸与服饰';
  }
  if (/男主|主角|青年|男/i.test(name)) {
    return '25岁亚洲青年主角，简约衬衫配休闲外套，短发清爽，眉眼清秀富有表现力，始终保持同一张脸与服饰';
  }
  const presets = [
    '24岁亚洲青年主角，辨识度极高的五官，简约风衣配白T恤，固定发型与服饰',
    '28岁干练配角，深色西装外套，干净利落发型，固定五官特征与穿搭',
    '35岁沉稳角色，深蓝夹克，清晰面部轮廓，固定造型特征',
  ];
  return presets[idx % presets.length];
}

function parseManjuScript(rawScript, opts = {}) {
  const styleKey = opts.stylePreset || '2d-cel';
  const styleDesc = STYLE_PRESETS[styleKey] || STYLE_PRESETS['2d-cel'];
  const aspectRatio = opts.aspectRatio || '9:16';
  const sceneLock = opts.sceneLock || '现代明亮玻璃办公室 / 走廊拐角 / 政府办公桌，色调统一，写实光影层次';
  const userLocks = opts.characterLocks || {};
  const text = String(rawScript || '').trim();

  const rawShots = [];
  // 1) 检测时间戳块格式（如：00:00 - 00:05 | 角色名 ... 译文：... 语气情绪：...）
  const blockRegex = /(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})\s*[|｜]\s*([^\r\n]+)([\s\S]*?)(?=\d{2}:\d{2}\s*-\s*\d{2}:\d{2}\s*[|｜]|$)/g;
  let m;
  while ((m = blockRegex.exec(text)) !== null) {
    const timeRange = m[1].trim();
    const speaker = m[2].trim();
    const body = m[3].trim();
    const zhMatch = body.match(/译文[：:]\s*([^\r\n]+)/);
    const enMatch = body.match(/原文[：:]\s*([^\r\n]+)/);
    const moodMatch = body.match(/语气情绪[：:]\s*([^\r\n]+)/);
    const voiceText = (zhMatch?.[1] || enMatch?.[1] || body.split(/\r?\n/)[0] || '').trim();
    const moodText = (moodMatch?.[1] || '').trim();
    // 估算秒数
    let seconds = Number(opts.seconds || 6);
    const tm = timeRange.match(/(\d+):(\d+)\s*-\s*(\d+):(\d+)/);
    if (tm) {
      const s1 = Number(tm[1]) * 60 + Number(tm[2]);
      const s2 = Number(tm[3]) * 60 + Number(tm[4]);
      if (s2 > s1) seconds = Math.max(3, Math.min(12, s2 - s1 + 1));
    }
    if (voiceText) rawShots.push({ timeRange, speaker, voice: voiceText, enText: enMatch?.[1]?.trim() || '', mood: moodText, seconds });
  }

  // 2) 若非时间戳块格式，则按行解析（支持 "角色（情绪）：台词" 或纯分镜描述，自动剥离括号情绪防止拆成多个角色）
  if (!rawShots.length) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length >= 2);
    for (const line of lines.slice(0, 40)) {
      const sp = line.match(/^(?:第?\d+[镜幕]?\s*[：:.、-]?\s*)?([^：:，,。！？!?]{1,28})[：:]\s*(.+)$/);
      if (sp && !/^第?\d+镜$/.test(sp[1])) {
        const rawSpeaker = sp[1].trim();
        const moodMatch = rawSpeaker.match(/[（(]([^）)]+)[）)]/);
        const cleanSpeaker = rawSpeaker.replace(/[（(][^）)]*[）)]/g, '').trim() || '旁白';
        rawShots.push({
          speaker: cleanSpeaker,
          voice: sp[2].trim(),
          mood: moodMatch ? moodMatch[1].trim() : '',
          seconds: Number(opts.seconds || 6),
        });
      } else {
        rawShots.push({ speaker: '旁白', voice: line.replace(/^第?\d+[镜幕]\s*[：:.、-]\s*/, ''), mood: '', seconds: Number(opts.seconds || 6) });
      }
    }
  }

  // 抽取角色表 + 连戏锁 + 分配多角色音色
  const charMap = new Map();
  for (const s of rawShots) {
    const sp = s.speaker || '旁白';
    if (!charMap.has(sp)) {
      const idx = charMap.size;
      let voice = VOICE_POOL[idx % VOICE_POOL.length];
      if (/女|姐|妈|姑/i.test(sp)) voice = 'zh-CN-XiaoyiNeural';
      else if (/老板|总|官|长|警/i.test(sp)) voice = 'zh-CN-YunjianNeural';
      else if (/男|主角|哥|弟/i.test(sp)) voice = 'zh-CN-YunxiNeural';
      const lock = userLocks[sp] || defaultCharacterLock(sp, idx);
      charMap.set(sp, {
        name: sp,
        voice,
        consistencyLock: lock,
        turnaroundPrompt: `Character design sheet (front view, side view, 3/4 view, 4 facial expressions: neutral, angry, shocked, smirk), ${lock}, ${styleDesc}, clean white studio background`,
      });
    }
  }
  const characters = Array.from(charMap.values());

  const shots = rawShots.map((s, idx) => {
    const ch = charMap.get(s.speaker || '旁白');
    const em = inferEmotionMeta(s.voice, s.mood);
    const imagePrompt = [
      `Shot ${idx + 1} (${aspectRatio})`,
      `Character [${ch.name}]: ${ch.consistencyLock}`,
      `Expression & Emotion: ${em.expression} (${em.emotion})`,
      `Action: ${em.motion}`,
      `Scene: ${sceneLock}`,
      `Camera: ${em.camera}`,
      `Context beat: ${s.voice}`,
      `Style: ${styleDesc}`,
    ].join('; ');
    const videoPrompt = [
      `${em.camera}, ${ch.name} acting with ${em.expression}, ${em.motion}`,
      `emotion=${em.emotion}`,
      'smooth natural animation, strict character consistency with first frame, no subtitles, no text overlay, no watermark',
    ].join(', ');
    return {
      index: idx,
      timeRange: s.timeRange || `Shot ${idx + 1}`,
      speaker: ch.name,
      speakerVoice: ch.voice,
      voice: s.voice,
      enText: s.enText || '',
      emotion: em.emotion,
      expression: em.expression,
      camera: em.camera,
      seconds: s.seconds || Number(opts.seconds || 6),
      imagePrompt,
      video: videoPrompt,
    };
  });

  return {
    stylePreset: styleKey,
    aspectRatio,
    sceneLock,
    characters,
    shots,
    preview: {
      characterSheets: characters.length,
      keyframeImages: shots.length,
      videoClips: shots.length,
      voiceClips: shots.length,
      estimatedDurationSec: shots.reduce((a, b) => a + (b.seconds || 6), 0),
    },
  };
}

function splitScript(script) {
  return String(script)
    .split(/\n+|(?<=[。！？!?；;])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .slice(0, 60);
}

/* ------------------------------------------------------------------ */
/* 自动化生图引擎：Pool / ComfyUI / 自定义 OpenAI-Seedream-Gemini 渠道  */
/* ------------------------------------------------------------------ */
async function genImageViaComfyUI(baseUrl, prompt, aspectRatio, outFile) {
  const base = (baseUrl || 'http://127.0.0.1:8188').replace(/\/$/, '');
  const [w, h] = aspectRatio === '16:9' ? [1024, 576] : aspectRatio === '1:1' ? [1024, 1024] : [576, 1024];
  // 探测可用 checkpoint
  let ckpt = 'v1-5-pruned-emaonly.safetensors';
  try {
    const info = await api(`${base}/object_info/CheckpointLoaderSimple`);
    const list = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
    if (Array.isArray(list) && list.length) ckpt = list[0];
  } catch { /* use default */ }

  const workflow = {
    '3': { class_type: 'KSampler', inputs: { seed: Math.floor(Math.random() * 1e9), steps: 20, cfg: 7, sampler_name: 'euler', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
    '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } },
    '5': { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } },
    '6': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } },
    '7': { class_type: 'CLIPTextEncode', inputs: { text: 'text, watermark, subtitles, blurry, deformed face, extra fingers', clip: ['4', 1] } },
    '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
    '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'potato_manju', images: ['8', 0] } },
  };
  const submitted = await api(`${base}/prompt`, { method: 'POST', body: JSON.stringify({ prompt: workflow }) });
  const pid = submitted.prompt_id;
  if (!pid) throw new Error('ComfyUI 未返回 prompt_id');
  for (let i = 0; i < 90; i++) {
    await sleep(2000);
    const hist = await api(`${base}/history/${pid}`);
    const entry = hist?.[pid];
    const imgs = entry?.outputs?.['9']?.images;
    if (Array.isArray(imgs) && imgs.length) {
      const img = imgs[0];
      const viewUrl = `${base}/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || '')}&type=${encodeURIComponent(img.type || 'output')}`;
      const r = await fetch(viewUrl);
      if (!r.ok) throw new Error(`ComfyUI view ${r.status}`);
      fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
      return `/pipeline/media/${path.basename(outFile)}`;
    }
  }
  throw new Error('ComfyUI 生图超时（180s）');
}

async function genImage(job, shot, idx) {
  const item = (job.images.items[idx] ||= { index: idx, state: 'queued', attempts: 0 });
  item.state = 'running';
  item.startedAt = now();
  item.attempts += 1;
  emit(job, 'image.started', { index: idx, attempt: item.attempts });
  try {
    const provider = job.input.imageProvider || 'pool';
    const aspectRatio = job.input.aspectRatio || '9:16';
    const prompt = shot.imagePrompt || shot.video || shot.voice;
    const outFile = path.join(MEDIA, `${job.id}-img-${idx}.png`);

    if (provider === 'comfyui') {
      const url = await genImageViaComfyUI(job.input.comfyuiUrl, prompt, aspectRatio, outFile);
      item.state = 'succeeded';
      item.url = url;
      item.file = outFile;
      item.finishedAt = now();
      emit(job, 'image.succeeded', { index: idx, url });
      return;
    }

    const base = provider === 'custom' && job.input.imageBaseUrl
      ? job.input.imageBaseUrl.replace(/\/$/, '')
      : POOL;
    const key = provider === 'custom' && job.input.imageApiKey ? job.input.imageApiKey : POOL_KEY;
    const resKey = String(job.input.resolution || '720p').toLowerCase();
    const is4k = resKey.includes('4k') || resKey.includes('2160');
    const is2k = resKey.includes('2k') || resKey.includes('1440');
    const is1080 = resKey.includes('1080');
    const size = aspectRatio === '16:9'
      ? (is4k ? '3840x2160' : is2k ? '2560x1440' : is1080 ? '1920x1080' : '1280x720')
      : aspectRatio === '1:1'
        ? (is4k ? '4096x4096' : is2k ? '2048x2048' : '1024x1024')
        : (is4k ? '2160x3840' : is2k ? '1440x2560' : is1080 ? '1080x1920' : '720x1280');
    const body = {
      model: job.input.imageModel || 'muse-image-协议',
      prompt,
      size,
      aspect_ratio: aspectRatio,
      n: 1,
    };
    const normalizeImg = (u, originBase) => {
      if (!u) return '';
      if (u.startsWith('/v1/')) return `${originBase}${u}`;
      if (/^https?:\/\/(127\.0\.0\.1|localhost):18611\//i.test(u)) return u.replace(/^https?:\/\/(127\.0\.0\.1|localhost):18611/i, `${WEB_GATEWAY}/protocol-api`);
      if (/^https?:\/\/(127\.0\.0\.1|localhost):18610\//i.test(u)) return u.replace(/^https?:\/\/(127\.0\.0\.1|localhost):18610/i, `${WEB_GATEWAY}/pool-api`);
      return u;
    };
    let r = await api(`${base}/v1/images/generations`, {
      method: 'POST',
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      body: JSON.stringify(body),
    });
    if ((r?.id || r?.task_id) && !r?.data?.[0] && !r?.outputs?.[0]) {
      const tid = r.id || r.task_id;
      for (let k = 0; k < 90; k++) {
        await sleep(2500);
        if (job.canceled) throw new Error('canceled');
        const st = await api(`${base}/v1/images/tasks/${tid}`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
        const s = st.state || st.status;
        if (s === 'succeeded' || s === 'completed' || s === 'done') { r = st; break; }
        if (s === 'failed' || s === 'error') throw new Error(st.error || '生图任务失败');
      }
    }
    const first = r?.data?.[0] || r?.outputs?.[0] || r?.result?.data?.[0] || {};
    let imgUrl = normalizeImg(first.url || r?.url || '', base);
    if (!imgUrl && first.b64_json) {
      fs.writeFileSync(outFile, Buffer.from(first.b64_json, 'base64'));
      imgUrl = `/pipeline/media/${path.basename(outFile)}`;
      item.file = outFile;
    } else if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
      // 同步落盘本地副本，防止上游外链过期
      try {
        const dl = await fetch(imgUrl, { signal: AbortSignal.timeout(45000) });
        if (dl.ok) {
          fs.writeFileSync(outFile, Buffer.from(await dl.arrayBuffer()));
          item.file = outFile;
          item.remoteUrl = imgUrl;
          imgUrl = `/pipeline/media/${path.basename(outFile)}`;
        }
      } catch { /* keep remote url */ }
    }
    if (!imgUrl) throw new Error('生图接口未返回有效图片 URL/base64');
    item.state = 'succeeded';
    item.url = imgUrl;
    item.finishedAt = now();
    emit(job, 'image.succeeded', { index: idx, url: imgUrl });
  } catch (e) {
    item.state = 'failed';
    item.error = String(e.message || e);
    item.finishedAt = now();
    emit(job, 'image.failed', { index: idx, error: item.error });
  }
}

/* ------------------------------------------------------------------ */
/* 自动化生视频（首帧关键帧驱动 / 文生视频 / 本地 Ken Burns 回退）       */
/* ------------------------------------------------------------------ */
async function genKenBurnsFromImage(job, shot, idx, imgFile, durationSec) {
  const outMp4 = path.join(MEDIA, `${job.id}-kb-${idx}.mp4`);
  const isVert = (job.input.aspectRatio || '9:16') === '9:16';
  const resKey = String(job.input.resolution || '720p').toLowerCase();
  const [longEdge, shortEdge] = resKey.includes('4k') || resKey.includes('2160')
    ? [3840, 2160]
    : resKey.includes('2k') || resKey.includes('1440')
      ? [2560, 1440]
      : resKey.includes('1080')
        ? [1920, 1080]
        : [1280, 720];
  const W = isVert ? shortEdge : longEdge;
  const H = isVert ? longEdge : shortEdge;
  const frames = Math.max(48, Math.round(durationSec * 24));
  const vf = `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='min(zoom+0.0012,1.18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=24,format=yuv420p`;
  await runFfmpeg(['-y', '-loop', '1', '-i', imgFile, '-vf', vf, '-t', String(durationSec), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', outMp4]);
  return outMp4;
}

async function genVideo(job, shot, idx) {
  const item = (job.media.items[idx] ||= { index: idx, state: 'queued', attempts: 0 });
  item.state = 'running';
  item.startedAt = now();
  item.attempts += 1;
  emit(job, 'media.started', { index: idx, attempt: item.attempts });
  try {
    const imgItem = job.images?.items?.[idx];
    const provider = job.input.videoProvider || 'pool';

    // 纯本地 Ken Burns 关键帧动画模式（当已有关键帧图且选择 local-kenburns）
    if (provider === 'local-kenburns') {
      if (!imgItem?.file || !fs.existsSync(imgItem.file)) {
        throw new Error('local-kenburns 模式需要第 ' + (idx + 1) + ' 镜先有关键帧图片');
      }
      const dur = Math.max(3, Number(shot.seconds || job.input.seconds || 6));
      const outMp4 = await genKenBurnsFromImage(job, shot, idx, imgItem.file, dur);
      item.state = 'succeeded';
      item.file = outMp4;
      item.url = `http://127.0.0.1:${PORT}/media/${path.basename(outMp4)}`;
      item.finishedAt = now();
      emit(job, 'media.succeeded', { index: idx, url: item.url, mode: 'local-kenburns' });
      return;
    }

    const base = provider === 'custom' && job.input.videoBaseUrl
      ? job.input.videoBaseUrl.replace(/\/$/, '')
      : POOL;
    const key = provider === 'custom' && job.input.videoApiKey ? job.input.videoApiKey : POOL_KEY;
    const firstFrame = imgItem?.remoteUrl || (imgItem?.url && /^https?:\/\//i.test(imgItem.url) ? imgItem.url : undefined);
    const body = {
      prompt: `${shot.video}\n（画面中不要出现字幕、不要有人说话、严格保持角色脸部与服装一致）`,
      model: job.input.videoModel || 'muse-video-协议',
      seconds: shot.seconds || job.input.seconds || 5,
      duration: shot.seconds || job.input.seconds || 5,
      resolution: job.input.resolution || '720p',
      aspect_ratio: job.input.aspectRatio || '9:16',
      mode: firstFrame ? 'image_to_video' : 'reference',
      ...(firstFrame ? { image_url: firstFrame, first_frame_image: firstFrame } : {}),
    };
    const created = await api(`${base}/v1/videos`, {
      method: 'POST',
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      body: JSON.stringify(body),
    });
    const vidId = created.id || created.task_id;
    if (!vidId) throw new Error('生视频接口未返回任务 id');
    item.taskId = vidId;
    const deadline = now() + T.videoWarnMs;
    let warned = false;
    for (;;) {
      await sleep(T.pollMs);
      if (job.canceled) throw new Error('canceled');
      const st = await api(`${base}/v1/videos/${vidId}`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      });
      const vState = st.state || st.status;
      if (vState === 'succeeded' || vState === 'completed' || vState === 'done') {
        const rawList = [
          ...(st.outputs || []).map((o) => (typeof o === 'string' ? o : o?.url)),
          st.url,
          st.video_url,
          st.result?.url,
          st.result?.video_url,
        ].filter(Boolean);
        let remoteUrl = rawList[0] || `${base}/v1/videos/${vidId}/content`;
        if (remoteUrl.startsWith('/v1/')) remoteUrl = `${base}${remoteUrl}`;
        const outMp4 = path.join(MEDIA, `${job.id}-vid-${idx}.mp4`);
        try {
          const dl = await fetch(remoteUrl, { signal: AbortSignal.timeout(90000) });
          if (dl.ok) {
            fs.writeFileSync(outMp4, Buffer.from(await dl.arrayBuffer()));
            item.file = outMp4;
            item.url = `http://127.0.0.1:${PORT}/media/${path.basename(outMp4)}`;
          } else {
            item.url = remoteUrl;
          }
        } catch {
          item.url = remoteUrl;
        }
        item.state = 'succeeded';
        item.finishedAt = now();
        emit(job, 'media.succeeded', { index: idx, url: item.url });
        return;
      }
      if (vState === 'failed' || vState === 'error') throw new Error(st.error || '生成失败');
      if (!warned && now() > deadline) {
        warned = true;
        item.warning = '视频超过 30 分钟仍未完成';
        emit(job, 'media.slow', { index: idx, warning: item.warning });
      }
    }
  } catch (e) {
    // 若开启了自动降级且关键帧已出图，用真实 Ken Burns 兜底并明确标记 fallback
    const imgItem = job.images?.items?.[idx];
    if (job.input.fallbackKenBurns && imgItem?.file && fs.existsSync(imgItem.file)) {
      try {
        const dur = Math.max(3, Number(shot.seconds || job.input.seconds || 6));
        const outMp4 = await genKenBurnsFromImage(job, shot, idx, imgItem.file, dur);
        item.state = 'succeeded';
        item.file = outMp4;
        item.url = `http://127.0.0.1:${PORT}/media/${path.basename(outMp4)}`;
        item.warning = `视频 API 不可用（${String(e.message || e).slice(0, 80)}），已用关键帧动画合成`;
        item.finishedAt = now();
        emit(job, 'media.succeeded', { index: idx, url: item.url, fallback: true });
        return;
      } catch { /* fall through */ }
    }
    item.state = 'failed';
    item.error = String(e.message || e);
    item.finishedAt = now();
    emit(job, 'media.failed', { index: idx, error: item.error });
  }
}

/* ------------------------------------------------------------------ */
/* 多角色情绪配音（支持每镜不同说话人音色 + emotion/instructions 调制） */
/* ------------------------------------------------------------------ */
async function genVoice(job, shot, idx) {
  const item = (job.voice.items[idx] ||= { index: idx, state: 'queued', attempts: 0 });
  item.state = 'running';
  item.startedAt = now();
  item.attempts += 1;
  emit(job, 'voice.started', { index: idx, attempt: item.attempts });
  try {
    const body = {
      model: job.input.voiceModel || 'tts-1',
      input: shot.voice,
      voice: shot.speakerVoice || job.input.voice || 'zh-CN-XiaoyiNeural',
      instructions: shot.emotion || '',
      response_format: 'mp3',
      speed: job.input.speed || 1.0,
    };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), T.voiceTimeoutMs);
    const r = await fetch(`${TTS}/v1/audio/speech`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`TTS ${r.status} ${(await r.text()).slice(0, 160)}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const file = path.join(MEDIA, `${job.id}-voice-${idx}.mp3`);
    fs.writeFileSync(file, buf);
    item.state = 'succeeded';
    item.file = file;
    item.url = `/pipeline/media/${path.basename(file)}`;
    item.durationMs = wavDurationMs(buf) || Math.round(Math.max(1800, (shot.voice.length / 4.2) * 1000));
    item.finishedAt = now();
    emit(job, 'voice.succeeded', { index: idx, durationMs: item.durationMs, voice: body.voice });
  } catch (e) {
    item.state = 'failed';
    item.error = String(e.message || e);
    item.finishedAt = now();
    emit(job, 'voice.failed', { index: idx, error: item.error });
  }
}

async function compose(job) {
  job.compose = job.compose || { state: 'queued' };
  job.compose.state = 'running';
  emit(job, 'compose.started', {});
  try {
    const segments = [];
    for (let i = 0; i < job.shots.length; i++) {
      const v = job.media.items[i];
      const a = job.voice.items[i];
      if (!v?.url) throw new Error(`第 ${i + 1} 镜没有视频`);
      segments.push({
        videoUrl: v.url,
        voiceUrl: a?.file,
        voiceDurationMs: a?.durationMs || 0,
        videoDurationMs: (job.shots[i].seconds || job.input.seconds || 6) * 1000,
      });
    }
    const body = {
      segments,
      musicUrl: job.input.musicUrl || undefined,
      musicVolume: job.input.musicVolume ?? T.musicVolume,
      fit: job.input.fit || 'audio',
    };
    const created = await api(`${MERGE}/export`, { method: 'POST', body: JSON.stringify(body) });
    job.compose.jobId = created.jobId;
    const deadline = now() + T.composeTimeoutMs;
    for (;;) {
      await sleep(1500);
      if (job.canceled) throw new Error('canceled');
      const st = await api(`${MERGE}/export/status/${created.jobId}`);
      job.compose.progress = st.progress;
      if (st.state === 'succeeded') {
        job.compose.state = 'succeeded';
        job.compose.outputPath = st.outputPath;
        job.compose.warnings = st.warnings || [];
        emit(job, 'compose.succeeded', { outputPath: st.outputPath, warnings: job.compose.warnings });
        return;
      }
      if (st.state === 'failed') throw new Error(st.error || '合成失败');
      if (now() > deadline) throw new Error('合成超时（10 分钟）');
    }
  } catch (e) {
    job.compose.state = 'failed';
    job.compose.error = String(e.message || e);
    emit(job, 'compose.failed', { error: job.compose.error });
  }
}

async function publish(job) {
  if (!job.input.publish) return;
  job.publish = { state: 'running' };
  try {
    const targets = (job.input.publish.targets || []).map((t) => ({
      ...t,
      videoAssetId: job.compose.outputPath,
      mode: t.mode || 'confirm',
    }));
    const r = await api(`${PUBLISHER}/v1/publish`, {
      method: 'POST',
      headers: { 'x-publisher-key': PUBLISHER_KEY },
      body: JSON.stringify({ targets }),
    });
    job.publish = { state: 'submitted', result: r };
    emit(job, 'publish.submitted', { result: r });
  } catch (e) {
    job.publish = { state: 'failed', error: String(e.message || e) };
    emit(job, 'publish.failed', { error: job.publish.error });
  }
}

async function runLimited(tasks, limit) {
  const queue = [...tasks];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (;;) {
      const t = queue.shift();
      if (!t) return;
      await t();
    }
  });
  await Promise.all(workers);
}

/* ------------------------------------------------------------------ */
/* 主流程：剧本解析 → [可选批量生图] → 并发配音 + 图生视频 → FFmpeg 合成 */
/* ------------------------------------------------------------------ */
async function runJob(job) {
  job.state = 'running';
  job.images ||= { items: [] };
  emit(job, 'job.started', { shots: job.shots.length });

  // 1) 剧本与连戏锁解析
  if (!job.shots.length) {
    if (Array.isArray(job.input.shots) && job.input.shots.length) {
      job.shots = job.input.shots.map((x, i) => ({ index: i, ...x }));
    } else if (Array.isArray(job.input.script)) {
      job.shots = job.input.script.map((x, i) => ({
        index: i,
        voice: typeof x === 'string' ? x : x.voice,
        video: typeof x === 'string' ? x : (x.video || x.voice),
        imagePrompt: typeof x === 'object' ? (x.imagePrompt || x.video || x.voice) : x,
        speaker: typeof x === 'object' ? (x.speaker || '旁白') : '旁白',
        speakerVoice: typeof x === 'object' ? x.speakerVoice : undefined,
        emotion: typeof x === 'object' ? x.emotion : '',
        seconds: (typeof x === 'object' && x.seconds) || job.input.seconds || 6,
      }));
    } else {
      const parsed = parseManjuScript(job.input.script || job.input.topic || '', job.input);
      job.characters = parsed.characters;
      job.shots = parsed.shots;
    }
    persist(job);
  }
  emit(job, 'script.ready', { shots: job.shots.length });

  // 2) 若开启自动批量生图（关键帧驱动模式），先并发生成所有分镜关键帧
  const needImages = job.input.autoImage === true || job.input.stage === 'images-only';
  if (needImages) {
    const imgTasks = job.shots.map((s, i) => () => genImage(job, s, i));
    await runLimited(imgTasks, T.maxImageConcurrent);
    if (job.input.stage === 'images-only') {
      const okImgs = job.images.items.filter((x) => x?.state === 'succeeded').length;
      job.state = okImgs === job.shots.length ? 'images_ready' : 'failed';
      if (job.state === 'failed') job.error = `关键帧生图完成 ${okImgs}/${job.shots.length}，失败镜可单镜重绘`;
      emit(job, 'images.stage_done', { okImgs, total: job.shots.length });
      return;
    }
  }

  // 3) 配音与视频同时发起
  const needVoice = job.input.autoVoice !== false;
  const needVideo = job.input.autoVideo !== false && job.input.stage !== 'voice-only';
  const parallelGroups = [];
  if (needVoice) {
    parallelGroups.push(runLimited(job.shots.map((s, i) => () => genVoice(job, s, i)), 3));
  }
  if (needVideo) {
    parallelGroups.push(runLimited(job.shots.map((s, i) => () => genVideo(job, s, i)), T.maxVideoConcurrent));
  }
  await Promise.all(parallelGroups);

  if (job.input.stage === 'voice-only') {
    const okV = job.voice.items.filter((x) => x?.state === 'succeeded').length;
    job.state = okV === job.shots.length ? 'succeeded' : 'failed';
    emit(job, 'voice.stage_done', { okV, total: job.shots.length });
    return;
  }

  for (let i = 0; i < job.shots.length; i++) {
    const a = job.voice.items[i];
    const lens = (job.shots[i].seconds || 6) * 1000;
    if (a?.durationMs && a.durationMs > lens) {
      (job.warnings ||= []).push(`第 ${i + 1} 句配音 ${Math.round(a.durationMs / 1000)}s 比镜头 ${Math.round(lens / 1000)}s 长`);
    }
  }

  const allVideoOk = job.media.items.length === job.shots.length && job.media.items.every((x) => x?.state === 'succeeded');
  if (!allVideoOk) {
    job.state = 'failed';
    job.error = '部分镜头视频生成失败（失败项已保留，可修改提示词后单镜重绘）';
    emit(job, 'job.failed', { error: job.error });
    return;
  }

  // 4) 合成
  await compose(job);
  if (job.compose?.state !== 'succeeded') {
    job.state = 'failed';
    job.error = '合成失败';
    emit(job, 'job.failed', { error: job.error });
    return;
  }

  // 5) 发布（可选）
  await publish(job);

  job.state = 'succeeded';
  emit(job, 'job.succeeded', { outputPath: job.compose.outputPath, warnings: job.warnings || [] });
}

async function replica(job) {
  job.state = 'running';
  emit(job, 'replica.started', {});
  const segs = job.input.segments || [];
  job.shots = segs.map((s, i) => ({ index: i, voice: s.voice || '', video: s.prompt || job.input.prompt || '', seconds: s.seconds || 6 }));
  await runLimited(job.shots.map((s, i) => () => genVideo(job, s, i)), T.maxVideoConcurrent);
  job.state = job.media.items.every((x) => x?.state === 'succeeded') ? 'succeeded' : 'failed';
  emit(job, 'replica.done', { state: job.state, segments: job.media.items.length });
}

async function tailContinue(job) {
  job.state = 'running';
  emit(job, 'tail.started', {});
  const prompts = job.input.prompts?.length ? job.input.prompts : [job.input.prompt || '自然续接上一段的结尾'];
  job.shots = prompts.map((p, i) => ({ index: i, voice: '', video: p, seconds: job.input.seconds || 6 }));
  await runLimited(job.shots.map((s, i) => () => genVideo(job, s, i)), 2);
  job.state = job.media.items.every((x) => x?.state === 'succeeded') ? 'succeeded' : 'failed';
  emit(job, 'tail.done', { state: job.state });
}

/* ------------------------------------------------------------------ */
/* HTTP 路由                                                          */
/* ------------------------------------------------------------------ */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type,authorization');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (p === '/health') {
    return json(res, 200, {
      ok: true,
      service: 'pipeline',
      jobs: listJobs().length,
      skills: listInstalledSkills().length,
      styles: Object.keys(STYLE_PRESETS),
      timeouts: T,
    });
  }

  if (p === '/v1/skills' && req.method === 'GET') {
    return json(res, 200, { ok: true, skills: listInstalledSkills(), styles: STYLE_PRESETS });
  }

  if (p === '/v1/storyboard/parse' && req.method === 'POST') {
    const b = await readBody(req);
    if (!b.script) return json(res, 400, { ok: false, error: '需要 script 文本' });
    const parsed = parseManjuScript(b.script, b);
    return json(res, 200, { ok: true, ...parsed });
  }

  if (p.startsWith('/media/') && req.method === 'GET') {
    const fname = path.basename(decodeURIComponent(p.slice('/media/'.length)));
    const fp = path.join(MEDIA, fname);
    if (!fs.existsSync(fp)) return json(res, 404, { ok: false, error: 'media_not_found' });
    const ext = path.extname(fp).toLowerCase();
    const ct = ext === '.png' ? 'image/png' : ext === '.jpg' ? 'image/jpeg' : ext === '.mp3' ? 'audio/mpeg' : ext === '.wav' ? 'audio/wav' : ext === '.mp4' ? 'video/mp4' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Access-Control-Allow-Origin': '*' });
    return fs.createReadStream(fp).pipe(res);
  }

  if (p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.add(res);
    const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 15000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }

  if (p === '/v1/jobs' && req.method === 'GET') {
    return json(res, 200, {
      ok: true,
      jobs: listJobs().slice(0, 50).map((j) => ({
        id: j.id,
        state: j.state,
        shots: j.shots?.length || 0,
        imagesOk: (j.images?.items || []).filter((x) => x?.state === 'succeeded').length,
        mediaOk: (j.media?.items || []).filter((x) => x?.state === 'succeeded').length,
        voiceOk: (j.voice?.items || []).filter((x) => x?.state === 'succeeded').length,
        createdAt: j.createdAt,
      })),
    });
  }

  if (p === '/v1/jobs' && req.method === 'POST') {
    const b = await readBody(req);
    if (!b.script && !b.topic && !Array.isArray(b.shots)) {
      return json(res, 400, { ok: false, error: '需要 script、topic 或 shots' });
    }
    const job = {
      id: uid(),
      createdAt: now(),
      state: 'queued',
      input: b,
      characters: b.characters || [],
      shots: [],
      images: { items: [] },
      media: { items: [] },
      voice: { items: [] },
      log: [],
      warnings: [],
    };
    persist(job);
    runJob(job).catch((e) => { job.state = 'failed'; job.error = String(e.message || e); persist(job); });
    return json(res, 200, { ok: true, jobId: job.id, shots: Array.isArray(b.shots) ? b.shots.length : splitScript(b.script || b.topic || '').length });
  }

  if (p.startsWith('/v1/jobs/')) {
    const parts = p.split('/').filter(Boolean);
    const id = parts[2];
    const job = load(id);
    if (!job) return json(res, 404, { ok: false, error: 'job_not_found' });
    const rest = parts.slice(3).join('/');

    if (!rest && req.method === 'GET') {
      const progress = {
        images: `${(job.images?.items || []).filter((x) => x?.state === 'succeeded').length}/${job.shots.length}`,
        media: `${(job.media?.items || []).filter((x) => x?.state === 'succeeded').length}/${job.shots.length}`,
        voice: `${(job.voice?.items || []).filter((x) => x?.state === 'succeeded').length}/${job.shots.length}`,
        compose: job.compose?.state || 'pending',
      };
      return json(res, 200, { ok: true, job, progress });
    }
    if (rest === 'cancel' && req.method === 'POST') {
      job.canceled = true;
      job.state = 'canceled';
      persist(job);
      return json(res, 200, { ok: true });
    }
    if (rest === 'retry' && req.method === 'POST') {
      const b = await readBody(req);
      const step = b.step || 'all';
      const idx = Number.isInteger(b.index) ? b.index : null;
      job.images ||= { items: [] };
      if (idx !== null && job.shots[idx]) {
        if (b.imagePrompt) job.shots[idx].imagePrompt = b.imagePrompt;
        if (b.videoPrompt) job.shots[idx].video = b.videoPrompt;
        if (b.voiceText) job.shots[idx].voice = b.voiceText;
      }
      const targets = idx === null ? job.shots.map((_, i) => i) : [idx];
      if (step === 'image' || step === 'all') {
        for (const i of targets) {
          if (idx !== null || job.images.items[i]?.state !== 'succeeded') {
            job.images.items[i] = { index: i, state: 'queued', attempts: job.images.items[i]?.attempts || 0 };
          }
        }
      }
      if (step === 'media' || step === 'all') {
        for (const i of targets) {
          if (idx !== null || job.media.items[i]?.state !== 'succeeded') {
            job.media.items[i] = { index: i, state: 'queued', attempts: job.media.items[i]?.attempts || 0 };
          }
        }
      }
      if (step === 'voice' || step === 'all') {
        for (const i of targets) {
          if (idx !== null || job.voice.items[i]?.state !== 'succeeded') {
            job.voice.items[i] = { index: i, state: 'queued', attempts: job.voice.items[i]?.attempts || 0 };
          }
        }
      }
      job.state = 'running';
      job.canceled = false;
      persist(job);
      (async () => {
        if (step === 'image' || step === 'all') {
          await runLimited(targets.filter((i) => job.images.items[i]?.state === 'queued').map((i) => () => genImage(job, job.shots[i], i)), T.maxImageConcurrent);
        }
        if (step === 'media' || step === 'all') {
          await runLimited(targets.filter((i) => job.media.items[i]?.state === 'queued').map((i) => () => genVideo(job, job.shots[i], i)), T.maxVideoConcurrent);
        }
        if (step === 'voice' || step === 'all') {
          await runLimited(targets.filter((i) => job.voice.items[i]?.state === 'queued').map((i) => () => genVoice(job, job.shots[i], i)), 3);
        }
        if (step === 'compose' || step === 'all') await compose(job);
        const anyFail =
          (step === 'image' && targets.some((i) => job.images.items[i]?.state === 'failed')) ||
          (step === 'media' && targets.some((i) => job.media.items[i]?.state === 'failed')) ||
          (step === 'voice' && targets.some((i) => job.voice.items[i]?.state === 'failed')) ||
          ((step === 'compose' || step === 'all') && job.compose?.state !== 'succeeded');
        job.state = anyFail ? 'failed' : 'succeeded';
        persist(job);
      })().catch(() => {});
      return json(res, 200, { ok: true, retrying: step, index: idx });
    }
    return json(res, 404, { ok: false, error: 'not_found' });
  }

  if (p === '/v1/replica' && req.method === 'POST') {
    const b = await readBody(req);
    const job = { id: uid(), createdAt: now(), state: 'queued', input: b, shots: [], images: { items: [] }, media: { items: [] }, voice: { items: [] }, warnings: [] };
    persist(job);
    replica(job).catch((e) => { job.state = 'failed'; job.error = String(e.message || e); persist(job); });
    return json(res, 200, { ok: true, jobId: job.id });
  }

  if (p === '/v1/tail-continue' && req.method === 'POST') {
    const b = await readBody(req);
    const job = { id: uid(), createdAt: now(), state: 'queued', input: b, shots: [], images: { items: [] }, media: { items: [] }, voice: { items: [] }, warnings: [] };
    persist(job);
    tailContinue(job).catch((e) => { job.state = 'failed'; job.error = String(e.message || e); persist(job); });
    return json(res, 200, { ok: true, jobId: job.id });
  }

  json(res, 404, { ok: false, error: 'not_found', path: p });
});

server.listen(PORT, HOST, () => {
  console.log(`[pipeline] http://${HOST}:${PORT} (skills=${listInstalledSkills().length})`);
  console.log(`[pipeline] pool=${POOL} tts=${TTS} merge=${MERGE} publisher=${PUBLISHER}`);
});
