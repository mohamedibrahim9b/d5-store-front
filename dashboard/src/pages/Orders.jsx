import React, { useCallback, useEffect, useState } from 'react';
import { api, money, dateTime } from '../api.js';
import { STATUS, STATUS_AR, STATUS_TONE, NEXT_STATUS } from '../constants.js';

export default function Orders() {
  const [filters, setFilters] = useState({ status: '', city: '', q: '' });
  const [data, setData] = useState({ orders: [], total: 0 });
  const [selected, setSelected] = useState(null);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.city) params.set('city', filters.city);
    if (filters.q) params.set('q', filters.q);
    params.set('limit', '50');
    api('/api/admin/orders?' + params.toString())
      .then((r) => setData(r))
      .catch((e) => setError(e.message));
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api('/api/admin/agents').then((r) => setAgents(r.agents)).catch(() => {});
  }, []);

  const open = async (id) => {
    try {
      const r = await api('/api/admin/orders/' + id);
      setSelected(r.order);
    } catch (e) {
      setError(e.message);
    }
  };

  const act = async (path, body, method = 'PATCH') => {
    setBusy(true);
    setError('');
    try {
      const r = await api(path, { method, body });
      setSelected(r.order);
      load();
    } catch (e) {
      setError(e.message + (e.details ? ' — ' + JSON.stringify(e.details) : ''));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>الأوردرات</h1>
      {error && <div className="err">{error}</div>}
      <div className="row">
        <div>
          <label>الحالة</label>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">الكل</option>
            {STATUS.map(([k, l]) => (<option key={k} value={k}>{l}</option>))}
          </select>
        </div>
        <div>
          <label>المدينة</label>
          <input value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} placeholder="الرياض" />
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label>بحث (رقم طلب / جوال / اسم)</label>
          <input style={{ width: '100%' }} value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <p className="muted">{data.total} أوردر</p>
          <table>
            <thead>
              <tr><th>الطلب</th><th>العميل</th><th>المدينة</th><th>المندوب</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id} onClick={() => open(o.id)} style={{ cursor: 'pointer' }}>
                  <td data-label="الأوردر">{o.orderNumber}</td>
                  <td data-label="العميل">{o.customer.name}<br /><span className="muted">{o.customer.phone}</span></td>
                  <td data-label="المدينة">{o.customer.city}</td>
                  <td data-label="المندوب">{o.agentId && o.agentId.name ? o.agentId.name : <span className="muted">—</span>}</td>
                  <td data-label="الإجمالي">{money(o.total)}</td>
                  <td data-label="الحالة"><span className={'badge ' + (STATUS_TONE[o.status] || '')}>{STATUS_AR[o.status]}</span></td>
                  <td data-label="التاريخ" className="muted">{dateTime(o.createdAt)}</td>
                </tr>
              ))}
              {!data.orders.length && (<tr><td colSpan={7} className="muted">مفيش أوردرات بالفلتر ده.</td></tr>)}
            </tbody>
          </table>
        </div>

        <div className="panel">
          {!selected && <p className="muted">اختار أوردر من الجدول تشوف تفاصيله وتغيّر حالته.</p>}
          {selected && (
            <>
              <h2 style={{ marginTop: 0 }}>{selected.orderNumber}</h2>
              <p className="muted">
                {selected.customer.name} · {selected.customer.phone}<br />
                {selected.customer.city} — {selected.customer.district} — {selected.customer.address}
                {selected.customer.notes ? (<><br />ملاحظات: {selected.customer.notes}</>) : null}
              </p>
              <table>
                <tbody>
                  {selected.items.map((i) => (
                    <tr key={i.sku + i.size + i.color}>
                      <td data-label="المنتج">{i.name}{i.size ? ' · ' + i.size : ''}{i.color ? ' · ' + i.color : ''}</td>
                      <td data-label="الكمية">{i.qty}</td>
                      <td data-label="القيمة">{money(i.price * i.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted">
                المجموع {money(selected.subtotal)} · خصم {money(selected.discount)} · شحن {money(selected.shippingCost)} · ضريبة {money(selected.vat)}
              </p>
              <div className="card">
                <div className="k">الإجمالي (دفع عند الاستلام)</div>
                <div className="v">{money(selected.total)}</div>
              </div>

              <label>تغيير الحالة</label>
              <div className="row">
                {(NEXT_STATUS[selected.status] || []).map((s) => (
                  <button key={s} className="btn small alt" disabled={busy}
                    onClick={() => {
                      const reason = s === 'cancelled' || s === 'returned' ? window.prompt('سبب الإلغاء / الارتجاع؟') || '' : '';
                      if ((s === 'cancelled' || s === 'returned') && !reason) return;
                      act('/api/admin/orders/' + selected.id + '/status', { status: s, reason });
                    }}>
                    {STATUS_AR[s]}
                  </button>
                ))}
                {!(NEXT_STATUS[selected.status] || []).length && <span className="muted">الطلب مقفول.</span>}
              </div>

              <label>توزيع على مندوب</label>
              <div className="row">
                <select id="assignAgent" disabled={busy || ['delivered', 'cancelled', 'returned'].includes(selected.status)} defaultValue="">
                  <option value="">اختار مندوب</option>
                  {agents.map((a) => (<option key={a.id} value={a.id}>{a.name} — {a.city || 'بدون مدينة'}</option>))}
                </select>
                <button className="btn small" disabled={busy}
                  onClick={() => {
                    const el = document.getElementById('assignAgent');
                    if (!el || !el.value) return;
                    act('/api/admin/orders/' + selected.id + '/assign', { agentId: el.value }, 'POST');
                  }}>
                  توزيع
                </button>
              </div>

              <h2>السجل</h2>
              <ul className="timeline">
                {(selected.timeline || []).map((t, idx) => (
                  <li key={idx}>
                    <b>{STATUS_AR[t.status] || t.status}</b> — {dateTime(t.at)} <span className="muted">({t.by})</span>
                    {t.note ? <div className="muted">{t.note}</div> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </>
  );
}
