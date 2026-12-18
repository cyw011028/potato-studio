import { useEffect, useState } from 'react';
import { AID_WEB_URL, AID_ADMIN_URL } from '../lib/api';

type Svc = { name: string; url: string; ok: boolean; status?: number; error?: string };

export default function DramaStudio() {
  const [services, setServices] = useState<Svc[]>([]);
  const [embed, setEmbed] = useState<'none' | 'web' | 'admin'>('none');

  const refresh = async () => {
    try {
      const r = await fetch('/api/potato/services').then((x) => x.json());
      setServices((r.services || []).filter((s: Svc) => s.name.includes('AID') || s.name.includes('漫剧')));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    refresh();
  }, []);

  return (
    <main className="page">
      <h1 className="page-title">Zaojing Studio · 漫剧导演台</h1>
      <p className="page-sub">
        专做 AI 漫剧/短剧的完整制作底座：剧本导入 → 角色与场景设定复用 → 智能分镜与单镜重做 → 导演台排机位 → 3D 预演 → 配音成片。
      </p>

      <div className="grid three">
        <div className="card">
          <h3>1. 漫剧创作端（剧本成片 / 无限画布 / 导演台）</h3>
          <p className="mono">{AID_WEB_URL}</p>
          <p>适合做固定角色资产、分镜脚本、逐镜生成与单镜重做。</p>
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn primary" href={AID_WEB_URL} target="_blank" rel="noreferrer">新窗口打开创作端</a>
            <button className="btn" onClick={() => setEmbed(embed === 'web' ? 'none' : 'web')}>
              {embed === 'web' ? '收起内嵌' : '页内打开'}
            </button>
          </div>
        </div>

        <div className="card">
          <h3>2. 模型与计费管理后台</h3>
          <p className="mono">{AID_ADMIN_URL}</p>
          <p>首次使用请先登录后台（默认账号 <span className="mono">admin</span> / <span className="mono">admin123</span>），在「配置中心 → 模型管理」填入你的生图/生视频 API Key。</p>
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn primary" href={AID_ADMIN_URL} target="_blank" rel="noreferrer">新窗口打开后台</a>
            <button className="btn" onClick={() => setEmbed(embed === 'admin' ? 'none' : 'admin')}>
              {embed === 'admin' ? '收起内嵌' : '页内打开'}
            </button>
          </div>
        </div>

        <div className="card">
          <h3>3. 服务实时状态</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {services.map((s) => (
              <div key={s.name} className="row" style={{ justifyContent: 'space-between' }}>
                <span><i className={`dot ${s.ok ? 'ok' : 'err'}`} />{s.name}</span>
                <span className={`tag ${s.ok ? 'ok' : 'err'}`}>{s.ok ? '运行中' : '未启动'}</span>
              </div>
            ))}
          </div>
          <button className="btn" style={{ marginTop: 12 }} onClick={refresh}>刷新状态</button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>第一版漫剧验收清单（推荐先跑通这 4 步）</h3>
        <div className="grid two">
          <p>① <b>角色资产锁定</b>：建立 1–2 个主角三视图/角色设定卡，确认 6 个镜头跨镜不轻易变脸。</p>
          <p>② <b>单镜重做验证</b>：任意选 1 个不满意的镜头单独重生成，验证不影响其他 5 个镜头。</p>
          <p>③ <b>30–60 秒成片</b>：6 个镜头配音对齐并导出 MP4 成片。</p>
          <p>④ <b>原生分发</b>：到左侧「发布账号」选择已登录账号，一键拉起本机 Chrome 填入抖音、小红书等平台。</p>
        </div>
      </div>

      {embed !== 'none' && (
        <div className="card" style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
          <iframe
            title="Potato Drama Studio"
            src={embed === 'web' ? AID_WEB_URL : AID_ADMIN_URL}
            style={{ width: '100%', height: '78vh', border: 'none', background: '#fff' }}
          />
        </div>
      )}
    </main>
  );
}
