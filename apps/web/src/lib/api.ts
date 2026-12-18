/**
 * 前端 API 客户端：路径与各服务契约一一对应（见 docs/02-接口总表.md）。
 * 运行时地址来自 config.js 注入（生产由 services/web 反代，用相对路径即可）。
 */
export const RUNTIME = (window as any).__RUNTIME_CONFIG__ || {};
export const AGENT_URL: string =
  RUNTIME.agentUrl || localStorage.getItem('canvas-agent-url') || 'http://127.0.0.1:27371';
export const AGENT_TOKEN: string =
  RUNTIME.agentToken || localStorage.getItem('canvas-agent-token') || '';
export const POOL_URL: string =
  RUNTIME.channel?.baseUrl || 'http://127.0.0.1:28610';
export const PROTOCOL_URL: string =
  RUNTIME.protocolChannel?.baseUrl || 'http://127.0.0.1:28611';
export const PIPELINE_URL: string = RUNTIME.pipelineUrl || '/pipeline';
export const PROMPTS_URL: string = RUNTIME.promptsUrl || '/prompts-api';
export const AID_WEB_URL: string = RUNTIME.aidWebUrl || 'http://127.0.0.1:3200';
export const AID_ADMIN_URL: string = RUNTIME.aidAdminUrl || 'http://127.0.0.1:5173';

type Json = Record<string, unknown>;

async function req<T = any>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const text = await r.text();
  let body: any = text;
  try { body = text ? JSON.parse(text) : null; } catch { /* 保留文本 */ }
  if (!r.ok) throw new Error(`${r.status} ${typeof body === 'string' ? body : JSON.stringify(body)}`);
  return body as T;
}

const agentPath = (p: string) =>
  `${AGENT_URL}${p}${p.includes('?') ? '&' : '?'}token=${encodeURIComponent(AGENT_TOKEN)}`;

/* ---------------- 画布 ---------------- */
export const canvasApi = {
  getState: (projectId = '') => req(agentPath(`/canvas/state?projectId=${encodeURIComponent(projectId)}`)),
  activate: (body: Json) => req(agentPath('/canvas/activate'), { method: 'POST', body: JSON.stringify(body) }),
  detach: () => req(agentPath('/canvas/detach'), { method: 'POST', body: '{}' }),
  tools: () => req(agentPath('/api/tools')),
};

/* ---------------- Agent ---------------- */
export const agentApi = {
  models: (engine: 'codex' | 'claude' = 'codex') => req(agentPath(`/agent/${engine}/models`)),
  threads: (engine = 'codex') => req(agentPath(`/agent/${engine}/threads`)),
  newThread: () => req(agentPath('/agent/codex/threads/new'), { method: 'POST', body: '{}' }),
  thread: (id: string) => req(agentPath(`/agent/codex/threads/${id}`)),
  cliStatus: () => req(agentPath('/agent/cli/status')),
  cliLogin: (engine: 'claude' | 'codex') => req(agentPath('/agent/cli/login'), { method: 'POST', body: JSON.stringify({ engine }) }),
  cliInstall: (engine: 'claude' | 'codex') => req(agentPath('/agent/cli/install'), { method: 'POST', body: JSON.stringify({ engine }) }),
  cliSelectPath: (engine: 'claude' | 'codex', path: string) => req(agentPath('/agent/cli/select'), { method: 'POST', body: JSON.stringify({ engine, path }) }),
  turn: async (body: {
    engine?: 'claude' | 'codex';
    threadId?: string;
    text: string;
    model?: string;
    cliModel?: string;
    useLocalCli?: boolean;
    thinking?: string;
    upstream?: { id?: string; name?: string; baseUrl: string; apiKey: string; apiFormat: string; model: string };
    canvasContext?: Record<string, unknown>;
    json?: boolean;
    fallbackMuse?: boolean;
  }) => {
    const eng = body.engine === 'claude' ? 'claude' : 'codex';
    const raw = await req<any>(agentPath(`/agent/${eng}/turn`), {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: JSON.stringify({ ...body, json: body.json !== false }),
    });
    if (typeof raw === 'string' && raw.includes('data: ')) {
      let reply = '';
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data: ')) continue;
        try {
          const ev = JSON.parse(line.slice(6));
          if (ev?.item?.text) reply = ev.item.text;
          else if (ev?.item?.delta) reply += ev.item.delta;
        } catch { /* ignore */ }
      }
      return { ok: true, reply: reply || raw, text: reply || raw };
    }
    return raw;
  },
  interrupt: () => req(agentPath('/agent/codex/interrupt'), { method: 'POST', body: '{}' }),
  skills: () => req(agentPath('/agent/codex/skills')),
  setSkillEnabled: (name: string, enabled: boolean) =>
    req(agentPath(`/agent/codex/skills/${encodeURIComponent(name)}/enabled`), { method: 'POST', body: JSON.stringify({ enabled }) }),
  skillDraft: (from: 'thread' | 'canvas' | 'blank') =>
    req(agentPath('/agent/codex/skills/draft'), { method: 'POST', body: JSON.stringify({ from }) }),
  suggestions: () => req(agentPath('/agent/skill-suggestions')),
  /** SSE：线程/轮次/条目事件 */
  subscribe(onEvent: (ev: any) => void) {
    const es = new EventSource(agentPath('/events'));
    es.onmessage = (m) => { try { onEvent(JSON.parse(m.data)); } catch { /* ignore */ } };
    return () => es.close();
  },
};

/* ---------------- 生成（池 / 协议池） ---------------- */
export const poolApi = {
  models: () => req(`${POOL_URL}/v1/models`, { headers: { Authorization: `Bearer ${RUNTIME.channel?.apiKey || ''}` } }),
  imageTask: (body: Json) =>
    req(`${POOL_URL}/v1/images/tasks`, { method: 'POST', body: JSON.stringify(body), headers: { Authorization: `Bearer ${RUNTIME.channel?.apiKey || ''}` } }),
  imageState: (id: string) =>
    req(`${POOL_URL}/v1/images/tasks/${id}`, { headers: { Authorization: `Bearer ${RUNTIME.channel?.apiKey || ''}` } }),
  videoTask: (body: Json) =>
    req(`${POOL_URL}/v1/videos`, { method: 'POST', body: JSON.stringify(body), headers: { Authorization: `Bearer ${RUNTIME.channel?.apiKey || ''}` } }),
  videoState: (id: string) =>
    req(`${POOL_URL}/v1/videos/${id}`, { headers: { Authorization: `Bearer ${RUNTIME.channel?.apiKey || ''}` } }),
  accounts: () => req(`${POOL_URL}/admin/accounts`),
  netcheck: () => req(`${POOL_URL}/api/netcheck?force=1`),
  records: () => req(`${POOL_URL}/api/records`),
};

/* ---------------- 合成 / 导出 ---------------- */
export const mergeApi = {
  health: () => req('/local-export/health'),
  export: (body: Json) => req('/local-export/export', { method: 'POST', body: JSON.stringify(body) }),
  status: (jobId: string) => req(`/local-export/export/status/${jobId}`),
  storage: () => req('/local-export/canvas-media/storage'),
  diagnostics: (body: Json) => req('/local-export/canvas-media/diagnostics', { method: 'POST', body: JSON.stringify(body) }),
};

/* ---------------- 发布 ---------------- */
export const publishApi = {
  platforms: () => req('/publisher/v1/platforms', { headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  accounts: () => req('/publisher/v1/accounts', { headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  login: (body: { platform: string; name?: string }) =>
    req('/publisher/v1/accounts/login', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  confirm: (body: { platform: string; name: string }) =>
    req('/publisher/v1/accounts/confirm', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  openAccount: (body: { platform: string; name: string }) =>
    req('/publisher/v1/accounts/open', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  deleteAccount: (platform: string, name: string) =>
    req(`/publisher/v1/accounts/${encodeURIComponent(platform)}/${encodeURIComponent(name)}`, { method: 'DELETE', headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  publish: (body: Json) =>
    req('/publisher/v1/publish', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  history: (days = 7) =>
    req(`/publisher/v1/publish/history?days=${days}`, { headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  check: () =>
    req('/publisher/v1/accounts/check', { method: 'POST', headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  analyticsOverview: () =>
    req('/publisher/v1/analytics/overview', { headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  analyticsSync: (body: { platform?: string; account?: string } = {}) =>
    req('/publisher/v1/analytics/sync', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
  analyticsSave: (body: Json) =>
    req('/publisher/v1/analytics/metrics', { method: 'POST', body: JSON.stringify(body), headers: { 'x-publisher-key': (RUNTIME as any).publisherKey || '' } }),
};

/* ---------------- 语音 ---------------- */
export const voiceApi = {
  status: () => req('/components/voice/status'),
  options: () => req('/local-voice/v1/voice/options'),
  speech: (body: Json) => req('/local-voice/v1/audio/speech', { method: 'POST', body: JSON.stringify(body) }),
};

/* ---------------- 授权 ---------------- */
export const licenseApi = {
  status: () => req('/local-license/license/status'),
  device: () => req('/local-license/license/device'),
  activate: (code: string, deviceId: string) =>
    req('/local-license/license/activate', { method: 'POST', body: JSON.stringify({ code, deviceId }) }),
  trial: (deviceId: string) => req('/local-license/license/trial', { method: 'POST', body: JSON.stringify({ deviceId }) }),
  update: () => req('/local-license/license/update'),
};
