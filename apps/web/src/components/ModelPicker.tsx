/**
 * ModelPicker —— 正版官方品牌矢量 Logo 全模型选择器（生图 / 改图 / 图生视频 / 文生视频 / 文本 / 配音）
 * 官方 SVG 图标源自开源 MIT 项目 @lobehub/icons-static-svg，100% 本地静态资源极速加载。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAiConfig } from '../lib/store';

export type ModelKind = 'image' | 'video' | 'text' | 'audio';
export type ReasoningEffort = 'off' | 'low' | 'high' | 'max';

export const REASONING_TIERS: { id: ReasoningEffort; label: string; hint: string }[] = [
  { id: 'off', label: 'Off', hint: '关闭深度思考，极速直出' },
  { id: 'low', label: 'Low', hint: '轻度思考，低延迟低耗' },
  { id: 'high', label: 'High', hint: '深度推理，均衡质量' },
  { id: 'max', label: 'Max', hint: '极致深度推理，复杂编排首选' },
];

/** Codex 极简白底圆角 4 档推理选择器（Off / Low / High / Max ✓） */
export function ReasoningEffortPicker({
  value,
  onChange,
  compact = false,
}: {
  value: ReasoningEffort;
  onChange: (v: ReasoningEffort) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const active = REASONING_TIERS.find((t) => t.id === value) || REASONING_TIERS[3];

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className="chip"
        onClick={() => setOpen((v) => !v)}
        title={`思考推理档次：${active.label}（${active.hint}）`}
        style={{
          height: compact ? 28 : 30,
          padding: compact ? '0 9px' : '0 10px',
          fontSize: 12,
          fontWeight: 500,
          gap: 5,
          whiteSpace: 'nowrap',
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.8 }}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span>{active.label}</span>
        <span style={{ fontSize: 10, opacity: 0.65 }}>{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="推理深度档次"
          style={{
            position: 'absolute',
            left: 0,
            top: 'calc(100% + 6px)',
            zIndex: 140,
            minWidth: 168,
            padding: 6,
            borderRadius: 14,
            background: 'var(--card)',
            border: '1px solid var(--line)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.05)',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {REASONING_TIERS.map((tier) => {
            const selected = tier.id === value;
            return (
              <button
                key={tier.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onChange(tier.id);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '8px 12px',
                  border: 'none',
                  borderRadius: 9,
                  background: selected ? 'var(--card-2)' : 'transparent',
                  color: 'var(--fg)',
                  fontSize: 13.5,
                  fontWeight: selected ? 500 : 400,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.12s ease',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--card-2)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = selected ? 'var(--card-2)' : 'transparent'; }}
              >
                <span>{tier.label}</span>
                {selected && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type BrandKey =
  | 'muse' | 'doubao' | 'gemini' | 'seed' | 'volcengine' | 'kling' | 'openai' | 'sora'
  | 'anthropic' | 'deepseek' | 'comfyui' | 'tela' | 'kimi' | 'glm' | 'cogvideo' | 'audio' | 'minimax'
  | 'hailuo' | 'vidu' | 'qwen' | 'flux' | 'siliconflow' | 'openrouter' | 'xai'
  | 'hunyuan' | 'midjourney' | 'runway' | 'luma' | 'pika' | 'ideogram' | 'recraft' | 'suno' | 'stability' | 'custom';

export type ModelOption = {
  value: string;
  label: string;
  brand: BrandKey;
  badge?: string;
  badgeTone?: 'ok' | 'amber' | 'muted';
  desc: string;
  group: string;
};

/** 正版官方 SVG 映射（本地 /model-logos/*.svg，mono=true 的纯黑官标在暗色模式下自动反白） */
const OFFICIAL_BRAND_SVG: Partial<Record<BrandKey, { src: string; mono?: boolean; alt: string }>> = {
  muse: { src: '/model-logos/muse-color.svg', alt: 'Muse' },
  doubao: { src: '/model-logos/doubao-color.svg', alt: 'Doubao' },
  seed: { src: '/model-logos/jimeng-color.svg', alt: 'Jimeng' },
  volcengine: { src: '/model-logos/volcengine-color.svg', alt: 'Volcengine' },
  gemini: { src: '/model-logos/gemini-color.svg', alt: 'Google Gemini' },
  kling: { src: '/model-logos/kling-color.svg', alt: 'Kling' },
  openai: { src: '/model-logos/openai.svg', mono: true, alt: 'OpenAI' },
  sora: { src: '/model-logos/sora-color.svg', alt: 'OpenAI Sora' },
  anthropic: { src: '/model-logos/claude-color.svg', alt: 'Claude' },
  deepseek: { src: '/model-logos/deepseek-color.svg', alt: 'DeepSeek' },
  xai: { src: '/model-logos/grok.svg', mono: true, alt: 'Grok' },
  glm: { src: '/model-logos/zhipu-color.svg', alt: 'Zhipu GLM' },
  cogvideo: { src: '/model-logos/cogvideo-color.svg', alt: 'CogVideoX' },
  qwen: { src: '/model-logos/qwen-color.svg', alt: 'Qwen' },
  minimax: { src: '/model-logos/minimax-color.svg', alt: 'MiniMax' },
  hailuo: { src: '/model-logos/hailuo-color.svg', alt: 'Hailuo' },
  vidu: { src: '/model-logos/vidu-color.svg', alt: 'Vidu' },
  flux: { src: '/model-logos/flux.svg', mono: true, alt: 'Flux' },
  siliconflow: { src: '/model-logos/siliconcloud-color.svg', alt: 'SiliconFlow' },
  openrouter: { src: '/model-logos/openrouter.svg', mono: true, alt: 'OpenRouter' },
  comfyui: { src: '/model-logos/comfyui-color.svg', alt: 'ComfyUI' },
  hunyuan: { src: '/model-logos/hunyuan-color.svg', alt: 'Hunyuan' },
  midjourney: { src: '/model-logos/midjourney.svg', mono: true, alt: 'Midjourney' },
  runway: { src: '/model-logos/runway.svg', mono: true, alt: 'Runway' },
  luma: { src: '/model-logos/luma-color.svg', alt: 'Luma' },
  pika: { src: '/model-logos/pika.svg', mono: true, alt: 'Pika' },
  ideogram: { src: '/model-logos/ideogram.svg', mono: true, alt: 'Ideogram' },
  recraft: { src: '/model-logos/recraft.svg', mono: true, alt: 'Recraft' },
  suno: { src: '/model-logos/suno.svg', mono: true, alt: 'Suno' },
  stability: { src: '/model-logos/stability-color.svg', alt: 'Stability' },
  audio: { src: '/model-logos/elevenlabs.svg', mono: true, alt: 'TTS Audio' },
};

export function BrandIcon({ brand, size = 18 }: { brand: BrandKey; size?: number }) {
  if (brand === 'kimi') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        className="brand-official-icon"
        style={{ width: size, height: size, flexShrink: 0, display: 'inline-block' }}
        aria-label="Kimi"
      >
        <path
          d="M21.846 0a1.923 1.923 0 110 3.846H20.15a.226.226 0 01-.227-.226V1.923C19.923.861 20.784 0 21.846 0z"
          fill="#1783FF"
        />
        <path
          d="M11.065 11.199l7.257-7.2c.137-.136.06-.41-.116-.41H14.3a.164.164 0 00-.117.051l-7.82 7.756c-.122.12-.302.013-.302-.179V3.82c0-.127-.083-.23-.185-.23H3.186c-.103 0-.186.103-.186.23V19.77c0 .128.083.23.186.23h2.69c.103 0 .186-.102.186-.23v-3.25c0-.069.025-.135.069-.178l2.424-2.406a.158.158 0 01.205-.023l6.484 4.772a7.677 7.677 0 003.453 1.283c.108.012.2-.095.2-.23v-3.06c0-.117-.07-.212-.164-.227a5.028 5.028 0 01-2.027-.807l-5.613-4.064c-.117-.078-.132-.279-.028-.381z"
          fill="currentColor"
        />
      </svg>
    );
  }

  const official = OFFICIAL_BRAND_SVG[brand];
  if (official) {
    return (
      <img
        src={official.src}
        alt={official.alt}
        width={size}
        height={size}
        loading="eager"
        decoding="async"
        className={`brand-official-icon ${official.mono ? 'brand-svg-mono' : ''}`}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          flexShrink: 0,
          display: 'inline-block',
        }}
      />
    );
  }

  if (brand === 'tela') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className="brand-official-icon"
        style={{ width: size, height: size, flexShrink: 0, display: 'inline-block' }}
        aria-label="Tela"
      >
        <path d="M4 6.5h16M12 6.5v12.5" stroke="#7C3AED" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="18.2" cy="17.2" r="2.2" fill="#A78BFA" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="brand-official-icon"
      style={{ width: size, height: size, flexShrink: 0, display: 'inline-block' }}
      aria-label="Model"
    >
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

export function guessBrand(idOrName: string): BrandKey {
  const s = idOrName.toLowerCase();
  if (s.includes('muse') || s.includes('potato-pool') || s.includes('potato-protocol')) return 'muse';
  if (s.includes('sora')) return 'sora';
  if (s.includes('hailuo') || s.includes('海螺')) return 'hailuo';
  if (s.includes('minimax')) return 'minimax';
  if (s.includes('jimeng') || s.includes('即梦') || s.includes('seedream') || s.includes('seedance')) return 'seed';
  if (s.includes('doubao') || s.includes('豆包')) return 'doubao';
  if (s.includes('volces') || s.includes('volcengine') || s.includes('火山')) return 'volcengine';
  if (s.includes('claude') || s.includes('anthropic')) return 'anthropic';
  if (s.includes('deepseek')) return 'deepseek';
  if (s.includes('gemini') || s.includes('nano-banana') || s.includes('veo') || s.includes('imagen') || s.includes('antigravity') || s.includes('反重力')) return 'gemini';
  if (s.includes('kling') || s.includes('可灵')) return 'kling';
  if (s.includes('vidu')) return 'vidu';
  if (s.includes('qwen') || s.includes('wan') || s.includes('万相') || s.includes('通义') || s.includes('dashscope')) return 'qwen';
  if (s.includes('flux') || s.includes('bfl')) return 'flux';
  if (s.includes('silicon') || s.includes('硅基')) return 'siliconflow';
  if (s.includes('openrouter') || s.includes('agnes')) return 'openrouter';
  if (s.includes('grok') || s.includes('xai') || s.includes('x.ai')) return 'xai';
  if (s.includes('gpt') || s.includes('openai') || s.includes('codex') || s.includes('chatgpt')) return 'openai';
  if (s.includes('comfy')) return 'comfyui';
  if (s.includes('tela')) return 'tela';
  if (s.includes('kimi') || s.includes('moonshot') || s.includes('月之暗面')) return 'kimi';
  if (s.includes('cogvideo') || s.includes('清影')) return 'cogvideo';
  if (s.includes('glm') || s.includes('zhipu') || s.includes('智谱') || s.includes('bigmodel') || s.includes('cogview')) return 'glm';
  if (s.includes('hunyuan') || s.includes('混元')) return 'hunyuan';
  if (s.includes('midjourney')) return 'midjourney';
  if (s.includes('runway')) return 'runway';
  if (s.includes('luma')) return 'luma';
  if (s.includes('pika')) return 'pika';
  if (s.includes('ideogram')) return 'ideogram';
  if (s.includes('recraft')) return 'recraft';
  if (s.includes('suno')) return 'suno';
  if (s.includes('stability') || s.includes('sd3') || s.includes('sd-3') || s.includes('sdxl')) return 'stability';
  if (s.includes('tts') || s.includes('voice') || s.includes('eleven')) return 'audio';
  return 'custom';
}

const BUILTIN_CATALOG: Record<ModelKind, ModelOption[]> = {
  image: [
    { value: 'muse-image-协议', label: 'Muse Image · 新协议极速', brand: 'muse', badge: '免费直连', badgeTone: 'ok', desc: '本机账号池协议直连，支持参考图/商拍重绘', group: '本机免费账号池（已连通）' },
    { value: 'muse-image', label: 'Muse Image · 账号池老接口', brand: 'muse', badge: '免费兜底', badgeTone: 'ok', desc: 'Muse 浏览器池自动轮转，高稳定性', group: '本机免费账号池（已连通）' },
    { value: 'doubao-image', label: '豆包生图 · Doubao Seedream', brand: 'doubao', badge: '国内直连', badgeTone: 'ok', desc: '支持 50 账号池轮转，中文提示词理解极佳', group: '本机免费账号池（已连通）' },
    { value: 'nano-banana-pro', label: 'Nano Banana Pro (Gemini)', brand: 'gemini', badge: '旗舰商拍', badgeTone: 'amber', desc: 'Google 4K 商拍与文字排版旗舰，支持多图参考', group: '主流商业生图 / 改图模型' },
    { value: 'nano-banana-2', label: 'Nano Banana 2 / Imagen 4', brand: 'gemini', badge: '极速高清', badgeTone: 'amber', desc: 'Google 极速高清出图与局部精修', group: '主流商业生图 / 改图模型' },
    { value: 'seedream-5.0', label: '即梦 Seedream 5.0', brand: 'seed', badge: '国风/电商', badgeTone: 'amber', desc: '字节系高审美电商/人像/海报生图与改图', group: '主流商业生图 / 改图模型' },
    { value: 'gpt-image-2', label: 'OpenAI GPT Image 2', brand: 'openai', badge: '指令精准', badgeTone: 'amber', desc: '复杂多元素构图、图文编辑与精准文字渲染', group: '主流商业生图 / 改图模型' },
    { value: 'kling-image-4.0', label: '可灵 Kling Image 4.0', brand: 'kling', badge: '写实人像', badgeTone: 'muted', desc: '自然肤质与电影棚拍光影表现出色', group: '主流商业生图 / 改图模型' },
    { value: 'flux-pro-1.1', label: 'Flux Pro 1.1 / Kontext 改图', brand: 'flux', badge: '商业摄影', badgeTone: 'muted', desc: 'Black Forest Labs 写实摄影与指令改图模型', group: '主流商业生图 / 改图模型' },
    { value: 'midjourney-v7', label: 'Midjourney V7 / Niji 6', brand: 'midjourney', badge: '艺术审美', badgeTone: 'muted', desc: '高质感概念视觉、动漫与杂志大片', group: '主流商业生图 / 改图模型' },
    { value: 'wan2.6-image', label: '通义万相 Wan 2.6 Image', brand: 'qwen', badge: '中文海报', badgeTone: 'muted', desc: '阿里 DashScope 高清中文图文海报与改图', group: '主流商业生图 / 改图模型' },
    { value: 'hunyuan-image-3.0', label: '腾讯混元 Image 3.0', brand: 'hunyuan', badge: '国潮写实', badgeTone: 'muted', desc: '腾讯原生中文语义理解与商拍生图', group: '主流商业生图 / 改图模型' },
    { value: 'image-01', label: 'MiniMax Image-01', brand: 'minimax', badge: '角色参考', badgeTone: 'muted', desc: '支持人物主体一致性参考生图', group: '主流商业生图 / 改图模型' },
    { value: 'ideogram-3.0', label: 'Ideogram 3.0', brand: 'ideogram', badge: '文字排版', badgeTone: 'muted', desc: '海报/Logo/包装字体精准排版生成', group: '主流商业生图 / 改图模型' },
    { value: 'recraft-v3', label: 'Recraft V3 (SVG/品牌)', brand: 'recraft', badge: '矢量设计', badgeTone: 'muted', desc: '商业品牌视觉、插画与矢量图标直出', group: '主流商业生图 / 改图模型' },
    { value: 'sd-3.5-large', label: 'Stability SD 3.5 Ultra', brand: 'stability', badge: '开源生态', badgeTone: 'muted', desc: 'Stability AI 旗舰文生图与图像修复接口', group: '主流商业生图 / 改图模型' },
    { value: 'cogview-4', label: '智谱 CogView-4', brand: 'glm', badge: '中文直出', badgeTone: 'muted', desc: '智谱官方中文长提示词高清生图', group: '主流商业生图 / 改图模型' },
    { value: 'comfyui::local-flux', label: 'ComfyUI 本地工作流 (:8000/:8188)', brand: 'comfyui', badge: '本地显卡', badgeTone: 'muted', desc: '接入本机 ComfyUI Desktop Flux / ControlNet', group: '本地 & 扩展接口' },
    { value: 'siliconflow::flux-schnell', label: '硅基流动 SiliconFlow 生图', brand: 'siliconflow', badge: '国内聚合', badgeTone: 'muted', desc: '国内低价高速 Flux / Kolors / Qwen-Image', group: '本地 & 扩展接口' },
    { value: 'tela::tela-image', label: 'Tela / 自定义网关生图', brand: 'tela', badge: '扩展渠道', badgeTone: 'muted', desc: '通过 Tela 或自定义 OpenAI 兼容网关出图', group: '本地 & 扩展接口' },
  ],
  video: [
    { value: 'muse-video-协议', label: 'Muse Video · 新协议极速', brand: 'muse', badge: '免费直连', badgeTone: 'ok', desc: '本机账号池协议直连，支持 5/10/15s 9:16 竖屏', group: '本机免费账号池（已连通）' },
    { value: 'muse-video', label: 'Muse Video · 账号池老接口', brand: 'muse', badge: '免费兜底', badgeTone: 'ok', desc: 'Muse 浏览器池轮转，支持首尾帧与参考图', group: '本机免费账号池（已连通）' },
    { value: 'doubao-video', label: '豆包视频 · Doubao Seedance', brand: 'doubao', badge: '国内直连', badgeTone: 'ok', desc: '国内直连，最多支持 10 张参考图 / 5-15s', group: '本机免费账号池（已连通）' },
    { value: 'seedance-2.5', label: '即梦 Seedance 2.5', brand: 'seed', badge: '漫剧首选', badgeTone: 'amber', desc: '角色表情与动作连贯性极佳，支持图生/文生视频', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'kling-4.0', label: '可灵 Kling 4.0 / O1 视频编辑', brand: 'kling', badge: '电影运镜', badgeTone: 'amber', desc: '物理动态真实，支持首尾帧、动作控制与视频重绘', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'veo-3.1', label: 'Google Veo 3.1 (Gemini)', brand: 'gemini', badge: '音画同步', badgeTone: 'amber', desc: '原生对白、环境音效与电影镜头同步生成', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'sora-2', label: 'OpenAI Sora 2', brand: 'sora', badge: '电影质感', badgeTone: 'amber', desc: '长镜头叙事、物理模拟与复杂光影视频生成', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'MiniMax-Hailuo-02', label: '海螺 MiniMax Hailuo 02 / H3', brand: 'hailuo', badge: '强镜头调度', badgeTone: 'muted', desc: '强导演运镜、人物微表情与漫剧动态生成', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'vidu-q3-pro', label: 'Vidu Q3 Pro (多主体参考)', brand: 'vidu', badge: '主体一致', badgeTone: 'muted', desc: '支持多图主体锁脸与首尾帧连续短片', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'wan2.7-i2v', label: '通义万相 Wan 2.7 I2V / T2V', brand: 'qwen', badge: '国产高清', badgeTone: 'muted', desc: '阿里万相 1080P 图生视频 / 动作特效视频', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'runway-gen4-turbo', label: 'Runway Gen-4 Turbo / Aleph', brand: 'runway', badge: '好莱坞级', badgeTone: 'muted', desc: '专业影视级运镜、图生视频与视频局部编辑', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'luma-ray-2', label: 'Luma Ray 2 (Dream Machine)', brand: 'luma', badge: '自然物理', badgeTone: 'muted', desc: '高流畅物理光影与关键帧平滑过渡', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'pika-2.2', label: 'Pika 2.2 / Pikaffects', brand: 'pika', badge: '创意特效', badgeTone: 'muted', desc: '爆款创意物理特效、物体融合与变形视频', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'cogvideox-3', label: '智谱清影 CogVideoX-3', brand: 'cogvideo', badge: '中文图生视频', badgeTone: 'muted', desc: '智谱清影高清图生视频与音频同步', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'hunyuan-video-2.0', label: '腾讯混元 HunyuanVideo', brand: 'hunyuan', badge: '大运动幅', badgeTone: 'muted', desc: '腾讯混元高动态视频生成接口', group: '主流商业视频 / 图生视频 / 视频编辑模型' },
    { value: 'comfyui::local-video', label: 'ComfyUI 本地视频流 (Wan/LTX)', brand: 'comfyui', badge: '本地显卡', badgeTone: 'muted', desc: '通过本机 ComfyUI 运行 Wan2.1 / LTX-Video', group: '本地 & 扩展接口' },
    { value: 'tela::tela-video', label: 'Tela / 自定义视频网关', brand: 'tela', badge: '扩展渠道', badgeTone: 'muted', desc: '通过 Tela 或自定义中转调用多模型视频', group: '本地 & 扩展接口' },
  ],
  text: [
    { value: 'deepseek-v4.1-flash', label: 'DeepSeek-V4.1-Flash', brand: 'deepseek', badge: '4档推理', badgeTone: 'ok', desc: '支持 Off / Low / High / Max 四档自适应思考推理，极速编排画布与剧本', group: '主流旗舰大语言模型' },
    { value: 'deepseek-v4.1', label: 'DeepSeek-V4.1', brand: 'deepseek', badge: '旗舰推理', badgeTone: 'amber', desc: '超强长剧本拆镜、多章漫剧导演规划与数据分析（支持 4 档推理）', group: '主流旗舰大语言模型' },
    { value: 'muse-local::muse-spark', label: 'Muse Spark · 本机账号池', brand: 'muse', badge: '免费直连', badgeTone: 'ok', desc: '零 API Key 直接对话、写漫剧剧本与分镜', group: '本机免费直连' },
    { value: 'deepseek-chat', label: 'DeepSeek V3 / R1 (含 Harness)', brand: 'deepseek', badge: '性价比旗舰', badgeTone: 'amber', desc: '中文剧本拆镜、爆款文案与数据分析报告', group: '主流旗舰大语言模型' },
    { value: 'claude-opus-4-6', label: 'Claude Opus 4.6', brand: 'anthropic', badge: '导演编排', badgeTone: 'amber', desc: 'Anthropic 旗舰长上下文与复杂工作流编排', group: '主流旗舰大语言模型' },
    { value: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', brand: 'anthropic', badge: '平衡旗舰', badgeTone: 'amber', desc: '强逻辑工作流拆解与剧本写作', group: '主流旗舰大语言模型' },
    { value: 'gemini-2.5-pro', label: 'Google Gemini 2.5 Pro', brand: 'gemini', badge: '多模态', badgeTone: 'amber', desc: '图文拆解与 Antigravity 本地接口', group: '主流旗舰大语言模型' },
    { value: 'gpt-5', label: 'OpenAI ChatGPT / GPT-5 / Codex', brand: 'openai', badge: '通用旗舰', badgeTone: 'amber', desc: 'ChatGPT 官方接口，强推理、代码与多模态理解', group: '主流旗舰大语言模型' },
    { value: 'grok-4', label: 'xAI Grok 4', brand: 'xai', badge: '实时洞察', badgeTone: 'muted', desc: 'X 社媒热点与快速推理分析', group: '主流旗舰大语言模型' },
    { value: 'kimi-k2', label: 'Kimi K2 (月之暗面)', brand: 'kimi', badge: '长文本', badgeTone: 'muted', desc: '超长小说改漫剧剧本', group: '主流旗舰大语言模型' },
    { value: 'qwen-max', label: '通义千问 Qwen Max', brand: 'qwen', badge: '中文创作', badgeTone: 'muted', desc: '阿里通义旗舰中文大模型', group: '主流旗舰大语言模型' },
    { value: 'glm-4-plus', label: '智谱 GLM-4-Plus', brand: 'glm', badge: '中文润色', badgeTone: 'muted', desc: '国内低延迟对话与文案润色', group: '主流旗舰大语言模型' },
  ],
  audio: [
    { value: 'edge-tts', label: '本机 Edge-TTS 多角色情绪配音', brand: 'audio', badge: '本机免费', badgeTone: 'ok', desc: '晓北/云希/云健/晓伊/Aria 等 14 种真实情感音色', group: '本机配音引擎' },
    { value: 'speech-02-hd', label: 'MiniMax Speech-02 HD', brand: 'minimax', badge: '拟人情绪', badgeTone: 'amber', desc: '高拟真中文情绪配音与声音克隆', group: '商业配音接口' },
    { value: 'eleven-multilingual-v2', label: 'ElevenLabs Multilingual V2', brand: 'audio', badge: '电影配音', badgeTone: 'muted', desc: '多语言情感配音与声线克隆', group: '商业配音接口' },
    { value: 'gpt-4o-mini-tts', label: 'OpenAI GPT-4o Mini TTS', brand: 'openai', badge: '情绪指令', badgeTone: 'muted', desc: '支持自然语言情绪指令控制', group: '商业配音接口' },
    { value: 'suno-v4.5', label: 'Suno V4.5 AI 配乐/歌曲', brand: 'suno', badge: 'BGM 作曲', badgeTone: 'muted', desc: '漫剧与电商视频原创背景配乐生成', group: '商业配音接口' },
  ],
};

export default function ModelPicker({
  kind,
  value,
  onChange,
  compact = false,
  dark = false,
}: {
  kind: ModelKind;
  value: string;
  onChange: (val: string) => void;
  compact?: boolean;
  dark?: boolean;
}) {
  const { channels } = useAiConfig();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [deepCreate, setDeepCreate] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const options = useMemo<ModelOption[]>(() => {
    const base = [...BUILTIN_CATALOG[kind]];
    const seen = new Set(base.map((x) => x.value));
    for (const ch of channels) {
      for (const m of ch.models || []) {
        if (m.capability !== kind) continue;
        const val = `${ch.id}::${m.name}`;
        if (seen.has(val) || seen.has(m.name)) continue;
        seen.add(val);
        base.unshift({
          value: val,
          label: `${ch.name} · ${m.name}`,
          brand: guessBrand(`${ch.id} ${ch.name} ${m.name}`),
          badge: ch.apiKey ? '已配Key' : ch.id.startsWith('muse') ? '免费直连' : '已添加',
          badgeTone: ch.apiKey || ch.id.startsWith('muse') ? 'ok' : 'muted',
          desc: ch.baseUrl,
          group: '我已配置的模型渠道',
        });
      }
    }
    return base;
  }, [channels, kind]);

  const current = useMemo(() => {
    const cleanVal = value || options[0]?.value || '';
    const exact = options.find((o) => o.value === cleanVal || o.value.endsWith(`::${cleanVal}`) || cleanVal.endsWith(`::${o.value}`));
    if (exact) return exact;
    return {
      value: cleanVal,
      label: cleanVal || '选择模型',
      brand: guessBrand(cleanVal),
      badge: '自定义',
      badgeTone: 'muted' as const,
      desc: '',
      group: '',
    };
  }, [options, value]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? options.filter((o) => `${o.label} ${o.value} ${o.desc} ${o.brand}`.toLowerCase().includes(q))
      : options;
    const map = new Map<string, ModelOption[]>();
    for (const o of filtered) {
      const list = map.get(o.group) || [];
      list.push(o);
      map.set(o.group, list);
    }
    return Array.from(map.entries());
  }, [options, search]);

  return (
    <div ref={rootRef} className={`mp-wrap ${compact ? 'compact' : ''} ${dark ? 'dark-surf' : ''}`}>
      <button type="button" className="mp-trigger" onClick={() => setOpen((v) => !v)}>
        <BrandIcon brand={current.brand} size={compact ? 16 : 18} />
        <span className="mp-lbl" title={current.label}>{current.label}</span>
        {current.badge && !compact && <span className={`mp-badge ${current.badgeTone || 'muted'}`}>{current.badge}</span>}
        <span className="mp-caret">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="mp-menu">
          <div style={{ padding: '2px 4px 6px' }}>
            <input
              className="input"
              style={{ width: '100%', padding: '5px 9px', fontSize: 12, borderRadius: 8 }}
              placeholder="🔍 搜索生图/改图/视频模型（Muse / Sora / Kling / Runway / Flux…）"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {grouped.length === 0 ? (
            <div className="small muted" style={{ padding: '12px 8px', textAlign: 'center' }}>未找到匹配模型</div>
          ) : grouped.map(([grp, list]) => (
            <div key={grp} className="mp-group">
              <div className="mp-group-title">{grp}</div>
              {list.map((opt) => {
                const active = opt.value === current.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`mp-item ${active ? 'on' : ''}`}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setSearch('');
                    }}
                  >
                    <BrandIcon brand={opt.brand} size={20} />
                    <div className="mp-item-main">
                      <div className="mp-item-top">
                        <strong>{opt.label}</strong>
                        {opt.badge && <span className={`mp-badge ${opt.badgeTone || 'muted'}`}>{opt.badge}</span>}
                      </div>
                      <small>{opt.desc}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--line)', marginTop: 6, padding: '7px 8px 2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
            <div>
              <div style={{ fontWeight: 600 }}>深度创作</div>
              <div className="muted" style={{ fontSize: 10.5 }}>多方案思考，关键环节自动增强提示词</div>
            </div>
            <input type="checkbox" checked={deepCreate} onChange={(e) => setDeepCreate(e.target.checked)} style={{ cursor: 'pointer', width: 16, height: 16 }} />
          </div>
        </div>
      )}
    </div>
  );
}
