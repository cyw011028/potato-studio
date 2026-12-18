import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { publishApi } from '../lib/api';
import { useLocale } from '../lib/store';

type Account = {
  id?: string;
  platform: string;
  name?: string;
  account?: string;
  state?: string;
  status?: string;
  ready?: boolean;
  login_status?: string;
};

type PublishJob = {
  id: string;
  platform: string;
  account: string;
  title?: string;
  state: string;
  createdAt?: string;
};

type PlatformMeta = {
  id: string;
  name: string;
  desc: string;
  bg: string;
  fg: string;
  border?: string;
};

const PLATFORMS: PlatformMeta[] = [
  { id: 'youtube', name: 'YouTube', desc: '发布视频并查看频道数据。', bg: '#ffffff', fg: '#ff0000', border: '#e5e7eb' },
  { id: 'tiktok', name: 'TikTok', desc: '发布视频并查看 TikTok 作品。', bg: '#0f0f10', fg: '#ffffff' },
  { id: 'douyin', name: '抖音', desc: '发布视频到抖音并查看数据。', bg: '#0f0f10', fg: '#ffffff' },
  { id: 'x', name: 'X', desc: '在 X 发布帖子并查看数据。', bg: '#ffffff', fg: '#111111', border: '#e5e7eb' },
  { id: 'bilibili', name: '哔哩哔哩', desc: '发布视频到哔哩哔哩并查看数据。', bg: '#ffffff', fg: '#fb7299', border: '#e5e7eb' },
  { id: 'xhs', name: '小红书', desc: '发布视频到小红书并查看数据。', bg: '#ff2442', fg: '#ffffff' },
  { id: 'kuaishou', name: '快手', desc: '发布视频到快手并查看数据。', bg: '#ff4906', fg: '#ffffff' },
  { id: 'channels', name: '视频号', desc: '发布视频到微信视频号并查看数据。', bg: '#ffffff', fg: '#f59e0b', border: '#e5e7eb' },
  { id: 'toutiao', name: '今日头条', desc: '发布视频到今日头条并查看数据。', bg: '#e62129', fg: '#ffffff' },
];

function PlatformIcon({ id }: { id: string }) {
  if (id === 'youtube') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24">
        <rect x="2" y="6" width="24" height="16" rx="4.5" fill="#ff0000" />
        <polygon points="11.5,10.2 18.5,14 11.5,17.8" fill="#fff" />
      </svg>
    );
  }
  if (id === 'tiktok' || id === 'douyin') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24">
        <path d="M17.2 5.5c.7 2 2.2 3.4 4.2 3.7v2.9c-1.5 0-2.9-.5-4.1-1.4v6.2a5.5 5.5 0 1 1-4.8-5.4v3a2.6 2.6 0 1 0 1.9 2.5V5.5h2.8z" fill="#25f4ee" transform="translate(-0.9,-0.6)" />
        <path d="M17.2 5.5c.7 2 2.2 3.4 4.2 3.7v2.9c-1.5 0-2.9-.5-4.1-1.4v6.2a5.5 5.5 0 1 1-4.8-5.4v3a2.6 2.6 0 1 0 1.9 2.5V5.5h2.8z" fill="#fe2c55" transform="translate(0.9,0.6)" />
        <path d="M17.2 5.5c.7 2 2.2 3.4 4.2 3.7v2.9c-1.5 0-2.9-.5-4.1-1.4v6.2a5.5 5.5 0 1 1-4.8-5.4v3a2.6 2.6 0 1 0 1.9 2.5V5.5h2.8z" fill="#ffffff" />
      </svg>
    );
  }
  if (id === 'x') {
    return (
      <svg viewBox="0 0 28 28" width="21" height="21">
        <path d="M4.5 5h4.3l5.3 7.1L20 5h3.2l-7.5 8.7L24 23h-4.3l-5.7-7.7L7.5 23H4.3l8.1-9.3L4.5 5zm3.3 1.7 11 14.6h1.9L9.7 6.7H7.8z" fill="#111" />
      </svg>
    );
  }
  if (id === 'bilibili') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="#fb7299" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.5 6.5 12 9.2M18.5 6.5 16 9.2" />
        <rect x="4.5" y="9.2" width="19" height="13.2" rx="3.8" />
        <path d="M10.2 14.2v2.4M17.8 14.2v2.4" />
      </svg>
    );
  }
  if (id === 'xhs') {
    return <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: -0.5, color: '#fff' }}>小红书</span>;
  }
  if (id === 'kuaishou') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinejoin="round">
        <circle cx="10.2" cy="9.6" r="2.9" />
        <circle cx="17.2" cy="9.6" r="2.9" />
        <rect x="6" y="13.4" width="12.6" height="8.2" rx="2.4" />
        <path d="M18.6 15.6 22.8 13.8v7.4l-4.2-1.8" />
      </svg>
    );
  }
  if (id === 'channels') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 9.2c0 4.5 2.4 9.5 4.7 9.5 1.7 0 2.8-3.1 2.8-5.4 0 2.3 1.1 5.4 2.8 5.4 2.3 0 4.7-5 4.7-9.5 0-1.6-1.1-2.4-2.3-1.4-2.1 1.7-4 5.2-5.2 6.8-1.2-1.6-3.1-5.1-5.2-6.8-1.2-1-2.3-.2-2.3 1.4z" />
      </svg>
    );
  }
  return <span style={{ fontSize: 12.5, fontWeight: 900, color: '#fff' }}>头条</span>;
}

export default function Accounts() {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [history, setHistory] = useState<PublishJob[]>([]);
  const [overviewMap, setOverviewMap] = useState<Record<string, any>>({});
  const [overviewWorks, setOverviewWorks] = useState<any[]>([]);
  const [accMenuKey, setAccMenuKey] = useState<string>('');
  const [activePlatform, setActivePlatform] = useState<string | null>(null);
  const [channelTab, setChannelTab] = useState<'discover' | 'connected'>('discover');
  const [searchQ, setSearchQ] = useState('');
  const [syncingPlatform, setSyncingPlatform] = useState(false);
  const [rangeDays, setRangeDays] = useState<1 | 7 | 30>(7);
  const [waitingPlatform, setWaitingPlatform] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState('');
  const [checkingAll, setCheckingAll] = useState(false);

  // 可展开直接发片区（支持 Potato Studio 成品库 + 本地电脑视频 + AI 自动生成分平台标题与话题标签）
  const [pubOpen, setPubOpen] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState<Record<string, boolean>>({});
  const [videoPath, setVideoPath] = useState('F:\\ai-manju-workbench\\exports\\muse-live-test\\面试押金局-30秒漫剧成片.mp4');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('/api/potato/export-file/muse-live-test/%E9%9D%A2%E8%AF%95%E6%8A%BC%E9%87%91%E5%B1%80-30%E7%A7%92%E6%BC%AB%E5%89%A7%E6%88%90%E7%89%87.mp4');
  const [studioVideos, setStudioVideos] = useState<{ name: string; fullPath: string; url: string; sizeMB: number; source: string }[]>([]);
  const [uploadingVid, setUploadingVid] = useState(false);
  const [genCopyBusy, setGenCopyBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [tags, setTags] = useState('剧情反转 漫剧');
  const [publishing, setPublishing] = useState(false);

  const loadStudioVideos = async () => {
    try {
      const r = await fetch('/api/potato/videos/local-list').then((x) => x.json());
      if (Array.isArray(r?.videos)) {
        setStudioVideos(r.videos);
        if (r.videos.length && !videoPath) {
          setVideoPath(r.videos[0].fullPath);
          setVideoPreviewUrl(r.videos[0].url);
        }
      }
    } catch { /* ignore */ }
  };

  useEffect(() => { loadStudioVideos(); }, []);

  const uploadLocalVideo = async (file: File | undefined) => {
    if (!file) return;
    setUploadingVid(true);
    setStatusMsg(`正在导入本地视频「${file.name}」…`);
    try {
      const r = await fetch('/api/potato/videos/upload', {
        method: 'POST',
        headers: { 'X-Filename': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' },
        body: file,
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '导入失败');
      setVideoPath(r.fullPath);
      setVideoPreviewUrl(r.url);
      setStatusMsg(`✓ 已导入本地视频「${r.name}」（${r.sizeMB} MB），可直接 AI 生成标题并一键发布`);
      loadStudioVideos();
    } catch (e: any) {
      setStatusMsg(`本地视频导入失败：${e?.message || e}`);
    } finally {
      setUploadingVid(false);
    }
  };

  const generateAutoCopy = async (targetPlatform?: string) => {
    const plat = targetPlatform || activePlatform || (accounts[0]?.platform) || 'tiktok';
    setGenCopyBusy(true);
    setStatusMsg(`正在用 AI 按「${plat}」爆款规范自动生成标题、正文与精准话题标签…`);
    try {
      const fname = videoPath.split(/[\\/]/).pop() || '';
      const r = await fetch('/api/potato/publish/auto-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: plat,
          videoName: fname,
          topic: title.trim() || fname.replace(/\.[^.]+$/, '') || '原创短剧与视觉作品',
          videoPath,
        }),
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '生成失败');
      setTitle(r.title || '');
      setDesc(r.desc || '');
      setTags((r.tags || []).join(' '));
      setStatusMsg(`✓ 已自动生成 ${plat} 专属标题与 ${(r.tags || []).length} 个话题标签（引擎：${r.provider}）`);
    } catch (e: any) {
      setStatusMsg(`自动生成文案失败：${e?.message || e}`);
    } finally {
      setGenCopyBusy(false);
    }
  };

  const loadAll = async (days = rangeDays) => {
    try {
      const [accRes, histRes, ovRes]: any = await Promise.all([
        publishApi.accounts().catch(() => ({ accounts: [] })),
        publishApi.history(days).catch(() => ({ jobs: [] })),
        publishApi.analyticsOverview().catch(() => ({ accounts: [] })),
      ]);
      const rawList = Array.isArray(accRes) ? accRes : accRes?.accounts || accRes?.items || [];
      const mapped: Account[] = rawList.map((a: any) => ({ ...a, account: a.name || a.account || 'default' }));
      setAccounts(mapped);
      const omap: Record<string, any> = {};
      for (const row of ovRes?.accounts || []) {
        omap[`${row.platform}:${row.account}`] = row;
      }
      setOverviewMap(omap);
      setOverviewWorks(ovRes?.works || []);
      // 自动清理已登录完成的平台等待状态
      setWaitingPlatform((prev) => {
        const next = { ...prev };
        for (const [pl, accName] of Object.entries(prev)) {
          const hit = mapped.find((x) => x.platform === pl && x.account === accName && (x.ready || x.state === 'ready' || x.status === 'ready'));
          if (hit) {
            delete next[pl];
            setStatusMsg(`✓ ${pl}（${accName}）已登录完成，登录窗已自动关闭并同步数据！`);
          }
        }
        return next;
      });
      const jobs = Array.isArray(histRes) ? histRes : histRes?.jobs || histRes?.items || histRes?.history || [];
      setHistory(jobs);
    } catch (e: any) {
      setStatusMsg(`加载失败：${e.message}`);
    }
  };

  useEffect(() => {
    loadAll(rangeDays);
  }, [rangeDays]);

  useEffect(() => {
    const hasPending = Object.keys(waitingPlatform).length > 0 || accounts.some((a) => !a.ready && a.state !== 'ready' && a.status !== 'ready');
    if (!hasPending) return;
    const t = window.setInterval(() => loadAll(rangeDays), 2000);
    return () => window.clearInterval(t);
  }, [accounts, waitingPlatform, rangeDays]);

  const loginNewAccount = async (platform: string) => {
    setStatusMsg(`正在弹出应用内登录窗口，完成登录后将自动同步数据并关闭窗口…`);
    try {
      const r: any = await publishApi.login({ platform });
      const createdName = r?.name || `${platform}-new`;
      setWaitingPlatform((w) => ({ ...w, [platform]: createdName }));
      setStatusMsg(r?.hint || '已打开应用内登录窗口，扫码登录后会自动同步并关闭');
      loadAll();
    } catch (e: any) {
      setStatusMsg(`启动登录失败：${e.message}`);
    }
  };

  const openBackend = async (platform: string, account: string) => {
    setStatusMsg(`正在打开 ${platform}（${account}）创作者后台…`);
    try {
      const r: any = await publishApi.openAccount({ platform, name: account });
      if (r?.autoClose) setWaitingPlatform((w) => ({ ...w, [platform]: account }));
      setStatusMsg(r?.hint || '已打开创作者后台');
    } catch (e: any) {
      setStatusMsg(`打开后台失败：${e.message}`);
    }
  };

  const removeAccount = async (platform: string, account: string) => {
    try {
      await publishApi.deleteAccount(platform, account);
      setWaitingPlatform((w) => {
        const n = { ...w };
        if (n[platform] === account) delete n[platform];
        return n;
      });
      setStatusMsg(`已移除账号 ${account}`);
      loadAll();
    } catch (e: any) {
      setStatusMsg(`删除失败：${e.message}`);
    }
  };

  const checkAllStatuses = async () => {
    setCheckingAll(true);
    try {
      await publishApi.check();
      setStatusMsg('已完成全部平台账号登录态体检');
      loadAll();
    } catch (e: any) {
      setStatusMsg(`体检失败：${e.message}`);
    } finally {
      setCheckingAll(false);
    }
  };

  const submitPublish = async (overrideTargets?: { platform: string; account: string }[]) => {
    const picked = overrideTargets && overrideTargets.length
      ? overrideTargets
      : accounts
          .filter((a) => selectedAccounts[`${a.platform}:${a.account || a.name}`])
          .map((a) => ({ platform: a.platform, account: a.account || a.name }));
    if (!picked.length) { setStatusMsg('请先勾选至少 1 个已连接账号'); return; }
    if (!videoPath.trim()) { setStatusMsg('请先选择站内成品视频或本地视频'); return; }
    setPublishing(true);
    try {
      const r: any = await publishApi.publish({
        videoPath: videoPath.trim(),
        title: title.trim() || 'Potato Studio 作品',
        desc: desc.trim(),
        tags: tags.split(/[,，\s#]+/).filter(Boolean),
        targets: picked.map((a) => ({ platform: a.platform, account: a.account, mode: 'confirm' })),
      });
      setStatusMsg(r?.note || r?.message || `已向 ${picked.length} 个平台发起自动填表发布`);
      loadAll();
    } catch (e: any) {
      setStatusMsg(`发布失败：${e.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const cutoff = Date.now() - rangeDays * 24 * 3600 * 1000;
    return history.filter((j) => {
      const ts = j.createdAt ? new Date(j.createdAt).getTime() : Date.now();
      return Number.isNaN(ts) || ts >= cutoff;
    });
  }, [history, rangeDays]);

  const statPublished = filteredHistory.filter((j) => ['submitted', 'verified', 'published', 'succeeded'].includes(j.state)).length;
  const statFailed = filteredHistory.filter((j) => j.state === 'failed').length;
  const statPending = filteredHistory.length - statPublished - statFailed;
  const pickedCount = Object.values(selectedAccounts).filter(Boolean).length;

  const syncPlatformNow = async (platform: string) => {
    setSyncingPlatform(true);
    try {
      const list = accounts.filter((a) => a.platform === platform);
      for (const a of list) {
        await publishApi.analyticsSync({ platform, account: a.account || a.name });
      }
      await loadAll();
    } catch (e: any) {
      setStatusMsg(`同步提示：${e.message}`);
    } finally {
      setSyncingPlatform(false);
    }
  };

  const activePlatMeta = PLATFORMS.find((p) => p.id === activePlatform) || null;
  if (activePlatMeta) {
    const platAccs = accounts.filter((a) => a.platform === activePlatMeta.id);
    const platWorks = overviewWorks.filter((w) => w.platform === activePlatMeta.id);
    const fmtWorkDate = (raw?: string) => {
      if (!raw) return '';
      const m = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}:\d{2}))?/);
      return m ? `${m[1]}年${Number(m[2])}月${Number(m[3])}日${m[4] ? ` ${m[4]}` : ''}` : raw;
    };
    return (
      <main className="page" style={{ maxWidth: 1180 }} onClick={() => accMenuKey && setAccMenuKey('')}>
        <div className="ch-crumb">
          <button onClick={() => setActivePlatform(null)}>连接器</button>
          <span>›</span>
          <strong>{activePlatMeta.name}</strong>
        </div>

        <div className="ch-detail-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              className="ch-icon lg"
              style={{ background: activePlatMeta.bg, color: activePlatMeta.fg, border: activePlatMeta.border ? `1px solid ${activePlatMeta.border}` : 'none' }}
            >
              <PlatformIcon id={activePlatMeta.id} />
            </div>
            <div>
              <h1 className="page-title" style={{ margin: '0 0 4px', fontSize: 22 }}>{activePlatMeta.name}</h1>
              <p className="page-sub" style={{ margin: 0 }}>{activePlatMeta.desc}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/analytics" className="btn">📊 在数据看板中查看</Link>
            <button className="acc-amber-btn" onClick={() => setPubOpen((v) => !v)}>
              ✦ AI 创作与发布 ⌄
            </button>
          </div>
        </div>

        {statusMsg && <div className="acc-toast">{statusMsg}</div>}

        {pubOpen && (
          <section className="acc-card" style={{ marginBottom: 18, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8, flexWrap: 'wrap' }}>
              <div className="row" style={{ gap: 8 }}>
                <strong style={{ fontSize: 15 }}>发布到 {activePlatMeta.name}</strong>
                <span className="tag">站内成片 · 本地视频通用</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn" disabled={genCopyBusy} style={{ padding: '5px 11px', fontSize: 12 }} onClick={() => generateAutoCopy(activePlatMeta.id)}>
                  {genCopyBusy ? 'AI 生成中…' : `✦ AI 生成 ${activePlatMeta.name} 标题与话题`}
                </button>
                <button className="btn ghost" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => setPubOpen(false)}>收起</button>
              </div>
            </div>

            <div className="pub-codex-grid">
              {/* 左栏：竖屏成片预览 + 双源切视频 */}
              <div className="pub-video-col">
                <div className="pub-video-frame">
                  {videoPreviewUrl ? (
                    <video src={videoPreviewUrl} controls style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <div className="small muted" style={{ padding: 16, textAlign: 'center' }}>请选择站内成品或本地视频</div>
                  )}
                </div>
                <select
                  className="select"
                  style={{ fontSize: 12, padding: '6px 8px' }}
                  value={studioVideos.some((v) => v.fullPath === videoPath) ? videoPath : ''}
                  onChange={(e) => {
                    const hit = studioVideos.find((v) => v.fullPath === e.target.value);
                    if (hit) { setVideoPath(hit.fullPath); setVideoPreviewUrl(hit.url); }
                  }}
                >
                  <option value="">站内成片库（{studioVideos.length}）</option>
                  {studioVideos.map((v) => (
                    <option key={v.fullPath} value={v.fullPath}>
                      {v.name} ({v.sizeMB}M)
                    </option>
                  ))}
                </select>
                <label className="btn" style={{ width: '100%', padding: '6px 10px', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {uploadingVid ? '导入中…' : '选择电脑本地视频'}
                  <input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" hidden onChange={(e) => { uploadLocalVideo(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>

              {/* 右栏：极简全宽标题 / 正文 / 话题胶囊 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
                  <span className="muted" style={{ fontWeight: 500 }}>标题</span>
                  <input className="input" placeholder={`填写或点击右上角 AI 自动生成 ${activePlatMeta.name} 标题`} value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
                  <span className="muted" style={{ fontWeight: 500 }}>正文文案</span>
                  <textarea className="textarea" rows={3} style={{ minHeight: 84 }} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="填写或 AI 自动生成高互动正文与引导评论" />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
                  <span className="muted" style={{ fontWeight: 500 }}>话题标签（空格或逗号分隔）</span>
                  <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="自动适配平台原生话题标签" />
                </label>
                {tags.trim() && (
                  <div className="row" style={{ gap: 5, marginTop: -4 }}>
                    {tags.split(/[,，\s#]+/).filter(Boolean).slice(0, 8).map((t) => (
                      <span key={t} className="tag" style={{ fontSize: 11 }}>#{t}</span>
                    ))}
                  </div>
                )}
                <details className="small muted">
                  <summary style={{ cursor: 'pointer', userSelect: 'none' }}>高级：本地视频文件路径</summary>
                  <input className="input mono" style={{ marginTop: 6, fontSize: 11.5 }} value={videoPath} onChange={(e) => setVideoPath(e.target.value)} />
                </details>
                <div className="row" style={{ gap: 8, paddingTop: 2 }}>
                  <button
                    className="btn primary"
                    disabled={publishing}
                    onClick={() => {
                      const targetAcc = platAccs[0]
                        ? [{ platform: platAccs[0].platform, account: platAccs[0].account || platAccs[0].name || 'default' }]
                        : undefined;
                      submitPublish(targetAcc);
                    }}
                  >
                    {publishing ? '正在启动自动填表…' : `✦ 一键填入 ${activePlatMeta.name} 发布页`}
                  </button>
                  <button type="button" className="btn" disabled={genCopyBusy} onClick={() => generateAutoCopy(activePlatMeta.id)}>
                    {genCopyBusy ? '生成中…' : '重新生成文案'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="ch-sec-lbl">已连接账号</div>
        <div className="ch-connected-row">
          {platAccs.map((a) => {
            const accId = a.account || a.name || 'default';
            const mk = `${a.platform}:${accId}`;
            const ov = overviewMap[mk];
            const dispName = ov?.nickname || accId;
            return (
              <div key={accId} className="ch-acc-card" style={{ position: 'relative' }}>
                {ov?.avatar ? (
                  <img
                    src={`/api/potato/img-proxy?url=${encodeURIComponent(ov.avatar)}`}
                    alt=""
                    style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, background: '#141416' }}
                  />
                ) : (
                  <div className="ch-avatar">{dispName.slice(0, 2).toUpperCase()}</div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="ch-acc-name">{dispName}</div>
                </div>
                <button
                  className="btn ghost"
                  style={{ padding: '4px 8px', fontSize: 15, letterSpacing: 1 }}
                  title="账号操作"
                  onClick={(e) => { e.stopPropagation(); setAccMenuKey((cur) => (cur === mk ? '' : mk)); }}
                >
                  •••
                </button>
                {accMenuKey === mk && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: 8,
                      width: 156,
                      background: 'var(--card)',
                      border: '1px solid var(--line-hover)',
                      borderRadius: 12,
                      padding: 6,
                      boxShadow: '0 14px 36px rgba(0,0,0,0.16)',
                      zIndex: 50,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <button
                      className="an-ai-item"
                      style={{ padding: '8px 10px', fontSize: 13 }}
                      onClick={() => { setAccMenuKey(''); openBackend(a.platform, accId); }}
                    >
                      <span>↻</span>
                      <span>重连</span>
                    </button>
                    <button
                      className="an-ai-item"
                      style={{ padding: '8px 10px', fontSize: 13, color: '#ef4444' }}
                      onClick={() => { setAccMenuKey(''); removeAccount(a.platform, accId); }}
                    >
                      <span>⊘</span>
                      <span>断开连接</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          <button className="ch-add-acc-card" onClick={() => loginNewAccount(activePlatMeta.id)}>
            <span>＋</span>
            <span>连接其他账号</span>
          </button>
        </div>

        <div className="ch-sec-lbl" style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>已发布内容</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="acc-refresh-btn" disabled={syncingPlatform} onClick={() => syncPlatformNow(activePlatMeta.id)}>
              {syncingPlatform ? '同步中…' : '↻ 刷新'}
            </button>
            {platWorks.length > 0 && (
              <Link to="/analytics" className="btn" style={{ padding: '4px 10px', fontSize: 12, textDecoration: 'none' }}>
                ✦ AI分析 ⌄
              </Link>
            )}
          </div>
        </div>

        {syncingPlatform ? (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
            ◌ 正在同步已发布作品与账号数据…
          </div>
        ) : platWorks.length === 0 ? (
          <div style={{ padding: '56px 0', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
            还没有已发布内容。
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(216px, 236px))', gap: 14 }}>
            {platWorks.map((w: any) => (
              <article
                key={w.id}
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--line)',
                  borderRadius: 14,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {w.cover_url ? (
                  <img
                    src={`/api/potato/img-proxy?url=${encodeURIComponent(w.cover_url)}`}
                    alt=""
                    style={{ width: '100%', height: 132, objectFit: 'cover', display: 'block', background: 'var(--card-2)' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: 132, background: 'var(--card-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>🎬</div>
                )}
                <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {w.title}
                  </div>
                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="small muted">{fmtWorkDate(w.published_at)}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Link to="/analytics" className="ch-mini" title="AI 复盘" style={{ textDecoration: 'none' }}>✦</Link>
                      {w.post_url && <a className="ch-mini" title="查看原作品" href={w.post_url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>↗</a>}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="page" style={{ maxWidth: 1240 }}>
      {/* 顶部栏（对齐截图：连接器 + 发现 / 已连接 N + 搜索 + 自定义连接器） */}
      <div className="ch-top">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>{isEn ? 'Publish Channels & Accounts' : '发布渠道与连接器'}</h1>
          <p className="page-sub" style={{ margin: 0 }}>
            {isEn ? 'Connect social media creator accounts to publish and sync real-time analytics directly in Potato Studio.' : '连接自媒体发布平台账号，在 Potato Studio 中一键发布并自动同步实时数据。'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="input"
            style={{ width: 200, padding: '7px 11px', fontSize: 12.5 }}
            placeholder="🔍 搜索连接器"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          <Link to="/config" className="acc-amber-btn" style={{ textDecoration: 'none' }}>自定义连接器 ⌄</Link>
        </div>
      </div>

      {/* 发现 / 已连接 切换 + 右侧 在数据看板中查看 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <div className="acc-range-tabs">
          <button className={channelTab === 'discover' ? 'on' : ''} onClick={() => setChannelTab('discover')}>
            发现
          </button>
          <button className={channelTab === 'connected' ? 'on' : ''} onClick={() => setChannelTab('connected')}>
            已连接 {new Set(accounts.map((a) => a.platform)).size}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/analytics" className="btn">📊 在数据看板中查看</Link>
          <button className="btn" disabled={checkingAll} onClick={checkAllStatuses}>
            {checkingAll ? '检测中…' : '↻ 检测状态'}
          </button>
          <button className="btn primary" onClick={() => setPubOpen((v) => !v)}>
            {pubOpen ? '收起发片台' : '✦ 一键发片'}
          </button>
        </div>
      </div>

      {statusMsg && <div className="acc-toast">{statusMsg}</div>}

      {/* 可折叠：多平台一键填表发片台（站内视频 + 本地视频 + AI 标题与话题） */}
      {pubOpen && (
        <section className="acc-card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <strong>多平台一键发片（站内成品与本地视频均支持 · 自动生成标题与话题标签）</strong>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn" disabled={genCopyBusy} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => generateAutoCopy()}>
                {genCopyBusy ? 'AI 撰写中…' : '✦ AI 自动生成标题与话题'}
              </button>
              <span className="small muted">已勾选 {pickedCount} 个账号</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10, padding: '8px 10px', borderRadius: 10, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
            <select
              className="select"
              style={{ flex: 1, minWidth: 220, fontSize: 12, padding: '6px 9px' }}
              value={studioVideos.some((v) => v.fullPath === videoPath) ? videoPath : ''}
              onChange={(e) => {
                const hit = studioVideos.find((v) => v.fullPath === e.target.value);
                if (hit) { setVideoPath(hit.fullPath); setVideoPreviewUrl(hit.url); }
              }}
            >
              <option value="">选择 Potato Studio 已生成的成片视频（{studioVideos.length} 个）…</option>
              {studioVideos.map((v) => (
                <option key={v.fullPath} value={v.fullPath}>
                  [{v.source === 'studio' ? '站内成品' : '本地导入'}] {v.name} ({v.sizeMB} MB)
                </option>
              ))}
            </select>
            <label className="btn" style={{ padding: '6px 12px', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {uploadingVid ? '导入中…' : '选择电脑本地视频'}
              <input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" hidden onChange={(e) => { uploadLocalVideo(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
          <div className="pm-grid-2">
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
              <span className="muted">成片 MP4 本地路径</span>
              <input className="input mono" value={videoPath} onChange={(e) => setVideoPath(e.target.value)} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
              <span className="muted">视频标题</span>
              <input className="input" placeholder="填写或一键 AI 生成爆款标题" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
              <span className="muted">正文描述</span>
              <textarea className="textarea" rows={2} placeholder="填写正文文案与剧情简介" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12 }}>
              <span className="muted">话题标签（空格或逗号分隔）</span>
              <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} />
            </label>
          </div>
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            <button className="btn primary" disabled={publishing} onClick={() => submitPublish()}>
              {publishing ? '正在启动自动填表…' : `✦ 一键填表发布（已选 ${pickedCount} 个账号）`}
            </button>
            <button type="button" className="btn" disabled={genCopyBusy} onClick={() => generateAutoCopy()}>
              {genCopyBusy ? '生成中…' : '✦ AI 生成标题与话题标签'}
            </button>
          </div>
        </section>
      )}

      {/* 3×3 极简高质感平台连接器卡片网（严格等高对齐） */}
      <div className="ch-grid">
        {PLATFORMS.filter((pl) => {
          const hasAcc = accounts.some((a) => a.platform === pl.id);
          if (channelTab === 'connected' && !hasAcc) return false;
          if (searchQ.trim() && !`${pl.name} ${pl.desc} ${pl.id}`.toLowerCase().includes(searchQ.trim().toLowerCase())) return false;
          return true;
        }).map((pl) => {
          const list = accounts.filter((a) => a.platform === pl.id);
          const isWaiting = Boolean(waitingPlatform[pl.id]);
          return (
            <div key={pl.id} className={`ch-card ${list.length > 0 ? 'connected' : ''}`} onClick={() => setActivePlatform(pl.id)} style={{ cursor: 'pointer' }}>
              <div className="ch-card-main">
                <div
                  className="ch-icon"
                  style={{ background: pl.bg, color: pl.fg, border: pl.border ? `1px solid ${pl.border}` : 'none' }}
                >
                  <PlatformIcon id={pl.id} />
                </div>

                <div className="ch-info">
                  <div className="ch-name" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span>{pl.name}</span>
                    {list.length > 0 && <span className="acc-st-pill ok">● 已连接</span>}
                  </div>
                  <div className="ch-desc">
                    {isWaiting
                      ? '请在弹出窗口中完成登录，完成后自动关闭并同步…'
                      : list.length > 0
                        ? `已连 ${list.length} 个账号：${list.map((a) => overviewMap[`${a.platform}:${a.account || a.name}`]?.nickname || a.account || a.name).join('、')}`
                        : pl.desc}
                  </div>
                </div>

                {channelTab === 'connected' || list.length > 0 ? (
                  <span style={{ color: 'var(--muted)', fontSize: 18, padding: '0 4px' }} title="点击管理账号与查看已发布内容">›</span>
                ) : isWaiting ? (
                  <button
                    className="ch-cancel"
                    onClick={(e) => { e.stopPropagation(); setWaitingPlatform((w) => { const n = { ...w }; delete n[pl.id]; return n; }); }}
                  >
                    取消
                  </button>
                ) : (
                  <button className="ch-plus" title={`添加 ${pl.name} 账号`} onClick={(e) => { e.stopPropagation(); loginNewAccount(pl.id); }}>
                    ＋
                  </button>
                )}
              </div>

              {list.length > 0 && pubOpen && (
                <div className="ch-accs" onClick={(e) => e.stopPropagation()}>
                  {list.map((a) => {
                    const accId = a.account || a.name || 'default';
                    const ov = overviewMap[`${a.platform}:${accId}`];
                    const key = `${a.platform}:${accId}`;
                    const isReady = a.ready || a.state === 'ready' || a.status === 'ready';
                    return (
                      <div key={key} className="ch-acc-row">
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', minWidth: 0 }}>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedAccounts[key])}
                            onChange={(e) => setSelectedAccounts((m) => ({ ...m, [key]: e.target.checked }))}
                          />
                          <span className="ch-acc-name">{ov?.nickname || accId}</span>
                          <span className={`acc-st-pill ${isReady ? 'ok' : ''}`}>
                            {isReady ? '已连接' : '登录中'}
                          </span>
                        </label>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="ch-mini" onClick={() => openBackend(a.platform, accId)}>后台</button>
                          <button className="ch-mini danger" onClick={() => removeAccount(a.platform, accId)}>删</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部「发布记录」统计卡片 */}
      <section className="acc-card acc-history-card">
        <div className="acc-hist-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <strong>发布记录</strong>
            <div className="acc-range-tabs">
              {([
                [1, '今天'],
                [7, '近 7 天'],
                [30, '近 30 天'],
              ] as const).map(([d, lbl]) => (
                <button key={d} className={rangeDays === d ? 'on' : ''} onClick={() => setRangeDays(d)}>
                  {lbl}
                </button>
              ))}
            </div>
            <button className="acc-refresh-btn" onClick={() => loadAll()}>↻ 刷新</button>
          </div>
        </div>

        <div className="acc-hist-stats">
          <span>共 <b>{filteredHistory.length}</b> 条</span>
          <span style={{ color: '#22c55e' }}>已发布 <b>{statPublished}</b></span>
          <span style={{ color: '#ef4444' }}>失败 <b>{statFailed}</b></span>
          <span style={{ color: '#e08a52' }}>待核对 <b>{statPending}</b></span>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="acc-empty-line" style={{ marginTop: 8 }}>这段时间还没有发布。</div>
        ) : (
          <div className="acc-acc-list" style={{ marginTop: 10 }}>
            {filteredHistory.slice(0, 20).map((j) => (
              <div key={j.id} className="acc-acc-row">
                <div><strong>{j.platform}</strong> · {j.account} · {j.title || j.id}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`acc-st-pill ${['submitted', 'verified', 'succeeded'].includes(j.state) ? 'ok' : ''}`}>{j.state}</span>
                  <span className="small muted">{j.createdAt ? new Date(j.createdAt).toLocaleString('zh-CN') : ''}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
