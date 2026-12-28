import React, { useCallback, useEffect, useState } from 'react';
import { api, money, dateTime } from '../api.js';
import { STATUS_AR, STATUS_TONE } from '../constants.js';
import Account from './Account.jsx';

export default function AgentApp({ user, onLogout }) {
  const [available, setAvailable] = useState([]);
  const [active, setActive] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const load = useCallback(() => {
    Promise.all([api('/api/agent/orders/available'), api('/api/agent/orders/mine')])
      .then(([a, m]) => {
        setAvailable(a.orders);
        setActive(m.active);
        setHistory(m.history);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const claim = async (id) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api('/api/agent/orders/' + id + '/claim', { method: 'POST' });
      setMsg('الطلب بقى معاك. كلّم العميل وأكّد العنوان.');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const closeOrder = async (id, status) => {
    let reason = '';
    if (status === 'returned') {
      reason = window.prompt('سبب الرفض / الارتجاع؟') || '';
      if (!reason) return;
    }
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await api('/api/agent/orders/' + id + '/status', { method: 'POST', body: { status, reason } });
      setMsg(status === 'delivered' ? 'تم تسجيل التسليم.' : 'تم تسجيل الارتجاع.');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const card = (o, mine) => (
    <div className="card order-card" key={o.id}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <b>{o.orderNumber}</b>
        <span className={'badge ' + (STATUS_TONE[o.status] || '')}>{STATUS_AR[o.status]}</span>
      </div>
      <div className="muted" style={{ marginTop: 6 }}>
        {o.customer.city} · {o.items.reduce((s, i) => s + i.qty, 0)} قطعة · {money(o.total)} (تحصيل)
      </div>
      {mine ? (
        <>
          <div className="muted" style={{ marginTop: 8 }}>
            {o.customer.name} — {o.customer.district ? o.customer.district + '، ' : ''}
            {o.customer.address}
            {o.customer.notes ? ' · ' + o.customer.notes : ''}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <a className="btn small alt" href={'tel:' + o.customer.phone}>
              اتصال {o.customer.phone}
            </a>
            <button className="btn small" disabled={busy} onClick={() => closeOrder(o.id, 'delivered')}>
              تم التسليم
            </button>
            <button className="btn small alt" disabled={busy} onClick={() => closeOrder(o.id, 'returned')}>
              رفض / مرتجع
            </button>
          </div>
        </>
      ) : (
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn small" disabled={busy} onClick={() => claim(o.id)}>
            استلم الطلب
          </button>
          <span className="muted">بيانات العميل تظهر بعد الاستلام</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-title">
          D5 Store
          <small>
            شاشة المندوب · {user.name}
            {user.city ? ' · ' + user.city : ''}
          </small>
        </div>
        <button className="btn small alt" onClick={() => setShowAccount((v) => !v)}>
          {showAccount ? 'رجوع' : 'الحساب'}
        </button>
        <button className="btn small alt" onClick={onLogout}>
          خروج
        </button>
      </header>

      <main className="main">
        {showAccount && <Account user={user} onDone={() => setShowAccount(false)} />}
        {!showAccount && error && <div className="err">{error}</div>}
        {msg && <div className="ok">{msg}</div>}

        <h1>طلبات متاحة في مدينتك</h1>
        {!showAccount && !available.length && <p className="muted">مفيش طلبات متاحة دلوقتي.</p>}
        {!showAccount && available.map((o) => card(o, false))}

        {!showAccount && <h2>الطلبات اللي معاك</h2>}
        {!showAccount && !active.length && <p className="muted">مفيش طلبات مفتوحة معاك.</p>}
        {!showAccount && active.map((o) => card(o, true))}

        {!showAccount && history.length > 0 && (
          <>
            <h2>آخر طلباتك</h2>
            <div className="panel">
              <table>
                <thead>
                  <tr>
                    <th>الطلب</th>
                    <th>المدينة</th>
                    <th>الإجمالي</th>
                    <th>الحالة</th>
                    <th>آخر تحديث</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((o) => (
                    <tr key={o.id}>
                      <td>{o.orderNumber}</td>
                      <td>{o.customer.city}</td>
                      <td>{money(o.total)}</td>
                      <td>
                        <span className={'badge ' + (STATUS_TONE[o.status] || '')}>{STATUS_AR[o.status]}</span>
                      </td>
                      <td className="muted">{dateTime(o.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
