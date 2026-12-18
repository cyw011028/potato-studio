/**
 * ModelPicker —— 全量市面主流大模型选择器（100% 正版官方品牌矢量 Logo）
 * 官方 SVG 图标源自开源 MIT 项目 @lobehub/icons-static-svg，本地静态秒载，亮暗色自动适配。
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

/** 极简圆角 4 档推理选择器（Off / Low / High / Max ✓） */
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
  | 'muse' | 'doubao' | 'gemini' | 'nanobanana' | 'google' | 'vertexai' | 'antigravity'
  | 'seed' | 'volcengine' | 'kling' | 'openai' | 'codex' | 'sora' | 'dalle'
  | 'anthropic' | 'deepseek' | 'comfyui' | 'ollama' | 'lmstudio' | 'vllm' | 'newapi' | 'mcp'
  | 'kimi' | 'glm' | 'chatglm' | 'cogview' | 'cogvideo' | 'audio' | 'fishaudio' | 'minimax'
  | 'hailuo' | 'vidu' | 'qwen' | 'bailian' | 'flux' | 'bfl' | 'siliconflow' | 'openrouter'
  | 'xai' | 'hunyuan' | 'stepfun' | 'wenxin' | 'spark' | 'yi'
  | 'meta' | 'mistral' | 'cohere' | 'perplexity' | 'groq' | 'together' | 'fireworks'
  | 'nvidia' | 'huggingface' | 'modelscope' | 'fal' | 'replicate'
  | 'midjourney' | 'runway' | 'luma' | 'pika' | 'ideogram' | 'recraft' | 'krea'
  | 'suno' | 'udio' | 'stability' | 'custom';

export type ModelOption = {
  value: string;
  label: string;
  brand: BrandKey;
  badge?: string;
  badgeTone?: 'ok' | 'amber' | 'muted';
  desc: string;
  group: string;
};

/** 100% 真实官方品牌 SVG 映射（本地 /model-logos/*.svg，mono=true 的纯黑官标在暗色模式下自动反白） */
const OFFICIAL_BRAND_SVG: Record<Exclude<BrandKey, 'custom'>, { src: string; mono?: boolean; alt: string }> = {
  muse: { src: '/model-logos/muse-color.svg', alt: 'Muse' },
  doubao: { src: '/model-logos/doubao-color.svg', alt: '豆包 Doubao' },
  seed: { src: '/model-logos/jimeng-color.svg', alt: '即梦 Jimeng' },
  volcengine: { src: '/model-logos/volcengine-color.svg', alt: '火山方舟 Volcengine' },
  gemini: { src: '/model-logos/gemini-color.svg', alt: 'Google Gemini' },
  nanobanana: { src: '/model-logos/nanobanana-color.svg', alt: 'Nano Banana' },
  google: { src: '/model-logos/google-color.svg', alt: 'Google' },
  vertexai: { src: '/model-logos/vertexai-color.svg', alt: 'Google Vertex AI' },
  antigravity: { src: '/model-logos/antigravity-color.svg', alt: 'Antigravity' },
  kling: { src: '/model-logos/kling-color.svg', alt: '可灵 Kling' },
  openai: { src: '/model-logos/openai.svg', mono: true, alt: 'OpenAI' },
  codex: { src: '/model-logos/codex-color.svg', alt: 'OpenAI Codex' },
  sora: { src: '/model-logos/sora-color.svg', alt: 'OpenAI Sora' },
  dalle: { src: '/model-logos/dalle-color.svg', alt: 'DALL-E' },
  anthropic: { src: '/model-logos/claude-color.svg', alt: 'Anthropic Claude' },
  deepseek: { src: '/model-logos/deepseek-color.svg', alt: 'DeepSeek' },
  xai: { src: '/model-logos/grok.svg', mono: true, alt: 'xAI Grok' },
  glm: { src: '/model-logos/zhipu-color.svg', alt: '智谱 BigModel' },
  chatglm: { src: '/model-logos/chatglm-color.svg', alt: '智谱 ChatGLM' },
  cogview: { src: '/model-logos/cogview-color.svg', alt: '智谱 CogView' },
  cogvideo: { src: '/model-logos/cogvideo-color.svg', alt: '智谱清影 CogVideoX' },
  kimi: { src: '/model-logos/kimi-color.svg', alt: 'Kimi 月之暗面' },
  qwen: { src: '/model-logos/qwen-color.svg', alt: '通义千问 Qwen' },
  bailian: { src: '/model-logos/bailian-color.svg', alt: '阿里云百炼' },
  minimax: { src: '/model-logos/minimax-color.svg', alt: 'MiniMax' },
  hailuo: { src: '/model-logos/hailuo-color.svg', alt: '海螺 Hailuo' },
  vidu: { src: '/model-logos/vidu-color.svg', alt: '生数 Vidu' },
  hunyuan: { src: '/model-logos/hunyuan-color.svg', alt: '腾讯混元' },
  stepfun: { src: '/model-logos/stepfun-color.svg', alt: '阶跃星辰 StepFun' },
  wenxin: { src: '/model-logos/wenxin-color.svg', alt: '百度文心 ERNIE' },
  spark: { src: '/model-logos/spark-color.svg', alt: '讯飞星火 Spark' },
  yi: { src: '/model-logos/yi-color.svg', alt: '零一万物 Yi' },
  meta: { src: '/model-logos/meta-color.svg', alt: 'Meta Llama' },
  mistral: { src: '/model-logos/mistral-color.svg', alt: 'Mistral AI' },
  cohere: { src: '/model-logos/cohere-color.svg', alt: 'Cohere' },
  perplexity: { src: '/model-logos/perplexity-color.svg', alt: 'Perplexity' },
  groq: { src: '/model-logos/groq.svg', mono: true, alt: 'Groq' },
  together: { src: '/model-logos/together-color.svg', alt: 'Together AI' },
  fireworks: { src: '/model-logos/fireworks-color.svg', alt: 'Fireworks AI' },
  nvidia: { src: '/model-logos/nvidia-color.svg', alt: 'NVIDIA NIM' },
  huggingface: { src: '/model-logos/huggingface-color.svg', alt: 'Hugging Face' },
  modelscope: { src: '/model-logos/modelscope-color.svg', alt: '魔搭 ModelScope' },
  siliconflow: { src: '/model-logos/siliconcloud-color.svg', alt: '硅基流动 SiliconFlow' },
  openrouter: { src: '/model-logos/openrouter.svg', mono: true, alt: 'OpenRouter' },
  fal: { src: '/model-logos/fal-color.svg', alt: 'fal.ai' },
  replicate: { src: '/model-logos/replicate.svg', mono: true, alt: 'Replicate' },
  flux: { src: '/model-logos/flux.svg', mono: true, alt: 'FLUX' },
  bfl: { src: '/model-logos/bfl.svg', mono: true, alt: 'Black Forest Labs' },
  midjourney: { src: '/model-logos/midjourney.svg', mono: true, alt: 'Midjourney' },
  runway: { src: '/model-logos/runway.svg', mono: true, alt: 'Runway' },
  luma: { src: '/model-logos/luma-color.svg', alt: 'Luma Dream Machine' },
  pika: { src: '/model-logos/pika.svg', mono: true, alt: 'Pika' },
  ideogram: { src: '/model-logos/ideogram.svg', mono: true, alt: 'Ideogram' },
  recraft: { src: '/model-logos/recraft.svg', mono: true, alt: 'Recraft' },
  krea: { src: '/model-logos/krea.svg', mono: true, alt: 'Krea' },
  suno: { src: '/model-logos/suno.svg', mono: true, alt: 'Suno' },
  udio: { src: '/model-logos/udio-color.svg', alt: 'Udio' },
  stability: { src: '/model-logos/stability-color.svg', alt: 'Stability AI' },
  audio: { src: '/model-logos/elevenlabs.svg', mono: true, alt: 'ElevenLabs' },
  fishaudio: { src: '/model-logos/fishaudio.svg', mono: true, alt: 'Fish Audio' },
  comfyui: { src: '/model-logos/comfyui-color.svg', alt: 'ComfyUI' },
  ollama: { src: '/model-logos/ollama.svg', mono: true, alt: 'Ollama' },
  lmstudio: { src: '/model-logos/lmstudio.svg', mono: true, alt: 'LM Studio' },
  vllm: { src: '/model-logos/vllm-color.svg', alt: 'vLLM' },
  newapi: { src: '/model-logos/newapi-color.svg', alt: 'New API / OneAPI' },
  mcp: { src: '/model-logos/mcp.svg', mono: true, alt: 'MCP' },
};

export function BrandIcon({ brand, size = 18 }: { brand: BrandKey; size?: number }) {
  const official = brand !== 'custom' ? OFFICIAL_BRAND_SVG[brand] : undefined;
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
  return (
    <img
      src="/model-logos/newapi-color.svg"
      alt="API"
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      className="brand-official-icon"
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0, display: 'inline-block' }}
    />
  );
}

/** 严格按平台与子产品优先级识别真实品牌 Logo，彻底杜绝如 SiliconFlow(Flux) 错配 Flux 图标的问题 */
export function guessBrand(idOrName: string): BrandKey {
  const s = idOrName.toLowerCase();
  // 1. 聚合网关与本地运行引擎（优先匹配平台本身，避免被括号里的模型名误匹配）
  if (s.includes('silicon') || s.includes('硅基')) return 'siliconflow';
  if (s.includes('openrouter')) return 'openrouter';
  if (s.includes('modelscope') || s.includes('魔搭')) return 'modelscope';
  if (s.includes('newapi') || s.includes('oneapi') || s.includes('new-api') || s.includes('one-api')) return 'newapi';
  if (s.includes('ollama') || s.includes(':11434')) return 'ollama';
  if (s.includes('lmstudio') || s.includes('lm studio') || s.includes(':1234')) return 'lmstudio';
  if (s.includes('vllm')) return 'vllm';
  if (s.includes('comfy')) return 'comfyui';
  if (s.includes('fal.ai') || s.includes('fal-ai') || s.startsWith('fal')) return 'fal';
  if (s.includes('replicate')) return 'replicate';
  if (s.includes('together')) return 'together';
  if (s.includes('fireworks')) return 'fireworks';
  if (s.includes('groq')) return 'groq';
  if (s.includes('huggingface') || s.includes('hf.co')) return 'huggingface';
  if (s.includes('nvidia') || s.includes('nim')) return 'nvidia';

  // 2. 独立子产品专属真实官标
  if (s.includes('antigravity') || s.includes('反重力')) return 'antigravity';
  if (s.includes('nano-banana') || s.includes('nanobanana') || s.includes('nano banana')) return 'nanobanana';
  if (s.includes('sora')) return 'sora';
  if (s.includes('codex')) return 'codex';
  if (s.includes('dall-e') || s.includes('dalle')) return 'dalle';
  if (s.includes('cogview')) return 'cogview';
  if (s.includes('cogvideo') || s.includes('清影')) return 'cogvideo';
  if (s.includes('hailuo') || s.includes('海螺')) return 'hailuo';
  if (s.includes('jimeng') || s.includes('即梦') || s.includes('seedream') || s.includes('seedance')) return 'seed';
  if (s.includes('doubao') || s.includes('豆包')) return 'doubao';
  if (s.includes('bailian') || s.includes('百炼')) return 'bailian';
  if (s.includes('volces') || s.includes('volcengine') || s.includes('火山')) return 'volcengine';
  if (s.includes('muse') || s.includes('potato-pool') || s.includes('potato-protocol')) return 'muse';

  // 3. 主流模型厂商官标
  if (s.includes('deepseek')) return 'deepseek';
  if (s.includes('claude') || s.includes('anthropic')) return 'anthropic';
  if (s.includes('vertex')) return 'vertexai';
  if (s.includes('gemini') || s.includes('veo') || s.includes('imagen')) return 'gemini';
  if (s.includes('google')) return 'google';
  if (s.includes('gpt') || s.includes('openai') || s.includes('chatgpt') || s.includes('o3') || s.includes('o4')) return 'openai';
  if (s.includes('grok') || s.includes('xai') || s.includes('x.ai')) return 'xai';
  if (s.includes('kling') || s.includes('可灵')) return 'kling';
  if (s.includes('minimax')) return 'minimax';
  if (s.includes('vidu')) return 'vidu';
  if (s.includes('qwen') || s.includes('wan') || s.includes('万相') || s.includes('通义') || s.includes('dashscope')) return 'qwen';
  if (s.includes('kimi') || s.includes('moonshot') || s.includes('月之暗面')) return 'kimi';
  if (s.includes('chatglm')) return 'chatglm';
  if (s.includes('glm') || s.includes('zhipu') || s.includes('智谱') || s.includes('bigmodel')) return 'glm';
  if (s.includes('hunyuan') || s.includes('混元') || s.includes('tencent')) return 'hunyuan';
  if (s.includes('stepfun') || s.includes('step-') || s.includes('阶跃')) return 'stepfun';
  if (s.includes('wenxin') || s.includes('ernie') || s.includes('文心') || s.includes('qianfan') || s.includes('baidu')) return 'wenxin';
  if (s.includes('spark') || s.includes('星火') || s.includes('xfyun') || s.includes('iflytek')) return 'spark';
  if (s.includes('lingyi') || s.includes('零一') || s.includes('yi-lightning') || s.includes('yi-large')) return 'yi';
  if (s.includes('llama') || s.includes('meta')) return 'meta';
  if (s.includes('mistral') || s.includes('pixtral')) return 'mistral';
  if (s.includes('cohere') || s.includes('command-r')) return 'cohere';
  if (s.includes('perplexity') || s.includes('sonar')) return 'perplexity';
  if (s.includes('flux') || s.includes('bfl')) return 'flux';
  if (s.includes('midjourney') || s.includes('niji')) return 'midjourney';
  if (s.includes('runway')) return 'runway';
  if (s.includes('luma')) return 'luma';
  if (s.includes('pika')) return 'pika';
  if (s.includes('ideogram')) return 'ideogram';
  if (s.includes('recraft')) return 'recraft';
  if (s.includes('krea')) return 'krea';
  if (s.includes('stability') || s.includes('sd3') || s.includes('sd-3') || s.includes('sdxl')) return 'stability';
  if (s.includes('suno')) return 'suno';
  if (s.includes('udio')) return 'udio';
  if (s.includes('fish')) return 'fishaudio';
  if (s.includes('tts') || s.includes('voice') || s.includes('eleven')) return 'audio';
  if (s.includes('mcp')) return 'mcp';
  return 'newapi';
}

const BUILTIN_CATALOG: Record<ModelKind, ModelOption[]> = {
  image: [
    { value: 'nano-banana-pro', label: 'Google Nano Banana Pro', brand: 'nanobanana', badge: '旗舰商拍', badgeTone: 'amber', desc: 'Google 多图参考商拍、4K 质感与精准文字排版', group: '主流商业生图 / 改图模型' },
    { value: 'gpt-image-1', label: 'OpenAI GPT Image 1', brand: 'openai', badge: '指令精准', badgeTone: 'amber', desc: '复杂多元素构图、图文编辑与精准文字渲染', group: '主流商业生图 / 改图模型' },
    { value: 'doubao-seedream-4-5', label: '即梦 Seedream 4.5 / 5.0', brand: 'seed', badge: '国风/电商', badgeTone: 'amber', desc: '火山方舟高审美电商主图、人像与海报编辑', group: '主流商业生图 / 改图模型' },
    { value: 'kling-image-2.1', label: '可灵 Kling Image', brand: 'kling', badge: '写实人像', badgeTone: 'muted', desc: '自然肤质与电影棚拍光影表现出色', group: '主流商业生图 / 改图模型' },
    { value: 'flux-kontext-pro', label: 'Black Forest Labs FLUX Pro / Kontext', brand: 'flux', badge: '商业摄影', badgeTone: 'muted', desc: '写实摄影、参考一致与自然语言指令改图', group: '主流商业生图 / 改图模型' },
    { value: 'midjourney-v7', label: 'Midjourney V7 / Niji 6', brand: 'midjourney', badge: '艺术审美', badgeTone: 'muted', desc: '高质感概念视觉、动漫与杂志大片', group: '主流商业生图 / 改图模型' },
    { value: 'wan2.6-image', label: '阿里通义万相 Wan 2.6', brand: 'bailian', badge: '中文海报', badgeTone: 'muted', desc: '阿里云百炼高清中文图文海报与参考改图', group: '主流商业生图 / 改图模型' },
    { value: 'hunyuan-image-3.0', label: '腾讯混元 Image 3.0', brand: 'hunyuan', badge: '国潮写实', badgeTone: 'muted', desc: '腾讯原生中文语义理解与商拍生图', group: '主流商业生图 / 改图模型' },
    { value: 'image-01', label: 'MiniMax Image-01', brand: 'minimax', badge: '主体参考', badgeTone: 'muted', desc: '支持人物主体一致性参考生图', group: '主流商业生图 / 改图模型' },
    { value: 'cogview-4', label: '智谱 CogView-4', brand: 'cogview', badge: '中文直出', badgeTone: 'muted', desc: '智谱官方中文长提示词高清生图与文字渲染', group: '主流商业生图 / 改图模型' },
    { value: 'ideogram-3.0', label: 'Ideogram 3.0', brand: 'ideogram', badge: '文字排版', badgeTone: 'muted', desc: '海报、Logo 与包装字体精准排版生成', group: '主流商业生图 / 改图模型' },
    { value: 'recraft-v3', label: 'Recraft V3 (SVG/矢量)', brand: 'recraft', badge: '矢量设计', badgeTone: 'muted', desc: '商业品牌视觉、插画与矢量图标直出', group: '主流商业生图 / 改图模型' },
    { value: 'sd-3.5-large', label: 'Stability SD 3.5 Ultra', brand: 'stability', badge: '开源生态', badgeTone: 'muted', desc: 'Stability AI 旗舰文生图与局部重绘', group: '主流商业生图 / 改图模型' },
    { value: 'siliconflow::flux-schnell', label: '硅基流动 SiliconFlow', brand: 'siliconflow', badge: '国内聚合', badgeTone: 'muted', desc: '国内高速聚合 FLUX / Kolors / Qwen-Image', group: '聚合网关 & 本地引擎' },
    { value: 'comfyui::local-flux', label: 'ComfyUI 本地工作流', brand: 'comfyui', badge: '本地显卡', badgeTone: 'muted', desc: '接入本机 ComfyUI (:8188 / :8000) 工作流', group: '聚合网关 & 本地引擎' },
    { value: 'muse-image-协议', label: 'Muse Image（需登录账号池）', brand: 'muse', badge: '账号池', badgeTone: 'muted', desc: '登录自有 Muse 账号后可用于画布生图与改图', group: '聚合网关 & 本地引擎' },
    { value: 'doubao-image', label: '豆包生图（需登录账号池）', brand: 'doubao', badge: '账号池', badgeTone: 'muted', desc: '登录自有豆包账号后支持中文商拍生图', group: '聚合网关 & 本地引擎' },
  ],
  video: [
    { value: 'seedance-2.0', label: '即梦 Seedance 2.0 / 2.5', brand: 'seed', badge: '漫剧首选', badgeTone: 'amber', desc: '角色表情与动作连贯，支持首尾帧与多图参考', group: '主流商业视频 / 图生视频模型' },
    { value: 'kling-2.1-master', label: '可灵 Kling 2.1 / 3.0', brand: 'kling', badge: '电影运镜', badgeTone: 'amber', desc: '物理动态真实，支持首尾帧与动作笔刷控制', group: '主流商业视频 / 图生视频模型' },
    { value: 'veo-3', label: 'Google Veo 3', brand: 'gemini', badge: '音画同步', badgeTone: 'amber', desc: 'Google 原生对白、环境音效与电影镜头同步生成', group: '主流商业视频 / 图生视频模型' },
    { value: 'sora-2', label: 'OpenAI Sora 2', brand: 'sora', badge: '电影质感', badgeTone: 'amber', desc: '长镜头叙事、物理模拟与复杂光影视频生成', group: '主流商业视频 / 图生视频模型' },
    { value: 'MiniMax-Hailuo-02', label: '海螺 MiniMax Hailuo 02', brand: 'hailuo', badge: '强运镜', badgeTone: 'muted', desc: '导演级镜头调度、微表情与漫剧动态表现', group: '主流商业视频 / 图生视频模型' },
    { value: 'vidu-q2-pro', label: '生数 Vidu Q2 Pro', brand: 'vidu', badge: '多主体参考', badgeTone: 'muted', desc: '支持多图主体锁脸与首尾帧连续短片', group: '主流商业视频 / 图生视频模型' },
    { value: 'wan2.6-i2v', label: '阿里通义万相 Wan 2.6 Video', brand: 'bailian', badge: '国产高清', badgeTone: 'muted', desc: '阿里云百炼 1080P 图生视频与文生视频', group: '主流商业视频 / 图生视频模型' },
    { value: 'runway-gen4-turbo', label: 'Runway Gen-4 Turbo', brand: 'runway', badge: '影视级', badgeTone: 'muted', desc: 'Runway 专业影视运镜、图生视频与视频编辑', group: '主流商业视频 / 图生视频模型' },
    { value: 'luma-ray-2', label: 'Luma Ray 2', brand: 'luma', badge: '自然物理', badgeTone: 'muted', desc: 'Luma Dream Machine 流畅物理光影与关键帧过渡', group: '主流商业视频 / 图生视频模型' },
    { value: 'pika-2.2', label: 'Pika 2.2', brand: 'pika', badge: '创意特效', badgeTone: 'muted', desc: '爆款创意物理特效与物体融合视频', group: '主流商业视频 / 图生视频模型' },
    { value: 'cogvideox-3', label: '智谱清影 CogVideoX-3', brand: 'cogvideo', badge: '声画同步', badgeTone: 'muted', desc: '智谱清影高清图生/文生视频', group: '主流商业视频 / 图生视频模型' },
    { value: 'hunyuan-video', label: '腾讯混元 HunyuanVideo', brand: 'hunyuan', badge: '大动态', badgeTone: 'muted', desc: '腾讯混元高动态视频生成接口', group: '主流商业视频 / 图生视频模型' },
    { value: 'comfyui::local-video', label: 'ComfyUI 本地视频流 (Wan/LTX)', brand: 'comfyui', badge: '本地显卡', badgeTone: 'muted', desc: '本机运行开源 Wan / LTX-Video 工作流', group: '聚合网关 & 本地引擎' },
    { value: 'muse-video-协议', label: 'Muse Video（需登录账号池）', brand: 'muse', badge: '账号池', badgeTone: 'muted', desc: '登录自有 Muse 账号后可用于 5-15s 视频生成', group: '聚合网关 & 本地引擎' },
    { value: 'doubao-video', label: '豆包视频（需登录账号池）', brand: 'doubao', badge: '账号池', badgeTone: 'muted', desc: '登录自有豆包账号后支持多图参考视频', group: '聚合网关 & 本地引擎' },
  ],
  text: [
    { value: 'deepseek-chat', label: 'DeepSeek-V3.2 / V3', brand: 'deepseek', badge: '国内直连', badgeTone: 'ok', desc: '中文剧本拆镜、电商文案与工作流编排性价比旗舰', group: '主流旗舰大语言模型' },
    { value: 'deepseek-reasoner', label: 'DeepSeek-R1', brand: 'deepseek', badge: '深度推理', badgeTone: 'amber', desc: '深度思维链推理，适合复杂长剧规划与数据分析', group: '主流旗舰大语言模型' },
    { value: 'gpt-5', label: 'OpenAI GPT-5 / GPT-4o', brand: 'openai', badge: '通用旗舰', badgeTone: 'amber', desc: 'OpenAI 旗舰多模态与复杂任务规划模型', group: '主流旗舰大语言模型' },
    { value: 'claude-opus-4-6', label: 'Anthropic Claude Opus 4.6', brand: 'anthropic', badge: '导演编排', badgeTone: 'amber', desc: '长上下文、剧本写作与精细工作流编排旗舰', group: '主流旗舰大语言模型' },
    { value: 'claude-sonnet-4-6', label: 'Anthropic Claude Sonnet 4.6', brand: 'anthropic', badge: '平衡旗舰', badgeTone: 'amber', desc: '高响应速度与强逻辑规划能力兼顾', group: '主流旗舰大语言模型' },
    { value: 'gemini-2.5-pro', label: 'Google Gemini 2.5 Pro', brand: 'gemini', badge: '多模态', badgeTone: 'amber', desc: '超长上下文与原生图文/视频多模态理解', group: '主流旗舰大语言模型' },
    { value: 'grok-4', label: 'xAI Grok 4', brand: 'xai', badge: '实时推理', badgeTone: 'muted', desc: 'xAI 旗舰推理与实时趋势洞察', group: '主流旗舰大语言模型' },
    { value: 'qwen3-max', label: '阿里通义千问 Qwen3 Max', brand: 'qwen', badge: '中文旗舰', badgeTone: 'muted', desc: '阿里云百炼旗舰中文创作与工具调用模型', group: '主流旗舰大语言模型' },
    { value: 'doubao-1.5-pro', label: '字节豆包 Doubao Pro', brand: 'doubao', badge: '长输出', badgeTone: 'muted', desc: '火山方舟高并发中文剧本与电商文案模型', group: '主流旗舰大语言模型' },
    { value: 'kimi-k2', label: '月之暗面 Kimi K2', brand: 'kimi', badge: '超长文本', badgeTone: 'muted', desc: '整本小说改漫剧剧本与长文档分析', group: '主流旗舰大语言模型' },
    { value: 'glm-4.5', label: '智谱 GLM-4.5', brand: 'glm', badge: '国产推理', badgeTone: 'muted', desc: '智谱 BigModel 混合推理与智能体模型', group: '主流旗舰大语言模型' },
    { value: 'minimax-m1', label: 'MiniMax M1 / Text-01', brand: 'minimax', badge: '百万上下文', badgeTone: 'muted', desc: '超长上下文剧本与角色对话生成', group: '主流旗舰大语言模型' },
    { value: 'hunyuan-turbos', label: '腾讯混元 Hunyuan-TurboS', brand: 'hunyuan', badge: '中文创作', badgeTone: 'muted', desc: '腾讯云原生中文语义与营销文案模型', group: '主流旗舰大语言模型' },
    { value: 'step-2', label: '阶跃星辰 Step-2', brand: 'stepfun', badge: '多模态', badgeTone: 'muted', desc: '阶跃星辰多模态理解与内容创作模型', group: '主流旗舰大语言模型' },
    { value: 'ernie-4.5', label: '百度文心 ERNIE 4.5', brand: 'wenxin', badge: '千帆', badgeTone: 'muted', desc: '百度千帆中文知识增强大模型', group: '主流旗舰大语言模型' },
    { value: 'spark-4.0', label: '讯飞星火 Spark 4.0', brand: 'spark', badge: '中文语音', badgeTone: 'muted', desc: '讯飞开放平台旗舰中文大模型', group: '主流旗舰大语言模型' },
    { value: 'llama-4', label: 'Meta Llama 4', brand: 'meta', badge: '开源旗舰', badgeTone: 'muted', desc: '通过 OpenRouter / Together / Ollama 调用', group: '开源 & 本地推理' },
    { value: 'mistral-large', label: 'Mistral Large', brand: 'mistral', badge: '多语种', badgeTone: 'muted', desc: 'Mistral AI 官方多语种旗舰模型', group: '开源 & 本地推理' },
    { value: 'ollama::local', label: 'Ollama 本地大模型 (:11434)', brand: 'ollama', badge: '本机免费', badgeTone: 'ok', desc: '本机离线运行 Qwen3 / DeepSeek-R1 / Llama', group: '开源 & 本地推理' },
    { value: 'lmstudio::local', label: 'LM Studio 本地服务 (:1234)', brand: 'lmstudio', badge: '本机免费', badgeTone: 'ok', desc: '接入 LM Studio 本地 OpenAI 兼容端点', group: '开源 & 本地推理' },
  ],
  audio: [
    { value: 'edge-tts', label: '本机 Edge-TTS 多角色情绪配音', brand: 'audio', badge: '本机免费', badgeTone: 'ok', desc: '晓北/云希/云健/晓伊等 14 种高自然度情感音色', group: '本机配音引擎' },
    { value: 'speech-02-hd', label: 'MiniMax Speech-02 HD', brand: 'minimax', badge: '拟人情绪', badgeTone: 'amber', desc: '高拟真中文情绪配音与声音克隆', group: '商业配音 & AI 音乐' },
    { value: 'eleven-multilingual-v2', label: 'ElevenLabs Multilingual V2', brand: 'audio', badge: '电影配音', badgeTone: 'muted', desc: '多语言情感配音与声线克隆', group: '商业配音 & AI 音乐' },
    { value: 'fish-speech-1.5', label: 'Fish Audio S1', brand: 'fishaudio', badge: '中文克隆', badgeTone: 'muted', desc: '极低延迟中文语音克隆与角色配音', group: '商业配音 & AI 音乐' },
    { value: 'gpt-4o-mini-tts', label: 'OpenAI GPT-4o Mini TTS', brand: 'openai', badge: '情绪指令', badgeTone: 'muted', desc: '支持自然语言语气与情绪控制', group: '商业配音 & AI 音乐' },
    { value: 'suno-v4.5', label: 'Suno V4.5 AI 配乐/歌曲', brand: 'suno', badge: 'BGM 作曲', badgeTone: 'muted', desc: '漫剧与电商视频原创背景配乐生成', group: '商业配音 & AI 音乐' },
    { value: 'udio-v1.5', label: 'Udio AI 音乐创作', brand: 'udio', badge: '影视原声', badgeTone: 'muted', desc: '高保真影视原声与人声音乐生成', group: '商业配音 & AI 音乐' },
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
          brand: guessBrand(`${ch.id} ${ch.name} ${ch.baseUrl} ${m.name}`),
          badge: ch.apiKey ? '已配Key' : ch.id.startsWith('muse') ? '本地池' : '已添加',
          badgeTone: ch.apiKey ? 'ok' : 'muted',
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
              placeholder="搜索模型（DeepSeek / GPT / Claude / Gemini / 即梦 / 可灵 / Flux…）"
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
