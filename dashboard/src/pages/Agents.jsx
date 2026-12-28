import React, { useEffect, useState } from 'react';
import { api, dateTime } from '../api.js';

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', city: '', password: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => api('/api/admin/agents').then((r) => setAgents(r.agents)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api('/api/admin/agents', { method: 'POST', body: form });
      setMsg('تم إضافة المندوب. سلّمه الإيميل وكلمة السر المؤقتة.');
      setForm({ name: '', email: '', phone: '', city: '', password: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggle = async (a) => {
    setError('');
    try {
      await api('/api/admin/agents/' + a.id, { method: 'PATCH', body: { active: !a.active } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h1>المناديب</h1>
      {error && <div className="err">{error}</div>}
      {msg && <div className="ok">{msg}</div>}
      <div className="panel">
        <table>
          <thead>
            <tr><th>الاسم</th><th>الإيميل</th><th>المدينة</th><th>الجوال</th><th>مستلم / مسلّم / ملغي</th><th>آخر دخول</th><th>الحالة</th><th /></tr>
          </thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.id}>
                <td data-label="الاسم">{a.name}</td>
                <td data-label="الإيميل" className="muted">{a.email}</td>
                <td data-label="المدينة">{a.city || '—'}</td>
                <td data-label="الجوال" className="muted">{a.phone || '—'}</td>
                <td data-label="استلم / سلّم / رجع">{a.stats.assigned} / {a.stats.delivered} / {a.stats.cancelled}</td>
                <td data-label="آخر دخول" className="muted">{a.lastLoginAt ? dateTime(a.lastLoginAt) : '—'}</td>
                <td data-label="الحالة"><span className={'badge ' + (a.active ? 'green' : 'red')}>{a.active ? 'مفعّل' : 'موقوف'}</span></td>
                <td data-label=""><button className="btn small alt" onClick={() => toggle(a)}>{a.active ? 'إيقاف' : 'تفعيل'}</button></td>
              </tr>
            ))}
            {!agents.length && (<tr><td colSpan={8} className="muted">مفيش مناديب لسه.</td></tr>)}
          </tbody>
        </table>
      </div>

      <h2>إضافة مندوب</h2>
      <form className="panel" onSubmit={create}>
        <div className="row">
          <div><label>الاسم *</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label>الإيميل *</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div><label>الجوال</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="05xxxxxxxx" /></div>
          <div><label>المدينة</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="الرياض" /></div>
          <div><label>كلمة سر مبدئية (٨+ حروف) *</label><input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
          <button className="btn">إضافة</button>
        </div>
      </form>
    </>
  );
}
