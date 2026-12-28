/* ============================================================================
   D5 Store — مصدر واحد للأسعار والإعدادات.
   كل حاجة (اسم المتجر، الضريبة، الشحن، الكوبونات، المنتجات وأسعارها) بتيجي من
   الـAPI قبل ما المتجر يرسم. مفيش أي سعر مكتوب في ملفات الفرونت تاني.
   كمان بيوفّر window.__d5Quote: حساب السلة على السيرفر بنفس دالة الأوردر.
   ========================================================================== */
(function () {
  "use strict";
  var BASE = String(window.D5_API_BASE || "").replace(/\/+$/, "");
  var C = (window.COMMERCE_CONFIG = window.COMMERCE_CONFIG || {});

  window.__d5Ready = false;
  window.__d5Products = [];
  window.__d5Settings = null;

  function get(path) {
    if (!BASE) return Promise.resolve(null);
    return fetch(BASE + path)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  window.__d5Boot = Promise.all([get("/api/settings"), get("/api/products")]).then(function (res) {
    var s = res[0], p = res[1];
    if (s) {
      window.__d5Settings = s;
      if (s.storeName) C.storeName = s.storeName;
      if (s.currencyLabel) C.currency = s.currencyLabel;
      C.taxRate = Number(s.taxRate) || 0;
      C.whatsapp = s.whatsapp || "";
      C.freeShippingThreshold = Number(s.freeShippingThreshold) || 0;
      C.cities = Array.isArray(s.cities) ? s.cities : [];
      C.shipping = (s.shipping || [])
        .filter(function (x) { return x.active !== false; })
        .map(function (x) { return { id: x.id, name: x.name, price: Number(x.price) || 0 }; });
    }
    if (p && p.products) {
      window.__d5Products = p.products;
      var map = {};
      p.products.forEach(function (x) {
        map[x.nameAr] = {
          price: x.price,
          oldPrice: x.oldPrice,
          stock: x.available != null ? x.available : x.stock,
          desc: x.desc,
          sku: x.sku,
          glbPath: x.glbPath,
          slot: x.slot,
          category: x.category
        };
      });
      C.products = map;
    }
    window.__d5Ready = true;
    try { document.dispatchEvent(new CustomEvent("d5:ready")); } catch (e) {}
    return C;
  });

  /* حساب السلة على السيرفر: نفس دالة حساب الأوردر (أسعار + خصم + شحن + ضريبة) */
  window.__d5Quote = function (items, couponCode, shippingMethod) {
    if (!BASE) return Promise.resolve(null);
    return fetch(BASE + "/api/orders/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items || [],
        couponCode: couponCode || "",
        shippingMethod: shippingMethod || "standard"
      })
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  };
})();
