/**
 * services/license —— 授权服务（对应 MuseCanvas 17373 端口 license.jsc）
 *
 * 逆向得到的契约（客户端路由）：
 *   GET  /health
 *   GET  /license/status                  → { licensed, plan, expiresAt, deviceId, features }
 *   POST /license/activate                { code, deviceId }
 *   POST /license/activate/preview        { code }
 *   POST /license/trial                   { deviceId }
 *   GET  /license/device                  { deviceId }
 *   POST /license/release                 { deviceId }
 *   GET  /license/rules  POST /license/rules/refresh
 *   GET  /license/update  POST /license/update/check|start|apply
 *   GET  /license/accounts  POST /license/account-{bind,migrate,release,sync}
 *   GET  /notice/home  /notice/home/qr  /notice/channel
 *   GET  /channel/referral  POST /channel/verify
 *   GET  /preview  /change
 *   内部：GET /internal/license/muse-account-state
 *         GET /internal/license/publisher-accounts/{check,change}
 *
 * 实现：票据用 HMAC-SHA256 签名（payload + sig，与逆向到的 enforce.json 形状一致：
 *       {"payload":"{...}","sig":"base64url"}）；设备指纹 sha256；时钟水位防回拨。
 * 这一份是你自己的授权，不依赖任何上游域名。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.MC_LICENSE_CLIENT_PORT || 17373);
const HOST = process.env.HOST || '127.0.0.1';
const DIR = process.env.MC_LICENSE_DIR || path.resolve('./data/license');
const SECRET = process.env.LICENSE_SECRET || 'dev-secret-change-me';
const TRIAL_DAYS = Number(process.env.TRIAL_DAYS || 7);
const OFFLINE_GRACE_SECS = Number(process.env.TRIAL_ONLINE_SECS || 259200);
const SERVICE_KEY = process.env.CANVAS_SERVICE_KEY || '';

fs.mkdirSync(DIR, { recursive: true });
const F = (n) => path.join(DIR, n);
const readJson = (n, d) => (fs.existsSync(F(n)) ? JSON.parse(fs.readFileSync(F(n), 'utf8')) : d);
const writeJson = (n, v) => fs.writeFileSync(F(n), JSON.stringify(v, null, 2));

const now = () => Math.floor(Date.now() / 1000);
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sign = (payload) => b64u(crypto.createHmac('sha256', SECRET).update(payload).digest());
const verify = (payload, sig) => crypto.timingSafeEqual(Buffer.from(sign(payload)), Buffer.from(sig || ''));

function ticket(obj, ttlSec = 86400) {
  const payload = JSON.stringify({ ...obj, iat: now(), exp: now() + ttlSec });
  return { payload, sig: sign(payload) };
}
function deviceId(req) {
  const raw = `${req.headers['user-agent'] || ''}|${process.env.COMPUTERNAME || 'host'}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}
/** 时钟水位：本次时间不得早于历史水位（防回拨） */
function clockGuard() {
  const st = readJson('clock-floor.json', { schema: 1, latest: 0 });
  const t = now();
  if (t < st.latest) return { ok: false, skew: st.latest - t };
  if (t > st.latest) writeJson('clock-floor.json', { schema: 1, latest: t });
  return { ok: true };
}

const CODES = new Map(Object.entries(readJson('codes.json', {})));  // code → { plan, days, usedBy }
const saveCodes = () => writeJson('codes.json', Object.fromEntries(CODES));

const json = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
};
const body = (req) => new Promise((r) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { r(s ? JSON.parse(s) : {}); } catch { r({}); } }); });

function status() {
  const lic = readJson('license.json', null);
  const trial = readJson('trial.json', null);
  const enforce = readJson('enforce.json', null);
  let enforceFlag = false;
  if (enforce?.payload && verify(enforce.payload, enforce.sig)) {
    try { const p = JSON.parse(enforce.payload); enforceFlag = !!p.enforce && p.exp > now(); } catch {}
  }
  if (lic && lic.expiresAt > now()) {
    return { licensed: true, plan: lic.plan, expiresAt: new Date(lic.expiresAt * 1000).toISOString(), deviceId: lic.deviceId, enforce: enforceFlag, features: lic.features || {} };
  }
  if (trial && trial.expiresAt > now()) {
    return { licensed: true, plan: 'trial', expiresAt: new Date(trial.expiresAt * 1000).toISOString(), deviceId: trial.deviceId, enforce: enforceFlag, features: { maxProjects: 3 } };
  }
  return { licensed: false, plan: undefined, reason: lic ? 'expired' : 'not_activated', enforce: enforceFlag, features: {} };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type,x-service-key');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (p === '/health') return json(res, 200, { ok: true, service: 'license', ...status() });

  if (SERVICE_KEY && p.startsWith('/internal/')) {
    if ((req.headers['x-service-key'] || '') !== SERVICE_KEY) return json(res, 401, { ok: false, code: 'unauthorized' });
  }

  const cg = clockGuard();
  if (!cg.ok) return json(res, 409, { ok: false, code: 'clock_rollback', skew: cg.skew });

  if (p === '/license/status') return json(res, 200, { ok: true, ...status() });
  if (p === '/license/device') return json(res, 200, { ok: true, deviceId: deviceId(req) });

  if (p === '/license/activate/preview' && req.method === 'POST') {
    const b = await body(req);
    const c = CODES.get(b.code);
    return json(res, 200, { ok: !!c, plan: c?.plan, days: c?.days, note: c ? '可激活' : '卡密不存在' });
  }
  if (p === '/license/activate' && req.method === 'POST') {
    const b = await body(req);
    const c = CODES.get(b.code);
    if (!c) return json(res, 400, { ok: false, code: 'invalid_code' });
    if (c.usedBy && c.usedBy !== deviceId(req)) return json(res, 409, { ok: false, code: 'code_used' });
    c.usedBy = deviceId(req); saveCodes();
    const lic = { plan: c.plan || 'pro', deviceId: c.usedBy, expiresAt: now() + (c.days || 365) * 86400, features: { images: true, videos: true, publish: true }, activatedAt: now() };
    writeJson('license.json', lic);
    writeJson('free-device.json', { id: deviceId(req) });
    return json(res, 200, { ok: true, ...ticket({ typ: 'license', dev: lic.deviceId, plan: lic.plan, exp: lic.expiresAt }), license: lic });
  }
  if (p === '/license/trial' && req.method === 'POST') {
    const t = readJson('trial.json', null);
    if (t) return json(res, 409, { ok: false, code: 'trial_used', expiresAt: new Date(t.expiresAt * 1000).toISOString() });
    const trial = { deviceId: deviceId(req), expiresAt: now() + TRIAL_DAYS * 86400, startedAt: now() };
    writeJson('trial.json', trial);
    return json(res, 200, { ok: true, plan: 'trial', expiresAt: new Date(trial.expiresAt * 1000).toISOString() });
  }
  if (p === '/license/release' && req.method === 'POST') {
    fs.rmSync(F('license.json'), { force: true });
    return json(res, 200, { ok: true });
  }

  if (p === '/license/rules') return json(res, 200, { ok: true, rules: readJson('rules.json', { version: 1, rules: [] }) });
  if (p === '/license/rules/refresh' && req.method === 'POST') return json(res, 200, { ok: true, refreshedAt: now() });

  if (p === '/license/update') return json(res, 200, { ok: true, latest: readJson('latest.json', { version: process.env.APP_VERSION || '0.0.0', url: '', notes: '' }) });
  if (p === '/license/update/check' && req.method === 'POST') return json(res, 200, { ok: true, upToDate: true });
  if (p === '/license/update/start' && req.method === 'POST') return json(res, 200, { ok: false, code: 'not_configured' });
  if (p === '/license/update/apply' && req.method === 'POST') return json(res, 200, { ok: false, code: 'not_configured' });

  if (p === '/license/accounts') return json(res, 200, { ok: true, accounts: [] });
  if (p.startsWith('/license/account-')) return json(res, 200, { ok: true, action: p.replace('/license/account-', '') });

  if (p === '/notice/home' || p === '/notice/channel') return json(res, 200, { ok: true, notice: readJson('notice.json', null) });
  if (p === '/notice/home/qr') return json(res, 404, { ok: false, code: 'no_qr' });
  if (p === '/channel/referral') return json(res, 200, { ok: true, referral: { code: '', attempts: 0 } });
  if (p === '/channel/verify' && req.method === 'POST') return json(res, 200, { ok: true });

  if (p === '/preview' || p === '/change') return json(res, 200, { ok: true, note: '预览/换绑：由你自己的业务逻辑实现' });

  if (p === '/internal/license/muse-account-state') return json(res, 200, { ok: true, accounts: 0, quota: {} });
  if (p.startsWith('/internal/license/publisher-accounts/')) return json(res, 200, { ok: true, accounts: [] });

  json(res, 404, { ok: false, code: 'not_found', path: p });
});

server.listen(PORT, HOST, () => {
  console.log(`[license] http://${HOST}:${PORT}  dir=${DIR}  trial=${TRIAL_DAYS}d`);
  console.log(`[license] 生成卡密示例: node -e "console.log(require('crypto').randomBytes(8).toString('hex'))"`);
});
