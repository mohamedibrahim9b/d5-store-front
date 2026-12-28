import React, { useEffect, useState } from 'react';
import { api, clearSession, getUser, getToken } from './api.js';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import Orders from './pages/Orders.jsx';
import Agents from './pages/Agents.jsx';
import Products from './pages/Products.jsx';
import Stats from './pages/Stats.jsx';
import Settings from './pages/Settings.jsx';
import Account from './pages/Account.jsx';
import AgentApp from './pages/AgentApp.jsx';

const BOTTOM_ICONS = { overview: '🏠', orders: '🧾', agents: '🛵', products: '📦', settings: '⚙️' };

const PAGES = [
  ['overview', 'نظرة عامة'],
  ['orders', 'الأوردرات'],
  ['agents', 'المناديب'],
  ['products', 'المنتجات'],
  ['stats', 'الإحصائيات'],
  ['settings', 'الإعدادات'],
];

export default function App() {
  const [user, setUser] = useState(getUser());
  const [page, setPage] = useState((location.hash || '#overview').slice(1));
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onHash = () => { setPage((location.hash || '#overview').slice(1)); window.scrollTo(0, 0); };
    const onUnauthorized = () => setUser(null);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('d5:unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('d5:unauthorized', onUnauthorized);
    };
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api('/api/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!user) return <Login onLogin={setUser} />;

  const logout = () => {
    clearSession();
    setUser(null);
  };

  if (user.role === 'agent') return <AgentApp user={user} onLogout={logout} />;

  /* أي تنقّل بين الصفحات يبدأ من أول الصفحة (هو والكونتينرات اللي جواها) */
  const toTop = () => {
    try {
      window.scrollTo(0, 0);
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      document.querySelectorAll('.main, .panel, .drawer, [data-scroll]').forEach((el) => { el.scrollTop = 0; });
    } catch (e) { /* ignore */ }
  };

  const go = (p) => {
    location.hash = '#' + p;
    setPage(p);
    setDrawerOpen(false);
    toTop();
    setTimeout(toTop, 0);
  };

  const current = PAGES.find(([id]) => id === page) || PAGES[0];
  const titleLabel = page === 'account' ? 'الحساب' : current[1];

  return (
    <div className="app">
      <header className="topbar">
        <button className="iconbtn menu-btn" aria-label="القائمة" onClick={() => setDrawerOpen(true)}>
          ☰
        </button>
        <div className="topbar-title">
          D5 Store
          <small>
            لوحة التحكم · {titleLabel}
          </small>
        </div>
      </header>

      {drawerOpen && <div className="backdrop" onClick={() => setDrawerOpen(false)} />}
      <aside className={'drawer' + (drawerOpen ? ' open' : '')} aria-hidden={!drawerOpen}>
        <div className="drawer-head">
          <div>
            <b>D5 Store</b>
            <small>لوحة التحكم</small>
          </div>
          <button className="iconbtn" aria-label="إغلاق" onClick={() => setDrawerOpen(false)}>
            ✕
          </button>
        </div>
        <nav className="drawer-nav">
          {PAGES.map(([id, label]) => (
            <button key={id} className={'navbtn' + (page === id ? ' on' : '')} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="drawer-foot">
          <div className="muted">
            {user.name}
            <br />
            <span style={{ fontSize: 11 }}>{user.email}</span>
          </div>
          <button className={'navbtn' + (page === 'account' ? ' on' : '')} onClick={() => go('account')}>
            الحساب وكلمة السر
          </button>
          <button className="navbtn" onClick={logout}>
            خروج
          </button>
        </div>
      </aside>

      <nav className="bottomnav" aria-label="تنقل">
        {PAGES.filter(([id]) => id !== 'stats').map(([id, label]) => (
          <button key={id} className={page === id ? 'on' : ''} onClick={() => go(id)}>
            <span className="bn-ic">{BOTTOM_ICONS[id] || '•'}</span>
            <span className="bn-lb">{label}</span>
          </button>
        ))}
        <button className={page === 'account' ? 'on' : ''} onClick={() => go('account')}>
          <span className="bn-ic">👤</span>
          <span className="bn-lb">الحساب</span>
        </button>
      </nav>

      <main className="main">
        {page === 'overview' && <Overview />}
        {page === 'orders' && <Orders />}
        {page === 'agents' && <Agents />}
        {page === 'products' && <Products />}
        {page === 'stats' && <Stats />}
        {page === 'settings' && <Settings />}
        {page === 'account' && <Account user={user} />}
      </main>
    </div>
  );
}
