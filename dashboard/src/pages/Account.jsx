import React, { useState } from 'react';
import { api } from '../api.js';

export default function Account({ user, onDone }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (next.length < 8) return setError('كلمة السر الجديدة لازم ٨ حروف على الأقل.');
    if (next !== again) return setError('كلمتين السر مش متطابقين.');
    setBusy(true);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      setMsg('تم تغيير كلمة السر.');
      setCurrent('');
      setNext('');
      setAgain('');
      if (onDone) setTimeout(onDone, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>الحساب</h1>
      <p className="muted">
        {user.name} · {user.email} · {user.role === 'admin' ? 'أدمن' : 'مندوب'}
      </p>
      {error && <div className="err">{error}</div>}
      {msg && <div className="ok">{msg}</div>}
      <form className="panel" onSubmit={submit} style={{ maxWidth: 420 }}>
        <h2 style={{ marginTop: 0 }}>تغيير كلمة السر</h2>
        <label>كلمة السر الحالية</label>
        <input style={{ width: '100%' }} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <label>كلمة السر الجديدة</label>
        <input style={{ width: '100%' }} type="password" value={next} onChange={(e) => setNext(e.target.value)} />
        <label>تأكيد كلمة السر الجديدة</label>
        <input style={{ width: '100%' }} type="password" value={again} onChange={(e) => setAgain(e.target.value)} />
        <button className="btn" style={{ marginTop: 16 }} disabled={busy}>
          {busy ? 'جاري الحفظ…' : 'تغيير كلمة السر'}
        </button>
      </form>
    </>
  );
}
