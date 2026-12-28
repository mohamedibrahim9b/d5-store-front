import React, { useEffect, useState } from 'react';
import { api, clearSession, getUser, getToken } from './api.js';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import Orders from './pages/Orders.jsx';
import Agents from './pages/Agents.jsx';
import Products from './pages/Products.jsx';
import Stats from './pages/Stats.jsx';

const PAGES = [
  ['overview', 'نظرة عامة'],
  ['orders', 'الأوردرات'],
  ['agents', 'المناديب'],
  ['products', 'المنتجات'],
  ['stats', 'الإحصائيات'],
];

export default function App() {
  const [user, setUser] = useState(getUser());
  const [page, setPage] = useState((location.hash || '#overview').slice(1));

  useEffect(() => {
    const onHash = () => setPage((location.hash || '#overview').slice(1));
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

  if (!user) return <Login onLogin={setUser} />;

  const go = (p) => {
    location.hash = '#' + p;
    setPage(p);
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          D5 Store
          <small>لوحة التحكم</small>
        </div>
        {PAGES.map(([id, label]) => (
          <button key={id} className={'navbtn' + (page === id ? ' on' : '')} onClick={() => go(id)}>
            {label}
          </button>
        ))}
        <div className="spacer" />
        <div className="muted" style={{ padding: '0 6px 8px' }}>
          {user.name}
          <br />
          <span style={{ fontSize: 11 }}>{user.email}</span>
        </div>
        <button
          className="navbtn"
          onClick={() => {
            clearSession();
            setUser(null);
          }}
        >
          خروج
        </button>
      </aside>
      <main className="main">
        {page === 'overview' && <Overview />}
        {page === 'orders' && <Orders />}
        {page === 'agents' && <Agents />}
        {page === 'products' && <Products />}
        {page === 'stats' && <Stats />}
      </main>
    </div>
  );
}
