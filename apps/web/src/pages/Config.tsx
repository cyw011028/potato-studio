import { useEffect, useState } from 'react';
import { useAiConfig, usePromptSources, useTheme, useLocale } from '../lib/store';
import { mergeApi, licenseApi, canvasApi, publishApi, voiceApi, RUNTIME } from '../lib/api';
import MusePoolPanel from '../components/MusePoolPanel';
import { BrandIcon, guessBrand, type BrandKey } from '../components/ModelPicker';

/** 市面全量主流大模型官方连接器（仅展示品牌与官方接口，模型名称支持自由输入、下拉选择或拉取接口模型列表） */
const PRESETS: { id: string; brand: BrandKey; name: string; baseUrl: string; fmt: string; cap: string; model: string; models?: string[]; note: string }[] = [
  // 一、主流旗舰大语言模型（文本 / 推理 / 多模态）
  { id: 'deepseek', brand: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', fmt: 'openai', cap: 'text', model: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'], note: '国内直连，OpenAI 兼容，支持对话与深度推理' },
  { id: 'openai-gpt', brand: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', fmt: 'openai', cap: 'text', model: 'gpt-5', models: ['gpt-5', 'gpt-4o', 'o3', 'gpt-4.1'], note: 'OpenAI 官方 /v1/chat/completions 与 /responses' },
  { id: 'openai-codex', brand: 'codex', name: 'OpenAI Codex', baseUrl: 'https://api.openai.com/v1', fmt: 'openai', cap: 'text', model: 'gpt-5-codex', models: ['gpt-5-codex', 'codex-mini-latest'], note: 'OpenAI 官方代码与自动化工作流编排模型' },
  { id: 'claude', brand: 'anthropic', name: 'Anthropic Claude', baseUrl: 'https://api.anthropic.com/v1', fmt: 'anthropic', cap: 'text', model: 'claude-sonnet-4-6', models: ['claude-opus-4-6', 'claude-sonnet-4-6', 'claude-haiku-4-5'], note: 'Anthropic 官方 /v1/messages 协议' },
  { id: 'gemini-text', brand: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', fmt: 'gemini', cap: 'text', model: 'gemini-2.5-pro', models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-3-pro'], note: 'Google 官方原生多模态超长上下文 API' },
  { id: 'grok', brand: 'xai', name: 'xAI Grok', baseUrl: 'https://api.x.ai/v1', fmt: 'openai', cap: 'text', model: 'grok-4', models: ['grok-4', 'grok-3', 'grok-3-mini'], note: 'xAI 官方 OpenAI 兼容实时推理接口' },
  { id: 'qwen', brand: 'qwen', name: '阿里通义千问 Qwen', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', fmt: 'openai', cap: 'text', model: 'qwen-max', models: ['qwen-max', 'qwen-plus', 'qwen3-max', 'qwq-plus'], note: '阿里云百炼 DashScope OpenAI 兼容端点' },
  { id: 'doubao-text', brand: 'doubao', name: '字节豆包 Doubao（火山方舟）', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', fmt: 'openai', cap: 'text', model: 'doubao-pro', models: ['doubao-pro', 'doubao-seed-thinking'], note: '火山方舟官方长输出剧本/分镜与数据分析' },
  { id: 'kimi', brand: 'kimi', name: '月之暗面 Kimi', baseUrl: 'https://api.moonshot.cn/v1', fmt: 'openai', cap: 'text', model: 'kimi-k2', models: ['kimi-k2', 'moonshot-v1-128k'], note: '超长小说改剧本与文档分析官方接口' },
  { id: 'glm', brand: 'glm', name: '智谱 BigModel', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', fmt: 'openai', cap: 'text', model: 'glm-4.5', models: ['glm-4.5', 'glm-4-plus'], note: '智谱官方混合推理与智能体 API' },
  { id: 'minimax-text', brand: 'minimax', name: 'MiniMax', baseUrl: 'https://api.minimax.cn/v1', fmt: 'openai', cap: 'text', model: 'MiniMax-M1', models: ['MiniMax-M1', 'MiniMax-Text-01'], note: '超长上下文剧本创作与多角色对话' },
  { id: 'hunyuan-text', brand: 'hunyuan', name: '腾讯混元', baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1', fmt: 'openai', cap: 'text', model: 'hunyuan-turbos-latest', models: ['hunyuan-turbos-latest', 'hunyuan-t1-latest'], note: '腾讯云原生中文大语言模型 OpenAI 兼容端点' },
  { id: 'stepfun', brand: 'stepfun', name: '阶跃星辰 StepFun', baseUrl: 'https://api.stepfun.com/v1', fmt: 'openai', cap: 'text', model: 'step-2-16k', models: ['step-2-16k', 'step-1o-vision'], note: '阶跃星辰多模态与长文写作官方接口' },
  { id: 'wenxin', brand: 'wenxin', name: '百度千帆 · 文心', baseUrl: 'https://qianfan.baidubce.com/v2', fmt: 'openai', cap: 'text', model: 'ernie-4.5-turbo-128k', models: ['ernie-4.5-turbo-128k', 'ernie-x1-turbo'], note: '百度智能云千帆 V2 OpenAI 兼容接口' },
  { id: 'spark', brand: 'spark', name: '讯飞星火 Spark', baseUrl: 'https://spark-api-open.xf-yun.com/v1', fmt: 'openai', cap: 'text', model: '4.0Ultra', models: ['4.0Ultra', 'generalv3.5'], note: '科大讯飞星火开放平台 OpenAI 兼容接口' },
  { id: 'yi', brand: 'yi', name: '零一万物 Yi', baseUrl: 'https://api.lingyiwanwu.com/v1', fmt: 'openai', cap: 'text', model: 'yi-lightning', models: ['yi-lightning', 'yi-large'], note: '零一万物低延迟中文对话官方 API' },
  { id: 'mistral', brand: 'mistral', name: 'Mistral AI', baseUrl: 'https://api.mistral.ai/v1', fmt: 'openai', cap: 'text', model: 'mistral-large-latest', models: ['mistral-large-latest', 'pixtral-large-latest'], note: 'Mistral AI 官方开源与商用多模态接口' },
  { id: 'perplexity', brand: 'perplexity', name: 'Perplexity', baseUrl: 'https://api.perplexity.ai', fmt: 'openai', cap: 'text', model: 'sonar-pro', models: ['sonar-pro', 'sonar-reasoning-pro'], note: '实时联网检索增强问答与行业调研' },
  { id: 'cohere', brand: 'cohere', name: 'Cohere', baseUrl: 'https://api.cohere.ai/compatibility/v1', fmt: 'openai', cap: 'text', model: 'command-a-03-2025', models: ['command-a-03-2025', 'command-r-plus'], note: '企业级多语种 RAG 与检索重排模型' },

  // 二、主流商业生图 & 改图官方接口
  { id: 'nano-banana', brand: 'nanobanana', name: 'Google Nano Banana', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', fmt: 'gemini', cap: 'image', model: 'nano-banana-3', models: ['nano-banana-3', 'nano-banana-pro', 'nano-banana-2', 'gemini-2.5-flash-image'], note: 'Google 官方多图参考商拍、4K 画质与文字排版（可自由切换版本）' },
  { id: 'gpt-image', brand: 'openai', name: 'OpenAI Image', baseUrl: 'https://api.openai.com/v1', fmt: 'openai', cap: 'image', model: 'gpt-image-1', models: ['gpt-image-1', 'gpt-image-2', 'dall-e-3'], note: '/images/generations 与 /images/edits 官方地址' },
  { id: 'doubao-image', brand: 'seed', name: '即梦 Seedream（火山方舟）', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', fmt: 'openai', cap: 'image', model: 'doubao-seedream', models: ['doubao-seedream-5-5', 'doubao-seedream-5-0', 'doubao-seedream-4-5'], note: '火山方舟官方文生图与参考图编辑' },
  { id: 'kling-image', brand: 'kling', name: '可灵 Kling（生图）', baseUrl: 'https://api-beijing.klingai.com/v1', fmt: 'openai', cap: 'image', model: 'kling-image', models: ['kling-image-4.0', 'kling-v2-image'], note: '可灵官方写实人像与棚拍生图' },
  { id: 'flux', brand: 'flux', name: 'Black Forest Labs FLUX', baseUrl: 'https://api.bfl.ai/v1', fmt: 'openai', cap: 'image', model: 'flux-kontext-pro', models: ['flux-kontext-pro', 'flux-pro-1.1-ultra', 'flux-dev'], note: 'BFL 官方商业摄影与自然语言指令改图' },
  { id: 'midjourney', brand: 'midjourney', name: 'Midjourney', baseUrl: 'https://api.midjourney.com/v1', fmt: 'openai', cap: 'image', model: 'midjourney', models: ['midjourney-v7', 'midjourney-v6.1', 'niji-6'], note: '支持官方/合规中转地址与 --cref 参考' },
  { id: 'wan-image', brand: 'bailian', name: '阿里通义万相 Wan（生图）', baseUrl: 'https://dashscope.aliyuncs.com/api/v1', fmt: 'openai', cap: 'image', model: 'wan-image', models: ['wan2.6-image', 'wan2.5-t2i'], note: '阿里云百炼官方多模态中文生图/改图' },
  { id: 'hunyuan-image', brand: 'hunyuan', name: '腾讯混元（生图）', baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1', fmt: 'openai', cap: 'image', model: 'hunyuan-image', models: ['hunyuan-image-3.0', 'hunyuan-image-2.0'], note: '腾讯云官方原生中文商拍生图' },
  { id: 'minimax-image', brand: 'minimax', name: 'MiniMax（生图）', baseUrl: 'https://api.minimax.cn/v1', fmt: 'openai', cap: 'image', model: 'image-01', models: ['image-01', 'image-01-live'], note: '官方 /v1/image_generation 角色一致生图' },
  { id: 'cogview', brand: 'cogview', name: '智谱 CogView（生图）', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', fmt: 'openai', cap: 'image', model: 'cogview-4', models: ['cogview-4', 'cogview-3-plus'], note: '智谱官方 /images/generations 中文生图' },
  { id: 'ideogram', brand: 'ideogram', name: 'Ideogram（海报排版）', baseUrl: 'https://api.ideogram.ai/v1', fmt: 'openai', cap: 'image', model: 'ideogram-v3', models: ['ideogram-v3', 'ideogram-v2'], note: '海报字体与品牌排版精准生成' },
  { id: 'recraft', brand: 'recraft', name: 'Recraft（矢量/品牌）', baseUrl: 'https://external.api.recraft.ai/v1', fmt: 'openai', cap: 'image', model: 'recraftv3', models: ['recraftv3', 'recraft-vector'], note: '官方 OpenAI 兼容 SVG / 商业插画生图' },
  { id: 'stability', brand: 'stability', name: 'Stability AI', baseUrl: 'https://api.stability.ai/v2beta', fmt: 'openai', cap: 'image', model: 'sd3.5-large', models: ['sd3.5-large', 'sd-ultra'], note: '官方图生图、局部重绘、扩图与去背景' },

  // 三、主流商业视频 & 图生视频官方接口
  { id: 'doubao-video', brand: 'seed', name: '即梦 Seedance（视频）', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', fmt: 'openai', cap: 'video', model: 'doubao-seedance', models: ['doubao-seedance-2-5', 'doubao-seedance-2-0', 'doubao-seedance-1-5-pro'], note: '火山方舟官方首尾帧/多图参考视频' },
  { id: 'kling', brand: 'kling', name: '可灵 Kling（视频）', baseUrl: 'https://api-beijing.klingai.com/v1', fmt: 'openai', cap: 'video', model: 'kling-video', models: ['kling-v4-master', 'kling-v3-pro', 'kling-v2-master'], note: '文生/图生/首尾帧/动作控制官方接口' },
  { id: 'veo-video', brand: 'gemini', name: 'Google Veo（视频）', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', fmt: 'gemini', cap: 'video', model: 'veo-generate', models: ['veo-3.0-generate-preview', 'veo-2.0-generate-001'], note: 'Google 官方音画同步电影视频生成' },
  { id: 'sora-video', brand: 'sora', name: 'OpenAI Sora（视频）', baseUrl: 'https://api.openai.com/v1', fmt: 'openai', cap: 'video', model: 'sora-2', models: ['sora-2', 'sora'], note: 'OpenAI 官方 /v1/videos 电影级视频生成' },
  { id: 'minimax-video', brand: 'hailuo', name: '海螺 MiniMax Hailuo（视频）', baseUrl: 'https://api.minimax.cn/v1', fmt: 'openai', cap: 'video', model: 'MiniMax-Hailuo', models: ['MiniMax-Hailuo-02', 'T2V-01-Director'], note: '官方 /v1/video_generation 导演运镜' },
  { id: 'vidu', brand: 'vidu', name: '生数 Vidu（视频）', baseUrl: 'https://api.vidu.cn/ent/v2', fmt: 'openai', cap: 'video', model: 'viduq2-pro', models: ['viduq2-pro', 'vidu2.0'], note: '生数官方多主体锁脸/图生/首尾帧视频' },
  { id: 'wan-video', brand: 'bailian', name: '阿里通义万相 Wan（视频）', baseUrl: 'https://dashscope.aliyuncs.com/api/v1', fmt: 'openai', cap: 'video', model: 'wan-i2v', models: ['wan2.6-i2v', 'wan2.5-t2v'], note: '阿里云百炼官方图生视频 / 文生视频' },
  { id: 'runway', brand: 'runway', name: 'Runway（视频）', baseUrl: 'https://api.dev.runwayml.com/v1', fmt: 'openai', cap: 'video', model: 'gen4_turbo', models: ['gen4_turbo', 'gen3a_turbo'], note: 'Runway 官方图像转视频与视频编辑 API' },
  { id: 'luma', brand: 'luma', name: 'Luma Dream Machine', baseUrl: 'https://api.lumalabs.ai/dream-machine/v1', fmt: 'openai', cap: 'video', model: 'ray-2', models: ['ray-2', 'ray-flash-2'], note: 'Luma 官方关键帧平滑视频生成 API' },
  { id: 'pika', brand: 'pika', name: 'Pika（视频）', baseUrl: 'https://api.pika.art/v1', fmt: 'openai', cap: 'video', model: 'pika-video', models: ['pika-2.2', 'pika-2.0'], note: 'Pika 官方图生视频与创意特效' },
  { id: 'cogvideo', brand: 'cogvideo', name: '智谱清影 CogVideoX（视频）', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', fmt: 'openai', cap: 'video', model: 'cogvideox', models: ['cogvideox-3', 'cogvideox-2'], note: '智谱官方高清图生/文生视频（带音效）' },
  { id: 'hunyuan-video', brand: 'hunyuan', name: '腾讯混元（视频）', baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1', fmt: 'openai', cap: 'video', model: 'hunyuan-video', models: ['hunyuan-video'], note: '腾讯云官方高动态视频生成' },

  // 四、语音配音 & AI 音乐官方接口
  { id: 'minimax-audio', brand: 'minimax', name: 'MiniMax 拟人语音', baseUrl: 'https://api.minimax.cn/v1', fmt: 'openai', cap: 'audio', model: 'speech-02-hd', models: ['speech-02-hd', 'speech-02-turbo'], note: '高拟真情绪配音 /v1/t2a_v2' },
  { id: 'elevenlabs', brand: 'audio', name: 'ElevenLabs 语音克隆', baseUrl: 'https://api.elevenlabs.io/v1', fmt: 'openai', cap: 'audio', model: 'eleven_multilingual_v2', models: ['eleven_multilingual_v2', 'eleven_flash_v2_5'], note: '官方多语言 TTS 与声线克隆' },
  { id: 'fishaudio', brand: 'fishaudio', name: 'Fish Audio 语音克隆', baseUrl: 'https://api.fish.audio/v1', fmt: 'openai', cap: 'audio', model: 'fish-speech', models: ['fish-speech-s1', 'speech-1.6'], note: '极速高自然度中文声线克隆与配音' },
  { id: 'suno', brand: 'suno', name: 'Suno AI 音乐', baseUrl: 'https://api.suno.ai/v1', fmt: 'openai', cap: 'audio', model: 'suno-music', models: ['suno-v4.5', 'suno-v4'], note: '原创背景音乐与人声歌曲生成' },
  { id: 'udio', brand: 'udio', name: 'Udio AI 音乐', baseUrl: 'https://api.udio.com/v1', fmt: 'openai', cap: 'audio', model: 'udio-music', models: ['udio-v1.5'], note: '高保真商业配乐与影视原声生成' },

  // 五、主流模型聚合平台 & 本地推理引擎
  { id: 'siliconflow', brand: 'siliconflow', name: '硅基流动 SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1', fmt: 'openai', cap: 'image', model: 'black-forest-labs/FLUX.1-schnell', models: ['black-forest-labs/FLUX.1-schnell', 'deepseek-ai/DeepSeek-V3'], note: '国内高速 OpenAI 兼容生图/文本/视频聚合' },
  { id: 'openrouter', brand: 'openrouter', name: 'OpenRouter（全模型聚合）', baseUrl: 'https://openrouter.ai/api/v1', fmt: 'openai', cap: 'text', model: 'anthropic/claude-sonnet-4', models: ['anthropic/claude-sonnet-4', 'openai/gpt-5', 'google/gemini-2.5-pro'], note: '一站式聚合全球主流官方大模型' },
  { id: 'modelscope', brand: 'modelscope', name: '魔搭 ModelScope', baseUrl: 'https://api-inference.modelscope.cn/v1', fmt: 'openai', cap: 'text', model: 'Qwen/Qwen3-235B-A22B', note: '阿里魔搭社区开源大模型官方推理接口' },
  { id: 'fal', brand: 'fal', name: 'fal.ai（高速视觉推理）', baseUrl: 'https://fal.run', fmt: 'openai', cap: 'image', model: 'fal-ai/flux-pro/v1.1', note: '全球低延迟 FLUX / Kling / Wan / Veo 托管' },
  { id: 'replicate', brand: 'replicate', name: 'Replicate 开源云推理', baseUrl: 'https://api.replicate.com/v1', fmt: 'openai', cap: 'image', model: 'black-forest-labs/flux-1.1-pro', note: '数千款开源图像/视频模型按次调用' },
  { id: 'groq', brand: 'groq', name: 'Groq 极速推理', baseUrl: 'https://api.groq.com/openai/v1', fmt: 'openai', cap: 'text', model: 'llama-3.3-70b-versatile', note: '超低延迟开源大模型极速推理' },
  { id: 'together', brand: 'together', name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', fmt: 'openai', cap: 'text', model: 'meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8', note: '主流开源大模型与 FLUX 高速托管' },
  { id: 'ollama', brand: 'ollama', name: 'Ollama（本机离线模型）', baseUrl: 'http://127.0.0.1:11434/v1', fmt: 'openai', cap: 'text', model: 'deepseek-r1:latest', note: '本机 11434 端口运行任意已下载本地模型' },
  { id: 'lmstudio', brand: 'lmstudio', name: 'LM Studio（本机桌面推理）', baseUrl: 'http://127.0.0.1:1234/v1', fmt: 'openai', cap: 'text', model: 'local-model', note: '本机 1234 端口 OpenAI 兼容本地推理' },
  { id: 'comfyui', brand: 'comfyui', name: 'ComfyUI（本地 / 远程工作流）', baseUrl: 'http://127.0.0.1:8188', fmt: 'openai', cap: 'image', model: 'comfyui-workflow', note: '支持标准 :8188 与 Comfy Desktop :8000' },
  { id: 'vllm', brand: 'vllm', name: 'vLLM（自部署 GPU 集群）', baseUrl: 'http://127.0.0.1:8000/v1', fmt: 'openai', cap: 'text', model: 'local-vllm', note: '高吞吐自部署 OpenAI 兼容推理服务' },
  { id: 'newapi', brand: 'newapi', name: 'New API / OneAPI 统一网关', baseUrl: 'http://127.0.0.1:3000/v1', fmt: 'openai', cap: 'text', model: 'gpt-4o', note: '接入任意自建 OneAPI / NewAPI 中转分发站' },
  { id: 'antigravity', brand: 'antigravity', name: 'Antigravity 接口 & 35 MCP', baseUrl: 'http://127.0.0.1:8045/v1', fmt: 'openai', cap: 'text', model: 'gemini-2.5-pro', note: '兼容网关 + Zaojing Studio 35 画布 MCP 工具联动' },
];

const MAINSTREAM_QUICK_ENDPOINTS: { name: string; brand: BrandKey; baseUrl: string; defaultModel: string }[] = [
  { name: 'DeepSeek', brand: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat' },
  { name: 'OpenAI', brand: 'openai', baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-5' },
  { name: 'Anthropic Claude', brand: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-sonnet-4-6' },
  { name: 'Google Gemini', brand: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.5-pro' },
  { name: 'Google Nano Banana', brand: 'nanobanana', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', defaultModel: 'nano-banana-3' },
  { name: 'xAI Grok', brand: 'xai', baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-4' },
  { name: '火山方舟（豆包 / 即梦 / Seedance）', brand: 'volcengine', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', defaultModel: 'doubao-pro' },
  { name: '阿里云百炼（通义千问 / 万相）', brand: 'bailian', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-max' },
  { name: '月之暗面 Kimi', brand: 'kimi', baseUrl: 'https://api.moonshot.cn/v1', defaultModel: 'kimi-k2' },
  { name: '智谱 BigModel', brand: 'glm', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', defaultModel: 'glm-4.5' },
  { name: '可灵 Kling', brand: 'kling', baseUrl: 'https://api-beijing.klingai.com/v1', defaultModel: 'kling-video' },
  { name: '海螺 MiniMax', brand: 'minimax', baseUrl: 'https://api.minimax.cn/v1', defaultModel: 'MiniMax-Hailuo' },
  { name: '生数 Vidu', brand: 'vidu', baseUrl: 'https://api.vidu.cn/ent/v2', defaultModel: 'viduq2-pro' },
  { name: '腾讯混元', brand: 'hunyuan', baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1', defaultModel: 'hunyuan-turbos-latest' },
  { name: '阶跃星辰 StepFun', brand: 'stepfun', baseUrl: 'https://api.stepfun.com/v1', defaultModel: 'step-2-16k' },
  { name: '百度千帆（文心）', brand: 'wenxin', baseUrl: 'https://qianfan.baidubce.com/v2', defaultModel: 'ernie-4.5-turbo-128k' },
  { name: '讯飞星火 Spark', brand: 'spark', baseUrl: 'https://spark-api-open.xf-yun.com/v1', defaultModel: '4.0Ultra' },
  { name: '零一万物 Yi', brand: 'yi', baseUrl: 'https://api.lingyiwanwu.com/v1', defaultModel: 'yi-lightning' },
  { name: 'Black Forest Labs FLUX', brand: 'flux', baseUrl: 'https://api.bfl.ai/v1', defaultModel: 'flux-kontext-pro' },
  { name: 'Runway', brand: 'runway', baseUrl: 'https://api.dev.runwayml.com/v1', defaultModel: 'gen4_turbo' },
  { name: 'Luma Dream Machine', brand: 'luma', baseUrl: 'https://api.lumalabs.ai/dream-machine/v1', defaultModel: 'ray-2' },
  { name: '硅基流动 SiliconFlow', brand: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', defaultModel: 'deepseek-ai/DeepSeek-V3' },
  { name: 'OpenRouter', brand: 'openrouter', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'anthropic/claude-sonnet-4' },
  { name: '魔搭 ModelScope', brand: 'modelscope', baseUrl: 'https://api-inference.modelscope.cn/v1', defaultModel: 'Qwen/Qwen3-235B-A22B' },
  { name: 'fal.ai', brand: 'fal', baseUrl: 'https://fal.run', defaultModel: 'fal-ai/flux-pro/v1.1' },
  { name: 'Mistral AI', brand: 'mistral', baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-large-latest' },
  { name: 'Groq', brand: 'groq', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
  { name: '本机 Ollama (:11434)', brand: 'ollama', baseUrl: 'http://127.0.0.1:11434/v1', defaultModel: 'deepseek-r1:latest' },
  { name: '本机 LM Studio (:1234)', brand: 'lmstudio', baseUrl: 'http://127.0.0.1:1234/v1', defaultModel: 'local-model' },
  { name: '本机 ComfyUI (:8188)', brand: 'comfyui', baseUrl: 'http://127.0.0.1:8188', defaultModel: 'comfyui-workflow' },
  { name: '本机 vLLM (:8000)', brand: 'vllm', baseUrl: 'http://127.0.0.1:8000/v1', defaultModel: 'local-vllm' },
  { name: 'New API / OneAPI 中转', brand: 'newapi', baseUrl: 'http://127.0.0.1:3000/v1', defaultModel: 'gpt-4o' },
];

const TABS = ['Muse 账号', '扩展接口', '全部连接器', '渠道', '偏好设置', '提示词来源', '本地存储'] as const;
const POOL_KEY = RUNTIME.channel?.apiKey || 'potato-pool-local-key';

export default function Config() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Muse 账号');
  const ai = useAiConfig();
  const sources = usePromptSources();
  const { theme, toggle } = useTheme();
  const { locale, setLocale } = useLocale();
  const [form, setForm] = useState({ name: '', baseUrl: '', apiKey: '', apiFormat: 'openai' as any, model: '', capability: 'image' as any });
  const [modelOptions, setModelOptions] = useState<string[]>(['nano-banana-3', 'nano-banana-pro', 'gpt-image-1', 'doubao-seedream-5-5', 'doubao-seedance-2-5', 'deepseek-chat', 'gpt-5', 'claude-sonnet-4-6', 'gemini-2.5-pro']);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [note, setNote] = useState('');
  const [storage, setStorage] = useState<any>(null);

  // Muse 账号池与网络代理状态（支持最多 50 个账号）
  const [museStatus, setMuseStatus] = useState<any>(null);
  const [museCap, setMuseCap] = useState<any>(null);
  const [museLabel, setMuseLabel] = useState('muse-1');
  const [bulkCount, setBulkCount] = useState(5);
  const [cookieInput, setCookieInput] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [viewerInput, setViewerInput] = useState('');
  const [museMsg, setMuseMsg] = useState('');
  const [proxyUrl, setProxyUrl] = useState('');
  const [cnPolicy, setCnPolicy] = useState('warn');
  const [vpnPorts, setVpnPorts] = useState<any[]>([]);
  const [egressInfo, setEgressInfo] = useState<any>(null);
  const [protocolSessions, setProtocolSessions] = useState<any>(null);

  // 扩展接口：ComfyUI / Tela / Gemini(客户端+登录+API) / 反重力 / DeepSeek Harness / ChatGPT
  const [ext, setExt] = useState<any>({
    comfyui: { url: 'http://127.0.0.1:8000', apiKey: '', workflow: 'default', enabled: true },
    tela: { baseUrl: 'https://telawiki.com/api', apiKey: '', model: 'tela-video', capability: 'video', enabled: true },
    gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: '', model: 'gemini-2.5-flash-image', profileDir: './data/gemini-chrome-profile', enabled: true },
    antigravity: { baseUrl: 'http://127.0.0.1:8045/v1', apiKey: '', model: 'gemini-2.5-pro', mcpToolsUrl: 'http://127.0.0.1:3100/agent-api/api/tools?token=potato-agent-local-token', enabled: true },
    deepseek_harness: { harnessUrl: 'http://127.0.0.1:9230', baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', enabled: true },
    chatgpt: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-5', imageModel: 'gpt-image-1', videoModel: 'sora-2', profileDir: './data/chatgpt-chrome-profile', enabled: true },
  });
  const [geminiProfileExists, setGeminiProfileExists] = useState(false);
  const [chatgptProfileExists, setChatgptProfileExists] = useState(false);
  const [detectedApps, setDetectedApps] = useState<any>({});
  const [extStatus, setExtStatus] = useState<Record<string, string>>({});

  // 全量连接器状态
  const [agentTools, setAgentTools] = useState<any[]>([]);
  const [pubPlatforms, setPubPlatforms] = useState<any[]>([]);
  const [voiceInfo, setVoiceInfo] = useState<any>(null);
  const [allServices, setAllServices] = useState<any[]>([]);
  const [webdav, setWebdav] = useState(() => {
    try { return JSON.parse(localStorage.getItem('potato:webdav') || '{"url":"","user":"","pass":""}'); }
    catch { return { url: '', user: '', pass: '' }; }
  });

  const poolHeaders = { Authorization: `Bearer ${POOL_KEY}`, 'Content-Type': 'application/json' };

  // 万能任意模型自动探测与配置（支持市面上全部主流模型 + 任意自定义中转/本地引擎）
  const [anyName, setAnyName] = useState('DeepSeek');
  const [anyBaseUrl, setAnyBaseUrl] = useState('https://api.deepseek.com/v1');
  const [anyApiKey, setAnyApiKey] = useState('');
  const [anyDefaultModel, setAnyDefaultModel] = useState('deepseek-chat');
  const [anyBusy, setAnyBusy] = useState(false);
  const [anyMsg, setAnyMsg] = useState('');
  const [customChannels, setCustomChannels] = useState<any[]>([]);

  const loadCustomChannels = async () => {
    try {
      const r = await fetch('/api/potato/models/custom-channels').then((x) => x.json());
      if (Array.isArray(r?.channels)) setCustomChannels(r.channels);
    } catch { /* ignore */ }
  };

  const runAutoDiscover = async () => {
    if (!anyBaseUrl.trim()) { setAnyMsg('请先选择主流模型或输入 API 地址'); return; }
    setAnyBusy(true);
    setAnyMsg('正在自动探测该接口的对话 / 生图 / 视频 / 语音模型并同步至全站与画布…');
    try {
      const r = await fetch('/api/potato/models/auto-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: anyName.trim(),
          baseUrl: anyBaseUrl.trim(),
          apiKey: anyApiKey.trim(),
          defaultModel: anyDefaultModel.trim(),
        }),
      }).then((x) => x.json());
      if (!r?.ok || !r?.channel) throw new Error(r?.message || '自动探测失败');
      setCustomChannels(r.channels || [r.channel]);
      const ch = r.channel;
      const g = ch.grouped || {};
      const mappedModels = [
        ...(g.text || []).map((name: string) => ({ name, capability: 'text' as const })),
        ...(g.image || []).map((name: string) => ({ name, capability: 'image' as const })),
        ...(g.video || []).map((name: string) => ({ name, capability: 'video' as const })),
        ...(g.audio || []).map((name: string) => ({ name, capability: 'audio' as const })),
      ];
      if (!mappedModels.length) mappedModels.push({ name: ch.defaultModel || 'default-model', capability: 'text' as const });
      ai.update({
        channels: [
          { id: ch.id, name: ch.name, baseUrl: ch.baseUrl, apiKey: ch.apiKey || '', apiFormat: 'openai', models: mappedModels },
          ...(ai.channels || []).filter((x) => x.id !== ch.id),
        ],
      });
      setAnyMsg(`✓ ${r.message}（已立即可用于对话总控、画布生图与视频模型选择器）`);
    } catch (e: any) {
      setAnyMsg(`自动探测提示：${e?.message || e}`);
    } finally {
      setAnyBusy(false);
    }
  };

  const deleteCustomChannel = async (id: string) => {
    try {
      const r = await fetch(`/api/potato/models/custom-channels?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).then((x) => x.json());
      if (Array.isArray(r?.channels)) setCustomChannels(r.channels);
      ai.update({ channels: (ai.channels || []).filter((x) => x.id !== id) });
    } catch { /* ignore */ }
  };

  const loadMuse = async () => {
    try {
      const [live, net, proto] = await Promise.all([
        fetch('/pool-api/admin/accounts').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/potato/pool-network').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/protocol-api/api/records').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (live?.accounts?.length) {
        setMuseStatus({ accounts: live.accounts, source: 'MusePool :18610（实时）' });
        setMuseCap({ total: live.accounts.length, cap: 50 });
      }
      if (net?.network) {
        setProxyUrl(net.network.proxy_url || '');
        setCnPolicy(net.network.cn_policy || 'warn');
      }
      if (proto) setProtocolSessions(proto);
    } catch { /* ignore */ }
  };

  const loadConnectors = async () => {
    try {
      const [tools, plats, voice, svcs, extRes] = await Promise.all([
        canvasApi.tools().catch(() => ({ tools: [] })),
        publishApi.platforms().catch(() => ({ platforms: [] })),
        voiceApi.status().catch(() => null),
        fetch('/api/potato/services').then((r) => r.json()).catch(() => ({ services: [] })),
        fetch('/api/potato/connectors').then((r) => r.json()).catch(() => null),
      ]);
      setAgentTools(tools?.tools || []);
      setPubPlatforms(plats?.platforms || []);
      setVoiceInfo(voice);
      setAllServices(svcs?.services || []);
      if (extRes?.connectors) {
        setExt((prev: any) => ({ ...prev, ...extRes.connectors }));
        setGeminiProfileExists(!!extRes.geminiProfileExists);
        setChatgptProfileExists(!!extRes.chatgptProfileExists);
        if (extRes.detected) setDetectedApps(extRes.detected);
      }
    } catch { /* ignore */ }
  };

  useEffect(() => {
    loadMuse();
    loadConnectors();
    loadCustomChannels();
  }, []);

  const loginMuseBrowser = async () => {
    setMuseMsg('正在拉起本机 Chrome 登录 muse.ai，请在弹出的浏览器窗口中完成登录...');
    try {
      const r = await fetch(`/pool-api/v1/accounts/login?label=${encodeURIComponent(museLabel || 'muse-1')}`, {
        method: 'POST',
        headers: poolHeaders,
      }).then((x) => x.json());
      setMuseMsg(r.ok ? `登录成功：${JSON.stringify(r)}` : `提示：${r.detail || r.error || JSON.stringify(r)}`);
      await loadMuse();
    } catch (e: any) {
      setMuseMsg(`发起登录失败：${e.message}`);
    }
  };

  const parseCookieStr = (raw: string) => {
    const t = raw.trim();
    if (t.startsWith('{') || t.startsWith('[')) return JSON.parse(t);
    const out: Record<string, string> = {};
    for (const pair of t.split(';')) {
      const idx = pair.indexOf('=');
      if (idx > 0) out[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
    }
    return out;
  };

  const importMuseCookie = async () => {
    setMuseMsg('');
    try {
      const raw = cookieInput.trim();
      if (!raw) return setMuseMsg('请先粘贴 Cookie JSON 或 name=value; 字符串');
      const cookies = parseCookieStr(raw);
      const r = await fetch('/pool-api/v1/accounts/import', {
        method: 'POST',
        headers: poolHeaders,
        body: JSON.stringify({ label: museLabel || 'muse-imported', cookies, viewer_id: viewerInput.trim() }),
      }).then((x) => x.json());
      setMuseMsg(r.ok ? `已导入 Muse 账号：${museLabel}` : `导入返回：${JSON.stringify(r)}`);
      setCookieInput('');
      await loadMuse();
    } catch (e: any) {
      setMuseMsg(`Cookie 解析/导入失败：${e.message}`);
    }
  };

  const bulkImportMuse = async () => {
    setMuseMsg('');
    try {
      const raw = bulkInput.trim();
      if (!raw) return setMuseMsg('请先粘贴批量账号（支持 JSON 数组，或每行一个：标签|Cookie）');
      let items: any[] = [];
      if (raw.startsWith('[')) {
        items = JSON.parse(raw);
      } else {
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        items = lines.map((line, i) => {
          const bar = line.indexOf('|');
          if (bar > 0) {
            return { label: line.slice(0, bar).trim(), cookies: parseCookieStr(line.slice(bar + 1)) };
          }
          return { label: `muse-batch-${i + 1}`, cookies: parseCookieStr(line) };
        });
      }
      if (items.length > 50) items = items.slice(0, 50);
      const r = await fetch('/pool-api/v1/accounts/bulk-import', {
        method: 'POST',
        headers: poolHeaders,
        body: JSON.stringify({ items }),
      }).then((x) => x.json());
      setMuseMsg(r.ok ? `批量导入完成：新增 ${r.added || 0} 个、刷新 ${r.updated || 0} 个、失败 ${r.failed || 0} 个` : `批量导入失败：${JSON.stringify(r)}`);
      if (r.ok) setBulkInput('');
      await loadMuse();
    } catch (e: any) {
      setMuseMsg(`批量导入解析失败：${e.message}`);
    }
  };

  const bulkLoginMuse = async () => {
    const n = Math.min(50, Math.max(1, Number(bulkCount) || 1));
    const base = museAccounts.length;
    const labels = Array.from({ length: n }, (_, i) => `muse-${base + i + 1}`).join(',');
    setMuseMsg(`正在串行拉起 ${n} 个 Chrome 窗口依次登录 Muse（最多支持 50 个，防止 Cookie 串味）...`);
    try {
      const r = await fetch(`/pool-api/v1/accounts/bulk-login?labels=${encodeURIComponent(labels)}`, {
        method: 'POST',
        headers: poolHeaders,
      }).then((x) => x.json());
      setMuseMsg(r.ok ? `批量登录结束：新增 ${r.added || 0}、失败 ${r.failed || 0}` : `返回：${JSON.stringify(r)}`);
      await loadMuse();
    } catch (e: any) {
      setMuseMsg(`批量登录失败：${e.message}`);
    }
  };

  const deleteMuseAccount = async (id: string) => {
    await fetch(`/pool-api/v1/accounts/${encodeURIComponent(id)}`, { method: 'DELETE', headers: poolHeaders });
    setMuseMsg(`已删除账号 ${id}`);
    await loadMuse();
  };

  const checkMuseAll = async () => {
    setMuseMsg('正在全量体检 Muse 账号会话...');
    try {
      const r = await fetch('/pool-api/api/muse/check', { method: 'POST', headers: poolHeaders }).then((x) => x.json());
      setMuseMsg(`体检完成：${JSON.stringify(r).slice(0, 260)}`);
      await loadMuse();
    } catch (e: any) {
      setMuseMsg(`体检失败：${e.message}`);
    }
  };

  const saveProxy = async () => {
    const r = await fetch('/api/potato/pool-network', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proxy_url: proxyUrl, cn_policy: cnPolicy }),
    }).then((x) => x.json());
    setMuseMsg(r.ok ? '代理与地区策略已保存（pool 与 protocol 共用）' : '保存失败');
    try {
      const eg = await fetch('/pool-api/api/netcheck/proxy', { headers: poolHeaders }).then((x) => x.json());
      setEgressInfo(eg);
    } catch { /* ignore */ }
  };

  const saveExt = async (kind: 'comfyui' | 'tela' | 'gemini' | 'antigravity' | 'deepseek_harness' | 'chatgpt', syncChannel = false) => {
    const r = await fetch('/api/potato/connectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [kind]: ext[kind] }),
    }).then((x) => x.json());
    if (syncChannel) {
      const c = ext[kind];
      const names: Record<string, string> = {
        comfyui: 'ComfyUI',
        tela: 'Tela 接口',
        gemini: 'Google Gemini API',
        antigravity: '反重力 Antigravity',
        deepseek_harness: 'DeepSeek (Harness / API)',
        chatgpt: 'ChatGPT / OpenAI',
      };
      const models: any[] = kind === 'chatgpt'
        ? [
            { name: c.model || 'gpt-5', capability: 'text' },
            { name: c.imageModel || 'gpt-image-2', capability: 'image' },
            { name: c.videoModel || 'sora-2', capability: 'video' },
          ]
        : [{ name: c.model || 'default', capability: (c.capability || (kind === 'comfyui' ? 'image' : kind === 'gemini' ? 'image' : 'text')) as any }];
      ai.addChannel({
        id: `ext-${kind}-${Date.now().toString(36)}`,
        name: names[kind] || kind,
        baseUrl: c.baseUrl || c.url,
        apiKey: c.apiKey || '',
        apiFormat: kind === 'gemini' ? 'gemini' : 'openai',
        models,
      });
    }
    setExtStatus((s) => ({ ...s, [kind]: r.ok ? (syncChannel ? '✓ 已保存并同步到 Zaojing Studio 渠道列表' : '✓ 已保存配置') : '保存失败' }));
  };

  const testExt = async (kind: 'comfyui' | 'tela' | 'gemini' | 'antigravity' | 'deepseek_harness' | 'chatgpt') => {
    setExtStatus((s) => ({ ...s, [kind]: '正在经代理/本地探测接口连通性...' }));
    const r = await fetch('/api/potato/connectors/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, ...ext[kind] }),
    }).then((x) => x.json());
    if (kind === 'comfyui' && r.activeUrl) {
      setExt((prev: any) => ({ ...prev, comfyui: { ...prev.comfyui, url: r.activeUrl } }));
    }
    setExtStatus((s) => ({ ...s, [kind]: r.message || (r.ok ? '已连通' : '未连通') }));
  };

  const launchLocalApp = async (app: 'comfyui' | 'deepseek_harness' | 'gemini' | 'antigravity' | 'chatgpt') => {
    setExtStatus((s) => ({ ...s, [app]: '正在启动本机客户端...' }));
    const r = await fetch('/api/potato/connectors/app-launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app }),
    }).then((x) => x.json());
    setExtStatus((s) => ({ ...s, [app]: r.message || (r.ok ? '已启动' : '启动失败') }));
  };

  const launchGeminiLogin = async (target: 'gemini' | 'aistudio' | 'chatgpt') => {
    const key = target === 'chatgpt' ? 'chatgpt' : 'gemini';
    setExtStatus((s) => ({ ...s, [key]: '正在拉起本机独立 Chrome（自动挂代理）...' }));
    const r = await fetch('/api/potato/connectors/gemini-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    }).then((x) => x.json());
    setExtStatus((s) => ({ ...s, [key]: r.message || '已打开 Chrome' }));
    if (r.ok) {
      if (target === 'chatgpt') setChatgptProfileExists(true);
      else setGeminiProfileExists(true);
    }
  };

  const addChannel = () => {
    if (!form.baseUrl || !form.model) return setNote('至少填接口地址和模型名');
    ai.addChannel({
      id: `ch-${Date.now().toString(36)}`,
      name: form.name || form.baseUrl,
      baseUrl: form.baseUrl,
      apiKey: form.apiKey,
      apiFormat: form.apiFormat,
      models: [{ name: form.model, capability: form.capability }],
    });
    setNote('已保存到 Potato 本地渠道列表');
  };

  const exportConfig = () => {
    const blob = new Blob([JSON.stringify({ channels: ai.channels, defaults: { imageModel: ai.imageModel, videoModel: ai.videoModel, textModel: ai.textModel } }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'potato-config.json';
    a.click();
  };

  const museAccounts: any[] = museStatus?.accounts || [];

  return (
    <main className="page">
      <h1 className="page-title">Zaojing Studio · 模型与连接器配置</h1>
      <p className="page-sub">统一管理市面 {PRESETS.length} 个主流大模型官方接口、Muse 账号池、9 大发布平台连接器、35 MCP 画布工具与本地推理引擎。</p>

      <div className="row" style={{ marginBottom: 14 }}>
        {TABS.map((t) => (
          <button key={t} className={'btn' + (tab === t ? ' primary' : ' ghost')} onClick={() => setTab(t)}>{t}</button>
        ))}
        <div className="spacer" style={{ flex: 1 }} />
        <button className="btn" onClick={exportConfig}>导出配置</button>
      </div>

      {/* ---------------- Tab 1: Muse 账号池（实时同步本机老/新双接口、豆包5账号、代理自动扫描、任务与协议记录） ---------------- */}
      {tab === 'Muse 账号' && <MusePoolPanel />}

      {/* ---------------- Tab 2: 扩展接口（万能主流模型自动探测 + 6 大本地/云端扩展接口） ---------------- */}
      {tab === '扩展接口' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>接入市面主流大模型（API 地址 + Key 一键探测并自动配置）</h3>
                <p className="small muted" style={{ margin: '4px 0 0' }}>
                  点选下方任意主流厂商自动填好官方地址（或粘贴任意自定义中转/本地 Ollama/OneAPI 地址），输入 Key 后自动扫描并分类注入「对话总控 / 画布生图 / 画布视频 / 配音」全站下拉。
                </p>
              </div>
              <span className="tag ok">已接入 {customChannels.length} 个自定义接口</span>
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {MAINSTREAM_QUICK_ENDPOINTS.map((ep) => (
                <button
                  key={ep.name}
                  type="button"
                  className="btn"
                  style={{
                    padding: '4px 9px',
                    fontSize: 11.5,
                    borderColor: anyBaseUrl === ep.baseUrl ? 'var(--fg)' : undefined,
                    background: anyBaseUrl === ep.baseUrl ? 'var(--sidebar-active)' : undefined,
                  }}
                  onClick={() => { setAnyName(ep.name); setAnyBaseUrl(ep.baseUrl); setAnyDefaultModel(ep.defaultModel); setAnyMsg(''); }}
                >
                  <BrandIcon brand={ep.brand as any} size={13} />
                  <span>{ep.name}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.6fr 1.2fr 1fr auto', gap: 8, alignItems: 'end' }}>
              <div>
                <label className="label">渠道名称</label>
                <input className="input" value={anyName} onChange={(e) => setAnyName(e.target.value)} placeholder="如 DeepSeek / SiliconFlow" />
              </div>
              <div>
                <label className="label">API 地址（自动兼容 /v1）</label>
                <input className="input mono" value={anyBaseUrl} onChange={(e) => setAnyBaseUrl(e.target.value)} placeholder="https://api.deepseek.com/v1" />
              </div>
              <div>
                <label className="label">API Key（本地模型可留空）</label>
                <input className="input" type="password" value={anyApiKey} onChange={(e) => setAnyApiKey(e.target.value)} placeholder="sk-..." />
              </div>
              <div>
                <label className="label">默认模型 ID（留空自动扫描）</label>
                <input className="input mono" value={anyDefaultModel} onChange={(e) => setAnyDefaultModel(e.target.value)} placeholder="deepseek-chat" />
              </div>
              <button type="button" className="btn primary" disabled={anyBusy} onClick={runAutoDiscover} style={{ height: 36, whiteSpace: 'nowrap' }}>
                {anyBusy ? '探测中…' : '一键探测并自动配置'}
              </button>
            </div>
            {anyMsg && <p className="small" style={{ marginTop: 8, color: 'var(--fg-2)' }}>{anyMsg}</p>}
            {customChannels.length > 0 && (
              <div className="row" style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
                {customChannels.map((ch) => (
                  <div key={ch.id} className="row" style={{ gap: 6, padding: '5px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--card-2)', fontSize: 12 }}>
                    <BrandIcon brand={guessBrand(`${ch.name} ${ch.baseUrl} ${ch.defaultModel}`)} size={14} />
                    <strong>{ch.name}</strong>
                    <span className="mono muted">{ch.defaultModel}</span>
                    <span className="tag ok" style={{ fontSize: 10.5 }}>{(ch.models || []).length} 模型</span>
                    <button type="button" className="btn ghost" style={{ padding: '1px 6px', fontSize: 11 }} onClick={() => deleteCustomChannel(ch.id)}>移除</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid two">
          {/* 1. ComfyUI */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="comfyui" size={22} />
                <h3 style={{ margin: 0 }}>1. ComfyUI 连接器（本地桌面 / 远程工作流）</h3>
              </div>
              <span className={`tag ${detectedApps.comfyRunningPort ? 'ok' : ''}`}>
                {detectedApps.comfyRunningPort ? `运行中 :${detectedApps.comfyRunningPort}` : detectedApps.comfyDesktopPath ? '已装桌面端' : '生图 / 视频'}
              </span>
            </div>
            <label className="label">ComfyUI 服务地址（Comfy Desktop 默认 :8000，标准版 :8188）</label>
            <input className="input mono" value={ext.comfyui.url} onChange={(e) => setExt({ ...ext, comfyui: { ...ext.comfyui, url: e.target.value } })} placeholder="http://127.0.0.1:8000" />
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">可选鉴权 Key / Token</label>
                <input className="input" type="password" value={ext.comfyui.apiKey} onChange={(e) => setExt({ ...ext, comfyui: { ...ext.comfyui, apiKey: e.target.value } })} placeholder="本地留空即可" />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认工作流名</label>
                <input className="input" value={ext.comfyui.workflow} onChange={(e) => setExt({ ...ext, comfyui: { ...ext.comfyui, workflow: e.target.value } })} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => saveExt('comfyui', true)}>保存并加入渠道</button>
              <button className="btn" onClick={() => testExt('comfyui')}>测通 &amp; 读模型列表</button>
              <button className="btn" onClick={() => launchLocalApp('comfyui')}>一键启动 ComfyUI Desktop</button>
              {detectedApps.comfyRunningPort ? (
                <a className="btn ghost" href={`http://127.0.0.1:${detectedApps.comfyRunningPort}`} target="_blank" rel="noreferrer">打开 WebUI</a>
              ) : null}
            </div>
            {extStatus.comfyui && <p className="small" style={{ marginTop: 8, color: 'var(--accent-2)' }}>{extStatus.comfyui}</p>}
          </section>

          {/* 2. Tela / 自定义兼容网关 */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="newapi" size={22} />
                <h3 style={{ margin: 0 }}>2. New API / OneAPI &amp; 兼容中转网关</h3>
              </div>
              <span className="tag">自动挂代理测试</span>
            </div>
            <label className="label">接口地址（支持 Tela 官方 / 88API / OneAPI / 本机免费池）</label>
            <input className="input mono" value={ext.tela.baseUrl} onChange={(e) => setExt({ ...ext, tela: { ...ext.tela, baseUrl: e.target.value } })} placeholder="https://telawiki.com/api" />
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">API Key</label>
                <input className="input" type="password" value={ext.tela.apiKey} onChange={(e) => setExt({ ...ext, tela: { ...ext.tela, apiKey: e.target.value } })} placeholder="填入 Key，或点下方改用本机免 Key 池" />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认模型</label>
                <input className="input" value={ext.tela.model} onChange={(e) => setExt({ ...ext, tela: { ...ext.tela, model: e.target.value } })} />
              </div>
              <div style={{ width: 96 }}>
                <label className="label">能力</label>
                <select className="select" value={ext.tela.capability} onChange={(e) => setExt({ ...ext, tela: { ...ext.tela, capability: e.target.value } })}>
                  {['video', 'image', 'text', 'audio'].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => saveExt('tela', true)}>保存并加入渠道</button>
              <button className="btn" onClick={() => testExt('tela')}>测试连通</button>
              <button
                className="btn ghost"
                onClick={() => setExt((p: any) => ({ ...p, tela: { ...p.tela, baseUrl: 'http://127.0.0.1:3100/pool-api/v1', model: 'muse-video', apiKey: 'potato-pool-local-key' } }))}
              >
                改用本机免 Key 聚合池
              </button>
            </div>
            {extStatus.tela && <p className="small" style={{ marginTop: 8, color: 'var(--accent-2)' }}>{extStatus.tela}</p>}
          </section>

          {/* 3. Google Gemini */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="gemini" size={22} />
                <h3 style={{ margin: 0 }}>3. Google Gemini（客户端 + 浏览器登录 + API）</h3>
              </div>
              <span className={`tag ${geminiProfileExists ? 'ok' : ''}`}>{geminiProfileExists ? '已建独立档案' : '未登录'}</span>
            </div>
            <p className="small muted">支持 Nano Banana Pro 生图、Veo 3.1 视频与 Gemini 2.5 Pro；自动复用 Clash 代理，登录态持久化保存。</p>
            <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => launchGeminiLogin('gemini')}>打开 Chrome 登录 Gemini</button>
              <button className="btn" onClick={() => launchGeminiLogin('aistudio')}>打开 AI Studio 取 API Key</button>
              {detectedApps.geminiAppPath && <button className="btn ghost" onClick={() => launchLocalApp('gemini')}>启动 Gemini 客户端</button>}
            </div>
            <hr className="sep" />
            <div className="row">
              <div style={{ flex: 1 }}>
                <label className="label">Gemini API Key（可选）</label>
                <input className="input" type="password" value={ext.gemini.apiKey} onChange={(e) => setExt({ ...ext, gemini: { ...ext.gemini, apiKey: e.target.value } })} placeholder="AIza..." />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认模型</label>
                <input className="input" value={ext.gemini.model} onChange={(e) => setExt({ ...ext, gemini: { ...ext.gemini, model: e.target.value } })} placeholder="gemini-2.5-flash-image" />
              </div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary" onClick={() => saveExt('gemini', true)}>保存 API 并加入渠道</button>
              <button className="btn" onClick={() => testExt('gemini')}>测试 Gemini API</button>
            </div>
            {extStatus.gemini && <p className="small" style={{ marginTop: 8, color: 'var(--accent-2)' }}>{extStatus.gemini}</p>}
          </section>

          {/* 4. 反重力 Antigravity */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="antigravity" size={22} />
                <h3 style={{ margin: 0 }}>4. Antigravity 与 35 MCP 画布联动</h3>
              </div>
              <span className="tag ok">35 画布工具在线</span>
            </div>
            <label className="label">反重力兼容接口地址（OpenAI 兼容网关 / 中转地址）</label>
            <input className="input mono" value={ext.antigravity.baseUrl} onChange={(e) => setExt({ ...ext, antigravity: { ...ext.antigravity, baseUrl: e.target.value } })} placeholder="http://127.0.0.1:8045/v1" />
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">API Key / Token</label>
                <input className="input" type="password" value={ext.antigravity.apiKey} onChange={(e) => setExt({ ...ext, antigravity: { ...ext.antigravity, apiKey: e.target.value } })} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认模型</label>
                <input className="input" value={ext.antigravity.model} onChange={(e) => setExt({ ...ext, antigravity: { ...ext.antigravity, model: e.target.value } })} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => saveExt('antigravity', true)}>保存并加入渠道</button>
              <button className="btn" onClick={() => testExt('antigravity')}>测试 MCP &amp; 接口连通</button>
              {detectedApps.antigravityAppPath && <button className="btn ghost" onClick={() => launchLocalApp('antigravity')}>启动 Antigravity</button>}
              <button
                className="btn ghost"
                onClick={() => {
                  const snippet = JSON.stringify({
                    mcpServers: {
                      'potato-canvas': {
                        url: 'http://127.0.0.1:27371/internal/codex-canvas-mcp/',
                        headers: { Authorization: 'Bearer potato-agent-local-token' },
                      },
                    },
                  }, null, 2);
                  navigator.clipboard?.writeText(snippet).catch(() => {});
                  setExtStatus((s) => ({ ...s, antigravity: '✓ 已复制反重力 MCP 联动配置到剪贴板！' }));
                }}
              >
                复制 MCP 配置
              </button>
            </div>
            <p className="small muted mono" style={{ marginTop: 8 }}>Potato MCP 工具接口：{ext.antigravity.mcpToolsUrl}</p>
            {extStatus.antigravity && <p className="small" style={{ marginTop: 6, color: 'var(--accent-2)' }}>{extStatus.antigravity}</p>}
          </section>

          {/* 5. DeepSeek Harness & DeepSeek 官方 API */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="deepseek" size={22} />
                <h3 style={{ margin: 0 }}>5. DeepSeek Harness &amp; 官方 API 接口</h3>
              </div>
              <span className={`tag ${detectedApps.deepseekHarnessRunning ? 'ok' : ''}`}>
                {detectedApps.deepseekHarnessRunning ? '● Harness :9230 运行中' : '国内直连免代理'}
              </span>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">DeepSeek Harness 本地端点</label>
                <input className="input mono" value={ext.deepseek_harness?.harnessUrl || 'http://127.0.0.1:9230'} onChange={(e) => setExt({ ...ext, deepseek_harness: { ...ext.deepseek_harness, harnessUrl: e.target.value } })} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">DeepSeek 官方 API 地址</label>
                <input className="input mono" value={ext.deepseek_harness?.baseUrl || 'https://api.deepseek.com/v1'} onChange={(e) => setExt({ ...ext, deepseek_harness: { ...ext.deepseek_harness, baseUrl: e.target.value } })} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">DeepSeek API Key（sk-...）</label>
                <input className="input" type="password" value={ext.deepseek_harness?.apiKey || ''} onChange={(e) => setExt({ ...ext, deepseek_harness: { ...ext.deepseek_harness, apiKey: e.target.value } })} placeholder="sk-..." />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认模型</label>
                <select className="select" value={ext.deepseek_harness?.model || 'deepseek-chat'} onChange={(e) => setExt({ ...ext, deepseek_harness: { ...ext.deepseek_harness, model: e.target.value } })}>
                  <option value="deepseek-chat">deepseek-chat (V3)</option>
                  <option value="deepseek-reasoner">deepseek-reasoner (R1)</option>
                </select>
              </div>
            </div>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => saveExt('deepseek_harness', true)}>保存并加入渠道</button>
              <button className="btn" onClick={() => testExt('deepseek_harness')}>测试 Harness &amp; API</button>
              <button className="btn ghost" onClick={() => launchLocalApp('deepseek_harness')}>唤起 DeepSeek Harness</button>
            </div>
            {extStatus.deepseek_harness && <p className="small" style={{ marginTop: 8, color: 'var(--accent-2)' }}>{extStatus.deepseek_harness}</p>}
          </section>

          {/* 6. ChatGPT / OpenAI Codex 接口 */}
          <section className="card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <BrandIcon brand="openai" size={22} />
                <h3 style={{ margin: 0 }}>6. ChatGPT / OpenAI Codex 接口（生图/Sora/对话）</h3>
              </div>
              <span className={`tag ${chatgptProfileExists ? 'ok' : ''}`}>{chatgptProfileExists ? '已建网页档案' : 'GPT-5 · Sora 2'}</span>
            </div>
            <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => launchGeminiLogin('chatgpt')}>打开 Chrome 登录 ChatGPT</button>
              <button className="btn" onClick={() => launchLocalApp('chatgpt')}>启动本机 ChatGPT / Codex</button>
            </div>
            <hr className="sep" />
            <label className="label">OpenAI / ChatGPT 官方或中转接口地址</label>
            <input className="input mono" value={ext.chatgpt?.baseUrl || 'https://api.openai.com/v1'} onChange={(e) => setExt({ ...ext, chatgpt: { ...ext.chatgpt, baseUrl: e.target.value } })} placeholder="https://api.openai.com/v1" />
            <div className="row" style={{ marginTop: 8 }}>
              <div style={{ flex: 1 }}>
                <label className="label">OpenAI API Key（sk-...）</label>
                <input className="input" type="password" value={ext.chatgpt?.apiKey || ''} onChange={(e) => setExt({ ...ext, chatgpt: { ...ext.chatgpt, apiKey: e.target.value } })} placeholder="sk-..." />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label">默认对话模型</label>
                <input className="input" value={ext.chatgpt?.model || 'gpt-5'} onChange={(e) => setExt({ ...ext, chatgpt: { ...ext.chatgpt, model: e.target.value } })} />
              </div>
            </div>
            <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={() => saveExt('chatgpt', true)}>保存（同步 GPT/Image/Sora）</button>
              <button className="btn" onClick={() => testExt('chatgpt')}>测试 ChatGPT API</button>
            </div>
            {extStatus.chatgpt && <p className="small" style={{ marginTop: 8, color: 'var(--accent-2)' }}>{extStatus.chatgpt}</p>}
          </section>
          </div>
        </div>
      )}

      {/* ---------------- Tab 3: 全部连接器总览 ---------------- */}
      {tab === '全部连接器' && (
        <>
          <div className="grid two" style={{ marginBottom: 14 }}>
            <section className="card">
              <h3>A. 本地引擎与集成连接器（{allServices.filter((s) => s.ok).length}/{allServices.length} 在线）</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                {allServices.map((s) => (
                  <div key={s.name} className="small">
                    <i className={`dot ${s.ok ? 'ok' : 'err'}`} />
                    {s.name}
                  </div>
                ))}
              </div>
              <button className="btn" style={{ marginTop: 12 }} onClick={loadConnectors}>刷新连接器体检</button>
            </section>

            <section className="card">
              <h3>B. Agent / MCP 连接器（{agentTools.length} 个画布工具）&amp; 本地配音</h3>
              <p className="small">
                <b>Agent 网关：</b><span className="mono">http://127.0.0.1:27371</span>（Codex / Claude / MCP 三合一，内置 4 个漫剧技能）
              </p>
              <p className="small">
                <b>本地配音 TTS：</b>{voiceInfo?.ok ? <span className="tag ok">edge-tts 已就绪（{voiceInfo.voices?.length || 0} 音色）</span> : <span className="tag err">未连接</span>}
              </p>
              <p className="small">
                <b>发布平台连接器（{pubPlatforms.length} 个）：</b>
                {pubPlatforms.map((p: any) => p.name || p.id).join(' / ') || '抖音 / 小红书 / 视频号 / B站 / 快手 / 今日头条 / TikTok / YouTube / X'}
              </p>
              <div style={{ maxHeight: 110, overflow: 'auto', marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {agentTools.map((t: any) => (
                  <span key={t.name} className="tag mono">{t.name}</span>
                ))}
              </div>
            </section>
          </div>

          <section className="card" style={{ marginBottom: 14 }}>
            <h3>C. {PRESETS.length} 个主流大模型官方连接器（点击卡片直接预填到「渠道」配置）</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10, marginTop: 10 }}>
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  className="card"
                  style={{ textAlign: 'left', cursor: 'pointer', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}
                  onClick={() => {
                    setForm({ name: p.name, baseUrl: p.baseUrl, apiKey: '', apiFormat: p.fmt as any, model: p.model, capability: p.cap as any });
                    setTab('渠道');
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <BrandIcon brand={p.brand} size={28} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                      <div className="small mono muted" title={p.baseUrl} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>{p.baseUrl}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'center' }}>
                    <span className="tag" style={{ flexShrink: 0 }}>{p.cap}</span>
                    <span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.note}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>D. WebDAV 云同步连接器（画布 / 资产 / 生成记录，不含 API Key）</h3>
            <div className="grid three" style={{ marginTop: 8 }}>
              <div><span className="label">WebDAV 地址</span><input className="input" value={webdav.url} onChange={(e) => setWebdav({ ...webdav, url: e.target.value })} placeholder="https://dav.jianguoyun.com/dav/potato/" /></div>
              <div><span className="label">用户名</span><input className="input" value={webdav.user} onChange={(e) => setWebdav({ ...webdav, user: e.target.value })} /></div>
              <div><span className="label">应用密码</span><input className="input" type="password" value={webdav.pass} onChange={(e) => setWebdav({ ...webdav, pass: e.target.value })} /></div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary" onClick={() => { localStorage.setItem('potato:webdav', JSON.stringify(webdav)); setNote('WebDAV 连接配置已保存到本机'); }}>保存 WebDAV 配置</button>
              {note && <span className="small muted">{note}</span>}
            </div>
          </section>
        </>
      )}

      {/* ---------------- Tab 3: 渠道 ---------------- */}
      {tab === '渠道' && (
        <>
          <section className="card" style={{ marginBottom: 14 }}>
            <h3>新增 / 配置模型渠道</h3>
            <div className="grid three">
              <div><span className="label">名称</span><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="例如 豆包 Seedream" /></div>
              <div><span className="label">接口格式</span>
                <select className="select" value={form.apiFormat} onChange={(e) => setForm({ ...form, apiFormat: e.target.value as any })}>
                  <option value="openai">OpenAI 兼容</option>
                  <option value="anthropic">Anthropic 兼容</option>
                  <option value="gemini">Gemini</option>
                </select>
              </div>
              <div><span className="label">接口地址</span><input className="input" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} placeholder="https://…/v1" /></div>
              <div><span className="label">API Key</span><input className="input" type="password" value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} /></div>
              <div>
                <span className="label">选择或自由输入模型名</span>
                <div className="row" style={{ gap: 6 }}>
                  <input
                    className="input"
                    list="zj-channel-model-list"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="自选或手输，例如 nano-banana-3"
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <datalist id="zj-channel-model-list">
                    {modelOptions.map((m) => <option key={m} value={m} />)}
                  </datalist>
                  {modelOptions.length > 0 && (
                    <select
                      className="select"
                      aria-label="快速选择模型"
                      value={modelOptions.includes(form.model) ? form.model : ''}
                      onChange={(e) => { if (e.target.value) setForm({ ...form, model: e.target.value }); }}
                      style={{ maxWidth: 148 }}
                    >
                      <option value="">自选模型…</option>
                      {modelOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  )}
                </div>
              </div>
              <div><span className="label">能力</span>
                <select className="select" value={form.capability} onChange={(e) => setForm({ ...form, capability: e.target.value as any })}>
                  {['image', 'video', 'text', 'audio'].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="row" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
              <button className="btn primary" onClick={addChannel}>保存渠道</button>
              <button
                type="button"
                className="btn"
                disabled={fetchingModels || !form.baseUrl.trim()}
                onClick={async () => {
                  if (!form.baseUrl.trim()) { setNote('请先点选厂商或填入接口地址'); return; }
                  setFetchingModels(true);
                  setNote('正在从该接口拉取最新可用模型列表…');
                  try {
                    const r = await fetch('/api/potato/models/auto-discover', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name: form.name.trim() || '自定义接口', baseUrl: form.baseUrl.trim(), apiKey: form.apiKey.trim(), defaultModel: form.model.trim() }),
                    }).then((x) => x.json());
                    const list: string[] = Array.isArray(r?.channel?.models) ? r.channel.models : [];
                    if (list.length) {
                      const merged = Array.from(new Set([...list, ...modelOptions]));
                      setModelOptions(merged);
                      if (!form.model.trim()) setForm((f) => ({ ...f, model: list[0] }));
                      setNote(`✓ 已拉取 ${list.length} 个可用模型，可在下拉框自由选择或直接输入任意新模型名`);
                    } else {
                      setNote(r?.message || '未返回模型清单，可直接在输入框填写模型名（如 nano-banana-3）');
                    }
                  } catch (e: any) {
                    setNote(`拉取提示：${e?.message || e}（可直接手动输入模型名）`);
                  } finally {
                    setFetchingModels(false);
                  }
                }}
              >
                {fetchingModels ? '拉取中…' : '↻ 拉取该接口可用模型'}
              </button>
              {note && <span className="small muted">{note}</span>}
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                className="card"
                style={{ textAlign: 'left', cursor: 'pointer', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}
                onClick={() => {
                  const opts = Array.from(new Set([...(p.models || [p.model])]));
                  setModelOptions(opts);
                  setForm({ name: p.name, baseUrl: p.baseUrl, apiKey: '', apiFormat: p.fmt as any, model: opts[0] || p.model, capability: p.cap as any });
                  setNote(`已选「${p.name}」：请填入 API Key，并在上方下拉选择、拉取或手输所需模型名`);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <BrandIcon brand={p.brand} size={28} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className="small mono muted" title={p.baseUrl} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>{p.baseUrl}</div>
                  </div>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'center' }}>
                  <span className="tag" style={{ flexShrink: 0 }}>{p.cap}</span>
                  <span className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.note}</span>
                </div>
              </button>
            ))}
          </div>

          {ai.channels.length > 0 && (
            <>
              <hr className="sep" />
              <h3>已配置渠道（{ai.channels.length}）</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
                {ai.channels.map((c) => (
                  <div key={c.id} className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <BrandIcon brand={guessBrand(`${c.id} ${c.name} ${c.baseUrl}`)} size={26} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                        <div className="small mono muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.baseUrl}</div>
                      </div>
                    </div>
                    <div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.models.map((m) => `${m.name}(${m.capability})`).join(' · ')}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* ---------------- Tab 4: 偏好设置 ---------------- */}
      {tab === '偏好设置' && (
        <section className="card">
          <div className="grid three">
            <div><span className="label">默认生图模型</span><input className="input" value={ai.imageModel} onChange={(e) => ai.update({ imageModel: e.target.value })} /></div>
            <div><span className="label">默认视频模型</span><input className="input" value={ai.videoModel} onChange={(e) => ai.update({ videoModel: e.target.value })} /></div>
            <div><span className="label">默认文本模型</span><input className="input" value={ai.textModel} onChange={(e) => ai.update({ textModel: e.target.value })} /></div>
            <div><span className="label">默认音频模型</span><input className="input" value={ai.audioModel} onChange={(e) => ai.update({ audioModel: e.target.value })} /></div>
            <div><span className="label">默认生图尺寸</span>
              <select className="select" value={ai.imageSize} onChange={(e) => ai.update({ imageSize: e.target.value })}>
                {['auto', '1024x1024', '1280x720', '720x1280', '2048x2048', '2560x1440', '1440x2560', '3840x2160', '2160x3840', '4096x4096'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><span className="label">默认视频分辨率</span>
              <select className="select" value={ai.vquality} onChange={(e) => ai.update({ vquality: e.target.value })}>
                {['480p', '720p', '1080p', '2K', '4K'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><span className="label">默认视频时长</span><input className="input" value={ai.videoSeconds} onChange={(e) => ai.update({ videoSeconds: e.target.value })} /></div>
            <div><span className="label">界面主题</span><button className="btn" onClick={toggle}>{theme === 'dark' ? '暗色' : '亮色'}</button></div>
            <div><span className="label">语言</span><button className="btn" onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}>{locale === 'zh' ? '中文' : 'English'}</button></div>
          </div>
        </section>
      )}

      {/* ---------------- Tab 5: 提示词来源 ---------------- */}
      {tab === '提示词来源' && (
        <section className="card">
          <h3>提示词来源（已内置 2,184 条）</h3>
          {sources.sources.map((s) => (
            <div key={s.id} className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', padding: '10px 0' }}>
              <div>
                <div>{s.name} {s.builtIn && <span className="tag">内置</span>}</div>
                <div className="small muted mono">{s.homepage}</div>
              </div>
              <div className="row">
                <span className={'tag ' + (s.enabled ? 'ok' : '')}>{s.enabled ? '已启用' : '未启用'}</span>
                <button className="btn" onClick={() => sources.toggle(s.id)}>{s.enabled ? '停用' : '启用'}</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ---------------- Tab 6: 本地存储与授权 ---------------- */}
      {tab === '本地存储' && (
        <section className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>本地存储 / FFmpeg 合成 / 授权状态</h3>
            <button className="btn" onClick={async () => {
              try { setStorage({ merge: await mergeApi.health(), license: await licenseApi.status() }); }
              catch (e: any) { setStorage({ error: e.message }); }
            }}>刷新</button>
          </div>
          <p className="small muted">本地单机运行模式（免激活） · 画布与资产键名保持兼容：<span className="mono">infinite-canvas:canvas_store</span></p>
          <pre className="mono" style={{ background: 'var(--card-2)', padding: 12, borderRadius: 10, overflow: 'auto', maxHeight: 260 }}>
            {JSON.stringify(storage ?? { hint: '点刷新读取 merge / license 状态' }, null, 2)}
          </pre>
        </section>
      )}
    </main>
  );
}
