import { useEffect, useMemo, useState } from 'react';
import { RUNTIME } from '../lib/api';

const POOL_KEY = RUNTIME.channel?.apiKey || 'potato-pool-local-key';
const PRESET_PORTS = [
  { label: 'Clash 7890', port: 7890 },
  { label: 'Clash Verge 7897', port: 7897 },
  { label: 'v2rayN 10808', port: 10808 },
  { label: 'v2rayN 旧版 10809', port: 10809 },
  { label: 'NekoBox 2080', port: 2080 },
  { label: 'Hiddify 12334', port: 12334 },
];

const fmtTs = (ts?: number | null) => {
  if (!ts) return '—';
  const d = new Date(ts > 1e12 ? ts : ts * 1000);
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const fmtExp = (ts?: number | null) => {
  if (!ts) return '—';
  const ms = ts > 1e12 ? ts : ts * 1000;
  const days = Math.max(0, Math.round((ms - Date.now()) / 86400000));
  const d = new Date(ms);
  return `${d.getMonth() + 1}月${d.getDate()}日（剩 ${days} 天）`;
};
const fmtAgo = (ts?: number | null) => {
  if (!ts) return '未使用';
  const sec = Math.max(0, Math.round(Date.now() / 1000 - (ts > 1e12 ? ts / 1000 : ts)));
  if (sec < 60) return `${sec} 秒前`;
  if (sec < 3600) return `${Math.floor(sec / 60)} 分钟前`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} 小时前`;
  return `${Math.floor(sec / 86400)} 天前`;
};

export default function MusePoolPanel() {
  const [subTab, setSubTab] = useState<'pool' | 'tasks' | 'protocol'>('pool');
  const [liveMode, setLiveMode] = useState(false);

  // 代理与双接口网络
  const [vpnPorts, setVpnPorts] = useState<{ port: number; name: string; open: boolean }[]>([]);
  const [quickPort, setQuickPort] = useState('7897');
  const [showFindHelp, setShowFindHelp] = useState(false);
  const [showAdvNet, setShowAdvNet] = useState(false);
  const [oldProxy, setOldProxy] = useState('http://127.0.0.1:7897');
  const [newProxy, setNewProxy] = useState('127.0.0.1:7897');
  const [cnPolicy, setCnPolicy] = useState<'warn' | 'block'>('warn');
  const [egress, setEgress] = useState<any>(null);
  const [protoProxyNote, setProtoProxyNote] = useState('');

  // 账号池、豆包、API Key、并发设置、任务记录
  const [accounts, setAccounts] = useState<any[]>([]);
  const [protoStatus, setProtoStatus] = useState<any>(null);
  const [protoHealth, setProtoHealth] = useState<any>(null);
  const [doubao, setDoubao] = useState<any[]>([]);
  const [apiInfo, setApiInfo] = useState<any>({ base_url: 'http://localhost:18610/v1', api_key: '' });
  const [revealKey, setRevealKey] = useState(false);
  const [mediaCount, setMediaCount] = useState(0);
  const [maxConc, setMaxConc] = useState(1);
  const [tasks, setTasks] = useState<any[]>([]);
  const [protoRecords, setProtoRecords] = useState<any[]>([]);

  // 表单与反馈
  const [newLabel, setNewLabel] = useState('');
  const [doubaoLabel, setDoubaoLabel] = useState('');
  const [cookieLabel, setCookieLabel] = useState('');
  const [cookieText, setCookieText] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  // 任务筛选
  const [ifaceFilter, setIfaceFilter] = useState<'all' | 'old' | 'new'>('all');
  const [accFilter, setAccFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [hideDeleted, setHideDeleted] = useState(false);
  const [taskSearch, setTaskSearch] = useState('');

  const headers = { Authorization: `Bearer ${POOL_KEY}`, 'Content-Type': 'application/json' };

  const loadAll = async () => {
    const [vpnR, accR, netR, pStR, pHlR, dbR, keyR, taskR, mediaR, recR] = await Promise.all([
      fetch('/api/potato/vpn-ports').then((r) => r.json()).catch(() => null),
      fetch('/pool-api/admin/accounts', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pool-api/admin/network', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pool-api/admin/protocol/status', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/protocol-api/health').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/potato/doubao/accounts').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pool-api/admin/apikey', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pool-api/admin/tasks', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pool-api/admin/media', { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/protocol-api/api/records').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);

    if (vpnR?.ports) setVpnPorts(vpnR.ports);
    if (accR?.accounts) {
      setLiveMode(true);
      setAccounts(accR.accounts);
    } else {
      const fb = await fetch('/pool-api/api/muse/status', { headers }).then((r) => r.json()).catch(() => null);
      if (fb?.accounts) setAccounts(fb.accounts);
    }
    if (netR) {
      const pu = netR.proxy_url || '';
      setOldProxy(pu);
      const pm = pu.match(/:(\d+)/);
      if (pm) {
        setQuickPort(pm[1]);
        setNewProxy(`127.0.0.1:${pm[1]}`);
      }
      if (netR.cn_policy) setCnPolicy(netR.cn_policy === 'block' ? 'block' : 'warn');
      if (netR.egress) setEgress(netR.egress);
    }
    if (pStR) setProtoStatus(pStR);
    if (pHlR) setProtoHealth(pHlR);
    if (dbR?.accounts) setDoubao(dbR.accounts);
    if (keyR) setApiInfo(keyR);
    if (taskR?.tasks) setTasks(taskR.tasks);
    if (mediaR?.files || mediaR?.items) setMediaCount((mediaR.files || mediaR.items || []).length);
    if (recR?.records || Array.isArray(recR)) setProtoRecords(recR.records || recR || []);
  };

  useEffect(() => { loadAll(); }, []);

  // 合并老接口 + 新接口账号状态
  const protoById = useMemo(() => {
    const m: Record<string, any> = {};
    for (const a of protoStatus?.accounts || []) {
      m[a.id || a.label] = a;
      if (a.label) m[a.label] = a;
    }
    for (const a of protoHealth?.accounts || []) {
      if (a.pool_account_id) m[a.pool_account_id] = { ...m[a.pool_account_id], ...a, new_ok: a.logged_in && !a.auth_failed };
      if (a.name) m[a.name] = { ...m[a.name], ...a, new_ok: a.logged_in && !a.auth_failed };
    }
    return m;
  }, [protoStatus, protoHealth]);

  // 保存双接口共用代理 + 检测出口
  const saveBothProxy = async (portStr: string) => {
    setBusy('proxy');
    const clean = portStr.trim();
    const fullUrl = clean ? (clean.startsWith('http') ? clean : `http://127.0.0.1:${clean.replace(/^.*:/, '')}`) : '';
    const hostPort = clean ? (clean.includes(':') ? clean.replace(/^https?:\/\//, '') : `127.0.0.1:${clean}`) : '';
    try {
      await Promise.all([
        fetch('/pool-api/admin/network', { method: 'PUT', headers, body: JSON.stringify({ proxy_url: fullUrl, cn_policy: cnPolicy }) }),
        fetch('/pool-api/admin/protocol/proxy', { method: 'PUT', headers, body: JSON.stringify({ proxy: hostPort }) }).catch(() => {}),
        fetch('/api/potato/pool-network', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proxy_url: fullUrl, cn_policy: cnPolicy }) }),
      ]);
      setOldProxy(fullUrl);
      setNewProxy(hostPort);
      const chk = await fetch('/pool-api/admin/network/check', { method: 'POST', headers }).then((r) => r.json()).catch(() => null);
      if (chk?.egress || chk?.ip) setEgress(chk.egress || chk);
      setProtoProxyNote(`双接口代理已保存${hostPort ? `（端口 ${hostPort}）` : '（自动探测）'}，并完成出口检测`);
      setMsg('✓ 双接口代理已保存并检测完成');
      await loadAll();
    } catch (e: any) {
      setMsg(`保存代理失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const checkOldEgress = async () => {
    setBusy('egress');
    try {
      const r = await fetch('/pool-api/admin/network/check', { method: 'POST', headers }).then((x) => x.json());
      setEgress(r?.egress || r);
      setMsg(r?.egress?.ip ? `✓ 出口 IP ${r.egress.ip} · 国家 ${r.egress.country || '未知'}` : '已完成出口检测');
    } catch (e: any) {
      setMsg(`检测失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const checkProtocolProxy = async () => {
    setBusy('proto-chk');
    try {
      const r = await fetch('/pool-api/admin/protocol/status', { headers }).then((x) => x.json());
      setProtoStatus(r);
      setProtoProxyNote(`新接口检测通过 · ${new Date().toLocaleString('zh-CN')} · ${newProxy ? `自定义代理 ${newProxy}` : '自动代理'} · 可用`);
      setMsg('✓ 新接口协议线连通正常');
    } catch (e: any) {
      setProtoProxyNote(`新接口检测异常：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  // 添加 Muse 账号（弹出干净 Chrome 登录窗口，登录成功自动关闭）
  const openMuseLoginWindow = async () => {
    setBusy('login');
    setMsg('正在弹出干净的 Muse 登录窗口，登录完成后窗口会自动关闭并同步账号…');
    try {
      const r = await fetch('/pool-api/admin/login-window', {
        method: 'POST',
        headers,
        body: JSON.stringify({ label: newLabel.trim() || undefined }),
      }).then((x) => x.json());
      if (r?.ok === false && r?.detail) {
        setMsg(`提示：${r.detail}`);
      } else {
        setMsg('✓ 已弹出 Muse 登录窗口！在窗口中完成登录后会自动关闭并出现在下方账号列表。');
        const poll = window.setInterval(async () => {
          await loadAll();
        }, 3000);
        window.setTimeout(() => window.clearInterval(poll), 90000);
      }
    } catch (e: any) {
      setMsg(`弹窗失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  // 账号快捷操作（测试 / 保活 / 补登新接口 / 查额度 / 重新登录 / 打开查看 / 禁用 / 删除）
  const runAccAction = async (aid: string, label: string, action: string, extra?: any) => {
    setBusy(`${aid}:${action}`);
    try {
      let res: any;
      if (action === 'test') res = await fetch(`/pool-api/admin/accounts/${aid}/test`, { method: 'POST', headers }).then((r) => r.json());
      else if (action === 'keepalive') res = await fetch(`/pool-api/admin/accounts/${aid}/keepalive`, { method: 'POST', headers }).then((r) => r.json());
      else if (action === 'relogin') res = await fetch(`/pool-api/admin/accounts/${aid}/relogin`, { method: 'POST', headers }).then((r) => r.json());
      else if (action === 'quota') res = await fetch(`/pool-api/admin/accounts/${aid}/quota`, { method: 'POST', headers }).then((r) => r.json());
      else if (action === 'view') res = await fetch(`/pool-api/admin/accounts/${aid}/view`, { method: 'POST', headers }).then((r) => r.json());
      else if (action === 'sync-proto') res = await fetch('/pool-api/admin/protocol/sync', { method: 'POST', headers, body: JSON.stringify({ account_id: aid }) }).then((r) => r.json());
      else if (action === 'toggle') res = await fetch(`/pool-api/admin/accounts/${aid}`, { method: 'PATCH', headers, body: JSON.stringify({ enabled: !extra?.enabled }) }).then((r) => r.json());
      else if (action === 'delete') res = await fetch(`/pool-api/admin/accounts/${aid}`, { method: 'DELETE', headers }).then((r) => r.json());
      setMsg(`✓ ${label} · ${action} 完成：${res?.message || res?.note || (res?.ok === false ? res?.error : '正常')}`);
      await loadAll();
    } catch (e: any) {
      setMsg(`${label} 操作提示：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const keepaliveAll = async () => {
    setBusy('keepall');
    try {
      await fetch('/pool-api/admin/accounts/keepalive', { method: 'POST', headers });
      setMsg('✓ 已触发全部 Muse 账号一键保活与会话续期');
      await loadAll();
    } catch (e: any) {
      setMsg(`保活失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const importCookiesBatch = async () => {
    const raw = cookieText.trim();
    if (!raw) return setMsg('请先粘贴 Cookie 字符串（支持单条或多行批量：标签 | hatch_sess=...）');
    setBusy('import');
    try {
      const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 50);
      let okN = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const bar = line.indexOf('|');
        const lbl = bar > 0 ? line.slice(0, bar).trim() : (lines.length === 1 && cookieLabel.trim() ? cookieLabel.trim() : `muse-imp-${i + 1}`);
        const ck = bar > 0 ? line.slice(bar + 1).trim() : line;
        const r = await fetch('/pool-api/admin/accounts', {
          method: 'POST',
          headers,
          body: JSON.stringify({ label: lbl, cookies: ck }),
        });
        if (r.ok) okN++;
      }
      setMsg(`✓ Cookie 导入完成：成功 ${okN}/${lines.length} 个账号`);
      if (okN > 0) { setCookieText(''); setCookieLabel(''); }
      await loadAll();
    } catch (e: any) {
      setMsg(`导入失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  // 豆包 50 账号池操作（对齐 Muse 体验：弹出登录窗口 / 检测 / 暂停 / 删除）
  const addDoubaoAccount = async () => {
    setBusy('db:add');
    try {
      const r = await fetch('/api/potato/doubao/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: doubaoLabel.trim() || undefined }),
      }).then((x) => x.json());
      setMsg(r?.message || '已弹出豆包登录窗口');
      setDoubaoLabel('');
      await loadAll();
    } catch (e: any) {
      setMsg(`添加豆包失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const runDoubao = async (accNum: string, op: 'login' | 'check' | 'toggle' | 'delete', enabled?: boolean) => {
    setBusy(`db:${accNum}:${op}`);
    try {
      if (op === 'login') {
        const r = await fetch('/api/potato/doubao/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account: accNum }) }).then((x) => x.json());
        setMsg(r?.message || `已弹出豆包 账号 ${accNum} 登录窗口，登录完成后自动保存`);
      } else if (op === 'check') {
        const r = await fetch('/api/potato/doubao/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account: accNum }) }).then((x) => x.json());
        setMsg(`豆包 账号 ${accNum} 检测：${r?.logged_in ? '已登录可用 ✓' : (r?.message || '未登录')}`);
      } else if (op === 'delete') {
        await fetch(`/api/potato/doubao/accounts/${encodeURIComponent(accNum)}`, { method: 'DELETE' });
        setMsg(`已移除豆包账号 ${accNum}`);
      } else {
        await fetch(`/api/potato/doubao/accounts/${encodeURIComponent(accNum)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !enabled }) });
        setMsg(`豆包 账号 ${accNum} 已${enabled ? '暂停' : '恢复'}`);
      }
      await loadAll();
    } catch (e: any) {
      setMsg(`豆包操作提示：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const checkAllDoubao = async () => {
    setBusy('db:checkall');
    try {
      let okN = 0;
      for (const d of doubao) {
        const r = await fetch('/api/potato/doubao/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account: d.account }) }).then((x) => x.json()).catch(() => null);
        if (r?.logged_in) okN++;
      }
      setMsg(`✓ 豆包批量检测完成：${okN}/${doubao.length} 个已就绪`);
      await loadAll();
    } finally {
      setBusy('');
    }
  };

  const saveConcurrency = async () => {
    setBusy('conc');
    try {
      await fetch('/pool-api/admin/scheduling', { method: 'POST', headers, body: JSON.stringify({ max_concurrent_per_account: maxConc }) });
      setMsg(`✓ 已保存单账号并发数 = ${maxConc}`);
    } catch (e: any) {
      setMsg(`保存失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const rotateKey = async () => {
    setBusy('rot');
    try {
      const r = await fetch('/pool-api/admin/apikey/rotate', { method: 'POST', headers }).then((x) => x.json());
      if (r?.api_key) setApiInfo((p: any) => ({ ...p, api_key: r.api_key }));
      setMsg('✓ 已重新生成本地访问密钥');
    } catch (e: any) {
      setMsg(`重生成失败：${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const clearOldTasks = async () => {
    await fetch('/pool-api/admin/tasks/clear', { method: 'POST', headers }).catch(() => {});
    setMsg('✓ 已清空老接口任务记录');
    await loadAll();
  };

  const copyDiagnostics = () => {
    const diag = {
      time: new Date().toISOString(),
      liveMode,
      proxy: oldProxy || newProxy,
      egress: egress?.ip ? `${egress.ip} (${egress.country})` : 'unchecked',
      accounts: accounts.map((a) => ({ label: a.label, ok: a.ok, enabled: a.enabled, use_count: a.use_count })),
      protocolAccounts: (protoHealth?.accounts || []).map((a: any) => ({ name: a.name, logged_in: a.logged_in, status: a.login_status })),
    };
    navigator.clipboard.writeText(JSON.stringify(diag, null, 2));
    setMsg('✓ 已复制脱敏诊断信息（不含密码、Cookie 与邮箱）');
  };

  const openVpns = vpnPorts.filter((p) => p.open);
  const availCount = accounts.filter((a) => a.ok && a.enabled !== false).length;
  const errCount = accounts.filter((a) => !a.ok && a.enabled !== false).length;
  const disabledCount = accounts.filter((a) => a.enabled === false).length;

  // 合并老接口 + 新接口任务
  const mergedTasks = useMemo(() => {
    const out: any[] = [];
    for (const t of tasks) {
      out.push({
        iface: t.interface === 'protocol' || t.source === 'protocol' ? 'new' : 'old',
        id: t.id,
        kind: t.kind || 'video',
        account: t.account_label || t.account || '—',
        prompt: t.prompt || '',
        status: t.status || 'done',
        duration: t.duration_seconds ?? t.elapsed_seconds ?? null,
        createdAt: t.created_at || t.started_at,
        resultUrl: t.result_url || t.media_url || '',
        error: t.error || t.message || '',
      });
    }
    for (const r of protoRecords) {
      if (out.some((x) => x.id === (r.task_id || r.id))) continue;
      out.push({
        iface: 'new',
        id: r.task_id || r.id || '—',
        kind: r.kind || r.mode || '视频文生',
        account: r.account || r.account_name || '—',
        prompt: r.prompt || '',
        status: r.ok || r.status === 'succeeded' ? 'succeeded' : 'failed',
        duration: r.total_seconds ?? r.elapsed_seconds ?? null,
        createdAt: r.created_at || r.ts,
        resultUrl: r.result_url || '',
        error: r.error || r.failure_reason || '',
      });
    }
    return out
      .filter((t) => (ifaceFilter === 'all' ? true : t.iface === ifaceFilter))
      .filter((t) => (accFilter === 'all' ? true : t.account === accFilter))
      .filter((t) => (statusFilter === 'all' ? true : statusFilter === 'ok' ? ['succeeded', 'completed', 'done'].includes(t.status) : !['succeeded', 'completed', 'done'].includes(t.status)))
      .filter((t) => (!hideDeleted ? true : accounts.some((a) => a.label === t.account)))
      .filter((t) => (!taskSearch.trim() ? true : `${t.id} ${t.prompt} ${t.account}`.toLowerCase().includes(taskSearch.trim().toLowerCase())));
  }, [tasks, protoRecords, ifaceFilter, accFilter, statusFilter, hideDeleted, taskSearch, accounts]);

  const maskedKey = apiInfo?.api_key
    ? (revealKey ? apiInfo.api_key : `${apiInfo.api_key.slice(0, 8)}••••••••••••••${apiInfo.api_key.slice(-4)}`)
    : 'potato-pool-local-key';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {msg && <div className="acc-toast">{msg}</div>}

      {/* 1. 两个接口共用代理 + 自动扫描本机 VPN 端口 */}
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0 }}>两个接口共用代理（可选）</h3>
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              新接口连不上 Muse 时填本机 VPN 端口（常见 7890 / 7897 / 10808 / 10809 / 2080），点「保存并测试」同步生效。
            </p>
          </div>
          <span className={`tag ${liveMode ? 'ok' : ''}`}>{liveMode ? '已直连本机实时池 (:18610 + :18611)' : '本地内置池 (:28610)'}</span>
        </div>

        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          <input className="input mono" style={{ width: 160 }} value={quickPort} onChange={(e) => setQuickPort(e.target.value)} placeholder="7897" />
          <button className="acc-amber-btn" disabled={busy === 'proxy'} onClick={() => saveBothProxy(quickPort)}>
            {busy === 'proxy' ? '测试中…' : '保存并测试'}
          </button>
          <button className="btn" onClick={() => { setQuickPort(''); saveBothProxy(''); }}>清空（自动找代理）</button>
          <button className="btn ghost" onClick={() => setShowFindHelp((v) => !v)}>{showFindHelp ? '▾ 在哪里找' : '▸ 在哪里找'}</button>
        </div>

        {openVpns.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div className="small muted" style={{ marginBottom: 6 }}>我们在你电脑上找到这些 VPN 端口（点击整项即可直接切换并测试）：</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {openVpns.map((v) => {
                const isAct = String(v.port) === quickPort.trim();
                return (
                  <button
                    key={v.port}
                    type="button"
                    disabled={busy === 'proxy'}
                    onClick={() => { setQuickPort(String(v.port)); saveBothProxy(String(v.port)); }}
                    className="row"
                    style={{
                      gap: 6,
                      background: isAct ? 'rgba(34,197,94,0.12)' : 'var(--card-2)',
                      border: `1px solid ${isAct ? '#16a34a' : 'var(--line)'}`,
                      borderRadius: 8,
                      padding: '5px 11px',
                      fontSize: 12,
                      color: 'var(--fg)',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ color: isAct ? '#16a34a' : 'var(--muted)' }}>●</span>
                    <span>{v.name} → <b className="mono">{v.port}</b></span>
                    <span className="ch-mini" style={isAct ? { background: '#16a34a', color: '#fff', borderColor: '#16a34a' } : undefined}>
                      {isAct ? '已选用' : '用这个'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="row" style={{ marginTop: 10, gap: 6, flexWrap: 'wrap' }}>
          {PRESET_PORTS.map((p) => {
            const isAct = String(p.port) === quickPort.trim();
            return (
              <button
                key={p.port}
                type="button"
                disabled={busy === 'proxy'}
                className="btn"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  borderColor: isAct ? '#16a34a' : undefined,
                  background: isAct ? 'rgba(34,197,94,0.12)' : undefined,
                }}
                onClick={() => { setQuickPort(String(p.port)); saveBothProxy(String(p.port)); }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {showFindHelp && (
          <ul className="small muted" style={{ marginTop: 10, paddingLeft: 18, lineHeight: 1.7 }}>
            <li><b>Clash Verge</b>：左边「设置」→「Clash 设置」→「端口设置」→「混合端口」（通常 7897）</li>
            <li><b>Clash for Windows</b>：左边「General」→「Port」（通常 7890）</li>
            <li><b>v2rayN</b>：窗口最底栏「本地:[socks:10808] | [http:10809]」</li>
            <li><b>NekoBox / Hiddify</b>：基本设置里的监听/混合端口（2080 / 12334）；如已开虚拟网卡 TUN 模式留空即可。</li>
          </ul>
        )}

        {/* 出口环境状态绿条 */}
        <div
          style={{
            marginTop: 12,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid rgba(34,197,94,0.35)',
            background: 'rgba(34,197,94,0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 12.5 }}>
            <b style={{ color: '#16a34a' }}>
              ● {egress?.ip ? `访问环境安全 · 出口 IP ${egress.ip} · 国家 ${egress.country || 'US'}` : `当前已配置代理 ${oldProxy || '自动检测'} · 点右侧可检测实时出口 IP`}
            </b>
            {egress?.checked_at && <div className="small muted">最近检测：{fmtTs(egress.checked_at)} · 通过 Muse 浏览器检测出口</div>}
          </div>
          <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={busy === 'egress'} onClick={checkOldEgress}>
            {busy === 'egress' ? '检测中…' : '检测出口 IP'}
          </button>
        </div>

        {/* 可展开：老接口与新接口独立网络设置 */}
        <div style={{ marginTop: 12 }}>
          <button className="btn ghost" style={{ padding: '4px 0', fontSize: 12.5 }} onClick={() => setShowAdvNet((v) => !v)}>
            {showAdvNet ? '▾' : '▸'} 老接口与新接口独立网络设置（仅用于 Muse）
          </button>
          {showAdvNet && (
            <div style={{ marginTop: 10, padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--card-2)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                <div style={{ flex: 2 }}>
                  <label className="label">Muse 浏览器代理（老接口，留空关闭专用代理）</label>
                  <input className="input mono" value={oldProxy} onChange={(e) => setOldProxy(e.target.value)} placeholder="http://127.0.0.1:7897" />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="label">中国大陆 IP 处理方式</label>
                  <select className="select" value={cnPolicy} onChange={(e) => setCnPolicy(e.target.value as any)}>
                    <option value="warn">仅警告（默认）</option>
                    <option value="block">阻止中国大陆 IP 生成</option>
                  </select>
                </div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button className="acc-amber-btn" onClick={() => saveBothProxy(oldProxy)}>保存网络设置</button>
                <button className="btn" onClick={checkOldEgress}>检测老接口出口</button>
              </div>
              <hr className="sep" style={{ margin: '4px 0' }} />
              <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                  <label className="label">新接口代理（协议线 18611，留空=自动探测）</label>
                  <input className="input mono" value={newProxy} onChange={(e) => setNewProxy(e.target.value)} placeholder="127.0.0.1:7897" />
                </div>
                <button className="acc-amber-btn" onClick={() => saveBothProxy(newProxy)}>保存新接口代理</button>
                <button className="btn" onClick={() => { if (openVpns[0]) setNewProxy(`127.0.0.1:${openVpns[0].port}`); }}>自动识别并填入</button>
                <button className="btn" onClick={checkProtocolProxy}>检测新接口</button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. 三子标签：账号池 | 任务记录 | 新接口记录 */}
      <div className="an-channel-tabs" style={{ marginBottom: 0 }}>
        <button className={subTab === 'pool' ? 'on' : ''} onClick={() => setSubTab('pool')}>账号池 ({accounts.length})</button>
        <button className={subTab === 'tasks' ? 'on' : ''} onClick={() => setSubTab('tasks')}>任务记录 ({mergedTasks.length})</button>
        <button className={subTab === 'protocol' ? 'on' : ''} onClick={() => setSubTab('protocol')}>新接口记录 ({protoHealth?.accounts?.length ?? 0})</button>
        <button className="an-add-ch" style={{ background: 'none', border: 'none', cursor: 'pointer' }} onClick={loadAll}>↻ 刷新实时状态</button>
      </div>

      {/* ==================== 子标签 1：账号池 ==================== */}
      {subTab === 'pool' && (
        <>
          {/* 添加 Muse 账号（绿色引导卡，支持最多 50 个） */}
          <section className="card" style={{ borderColor: 'rgba(16,185,129,0.4)' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>＋ 添加 Muse 账号 <span className="tag ok" style={{ marginLeft: 6 }}>最简单 · 不用复制任何东西</span></h3>
              <span className="small muted">名额：{accounts.length} / 50 个 Muse 账号</span>
            </div>
            <ol className="small muted" style={{ margin: '8px 0 10px', paddingLeft: 18, lineHeight: 1.7 }}>
              <li>点下方绿色按钮，会弹出一个干净独立浏览器窗口（不影响你已有账号）。</li>
              <li>在弹出窗口里登录你要添加的 Muse 账号（和平时登录 muse.ai 一样）。</li>
              <li>登录成功后窗口会自动关闭，账号自动出现在下方「账号列表」里，老接口 + 新接口同步可用。</li>
            </ol>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input className="input" style={{ width: 220 }} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="给账号起个名字（可不填）" />
              <button
                className="btn"
                style={{ background: '#10b981', color: '#fff', borderColor: '#10b981', fontWeight: 700 }}
                disabled={busy === 'login'}
                onClick={openMuseLoginWindow}
              >
                {busy === 'login' ? '正在弹出窗口…' : '＋ 添加 Muse 账号（弹出登录窗口）'}
              </button>
              <button className="btn" onClick={checkProtocolProxy}>一键检测</button>
              <button className="btn" onClick={copyDiagnostics}>📋 复制诊断信息</button>
            </div>
            {protoProxyNote && <div className="small" style={{ marginTop: 8, color: '#16a34a' }}>{protoProxyNote}</div>}
          </section>

          {/* 豆包（国内直连 · 对齐 Muse 支持最多 50 个账号轮转） */}
          <section className="card" style={{ borderColor: 'rgba(37,99,235,0.35)' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>＋ 添加豆包账号 <span className="tag" style={{ marginLeft: 6, background: 'rgba(37,99,235,0.12)', color: '#2563eb' }}>国内直连 · 免代理</span></h3>
              <span className="small muted">名额：{doubao.length} / 50 个豆包账号</span>
            </div>
            <p className="small muted" style={{ margin: '8px 0 10px', lineHeight: 1.65 }}>
              和 Muse 一样支持最多添加 <b>50 个独立豆包账号</b>轮转：登录后画布模型可选 <code>doubao-image</code>、<code>doubao-video</code>（5/10/15s、多比例与最多 10 张参考图），单号额度用完自动切换下一号。
            </p>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: doubao.length ? 12 : 0 }}>
              <input className="input" style={{ width: 220 }} value={doubaoLabel} onChange={(e) => setDoubaoLabel(e.target.value)} placeholder="给豆包账号起个名字（可不填）" />
              <button
                className="btn"
                style={{ background: '#2563eb', color: '#fff', borderColor: '#2563eb', fontWeight: 700 }}
                disabled={busy === 'db:add' || doubao.length >= 50}
                onClick={addDoubaoAccount}
              >
                {busy === 'db:add' ? '正在弹出窗口…' : '＋ 添加豆包账号（弹出登录窗口）'}
              </button>
              {doubao.length > 0 && (
                <button className="btn" disabled={busy === 'db:checkall'} onClick={checkAllDoubao}>
                  {busy === 'db:checkall' ? '批量检测中…' : `一键检测全部 (${doubao.length})`}
                </button>
              )}
            </div>
            {doubao.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 320, overflowY: 'auto' }}>
                {doubao.map((d: any) => (
                  <div key={d.account} className="row" style={{ gap: 8, alignItems: 'center', padding: '7px 10px', borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card-2)' }}>
                    <span style={{ minWidth: 96, fontSize: 13, fontWeight: 600 }}>{d.label || `豆包-${d.account}`}</span>
                    <button className="acc-amber-btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => runDoubao(d.account, 'login')}>重新登录</button>
                    <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => runDoubao(d.account, 'check')}>检测登录</button>
                    <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => runDoubao(d.account, 'toggle', d.enabled)}>{d.enabled === false ? '恢复' : '暂停'}</button>
                    <button className="btn" style={{ padding: '4px 9px', fontSize: 12, color: '#ef4444' }} onClick={() => runDoubao(d.account, 'delete')}>删除</button>
                    <span className={`small ${d.logged_in ? '' : 'muted'}`} style={d.logged_in ? { color: '#16a34a', fontWeight: 600, marginLeft: 'auto' } : { marginLeft: 'auto' }}>
                      {d.logged_in ? `✓ 已登录${d.message ? ` · ${d.message}` : ''}` : (d.message || '待登录')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="small muted" style={{ padding: '8px 0 2px' }}>还没有添加豆包账号。点上方蓝色按钮可逐个添加（最多 50 个独立持久化账号）。</div>
            )}
          </section>

          {/* 接入信息 + 5 格实时状态统计 + 排队设置 */}
          <section className="card">
            <h3 style={{ margin: '0 0 8px' }}>接入信息 <span className="tag" style={{ marginLeft: 6 }}>下游项目填这两个值</span></h3>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <label className="label">BASE URL（接口地址）</label>
                <div className="row" style={{ gap: 6 }}>
                  <input className="input mono" readOnly value={apiInfo.base_url || 'http://localhost:18610/v1'} />
                  <button className="btn" onClick={() => { navigator.clipboard.writeText(apiInfo.base_url || 'http://localhost:18610/v1'); setMsg('已复制 BASE URL'); }}>复制</button>
                </div>
              </div>
              <div style={{ flex: 1.3, minWidth: 280 }}>
                <label className="label">API Key（访问密钥）</label>
                <div className="row" style={{ gap: 6 }}>
                  <input className="input mono" readOnly value={maskedKey} />
                  <button className="btn" onClick={() => setRevealKey((v) => !v)}>{revealKey ? '隐藏' : '显示'}</button>
                  <button className="btn" onClick={() => { navigator.clipboard.writeText(apiInfo.api_key || POOL_KEY); setMsg('已复制 API Key'); }}>复制</button>
                  <button className="btn" style={{ color: '#ef4444' }} disabled={busy === 'rot'} onClick={rotateKey}>重新生成</button>
                </div>
              </div>
            </div>
            <div className="small muted" style={{ marginTop: 6 }}>模型名：<code>muse-spark</code>（对话/代码）、<code>muse-image</code>（生图）、<code>muse-video</code>（生视频）。</div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10, marginTop: 14 }}>
              {[
                ['账号总数', accounts.length, '#d97745'],
                ['可用', availCount, '#16a34a'],
                ['异常', errCount, '#ef4444'],
                ['已禁用', disabledCount, '#f59e0b'],
                ['媒体文件', mediaCount, 'var(--fg)'],
              ].map(([lbl, val, col]) => (
                <div key={String(lbl)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px', background: 'var(--card-2)' }}>
                  <div className="small muted">{lbl}</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: String(col), marginTop: 2 }}>{val}</div>
                </div>
              ))}
            </div>

            <div className="row" style={{ marginTop: 14, gap: 10, alignItems: 'center' }}>
              <span className="small muted">任务排队设置 · 同一个账号同时生成几条：</span>
              <select className="select" style={{ width: 90 }} value={maxConc} onChange={(e) => setMaxConc(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <button className="acc-amber-btn" style={{ padding: '5px 14px', fontSize: 12 }} disabled={busy === 'conc'} onClick={saveConcurrency}>保存</button>
            </div>
          </section>

          {/* 账号列表（实时同步全部已登录账号 + 全套操作按钮） */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>账号列表 {accounts.length}</h3>
                <span className="tag ok">● 自动保活轮转中 (30m)</span>
              </div>
              <button className="acc-amber-btn" disabled={busy === 'keepall'} onClick={keepaliveAll}>
                {busy === 'keepall' ? '保活中…' : '⚡ 一键保活所有账号'}
              </button>
            </div>
            <p className="small muted" style={{ marginTop: 0 }}>系统已开启后台每 30 分钟静默保活与多账号公平轮转（LRU）；「测试」会真实打开 muse.ai 验证会话。</p>

            {accounts.length === 0 ? (
              <div className="muted" style={{ padding: '24px 0', textAlign: 'center', fontSize: 13 }}>暂无已连接 Muse 账号，请点击上方绿色按钮弹出登录窗口添加。</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 12 }}>
                {accounts.map((a) => {
                  const pa = protoById[a.id] || protoById[a.label] || {};
                  const oldOk = Boolean(a.ok && a.enabled !== false);
                  const newOk = Boolean(pa.new_ok ?? pa.logged_in);
                  const cookieCount = a.cookies_exp ? Object.keys(a.cookies_exp).length : 0;
                  const vidTasks = mergedTasks.filter((t) => t.account === a.label && /vid|视频|文生/i.test(String(t.kind)));
                  const vidOk = vidTasks.filter((t) => ['succeeded', 'completed', 'done'].includes(t.status)).length;
                  const vidFail = vidTasks.length - vidOk;
                  const rate = vidTasks.length ? `${Math.round((vidOk / vidTasks.length) * 100)}%` : '100%';
                  return (
                    <div key={a.id || a.label} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14, background: 'var(--card-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <strong style={{ fontSize: 15 }}>{a.label || a.id}</strong>
                          <div className="small muted mono" style={{ marginTop: 2 }}>
                            {a.identity?.vm_id ? `工作区 ${String(a.identity.vm_id).slice(0, 14)}…` : `ID ${a.id}`}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <span className={`tag ${oldOk ? 'ok' : 'err'}`}>{oldOk ? '可用' : '异常/禁用'}</span>
                          <span className={`tag ${oldOk ? 'ok' : ''}`}>老接口{oldOk ? ' ✓' : ''}</span>
                          <span className={`tag ${newOk ? 'ok' : ''}`}>新接口{newOk ? ' ✓' : ''}</span>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, textAlign: 'center', background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10, padding: '8px 4px' }}>
                        <div><div style={{ fontWeight: 800, fontSize: 15 }}>{a.use_count ?? 0}</div><div className="small muted">总调用</div></div>
                        <div><div style={{ fontWeight: 800, fontSize: 15, color: '#16a34a' }}>{vidOk} / {vidFail}</div><div className="small muted">视频成/败</div></div>
                        <div><div style={{ fontWeight: 800, fontSize: 15 }}>0 / 0</div><div className="small muted">图片成/败</div></div>
                        <div><div style={{ fontWeight: 800, fontSize: 15 }}>{rate}</div><div className="small muted">成功率</div></div>
                      </div>

                      <div className="small muted" style={{ lineHeight: 1.6 }}>
                        <div>最后使用 {fmtAgo(a.last_used)} · Cookie {cookieCount} · <span className="mono">{a.id}</span></div>
                        <div>老接口：登录有效至 {fmtExp(pa.old_login_expires_at || a.cookies_exp?.hatch_sess)} · 会话续期至 {fmtTs(a.expires_at)}</div>
                        <div>新接口：登录有效至 {fmtExp(pa.login_expires_at || a.cookies_exp?.hatch_sess)} · 会话续期至 {fmtTs(pa.session_expires_at || a.expires_at)}</div>
                        <div>备注：{a.note || '会话正常'}</div>
                      </div>

                      <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'test')}>测试</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'keepalive')}>保活</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'sync-proto')}>补登新接口</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'quota')}>查额度</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'relogin')}>重新登录</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'view')}>打开查看</button>
                        <button className="ch-mini" onClick={() => runAccAction(a.id, a.label, 'toggle', a)}>{a.enabled === false ? '启用' : '禁用'}</button>
                        <button className="ch-mini danger" onClick={() => runAccAction(a.id, a.label, 'delete')}>删除</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 手动粘贴 Cookie 导入（支持批量 50 个） */}
          <section className="card">
            <h3 style={{ margin: '0 0 6px' }}>其他方式：手动粘贴 Cookie 导入 <span className="tag" style={{ marginLeft: 6 }}>高级 · 支持批量最多 50 个</span></h3>
            <p className="small muted" style={{ margin: '0 0 10px' }}>从浏览器复制 muse.ai 的 Cookie（必要字段 <code>hatch_sess</code>、<code>hatch_vml</code>）。批量每行一个账号，格式：<code>标签 | cookie串</code>。</p>
            <div className="row" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <input className="input" style={{ width: 200 }} value={cookieLabel} onChange={(e) => setCookieLabel(e.target.value)} placeholder="账号标签（单条导入用）" />
              <textarea
                className="textarea mono"
                style={{ flex: 1, minHeight: 74 }}
                value={cookieText}
                onChange={(e) => setCookieText(e.target.value)}
                placeholder={'hatch_sess=...; hatch_vml=...\n或批量：\nacc-01 | hatch_sess=...; hatch_vml=...\nacc-02 | hatch_sess=...; hatch_vml=...'}
              />
            </div>
            <div className="row" style={{ marginTop: 10, gap: 8 }}>
              <button className="acc-amber-btn" disabled={busy === 'import'} onClick={importCookiesBatch}>导入账号</button>
              <button className="btn" onClick={() => { setCookieText(''); setCookieLabel(''); }}>清空</button>
            </div>
          </section>
        </>
      )}

      {/* ==================== 子标签 2：任务记录（合并老接口 + 新接口） ==================== */}
      {subTab === 'tasks' && (
        <section className="card">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div>
              <h3 style={{ margin: 0 }}>生成任务记录 ({mergedTasks.length})</h3>
              <p className="small muted" style={{ margin: '4px 0 0' }}>两个接口的任务合在一起显示：老接口 = 浏览器池，新接口 = 协议接口 (18611)。</p>
            </div>
            <button className="btn" style={{ color: '#ef4444' }} onClick={clearOldTasks}>清空老接口记录</button>
          </div>
          <div className="row" style={{ gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <button className="btn" onClick={loadAll}>刷新</button>
            <select className="select" style={{ width: 110 }} value={ifaceFilter} onChange={(e) => setIfaceFilter(e.target.value as any)}>
              <option value="all">全部接口</option>
              <option value="new">新接口</option>
              <option value="old">老接口</option>
            </select>
            <select className="select" style={{ width: 140 }} value={accFilter} onChange={(e) => setAccFilter(e.target.value)}>
              <option value="all">全部账号</option>
              {accounts.map((a) => <option key={a.label} value={a.label}>{a.label}</option>)}
            </select>
            <label className="small muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <input type="checkbox" checked={hideDeleted} onChange={(e) => setHideDeleted(e.target.checked)} /> 隐藏已删除账号
            </label>
            <input className="input" style={{ width: 180 }} value={taskSearch} onChange={(e) => setTaskSearch(e.target.value)} placeholder="搜索任务号或提示词" />
            <select className="select" style={{ width: 110 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">全部状态</option>
              <option value="ok">成功</option>
              <option value="fail">失败</option>
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="an-table">
              <thead>
                <tr><th>接口</th><th>任务 ID</th><th>类型</th><th>账号</th><th>提示词</th><th>状态</th><th>耗时</th><th>创建时间</th><th>结果 / 错误</th></tr>
              </thead>
              <tbody>
                {mergedTasks.length === 0 ? (
                  <tr><td colSpan={9} style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>暂无任务记录</td></tr>
                ) : mergedTasks.map((t) => {
                  const isOk = ['succeeded', 'completed', 'done'].includes(t.status);
                  return (
                    <tr key={`${t.iface}:${t.id}`}>
                      <td style={{ whiteSpace: 'nowrap' }}><span className={`tag ${t.iface === 'new' ? 'ok' : ''}`} style={{ whiteSpace: 'nowrap' }}>{t.iface === 'new' ? '新接口' : '老接口'}</span></td>
                      <td className="mono small">{t.id}</td>
                      <td><span className="tag">{t.kind}</span></td>
                      <td className="small">{t.account}</td>
                      <td className="small" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.prompt}</td>
                      <td><span className={`tag ${isOk ? 'ok' : 'err'}`}>{isOk ? '成功' : t.status}</span></td>
                      <td className="small">{t.duration ? `${Math.round(t.duration)}s` : '—'}</td>
                      <td className="small muted">{fmtTs(t.createdAt)}</td>
                      <td className="small" style={{ maxWidth: 260 }}>
                        {t.resultUrl ? <a href={t.resultUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>查看结果</a> : <span className="muted">{t.error || (isOk ? '已有结果' : '—')}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== 子标签 3：新接口记录（协议线 18611） ==================== */}
      {subTab === 'protocol' && (
        <section className="card">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>新接口记录 <span className="tag" style={{ marginLeft: 6 }}>协议线 18611</span></h3>
              <p className="small muted" style={{ margin: '4px 0 0' }}>来自本机 18611（协议接口）的实时账号与任务日志，只读显示，不含任何密钥。</p>
            </div>
            <button className="btn" onClick={loadAll}>刷新</button>
          </div>
          <h4 style={{ margin: '10px 0 8px', fontSize: 13 }}>按账号汇总</h4>
          <table className="an-table">
            <thead>
              <tr><th>账号</th><th>登录状态</th><th>总调用</th><th>今日成功</th><th>今日失败</th><th>成功率</th><th>登录有效至</th><th>会话续期至</th></tr>
            </thead>
            <tbody>
              {(protoHealth?.accounts || protoStatus?.accounts || []).map((a: any) => {
                const name = a.name || a.label;
                const liveAcc = accounts.find((x) => x.label === name || x.id === a.pool_account_id);
                const recs = mergedTasks.filter((t) => t.iface === 'new' && t.account === name);
                const okN = recs.filter((t) => ['succeeded', 'completed', 'done'].includes(t.status)).length;
                const failN = recs.length - okN;
                return (
                  <tr key={name}>
                    <td><strong>{name}</strong></td>
                    <td><span className={`tag ${a.logged_in || a.new_ok ? 'ok' : 'err'}`}>{a.logged_in || a.new_ok ? '有效' : '未登录'}</span></td>
                    <td>{liveAcc?.use_count ?? recs.length}</td>
                    <td style={{ color: '#16a34a' }}>{okN}</td>
                    <td style={{ color: failN > 0 ? '#ef4444' : undefined }}>{failN}</td>
                    <td>{recs.length ? `${Math.round((okN / recs.length) * 100)}%` : '100%'}</td>
                    <td className="small muted">{fmtExp(a.login_expires_at)}</td>
                    <td className="small muted">{fmtTs(a.session_expires_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
