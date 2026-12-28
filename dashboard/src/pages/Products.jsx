import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';

export default function Products() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const load = () => api('/api/admin/products').then((r) => setProducts(r.products)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const save = async (p, patch) => {
    setError('');
    setSaved('');
    try {
      await api('/api/admin/products/' + encodeURIComponent(p.sku), { method: 'PATCH', body: patch });
      setSaved('تم الحفظ: ' + p.nameAr);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h1>المنتجات</h1>
      {error && <div className="err">{error}</div>}
      {saved && <div className="ok">{saved}</div>}
      <div className="panel">
        <table>
          <thead>
            <tr><th>المنتج</th><th>SKU</th><th>السعر</th><th>الستوك</th><th>محجوز</th><th>المتاح</th><th>الحالة</th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.sku}>
                <td>{p.nameAr}</td>
                <td className="muted">{p.sku}</td>
                <td><input type="number" style={{ width: 90 }} defaultValue={p.price} onBlur={(e) => Number(e.target.value) !== p.price && save(p, { price: Number(e.target.value) })} /></td>
                <td><input type="number" style={{ width: 80 }} defaultValue={p.stock} onBlur={(e) => Number(e.target.value) !== p.stock && save(p, { stock: Number(e.target.value) })} /></td>
                <td className="muted">{p.stock - p.available}</td>
                <td>{p.available}</td>
                <td><button className="btn small alt" onClick={() => save(p, { active: !p.active })}>{p.active ? 'مفعّل' : 'موقوف'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">التعديل بيتم لما تخرج من الخانة. الأسعار هنا هي اللي بتتحسب في الأوردر.</p>
      </div>
    </>
  );
}
