/* Customer guidance (2026-12-20 user order): step-by-step Arabic
   instructions with animated gold chevrons pointing at the exact
   thing to use, so the client never gets lost. Shows once per
   session per area; the "إرشادات" pill reopens it any time.
   ANCHORED (2026-12-21 user order): the chevrons do NOT move with
   the viewer — for a target inside the 3D scene (central screen,
   a shelf product) their world position is projected to the screen
   every frame, so they stay fixed on that object while the client
   walks/looks, scale a little with distance, and disappear when
   the object leaves the view. For a UI button (joystick, basket)
   they stay glued to that button. Zero external requests,
   pointer-events only on the card buttons. */
(function () {
  "use strict";
  var isShowroom = /showroom(\.html|\/)/.test(location.pathname);
  var area = isShowroom ? "showroom" : "hall";
  /* anchor: {dom: selector, dx, dy} = glued to a UI element;
     {world: name} = fixed on a 3D object; null = no arrow. */
  var STEPS = isShowroom ? [
    { t: "اتحرك من هنا", d: "اسحب الزر الدائري اللي تحت على الشمال في الاتجاه اللي عايز تمشي فيه.", anchor: { dom: "#joystick", dx: 100, dy: -100, land: { dx: 155, dy: 0, rot: 180 } }, rot: 135 },
    { t: "بص حواليك", d: "اسحب الشاشة نفسها يمين وشمال عشان تلف وتشوف المنتجات. وبإصبعين قرّب وبعّد عشان تتقدم وترجع بسرعة.", anchor: null, rot: 0 },
    { t: "اختار منتج", d: "قرّب من أي منتج على الرفوف (لحد ٣ متر منه) ودوس عليه عشان تشوفه عن قرب.", anchor: { world: "product" }, rot: 90 },
    { t: "حطه في السلة", d: "من بطاقة المنتج دوس «أضف للسلة» وهيتحط فعلًا جوه السلة اللي قدامك. السلة تشيل أي عدد، وكل ما تزود المنتجات تصغر سنة عشان تساع.", anchor: { world: "product" }, rot: 90 },
    { t: "السلة هنا", d: "زر «السلة» اللي فوق على الشمال بيظهرها ويخفيها، وجنبه عدد اللي حطيته فيها. وزر «رجوع للقاعة» فوق على اليمين بيرجعك للقاعة.", anchor: { dom: "#apparelBasketToggle", dx: 100, dy: 85, land: { dx: 175, dy: 38, rot: 225 } }, rot: 225 }
  ] : [
    { t: "اتحرك من هنا", d: "اسحب الزر الدائري اللي تحت على الشمال في الاتجاه اللي عايز تمشي فيه جوه القاعة.", anchor: { dom: "#joy", dx: 100, dy: -100, land: { dx: 155, dy: 0, rot: 180 } }, rot: 135 },
    { t: "بص حواليك", d: "اسحب الشاشة نفسها يمين وشمال عشان تلف وتشوف أقسام المعرض. وبإصبعين قرّب وبعّد عشان تتقدم وترجع بسرعة.", anchor: null, rot: 0 },
    { t: "اختار القسم", d: "قرّب من الشاشة اللي في النص ودوس عليها عشان تفتح اختيار الأقسام.", anchor: { world: "screen" }, rot: 90 },
    { t: "ادخل القسم", d: "اختار بطاقة القسم اللي عايزه وبعدين دوس ENTER عشان تدخل وتشوف منتجاته.", anchor: { world: "screen" }, rot: 90 }
  ];

  var style = document.createElement("style");
  style.textContent = [
    /* three big stacked chevrons pointing at the target (user sketch
       2026-12-20: 3 large chevrons above the central screen, pointing
       down at it); the container rotates per step, chevrons pulse in
       sequence toward the target */
    "#guideArrow{position:fixed;z-index:14;width:134.4px;height:80px;margin:-40px 0 0 -67.2px;",
    /* no left/top transition: position is re-projected every frame
       from the anchored target, a transition would make it lag */
    "pointer-events:none;opacity:0;transition:opacity .25s;",
    "filter:drop-shadow(0 0 10px rgba(240,210,154,.75)) drop-shadow(0 3px 8px rgba(0,0,0,.65))}",
    "#guideArrow.show{opacity:1}",
    "#guideArrow .ga-in{width:100%;height:100%;animation:gaBounce 1s ease-in-out infinite}",
    "#guideArrow svg{width:100%;height:100%;overflow:visible}",
    "#guideArrow polyline{fill:none;stroke:#F0D29A;stroke-width:17;stroke-linecap:round;",
    "stroke-linejoin:round;animation:gaPulse 1s ease-in-out infinite}",
    "#guideArrow polyline:nth-child(2){animation-delay:.16s}",
    "#guideArrow polyline:nth-child(3){animation-delay:.32s}",
    "@keyframes gaBounce{0%,100%{transform:translateX(0)}50%{transform:translateX(14px)}}",
    "@keyframes gaPulse{0%,100%{opacity:.35}50%{opacity:1}}",
    /* card top-left (user order 2026-12-21), below the top button row
       (basket/help pills) so it never covers them */
    "#guideCard{position:fixed;z-index:13;left:calc(12px + env(safe-area-inset-left));top:calc(100px + env(safe-area-inset-top));",
    /* border-box + near-full portrait width: the old 100vw-150px
       content-box card was narrower than dots+3 buttons, so the
       last button (التالي) spilled outside the box on iPhone */
    "box-sizing:border-box;width:min(340px,calc(100vw - 24px));direction:rtl;text-align:right;",
    "background:linear-gradient(155deg,rgba(36,30,24,.92),rgba(22,18,15,.95));",
    "border:1px solid rgba(212,184,131,.55);border-radius:18px;padding:14px 16px 12px;",
    "color:#f3e7d7;font-family:Tahoma,'Segoe UI',system-ui,sans-serif;",
    "box-shadow:0 14px 40px rgba(0,0,0,.55);opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s linear .3s}",
    "#guideCard.show{opacity:1;visibility:visible;transition:opacity .3s}",
    "#guideCard h3{margin:0 0 4px;font-size:16px;color:#F0D29A}",
    "#guideCard p{margin:0 0 10px;font-size:13.5px;line-height:1.65}",
    "#guideCard .g-row{display:flex;align-items:center;gap:6px}",
    "#guideCard .g-dots{flex:1;display:flex;gap:5px;justify-content:flex-start}",
    "#guideCard .g-dot{width:7px;height:7px;border-radius:50%;background:rgba(240,210,154,.3)}",
    "#guideCard .g-dot.on{background:#F0D29A}",
    "#guideCard button{min-height:34px;padding:6px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;flex:none;",
    "border:1px solid rgba(212,184,131,.5);background:rgba(255,255,255,.06);color:#e8dcc8;font-size:13px}",
    "#guideCard button.g-next{background:linear-gradient(135deg,#e6cf9e,#c49f60);color:#1b1612;font-weight:700;border-color:transparent}",
    "#guideHelp{position:fixed;z-index:13;top:calc(56px + env(safe-area-inset-top));",
    "left:calc(14px + env(safe-area-inset-left));min-height:34px;padding:7px 12px;border-radius:999px;",
    "border:1px solid rgba(212,184,131,.45);background:rgba(24,18,14,.78);color:#e8dcc8;",
    "font-size:12.5px;cursor:pointer;font-family:Tahoma,'Segoe UI',system-ui,sans-serif;",
    "box-shadow:0 6px 22px rgba(0,0,0,.45)}",
    "body.inspect-open #guideCard,body.inspect-open #guideArrow,body.inspect-open #guideHelp{display:none!important}",
    "@media (max-width:640px){#guideCard{width:min(340px,calc(100vw - 24px));padding:12px 14px 10px}}"
  ].join("");
  document.head.appendChild(style);

  var arrow = document.createElement("div");
  arrow.id = "guideArrow";
  arrow.innerHTML = '<div class="ga-in"><svg viewBox="0 0 168 100" aria-hidden="true">' +
    '<polyline points="18,14 54,50 18,86"/>' +
    '<polyline points="66,14 102,50 66,86"/>' +
    '<polyline points="114,14 150,50 114,86"/></svg></div>';
  document.body.appendChild(arrow);

  var card = document.createElement("div");
  card.id = "guideCard";
  card.setAttribute("role", "dialog");
  card.innerHTML =
    '<h3 id="guideTitle"></h3><p id="guideText"></p>' +
    '<div class="g-row"><div class="g-dots" id="guideDots"></div>' +
    '<button type="button" id="guideSkip">تخطي</button>' +
    '<button type="button" id="guidePrev">السابق</button>' +
    '<button type="button" class="g-next" id="guideNext">التالي</button></div>';
  document.body.appendChild(card);

  var help = document.createElement("button");
  help.type = "button";
  help.id = "guideHelp";
  help.textContent = "؟ إرشادات";
  help.title = "إرشادات الاستخدام";
  document.body.appendChild(help);

  var idx = 0, open = false;
  var dotsEl = card.querySelector("#guideDots");
  STEPS.forEach(function () {
    var d = document.createElement("span");
    d.className = "g-dot";
    dotsEl.appendChild(d);
  });

  /* ---- anchored arrow positioning ---- */
  var productAnchor = null; /* fixed world point above one shelf product */
  function worldTarget(name) {
    if (name === "screen") return { x: 0, y: 2.22, z: 0.02 }; /* just above the central console screen */
    if (name === "product") {
      if (productAnchor) return productAnchor;
      var slots = window.SHOWROOM_PRODUCT_SLOTS || [];
      var best = null, bestScore = 1e9;
      for (var i = 0; i < slots.length; i++) {
        var p = slots[i] && slots[i].position;
        if (!p || p.z < -3) continue;
        /* side-wall shelves: only the far bays are inside the narrow
           portrait view from the entry, so prefer the smallest angle
           from the entry view centre, at a readable height */
        var score = Math.atan2(Math.abs(p.x), p.z + 4.15) * 10 +
          Math.abs(p.y - 1.45) * 0.5;
        if (score < bestScore) { bestScore = score; best = p; }
      }
      if (best) productAnchor = { x: best.x, y: best.y + 0.62, z: best.z };
      return productAnchor;
    }
    return null;
  }
  function projectWorld(name) {
    try {
      var t = worldTarget(name);
      if (!t || typeof BABYLON === "undefined") return null;
      /* hall: camera/scene are top-level lexicals; showroom exposes a hook */
      /* NOTE: locals must NOT be named camera/scene — a hoisted
         `var camera` in this function shadows the hall's top-level
         lexical camera, typeof then reads the empty local and the
         hall arrow never showed (user report 2026-12-21). */
      var cs = window.__guideCamScene ? window.__guideCamScene() :
        (typeof camera !== "undefined" && typeof scene !== "undefined" ? { camera: camera, scene: scene } : null);
      if (!cs || !cs.camera || !cs.scene) return null;
      var cam = cs.camera, scn = cs.scene;
      var vec = new BABYLON.Vector3(t.x, t.y, t.z);
      var toT = vec.subtract(cam.position);
      var dist = toT.length();
      if (dist < 0.4) return null;
      var fwd = cam.getTarget().subtract(cam.position).normalize();
      if (BABYLON.Vector3.Dot(fwd, toT.scale(1 / dist)) < 0.30) return null; /* behind / far off-axis */
      var engine = scn.getEngine();
      var rw = engine.getRenderWidth(), rh = engine.getRenderHeight();
      var proj = BABYLON.Vector3.Project(vec, BABYLON.Matrix.Identity(),
        scn.getTransformMatrix(), cam.viewport.toGlobal(rw, rh));
      var rect = engine.getRenderingCanvas().getBoundingClientRect();
      var x = rect.left + proj.x * rect.width / rw;
      var y = rect.top + proj.y * rect.height / rh;
      if (x < -70 || x > window.innerWidth + 70 || y < -50 || y > window.innerHeight + 50) return null;
      var scale = Math.max(0.7, Math.min(1.25, 8 / dist));
      return { x: x, y: y, scale: scale, dist: dist };
    } catch (e) { return null; }
  }
  function updateArrow() {
    if (!open) return;
    var s = STEPS[idx], a = s.anchor, pos = null, rot = s.rot;
    if (a && a.dom) {
      var el = document.querySelector(a.dom);
      /* landscape: card sits top-left, so DOM arrows move clear of it */
      var off = (a.land && window.innerWidth > window.innerHeight) ? a.land : a;
      if (off.rot != null) rot = off.rot;
      if (el) {
        var r = el.getBoundingClientRect();
        if (r.width > 0) pos = { x: r.left + r.width / 2 + off.dx, y: r.top + r.height / 2 + off.dy, scale: 1 };
      }
    } else if (a && a.world) {
      pos = projectWorld(a.world);
    }
    if (pos) {
      arrow.style.left = pos.x + "px";
      arrow.style.top = pos.y + "px";
      arrow.style.transform = "rotate(" + rot + "deg) scale(" + pos.scale + ")";
      arrow.classList.add("show");
    } else {
      arrow.classList.remove("show"); /* target out of view: arrow goes with it */
    }
    window.__guideArrowState = { step: idx, anchor: a ? (a.world || a.dom) : null,
      visible: !!pos, x: pos ? Math.round(pos.x) : null, y: pos ? Math.round(pos.y) : null,
      scale: pos ? +pos.scale.toFixed(2) : null };
  }
  var rafId = 0;
  function anchorLoop() {
    if (!open) { rafId = 0; return; }
    updateArrow();
    rafId = requestAnimationFrame(anchorLoop);
  }

  function render() {
    var s = STEPS[idx];
    card.querySelector("#guideTitle").textContent = (idx + 1) + " / " + STEPS.length + " — " + s.t;
    card.querySelector("#guideText").textContent = s.d;
    card.querySelector("#guidePrev").style.visibility = idx === 0 ? "hidden" : "visible";
    card.querySelector("#guideNext").textContent = idx === STEPS.length - 1 ? "تمام، فهمت" : "التالي";
    var dots = dotsEl.children;
    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle("on", i === idx);
    updateArrow();
    window.__guideStep = idx;
  }
  function show(from) {
    idx = from || 0;
    open = true;
    render();
    card.classList.add("show");
    if (!rafId) rafId = requestAnimationFrame(anchorLoop);
    window.__guideOpen = true;
  }
  function hide() {
    open = false;
    card.classList.remove("show");
    arrow.classList.remove("show");
    window.__guideOpen = false;
    try { sessionStorage.setItem("guideSeen_" + area, "1"); } catch (e) {}
  }
  card.querySelector("#guideNext").addEventListener("click", function () {
    if (idx >= STEPS.length - 1) hide();
    else { idx++; render(); }
  });
  card.querySelector("#guidePrev").addEventListener("click", function () {
    if (idx > 0) { idx--; render(); }
  });
  card.querySelector("#guideSkip").addEventListener("click", hide);
  help.addEventListener("click", function () { open ? hide() : show(0); });

  window.__showGuide = function () { show(0); };
  window.__guideOpen = false;

  var force = /[?&]guide=1/.test(location.search);
  var seen = false;
  try { seen = sessionStorage.getItem("guideSeen_" + area) === "1"; } catch (e) {}
  if (force || !seen) {
    /* wait for the scene loader to lift so the arrow points at the
       real controls, not the loading screen */
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      var loader = document.getElementById(isShowroom ? "loading" : "loader");
      var loaderGone = !loader || loader.classList.contains("done") ||
        getComputedStyle(loader).visibility === "hidden" ||
        getComputedStyle(loader).opacity === "0";
      if (loaderGone || tries > 480) {
        clearInterval(wait);
        setTimeout(function () { show(0); }, 600);
      }
    }, 250);
  }
})();
