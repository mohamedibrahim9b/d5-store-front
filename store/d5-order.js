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
  var PHONE_KEY = "d5_customer_phone_v1";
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
      '</span></div><p class="shop-muted">طلبك محفوظ برقم ' +
      esc(order.orderNumber) +
      ' على الجوال اللي كتبته. تقدر تشوفه وتتابعه في أي وقت من زرار «طلباتي» جوه القاعة.</p></div>' +
      '<button class="shop-btn" id="d5SeeOrders">شوف طلباتي</button>' +
      '<button class="shop-btn alt" id="d5Continue">متابعة التسوق</button>';
    var see = document.getElementById("d5SeeOrders");
    if (see) see.onclick = function () { if (window.__commerce) window.__commerce.open("track"); };
    var btn = document.getElementById("d5Continue");
    if (btn)
      btn.onclick = function () {
        var ov = document.getElementById("shopOverlay");
        if (ov) ov.classList.remove("open");
        location.reload();
      };
  }

  /* a calm one-line note: orders are tied to the phone number */
  var PHONE_NOTE = "طلباتك مرتبطة برقم الجوال، فلو غيّرت الرقم هتبدأ من جديد ومش هتلاقي طلباتك القديمة.";
  function addPhoneNote() {
    var form = document.getElementById("coForm");
    if (!form || form.dataset.phoneNote === "1") return;
    var phone = form.querySelector('[name="phone"]');
    if (!phone) return;
    form.dataset.phoneNote = "1";
    var note = document.createElement("div");
    note.className = "shop-muted";
    note.style.cssText = "margin:-6px 0 10px;font-size:11.5px;line-height:1.6";
    note.textContent = PHONE_NOTE;
    phone.parentNode.insertBefore(note, phone.nextSibling);
  }
  new MutationObserver(addPhoneNote).observe(document.body, { childList: true, subtree: true });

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
        try { localStorage.setItem(PHONE_KEY, payload.customer.phone); } catch (e) {}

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

  /* ---------------- "طلباتي": the customer's own orders ---------------- */
  function fmtDate(d) {
    try {
      return new Date(d).toLocaleString("ar-SA-u-nu-latn", { dateStyle: "short", timeStyle: "short" });
    } catch (e) {
      return String(d || "");
    }
  }

  var STATUS_AR = {
    new: "جديد",
    awaiting_confirm: "بانتظار التأكيد",
    confirmed: "مؤكد",
    assigned: "مع المندوب",
    out_for_delivery: "في الطريق",
    delivered: "تم التسليم",
    cancelled: "ملغي",
    returned: "مرتجع"
  };

  var STATUS_COLOR = {
    delivered: "#A8E6A1",
    cancelled: "#FFB1A1",
    returned: "#FFB1A1",
    out_for_delivery: "#9FD0FF",
    assigned: "#9FD0FF",
    confirmed: "#9FD0FF",
    awaiting_confirm: "#E8C98F",
    new: "#E8C98F"
  };

  function orderCard(o) {
    var color = STATUS_COLOR[o.status] || "#E8C98F";
    return (
      '<div class="shop-card" data-order="' + esc(o.orderNumber) + '">' +
      '<div class="shop-row"><b>' + esc(o.orderNumber) + '</b><span class="badge" style="color:' + color + '">' + esc(o.statusAr || o.status) + "</span></div>" +
      '<div class="shop-muted">' + fmtDate(o.createdAt) + " · " + money(o.total) + (o.itemsCount ? " · " + o.itemsCount + " قطعة" : "") + "</div>" +
      '<button class="shop-btn alt" data-details="' + esc(o.orderNumber) + '" style="margin-top:10px">تفاصيل</button>' +
      "</div>"
    );
  }

  function showDetails(body, orderNumber, phone) {
    var card = body.querySelector('[data-order="' + orderNumber + '"]');
    if (!card) return;
    card.innerHTML = '<div class="shop-muted">جاري التحميل…</div>';
    fetch(BASE + "/api/orders/track?orderNumber=" + encodeURIComponent(orderNumber) + "&phone=" + encodeURIComponent(phone))
      .then(function (r) {
        return r.json().then(function (d) {
          return { ok: r.ok, data: d };
        });
      })
      .then(function (res) {
        if (!res.ok || !res.data.order) {
          card.innerHTML = '<div class="shop-muted">' + esc((res.data.error && res.data.error.message) || "تعذر تحميل الطلب") + "</div>";
          return;
        }
        var o = res.data.order;
        var rows = o.items
          .map(function (i) {
            return "<tr><td>" + esc(i.name) + (i.size ? " (" + esc(i.size) + ")" : "") + "</td><td>" + i.qty + "</td><td>" + money(i.price * i.qty) + "</td></tr>";
          })
          .join("");
        var steps = (o.timeline || [])
          .map(function (t) {
            return "<li style='padding:4px 0;border-bottom:1px dashed rgba(223,185,124,.18)'>" + fmtDate(t.at) + " — " + esc(STATUS_AR[t.status] || t.status) + "</li>";
          })
          .join("");
        card.innerHTML =
          '<div class="shop-row"><b>' + esc(o.orderNumber) + '</b><span class="badge" style="color:' + (STATUS_COLOR[o.status] || "#E8C98F") + '">' + esc(o.statusAr) + "</span></div>" +
          '<div class="shop-muted">' + esc(o.customer.city) + " · " + fmtDate(o.createdAt) + "</div>" +
          '<table class="shop-t"><tr><th>المنتج</th><th>الكمية</th><th>السعر</th></tr>' + rows + "</table>" +
          '<div class="tot"><div><span>الشحن</span><span>' + money(o.shippingCost) + "</span></div>" +
          "<div><span>الضريبة</span><span>" + money(o.vat) + '</span></div><div class="grand"><span>الإجمالي</span><span>' + money(o.total) + "</span></div></div>" +
          '<div class="shop-muted" style="margin-top:8px">مسار الطلب:</div><ul style="list-style:none;padding:0;margin:6px 0 0;font-size:12.5px">' + steps + "</ul>" +
          '<button class="shop-btn alt" data-back="' + esc(o.orderNumber) + '">رجوع للقائمة</button>';
        var back = card.querySelector("[data-back]");
        if (back)
          back.onclick = function () {
            window.__d5MyOrders(body);
          };
      })
      .catch(function () {
        card.innerHTML = '<div class="shop-muted">مفيش اتصال بالسيرفر.</div>';
      });
  }

  function wireCards(body, phone) {
    var nodes = body.querySelectorAll("[data-details]");
    for (var i = 0; i < nodes.length; i++) {
      (function (b) {
        b.onclick = function () {
          showDetails(body, b.getAttribute("data-details"), phone);
        };
      })(nodes[i]);
    }
  }

  function askPhone(body) {
    body.innerHTML =
      '<div class="shop-card"><h3 style="color:#f0d9a8;margin-top:0">طلباتي</h3>' +
      '<p class="shop-muted">اكتب رقم الجوال اللي طلبت بيه، ونعرضلك طلباتك.</p>' +
      '<label class="shop-l">رقم الجوال *</label><input class="shop-in" id="d5PhoneIn" inputmode="tel" placeholder="05xxxxxxxx">' +
      '<div class="shop-muted" style="margin:-6px 0 10px;font-size:11.5px;line-height:1.6">' + PHONE_NOTE + "</div>" +
      '<div id="d5PhoneErr" class="shop-muted" style="color:#FFB1A1"></div>' +
      '<button class="shop-btn" id="d5PhoneGo">اعرض طلباتي</button></div>';
    body.querySelector("#d5PhoneGo").onclick = function () {
      var v = (body.querySelector("#d5PhoneIn").value || "").trim();
      if (!v) {
        body.querySelector("#d5PhoneErr").textContent = "اكتب رقم الجوال";
        return;
      }
      try {
        localStorage.setItem(PHONE_KEY, v);
      } catch (e) {}
      window.__d5MyOrders(body);
    };
  }

  window.__d5MyOrders = function (body) {
    var phone = savedPhone();
    if (!phone) return askPhone(body);
    body.innerHTML = '<div class="shop-card shop-muted">جاري تحميل طلباتك…</div>';
    fetch(BASE + "/api/orders/mine?phone=" + encodeURIComponent(phone))
      .then(function (r) {
        return r.json().then(function (d) {
          return { ok: r.ok, data: d };
        });
      })
      .then(function (res) {
        if (!res.ok) {
          body.innerHTML =
            '<div class="shop-card"><p class="shop-muted">' + esc((res.data.error && res.data.error.message) || "تعذر تحميل الطلبات") + "</p>" +
            '<button class="shop-btn alt" id="d5RetryPhone">جرّب رقم تاني</button></div>';
          body.querySelector("#d5RetryPhone").onclick = function () {
            try {
              localStorage.removeItem(PHONE_KEY);
            } catch (e) {}
            askPhone(body);
          };
          return;
        }
        var orders = res.data.orders || [];
        var head =
          '<div class="shop-card"><div class="shop-row"><h3 style="margin:0;color:#f0d9a8">طلباتي</h3>' +
          '<button class="del" id="d5ChangePhone">تغيير الجوال</button></div>' +
          '<div class="shop-muted">الجوال: ' + esc(phone) + " · " + orders.length + " طلب</div></div>";
        var list = orders.length
          ? orders.map(orderCard).join("")
          : '<div class="shop-card shop-muted">مفيش طلبات على الرقم ده لحد الآن.</div>';
        body.innerHTML = head + list;
        body.querySelector("#d5ChangePhone").onclick = function () {
          try {
            localStorage.removeItem(PHONE_KEY);
          } catch (e) {}
          askPhone(body);
        };
        wireCards(body, phone);
      })
      .catch(function () {
        body.innerHTML = '<div class="shop-card shop-muted">مفيش اتصال بالسيرفر. جرّب تاني.</div>';
      });
  };

  function savedPhone() {
    try {
      return localStorage.getItem(PHONE_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  /* top button next to the cart */
  function addMyOrdersButton() {
    if (document.getElementById("d5OrdersBtn")) return;
    var btn = document.createElement("button");
    btn.id = "d5OrdersBtn";
    btn.type = "button";
    btn.textContent = "طلباتي";
    btn.style.cssText =
      "position:fixed;top:calc(14px + env(safe-area-inset-top));left:14px;z-index:40;border:none;" +
      "background:linear-gradient(160deg,rgba(38,29,18,.92),rgba(14,11,7,.94));color:#FAF1DF;padding:11px 16px;" +
      "font:700 14px system-ui;cursor:pointer;" +
      "clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);" +
      "box-shadow:inset 0 0 0 1px rgba(223,185,124,.45),0 0 18px rgba(245,200,120,.18)";
    btn.onclick = function () {
      if (window.__commerce) window.__commerce.open("track");
    };
    document.body.appendChild(btn);
    if (window.matchMedia && window.matchMedia("(max-width:640px)").matches) {
      btn.style.top = "auto";
      btn.style.bottom = "calc(18px + env(safe-area-inset-bottom))";
      btn.style.left = "16px";
      btn.style.minHeight = "52px";
    }
  }
  addMyOrdersButton();

  window.__d5 = { track: track, sessionId: sessionId, apiBase: BASE, get lastOrder() { return lastOrder; } };
  syncProducts();
})();
