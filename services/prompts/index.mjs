/**
 * services/prompts —— 提示词库服务（对应前端的提示词中心 + prompt_source_store_v2）
 *
 * 逆向依据：
 *   * 前端 7 个内置 bundle：/assets/local-prompts-*.js，每个是 `export default "<JSON 字符串>"`，
 *     条目字段：id / sourceId / title / prompt / description / coverUrl / referenceImageUrls[] /
 *     tags[] / author / sourceUrl / createdAt / imageMode / imageModel / prompt_zh / title_zh / category_zh
 *   * 实测总数 1747，13 个分类（创意趣味309 人像写真257 海报广告252 插画绘本190 动漫手办141
 *     电商商品131 文字排版128 摄影风格103 场景建筑71 其他69 漫画漫剧50 品牌Logo25 表情贴纸21）
 *   * 来源对象（localStorage infinite-canvas:prompt_source_store_v2，实测 14 个）：
 *     { id:"muse-zh:xxx", name, url:"/assets/local-prompts-*.js", homepage, enabled, builtIn }
 *   * 拉取后写 IndexedDB prompt_cache，并记录"上次成功时间/条数/状态"
 *
 * 本服务把"数据 + 来源 + 检索 + 缓存"搬到服务端，前端只做展示。
 *   GET  /v1/sources              来源与状态
 *   POST /v1/sources/:id/refresh  拉取（内置源读本地文件；自定义源走 http）
 *   GET  /v1/prompts              ?q=&category=&tag=&page=&pageSize=
 *   GET  /v1/prompts/:id
 *   POST /v1/prompts/:id/copy     计数
 *   POST /v1/prompts/:id/save     转成资产（返回资产对象，前端再入库）
 *   GET  /v1/categories  /v1/tags
 *   POST /v1/import               一次性导入 prompts.json（1747 条）
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PROMPTS_PORT || 17381);
const HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.PROMPTS_DATA || path.resolve('./data/prompts');
const ASSETS = process.env.PROMPTS_ASSETS_DIR || path.resolve('./web/assets');
const STORE = path.join(DATA, 'prompts.json');
const SOURCES = path.join(DATA, 'sources.json');
fs.mkdirSync(DATA, { recursive: true });

/** 内置源（与实测 prompt_source_store_v2 一致，多给几个别名源） */
const BUILTIN = [
  { id: 'muse-zh:banana-prompt-quicker', name: 'Banana 快捷提示词（glidea）', file: 'local-prompts-banana-prompt-quicker', homepage: 'https://glidea.github.io/banana-prompt-quicker/', builtIn: true, enabled: true },
  { id: 'muse-zh:davidwu', name: 'GPT 图片提示词（DavidWu）', file: 'local-prompts-davidwu-gpt-image2-prompts', homepage: 'https://github.com/davidwuw0811-boop/awesome-gpt-image2-prompts', builtIn: true, enabled: true },
  { id: 'muse-zh:freestylefly', name: 'GPT 图片提示词（Freestylefly）', file: 'local-prompts-freestylefly-gpt-image-2', homepage: 'https://github.com/freestylefly/awesome-gpt-image-2', builtIn: true, enabled: true },
  { id: 'muse-zh:youmind-gpt-image', name: 'GPT 图片提示词（YouMind）', file: 'local-prompts-youmind-gpt-image-2', homepage: 'https://github.com/YouMind-OpenLab/awesome-gpt-image-2', builtIn: true, enabled: true },
  { id: 'muse-zh:youmind-nano-banana', name: 'Nano Banana 提示词（YouMind）', file: 'local-prompts-youmind-nano-banana-pro', homepage: 'https://github.com/YouMind-OpenLab/awesome-nano-banana-pro-prompts', builtIn: true, enabled: true },
  { id: 'muse-zh:awesome-gpt-image', name: 'GPT 图片提示词（ZeroLu）', file: 'local-prompts-awesome-gpt-image', homepage: 'https://github.com/ZeroLu/awesome-gpt-image', builtIn: true, enabled: true },
  { id: 'muse-zh:awesome-gpt4o', name: 'GPT4o 图片提示词（ImgEdify）', file: 'local-prompts-awesome-gpt4o-image-prompts', homepage: 'https://github.com/ImgEdify/Awesome-GPT4o-Image-Prompts', builtIn: true, enabled: true },
];

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
};
const body = (req) => new Promise((r) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { r(s ? JSON.parse(s) : {}); } catch { r({}); } }); });

/* ---------------- 存储 ---------------- */
let items = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : [];
let sources = fs.existsSync(SOURCES)
  ? JSON.parse(fs.readFileSync(SOURCES, 'utf8'))
  : BUILTIN.map((b) => ({ id: b.id, name: b.name, url: b.file, homepage: b.homepage, builtIn: true, enabled: true, count: 0, status: '未同步', lastOkAt: null }));

const saveStore = () => fs.writeFileSync(STORE, JSON.stringify(items), 'utf8');
const saveSources = () => fs.writeFileSync(SOURCES, JSON.stringify(sources, null, 2), 'utf8');

/* ---------------- 索引与语义标签匹配 ---------------- */
const norm = (s) => String(s || '').toLowerCase();
const TAG_SYNONYMS = {
  '3d': ['3d', '手办', '潮玩', '立体', '盲盒', 'c4d', 'blender', '渲染', '粘土', '雕塑'],
  '写实': ['写实', '摄影', '实拍', '真实', '照片', 'photo', 'realistic', '人像'],
  '商业': ['商业', '电商', '广告', '商品', '产品', '棚拍', '品牌', '海报'],
  '电商': ['电商', '商品', '主图', '产品', '商拍', '详情页', '棚拍'],
  '产品': ['产品', '商品', '工业设计', '包装', '香水', '耳机', '护肤', '瓶'],
  '海报': ['海报', '广告', '文字排版', '封面', '宣传', 'poster', 'banner'],
  '插画': ['插画', '绘本', '手绘', '水彩', '油画', '扁平', 'illustration'],
  '动漫': ['动漫', '漫画', '漫剧', '二次元', '手办', '国漫', 'anime', '分镜'],
  '漫剧': ['漫剧', '漫画', '分镜', '动漫', '国漫', '角色三视图', '四宫格'],
  '品牌': ['品牌', 'logo', 'vi', '标志', '包装', '视觉识别'],
  '包装': ['包装', '礼盒', '刀版', '纸盒', '瓶身', '标签', 'packaging'],
  '室内': ['室内', '家居', '客厅', '软装', '建筑', '空间', 'interior'],
  '建筑': ['建筑', '场景建筑', '室内', '空间', '街景', 'architecture'],
  '人像': ['人像', '写真', '模特', '肖像', '穿搭', 'portrait'],
  '摄影': ['摄影', '棚拍', '光影', '胶片', '电影', '静物', 'photo'],
  'ui': ['ui', '界面', '图标', 'icon', 'app', '网页', '卡片', '仪表盘'],
  '国风': ['国风', '国潮', '中式', '水墨', '古风', '仙侠'],
  '极简': ['极简', '留白', '简约', 'minimal', '纯白'],
};

function buildIndex() {
  const rawTags = items.flatMap((x) => x.tags || []);
  const tagCanon = new Map();
  const tagCounts = {};
  for (const raw of rawTags) {
    const t = String(raw || '').trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (!tagCanon.has(key)) tagCanon.set(key, t === '3d' ? '3D' : t === 'ui' ? 'UI' : t);
    const label = tagCanon.get(key);
    tagCounts[label] = (tagCounts[label] || 0) + 1;
  }
  // 补充高频语义分类统计，保证左侧常用标签真实可见且命中丰富
  for (const [k, syns] of Object.entries(TAG_SYNONYMS)) {
    const label = k === '3d' ? '3D' : k === 'ui' ? 'UI' : k;
    if ((tagCounts[label] || 0) < 15) {
      let c = 0;
      for (const it of items) {
        const hay = norm(`${it.category_zh || ''} ${it.title_zh || it.title || ''} ${(it.tags || []).join(' ')} ${(it.prompt_zh || it.prompt || '').slice(0, 160)}`);
        if (syns.some((w) => hay.includes(w))) c++;
      }
      if (c > (tagCounts[label] || 0)) tagCounts[label] = c;
    }
  }
  return {
    categories: countBy(items.map((x) => x.category_zh || x.category || '其他')),
    tags: tagCounts,
    bySource: countBy(items.map((x) => x.sourceId || 'unknown')),
  };
}
const countBy = (arr) => arr.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});

/** 解析内置 bundle：export default "<JSON 字符串>" */
function parseBundle(file) {
  const full = path.join(ASSETS, file.endsWith('.js') ? file : `${file}.js`);
  if (!fs.existsSync(full)) throw new Error(`bundle 不存在: ${full}`);
  const raw = fs.readFileSync(full, 'utf8');
  const m = raw.match(/export\s+default\s+("(?:[^"\\]|\\.)*")\s*;?\s*$/s);
  if (!m) throw new Error('不是 export default 字符串格式');
  const inner = JSON.parse(m[1]);
  return JSON.parse(inner);
}

async function fetchRemote(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = await r.text();
  try { return JSON.parse(t); } catch { throw new Error('远端不是 JSON'); }
}

async function refreshSource(id) {
  const s = sources.find((x) => x.id === id);
  if (!s) throw new Error('来源不存在');
  const t0 = Date.now();
  try {
    let arr;
    if (s.builtIn) arr = parseBundle(s.url);
    else arr = await fetchRemote(s.url);
    if (!Array.isArray(arr)) throw new Error('内容不是数组');
    // 只替换该来源的条目
    items = items.filter((x) => (x.sourceId || '') !== id.replace('muse-zh:', ''));
    const sourceId = id.replace('muse-zh:', '');
    for (const it of arr) items.push({ ...it, sourceId: it.sourceId || sourceId });
    saveStore();
    s.count = arr.length;
    s.status = '正常';
    s.lastOkAt = new Date().toISOString();
    saveSources();
    return { ok: true, count: arr.length, ms: Date.now() - t0 };
  } catch (e) {
    s.status = `失败: ${e.message}`;
    saveSources();
    throw e;
  }
}

/* ---------------- 检索 ---------------- */
function query(q) {
  const Q = norm(q.get('q'));
  const cat = q.get('category');
  const tag = q.get('tag');
  const page = Math.max(1, Number(q.get('page') || 1));
  const pageSize = Math.min(200, Number(q.get('pageSize') || 24));
  let list = items;
  if (cat && cat !== '全部') list = list.filter((x) => (x.category_zh || x.category || '其他') === cat);
  if (tag && tag !== '全部') {
    const tLow = norm(tag);
    const syns = TAG_SYNONYMS[tLow] || [tLow];
    list = list.filter((x) => {
      const tagHit = (x.tags || []).some((tg) => norm(tg) === tLow || syns.some((s) => norm(tg).includes(s)));
      if (tagHit) return true;
      const hay = norm(`${x.category_zh || ''} ${x.title_zh || x.title || ''} ${(x.prompt_zh || x.prompt || '').slice(0, 220)}`);
      return syns.some((s) => hay.includes(s));
    });
  }
  if (Q) {
    list = list.filter((x) =>
      norm(x.title_zh || x.title).includes(Q) ||
      norm(x.prompt_zh || x.prompt).includes(Q) ||
      norm((x.tags || []).join(' ')).includes(Q) ||
      norm(x.author).includes(Q));
  }
  const total = list.length;
  const start = (page - 1) * pageSize;
  return { total, page, pageSize, items: list.slice(start, start + pageSize) };
}

/* ---------------- HTTP ---------------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (p === '/health') return json(res, 200, { ok: true, service: 'prompts', items: items.length, sources: sources.length });
  if (p === '/v1/sources' && req.method === 'GET') return json(res, 200, { ok: true, sources });
  if (p.startsWith('/v1/sources/') && p.endsWith('/refresh') && req.method === 'POST') {
    const id = decodeURIComponent(p.split('/')[3]);
    try { return json(res, 200, { ok: true, ...(await refreshSource(id)) }); }
    catch (e) { return json(res, 400, { ok: false, error: String(e.message || e) }); }
  }
  if (p === '/v1/categories') return json(res, 200, { ok: true, categories: buildIndex().categories });
  if (p === '/v1/tags') return json(res, 200, { ok: true, tags: buildIndex().tags });
  if (p === '/v1/prompts' && req.method === 'GET') return json(res, 200, { ok: true, ...query(url.searchParams) });

  if (p.startsWith('/v1/prompts/')) {
    const id = decodeURIComponent(p.split('/')[3]);
    const rest = p.split('/')[4];
    const it = items.find((x) => x.id === id);
    if (!it) return json(res, 404, { ok: false, error: 'prompt_not_found' });
    if (!rest) return json(res, 200, { ok: true, prompt: it });
    if (rest === 'copy' && req.method === 'POST') {
      it.copyCount = (it.copyCount || 0) + 1;
      saveStore();
      return json(res, 200, { ok: true, copyCount: it.copyCount });
    }
    if (rest === 'save' && req.method === 'POST') {
      const asset = {
        kind: 'text',
        title: (it.title_zh || it.title || '').slice(0, 40),
        text: it.prompt_zh || it.prompt || '',
        sourceUrl: it.sourceUrl || '',
        author: it.author || '',
        tags: it.tags || [],
        createdAt: new Date().toISOString(),
      };
      it.savedCount = (it.savedCount || 0) + 1;
      saveStore();
      return json(res, 200, { ok: true, asset });
    }
    return json(res, 404, { ok: false, error: 'not_found' });
  }

  if (p === '/v1/import' && req.method === 'POST') {
    const b = await body(req);
    const file = b.path || b.file;
    if (!file || !fs.existsSync(file)) return json(res, 400, { ok: false, error: 'path 不存在' });
    const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(arr)) return json(res, 400, { ok: false, error: '不是数组' });
    const seen = new Set(items.map((x) => x.id));
    let added = 0;
    for (const it of arr) if (it.id && !seen.has(it.id)) { items.push(it); seen.add(it.id); added++; }
    saveStore();
    return json(res, 200, { ok: true, added, total: items.length, categories: buildIndex().categories });
  }

  json(res, 404, { ok: false, error: 'not_found', path: p });
});

server.listen(PORT, HOST, () => {
  console.log(`[prompts] http://${HOST}:${PORT}  items=${items.length} sources=${sources.length} assets=${ASSETS}`);
});
