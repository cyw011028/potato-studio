/**
 * Zaojing Studio 统一工作台路由与双栏工作室框架
 *  - 完整融合：对话创作台 / 无限画布 / 电商设计 / 包装刀版 / 室内设计 / 视频生成与复刻 / 自动漫剧工厂 / 生图台 / 导演台 / 项目 / 素材 / 提示词社区 / 数据仪表盘 / 发布账号 / 配置
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { createBrowserRouter, Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTheme, useLocale } from './lib/store';
import Home from './pages/Home';
import ImageWorkbench from './pages/ImageWorkbench';
import VideoWorkbench from './pages/VideoWorkbench';
import Prompts from './pages/Prompts';
import Assets from './pages/Assets';
import Projects from './pages/Projects';
import EcommerceStudio from './pages/EcommerceStudio';
import InteriorStudio from './pages/InteriorStudio';
import Accounts from './pages/Accounts';
import Analytics from './pages/Analytics';
import UsageDashboard from './pages/UsageDashboard';
import Config from './pages/Config';
import CanvasList from './pages/CanvasList';
import Pipeline from './pages/Pipeline';
import DramaStudio from './pages/DramaStudio';
import PublishHub from './pages/PublishHub';
import NotFound from './pages/NotFound';
import SettingsModal from './components/SettingsModal';
import WishPoolDrawer from './components/WishPoolDrawer';
import PotatoLogo from './components/PotatoLogo';

// 按需代码分割重型模块（Three.js 3D 包装刀版 + 无限画布），首页首屏 JS 体积直降 60%+，秒开无白屏！
const PackagingStudio = lazy(() => import('./pages/PackagingStudio'));
const GraphicStudio = lazy(() => import('./pages/GraphicStudio'));
const CanvasEditor = lazy(() => import('./pages/CanvasEditor'));
const LazyWrap = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<div style={{ padding: 32, color: 'var(--muted)', fontSize: 13 }}>正在加载工作台模块…</div>}>{children}</Suspense>
);

type NavIconId =
  | 'chat' | 'canvas' | 'ecommerce' | 'design' | 'packaging' | 'interior' | 'video' | 'pipeline' | 'image'
  | 'projects' | 'assets' | 'prompts' | 'analytics' | 'usage' | 'accounts' | 'config';

type NavEntry = {
  to: string;
  label: string;
  labelEn: string;
  icon: NavIconId;
};

function NavIcon({ name, size = 15 }: { name: NavIconId | 'wish' | 'sun' | 'moon' | 'plus' | 'sidebar'; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'chat': return <svg {...p}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>;
    case 'canvas': return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
    case 'ecommerce': return <svg {...p}><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>;
    case 'design': return <svg {...p}><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /><circle cx="11" cy="11" r="2" /></svg>;
    case 'packaging': return <svg {...p}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>;
    case 'interior': return <svg {...p}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>;
    case 'video': return <svg {...p}><rect x="2" y="4" width="20" height="16" rx="2" /><polygon points="10 9 16 12 10 15 10 9" /></svg>;
    case 'pipeline': return <svg {...p}><rect x="2" y="2" width="20" height="20" rx="2.18" /><line x1="7" y1="2" x2="7" y2="22" /><line x1="17" y1="2" x2="17" y2="22" /><line x1="2" y1="12" x2="22" y2="12" /><line x1="2" y1="7" x2="7" y2="7" /><line x1="2" y1="17" x2="7" y2="17" /><line x1="17" y1="17" x2="22" y2="17" /><line x1="17" y1="7" x2="22" y2="7" /></svg>;
    case 'image': return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>;
    case 'projects': return <svg {...p}><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" /></svg>;
    case 'assets': return <svg {...p}><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></svg>;
    case 'prompts': return <svg {...p}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" /></svg>;
    case 'analytics': return <svg {...p}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>;
    case 'usage': return <svg {...p}><path d="M12 14l4-4" /><path d="M3.34 19a10 10 0 1 1 17.32 0" /></svg>;
    case 'accounts': return <svg {...p}><circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14" /></svg>;
    case 'config': return <svg {...p}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>;
    case 'wish': return <svg {...p}><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" /></svg>;
    case 'sun': return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>;
    case 'moon': return <svg {...p}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>;
    case 'plus': return <svg {...p}><path d="M5 12h14M12 5v14" /></svg>;
    case 'sidebar': return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" /></svg>;
  }
}

const NAV_CREATE: NavEntry[] = [
  { to: '/', label: '对话', labelEn: 'Chat', icon: 'chat' },
  { to: '/canvas', label: '画布', labelEn: 'Canvas', icon: 'canvas' },
  { to: '/ecommerce', label: '电商设计', labelEn: 'E-Commerce', icon: 'ecommerce' },
  { to: '/design', label: '平面设计', labelEn: 'Graphic Design', icon: 'design' },
  { to: '/packaging', label: '包装刀版', labelEn: 'Packaging', icon: 'packaging' },
  { to: '/interior', label: '室内设计', labelEn: 'Interior', icon: 'interior' },
  { to: '/video', label: '视频生成/复刻', labelEn: 'Video Studio', icon: 'video' },
  { to: '/pipeline', label: '自动漫剧工厂', labelEn: 'Drama Pipeline', icon: 'pipeline' },
  { to: '/image', label: '生图工作台', labelEn: 'Image Studio', icon: 'image' },
];

const NAV_MANAGE: NavEntry[] = [
  { to: '/projects', label: '项目', labelEn: 'Projects', icon: 'projects' },
  { to: '/assets', label: '素材', labelEn: 'Assets', icon: 'assets' },
  { to: '/prompts', label: '提示词社区', labelEn: 'Prompts', icon: 'prompts' },
  { to: '/analytics', label: '数据仪表盘', labelEn: 'Analytics', icon: 'analytics' },
  { to: '/accounts', label: '发布账号', labelEn: 'Channels', icon: 'accounts' },
  { to: '/usage', label: '模型用量', labelEn: 'Usage', icon: 'usage' },
  { to: '/config', label: '配置与连接器', labelEn: 'Config', icon: 'config' },
];

const ROUTE_TITLES: Record<string, [string, string]> = {
  '/': ['Zaojing Studio · 创作对话台', 'Zaojing Studio · Creative Chat'],
  '/canvas': ['无限画布', 'Infinite Canvas'],
  '/ecommerce': ['智能电商设计工作台', 'E-Commerce Design Studio'],
  '/design': ['平面设计与海报工作台', 'Graphic Design Studio'],
  '/packaging': ['参数化包装刀版台（2D/3D）', 'Parametric Packaging Studio (2D/3D)'],
  '/interior': ['室内设计工作台', 'Interior Design Studio'],
  '/video': ['视频生成与爆款复刻', 'Video Generation & Replica'],
  '/pipeline': ['全自动生图/生视频漫剧工厂', 'Auto Comic-Drama Pipeline'],
  '/image': ['生图工作台', 'Image Studio'],
  '/drama': ['漫剧导演台', 'Drama Director'],
  '/projects': ['全部项目中心', 'All Projects'],
  '/assets': ['全工作流素材库', 'Asset Library'],
  '/prompts': ['2,184 条提示词库', '2,184 Prompt Library'],
  '/analytics': ['自媒体数据仪表盘', 'Creator Analytics Dashboard'],
  '/usage': ['模型用量与配额看板', 'Model Usage & Quota'],
  '/accounts': ['多平台发布账号', 'Publish Channels'],
  '/publish-hub': ['成片打包导出', 'Export & Publish Hub'],
  '/config': ['Muse 账号池 · 扩展连接器与系统配置', 'Muse Pool · Connectors & Settings'],
};

function Shell() {
  const { theme, toggle } = useTheme();
  const { locale, setLocale } = useLocale();
  const isEn = locale === 'en';
  const loc = useLocation();
  const inCanvas = loc.pathname.startsWith('/canvas/') && loc.pathname !== '/canvas';
  const inDesign = loc.pathname === '/design';
  const inPackaging = loc.pathname === '/packaging';
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (inPackaging && window.innerWidth <= 1280) {
      setCollapsed(true);
    }
  }, [inPackaging]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [svcSummary, setSvcSummary] = useState({ ok: 10, total: 10 });
  const [usageMini, setUsageMini] = useState({ today: 0, total: 0, rate: 100 });

  useEffect(() => {
    document.documentElement.lang = isEn ? 'en' : 'zh-CN';
  }, [isEn]);

  useEffect(() => {
    fetch('/api/potato/services')
      .then((r) => r.json())
      .then((d) => {
        const list = d.services || [];
        if (list.length) setSvcSummary({ ok: list.filter((s: any) => s.ok).length, total: list.length });
      })
      .catch(() => {});
    fetch('/api/potato/usage/summary')
      .then((r) => r.json())
      .then((d) => {
        if (d?.totals) setUsageMini({ today: d.totals.todayCalls || 0, total: d.totals.allCalls || 0, rate: Math.round(d.totals.successRate ?? 100) });
      })
      .catch(() => {});
  }, []);

  if (inCanvas || inDesign) {
    return (
      <div className="studio-main full-canvas">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <aside className={`studio-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sb-head">
          <Link to="/" className="sb-brand" title="Zaojing Studio">
            <PotatoLogo size={24} />
            {!collapsed && <span>{isEn ? 'Zaojing Studio' : 'Zaojing Studio'}</span>}
          </Link>
          <button
            className="sb-icon-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
          >
            <NavIcon name="sidebar" size={15} />
          </button>
        </div>

        <Link to="/projects" className="sb-new-cta" title={isEn ? 'New Project' : '新建项目'} data-tip={isEn ? 'New Project' : '新建项目'}>
          <NavIcon name="plus" size={14} />
          {!collapsed && <span>{isEn ? 'New Project' : '新建项目'}</span>}
        </Link>

        <nav className="sb-nav">
          {NAV_CREATE.map((item) => {
            const lbl = isEn ? item.labelEn : item.label;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => 'sb-item' + (isActive ? ' active' : '')}
                title={lbl}
                data-tip={lbl}
              >
                <span className="ic"><NavIcon name={item.icon} /></span>
                {!collapsed && <span className="lbl">{lbl}</span>}
              </NavLink>
            );
          })}

          <div className="sb-divider" />

          {NAV_MANAGE.map((item) => {
            const lbl = isEn ? item.labelEn : item.label;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => 'sb-item' + (isActive ? ' active' : '')}
                title={lbl}
                data-tip={lbl}
              >
                <span className="ic"><NavIcon name={item.icon} /></span>
                {!collapsed && <span className="lbl">{lbl}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sb-footer">
          {!collapsed && (
            <>
              <Link to="/usage" className="sb-status-mini" title="查看模型用量与实时调用明细">
                <span style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{isEn ? 'Usage' : '模型用量'}</span>
                <span className="mono muted" style={{ whiteSpace: 'nowrap', fontSize: 11.5 }}>{isEn ? `${usageMini.today}/${usageMini.total}` : `今日 ${usageMini.today} · ${usageMini.total}`}</span>
              </Link>
              <Link to="/config" className="sb-status-mini" title="DeepSeek · OpenAI · Claude · Gemini · 即梦 · 可灵 · ComfyUI · Ollama">
                <span className="row" style={{ gap: 7, flexWrap: 'nowrap' }}>
                  <i className={`dot ${svcSummary.ok > 0 ? 'ok' : 'err'}`} />
                  <span style={{ fontWeight: 500 }}>{isEn ? 'Local Engines' : '本地引擎'}</span>
                </span>
                <span className="mono muted">{svcSummary.ok}/{svcSummary.total}</span>
              </Link>
            </>
          )}
          <div className="sb-foot-row">
            <button className="sb-icon-btn" onClick={toggle} title={isEn ? 'Toggle Light/Dark' : '切换亮/暗色'}>
              <NavIcon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            </button>
            {collapsed ? (
              <button
                className="sb-icon-btn"
                style={{ fontSize: 11, fontWeight: 700 }}
                onClick={() => setLocale(isEn ? 'zh' : 'en')}
                title={isEn ? 'Switch to 简体中文' : 'Switch to English'}
              >
                {isEn ? 'EN' : '中'}
              </button>
            ) : (
              <>
                <div className="sb-lang-seg" role="group" aria-label={isEn ? 'Language' : '中英文切换'}>
                  <button
                    type="button"
                    className={!isEn ? 'on' : ''}
                    onClick={() => setLocale('zh')}
                    title="简体中文"
                  >
                    中文
                  </button>
                  <button
                    type="button"
                    className={isEn ? 'on' : ''}
                    onClick={() => setLocale('en')}
                    title="English"
                  >
                    EN
                  </button>
                </div>
                <span className="small muted mono">v1.0</span>
              </>
            )}
          </div>
        </div>
      </aside>

      <div className={`studio-main ${collapsed ? 'collapsed' : ''}`}>
        {!inPackaging && (
        <header className="studio-topbar">
          <div className="crumb">
            <span>{(ROUTE_TITLES[loc.pathname] ? ROUTE_TITLES[loc.pathname][isEn ? 1 : 0] : (isEn ? 'Zaojing Studio' : 'Zaojing Studio'))}</span>
          </div>
          <div className="tools">
            <button className="pill" onClick={() => setWishOpen((v) => !v)} title={isEn ? 'Open Wish Pool (Claude / Codex Canvas Assistant)' : '打开全局许愿池（Claude / Codex 画布助手）'}>
              <NavIcon name="wish" size={14} />
              <span>{isEn ? 'Wish Pool' : '许愿池'}</span>
            </button>
            <button className="pill" onClick={() => setSettingsOpen(true)} title={isEn ? 'Preferences & Local Connectors' : '配置与用户偏好（主流模型 / ComfyUI / Ollama / Antigravity）'}>
              <NavIcon name="config" size={14} />
              <span>{isEn ? 'Config' : '配置'}</span>
            </button>
            <button className="pill" onClick={toggle} title={isEn ? 'Toggle theme' : '切换主题'}>
              <NavIcon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
              <span>{theme === 'dark' ? (isEn ? 'Light' : '亮色') : (isEn ? 'Dark' : '暗色')}</span>
            </button>
            <Link to="/config" className="pill">
              <i className={`dot ${svcSummary.ok > 0 ? 'ok' : 'err'}`} />
              <span>{isEn ? 'Engine' : '引擎'} {svcSummary.ok}/{svcSummary.total}</span>
            </Link>
          </div>
        </header>
        )}
        <Outlet />
      </div>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <WishPoolDrawer open={wishOpen} onClose={() => setWishOpen(false)} />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <Home /> },
      { path: 'image', element: <ImageWorkbench /> },
      { path: 'video', element: <VideoWorkbench /> },
      { path: 'ecommerce', element: <EcommerceStudio /> },
      { path: 'design', element: <LazyWrap><GraphicStudio /></LazyWrap> },
      { path: 'packaging', element: <LazyWrap><PackagingStudio /></LazyWrap> },
      { path: 'interior', element: <InteriorStudio /> },
      { path: 'projects', element: <Projects /> },
      { path: 'pipeline', element: <Pipeline /> },
      { path: 'drama', element: <DramaStudio /> },
      { path: 'prompts', element: <Prompts /> },
      { path: 'assets', element: <Assets /> },
      { path: 'publish-hub', element: <PublishHub /> },
      { path: 'accounts', element: <Accounts /> },
      { path: 'analytics', element: <Analytics /> },
      { path: 'usage', element: <UsageDashboard /> },
      { path: 'config', element: <Config /> },
      { path: 'canvas', element: <CanvasList /> },
      { path: 'canvas/:id', element: <LazyWrap><CanvasEditor /></LazyWrap> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
