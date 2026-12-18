import { useEffect, useState } from 'react';

export default function PublishHub() {
  const [series, setSeries] = useState('Potato漫剧');
  const [episode, setEpisode] = useState('EP01');
  const [episodeNum, setEpisodeNum] = useState(1);
  const [videoPath, setVideoPath] = useState('');
  const [cover3x4Path, setCover3x4Path] = useState('');
  const [cover4x3Path, setCover4x3Path] = useState('');
  const [douyinTitle, setDouyinTitle] = useState('Potato Studio 漫剧第 1 集');
  const [douyinBody, setDouyinBody] = useState('全 AI 漫剧 6 镜头实测成片，欢迎评论区催更下一集！');
  const [douyinTopics, setDouyinTopics] = useState('AI漫剧,二次元,原创动画');
  const [xhsTitle, setXhsTitle] = useState('AI漫剧第1集实测');
  const [xhsBody, setXhsBody] = useState('用 Potato 工作台做的 6 镜头 AI 漫剧，保持角色一致性并完成配音合成。');
  const [xhsTopics, setXhsTopics] = useState('AI漫剧,AI动画,漫剧制作');
  const [result, setResult] = useState<any>(null);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [exportsRoot, setExportsRoot] = useState('');
  const [busy, setBusy] = useState(false);

  const loadExports = async () => {
    try {
      const r = await fetch('/api/potato/exports').then((x) => x.json());
      setExportsRoot(r.exportsRoot || '');
      setEpisodes(r.episodes || []);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    loadExports();
  }, []);

  const createHandoff = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/potato/handoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          series,
          episode,
          episodeNum,
          videoPath: videoPath.trim(),
          cover3x4Path: cover3x4Path.trim(),
          cover4x3Path: cover4x3Path.trim(),
          douyin: true,
          xhs: true,
          douyinTitle,
          douyinBody,
          douyinTopics,
          xhsTitle,
          xhsBody,
          xhsTopics,
        }),
      }).then((x) => x.json());
      setResult(r);
      await loadExports();
    } catch (e: any) {
      setResult({ ok: false, error: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <h1 className="page-title">Potato 成片打包导出</h1>
      <p className="page-sub">
        把 Potato 画布与漫剧工厂产出的成片 MP4 + 封面 + 各平台差异化文案自动执行 FFmpeg faststart 封装并生成标准交付包，随时送往「发布账号」一键填入各平台上传页。
      </p>

      <div className="grid two">
        <div className="card">
          <h3>一键生成成片交付包（抖音 + 小红书）</h3>
          <div className="row">
            <div style={{ flex: 1 }}>
              <label className="label">系列名</label>
              <input className="input" value={series} onChange={(e) => setSeries(e.target.value)} />
            </div>
            <div style={{ width: 120 }}>
              <label className="label">集目录名</label>
              <input className="input" value={episode} onChange={(e) => setEpisode(e.target.value)} />
            </div>
            <div style={{ width: 90 }}>
              <label className="label">期号</label>
              <input className="input" type="number" value={episodeNum} onChange={(e) => setEpisodeNum(Number(e.target.value))} />
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <label className="label">成片 MP4 本地路径（可选；自动用 FFmpeg 加 faststart，防止小红书/抖音报无视频流）</label>
            <input className="input mono" value={videoPath} onChange={(e) => setVideoPath(e.target.value)} placeholder="./exports/output.mp4" />
          </div>

          <div className="row" style={{ marginTop: 10 }}>
            <div style={{ flex: 1 }}>
              <label className="label">竖封面 3:4 路径（小红书/抖音竖）</label>
              <input className="input mono" value={cover3x4Path} onChange={(e) => setCover3x4Path(e.target.value)} placeholder="可选：本地 PNG/JPG 路径" />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label">横封面 4:3 路径（抖音横/B站）</label>
              <input className="input mono" value={cover4x3Path} onChange={(e) => setCover4x3Path(e.target.value)} placeholder="可选：本地 PNG/JPG 路径" />
            </div>
          </div>

          <hr className="sep" />
          <div className="grid two">
            <div>
              <label className="label">抖音标题</label>
              <input className="input" value={douyinTitle} onChange={(e) => setDouyinTitle(e.target.value)} />
              <label className="label" style={{ marginTop: 8 }}>抖音正文</label>
              <textarea className="textarea" style={{ minHeight: 72 }} value={douyinBody} onChange={(e) => setDouyinBody(e.target.value)} />
              <label className="label" style={{ marginTop: 8 }}>抖音话题（逗号分隔）</label>
              <input className="input" value={douyinTopics} onChange={(e) => setDouyinTopics(e.target.value)} />
            </div>
            <div>
              <label className="label">小红书标题（≤20字）</label>
              <input className="input" maxLength={20} value={xhsTitle} onChange={(e) => setXhsTitle(e.target.value)} />
              <label className="label" style={{ marginTop: 8 }}>小红书正文</label>
              <textarea className="textarea" style={{ minHeight: 72 }} value={xhsBody} onChange={(e) => setXhsBody(e.target.value)} />
              <label className="label" style={{ marginTop: 8 }}>小红书话题（逗号分隔）</label>
              <input className="input" value={xhsTopics} onChange={(e) => setXhsTopics(e.target.value)} />
            </div>
          </div>

          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn primary" disabled={busy} onClick={createHandoff}>
              {busy ? '生成中...' : '生成发布工程（写入 exports）'}
            </button>
            <a className="btn" href="/accounts">前往原生发布账号</a>
          </div>

          {result && (
            <div style={{ marginTop: 12 }}>
              <span className={`tag ${result.ok ? 'ok' : 'err'}`}>
                {result.ok ? `已生成：${result.episodeDir}` : `失败：${result.error}`}
              </span>
              {result.warnings?.map((w: string, i: number) => (
                <p key={i} className="small muted">{w}</p>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>分发工作台与插件接入</h3>
          <p>
            <b>交接根目录：</b><span className="mono">{exportsRoot || 'F:\\ai-manju-workbench\\exports'}</span>
          </p>
          <p>
            <b>Potato 发布助手（Chrome 扩展）：</b>在 Chrome 打开 <span className="mono">chrome://extensions</span> → 开启右上角「开发者模式」→ 点「加载已解压的扩展程序」→ 选择 <span className="mono">mdldm-maitian-publisher</span> 目录。
          </p>
          <p>
            使用方式：先在 Chrome 登录抖音和小红书创作者后台 → 打开右侧 Potato 发布助手面板 → 选择上面的交接目录 → 勾选抖音 & 小红书 → 一键填写 → 人工核对声明后手动点发布。
          </p>

          <hr className="sep" />
          <h3>已有交接工程（{episodes.length}）</h3>
          {!episodes.length && <p className="muted">还没有发布工程，在左侧生成第一期吧。</p>}
          {episodes.map((ep, i) => (
            <div key={i} className="list-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="b">{ep.series} / {ep.episode}</div>
                <div className="small mono muted">{ep.dir}</div>
              </div>
              <div className="row">
                <span className={`tag ${ep.hasVideo ? 'ok' : ''}`}>{ep.hasVideo ? '含 MP4' : '待放 MP4'}</span>
                <span className={`tag ${ep.hasPublishJson ? 'ok' : ''}`}>{ep.hasPublishJson ? 'publish.json' : '示例'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
