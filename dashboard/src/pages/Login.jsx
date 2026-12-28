import React, { useState } from 'react';
import { api, setSession, apiBase } from '../api.js';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api('/api/auth/login', { method: 'POST', body: { email, password }, auth: false });
      setSession(res.token, res.user);
      onLogin(res.user);
    } catch (err) {
      setError(err.message || 'تعذر تسجيل الدخول');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="login" onSubmit={submit}>
      <h1>دخول لوحة التحكم</h1>
      <p className="muted">متجر D5 — الأوردرات والمناديب والمنتجات</p>
      {error && <div className="err">{error}</div>}
      <label>الإيميل</label>
      <input style={{ width: '100%' }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      <label>كلمة السر</label>
      <input style={{ width: '100%' }} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="btn" style={{ width: '100%', marginTop: 18 }} disabled={busy}>
        {busy ? 'جاري الدخول…' : 'دخول'}
      </button>
      <p className="muted" style={{ fontSize: 11, marginTop: 16 }}>
        API: {apiBase()}
      </p>
    </form>
  );
}
