/* Footsteps (user order 2026-12-21): literal walking sound in the
   place, everywhere (hall + showroom, basket on or off). Steps are
   distance-based, so the cursor (constant speed) gives a constant
   cadence, while a fast pinch covers ground faster AND shortens
   the stride a little, so step count rises slightly beyond the
   extra distance - a realistic hurry.
   Sound: a REAL recording of a person walking on a hard indoor
   floor (user order 2026-12-21: fetch a real walking sound from
   the internet instead of the synthesized one). Source:
   "Firm Indoor Floor Footsteps" by Kodack, CC0 1.0 public domain,
   https://sfxfree.com/sound/fs-256460-firm-indoor-floor-footsteps
   Eight individual real steps were cut from that recording into
   footsteps-real.mp3 (0.5 s each); each stride plays the next
   real step, alternating pan, so it never sounds looped.
   Level history: v1 knocked and was too loud; v2 (master 0.20,
   heel low-passed at 620 Hz) was inaudible on the user's iPhone
   (2026-12-21) - a phone speaker barely reproduces that low,
   quiet energy. v3 raises the master to 0.90 and moves the
   audible energy up into the sole-scuff band a phone speaker
   actually plays, keeping the soft attacks so it still reads as
   a calm step, not a knock. Alternating left/right pan. An
   analyser tap records the real output peak in
   __footstepAudio.peak so audibility is measured, not guessed.
   Driven by its own rAF loop in each scene (plus the scenes'
   __footstepsTick calls, which are harmless duplicates), so it
   never depends on the basket, the guide, or a movement loop
   being awake. Audio unlocks on the first gesture of any kind,
   in the capture phase, with an iOS silent-buffer unlock. */
(function () {
  "use strict";
  var ctx = null, master = null, analyser = null;
  var stepBuf = null, stepIdx = 0, audioData = null;
  var scriptSrc = (document.currentScript && document.currentScript.src) || location.href;
  var audioUrl = new URL("footsteps-real.mp3", scriptSrc).href;
  /* fetch the tiny (48 KB) real-step sprite up front; decode on unlock */
  try { fetch(audioUrl).then(function(r){ return r.arrayBuffer(); })
    .then(function(b){ audioData = b; if (ctx) decodeSteps(); }).catch(function(){}); } catch(e) {}
  function decodeSteps() {
    if (!ctx || !audioData || stepBuf) return;
    ctx.decodeAudioData(audioData.slice(0), function(buf) {
      stepBuf = buf; window.__footstepAudio.real = true;
    }, function(){});
  }
  var last = null, lastT = 0, acc = 0, side = 1;
  var speedSmooth = 0;
  window.__footstepCount = 0;
  window.__footstepState = { speed: 0, stride: 1.40, cadence: 0 };
  window.__footstepAudio = { state: "locked", masterGain: 0.90, peak: 0, real: false };

  function unlock() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.90;
      /* gentle room: a short feedback-free echo would need a convolver;
         a plain low-pass on the master keeps it soft and indoor */
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass";
      lp.frequency.value = 4500;
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048;
      master.connect(lp); lp.connect(analyser);
      analyser.connect(ctx.destination);
      decodeSteps();
      /* iOS unlock: play one silent buffer inside the gesture */
      try {
        var silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        silent.connect(ctx.destination); silent.start(0);
      } catch (e) {}
    }
    if (ctx.state === "suspended") ctx.resume();
    window.__footstepAudio.state = ctx.state;
  }
  ["pointerdown", "touchstart", "click", "keydown"].forEach(function (ev) {
    window.addEventListener(ev, unlock, { passive: true, capture: true });
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && ctx && ctx.state === "suspended") ctx.resume();
  });

  function stepSound(speed) {
    window.__footstepCount++;
    side = -side;
    if (!ctx) return;
    if (ctx.state !== "running") { ctx.resume(); return; }
    window.__footstepAudio.state = ctx.state;
    if (!stepBuf) { decodeSteps(); return; }
    var t = ctx.currentTime;
    var src = ctx.createBufferSource(); src.buffer = stepBuf;
    src.playbackRate.value = 0.97 + Math.random() * 0.06;
    var g = ctx.createGain();
    /* calm gallery level, slightly firmer only when hurrying;
       recording peak ~0.84, so this lands clearly audible on a
       phone speaker without stomping */
    g.gain.value = Math.min(0.85, 0.68 + speed * 0.03);
    var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(g);
    if (pan) { pan.pan.value = side * 0.12; g.connect(pan); pan.connect(master); }
    else g.connect(master);
    var offset = (stepIdx % 8) * 0.5; stepIdx++;
    src.start(t, offset, 0.5);
  }

  function camPos() {
    try {
      if (window.__guideCamScene) {
        var cs = window.__guideCamScene();
        if (cs && cs.camera) return cs.camera.position;
      }
      if (typeof camera !== "undefined" && camera) return camera.position;
    } catch (e) {}
    return null;
  }

  /* driven from each scene's render/movement loop AND its own rAF
     below, so a busy frame can never swallow ground covered
     between timers, and no scene state (basket, guide, idle
     render gate) can silence walking */
  var peakBuf = null;
  window.__footstepsTick = function () {
    if (analyser) {
      if (!peakBuf) peakBuf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(peakBuf);
      for (var i = 0; i < peakBuf.length; i++) {
        var a = Math.abs(peakBuf[i]);
        if (a > window.__footstepAudio.peak) window.__footstepAudio.peak = a;
      }
    }
    var now = performance.now();
    var p = camPos();
    if (!p || document.hidden || window.__inShowroom) {
      last = null; speedSmooth = 0; return;
    }
    if (!last) { last = { x: p.x, z: p.z }; lastT = now; return; }
    var dt = (now - lastT) / 1000;
    var dist = Math.hypot(p.x - last.x, p.z - last.z);
    if (dt < 0.004) return;  /* duplicate tick same frame: keep the ground */
    last = { x: p.x, z: p.z }; lastT = now;
    if (dist > Math.max(0.6, 12 * dt)) { acc = 0; return; }  /* teleport/flight: no steps */
    var speed = dist / dt;
    speedSmooth += (speed - speedSmooth) * 0.35;
    if (speed < 0.04) {           /* standing: decay, keep partial stride;
                                     slow real walking still counts its ground */
      window.__footstepState = { speed: 0, stride: 1.40, cadence: 0 };
      return;
    }
    /* stride: 1.40 m at cursor speeds (<=3.52 m/s, constant cadence).
       2026-12-21 user: steps were far too fast (0.75 m stride gave
       ~4.7 steps/s in the hall, ~3.8 in the showroom - a run, not a
       walk). 1.15 m gave ~3.1 / ~2.5 steps/s; user asked calmer
       still, so 1.40 m gives ~2.5 / ~2.0 steps/s, a calm gallery
       pace; walking speed itself is unchanged.
       Fast pinch shortens it toward 1.07 m, adding a few extra steps */
    var over = Math.max(0, Math.min(1, (speedSmooth - 3.52) / 4.48));
    var stride = 1.40 - 0.33 * over;
    acc += dist;
    window.__footstepState = { speed: +speedSmooth.toFixed(2),
      stride: +stride.toFixed(3),
      cadence: +(speedSmooth / stride).toFixed(2) };
    while (acc >= stride) { acc -= stride; stepSound(speedSmooth); }
  };
  (function loop() {
    window.__footstepsTick();
    requestAnimationFrame(loop);
  })();
})();
