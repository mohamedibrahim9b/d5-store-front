/* ============================================================================
   D5 STORE — light analytics for the main hall (index.html).
   The showroom already tracks through d5-order.js; this file only makes sure a
   visitor who lands in the hall and leaves without entering the section is
   still counted (page_view), so "دخلوا ومشتروش" is not missing those people.
   ========================================================================== */
(function () {
  "use strict";
  var BASE = String(window.D5_API_BASE || "").replace(/\/+$/, "");
  var SESSION_KEY = "d5_session_v1";
  var sessionId = null;
  try {
    sessionId = localStorage.getItem(SESSION_KEY);
    if (!sessionId) {
      sessionId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
      localStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch (e) {
    sessionId = "s-" + Date.now().toString(36);
  }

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
      keepalive: true
    }).catch(function () {});
  }

  function track(type, extra) {
    if (!BASE) return;
    var ev = { type: type, ts: new Date().toISOString() };
    if (extra) for (var k in extra) ev[k] = extra[k];
    queue.push(ev);
    if (!timer) timer = setTimeout(flush, 1200);
  }

  window.d5Track = track;
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  track("page_view", { meta: { path: location.pathname, area: "hall" } });
})();
