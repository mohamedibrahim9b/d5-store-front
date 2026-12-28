import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const empty = {
  storeName: '',
  whatsapp: '',
  taxRate: 0.15,
  freeShippingThreshold: 0,
  shipping: [],
  discounts: {},
  cities: [],
};

export default function Settings() {
  const [s, setS] = useState(empty);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [citiesText, setCitiesText] = useState('');
  const [discountText, setDiscountText] = useState('');

  const load = () =>
    api('/api/admin/settings')
      .then((r) => {
        const v = r.settings || {};
        setS({ ...empty, ...v, shipping: v.shipping || [], discounts: v.discounts || {}, cities: v.cities || [] });
        setCitiesText((v.cities || []).join('، '));
        setDiscountText(
          Object.keys(v.discounts || {})
            .map((k) => k + '=' + Math.round(Number(v.discounts[k]) * 100))
            .join('، ')
        );
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const parseDiscounts = (text) => {
    const out = {};
    String(text || '')
      .split(/[،,\n]/)
      .map((x) => x.trim())
      .filter(Boolean)
      .forEach((pair) => {
        const [code, pct] = pair.split('=');
        if (!code || pct === undefined) return;
        const rate = Number(String(pct).replace('%', '').trim()) / 100;
        if (rate > 0 && rate <= 1) out[code.trim().toUpperCase()] = Math.round(rate * 10000) / 10000;
      });
    return out;
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const body = {
        storeName: s.storeName,
        whatsapp: s.whatsapp,
        taxRate: Number(s.taxRate),
        freeShippingThreshold: Number(s.freeShippingThreshold) || 0,
        shipping: (s.shipping || []).map((x) => ({
          id: x.id,
          name: x.name,
          price: Number(x.price) || 0,
          active: x.active !== false,
        })),
        cities: citiesText
          .split(/[،,\n]/)
          .map((c) => c.trim())
          .filter(Boolean),
        discounts: parseDiscounts(discountText),
      };
      const r = await api('/api/admin/settings', { method: 'PATCH', body });
      setS({ ...s, ...r.settings });
      setMsg('تم الحفظ.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const setShip = (i, patch) => {
    const next = s.shipping.slice();
    next[i] = { ...next[i], ...patch };
    setS({ ...s, shipping: next });
  };

  return (
    <>
      <h1>إعدادات المتجر</h1>
      {error && <div className="err">{error}</div>}
      {msg && <div className="ok">{msg}</div>}

      <form onSubmit={save}>
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>عام</h2>
          <div className="row">
            <div>
              <label>اسم المتجر</label>
              <input value={s.storeName} onChange={(e) => setS({ ...s, storeName: e.target.value })} />
            </div>
            <div>
              <label>رقم واتساب المتجر</label>
              <input
                value={s.whatsapp}
                onChange={(e) => setS({ ...s, whatsapp: e.target.value })}
                placeholder="9665xxxxxxxx"
              />
            </div>
            <div>
              <label>نسبة الضريبة (٪)</label>
              <input
                type="number"
                step="0.1"
                style={{ width: 110 }}
                value={Math.round(Number(s.taxRate) * 1000) / 10}
                onChange={(e) => setS({ ...s, taxRate: Number(e.target.value) / 100 })}
              />
            </div>
            <div>
              <label>شحن مجاني فوق (ر.س)</label>
              <input
                type="number"
                style={{ width: 130 }}
                value={s.freeShippingThreshold || 0}
                onChange={(e) => setS({ ...s, freeShippingThreshold: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2 style={{ marginTop: 0 }}>طرق التوصيل</h2>
          <table>
            <thead>
              <tr>
                <th>الاسم</th>
                <th>السعر</th>
                <th>مفعّلة</th>
              </tr>
            </thead>
            <tbody>
              {(s.shipping || []).map((x, i) => (
                <tr key={x.id || i}>
                  <td data-label="الاسم">
                    <input value={x.name || ''} onChange={(e) => setShip(i, { name: e.target.value })} />
                  </td>
                  <td data-label="السعر">
                    <input
                      type="number"
                      style={{ width: 100 }}
                      value={x.price}
                      onChange={(e) => setShip(i, { price: Number(e.target.value) })}
                    />
                  </td>
                  <td data-label="مفعّلة">
                    <input
                      type="checkbox"
                      checked={x.active !== false}
                      onChange={(e) => setShip(i, { active: e.target.checked })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="panel">
          <h2 style={{ marginTop: 0 }}>كوبونات الخصم</h2>
          <label>كل كوبون بصيغة الكود=النسبة٪ (مثال: WELCOME10=10، VIP15=15)</label>
          <input style={{ width: '100%' }} value={discountText} onChange={(e) => setDiscountText(e.target.value)} />
        </div>

        <div className="panel">
          <h2 style={{ marginTop: 0 }}>المدن</h2>
          <label>مفصولة بفاصلة</label>
          <input style={{ width: '100%' }} value={citiesText} onChange={(e) => setCitiesText(e.target.value)} />
        </div>

        <button className="btn" disabled={saving}>
          {saving ? 'جاري الحفظ…' : 'حفظ الإعدادات'}
        </button>
      </form>
    </>
  );
}
