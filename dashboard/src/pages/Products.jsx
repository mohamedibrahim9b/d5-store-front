import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';

const empty = { nameAr: '', sku: '', price: '', stock: '', desc: '', glbPath: '', slot: '', category: '' };

export default function Products() {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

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

  const add = async (e) => {
    e.preventDefault();
    setError('');
    setSaved('');
    setBusy(true);
    try {
      await api('/api/admin/products', {
        method: 'POST',
        body: {
          nameAr: form.nameAr,
          sku: form.sku,
          price: Number(form.price) || 0,
          stock: Number(form.stock) || 0,
          desc: form.desc,
          glbPath: form.glbPath,
          slot: form.slot === '' ? null : Number(form.slot),
          category: form.category,
        },
      });
      setSaved('تمت إضافة: ' + form.nameAr);
      setForm(empty);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <h1>المنتجات</h1>
      {error && <div className="err">{error}</div>}
      {saved && <div className="ok">{saved}</div>}

      <form className="panel" onSubmit={add}>
        <h3 style={{ marginTop: 0 }}>إضافة منتج جديد</h3>
        <div className="grid2">
          <label>اسم المنتج *
            <input value={form.nameAr} onChange={set('nameAr')} placeholder="مثال: حذاء جري أزرق" />
          </label>
          <label>الرمز (SKU) *
            <input value={form.sku} onChange={set('sku')} placeholder="SH-RN-BLU" />
          </label>
          <label>السعر (ر.س) *
            <input type="number" value={form.price} onChange={set('price')} placeholder="449" />
          </label>
          <label>الستوك
            <input type="number" value={form.stock} onChange={set('stock')} placeholder="10" />
          </label>
          <label>التصنيف
            <input value={form.category} onChange={set('category')} placeholder="أحذية رياضية" />
          </label>
          <label>مكانه في القاعة (١–١٢٠)
            <input type="number" min="1" max="120" value={form.slot} onChange={set('slot')} placeholder="فاضي = أوتوماتيك" />
          </label>
        </div>
        <label>ملف الموديل 3D (GLB)
          <input value={form.glbPath} onChange={set('glbPath')} placeholder="assets/products/shelf/02-shoe-blue-running-shelf.glb" />
        </label>
        <label>الوصف
          <input value={form.desc} onChange={set('desc')} placeholder="سطر واحد يظهر في بطاقة المنتج" />
        </label>
        <p className="muted">لو المنتج مالوش ملف GLB، هيظهر في المتجر وأسعاره بتتحسب عادي، بس مش هيقف في القاعة.</p>
        <button className="btn" disabled={busy}>{busy ? 'جاري الإضافة…' : 'إضافة المنتج'}</button>
      </form>

      <div className="panel">
        <table>
          <thead>
            <tr><th>المنتج</th><th>SKU</th><th>السعر</th><th>الستوك</th><th>المتاح</th><th>ملف الموديل</th><th>المكان</th><th>الحالة</th></tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.sku}>
                <td data-label="المنتج">{p.nameAr}</td>
                <td data-label="SKU" className="muted">{p.sku}</td>
                <td data-label="السعر"><input type="number" style={{ width: 90 }} defaultValue={p.price} onBlur={(e) => Number(e.target.value) !== p.price && save(p, { price: Number(e.target.value) })} /></td>
                <td data-label="الستوك"><input type="number" style={{ width: 80 }} defaultValue={p.stock} onBlur={(e) => Number(e.target.value) !== p.stock && save(p, { stock: Number(e.target.value) })} /></td>
                <td data-label="المتاح">{p.available}</td>
                <td data-label="ملف الموديل"><input defaultValue={p.glbPath || ''} placeholder="GLB" style={{ width: 230 }} onBlur={(e) => e.target.value !== (p.glbPath || '') && save(p, { glbPath: e.target.value })} /></td>
                <td data-label="المكان"><input type="number" min="1" max="120" defaultValue={p.slot || ''} placeholder="تلقائي" style={{ width: 80 }} onBlur={(e) => Number(e.target.value || 0) !== Number(p.slot || 0) && save(p, { slot: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                <td data-label="الحالة"><button className="btn small alt" onClick={() => save(p, { active: !p.active })}>{p.active ? 'مفعّل' : 'موقوف'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">التعديل بيتم لما تخرج من الخانة. الأسعار هنا هي اللي بتتحسب في الأوردر، والمتجر بيقراها من نفس المكان.</p>
      </div>
    </>
  );
}
