import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { generateVideo } from '../canvas/generate';
import { PIPELINE_URL } from '../lib/api';
import { useAiConfig, useAssets, useLocale } from '../lib/store';
import ModelPicker from '../components/ModelPicker';
import { MediaSpecBar } from '../components/MediaSpecBar';
import { VIDEO_DURATION_PRESETS, formatDurationLabel } from '../lib/mediaSpecs';

type TopMode = 'generate' | 'replica' | 'motion' | 'avatar' | 'depth';
type SubMode = 'subject' | 'img2vid' | 'frames' | 'edit' | 'vidref';

type VideoTemplate = {
  id: string;
  cat: 'ecom' | 'multi' | 'frames' | 'vidref' | 'drama' | 'anime';
  title: string;
  desc: string;
  seconds: number;
  ratio: string;
  subMode: SubMode;
  img: string;
  assetsCount: number;
  prompt: string;
};

const TEMPLATES: VideoTemplate[] = [
  {
    id: 'tpl-manju-office', cat: 'drama', title: '都市漫剧 · 冲突情绪对峙', desc: '双角色正反打推镜，强化微表情、眼神与情绪张力',
    seconds: 5, ratio: '9:16', subMode: 'subject', img: '/showcase/showcase-manju.jpg', assetsCount: 2,
    prompt: '2D 扁平赛璐璐都市漫剧，现代玻璃办公室。镜头先微仰拍推近对手角色强势挑眉说话，再快速切反打特写主角瞳孔微缩、皱眉错愕与克制反驳，情绪动作到位，清晰暗线描边，无字幕无水印。',
  },
  {
    id: 'tpl-ecom-hero', cat: 'ecom', title: '高转化电商带货 · 360° 质感环绕', desc: '固定商品形态不变，丝滑旋转推镜呈现材质高光与场景氛围',
    seconds: 5, ratio: '9:16', subMode: 'img2vid', img: '/showcase/showcase-publish.jpg', assetsCount: 3,
    prompt: '高端商业带货短视频，严格锁定参考商品的外形、颜色与 Logo 不变形。电影微距镜头 360 度缓慢环绕推近，柔光箱扫过产品表面呈现真实高光纹理，背景柔和虚化，无字幕。',
  },
  {
    id: 'tpl-frames-trans', cat: 'frames', title: '首尾帧电影级转场运镜', desc: '上传首帧与尾帧两张图，平滑一镜到底丝滑衔接不穿帮',
    seconds: 5, ratio: '16:9', subMode: 'frames', img: '/showcase/showcase-director.jpg', assetsCount: 2,
    prompt: '电影级一镜到底希区柯克推进运镜，从首帧构图自然丝滑过渡到尾帧场景，保持主体五官与光照连贯，镜头稳定流畅，无闪烁变形，无文字。',
  },
  {
    id: 'tpl-multi-board', cat: 'multi', title: '全能多图分镜故事板直出', desc: '融合角色三视图 + 场景图 + 道具图，自动生成多镜连续短片',
    seconds: 10, ratio: '9:16', subMode: 'subject', img: '/showcase/showcase-skills.jpg', assetsCount: 4,
    prompt: '结合角色参考与场景设定，按三镜叙事连续推进：全景交代雨夜霓虹环境 → 中景主角回头特写表情变化 → 近景抬手触发高能反转，角色一致性严格锁定，电影光影。',
  },
  {
    id: 'tpl-vid-replica', cat: 'vidref', title: '爆款运镜与动作拆段复刻', desc: '保留参考视频节奏与运镜轨迹，替换为自家角色或商品',
    seconds: 5, ratio: '9:16', subMode: 'vidref', img: '/showcase/showcase-director.jpg', assetsCount: 2,
    prompt: '复刻参考视频的运镜节奏、剪辑停顿与人物肢体动作，将画面主体替换为已上传的角色/商品，保持光线自然贴合与高清细节。',
  },
  {
    id: 'tpl-anime-scifi', cat: 'anime', title: '赛博动漫 · 疾驰列车大片', desc: '日系电影级体积光与动态速度线，适合漫剧高燃高潮段',
    seconds: 5, ratio: '16:9', subMode: 'img2vid', img: '/showcase/showcase-skills.jpg', assetsCount: 2,
    prompt: '高预算日系科幻动画电影质感，夜雨高架轨电车呼啸穿过霓虹都市，主角风衣衣角随风翻飞，低角度高速跟拍转大景深特写，青橙对比体积光，无字幕。',
  },
];

const CAT_TABS: { id: 'all' | VideoTemplate['cat']; label: string }[] = [
  { id: 'all', label: '全部模板' },
  { id: 'drama', label: '漫剧短剧' },
  { id: 'ecom', label: '电商带货' },
  { id: 'multi', label: '全能多图' },
  { id: 'frames', label: '首尾帧' },
  { id: 'vidref', label: '视频参考' },
  { id: 'anime', label: '动漫科幻' },
];

export default function VideoWorkbench() {
  const nav = useNavigate();
  const { channels, videoModel } = useAiConfig();
  const { assets, add: addAsset } = useAssets();
  const { locale } = useLocale();
  const isEn = locale === 'en';

  const [topMode, setTopMode] = useState<TopMode>('generate');
  const [subMode, setSubMode] = useState<SubMode>('frames');
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState(videoModel || 'muse-video-协议');
  const [seconds, setSeconds] = useState(5);
  const [resolution, setResolution] = useState('720p');
  const [ratio, setRatio] = useState('9:16');
  const [smartBoard, setSmartBoard] = useState(true);
  const [audioSync, setAudioSync] = useState(true);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [refVideoUrl, setRefVideoUrl] = useState('');
  const [extraRefs, setExtraRefs] = useState<string[]>([]);
  const [rightTab, setRightTab] = useState<'templates' | 'mine'>('templates');
  const [tplCat, setTplCat] = useState<'all' | VideoTemplate['cat']>('all');
  const [results, setResults] = useState<{ url: string; prompt: string; model: string; at: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [longPlan, setLongPlan] = useState<{ totalSeconds: number; totalShots: number; estimatedWords: number; chapters: any[]; fullScript: string } | null>(null);
  const [longBusy, setLongBusy] = useState(false);
  const [studioClips, setStudioClips] = useState<{ name: string; fullPath: string; sizeMB: number }[]>([]);
  const [selectedClipPath, setSelectedClipPath] = useState('');

  useEffect(() => {
    fetch('/api/potato/videos/local-list')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.videos)) {
          setStudioClips(d.videos);
          if (d.videos[0]?.fullPath) setSelectedClipPath(d.videos[0].fullPath);
        }
      })
      .catch(() => {});
  }, []);

  const buildLongformPlan = async () => {
    const topic = prompt.trim() || '商业产品视觉与分镜叙事短片';
    const clampedSec = Math.min(60, Math.max(20, seconds));
    setLongBusy(true);
    setNote(`正在规划「${formatDurationLabel(clampedSec)}」多镜头脚本与分镜…`);
    try {
      const r = await fetch('/api/potato/video/longform-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, totalSeconds: clampedSec, clipSeconds: 10, ratio, resolution, engine: 'deepseek-chat', reasoningEffort: 'max' }),
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '分镜规划失败');
      setLongPlan(r);
      setNote(`✓ 已完成 ${formatDurationLabel(r.totalSeconds)} 分镜规划（${r.chapters.length} 幕 · ${r.totalShots} 个分镜 · 约 ${r.estimatedWords} 字脚本）`);
    } catch (e: any) {
      setNote(`规划提示：${e?.message || e}`);
    } finally {
      setLongBusy(false);
    }
  };

  const assembleLongformVideo = async () => {
    const src = selectedClipPath || studioClips[0]?.fullPath || '';
    if (!src) { setNote('暂无可用站内片段，请先生成或导入至少一条 MP4'); return; }
    setLongBusy(true);
    const dims: Record<string, Record<string, [number, number]>> = {
      '720p': { '9:16': [720, 1280], '16:9': [1280, 720], '3:4': [720, 960], '4:3': [960, 720], '1:1': [720, 720] },
      '1080p': { '9:16': [1080, 1920], '16:9': [1920, 1080], '3:4': [1080, 1440], '4:3': [1440, 1080], '1:1': [1080, 1080] },
      '2K': { '9:16': [1440, 2560], '16:9': [2560, 1440], '3:4': [1536, 2048], '4:3': [2048, 1536], '1:1': [2048, 2048] },
      '4K': { '9:16': [2160, 3840], '16:9': [3840, 2160], '3:4': [2160, 2880], '4:3': [2880, 2160], '1:1': [2160, 2160] },
    };
    const [w, h] = dims[resolution]?.[ratio] || [1920, 1080];
    const clampedSec = Math.min(60, Math.max(4, seconds));
    setNote(`正在调用本机 FFmpeg 合成 ${formatDurationLabel(clampedSec)} (${w}×${h}) 成片母版…`);
    try {
      const r = await fetch('/api/potato/video/longform-assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clipPaths: [src], targetSeconds: clampedSec, width: w, height: h, fps: 24 }),
      }).then((x) => x.json());
      if (!r?.ok) throw new Error(r?.error || '合成失败');
      setResults((prev) => [{ url: r.url, prompt: `【${formatDurationLabel(r.durationSec)} 成片】${prompt.trim() || r.name}`, model: `FFmpeg ${w}×${h}`, at: Date.now() }, ...prev]);
      setRightTab('mine');
      addAsset({ kind: 'video', title: r.name, url: r.url });
      setNote(`✓ ${formatDurationLabel(r.durationSec)} 成片合成完成：${r.name}（${r.sizeMB} MB · ${w}×${h}），已存入「我的创作」`);
    } catch (e: any) {
      setNote(`成片合成失败：${e?.message || e}`);
    } finally {
      setLongBusy(false);
    }
  };

  // 专属模式参数：视频复刻 / 动作控制 / 数字人口型 / 深度视频
  const [replicaKeep, setReplicaKeep] = useState({ camera: true, motion: true, pacing: true, swapSubject: true });
  const [replicaSubjectImg, setReplicaSubjectImg] = useState('');
  const [cameraMoves, setCameraMoves] = useState<string[]>(['推进 Zoom In']);
  const [motionStrength, setMotionStrength] = useState(7);
  const [motionStabilize, setMotionStabilize] = useState(8);
  const [avatarAudioMode, setAvatarAudioMode] = useState<'tts' | 'upload'>('tts');
  const [avatarVoice, setAvatarVoice] = useState('zh-CN-XiaoxiaoNeural');
  const [avatarRate, setAvatarRate] = useState('+0%');
  const [avatarStyle, setAvatarStyle] = useState<'anchor' | 'sales' | 'drama'>('sales');
  const [avatarAudioUrl, setAvatarAudioUrl] = useState('');
  const [ttsBusy, setTtsBusy] = useState(false);
  const [depthTrack, setDepthTrack] = useState('水平轨道视差');
  const [depthAperture, setDepthAperture] = useState('f/2.0');
  const [depthParallax, setDepthParallax] = useState(68);
  const [depthGrade, setDepthGrade] = useState('电影院线青橙');

  const subjInputRef = useRef<HTMLInputElement>(null);

  const previewAvatarTts = async () => {
    const txt = prompt.trim() || '欢迎来到 Zaojing Studio 演播室，这款琥珀修护精华液质地轻盈、三秒吸收、光感透亮！';
    setTtsBusy(true);
    setNote('正在用本机 Edge-TTS 合成情绪口播试听音频…');
    try {
      const res = await fetch('/local-voice/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: txt.slice(0, 220), text: txt.slice(0, 220), voice: avatarVoice, rate: avatarRate }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ct = res.headers.get('content-type') || '';
      let u = '';
      if (ct.includes('application/json')) {
        const j: any = await res.json();
        u = j?.url || j?.audio_url || '';
      } else {
        const blob = await res.blob();
        u = URL.createObjectURL(blob);
      }
      if (u) {
        setAvatarAudioUrl(u);
        setNote('✓ 情绪配音已合成，可直接点击下方播放器试听并驱动数字人口型');
      } else {
        setNote('合成完成，未返回音频地址');
      }
    } catch (e: any) {
      setNote(`配音合成失败：${e.message}`);
    } finally {
      setTtsBusy(false);
    }
  };

  const videoModels = channels.flatMap((c) =>
    c.models.filter((m) => m.capability === 'video').map((m) => ({ key: `${c.id}::${m.name}`, label: `${c.name} · ${m.name}` }))
  );
  const subjectAssets = assets.filter((a) => a.kind === 'image').slice(0, 12);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('potato_video_ref');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.url) {
          setFirst(parsed.url);
          setSubMode('img2vid');
          if (parsed.title) setPrompt((p) => p || `以 @${parsed.title} 为主角，自然流畅电影运镜，表情动作自然生动，无字幕。`);
        }
        sessionStorage.removeItem('potato_video_ref');
      }
      const draft = sessionStorage.getItem('potato_draft_prompt');
      if (draft) {
        setPrompt(draft);
        sessionStorage.removeItem('potato_draft_prompt');
      }
    } catch { /* ignore */ }
  }, []);

  const pickImg = (fn: (u: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => fn(String(r.result));
    r.readAsDataURL(f);
  };

  const addSubjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const url = String(r.result);
      const cleanName = f.name.replace(/\.[^.]+$/, '').slice(0, 14);
      addAsset({ kind: 'image', title: cleanName, url, tags: ['subject'] });
      setExtraRefs((prev) => [...prev, url].slice(0, 6));
      setPrompt((p) => `${p}${p ? ' ' : ''}@${cleanName} `);
    };
    r.readAsDataURL(f);
  };

  const applyTemplate = (t: VideoTemplate) => {
    setPrompt(t.prompt);
    setSeconds(t.seconds);
    setRatio(t.ratio);
    setSubMode(t.subMode);
    if (t.subMode === 'vidref') setTopMode('replica');
    setNote(`已套用模板「${t.title}」，直接点「生成」或补充参考图即可出片`);
  };

  const generate = async () => {
    if (!prompt.trim()) { setNote('请先输入镜头描述、对白或点右侧「做同款」'); return; }
    setBusy(true);
    setNote(`正在调用 ${model}（${resolution} · ${seconds}s · ${ratio}）生成视频...`);
    try {
      // 视频复刻模式带源视频 URL 时，直接走流水线拆段复刻
      if (topMode === 'replica' && refVideoUrl.trim()) {
        const r = await fetch(`${PIPELINE_URL}/v1/replica`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoUrl: refVideoUrl.trim(),
            segments: prompt.split('\n').filter(Boolean).map((p) => ({ prompt: p, seconds })),
          }),
        }).then((x) => x.json());
        setNote(r.ok ? `已创建拆段复刻任务 ${r.jobId}，可在「自动漫剧工厂」查看逐镜进度` : `提交失败：${r.error}`);
        setBusy(false);
        return;
      }

      const modePrefix =
        topMode === 'motion' ? `[Motion Control | Camera: ${cameraMoves.join('+')} | MotionStrength:${motionStrength}/10 | Stabilize:${motionStabilize}/10] ` :
        topMode === 'avatar' ? `[Expressive Digital Human & Accurate Lip-Sync | Expression:${avatarStyle} | Voice:${avatarVoice}] ` :
        topMode === 'depth' ? `[Cinematic 3D Depth Parallax | Track:${depthTrack} | Aperture:${depthAperture} | Parallax:${depthParallax}% | Grade:${depthGrade}] ` :
        topMode === 'replica' ? `[Viral Video Replica | Keep:${Object.entries(replicaKeep).filter(([, v]) => v).map(([k]) => k).join(',')}] ` : '';
      const flags = `${smartBoard ? ' [Multi-shot Smart Storyboard]' : ''}${audioSync ? ' [Audio-Visual Sync]' : ''}`;
      const mergedRefs = replicaSubjectImg ? [replicaSubjectImg, ...extraRefs] : extraRefs;
      const urls = await generateVideo(
        { type: 'video', prompt: `${modePrefix}${prompt.trim()}${flags}`, model, seconds, resolution, ratio, mode: subMode === 'frames' ? 'frames' : 'reference' },
        { first: first || replicaSubjectImg || undefined, last: subMode === 'frames' && topMode === 'generate' ? (last || undefined) : undefined, refs: mergedRefs }
      );
      if (urls[0]) {
        const item = { url: urls[0], prompt: prompt.trim(), model, at: Date.now() };
        setResults((prev) => [item, ...prev]);
        setRightTab('mine');
        addAsset({ kind: 'video', title: prompt.trim().slice(0, 24), url: urls[0] });
        fetch('/api/potato/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: prompt.trim().slice(0, 20) || '视频创作',
            kind: 'video',
            route: '/video',
            cover: first || '/showcase/showcase-director.jpg',
            summary: `${model} · ${resolution} · ${seconds}s · ${ratio}`,
          }),
        }).catch(() => {});
        setNote('视频生成完成，已存入「我的创作」与素材库');
      }
    } catch (e: any) {
      setNote(`失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const shownTemplates = tplCat === 'all' ? TEMPLATES : TEMPLATES.filter((t) => t.cat === tplCat);

  return (
    <main className="page" style={{ maxWidth: 1480 }}>
      {/* 顶部模式切换 */}
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="pill-tabs">
          <Link to="/image" className="pill-tab" style={{ display: 'inline-flex', alignItems: 'center' }}>{isEn ? 'Image Gen' : '图片生成'}</Link>
          {([
            ['generate', isEn ? 'Video Gen' : '视频生成'],
            ['replica', isEn ? 'Video Replica' : '视频复刻'],
            ['motion', isEn ? 'Motion Control' : '动作控制'],
            ['avatar', isEn ? 'Avatar / Lipsync' : '数字人/口型'],
            ['depth', isEn ? 'Depth Video' : '深度视频'],
          ] as const).map(([id, lbl]) => (
            <button key={id} className={`pill-tab ${topMode === id ? 'active' : ''}`} onClick={() => setTopMode(id)}>{lbl}</button>
          ))}
        </div>
        <div className="pill-tabs">
          <button className={`pill-tab ${rightTab === 'templates' ? 'active' : ''}`} onClick={() => setRightTab('templates')}>{isEn ? `Templates (${TEMPLATES.length})` : `预制视频模板 (${TEMPLATES.length})`}</button>
          <button className={`pill-tab ${rightTab === 'mine' ? 'active' : ''}`} onClick={() => setRightTab('mine')}>{isEn ? `My Creations (${results.length})` : `我的创作 (${results.length})`}</button>
        </div>
      </div>

      <MediaSpecBar
        kind="video"
        activeRatio={ratio}
        onSelect={(spec) => {
          setRatio(spec.ratio);
          if (spec.width >= 3840 || spec.height >= 3840) setResolution('4K');
          else if (spec.width >= 2560 || spec.height >= 2560) setResolution('2K');
          else if (spec.width >= 1920 || spec.height >= 1920) setResolution('1080p');
          else setResolution('720p');
          setNote(`已套用「${spec.name}」规格（${spec.width}×${spec.height} · ${spec.fps || 30}fps）`);
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '410px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        {/* 左侧 Omni 创作控制台 */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="label">视频生成模型（已直连本机 Muse · 豆包 · 商业渠道）</label>
            <ModelPicker kind="video" value={model} onChange={(v) => setModel(v)} />
          </div>

          {/* 主体头像快捷引用条 */}
          <div>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="label" style={{ margin: 0 }}>主体角色库（点击自动插入 @引用）</span>
              <span className="small muted">{extraRefs.length} 已挂载</span>
            </div>
            <div className="row" style={{ gap: 8, overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: 4 }}>
              <button
                onClick={() => subjInputRef.current?.click()}
                style={{ width: 46, height: 46, borderRadius: '50%', border: '1px dashed var(--line-hover)', background: 'var(--card-2)', color: 'var(--fg)', cursor: 'pointer', flexShrink: 0, fontSize: 18 }}
                title="上传创建主体"
              >＋</button>
              <input ref={subjInputRef} type="file" accept="image/*" hidden onChange={addSubjectFile} />
              {subjectAssets.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setExtraRefs((prev) => (prev.includes(a.url) ? prev : [...prev, a.url].slice(0, 6)));
                    setPrompt((p) => `${p}${p ? ' ' : ''}@${a.title || '主体'} `);
                  }}
                  title={`引用 @${a.title}`}
                  style={{ width: 46, height: 46, padding: 0, borderRadius: '50%', overflow: 'hidden', border: extraRefs.includes(a.url) ? '2px solid var(--accent)' : '1px solid var(--line)', cursor: 'pointer', flexShrink: 0, background: 'none' }}
                >
                  <img src={a.url} alt={a.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          </div>

          {/* ==================== 按顶栏 5 大模式切换专属工作台表单 ==================== */}
          {topMode === 'generate' && (
            <>
              <div className="row" style={{ gap: 6 }}>
                {([
                  ['frames', '首尾帧'],
                  ['img2vid', '图生视频'],
                  ['subject', '图片/主体参考'],
                  ['edit', '指令变换'],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    className={`pill-tab ${subMode === id ? 'active' : ''}`}
                    style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setSubMode(id)}
                  >{lbl}</button>
                ))}
              </div>
              <div className="grid two" style={{ gap: 8 }}>
                <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card-2)' }}>
                  <div className="small muted">{subMode === 'frames' ? '添加首帧图' : '添加参考图'}</div>
                  <input type="file" accept="image/*" hidden onChange={pickImg(setFirst)} />
                  {first && <img src={first} alt="first" style={{ width: '100%', height: 76, objectFit: 'cover', borderRadius: 8, marginTop: 6 }} />}
                </label>
                <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: subMode === 'frames' ? 'pointer' : 'not-allowed', opacity: subMode === 'frames' ? 1 : 0.45, background: 'var(--card-2)' }}>
                  <div className="small muted">添加尾帧图（首尾帧）</div>
                  <input type="file" accept="image/*" hidden disabled={subMode !== 'frames'} onChange={pickImg(setLast)} />
                  {last && subMode === 'frames' && <img src={last} alt="last" style={{ width: '100%', height: 76, objectFit: 'cover', borderRadius: 8, marginTop: 6 }} />}
                </label>
              </div>
            </>
          )}

          {topMode === 'replica' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 10, borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12.5 }}>🎬 爆款视频拆段复刻控制台</strong>
                <span className="tag ok">运镜 + 动作同款</span>
              </div>
              <div>
                <label className="label">1. 参考爆款原视频（粘贴链接或本地 MP4 路径）</label>
                <input className="input" value={refVideoUrl} onChange={(e) => setRefVideoUrl(e.target.value)} placeholder="粘贴抖音/小红书/YouTube 视频链接或本地 MP4 路径" />
              </div>
              <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card)' }}>
                <div className="small muted">2. 上传要替换的自家人物 / 商品 / 服装参考图</div>
                <input type="file" accept="image/*" hidden onChange={pickImg(setReplicaSubjectImg)} />
                {replicaSubjectImg && <img src={replicaSubjectImg} alt="subject" style={{ width: '100%', height: 76, objectFit: 'contain', borderRadius: 8, marginTop: 6 }} />}
              </label>
              <div>
                <label className="label">3. 复刻保留维度</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  {([
                    ['camera', '保留运镜轨迹'],
                    ['motion', '保留动作节奏'],
                    ['pacing', '保留剪辑卡点'],
                    ['swapSubject', '替换人物/商品'],
                  ] as const).map(([k, lbl]) => (
                    <label key={k} className="row small" style={{ gap: 6, cursor: 'pointer', background: 'var(--card)', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)' }}>
                      <input type="checkbox" checked={replicaKeep[k]} onChange={(e) => setReplicaKeep((p) => ({ ...p, [k]: e.target.checked }))} />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {topMode === 'motion' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 10, borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12.5 }}>🎥 运镜轨迹与动作驱动引擎</strong>
                <span className="tag">已选 {cameraMoves.length} 项运镜</span>
              </div>
              <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card)' }}>
                <div className="small muted">上传主体起势首帧图（锁定人物与商品结构）</div>
                <input type="file" accept="image/*" hidden onChange={pickImg(setFirst)} />
                {first && <img src={first} alt="motion-first" style={{ width: '100%', height: 74, objectFit: 'cover', borderRadius: 8, marginTop: 6 }} />}
              </label>
              <div>
                <label className="label">8 向专业运镜组合（点击多选）</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                  {['推进 Zoom In', '拉远 Zoom Out', '左摇 Pan L', '右摇 Pan R', '上摇 Tilt Up', '下摇 Tilt Dn', '360°环绕', '希区柯克'].map((mv) => {
                    const on = cameraMoves.includes(mv);
                    return (
                      <button
                        key={mv}
                        type="button"
                        className={`btn small ${on ? 'primary' : ''}`}
                        style={{ padding: '5px 4px', fontSize: 11, justifyContent: 'center' }}
                        onClick={() => setCameraMoves((prev) => (prev.includes(mv) ? (prev.length > 1 ? prev.filter((x) => x !== mv) : prev) : [...prev, mv]))}
                      >
                        {mv.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 11.5 }}><span>运动幅度强度</span><strong>{motionStrength} / 10</strong></div>
                <input type="range" min={1} max={10} value={motionStrength} onChange={(e) => setMotionStrength(Number(e.target.value))} style={{ width: '100%' }} />
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 11.5, marginTop: 4 }}><span>镜头防抖稳定</span><strong>{motionStabilize} / 10</strong></div>
                <input type="range" min={1} max={10} value={motionStabilize} onChange={(e) => setMotionStabilize(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
            </div>
          )}

          {topMode === 'avatar' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 10, borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12.5 }}>🗣 数字人播报 &amp; 精准对口型</strong>
                <span className="tag ok">本机 Edge-TTS 免费驱动</span>
              </div>
              <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card)' }}>
                <div className="small muted">1. 上传正面/半身人物肖像图（或点上方角色头像）</div>
                <input type="file" accept="image/*" hidden onChange={pickImg(setFirst)} />
                {first && <img src={first} alt="avatar" style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: '50%', marginTop: 6 }} />}
              </label>
              <div className="pill-tabs">
                <button className={`pill-tab ${avatarAudioMode === 'tts' ? 'active' : ''}`} style={{ height: 28, fontSize: 12 }} onClick={() => setAvatarAudioMode('tts')}>🎙 文字转情绪配音</button>
                <button className={`pill-tab ${avatarAudioMode === 'upload' ? 'active' : ''}`} style={{ height: 28, fontSize: 12 }} onClick={() => setAvatarAudioMode('upload')}>📂 上传本地人声</button>
              </div>
              {avatarAudioMode === 'tts' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="grid two" style={{ gap: 6 }}>
                    <select className="select" value={avatarVoice} onChange={(e) => setAvatarVoice(e.target.value)}>
                      <option value="zh-CN-XiaoxiaoNeural">晓晓 · 温暖女声</option>
                      <option value="zh-CN-liaoning-XiaobeiNeural">晓北 · 爽朗带货</option>
                      <option value="zh-CN-YunxiNeural">云希 · 阳光男声</option>
                      <option value="zh-CN-YunjianNeural">云健 · 沉稳解说</option>
                      <option value="zh-CN-XiaoyiNeural">晓伊 · 清甜女主</option>
                      <option value="en-US-AriaNeural">Aria · English</option>
                    </select>
                    <select className="select" value={avatarRate} onChange={(e) => setAvatarRate(e.target.value)}>
                      <option value="-10%">慢速 (-10%)</option>
                      <option value="+0%">正常语速</option>
                      <option value="+12%">快节奏带货 (+12%)</option>
                      <option value="+22%">爆款快剪 (+22%)</option>
                    </select>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    {([['anchor', '自然播报'], ['sales', '热情带货'], ['drama', '剧情爆发']] as const).map(([k, lbl]) => (
                      <button key={k} type="button" className={`btn small ${avatarStyle === k ? 'primary' : ''}`} onClick={() => setAvatarStyle(k)}>{lbl}</button>
                    ))}
                    <button type="button" className="btn small" disabled={ttsBusy} onClick={previewAvatarTts}>
                      {ttsBusy ? '合成中…' : '🔊 试听配音'}
                    </button>
                  </div>
                  {avatarAudioUrl && <audio controls src={avatarAudioUrl} style={{ width: '100%', height: 34 }} />}
                </div>
              ) : (
                <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 8, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card)' }}>
                  <div className="small muted">点击选择本地 MP3 / WAV 口播音频驱动口型</div>
                  <input type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setAvatarAudioUrl(URL.createObjectURL(f)); }} />
                </label>
              )}
            </div>
          )}

          {topMode === 'depth' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 10, borderRadius: 12, background: 'var(--card-2)', border: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12.5 }}>🧊 2D→3D 空间深度视差电影</strong>
                <span className="tag">大光圈景深</span>
              </div>
              <label style={{ border: '1px dashed var(--line-hover)', borderRadius: 10, padding: 10, textAlign: 'center', cursor: 'pointer', background: 'var(--card)' }}>
                <div className="small muted">上传商拍图 / 室内效果图 / 建筑摄影图生成 3D 视差大片</div>
                <input type="file" accept="image/*" hidden onChange={pickImg(setFirst)} />
                {first && <img src={first} alt="depth" style={{ width: '100%', height: 76, objectFit: 'cover', borderRadius: 8, marginTop: 6 }} />}
              </label>
              <div>
                <label className="label">3D 空间相机轨迹</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                  {['水平轨道视差', '弧形环绕推镜', '希区柯克景深拉焦', '航拍俯冲穿行'].map((tr) => (
                    <button key={tr} type="button" className={`btn small ${depthTrack === tr ? 'primary' : ''}`} style={{ justifyContent: 'center' }} onClick={() => setDepthTrack(tr)}>{tr}</button>
                  ))}
                </div>
              </div>
              <div className="grid two" style={{ gap: 6 }}>
                <div>
                  <label className="label">景深光圈</label>
                  <select className="select" value={depthAperture} onChange={(e) => setDepthAperture(e.target.value)}>
                    <option value="f/1.4">f/1.4 极浅景深</option>
                    <option value="f/2.0">f/2.0 电影柔焦</option>
                    <option value="f/4.0">f/4.0 商拍锐利</option>
                    <option value="f/8.0">f/8.0 全景清晰</option>
                  </select>
                </div>
                <div>
                  <label className="label">电影调色</label>
                  <select className="select" value={depthGrade} onChange={(e) => setDepthGrade(e.target.value)}>
                    <option>电影院线青橙</option>
                    <option>北欧极简自然光</option>
                    <option>高端奢品暖金</option>
                    <option>原图忠实色彩</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 11.5 }}><span>3D 视差景深幅度</span><strong>{depthParallax}%</strong></div>
                <input type="range" min={15} max={100} value={depthParallax} onChange={(e) => setDepthParallax(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
            </div>
          )}

          <div>
            <textarea
              className="textarea"
              style={{ minHeight: 92 }}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                topMode === 'avatar' ? '输入数字人要说的口播台词（点上方「🔊 试听配音」可立即听本机 Edge-TTS 效果）…' :
                topMode === 'replica' ? '描述要替换的主体外观与场景变化（可按换行拆分成多段复刻镜头）…' :
                topMode === 'motion' ? '描述镜头运动中的主体动作、表情变化与光影氛围…' :
                topMode === 'depth' ? '描述前景/中景/远景的空间层次与镜头推进节奏…' :
                '用引号""标注角色说话/情绪内容，支持首尾帧控制、多镜头叙事；点上方头像插入 @主体引用...'
              }
            />
          </div>

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <label className="row small" style={{ cursor: 'pointer', gap: 6 }}>
              <input type="checkbox" checked={smartBoard} onChange={(e) => setSmartBoard(e.target.checked)} />
              <span>智能分镜</span>
            </label>
            <label className="row small" style={{ cursor: 'pointer', gap: 6 }}>
              <input type="checkbox" checked={audioSync} onChange={(e) => setAudioSync(e.target.checked)} />
              <span>音画同步</span>
            </label>
          </div>

          <div className="grid three" style={{ gap: 8 }}>
            <div>
              <label className="label">分辨率</label>
              <select className="select" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                {['480p', '720p', '1080p', '2K', '4K'].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="label">时长（4s–60s）</label>
              <select className="select" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                {VIDEO_DURATION_PRESETS.map((p) => <option key={p.seconds} value={p.seconds}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">比例</label>
              <select className="select" value={ratio} onChange={(e) => setRatio(e.target.value)}>
                {['9:16', '16:9', '1:1', '3:4', '4:3'].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>

          {seconds >= 20 ? (
            <div style={{ padding: 11, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--card-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 12.5 }}>多镜头分镜规划与 FFmpeg 成片合成（{formatDurationLabel(seconds)}）</strong>
                <span className="tag ok num">约 {Math.ceil(seconds / 10)} 镜</span>
              </div>
              <div className="small muted">
                20s–60s 多镜头成片采用「AI 分镜拆解 → 批量出片 → FFmpeg 无缝合成」。
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn primary" disabled={longBusy} onClick={buildLongformPlan} style={{ flex: 1, fontSize: 12 }}>
                  {longBusy ? '规划中…' : `✦ AI 规划 ${formatDurationLabel(seconds)} 分镜脚本`}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 6 }}>
                <select className="select" value={selectedClipPath} onChange={(e) => setSelectedClipPath(e.target.value)} style={{ fontSize: 11.5 }}>
                  {studioClips.length === 0 && <option value="">暂无站内 MP4 基准片段</option>}
                  {studioClips.map((c) => <option key={c.fullPath} value={c.fullPath}>{c.name} ({c.sizeMB}MB)</option>)}
                </select>
                <button type="button" className="btn" disabled={longBusy || !studioClips.length} onClick={assembleLongformVideo} style={{ fontSize: 11.5 }}>
                  FFmpeg 合成成片
                </button>
              </div>
              {longPlan && (
                <div style={{ padding: 8, borderRadius: 8, background: 'var(--card)', border: '1px solid var(--line)', maxHeight: 160, overflowY: 'auto', fontSize: 11.5 }}>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <b>已拆解 {longPlan.chapters.length} 章 · 约 {longPlan.estimatedWords} 字</b>
                    <button
                      type="button"
                      className="btn primary"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => {
                        try { sessionStorage.setItem('potato_draft_prompt', longPlan.fullScript); } catch {}
                        nav('/pipeline');
                      }}
                    >
                      送入漫剧工厂批量出片 →
                    </button>
                  </div>
                  {longPlan.chapters.map((ch: any) => (
                    <div key={ch.index} style={{ padding: '4px 0', borderTop: '1px solid var(--line)' }}>
                      <span className="num muted">{ch.timeRange}</span> · <b>{ch.title}</b>（{ch.shots} 镜）
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button className="btn primary" style={{ width: '100%', padding: '11px 16px' }} disabled={busy} onClick={generate}>
              {busy ? '正在生成视频...' : (
                topMode === 'replica' ? `✦ 开始爆款视频复刻（${resolution} · ${seconds}s · ${ratio}）` :
                topMode === 'motion' ? `✦ 启动运镜动作生成（${cameraMoves[0]?.split(' ')[0] || '运镜'} · ${seconds}s）` :
                topMode === 'avatar' ? `✦ 生成数字人精准对口型（${seconds}s · ${ratio}）` :
                topMode === 'depth' ? `✦ 生成 3D 深度视差视频（${depthAperture} · ${seconds}s）` :
                `✦ 立即生成（${resolution} · ${seconds}s · ${ratio}）`
              )}
            </button>
          )}
          {note && <p className="small" style={{ color: 'var(--accent-2)', margin: 0 }}>{note}</p>}
        </section>

        {/* 右侧：预制视频模板（一键做同款）或 我的创作 */}
        <section>
          {rightTab === 'templates' ? (
            <>
              <div className="pill-tabs" style={{ marginBottom: 12 }}>
                {CAT_TABS.map((c) => (
                  <button key={c.id} className={`pill-tab ${tplCat === c.id ? 'active' : ''}`} onClick={() => setTplCat(c.id)}>{c.label}</button>
                ))}
              </div>
              <div className="grid three">
                {shownTemplates.map((t) => (
                  <div key={t.id} className="showcase-card">
                    <div className="showcase-thumb">
                      <img src={t.img} alt={t.title} loading="lazy" />
                      <div className="row" style={{ justifyContent: 'space-between', position: 'relative', zIndex: 2, width: '100%' }}>
                        <span className="cat">{t.ratio} · {t.seconds}s</span>
                        <span className="cat">{t.assetsCount} 素材</span>
                      </div>
                      <div className="row" style={{ justifyContent: 'flex-end', position: 'relative', zIndex: 2, width: '100%' }}>
                        <button
                          className="btn primary small"
                          style={{ padding: '4px 10px', fontSize: 12, borderRadius: 999 }}
                          onClick={() => applyTemplate(t)}
                        >
                          做同款
                        </button>
                      </div>
                    </div>
                    <div className="showcase-body">
                      <b>{t.title}</b>
                      <span>{t.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="card" style={{ minHeight: 500 }}>
              <h3>我的视频创作（{results.length}）</h3>
              {!results.length ? (
                <p className="muted">还没有生成的视频。可以在左侧填写提示词，或切回「预制视频模板」点任意卡片的「做同款」立即测试。</p>
              ) : (
                <div className="grid two">
                  {results.map((r, i) => (
                    <div key={i} style={{ background: 'var(--card-2)', border: '1px solid var(--line)', borderRadius: 12, padding: 10 }}>
                      <video src={r.url} controls playsInline style={{ width: '100%', borderRadius: 8, background: '#000' }} />
                      <p className="small muted" style={{ margin: '6px 0' }}>{r.prompt.slice(0, 60)}</p>
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <span className="tag">{r.model}</span>
                        <a className="btn small" href={r.url} download={`potato-video-${i + 1}.mp4`}>下载</a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
