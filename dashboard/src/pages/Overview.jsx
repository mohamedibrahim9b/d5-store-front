import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';
import { STATUS, STATUS_TONE } from '../constants.js';

export default function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/admin/stats/overview')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="err">{error}</div>;
  if (!data) return <p className="muted">جاري التحميل…</p>;

  return (
    <>
      <h1>نظرة عامة</h1>
      <div className="cards">
        <div className="card">
          <div className="k">أوردرات النهاردة</div>
          <div className="v">{data.today.orders}</div>
          <div className="s">بقيمة {money(data.today.value)}</div>
        </div>
        <div className="card">
          <div className="k">أوردرات مفتوحة</div>
          <div className="v">{data.openOrders}</div>
          <div className="s">محتاجة متابعة</div>
        </div>
        <div className="card">
          <div className="k">تم التسليم</div>
          <div className="v">{data.delivered.orders}</div>
          <div className="s">تحصيل {money(data.delivered.revenue)}</div>
        </div>
        <div className="card">
          <div className="k">إجمالي الأوردرات</div>
          <div className="v">{data.totalOrders}</div>
          <div className="s">من أول يوم</div>
        </div>
      </div>

      <h2>الأوردرات حسب الحالة</h2>
      <div className="cards">
        {STATUS.map(([key, label]) => (
          <div className="card" key={key}>
            <div className="k">
              <span className={'badge ' + (STATUS_TONE[key] || '')}>{label}</span>
            </div>
            <div className="v">{data.statusCounts[key] || 0}</div>
          </div>
        ))}
      </div>
    </>
  );
}
