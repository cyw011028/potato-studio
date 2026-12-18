import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="page" style={{ textAlign: 'center', paddingTop: 120 }}>
      <h1 className="page-title">页面不存在</h1>
      <p className="page-sub">你访问的地址没有对应页面。</p>
      <Link className="btn primary" to="/">回到首页</Link>
    </main>
  );
}
