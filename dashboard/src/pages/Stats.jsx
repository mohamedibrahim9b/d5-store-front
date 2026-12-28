import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';

function Card({ k, v, s }) {
  return (
    <div className="card">
      <div className="k">{k}</div>
      <div className="v">{v}</div>
      {s ? <div className="s">{s}</div> : null}
    </div>
  );
}

export default function Stats() {
  const [days, setDays] = useState(30);
  const [funnel, setFunnel] = useState(null);
  const [products, setProducts] = useState(null);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    Promise.all([
      api('/api/admin/stats/funnel?days=' + days),
      api('/api/admin/stats/products?days=' + days),
      api('/api/admin/stats/agents'),
    ])
      .then(([f, p, a]) => { setFunnel(f); setProducts(p); setAgents(a.agents); })
      .catch((e) => setError(e.message));
  }, [days]);

  return (
    <>
      <h1>الإحصائيات</h1>
      {error && <div className="err">{error}</div>}
      <div className="row">
        <label style={{ margin: 0 }}>المدة</label>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>٧ أيام</option>
          <option value={30}>٣٠ يوم</option>
          <option value={90}>٩٠ يوم</option>
        </select>
      </div>

      {funnel && (
        <>
          <h2>المسار</h2>
          <div className="cards">
            <Card k="جلسات" v={funnel.sessions} />
            <Card k="شاهدوا منتجات" v={funnel.viewed} />
            <Card k="حطوا في السلة" v={funnel.addedToCart} />
            <Card k="بدأوا الإتمام" v={funnel.startedCheckout} />
            <Card k="عملوا أوردر" v={funnel.ordered} s={'تحويل ' + funnel.conversionRate + '٪'} />
          </div>
          <div className="cards" style={{ marginTop: 12 }}>
            <Card k="دخلوا ومشتروش" v={funnel.browsedNoOrder} />
            <Card k="حطوا في السلة ومشتروش" v={funnel.cartNoOrder} />
            <Card k="وصلوا للدفع ومشتروش" v={funnel.checkoutNoOrder} />
          </div>
        </>
      )}

      {products && (
        <>
          <h2>المنتجات</h2>
          <div className="grid2">
            <div className="panel">
              <h2 style={{ marginTop: 0 }}>الأكتر بيعًا</h2>
              <table>
                <thead><tr><th>المنتج</th><th>قطع</th><th>قيمة</th></tr></thead>
                <tbody>
                  {products.sold.map((p) => (<tr key={p._id}><td data-label="المنتج">{p.name || p._id}</td><td data-label="قطع">{p.qty}</td><td data-label="قيمة">{money(p.value)}</td></tr>))}
                </tbody>
              </table>
            </div>
            <div className="panel">
              <h2 style={{ marginTop: 0 }}>الأكتر مشاهدة</h2>
              <table>
                <thead><tr><th>SKU</th><th>مشاهدات</th></tr></thead>
                <tbody>
                  {products.views.map((p) => (<tr key={p._id}><td data-label="المنتج">{p._id}</td><td data-label="مشاهدات">{p.count}</td></tr>))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <h2>أداء المناديب</h2>
      <div className="panel">
        <table>
          <thead><tr><th>المندوب</th><th>المدينة</th><th>أوردرات</th><th>تسليم</th><th>ملغي/مرتجع</th><th>نسبة التسليم</th></tr></thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.id}><td data-label="المندوب">{a.name}</td><td data-label="المدينة">{a.city || '—'}</td><td data-label="استلم">{a.assigned}</td><td data-label="سلّم">{a.delivered}</td><td data-label="رجع">{a.cancelled}</td><td data-label="نسبة التسليم">{a.deliveryRate}٪</td></tr>
            ))}
            {!agents.length && (<tr><td colSpan={6} className="muted">مفيش مناديب لسه.</td></tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}
