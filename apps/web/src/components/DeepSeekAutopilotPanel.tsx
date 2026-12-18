/**
 * DeepSeekAutopilotPanel —— Antigravity 同款侧窗式 DeepSeek 画布总控面板
 * 借鉴开源 MIT 项目（Toonflow-app / Loomic / wind-comic）的 DAG 节点图编排架构：
 *  - 支持本机 DeepSeek Harness (:9230)、DeepSeek Official (V3 / R1) 与本机免 Key Muse Spark 自动平滑回退
 *  - 一句话自动拆解剧本/分镜 → 实时向画布写入节点与连线 → 自动调度生图/图生视频/情绪配音并实时回写画布
 *  - 可同时挂载在「对话（/）左对话+右实时画布分屏」与「无限画布（/canvas/:id）右侧抽屉总控」
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CanvasNode } from '../../../../packages/shared/src/types';
import { useCanvas, useAssets, useAiConfig } from '../lib/store';
import { generateAudio, generateImage, generateVideo } from '../canvas/generate';
import ModelPicker, { ReasoningEffortPicker, type ReasoningEffort } from './ModelPicker';

export type AutopilotEngine = 'deepseek-v4.1-flash' | 'deepseek-v4.1' | 'deepseek-harness' | 'deepseek-chat' | 'deepseek-reasoner' | 'muse-spark' | string;
export type AutopilotMode = 'auto' | 'image' | 'video' | 'drama' | 'ecommerce';

type CustomChannel = {
  id: string;
  name: string;
  baseUrl: string;
  apiKey?: string;
  defaultModel: string;
  models: string[];
  status?: string;
};

type PlanNode = {
  key: string;
  type: 'text' | 'image' | 'video' | 'audio';
  title: string;
  prompt: string;
  ratio: string;
  seconds: number;
  voice: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

type StepLog = {
  id: string;
  title: string;
  kind: 'plan' | 'node' | 'image' | 'video' | 'audio';
  status: 'pending' | 'running' | 'done' | 'error';
  detail?: string;
  previewUrl?: string;
  nodeId?: string;
};

type ChatEntry = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  fallbackNote?: string;
  canvasId?: string;
  canvasTitle?: string;
  workflowType?: string;
  script?: string;
  steps?: StepLog[];
};

const QUICK_PRESETS = [
  {
    label: '琥珀精华 · 自动生图',
    mode: 'ecommerce' as AutopilotMode,
    prompt: '帮我在画布自动编排一套极简琥珀玻璃修护精华瓶商业主图与日光石台氛围图，并自动执行生图',
  },
  {
    label: '赛博霓虹 · 自动视频',
    mode: 'video' as AutopilotMode,
    prompt: '在画布自动编排一条 5 秒赛博雨夜咖啡馆概念宣传片（首帧生图 + 图生视频 + 质感旁白配音）',
  },
  {
    label: '职场反转 · 自动漫剧',
    mode: 'drama' as AutopilotMode,
    prompt: '自动编排一个 15 秒职场反套路漫剧画布：剧本角色锁 + 2镜国漫关键帧 + 动态漫剧视频 + 角色情绪配音',
  },
];

type Props = {
  /** 指定要控制的画布 ID；若为空（例如在对话页首次启动），将自动新建画布并通过 onCanvasReady 回传 */
  canvasId?: string | null;
  onCanvasReady?: (canvasId: string) => void;
  /** 可选：来自首页 Composer 的首次触发指令（带时间戳防止重复） */
  initialCommand?: { prompt: string; engine?: AutopilotEngine; reasoningEffort?: ReasoningEffort; mode?: AutopilotMode; autoRun?: boolean; ts: number } | null;
  onClose?: () => void;
  docked?: boolean;
};

export default function DeepSeekAutopilotPanel({
  canvasId,
  onCanvasReady,
  initialCommand,
  onClose,
  docked,
}: Props) {
  const nav = useNavigate();
  const ai = useAiConfig();
  const addAsset = useAssets((s) => s.add);

  const [engine, setEngine] = useState<AutopilotEngine>('deepseek-chat');
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>('high');
  const [wfMode, setWfMode] = useState<AutopilotMode>('auto');
  const [autoRun, setAutoRun] = useState(true);
  const [runVideoToo, setRunVideoToo] = useState(false); // 默认先跑关键帧+配音秒出结果，可勾选连带跑视频
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [dsApiKey, setDsApiKey] = useState('');
  const [dsKeySaved, setDsKeySaved] = useState(false);
  const [customChannels, setCustomChannels] = useState<CustomChannel[]>([]);
  const [showAnyModel, setShowAnyModel] = useState(false);
  const [anyName, setAnyName] = useState('');
  const [anyUrl, setAnyUrl] = useState('');
  const [anyKey, setAnyKey] = useState('');
  const [anyModel, setAnyModel] = useState('');
  const [anyMsg, setAnyMsg] = useState('');
  const [anyBusy, setAnyBusy] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '自动化画布已就绪。支持接入 DeepSeek、OpenAI、Gemini、Claude 或任意自定义大模型，一句话自动规划脚本并在右侧画布实时建节点、生图、出视频与配音。',
    },
  ]);

  const abortRef = useRef(false);
  const handledTsRef = useRef<number>(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/potato/connectors')
      .then((r) => r.json())
      .then((d) => {
        const k = d?.connectors?.deepseek_harness?.apiKey;
        if (k) { setDsApiKey(k); setDsKeySaved(true); }
      })
      .catch(() => {});
    fetch('/api/potato/models/custom-channels')
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d?.channels)) setCustomChannels(d.channels); })
      .catch(() => {});
  }, []);

  const discoverAnyModel = async () => {
    if (!anyUrl.trim()) { setAnyMsg('请先填写接口地址（如 https://api.siliconflow.cn/v1 或 http://127.0.0.1:11434/v1）'); return; }
    setAnyBusy(true);
    setAnyMsg('正在自动探测模型列表并配置渠道…');
    try {
      const r = await fetch('/api/potato/models/auto-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: anyName.trim(), baseUrl: anyUrl.trim(), apiKey: anyKey.trim(), defaultModel: anyModel.trim() }),
      }).then((x) => x.json());
      if (!r?.ok || !r?.channel) throw new Error(r?.message || '探测失败');
      setCustomChannels(r.channels || [r.channel]);
      const ch = r.channel as CustomChannel & { grouped?: { text?: string[]; image?: string[]; video?: string[]; audio?: string[] } };
      // 自动按对话 / 生图 / 视频 / 语音四类全部注入全局 useAiConfig，全站与画布下拉立即可用
      const g = ch.grouped || {};
      const allModels = [
        ...(g.text || []).map((name) => ({ name, capability: 'text' as const })),
        ...(g.image || []).map((name) => ({ name, capability: 'image' as const })),
        ...(g.video || []).map((name) => ({ name, capability: 'video' as const })),
        ...(g.audio || []).map((name) => ({ name, capability: 'audio' as const })),
      ];
      if (!allModels.length) allModels.push({ name: ch.defaultModel || 'default-model', capability: 'text' });
      const curChs = ai.channels || [];
      const merged = [
        { id: ch.id, name: ch.name, baseUrl: ch.baseUrl, apiKey: ch.apiKey || '', apiFormat: 'openai' as const, models: allModels },
        ...curChs.filter((x) => x.id !== ch.id),
      ];
      ai.update({ channels: merged });
      setEngine(`custom:${ch.id}`);
      setAnyMsg(`✓ ${r.message}（已同步至对话/画布生图/视频模型列表）`);
    } catch (e: any) {
      setAnyMsg(`探测提示：${e?.message || e}`);
    } finally {
      setAnyBusy(false);
    }
  };

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const saveDeepSeekKey = async () => {
    await fetch('/api/potato/connectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deepseek_harness: { apiKey: dsApiKey.trim() } }),
    }).catch(() => {});
    setDsKeySaved(Boolean(dsApiKey.trim()));
    setShowKeyBox(false);
  };

  const updateStep = (msgId: string, stepId: string, patch: Partial<StepLog>) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id !== msgId
          ? m
          : { ...m, steps: (m.steps || []).map((s) => (s.id === stepId ? { ...s, ...patch } : s)) }
      )
    );
  };

  const executePrompt = async (
    rawText: string,
    overrideEngine?: AutopilotEngine,
    overrideMode?: AutopilotMode,
    overrideAutoRun?: boolean,
    overrideEffort?: ReasoningEffort
  ) => {
    const text = rawText.trim();
    if (!text || busy) return;
    const useEngine = overrideEngine || engine;
    const useMode = overrideMode || wfMode;
    const useEffort = overrideEffort || reasoningEffort;
    const shouldRun = overrideAutoRun !== undefined ? overrideAutoRun : autoRun;

    abortRef.current = false;
    setBusy(true);
    setInput('');

    const uId = `u_${Date.now()}`;
    const aId = `a_${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      { id: uId, role: 'user', text },
      {
        id: aId,
        role: 'assistant',
        text: '正在调用 DeepSeek 总控拆解创意、规划画布节点拓扑与连线…',
        steps: [{ id: 's_plan', title: 'DeepSeek 导演拆解节点图', kind: 'plan', status: 'running' }],
      },
    ]);

    try {
      const store0 = useCanvas.getState();
      const existingProj = canvasId ? store0.projects.find((p) => p.id === canvasId) : undefined;
      const customCh = useEngine.startsWith('custom:')
        ? customChannels.find((c) => `custom:${c.id}` === useEngine)
        : undefined;
      const resp = await fetch('/api/potato/chat/deepseek-orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: text,
          engine: customCh ? 'custom' : useEngine,
          reasoningEffort: useEffort,
          customChannel: customCh
            ? { name: customCh.name, baseUrl: customCh.baseUrl, apiKey: customCh.apiKey, model: customCh.defaultModel }
            : undefined,
          workflowMode: useMode,
          ratio: '9:16',
          seconds: Number(ai.videoSeconds) || 5,
          apiKey: dsApiKey.trim() || undefined,
          existingCount: existingProj?.nodes.length || 0,
        }),
      }).then((r) => r.json());

      if (!resp?.ok || !resp?.plan) {
        throw new Error(resp?.error || '编排接口未返回有效方案');
      }

      const plan = resp.plan as {
        canvasTitle: string;
        workflowType: string;
        summary: string;
        script: string;
        nodes: PlanNode[];
        connections: { fromKey: string; toKey: string }[];
      };

      // 1. 创建或选中目标画布，并将 DeepSeek 规划的节点与连线实时写入画布
      const st = useCanvas.getState();
      let targetId = canvasId && st.projects.some((p) => p.id === canvasId) ? canvasId : '';
      if (!targetId) {
        const created = st.create(plan.canvasTitle);
        targetId = created.id;
      } else {
        st.setActive(targetId);
      }
      onCanvasReady?.(targetId);

      // 按当前画布已有节点的真实最底边动态排版，保证任何连续编排都 0 重叠
      const curProj = useCanvas.getState().projects.find((p) => p.id === targetId);
      const existingNodes = curProj?.nodes || [];
      const baseStartY = existingNodes.length
        ? Math.max(...existingNodes.map((n) => n.y + n.height)) + 72
        : 72;
      const colIdxMap: Record<string, number> = { text: 0, image: 1, video: 2, audio: 3 };
      const colYOffset: Record<number, number> = { 0: baseStartY, 1: baseStartY, 2: baseStartY, 3: baseStartY };

      const keyToId = new Map<string, string>();
      const newNodes: CanvasNode[] = [];
      for (const pn of plan.nodes) {
        const nid = `ds_${Math.random().toString(36).slice(2, 9)}`;
        keyToId.set(pn.key, nid);
        const col = colIdxMap[pn.type] ?? 1;
        const nw = pn.w || (pn.type === 'text' ? 280 : pn.type === 'audio' ? 270 : 280);
        const nh = pn.h || (pn.type === 'text' ? 200 : pn.type === 'audio' ? 160 : 240);
        const nx = 70 + col * 340;
        const ny = colYOffset[col];
        colYOffset[col] = ny + nh + 56;
        newNodes.push({
          id: nid,
          type: pn.type,
          x: nx,
          y: ny,
          width: nw,
          height: nh,
          text: pn.type === 'text' ? `${pn.title}\n\n${pn.prompt}` : undefined,
          status: pn.type === 'text' ? 'succeeded' : 'idle',
          metadata: {
            title: pn.title,
            prompt: pn.prompt,
            ratio: pn.ratio,
            seconds: pn.seconds,
            voice: pn.voice,
            plannedBy: resp.provider,
          },
        });
      }

      const newConns = plan.connections
        .map((c) => {
          const fromNodeId = keyToId.get(c.fromKey);
          const toNodeId = keyToId.get(c.toKey);
          if (!fromNodeId || !toNodeId) return null;
          return {
            id: `dc_${Math.random().toString(36).slice(2, 9)}`,
            fromNodeId,
            toNodeId,
            kind: 'default' as const,
          };
        })
        .filter(Boolean) as { id: string; fromNodeId: string; toNodeId: string; kind: 'default' }[];

      useCanvas.getState().patch(targetId, (p) => ({
        ...p,
        nodes: [...p.nodes, ...newNodes],
        connections: [...p.connections, ...newConns],
        updatedAt: new Date().toISOString(),
      }));

      // 2. 构建侧窗可视化步骤清单
      const execTargets = newNodes.filter((n) => {
        if (n.type === 'text') return false;
        if (n.type === 'video' && !runVideoToo && plan.nodes.some((x) => x.type === 'image')) return false;
        return true;
      });
      const stepLogs: StepLog[] = [
        { id: 's_plan', title: `已完成编排（${resp.provider}）`, kind: 'plan', status: 'done', detail: `${newNodes.length} 个节点 · ${newConns.length} 条连线` },
        { id: 's_write', title: `已写入画布「${plan.canvasTitle}」`, kind: 'node', status: 'done', detail: '坐标与上游引用连线已就绪' },
        ...newNodes
          .filter((n) => n.type !== 'text')
          .map((n) => ({
            id: `s_${n.id}`,
            title: `${n.type === 'image' ? '自动生图' : n.type === 'video' ? '自动生视频' : '自动配音'}：${String(n.metadata?.title || n.type)}`,
            kind: n.type as 'image' | 'video' | 'audio',
            status: (shouldRun && execTargets.some((x) => x.id === n.id) ? 'pending' : 'done') as StepLog['status'],
            detail:
              shouldRun && execTargets.some((x) => x.id === n.id)
                ? '等待调度执行'
                : n.type === 'video' && !runVideoToo
                  ? '已建好视频节点（勾选「连带自动跑视频」或在画布内点击即可直出）'
                  : '节点已写入画布',
            nodeId: n.id,
          })),
      ];

      setMessages((prev) =>
        prev.map((m) =>
          m.id !== aId
            ? m
            : {
                ...m,
                text: plan.summary,
                provider: resp.provider,
                fallbackNote: resp.fallbackNote,
                canvasId: targetId,
                canvasTitle: plan.canvasTitle,
                workflowType: plan.workflowType,
                script: plan.script,
                steps: stepLogs,
              }
        )
      );

      // 3. 若开启自动执行：按 DAG 顺序真实调度生图 →（可选）生视频 → 配音，并实时回写画布节点！
      if (shouldRun) {
        const generatedImgByNodeId = new Map<string, string>();
        for (const node of execTargets) {
          if (abortRef.current) {
            updateStep(aId, `s_${node.id}`, { status: 'error', detail: '已手动停止' });
            continue;
          }
          const stepId = `s_${node.id}`;
          updateStep(aId, stepId, { status: 'running', detail: '正在调用本地生成引擎…' });
          useCanvas.getState().patch(targetId, (p) => ({
            ...p,
            nodes: p.nodes.map((x) => (x.id === node.id ? { ...x, status: 'running' } : x)),
          }));

          try {
            const pText = String(node.metadata?.prompt || text);
            if (node.type === 'image') {
              const urls = await generateImage(
                {
                  type: 'image',
                  prompt: pText,
                  model: ai.imageModel || 'muse-image-协议',
                  ratio: String(node.metadata?.ratio || '3:4'),
                  size: '1024x1024',
                  count: 1,
                },
                []
              );
              const u = urls[0];
              if (!u) throw new Error('生图未返回链接');
              generatedImgByNodeId.set(node.id, u);
              useCanvas.getState().patch(targetId, (p) => ({
                ...p,
                nodes: p.nodes.map((x) =>
                  x.id === node.id
                    ? { ...x, status: 'succeeded', assetId: u, metadata: { ...x.metadata, url: u } }
                    : x
                ),
              }));
              addAsset({ kind: 'image', title: String(node.metadata?.title || pText.slice(0, 18)), url: u });
              updateStep(aId, stepId, { status: 'done', detail: '已自动出图并写入画布', previewUrl: u });
            } else if (node.type === 'audio') {
              const urls = await generateAudio({
                type: 'audio',
                prompt: pText,
                model: ai.audioModel || 'edge-tts',
                voice: String(node.metadata?.voice || 'zh-CN-XiaoyiNeural'),
                speed: 1,
              });
              const u = urls[0];
              if (!u) throw new Error('配音未返回音频');
              useCanvas.getState().patch(targetId, (p) => ({
                ...p,
                nodes: p.nodes.map((x) =>
                  x.id === node.id
                    ? { ...x, status: 'succeeded', assetId: u, metadata: { ...x.metadata, url: u } }
                    : x
                ),
              }));
              addAsset({ kind: 'audio', title: String(node.metadata?.title || pText.slice(0, 18)), url: u });
              updateStep(aId, stepId, { status: 'done', detail: '已生成真实配音并写入画布', previewUrl: u });
            } else if (node.type === 'video') {
              const firstImg = Array.from(generatedImgByNodeId.values())[0];
              const urls = await generateVideo(
                {
                  type: 'video',
                  prompt: pText,
                  model: ai.videoModel || 'muse-video-协议',
                  ratio: String(node.metadata?.ratio || '9:16'),
                  resolution: '720p',
                  seconds: Number(node.metadata?.seconds) || 5,
                },
                { first: firstImg, refs: firstImg ? [firstImg] : [] }
              );
              const u = urls[0];
              if (!u) throw new Error('视频未返回播放链接');
              useCanvas.getState().patch(targetId, (p) => ({
                ...p,
                nodes: p.nodes.map((x) =>
                  x.id === node.id
                    ? { ...x, status: 'succeeded', assetId: u, metadata: { ...x.metadata, url: u } }
                    : x
                ),
              }));
              addAsset({ kind: 'video', title: String(node.metadata?.title || pText.slice(0, 18)), url: u });
              updateStep(aId, stepId, { status: 'done', detail: '已生成动态视频并写入画布', previewUrl: u });
            }
          } catch (err: any) {
            useCanvas.getState().patch(targetId, (p) => ({
              ...p,
              nodes: p.nodes.map((x) =>
                x.id === node.id
                  ? { ...x, status: 'failed', metadata: { ...x.metadata, error: String(err?.message || err) } }
                  : x
              ),
            }));
            updateStep(aId, stepId, { status: 'error', detail: String(err?.message || err).slice(0, 90) });
          }
        }
      }
    } catch (e: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id !== aId
            ? m
            : {
                ...m,
                text: `编排异常：${e?.message || e}`,
                steps: [{ id: 's_plan', title: '编排失败', kind: 'plan', status: 'error', detail: String(e?.message || e) }],
              }
        )
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialCommand && initialCommand.ts !== handledTsRef.current && initialCommand.prompt.trim()) {
      handledTsRef.current = initialCommand.ts;
      if (initialCommand.engine) setEngine(initialCommand.engine);
      if (initialCommand.reasoningEffort) setReasoningEffort(initialCommand.reasoningEffort);
      if (initialCommand.mode) setWfMode(initialCommand.mode);
      if (initialCommand.autoRun !== undefined) setAutoRun(initialCommand.autoRun);
      executePrompt(initialCommand.prompt, initialCommand.engine, initialCommand.mode, initialCommand.autoRun, initialCommand.reasoningEffort);
    }
  }, [initialCommand]);

  return (
    <aside
      className={docked ? 'ds-side-panel docked' : 'ds-side-panel'}
      aria-label="DeepSeek 画布自动化侧窗总控"
    >
      {/* 顶栏 */}
      <div className="ds-head">
        <div className="row" style={{ gap: 8, flexWrap: 'nowrap', minWidth: 0 }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <path d="M17.5 14v7M14 17.5h7" />
          </svg>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.2, whiteSpace: 'nowrap' }}>自动化画布</div>
            <div className="small muted" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>多模型侧窗编排 · 生图/视频/漫剧</div>
          </div>
        </div>
        <div className="row" style={{ gap: 4, flexShrink: 0, flexWrap: 'nowrap' }}>
          <button
            type="button"
            className="btn ghost"
            style={{ padding: '3px 7px', fontSize: 11, whiteSpace: 'nowrap' }}
            onClick={() => { setShowAnyModel((v) => !v); setShowKeyBox(false); }}
            title="接入任意 OpenAI / DeepSeek / Ollama / OneAPI / SiliconFlow 接口并自动探测模型"
          >
            + 任意模型
          </button>
          <button
            type="button"
            className="btn ghost"
            style={{ padding: '3px 7px', fontSize: 11, whiteSpace: 'nowrap' }}
            onClick={() => { setShowKeyBox((v) => !v); setShowAnyModel(false); }}
            title="配置 DeepSeek API Key（可选，留空自动用本机 Harness / Muse Spark）"
          >
            {dsKeySaved ? 'Key ✓' : 'Key'}
          </button>
          {onClose && (
            <button type="button" className="btn ghost" style={{ padding: '3px 7px', fontSize: 13 }} onClick={onClose} title="收起侧窗">
              ×
            </button>
          )}
        </div>
      </div>

      {/* 接入任意模型接口自动探测配置口子 */}
      {showAnyModel && (
        <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--line)', background: 'var(--card-2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600 }}>⚡ 接入任意模型接口（自动探测模型并配置）</div>
          <input className="input mono" placeholder="接口地址：如 https://api.siliconflow.cn/v1 或 http://127.0.0.1:11434/v1" value={anyUrl} onChange={(e) => setAnyUrl(e.target.value)} style={{ fontSize: 11.5, padding: '6px 8px' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <input className="input" type="password" placeholder="API Key（本地可留空）" value={anyKey} onChange={(e) => setAnyKey(e.target.value)} style={{ fontSize: 11.5, padding: '6px 8px' }} />
            <input className="input" placeholder="名称 / 默认模型（可选）" value={anyName} onChange={(e) => setAnyName(e.target.value)} style={{ fontSize: 11.5, padding: '6px 8px' }} />
          </div>
          <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
            <input className="input mono" placeholder="指定模型ID（留空自动扫描）" value={anyModel} onChange={(e) => setAnyModel(e.target.value)} style={{ fontSize: 11.5, padding: '5px 8px', flex: 1 }} />
            <button type="button" className="btn primary" disabled={anyBusy} onClick={discoverAnyModel} style={{ padding: '5px 10px', fontSize: 11.5, flexShrink: 0 }}>
              {anyBusy ? '探测中…' : '一键探测配置'}
            </button>
          </div>
          {anyMsg && <div className="small" style={{ fontSize: 11, color: 'var(--fg-2)' }}>{anyMsg}</div>}
        </div>
      )}

      {/* 可折叠 DeepSeek Key 快捷配置 */}
      {showKeyBox && (
        <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--line)', background: 'var(--card-2)', display: 'flex', gap: 6 }}>
          <input
            className="input mono"
            type="password"
            placeholder="填入 sk-... DeepSeek API Key（留空则自动回退本机免Key池）"
            value={dsApiKey}
            onChange={(e) => setDsApiKey(e.target.value)}
            style={{ fontSize: 12, padding: '6px 8px' }}
          />
          <button type="button" className="btn primary" style={{ padding: '5px 10px', fontSize: 12, flexShrink: 0 }} onClick={saveDeepSeekKey}>
            保存
          </button>
        </div>
      )}

      {/* 控制引擎、4 档推理与自动化开关 */}
      <div className="ds-controls">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 6, alignItems: 'center' }}>
          <select className="select" value={engine} onChange={(e) => setEngine(e.target.value as AutopilotEngine)} style={{ fontSize: 12, padding: '5px 8px' }}>
            <option value="deepseek-chat">DeepSeek-V3.2 / V3 (官方)</option>
            <option value="deepseek-reasoner">DeepSeek-R1 (深度推理)</option>
            <option value="deepseek-harness">DeepSeek Harness (:9230)</option>
            <option value="muse-spark">Muse Spark (账号池)</option>
            {customChannels.map((c) => (
              <option key={c.id} value={`custom:${c.id}`}>
                {c.name} ({c.defaultModel})
              </option>
            ))}
          </select>
          <ReasoningEffortPicker value={reasoningEffort} onChange={setReasoningEffort} compact />
        </div>
        <div style={{ marginTop: 6 }}>
          <select className="select" value={wfMode} onChange={(e) => setWfMode(e.target.value as AutopilotMode)} style={{ fontSize: 12, padding: '5px 8px', width: '100%' }}>
            <option value="auto">模式：智能识别（自动判断生图 / 视频 / 漫剧）</option>
            <option value="image">自动生图流</option>
            <option value="ecommerce">电商套图流</option>
            <option value="video">自动视频流</option>
            <option value="drama">自动漫剧全流程</option>
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
          <ModelPicker kind="image" compact value={ai.imageModel || 'muse-image-协议'} onChange={(v) => ai.update({ imageModel: v })} />
          <ModelPicker kind="video" compact value={ai.videoModel || 'muse-video-协议'} onChange={(v) => ai.update({ videoModel: v })} />
        </div>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 6, fontSize: 11.5, color: 'var(--fg-2)' }}>
          <label className="row" style={{ gap: 5, cursor: 'pointer' }}>
            <input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />
            <span>建节点后自动出图/配音</span>
          </label>
          <label className="row" style={{ gap: 5, cursor: 'pointer' }}>
            <input type="checkbox" checked={runVideoToo} onChange={(e) => setRunVideoToo(e.target.checked)} />
            <span>连带自动跑视频</span>
          </label>
        </div>
      </div>

      {/* 对话与实时执行步骤流 */}
      <div className="ds-feed" ref={listRef}>
        {messages.map((m) => (
          <div key={m.id} className={`ds-msg ${m.role}`}>
            <div className="ds-msg-text">{m.text}</div>
            {m.provider && (
              <div className="small muted" style={{ fontSize: 11, marginTop: 4 }}>
                编排引擎：{m.provider}
                {m.fallbackNote && !m.provider.includes('Official') ? ' · 已自动确保连通' : ''}
              </div>
            )}
            {m.steps && m.steps.length > 0 && (
              <div className="ds-steps">
                {m.steps.map((s) => (
                  <div key={s.id} className={`ds-step ${s.status}`}>
                    <div className="row" style={{ justifyContent: 'space-between', gap: 6, flexWrap: 'nowrap' }}>
                      <span style={{ fontWeight: 500, fontSize: 12 }}>
                        {s.status === 'done' ? '✓' : s.status === 'running' ? '◌' : s.status === 'error' ? '!' : '·'} {s.title}
                      </span>
                      <span className="small muted" style={{ fontSize: 10.5, flexShrink: 0 }}>
                        {s.status === 'done' ? '完成' : s.status === 'running' ? '执行中' : s.status === 'error' ? '提示' : '排队'}
                      </span>
                    </div>
                    {s.detail && <div className="small muted" style={{ fontSize: 11, marginTop: 2 }}>{s.detail}</div>}
                    {s.previewUrl && s.kind === 'image' && (
                      <img src={s.previewUrl} alt={s.title} style={{ width: '100%', maxHeight: 150, objectFit: 'cover', borderRadius: 8, marginTop: 6, border: '1px solid var(--line)' }} />
                    )}
                    {s.previewUrl && s.kind === 'video' && (
                      <video src={s.previewUrl} controls style={{ width: '100%', maxHeight: 150, borderRadius: 8, marginTop: 6 }} />
                    )}
                    {s.previewUrl && s.kind === 'audio' && (
                      <audio src={s.previewUrl} controls style={{ width: '100%', height: 32, marginTop: 6 }} />
                    )}
                  </div>
                ))}
              </div>
            )}
            {m.canvasId && (
              <div className="row" style={{ gap: 6, marginTop: 8 }}>
                {!docked && (
                  <button type="button" className="btn primary" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => nav(`/canvas/${m.canvasId}`)}>
                    全屏打开该画布 →
                  </button>
                )}
                {m.workflowType === 'drama' && (
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => {
                      if (m.script) try { sessionStorage.setItem('potato_draft_prompt', m.script); } catch {}
                      nav('/pipeline');
                    }}
                  >
                    送入自动漫剧工厂 →
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 快捷指令胶囊 */}
      <div className="ds-presets">
        {QUICK_PRESETS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            className="ds-preset-chip"
            onClick={() => executePrompt(q.prompt, engine, q.mode)}
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* 底部指令输入框 */}
      <div className="ds-input-bar">
        <textarea
          className="textarea"
          rows={2}
          style={{ minHeight: 54, fontSize: 12.5, padding: '8px 10px', resize: 'none' }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              executePrompt(input);
            }
          }}
          placeholder="输入一句话控制自动化画布（Enter 发送，如：自动生成 2 张琥珀精华主图 + 5秒视频 + 配音）…"
        />
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <span className="small muted" style={{ fontSize: 11 }}>
            {busy ? '正在自动操作画布…' : '借鉴 MIT Toonflow / Loomic 编排内核'}
          </span>
          <div className="row" style={{ gap: 6 }}>
            {busy && (
              <button type="button" className="btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => { abortRef.current = true; }}>
                停止
              </button>
            )}
            <button
              type="button"
              className="btn primary"
              style={{ padding: '5px 12px', fontSize: 12 }}
              disabled={busy || !input.trim()}
              onClick={() => executePrompt(input)}
            >
              {busy ? '编排中…' : '发送控制 ↑'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
