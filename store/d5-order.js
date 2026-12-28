/* ============================================================================
   D5 STORE ↔ SERVER BRIDGE
   Loaded after commerce.js. It does not change the 3D store or its cart logic;
   it only:
     1. keeps a session id and sends analytics events (page_view, product_view,
        add_to_cart, checkout_start) to the API,
     2. syncs product price/stock overrides from the database into the store,
     3. takes over the "تأكيد الطلب" submit: the order is created on the server
        (server-side price + tax + shipping + stock reservation), then the
        confirmation is rendered with the real order number.
   ========================================================================== */
(function () {
  "use strict";
  var BASE = String(window.D5_API_BASE || "").replace(/\/+$/, "");
  var SESSION_KEY = "d5_session_v1";
  var CART_KEY = "d5_cart_v1";
  var ORDERS_KEY = "d5_orders_v1";
  var PRICES_KEY = "d5_prices_v1";
  var STOCK_KEY = "d5_stock_v1";
  var lastOrder = null;
  var inFlight = false;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }
  var sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = uuid();
    localStorage.setItem(SESSION_KEY, sessionId);
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch (e) {
      return fallback;
    }
  }
  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  /* ---------------- analytics ---------------- */
  var queue = [];
  var timer = null;
  function flush() {
    timer = null;
    if (!BASE || !queue.length) return;
    var batch = queue.splice(0, 25);
    fetch(BASE + "/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: sessionId, events: batch }),
      keepalive: true,
    }).catch(function () {});
  }
  function track(type, extra) {
    if (!BASE) return;
    var ev = { type: type, ts: new Date().toISOString() };
    if (extra) for (var k in extra) ev[k] = extra[k];
    queue.push(ev);
    if (!timer) timer = setTimeout(flush, 1200);
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  /* ---------------- product sync (prices / stock from the database) ------- */
  function syncProducts() {
    if (!BASE) return;
    fetch(BASE + "/api/products")
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (!data || !data.products) return;
        var prices = readJson(PRICES_KEY, {});
        var stock = readJson(STOCK_KEY, {});
        data.products.forEach(function (p) {
          prices[p.nameAr] = p.price;
          stock[p.nameAr] = p.available;
        });
        writeJson(PRICES_KEY, prices);
        writeJson(STOCK_KEY, stock);
      })
      .catch(function () {});
  }

  /* ---------------- events from the existing store UI -------------------- */
  track("page_view", { meta: { path: location.pathname } });

  var lastViewed = "";
  function noteProductView() {
    var el = document.getElementById("inspectCardTitle");
    if (!el) return;
    var name = (el.textContent || "").trim();
    if (!name || name === lastViewed) return;
    lastViewed = name;
    var cfg = (window.COMMERCE_CONFIG && window.COMMERCE_CONFIG.products) || {};
    var p = cfg[name];
    track("product_view", { sku: p ? p.sku : name, meta: { name: name } });
  }
  new MutationObserver(noteProductView).observe(document.body, { childList: true, subtree: true, characterData: true });

  document.addEventListener(
    "click",
    function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.id === "inspectAddBtn" || t.closest("#inspectAddBtn")) {
        var nameEl = document.getElementById("inspectCardTitle");
        var name = nameEl ? nameEl.textContent.trim() : "";
        var cfg = (window.COMMERCE_CONFIG && window.COMMERCE_CONFIG.products) || {};
        var p = cfg[name];
        var qtyEl = document.getElementById("qVal");
        track("add_to_cart", { sku: p ? p.sku : name, meta: { name: name, qty: qtyEl ? Number(qtyEl.textContent) : 1 } });
      }
      if (t.id === "goCheckout") track("checkout_start", {});
    },
    true
  );

  /* ---------------- checkout: create the order on the server ------------- */
  function cartFromStorage() {
    return readJson(CART_KEY, []);
  }

  function money(n) {
    var cur = (window.COMMERCE_CONFIG && window.COMMERCE_CONFIG.currency) || "ر.س";
    return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + cur;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function showError(message) {
    var box = document.getElementById("d5OrderMsg");
    if (!box) {
      box = document.createElement("div");
      box.id = "d5OrderMsg";
      box.style.cssText =
        "margin:10px 0;padding:12px 14px;border:1px solid rgba(255,120,100,.6);background:rgba(120,30,20,.25);color:#FFD9D2;font-size:13.5px;line-height:1.7;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)";
      var form = document.getElementById("coForm");
      if (form) form.insertBefore(box, form.firstChild);
    }
    box.textContent = message;
    box.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function renderConfirmation(order) {
    var body = document.getElementById("shopBody");
    if (!body) return;
    var rows = order.items
      .map(function (i) {
        return (
          "<tr><td>" +
          esc(i.name) +
          (i.size ? " (" + esc(i.size) + ")" : "") +
          "</td><td>" +
          i.qty +
          "</td><td>" +
          money(i.price * i.qty) +
          "</td></tr>"
        );
      })
      .join("");
    body.innerHTML =
      '<div style="text-align:center;padding:10px"><div class="shop-ringbig">✓</div>' +
      '<h3 style="color:#f0d9a8">تم استلام طلبك</h3><p class="shop-muted">رقم الطلب: <b style="color:#fff">' +
      esc(order.orderNumber) +
      "</b><br>هنتواصل معاك على " +
      esc(order.customer.phone) +
      " لتأكيد الطلب</p></div>" +
      '<div class="shop-card"><table class="shop-t"><tr><th>المنتج</th><th>الكمية</th><th>السعر</th></tr>' +
      rows +
      "</table><div class=\"tot\"><div><span>المجموع الفرعي</span><span>" +
      money(order.subtotal) +
      "</span></div>" +
      (order.discount ? "<div><span>الخصم</span><span>-" + money(order.discount) + "</span></div>" : "") +
      "<div><span>الشحن</span><span>" +
      money(order.shippingCost) +
      "</span></div><div><span>الضريبة (١٥٪)</span><span>" +
      money(order.vat) +
      '</span></div><div class="grand"><span>الإجمالي</span><span>' +
      money(order.total) +
      "</span></div></div></div>" +
      '<div class="shop-card"><div class="shop-row"><b>تتبع الطلب</b><span class="badge">' +
      esc(order.statusAr || "") +
      '</span></div><p class="shop-muted">تقدر تتابع الطلب من تاب «تتبع طلب» برقم ' +
      esc(order.orderNumber) +
      " والجوال اللي كتبته.</p></div>" +
      '<button class="shop-btn" id="d5Continue">متابعة التسوق</button>';
    var btn = document.getElementById("d5Continue");
    if (btn)
      btn.onclick = function () {
        var ov = document.getElementById("shopOverlay");
        if (ov) ov.classList.remove("open");
        location.reload();
      };
  }

  function clearFieldErrors(form) {
    form.querySelectorAll(".d5-err").forEach(function (n) { n.remove(); });
    form.querySelectorAll(".shop-in").forEach(function (n) { n.style.borderColor = ""; });
  }

  function showFieldErrors(form, details, fallback) {
    clearFieldErrors(form);
    var first = null;
    var shown = 0;
    if (details && typeof details === "object") {
      Object.keys(details).forEach(function (field) {
        var el = form.querySelector('[name="' + field + '"]');
        if (!el) return;
        var note = document.createElement("div");
        note.className = "d5-err";
        note.textContent = details[field];
        note.style.cssText = "color:#FFB1A1;font-size:12.5px;margin:-4px 0 10px;line-height:1.6";
        el.style.borderColor = "rgba(255,120,100,.8)";
        el.parentNode.insertBefore(note, el.nextSibling);
        if (!first) first = el;
        shown += 1;
      });
    }
    if (shown) {
      if (first) first.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    showError(fallback || "مش عارفين نسجل الطلب دلوقتي، جرّب تاني.");
  }

  /* the city list has an "أخرى" option that reveals a free-text box */
  function wireCityOther() {
    var form = document.getElementById("coForm");
    if (!form || form.dataset.cityWired === "1") return;
    var select = form.querySelector('select[name="city"]');
    var wrap = form.querySelector("#cityOtherWrap");
    if (!select || !wrap) return;
    form.dataset.cityWired = "1";
    select.addEventListener("change", function () {
      wrap.style.display = select.value === "أخرى" ? "block" : "none";
    });
  }
  new MutationObserver(wireCityOther).observe(document.body, { childList: true, subtree: true });

  function submitOrder(form) {
    if (inFlight) return;
    var fd = new FormData(form);
    var cart = cartFromStorage();
    if (!cart.length) {
      showError("السلة فاضية.");
      return;
    }
    var payload = {
      sessionId: sessionId,
      idempotencyKey: uuid(),
      shippingMethod: fd.get("ship") || "standard",
      couponCode: (window.__d5Coupon || "") + "",
      customer: {
        name: fd.get("name") || "",
        phone: fd.get("phone") || "",
        email: fd.get("email") || "",
        city: (fd.get("city") === "أخرى" ? (fd.get("cityOther") || "").trim() : fd.get("city") || ""),
        district: fd.get("district") || "",
        address: fd.get("address") || "",
        notes: fd.get("notes") || "",
      },
      items: cart.map(function (i) {
        return { sku: i.sku, qty: i.qty, size: i.size || "", color: i.colorName || "" };
      }),
    };

    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "جاري إرسال الطلب…";
    }
    inFlight = true;

    fetch(BASE + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": payload.idempotencyKey },
      body: JSON.stringify(payload),
    })
      .then(function (r) {
        return r.json().then(function (data) {
          return { ok: r.ok, status: r.status, data: data };
        });
      })
      .then(function (res) {
        inFlight = false;
        if (!res.ok) {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "تأكيد الطلب";
          }
          var err = (res.data && res.data.error) || {};
          var msg = err.message || "مش عارفين نسجل الطلب دلوقتي، جرّب تاني.";
          showFieldErrors(form, err.details, msg);
          return;
        }
        var order = res.data.order;
        lastOrder = order;

        /* keep the on-device history + admin tab working as before */
        var orders = readJson(ORDERS_KEY, []);
        orders.unshift({
          number: order.orderNumber,
          date: order.createdAt || new Date().toISOString(),
          status: "جديد",
          items: cart.slice(),
          totals: {
            sub: order.subtotal,
            disc: order.discount,
            shipping: order.shippingCost,
            tax: order.vat,
            total: order.total,
            shipName: "",
          },
          shipping: "",
          customer: payload.customer,
          payment: "الدفع عند الاستلام",
          serverStatus: order.status,
        });
        writeJson(ORDERS_KEY, orders.slice(0, 50));
        writeJson(CART_KEY, []);
        var liveCart = window.__commerce && window.__commerce.cart;
        if (liveCart && liveCart.length) liveCart.length = 0;

        renderConfirmation(order);
      })
      .catch(function () {
        inFlight = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "تأكيد الطلب";
        }
        showError("مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني — طلبك لسه في السلة.");
      });
  }

  document.addEventListener(
    "submit",
    function (e) {
      if (!e.target || e.target.id !== "coForm") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      submitOrder(e.target);
    },
    true
  );


  /* coupon code is tracked so the server can validate it */
  document.addEventListener(
    "click",
    function (e) {
      if (e.target && e.target.id === "applyCoupon") {
        var input = document.getElementById("coupon");
        window.__d5Coupon = input ? input.value.trim().toUpperCase() : "";
      }
    },
    true
  );

  window.__d5 = { track: track, sessionId: sessionId, apiBase: BASE, get lastOrder() { return lastOrder; } };
  syncProducts();
})();
