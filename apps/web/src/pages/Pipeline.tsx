import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PIPELINE_URL } from '../lib/api';
import ModelPicker from '../components/ModelPicker';
import { MediaSpecBar } from '../components/MediaSpecBar';
import { formatDurationLabel } from '../lib/mediaSpecs';

const DEMO_SCRIPT_30S = `女HR（傲慢强势）：入职前先交三千块培训押金，干不满一年不退，这是公司硬规定。
求职者（错愕质疑）：什么？来上班还要先交钱？姐，这听着不太合法吧。
女HR（不耐烦威胁）：不愿意就赶紧走，门外排着队要这个岗位的人多的是！
求职者（走廊冷静举报）：喂，劳动监察吗？我要举报入职押金诈骗，刚才全程我都录音了！
女HR（贪婪得意）：哟，想通了？现金就行，拿过来我点点！
调查员（破门威严）：别动，劳动监察局！你们涉嫌求职诈骗，人赃并获！`;

type JobSummary = {
  id: string;
  state: string;
  shots: number;
  imagesOk?: number;
  mediaOk?: number;
  voiceOk?: number;
  createdAt: number;
};

type SkillItem = { id: string; title: string; description: string; source: string };

export default function Pipeline() {
  const [mode, setMode] = useState<'manju' | 'replica' | 'tail' | 'skills'>('manju');
  const [script, setScript] = useState('');
  const [stylePreset, setStylePreset] = useState('2d-cel');
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [targetTotalSec, setTargetTotalSec] = useState(30);
  const [longPlanBusy, setLongPlanBusy] = useState(false);
  const [sceneLock, setSceneLock] = useState('现代都市室内与街道，统一电影感自然光影');
  const [seconds, setSeconds] = useState(5);
  const [resolution, setResolution] = useState('720p');
  const [imageProvider, setImageProvider] = useState<'pool' | 'comfyui' | 'custom'>('pool');
  const [comfyuiUrl, setComfyuiUrl] = useState('http://127.0.0.1:8188');
  const [imageModel, setImageModel] = useState('muse-image-协议');
  const [videoProvider, setVideoProvider] = useState<'pool' | 'custom' | 'local-kenburns'>('pool');
  const [videoModel, setVideoModel] = useState('muse-video-协议');
  const [fallbackKenBurns, setFallbackKenBurns] = useState(true);
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  const [parsed, setParsed] = useState<any>(null);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [active, setActive] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadJobs = async () => {
    try {
      const r = await fetch(`${PIPELINE_URL}/v1/jobs`).then((x) => x.json());
      setJobs(r.jobs || []);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    try {
      const draft = sessionStorage.getItem('potato_draft_prompt');
      if (draft) { setScript(draft); sessionStorage.removeItem('potato_draft_prompt'); }
    } catch { /* ignore */ }
    loadJobs();
    fetch(`${PIPELINE_URL}/v1/skills`)
      .then((x) => x.json())
      .then((d) => setSkills(d.skills || []))
      .catch(() => {});
    const id = setInterval(loadJobs, 5000);
    return () => clearInterval(id);
  }, []);

  const generateLongformDramaScript = async (secOverride?: number) => {
    const dur = Math.min(60, Math.max(20, secOverride ?? targetTotalSec));
    setLongPlanBusy(true);
    setMsg(`正在按「${formatDurationLabel(dur)}」规格自动拆分漫剧分镜与对白…`);
    try {
      const topic = script.trim().split('\n')[0]?.slice(0, 60) || '都市职场反套路逆袭漫剧';
      const r = await fetch('/api/potato/video/longform-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          totalSeconds: dur,
          clipSeconds: seconds,
          ratio: aspectRatio,
          resolution,
          engine: 'deepseek-chat',
          reasoningEffort: 'high',
        }),
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '规划失败');
      setScript(r.fullScript);
      setMsg(`✓ 已生成 ${formatDurationLabel(dur)} 分镜剧本（${r.chapters.length} 幕 · 约 ${r.totalShots} 镜 · 约 ${r.estimatedWords} 字），已自动拆镜预览`);
      await parsePreview(r.fullScript);
    } catch (e: any) {
      setMsg(`分镜规划提示：${e?.message || e}`);
    } finally {
      setLongPlanBusy(false);
    }
  };

  const inspectJob = async (id: string) => {
    const r = await fetch(`${PIPELINE_URL}/v1/jobs/${id}`).then((x) => x.json());
    setActive(r);
  };

  const parsePreview = async (overrideScript?: string) => {
    const src = (overrideScript ?? script).trim();
    if (!src) {
      setMsg('请先输入剧本，或点右上角「✨ 填入 30 秒漫剧示例」快速测试');
      return;
    }
    setBusy(true);
    if (!overrideScript) setMsg('');
    try {
      const r = await fetch(`${PIPELINE_URL}/v1/storyboard/parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: src, stylePreset, aspectRatio, sceneLock, seconds }),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || '解析失败');
      setParsed(r);
      setMsg(`已拆解 ${r.characters?.length || 0} 个角色连戏锁 + ${r.shots?.length || 0} 个情绪分镜（预览不消耗额度）`);
    } catch (e: any) {
      setMsg(`解析失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const updateCharLock = (idx: number, val: string) => {
    if (!parsed) return;
    const next = { ...parsed, characters: parsed.characters.map((c: any, i: number) => (i === idx ? { ...c, consistencyLock: val } : c)) };
    setParsed(next);
  };

  const updateShotField = (idx: number, field: string, val: string) => {
    if (!parsed) return;
    const next = { ...parsed, shots: parsed.shots.map((s: any, i: number) => (i === idx ? { ...s, [field]: val } : s)) };
    setParsed(next);
  };

  const startManjuJob = async (stage: 'full' | 'images-only' | 'voice-only') => {
    const effScript = script.trim();
    if (!effScript && !(parsed?.shots?.length)) {
      setMsg('请先输入剧本（或点「✨ 填入 30 秒漫剧示例」），再启动全自动生成');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const payload: any = {
        script,
        shots: parsed?.shots,
        characters: parsed?.characters,
        stylePreset,
        aspectRatio,
        sceneLock,
        seconds,
        resolution,
        fit: 'audio',
        autoImage: stage === 'full' || stage === 'images-only',
        autoVideo: stage === 'full',
        autoVoice: stage === 'full' || stage === 'voice-only',
        stage: stage === 'full' ? undefined : stage,
        imageProvider,
        comfyuiUrl,
        imageModel,
        imageBaseUrl: customBaseUrl || undefined,
        imageApiKey: customApiKey || undefined,
        videoProvider,
        videoModel,
        videoBaseUrl: customBaseUrl || undefined,
        videoApiKey: customApiKey || undefined,
        fallbackKenBurns,
      };
      const r = await fetch(`${PIPELINE_URL}/v1/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || '提交失败');
      setMsg(`自动化流水线已启动：${r.jobId}（${r.shots} 镜）`);
      await loadJobs();
      await inspectJob(r.jobId);
    } catch (e: any) {
      setMsg(`提交失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const submitLegacy = async () => {
    setBusy(true);
    setMsg('');
    try {
      const url = mode === 'replica' ? `${PIPELINE_URL}/v1/replica` : `${PIPELINE_URL}/v1/tail-continue`;
      const payload =
        mode === 'replica'
          ? { videoUrl, segments: script.split('\n').filter(Boolean).map((p) => ({ prompt: p, seconds })) }
          : { firstVideoUrl: videoUrl, prompts: script.split('\n').filter(Boolean), seconds };
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || '提交失败');
      setMsg(`任务已创建：${r.jobId}`);
      await loadJobs();
      await inspectJob(r.jobId);
    } catch (e: any) {
      setMsg(`提交失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const retryStep = async (id: string, step: 'image' | 'media' | 'voice' | 'compose' | 'all', index?: number) => {
    await fetch(`${PIPELINE_URL}/v1/jobs/${id}/retry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ step, ...(typeof index === 'number' ? { index } : {}) }),
    });
    setTimeout(() => inspectJob(id), 800);
  };

  return (
    <main className="page">
      <div className="hero-header">
        <div>
          <span className="eyebrow">AUTO MANJU FACTORY · 开源漫剧自动化工厂</span>
          <h1 className="page-title">全自动生图 · 生视频漫剧流水线</h1>
          <p className="page-sub">
            融合角色连戏锁、关键帧驱动与并发合成：先预览锁定角色与分镜，再一键并发批量生图、图生视频、多角色情绪配音与 FFmpeg 成片。
          </p>
        </div>
        <div className="row">
          <span className="tag ok">已装 {skills.length || 16} 套漫剧技能</span>
          <Link to="/accounts" className="btn">原生多平台发布 →</Link>
        </div>
      </div>

      <div className="pill-tabs" style={{ marginBottom: 18 }}>
        <button className={`pill-tab ${mode === 'manju' ? 'active' : ''}`} onClick={() => setMode('manju')}>🎬 漫剧全自动生图/生视频</button>
        <button className={`pill-tab ${mode === 'replica' ? 'active' : ''}`} onClick={() => setMode('replica')}>🔁 拆段复刻</button>
        <button className={`pill-tab ${mode === 'tail' ? 'active' : ''}`} onClick={() => setMode('tail')}>🎞️ 尾帧续接</button>
        <button className={`pill-tab ${mode === 'skills' ? 'active' : ''}`} onClick={() => setMode('skills')}>🧩 16 套开源漫剧技能 ({skills.length})</button>
      </div>

      {mode === 'skills' ? (
        <div className="grid three">
          {skills.map((s) => (
            <div key={s.id} className="card">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <b className="mono">{s.id}</b>
                <span className={`tag ${s.source.includes('MIT') ? 'ok' : ''}`}>{s.source}</span>
              </div>
              <p className="small">{s.description}</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid two" style={{ gridTemplateColumns: '1.35fr 0.85fr' }}>
            <div className="card">
              {mode === 'manju' ? (
                <>
                  <MediaSpecBar
                    kind="drama"
                    activeRatio={aspectRatio}
                    onSelect={(spec) => {
                      setAspectRatio(spec.ratio);
                      if (spec.width >= 3000 || spec.height >= 3000) setResolution('4K');
                      else if (spec.width >= 2000 || spec.height >= 2000) setResolution('2K');
                      else if (spec.width >= 1080 || spec.height >= 1080) setResolution('1080p');
                      else setResolution('720p');
                      setMsg(`已套用「${spec.name}」规格（${spec.width}×${spec.height} px · ${spec.fps || 24}fps）`);
                    }}
                  />

                  <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--card)', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 12, fontWeight: 600 }}>单镜 / 短视频生成时长（4s–60s · 对齐画布）</span>
                      <span className="num small muted">当前单镜：{seconds}s</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 11, background: 'var(--card-2)' }}>
                      {[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSeconds(s)}
                          style={{
                            height: 30, borderRadius: 8, border: 'none', cursor: 'pointer',
                            fontSize: 12, fontWeight: seconds === s ? 700 : 500,
                            background: seconds === s ? 'var(--cta-bg)' : 'transparent',
                            color: seconds === s ? 'var(--cta-fg)' : 'var(--fg)',
                            transition: 'all 0.12s ease',
                          }}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>

                    <div className="row" style={{ justifyContent: 'space-between', marginTop: 2 }}>
                      <span style={{ fontSize: 12, fontWeight: 600 }}>目标成片总时长（20s–60s）</span>
                      <span className="num small muted">当前：{formatDurationLabel(targetTotalSec)} · 约 {Math.max(1, Math.ceil(targetTotalSec / Math.max(3, seconds)))} 镜</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 11, background: 'var(--card-2)' }}>
                      {[20, 25, 30, 35, 40, 45, 50, 55, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setTargetTotalSec(sec)}
                          style={{
                            height: 30, borderRadius: 8, border: 'none', cursor: 'pointer',
                            fontSize: 11.5, fontWeight: targetTotalSec === sec ? 700 : 500,
                            background: targetTotalSec === sec ? 'var(--cta-bg)' : 'transparent',
                            color: targetTotalSec === sec ? 'var(--cta-fg)' : 'var(--fg)',
                            whiteSpace: 'nowrap',
                            transition: 'all 0.12s ease',
                          }}
                        >
                          {formatDurationLabel(sec)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn"
                      disabled={longPlanBusy || busy}
                      style={{ width: '100%', justifyContent: 'center', height: 32, fontSize: 12 }}
                      onClick={() => generateLongformDramaScript(Math.min(60, Math.max(20, targetTotalSec)))}
                    >
                      {longPlanBusy ? '规划中…' : '✦ 按时长自动规划分镜剧本'}
                    </button>
                  </div>

                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                    <h3 style={{ margin: 0 }}>① 输入剧本 / 逐句情绪对白</h3>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        className="btn small"
                        onClick={() => {
                          setScript(DEMO_SCRIPT_30S);
                          setSeconds(5);
                          parsePreview(DEMO_SCRIPT_30S);
                        }}
                      >
                        ✨ 填入 30 秒漫剧示例
                      </button>
                      <button className="btn ghost small" onClick={() => { setScript(''); setParsed(null); }}>清空</button>
                    </div>
                  </div>
                  <textarea className="textarea" rows={7} value={script} onChange={(e) => setScript(e.target.value)} placeholder={"粘贴剧本或逐句分镜对白，例如：\n主角：雨夜霓虹街角，他撑伞停步抬头望向大楼。\n配角：你真的决定现在进去吗？"} />

                  <div className="grid three" style={{ marginTop: 12 }}>
                    <div>
                      <label className="label">漫剧画风锁</label>
                      <select className="select" value={stylePreset} onChange={(e) => setStylePreset(e.target.value)}>
                        <option value="2d-cel">2D 扁平赛璐璐爆款漫剧（9:16）</option>
                        <option value="anime-cinematic">电影级日系动画</option>
                        <option value="3d-guoman">3D 虚幻国漫质感</option>
                        <option value="realistic-drama">写实电影感短剧</option>
                        <option value="ink-wuxia">国风水墨仙侠</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">画幅比例</label>
                      <select className="select" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)}>
                        <option value="9:16">9:16 竖屏（抖音/红果/TikTok）</option>
                        <option value="3:4">3:4 竖版（小红书切片）</option>
                        <option value="16:9">16:9 横屏（B站/YouTube 番剧）</option>
                        <option value="21:9">21:9 电影宽银幕</option>
                        <option value="1:1">1:1 方形</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">默认单镜时长（秒）</label>
                      <input className="input" type="number" min={3} max={12} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} />
                    </div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <label className="label">全局场景连戏锁（固定光照/背景，防切镜跳戏）</label>
                    <input className="input" value={sceneLock} onChange={(e) => setSceneLock(e.target.value)} />
                  </div>

                  <hr className="sep" />
                  <h3 style={{ marginBottom: 10 }}>② 自动化生图 & 生视频引擎路由</h3>
                  <div className="grid two">
                    <div>
                      <label className="label">批量生图引擎</label>
                      <select className="select" value={imageProvider} onChange={(e) => setImageProvider(e.target.value as any)}>
                        <option value="pool">Zaojing Studio 生成池（Muse 50 账号池）</option>
                        <option value="comfyui">本地 ComfyUI 批量工作流（:8188）</option>
                        <option value="custom">自定义兼容渠道（Seedream / Gemini / Tela）</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">批量生视频引擎</label>
                      <select className="select" value={videoProvider} onChange={(e) => setVideoProvider(e.target.value as any)}>
                        <option value="pool">Zaojing Studio 生成池（图生视频 Seedance / 可灵）</option>
                        <option value="custom">自定义视频渠道 API</option>
                        <option value="local-kenburns">纯本地 FFmpeg 关键帧运镜（零额度消耗）</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid three" style={{ marginTop: 10 }}>
                    <div>
                      <label className="label">生图模型（直连 Muse）</label>
                      <ModelPicker kind="image" value={imageModel} onChange={setImageModel} />
                    </div>
                    <div>
                      <label className="label">生视频模型（直连 Muse）</label>
                      <ModelPicker kind="video" value={videoModel} onChange={setVideoModel} />
                    </div>
                    <div>
                      <label className="label">分辨率</label>
                      <select className="select" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                        <option value="480p">480p</option>
                        <option value="720p">720p</option>
                        <option value="1080p">1080p</option>
                        <option value="2K">2K (1440p)</option>
                        <option value="4K">4K (2160p)</option>
                      </select>
                    </div>
                  </div>

                  {imageProvider === 'comfyui' && (
                    <div style={{ marginTop: 10 }}>
                      <label className="label">ComfyUI 服务地址</label>
                      <input className="input" value={comfyuiUrl} onChange={(e) => setComfyuiUrl(e.target.value)} />
                    </div>
                  )}

                  {(imageProvider === 'custom' || videoProvider === 'custom') && (
                    <div className="grid two" style={{ marginTop: 10 }}>
                      <div>
                        <label className="label">自定义渠道 BaseURL</label>
                        <input className="input" value={customBaseUrl} onChange={(e) => setCustomBaseUrl(e.target.value)} placeholder="https://.../v1" />
                      </div>
                      <div>
                        <label className="label">API Key</label>
                        <input className="input" type="password" value={customApiKey} onChange={(e) => setCustomApiKey(e.target.value)} placeholder="sk-..." />
                      </div>
                    </div>
                  )}

                  <label className="row small" style={{ marginTop: 10, cursor: 'pointer' }}>
                    <input type="checkbox" checked={fallbackKenBurns} onChange={(e) => setFallbackKenBurns(e.target.checked)} />
                    <span>若视频 API 暂无额度，自动用已生成的分镜关键帧做本地 Ken Burns 运镜兜底（避免整批中断）</span>
                  </label>

                  <div className="row" style={{ marginTop: 14 }}>
                    <button className="btn" disabled={busy} onClick={() => parsePreview()}>
                      🔍 先拆解预览（角色连戏锁 + 分镜，不花钱）
                    </button>
                    <button className="btn" disabled={busy} onClick={() => startManjuJob('images-only')}>
                      🖼️ 仅批量自动生图
                    </button>
                    <button className="btn" disabled={busy} onClick={() => startManjuJob('voice-only')}>
                      🎙️ 仅批量情绪配音
                    </button>
                    <button className="btn primary" disabled={busy} onClick={() => startManjuJob('full')}>
                      🚀 一键全自动生图+生视频+成片
                    </button>
                  </div>
                  {msg && <p className="small" style={{ marginTop: 10, color: 'var(--accent-2)' }}>{msg}</p>}
                </>
              ) : (
                <>
                  <h3>{mode === 'replica' ? '拆段复刻' : '尾帧续接'}</h3>
                  <div style={{ marginBottom: 10 }}>
                    <label className="label">{mode === 'replica' ? '源视频 URL / 路径' : '首段视频 URL / 路径'}</label>
                    <input className="input" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="http://... 或本地视频路径" />
                  </div>
                  <label className="label">分段镜头提示词（每行一段）</label>
                  <textarea className="textarea" rows={6} value={script} onChange={(e) => setScript(e.target.value)} />
                  <div className="row" style={{ marginTop: 12 }}>
                    <button className="btn primary" disabled={busy} onClick={submitLegacy}>启动任务</button>
                    {msg && <span className="small muted">{msg}</span>}
                  </div>
                </>
              )}
            </div>

            <div className="card">
              <h3>最近流水线任务（{jobs.length}）</h3>
              {!jobs.length && <p className="muted">暂无任务。先点左侧「先拆解预览」确认角色连戏锁与分镜，再点批量生成即可。</p>}
              <div style={{ maxHeight: 520, overflow: 'auto' }}>
                {jobs.map((j) => (
                  <div key={j.id} className="list-item" onClick={() => inspectJob(j.id)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div>
                      <div className="b mono">{j.id}</div>
                      <div className="small muted">
                        {j.shots} 镜 · 图 {j.imagesOk ?? 0}/{j.shots} · 视 {j.mediaOk ?? 0}/{j.shots} · 音 {j.voiceOk ?? 0}/{j.shots}
                      </div>
                    </div>
                    <span className={`tag ${j.state === 'succeeded' || j.state === 'images_ready' ? 'ok' : j.state === 'failed' ? 'err' : ''}`}>{j.state}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {parsed && mode === 'manju' && (
            <div className="card" style={{ marginTop: 18 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>角色连戏锁 & 分镜预览（确认后不跑偏）</h3>
                <div className="row">
                  <span className="tag">角色 {parsed.preview?.characterSheets}</span>
                  <span className="tag">关键帧图 {parsed.preview?.keyframeImages} 张</span>
                  <span className="tag">视频 {parsed.preview?.videoClips} 段</span>
                  <span className="tag ok">预计 {parsed.preview?.estimatedDurationSec} 秒</span>
                </div>
              </div>

              <div className="grid three" style={{ marginBottom: 14 }}>
                {(parsed.characters || []).map((c: any, idx: number) => (
                  <div key={c.name} style={{ background: 'var(--card-2)', border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
                    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                      <b>{c.name}</b>
                      <span className="tag mono">{c.voice}</span>
                    </div>
                    <label className="label">固定外观连戏锁（会注入该角色所有镜头）</label>
                    <textarea className="textarea" style={{ minHeight: 62 }} value={c.consistencyLock} onChange={(e) => updateCharLock(idx, e.target.value)} />
                  </div>
                ))}
              </div>

              <div className="grid two">
                {(parsed.shots || []).map((s: any, idx: number) => (
                  <div key={idx} style={{ background: 'var(--card-2)', border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
                    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                      <b>第 {idx + 1} 镜 · {s.speaker}</b>
                      <span className="tag">{s.emotion} · {s.seconds}s</span>
                    </div>
                    <div className="small" style={{ marginBottom: 6 }}>台词：{s.voice}</div>
                    <label className="label">生图提示词（已绑定角色连戏锁 + 表情动作）</label>
                    <textarea className="textarea" style={{ minHeight: 54 }} value={s.imagePrompt} onChange={(e) => updateShotField(idx, 'imagePrompt', e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {active?.job && (
            <div className="card" style={{ marginTop: 18 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>任务实况：<span className="mono">{active.job.id}</span></h3>
                <div className="row">
                  <span className="tag">关键帧 {active.progress?.images}</span>
                  <span className="tag">视频 {active.progress?.media}</span>
                  <span className="tag">配音 {active.progress?.voice}</span>
                  <span className="tag">合成 {active.progress?.compose}</span>
                  <button className="btn small" onClick={() => retryStep(active.job.id, 'image')}>重绘失败图</button>
                  <button className="btn small" onClick={() => retryStep(active.job.id, 'media')}>重做失败视频</button>
                  <button className="btn small" onClick={() => retryStep(active.job.id, 'compose')}>重新合成</button>
                </div>
              </div>
              {active.job.error && <p className="tag err" style={{ marginBottom: 10 }}>{active.job.error}</p>}
              {active.job.compose?.outputPath && (
                <div className="row" style={{ marginBottom: 12 }}>
                  <span className="tag ok">成片路径：{active.job.compose.outputPath}</span>
                  <Link className="btn primary small" to="/accounts">去原生发布器一键发抖音/小红书 →</Link>
                </div>
              )}

              <div className="grid three">
                {(active.job.shots || []).map((s: any, idx: number) => {
                  const im = active.job.images?.items?.[idx];
                  const vd = active.job.media?.items?.[idx];
                  const vo = active.job.voice?.items?.[idx];
                  return (
                    <div key={idx} style={{ background: 'var(--card-2)', border: '1px solid var(--line)', borderRadius: 12, padding: 10 }}>
                      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                        <b>第 {idx + 1} 镜 · {s.speaker || '旁白'}</b>
                        <span className="small muted">{s.seconds}s</span>
                      </div>
                      {im?.url && (
                        <img src={im.url} alt={`shot-${idx + 1}`} style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8, marginBottom: 6 }} />
                      )}
                      <div className="small muted" style={{ marginBottom: 6 }}>{(s.voice || '').slice(0, 48)}</div>
                      <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                        <span className={`tag ${im?.state === 'succeeded' ? 'ok' : im?.state === 'failed' ? 'err' : ''}`}>图:{im?.state || '-'}</span>
                        <span className={`tag ${vd?.state === 'succeeded' ? 'ok' : vd?.state === 'failed' ? 'err' : ''}`}>视:{vd?.state || '-'}</span>
                        <span className={`tag ${vo?.state === 'succeeded' ? 'ok' : vo?.state === 'failed' ? 'err' : ''}`}>音:{vo?.state || '-'}</span>
                      </div>
                      {vo?.url && <audio controls src={vo.url} style={{ width: '100%', height: 28, marginBottom: 6 }} />}
                      {(im?.error || vd?.error) && <div className="small" style={{ color: 'var(--err)', marginBottom: 6 }}>{(im?.error || vd?.error).slice(0, 80)}</div>}
                      <div className="row" style={{ gap: 6 }}>
                        <button className="btn ghost small" onClick={() => retryStep(active.job.id, 'image', idx)}>重绘图</button>
                        <button className="btn ghost small" onClick={() => retryStep(active.job.id, 'media', idx)}>重做视频</button>
                        <button className="btn ghost small" onClick={() => retryStep(active.job.id, 'voice', idx)}>重配音</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
