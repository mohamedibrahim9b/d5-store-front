/* ============================================================================
   OPTIONAL CARRY BASKET — product showroom only
   ----------------------------------------------------------------------------
   Extracted verbatim from apparel-rooms.js on 2026-12-17 when the
   Soft-Corner clothing room was removed from this version (user order:
   this version ships without it until he finishes it). The full room
   is preserved in hall-upgrade/backups/pre_remove_softcorner_2026-12-17/.
   The basket keeps its exact geometry, materials, centre-screen carry
   position and time-based follow motion; it is off by default, toggled
   by the "السلة" pill, and hidden during Inspect. This script only
   loads inside the showroom, so there is no basket in the main hall.
   ========================================================================== */
(function () {
  "use strict";

  var bridge = null;
  var scene = null;
  var basketRoot = null;         // optional carry basket (user choice)
  var basketOn = false;
  var basketBtn = null;
  var basketPos = null, basketYaw = 0, basketBob = 0;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]];
  }
  function norm3(a) {
    var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* World-space UVs: surface coordinates / tile size, so textures never
     stretch regardless of the size of the piece of geometry carrying them. */
  function uvWorld(p, tile, normal) {
    var ax = Math.abs(normal[0]), ay = Math.abs(normal[1]), az = Math.abs(normal[2]);
    if (ay >= ax && ay >= az) return [p[0] / tile, p[2] / tile];   // floor/ceiling
    if (ax >= az) return [p[2] / tile, p[1] / tile];                // side walls
    return [p[0] / tile, p[1] / tile];                              // front/back walls
  }
  /* MAT.floor carries uScale=2.59, vScale=5, uOffset=-0.295, vOffset=0 on its
     textures; compensate in the geometry UVs so the marble tile stays 4.4 m,
     exactly as in the main showroom. Vertical faces fold their height/depth
     into the free axis so the stone pattern keeps its scale on step fronts. */
  function floorUV(p, normal) {
    var ax = Math.abs(normal[0]), ay = Math.abs(normal[1]), az = Math.abs(normal[2]);
    var x = p[0], z = p[2];
    if (ay < ax && ay < az) {
      if (az >= ax) z = p[2] + p[1];       // front/back face: height -> v
      else x = p[0] + p[2];                // side face: depth -> u
    }
    return [(x / 4.4 + 0.295) / 2.59, (z / 4.4) / 5];
  }

  /* ============================================================ geometry ==
     Small merged-geometry builder. Every quad/tri auto-orients its winding
     against the supplied outward normal (Babylon left-handed convention:
     triangle cross product anti-aligned with the normal = front face (Babylon left-handed CW)), carries
     world-space UVs and a vertex colour used as soft baked AO / tint. */
  function GeomBuilder(opts) {
    opts = opts || {};
    this.pos = []; this.norm = []; this.uv = []; this.uv2 = [];
    this.col = []; this.idx = [];
    this.useUV2 = !!opts.useUV2;
    this.uv2Const = opts.uv2Const || [0.5, 0.42];
    this.floorUVs = !!opts.floorUVs;
    /* wallPanel: the main-hall wall material is ONE full bay panel
       (Greek-key band at the top, fluted pilaster strips at both edges,
       panel frame at the bottom), so it must be mapped panel-wise --
       u = one bay width aligned to the architecture, v = floor->ceiling
       exactly once -- never world-tiled, which scattered its lines at
       random heights/positions. {bayX, phaseX, bayZ, phaseZ, height} */
    this.wallPanel = opts.wallPanel || null;
  }
  GeomBuilder.prototype.vertex = function (p, n, uv, color, uv2) {
    this.pos.push(p[0], p[1], p[2]);
    this.norm.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    var c = color || [1, 1, 1];
    if (uv2) this.uv2.push(clamp(uv2[0], 0, 1), clamp(uv2[1], 0, 1));
    else if (this.useUV2) this.uv2.push(this.uv2Const[0], this.uv2Const[1]);
    else this.uv2.push(clamp((c[0] + c[1] + c[2]) / 3, 0, 1.15) / 1.15,
                       clamp(p[1] / 4.4, 0, 1));
    this.col.push(c[0], c[1], c[2], 1);
    return this.pos.length / 3 - 1;
  };
  GeomBuilder.prototype.uvFor = function (p, tile, normal, uv) {
    if (uv) return uv;
    if (this.floorUVs) return floorUV(p, normal);
    if (this.wallPanel) {
      var wp = this.wallPanel;
      var ax = Math.abs(normal[0]), ay = Math.abs(normal[1]),
          az = Math.abs(normal[2]);
      var v = p[1] / wp.height;
      if (ay >= ax && ay >= az) return [0.5, v];  // soffits: plain centre
      if (ax >= az) return [(p[2] - wp.phaseZ) / wp.bayZ, v];  // side walls
      return [(p[0] - wp.phaseX) / wp.bayX, v];               // front/back
    }
    return uvWorld(p, tile || 3, normal);
  };
  /* quad p0..p3 in perimeter order; opts: {tile, color|[c0..c3], uvs,
     normals:[n0..n3]} */
  GeomBuilder.prototype.quad = function (p0, p1, p2, p3, normal, opts) {
    opts = opts || {};
    var tile = opts.tile || 3;
    var pts = [p0, p1, p2, p3];
    var cols = (opts.color && opts.color[0] && typeof opts.color[0] === "object")
      ? opts.color : [opts.color, opts.color, opts.color, opts.color];
    var base = this.pos.length / 3;
    for (var i = 0; i < 4; i++) {
      var n = (opts.normals && opts.normals[i]) || normal;
      this.vertex(pts[i], n,
        this.uvFor(pts[i], tile, normal, opts.uvs && opts.uvs[i]), cols[i],
        opts.uv2s && opts.uv2s[i]);
    }
    var cr = cross3(sub3(p1, p0), sub3(p2, p0));
    if (dot3(cr, normal) < 0) this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  GeomBuilder.prototype.tri = function (p0, p1, p2, normal, opts) {
    opts = opts || {};
    var tile = opts.tile || 3;
    var pts = [p0, p1, p2];
    var cols = (opts.color && opts.color[0] && typeof opts.color[0] === "object")
      ? opts.color : [opts.color, opts.color, opts.color];
    var base = this.pos.length / 3;
    for (var i = 0; i < 3; i++) {
      var n = (opts.normals && opts.normals[i]) || normal;
      this.vertex(pts[i], n,
        this.uvFor(pts[i], tile, normal, opts.uvs && opts.uvs[i]), cols[i],
        opts.uv2s && opts.uv2s[i]);
    }
    var cr = cross3(sub3(p1, p0), sub3(p2, p0));
    if (dot3(cr, normal) < 0) this.idx.push(base, base + 1, base + 2);
    else this.idx.push(base, base + 2, base + 1);
  };
  /* axis-aligned rectangle: centre + u/v axes (unit) + width/height */
  GeomBuilder.prototype.plane = function (center, u, v, w, h, normal, opts) {
    opts = opts || {};
    var hw = w / 2, hh = h / 2;
    function pt(su, sv) {
      return [center[0] + u[0] * su * hw + v[0] * sv * hh,
              center[1] + u[1] * su * hw + v[1] * sv * hh,
              center[2] + u[2] * su * hw + v[2] * sv * hh];
    }
    var o = { tile: opts.tile, color: opts.color, uvs: opts.uvs,
              uv2s: opts.uv2s };
    if (opts.uvRect) {
      o.uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
    }
    if (opts.uvRectFlipV) {
      o.uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
    }
    this.quad(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), normal, o);
  };
  /* axis-aligned box, all six faces (hidden faces are cheap and keep every
     reveal / edge closed from any camera angle) */
  GeomBuilder.prototype.box = function (center, size, opts) {
    opts = opts || {};
    var x0 = center[0] - size[0] / 2, x1 = center[0] + size[0] / 2;
    var y0 = center[1] - size[1] / 2, y1 = center[1] + size[1] / 2;
    var z0 = center[2] - size[2] / 2, z1 = center[2] + size[2] / 2;
    var t = opts.tile, c = opts.color;
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], { tile: t, color: c });
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0], { tile: t, color: c });
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], { tile: t, color: c });
    this.quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [0, 0, 1], { tile: t, color: c });
    this.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0], { tile: t, color: c });
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], { tile: t, color: c });
  };
  /* swept tube along a polyline (rails, rack frame, hanger, limbs) */
  GeomBuilder.prototype.polyTube = function (points, radius, seg, opts) {
    opts = opts || {};
    var tile = opts.tile || 0.5;
    var r0 = (typeof radius === "object") ? radius[0] : radius;
    var r1 = (typeof radius === "object") ? radius[1] : radius;
    var rings = [];
    var dist = [0];
    var i, j;
    for (i = 1; i < points.length; i++) {
      var d = sub3(points[i], points[i - 1]);
      dist.push(dist[i - 1] + Math.sqrt(dot3(d, d)));
    }
    var total = dist[dist.length - 1] || 1;
    for (i = 0; i < points.length; i++) {
      var pa = points[Math.max(0, i - 1)], pb = points[Math.min(points.length - 1, i + 1)];
      var tan = norm3(sub3(pb, pa));
      var ref = Math.abs(tan[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      var n1 = norm3(cross3(ref, tan));
      var n2 = norm3(cross3(tan, n1));
      var r = lerp(r0, r1, dist[i] / total);
      var ring = [];
      for (j = 0; j <= seg; j++) {
        var a = j / seg * Math.PI * 2;
        var dir = [n1[0] * Math.cos(a) + n2[0] * Math.sin(a),
                   n1[1] * Math.cos(a) + n2[1] * Math.sin(a),
                   n1[2] * Math.cos(a) + n2[2] * Math.sin(a)];
        var p = [points[i][0] + dir[0] * r,
                 points[i][1] + dir[1] * r,
                 points[i][2] + dir[2] * r];
        ring.push(this.vertex(p, dir,
          [a * r / tile, dist[i] / tile], opts.color));
      }
      rings.push(ring);
    }
    for (i = 0; i < rings.length - 1; i++) {
      for (j = 0; j < seg; j++) {
        var a0 = rings[i][j], a1 = rings[i][j + 1];
        var b0 = rings[i + 1][j], b1 = rings[i + 1][j + 1];
        /* winding: outward when cross(ringDir, alongDir) points out;
           verified against the radial normal at the quad centre */
        var pA = [this.pos[a0 * 3], this.pos[a0 * 3 + 1], this.pos[a0 * 3 + 2]];
        var pB = [this.pos[a1 * 3], this.pos[a1 * 3 + 1], this.pos[a1 * 3 + 2]];
        var pC = [this.pos[b0 * 3], this.pos[b0 * 3 + 1], this.pos[b0 * 3 + 2]];
        var cr = cross3(sub3(pB, pA), sub3(pC, pA));
        var nA = [this.norm[a0 * 3], this.norm[a0 * 3 + 1], this.norm[a0 * 3 + 2]];
        if (dot3(cr, nA) < 0) this.idx.push(a0, a1, b1, a0, b1, b0);
        else this.idx.push(a0, b1, a1, a0, b0, b1);
      }
    }
    if (opts.caps !== false) {
      var ends = [[points[0], -1, rings[0]],
                  [points[points.length - 1], 1, rings[rings.length - 1]]];
      for (var e = 0; e < 2; e++) {
        var c = ends[e][0], sgn = ends[e][1], ring2 = ends[e][2];
        var tanE = norm3(sub3(points[Math.min(1, points.length - 1)], points[0]));
        if (e === 1) tanE = norm3(sub3(points[points.length - 1], points[points.length - 2]));
        var nE = [tanE[0] * sgn, tanE[1] * sgn, tanE[2] * sgn];
        var ci = this.vertex(c, nE, [0.5, 0.5], opts.color);
        for (j = 0; j < seg; j++) {
          var v0 = ring2[j], v1 = ring2[j + 1];
          var q0 = [this.pos[v0 * 3], this.pos[v0 * 3 + 1], this.pos[v0 * 3 + 2]];
          var q1 = [this.pos[v1 * 3], this.pos[v1 * 3 + 1], this.pos[v1 * 3 + 2]];
          var cr2 = cross3(sub3(q0, c), sub3(q1, c));
          if (dot3(cr2, nE) < 0) this.idx.push(ci, v0, v1);
          else this.idx.push(ci, v1, v0);
        }
      }
    }
  };
  GeomBuilder.prototype.tube = function (p0, p1, radius, seg, opts) {
    this.polyTube([p0, p1], radius, seg, opts);
  };
  /* flat disc / annulus in the plane spanned by unit axes u,v */
  GeomBuilder.prototype.disc = function (center, u, v, r, normal, seg, opts) {
    opts = opts || {};
    var ci = this.vertex(center, normal, [0.5, 0.5], opts.color);
    var ring = [];
    for (var i = 0; i <= seg; i++) {
      var a = i / seg * Math.PI * 2;
      var p = [center[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r,
               center[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r,
               center[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r];
      ring.push(this.vertex(p, normal,
        [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5], opts.color));
    }
    for (var j = 0; j < seg; j++) {
      var p0 = [this.pos[ring[j] * 3], this.pos[ring[j] * 3 + 1], this.pos[ring[j] * 3 + 2]];
      var p1 = [this.pos[ring[j + 1] * 3], this.pos[ring[j + 1] * 3 + 1], this.pos[ring[j + 1] * 3 + 2]];
      var cr = cross3(sub3(p0, center), sub3(p1, center));
      if (dot3(cr, normal) < 0) this.idx.push(ci, ring[j], ring[j + 1]);
      else this.idx.push(ci, ring[j + 1], ring[j]);
    }
  };
  GeomBuilder.prototype.annulus = function (center, u, v, rIn, rOut, normal, seg, opts) {
    opts = opts || {};
    var tile = opts.tile || 0.5;
    var prev = null, first = null;
    for (var i = 0; i <= seg; i++) {
      var a = i / seg * Math.PI * 2;
      var dir = [u[0] * Math.cos(a) + v[0] * Math.sin(a),
                 u[1] * Math.cos(a) + v[1] * Math.sin(a),
                 u[2] * Math.cos(a) + v[2] * Math.sin(a)];
      var pi = [center[0] + dir[0] * rIn, center[1] + dir[1] * rIn, center[2] + dir[2] * rIn];
      var po = [center[0] + dir[0] * rOut, center[1] + dir[1] * rOut, center[2] + dir[2] * rOut];
      var cur = [this.vertex(pi, normal, [a * rOut / tile, 0], opts.color),
                 this.vertex(po, normal, [a * rOut / tile, (rOut - rIn) / tile], opts.color)];
      if (prev) {
        var pA = [this.pos[prev[0] * 3], this.pos[prev[0] * 3 + 1], this.pos[prev[0] * 3 + 2]];
        var pB = [this.pos[prev[1] * 3], this.pos[prev[1] * 3 + 1], this.pos[prev[1] * 3 + 2]];
        var pC = [this.pos[cur[0] * 3], this.pos[cur[0] * 3 + 1], this.pos[cur[0] * 3 + 2]];
        var cr = cross3(sub3(pB, pA), sub3(pC, pA));
        if (dot3(cr, normal) < 0) this.idx.push(prev[0], prev[1], cur[1], prev[0], cur[1], cur[0]);
        else this.idx.push(prev[0], cur[1], prev[1], prev[0], cur[0], cur[1]);
      } else first = cur;
      prev = cur;
    }
    return first;
  };
  /* elliptical lathe: profile = [{y, rx, rz, x?, z?}, ...] bottom -> top */
  GeomBuilder.prototype.lathe = function (profile, seg, opts) {
    opts = opts || {};
    var tile = opts.tile || 3;
    var rings = [];
    var i, j;
    for (i = 0; i < profile.length; i++) {
      var pr = profile[i];
      var ring = [];
      for (j = 0; j <= seg; j++) {
        var a = j / seg * Math.PI * 2;
        var ca = Math.cos(a), sa = Math.sin(a);
        var p = [(pr.x || 0) + ca * pr.rx, pr.y, (pr.z || 0) + sa * pr.rz];
        var n = norm3([ca / Math.max(0.01, pr.rx), 0, sa / Math.max(0.01, pr.rz)]);
        /* slope-aware normal from neighbouring profile rows */
        var pPrev = profile[Math.max(0, i - 1)], pNext = profile[Math.min(profile.length - 1, i + 1)];
        var dr = ((pNext.rx + pNext.rz) - (pPrev.rx + pPrev.rz)) / 2;
        var dy = Math.max(0.001, pNext.y - pPrev.y);
        n = norm3([n[0], -dr / dy * 0.7, n[2]]);
        var shade = opts.color || [1, 1, 1];
        ring.push(this.vertex(p, n,
          [a * (pr.rx + pr.rz) / 2 / tile, pr.y / tile], shade));
      }
      rings.push(ring);
    }
    for (i = 0; i < rings.length - 1; i++) {
      for (j = 0; j < seg; j++) {
        var a0 = rings[i][j], a1 = rings[i][j + 1];
        var b0 = rings[i + 1][j], b1 = rings[i + 1][j + 1];
        var pA = [this.pos[a0 * 3], this.pos[a0 * 3 + 1], this.pos[a0 * 3 + 2]];
        var pB = [this.pos[a1 * 3], this.pos[a1 * 3 + 1], this.pos[a1 * 3 + 2]];
        var pC = [this.pos[b0 * 3], this.pos[b0 * 3 + 1], this.pos[b0 * 3 + 2]];
        var cr = cross3(sub3(pB, pA), sub3(pC, pA));
        var nA = [this.norm[a0 * 3], this.norm[a0 * 3 + 1], this.norm[a0 * 3 + 2]];
        if (dot3(cr, nA) < 0) this.idx.push(a0, a1, b1, a0, b1, b0);
        else this.idx.push(a0, b1, a1, a0, b0, b1);
      }
    }
    if (opts.capTop) {
      var top = profile[profile.length - 1];
      this.disc([top.x || 0, top.y, top.z || 0], [1, 0, 0], [0, 0, 1],
        Math.max(top.rx, top.rz), [0, 1, 0], seg, opts);
    }
    if (opts.capBottom) {
      var bot = profile[0];
      this.disc([bot.x || 0, bot.y, bot.z || 0], [1, 0, 0], [0, 0, 1],
        Math.max(bot.rx, bot.rz), [0, -1, 0], seg, opts);
    }
  };
  GeomBuilder.prototype.data = function () {
    return {
      positions: this.pos, normals: this.norm, uvs: this.uv,
      uvs2: this.uv2,
      colors: this.col, indices: this.idx
    };
  };
  GeomBuilder.prototype.tris = function () { return this.idx.length / 3; };

  function meshFromData(name, data, material, parent, metadata, sceneRef) {
    var vd = new BABYLON.VertexData();
    vd.positions = data.positions;
    vd.normals = data.normals;
    vd.uvs = data.uvs;
    if (data.uvs2) vd.uvs2 = data.uvs2;
    vd.colors = data.colors;
    vd.indices = data.indices;
    var mesh = new BABYLON.Mesh(name, sceneRef || scene);
    vd.applyToMesh(mesh);
    mesh.material = material;
    mesh.metadata = metadata || { apparel: true };
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.checkCollisions = false;
    mesh.useVertexColors = true;
    if (parent) mesh.parent = parent;
    return mesh;
  }

  /* Optional carry basket (user order 2026-12-17): the customer
     chooses to walk with it or without it. Default OFF; a pill
     button toggles a slim gold wire basket carried low in the
     CENTRE of the screen (not off to the right), smoothly following
     the camera with a gentle walking sway. Available in the product
     showroom; never in the main hall (this script only loads
     inside the showroom). Hidden during Inspect. */
  function buildBasket() {
    if (basketRoot) return;
    var gold = new BABYLON.PBRMaterial("apparel_mat_basket_gold", scene);
    gold.albedoColor = BABYLON.Color3.FromHexString("#C9A35F").toLinearSpace();
    gold.metallic = 0.88; gold.roughness = 0.28;
    gold.environmentIntensity = 1.25; gold.directIntensity = 1.05;
    gold.specularIntensity = 1.0; gold.metallicF0Factor = 1.0;
    gold.maxSimultaneousLights = 8; gold.backFaceCulling = true;
    /* hand grip in a deeper bronze so it reads apart from the
       gold wire instead of melting into it (user order 2026-12-17) */
    var grip = new BABYLON.PBRMaterial("apparel_mat_basket_grip", scene);
    grip.albedoColor = BABYLON.Color3.FromHexString("#9A6A34").toLinearSpace();
    grip.metallic = 0.85; grip.roughness = 0.34;
    grip.environmentIntensity = 1.10; grip.directIntensity = 1.05;
    grip.specularIntensity = 1.0; grip.metallicF0Factor = 1.0;
    grip.maxSimultaneousLights = 8; grip.backFaceCulling = true;
    var wire = new GeomBuilder();
    var handle = new GeomBuilder();
    var dark = new GeomBuilder();
    /* Reference rolling basket (user image 2026-12-17): tapered
       gold wire body, dense vertical ribs, three horizontal bands,
       double top rim with small carry loops, grid floor, four black
       caster wheels and one pull handle on the customer's side.
       Hollow inside, no liner. Width order (2026-12-17): as wide as
       the portrait screen at the basket's carrying distance minus
       20 cm in total (10 cm a side): visible width there is ~0.72 m,
       so the body is ~0.52 m wide in the world (TW 0.381 x scale
       0.68 x 2 = 0.518 m). Depth and height are unchanged. */
    var TW = 0.381, TD = 0.19, BW = 0.306, BD = 0.145, Y0 = 0.115, Y1 = 0.475;
    function hwAt(y) { return BW + (TW - BW) * (y - Y0) / (Y1 - Y0); }
    function hdAt(y) { return BD + (TD - BD) * (y - Y0) / (Y1 - Y0); }
    function rectRing(y, r) {
      var hw = hwAt(y), hd = hdAt(y), c = 0.035;
      var pts = [[-hw + c, y, -hd], [hw - c, y, -hd], [hw, y, -hd + c],
                 [hw, y, hd - c], [hw - c, y, hd], [-hw + c, y, hd],
                 [-hw, y, hd - c], [-hw, y, -hd + c], [-hw + c, y, -hd]];
      wire.polyTube(pts, r, 6, { tile: 0.5, caps: false });
    }
    rectRing(Y1, 0.0105);                 // top rim
    rectRing(Y1 - 0.028, 0.006);          // second rim wire
    rectRing(0.355, 0.0055);              // horizontal bands
    rectRing(0.238, 0.0055);
    rectRing(Y0, 0.008);                  // bottom frame
    var i, t, sx, sz;
    for (i = 0; i <= 24; i++) {           // dense front/back ribs
      t = -1 + i / 12;
      wire.tube([t * BW, Y0, BD], [t * TW, Y1, TD], 0.0038, 5, { tile: 0.5 });
      wire.tube([t * BW, Y0, -BD], [t * TW, Y1, -TD], 0.0038, 5, { tile: 0.5 });
    }
    for (i = 0; i <= 12; i++) {           // dense side ribs
      t = -1 + i / 6;
      wire.tube([BW, Y0, t * BD], [TW, Y1, t * TD], 0.0038, 5, { tile: 0.5 });
      wire.tube([-BW, Y0, t * BD], [-TW, Y1, t * TD], 0.0038, 5, { tile: 0.5 });
    }
    for (sx = -1; sx <= 1; sx += 2)       // corner posts
      for (sz = -1; sz <= 1; sz += 2)
        wire.tube([sx * BW, Y0, sz * BD], [sx * TW, Y1, sz * TD],
                  0.007, 6, { tile: 0.5 });
    for (i = 0; i <= 18; i++) {           // grid floor, both ways
      t = -1 + i / 9;
      wire.tube([t * BW, Y0, -BD], [t * BW, Y0, BD], 0.0035, 5, { tile: 0.5 });
    }
    for (i = 0; i <= 8; i++) {
      t = -1 + i / 4;
      wire.tube([-BW, Y0, t * BD], [BW, Y0, t * BD], 0.0035, 5, { tile: 0.5 });
    }
    /* small carry loops standing on both long rims, as in the photo */
    [-0.165, 0.165].forEach(function (lx) {
      [TD, -TD].forEach(function (lz) {
        wire.polyTube([[lx - 0.028, Y1, lz], [lx - 0.02, Y1 + 0.026, lz],
                       [lx + 0.02, Y1 + 0.026, lz], [lx + 0.028, Y1, lz]],
                      0.0045, 5, { tile: 0.5, caps: false });
      });
    });
    /* Pull handle on the CUSTOMER's side, as wide as the basket
       minus 20 cm in total (user orders 2026-12-17: first "عرضها
       بقا خليها بعرض السله بس شيل ١٠ سم من الجنبين", then
       "قلل كمان ١٠ سم من الجنبين"): basket top outer width is
       (TW + rim r) x 2 x scale 0.68 = ~0.532 m, so the grip
       outer width is ~0.332 m (grip ends +-0.2315 local, tube
       r 0.0125) and the legs sit at +-0.2365, inset ~10 cm a
       side from the basket's outer edges. Legs run up the
       outside of the near face, clear of the basket body,
       leaning back toward the customer; grip top y 0.80 and
       local z -0.40 unchanged. Local -z faces customer. */
    [-0.2365, 0.2365].forEach(function (lx) {
      wire.polyTube([[lx, Y0 + 0.01, -BD - 0.035],
                     [lx, Y1 - 0.03, -TD - 0.055],
                     [lx, 0.62, -0.335],
                     [lx, 0.775, -0.39],
                     [lx * 0.984, 0.80, -0.40]],
                    0.0075, 7, { tile: 0.5, caps: false });
      wire.box([lx, Y1 - 0.05, -TD - 0.04], [0.026, 0.06, 0.05],
               { tile: 0.5 });            // handle mount plate
    });
    handle.tube([-0.2315, 0.802, -0.40], [0.2315, 0.802, -0.40],
                0.0125, 8, { tile: 0.5 }); // grip bar, basket width -20 cm
    /* Rounded elbow joints (user order 2026-12-17: "اظبط التقطيع
       دا وخليها كامله"): the grip's flat-cut ends and the legs'
       open tops both end inside a bronze ball the same radius as
       the grip, centred on the grip axis, so each corner reads as
       one complete connected bend with no cut face or gap. The
       ball's outer edge aligns with the leg's outer edge. */
    [-0.2315, 0.2315].forEach(function (cx) {
      var LA = 8, LO = 12, R = 0.0125, cy = 0.802, cz = -0.40;
      function ballPt(i, j) {
        var phi = i / LA * Math.PI, th = j / LO * Math.PI * 2;
        var n = [Math.sin(phi) * Math.cos(th), -Math.cos(phi),
                 Math.sin(phi) * Math.sin(th)];
        return { p: [cx + n[0] * R, cy + n[1] * R, cz + n[2] * R], n: n };
      }
      for (var bi = 0; bi < LA; bi++)
        for (var bj = 0; bj < LO; bj++) {
          var q0 = ballPt(bi, bj), q1 = ballPt(bi, bj + 1),
              q2 = ballPt(bi + 1, bj + 1), q3 = ballPt(bi + 1, bj);
          handle.quad(q0.p, q1.p, q2.p, q3.p,
            [q0.n[0] + q2.n[0], q0.n[1] + q2.n[1], q0.n[2] + q2.n[2]],
            { tile: 0.5, normals: [q0.n, q1.n, q2.n, q3.n] });
        }
    });
    /* four caster wheels: black tyre ring + gold fork and stem */
    [-0.272, 0.272].forEach(function (wx) {
      [-0.12, 0.12].forEach(function (wz) {
        var ring = [], a;
        for (i = 0; i <= 14; i++) {
          a = i / 14 * Math.PI * 2;
          ring.push([wx, 0.04 + Math.sin(a) * 0.03, wz + Math.cos(a) * 0.03]);
        }
        dark.polyTube(ring, 0.0135, 6, { tile: 0.5, caps: false });
        wire.tube([wx - 0.02, 0.04, wz], [wx + 0.02, 0.04, wz],
                  0.007, 6, { tile: 0.5 });            // axle
        wire.box([wx - 0.021, 0.068, wz], [0.006, 0.062, 0.045], { tile: 0.5 });
        wire.box([wx + 0.021, 0.068, wz], [0.006, 0.062, 0.045], { tile: 0.5 });
        wire.tube([wx, 0.095, wz], [wx, Y0 + 0.005, wz],
                  0.008, 6, { tile: 0.5 });            // swivel stem
      });
    });
    var tyre = new BABYLON.PBRMaterial("apparel_mat_basket_tyre", scene);
    tyre.albedoColor = BABYLON.Color3.FromHexString("#1C1A18").toLinearSpace();
    tyre.metallic = 0.0; tyre.roughness = 0.82;
    tyre.environmentIntensity = 0.55; tyre.directIntensity = 1.0;
    tyre.maxSimultaneousLights = 8; tyre.backFaceCulling = true;
    basketRoot = new BABYLON.TransformNode("apparel_basket_root", scene);
    var wm = meshFromData("apparel_basket_wire", wire.data(), gold,
                          basketRoot, { basket: true });
    wm.isPickable = false;
    var hm = meshFromData("apparel_basket_handle", handle.data(), grip,
                          basketRoot, { basket: true });
    hm.isPickable = false;
    var dm = meshFromData("apparel_basket_wheels", dark.data(), tyre,
                          basketRoot, { basket: true });
    dm.isPickable = false;
    basketRoot.scaling.setAll(0.68);
    basketRoot.setEnabled(false);
    /* Carry motion: RIGID (user 2026-12-21: "لازم السله تكون ثابته"
       and it must not ride up over the products). The old smoothed
       follow lagged ~0.3 m behind at walking speed, so the basket
       crept toward the camera, grew huge, covered the products and
       swung sideways while turning; sway/bob/roll added to it.
       Now the pose is computed straight from the camera every
       frame - no lag, no sway, no bob - so it sits dead still in
       the same screen place however the user walks or turns.
       It also sits a little farther (1.10 m, was 0.90) and lower
       (root 0.90 m, was 1.00) so the shelf products stay visible
       above it instead of behind it. */
    /* Basket bounds (user 2026-12-21: a safety distance from the
       shelf, never over the products). The whole footprint (half
       width 0.27 m, front 0.15 m, handle back 0.30 m, at basket
       scale 0.68) is clamped at least ~0.5 m short of every wall:
       shelf front face |x| = 5.81 -> footprint limit 5.30, mural
       plinth z = 21.91 -> 21.35, entrance gate z = -5.5 -> -4.95.
       With the camera walk bound |x| <= 4.05 and carry 1.10 m the
       front reaches at most 5.30, so in normal walking the clamp
       never engages and cannot pull the basket toward the camera;
       it is purely a hard safety net. */
    function clampBasketPos(px, pz, yaw, camX, camZ, tilt) {
      if (window.__activeRoom && window.__activeRoom !== "main")
        return { x: px, z: pz, bounded: false };
      var fx = Math.sin(yaw), fz = Math.cos(yaw);
      var rx = Math.cos(yaw), rz = -Math.sin(yaw);
      var minOX = 1e9, maxOX = -1e9, minOZ = 1e9, maxOZ = -1e9;
      /* tilting the front up (looking down) swings the top rim
         forward past the footprint; count that reach too */
      var front = 0.15 + Math.sin(Math.abs(tilt || 0)) * 0.35;
      [-0.27, 0.27].forEach(function (lx) {
        [-0.30, front].forEach(function (lz) {
          var ox = rx * lx + fx * lz, oz = rz * lx + fz * lz;
          if (ox < minOX) minOX = ox; if (ox > maxOX) maxOX = ox;
          if (oz < minOZ) minOZ = oz; if (oz > maxOZ) maxOZ = oz;
        });
      });
      var bounded = false;
      var cx = clamp(px, -5.30 - minOX, 5.30 - maxOX);
      var cz = clamp(pz, -4.95 - minOZ, 21.35 - maxOZ);
      if (cx !== px || cz !== pz) bounded = true;
      return { x: cx, z: cz, bounded: bounded,
               maxAbsX: Math.max(Math.abs(cx + minOX), Math.abs(cx + maxOX)) };
    }
    window.__clampBasketPos = clampBasketPos; /* diagnostic / test hook */
    scene.onBeforeRenderObservable.add(function () {
      if (!basketRoot) return;
      var show = basketOn && !window.__inspectOpen;
      if (basketRoot.isEnabled() !== show) basketRoot.setEnabled(show);
      if (!show || !bridge || !bridge.camera) return;
      var cam = bridge.camera;
      var dir = cam.getDirection
        ? cam.getDirection(new BABYLON.Vector3(0, 0, 1))
        : new BABYLON.Vector3(0, 0, 1);
      var yaw = Math.atan2(dir.x, dir.z);
      var fx = Math.sin(yaw), fz = Math.cos(yaw);
      /* Pitch follow, rigid like everything else (user 2026-12-21:
         looking down must neither move it away nor squeeze its
         shape): distance stays 1.10 m at every pitch; looking down
         lowers it and tilts its front up toward the viewer in
         step with the pitch, so it keeps the level-view shape and
         screen place. Looking up follows only slightly. */
      var pitch = Math.asin(clamp(dir.y, -1, 1));
      var down = Math.min(0, pitch + 0.05);
      var up = Math.max(0, pitch - 0.08);
      var landscape = window.innerWidth > window.innerHeight;
      var baseY = landscape ? 1.05 : 0.90;
      var y = clamp(baseY + down * 0.55 + up * 0.18,
                    landscape ? 0.50 : 0.35, landscape ? 1.30 : 1.15);
      var dist = 1.10;
      var tx = cam.position.x + fx * dist;
      var tz = cam.position.z + fz * dist;
      var tilt = -down * 0.55;
      var clamped = clampBasketPos(tx, tz, yaw, cam.position.x, cam.position.z, tilt);
      basketPos = basketPos || new BABYLON.Vector3();
      basketPos.set(clamped.x, y, clamped.z);
      basketYaw = yaw;
      window.__basketPose = { x: +clamped.x.toFixed(3), y: +y.toFixed(3),
        z: +clamped.z.toFixed(3), carryDist: dist,
        distFromCam: +Math.hypot(clamped.x - cam.position.x,
                                 clamped.z - cam.position.z).toFixed(3),
        shelfGap: +(5.81 - (clamped.maxAbsX || 0)).toFixed(3),
        pitch: +pitch.toFixed(3), tilt: +tilt.toFixed(3),
        bounded: clamped.bounded };
      basketRoot.position.set(clamped.x, y, clamped.z);
      basketRoot.rotation.set(tilt, yaw, 0);
    });
  }
  function setBasket(on) {
    basketOn = !!on;
    window.__basketOn = basketOn;
    if (!basketOn) basketPos = null;
    if (basketRoot && !basketOn) basketRoot.setEnabled(false);
    if (basketBtn) {
      basketBtn.classList.toggle("active", basketOn);
      basketBtn.setAttribute("aria-pressed", basketOn ? "true" : "false");
      updateBasketUI();
    }
    if (bridge) bridge.wake();
    return basketOn;
  }
  function createBasketUI() {
    var style = document.createElement("style");
    style.textContent = [
      "#basketToggleWrap{position:fixed;top:calc(14px + env(safe-area-inset-top));",
      "left:calc(14px + env(safe-area-inset-left));z-index:14;display:flex;gap:6px;",
      "direction:rtl;font-family:Tahoma,'Segoe UI',system-ui,sans-serif}",
      "#basketToggleWrap button{min-height:34px;padding:7px 12px;border-radius:999px;",
      "border:1px solid rgba(212,184,131,.45);background:rgba(24,18,14,.78);",
      "color:#e8dcc8;font-size:12.5px;cursor:pointer;pointer-events:auto;",
      "box-shadow:0 6px 22px rgba(0,0,0,.45);transition:background .2s,color .2s,border-color .2s}",
      "#basketToggleWrap button.active{background:linear-gradient(135deg,#e6cf9e,#c49f60);",
      "color:#1b1612;font-weight:700;border-color:rgba(255,240,200,.8)}",
      "body.inspect-open #basketToggleWrap{display:none!important}",
      "@media (max-width:640px){#basketToggleWrap button{padding:6px 9px;font-size:11.5px}}"
    ].join("");
    document.head.appendChild(style);

    var wrap = document.createElement("div");
    wrap.id = "basketToggleWrap";
    basketBtn = document.createElement("button");
    basketBtn.type = "button";
    basketBtn.id = "apparelBasketToggle";
    basketBtn.textContent = "السلة";
    basketBtn.setAttribute("aria-pressed", "false");
    basketBtn.title = "امشِ بالسلة أو من غيرها";
    basketBtn.addEventListener("click", function () { setBasket(!basketOn); });
    wrap.appendChild(basketBtn);
    clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.id = "basketClear";
    clearBtn.textContent = "إفراغ";
    clearBtn.title = "إفراغ السلة";
    clearBtn.style.display = "none";
    clearBtn.addEventListener("click", function () { clearBasket(); });
    wrap.appendChild(clearBtn);
    document.body.appendChild(wrap);
  }

  /* ============================================================ contents ==
     Real basket contents (2026-12-20 user order): a product chosen in
     Inspect is actually placed inside this basket. The basket holds
     Unlimited count (user order 2026-12-21): up to 6 keep the big
     3 x 2 layout; from the 7th on, every item shrinks a little as
     the grid densifies so any number fits. Items may spill about
     5% past the wire body's bounds. Back row taller so all read
     from the customer's side.
     Shelf GLBs carry no
     embedded textures, so the shared product atlas material (same
     tiles/UV remap as the shelf + Inspect preview) is applied. */
  var BASKET_CAPACITY = Infinity;
  var basketItems = [];        // {key,name,units,cells:[idx],root,container}
  var basketCells = [];
  var basketAtlasMat = null;
  var clearBtn = null;

  function basketIsLarge(def) {
    var k = ((def && (def.key || def.slug || def.name)) || "").toLowerCase();
    var large = ["duffel", "backpack", "school", "laptop", "messenger",
      "handbag", "boot", "cowboy", "riding", "basketball", "football",
      "jacket", "coat", "parka", "jeans", "pants", "trousers"];
    for (var i = 0; i < large.length; i++)
      if (k.indexOf(large[i]) >= 0) return true;
    return false;
  }
  function basketUsedUnits() {
    return basketItems.reduce(function (s, it) { return s + it.units; }, 0);
  }
  /* Dynamic grid for any count: 6 -> 3x2 (unchanged big layout),
     7-8 -> 4x2, 9-15 -> 5x3, 16-21 -> 7x3, 22-32 -> 8x4 ...
     Area is the wire body (0.762 x 0.38 local) plus ~5% spill. */
  function basketGrid(n) {
    var cols = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, n) * 2)));
    if (n <= 6) cols = 3;
    var rows = Math.max(1, Math.ceil(n / cols));
    return { cols: cols, rows: rows, cellW: 0.80 / cols, cellD: 0.40 / rows };
  }
  function relayoutBasket() {
    var n = basketItems.length;
    if (!n) return;
    var g = basketGrid(n);
    var shrink = Math.min(1, g.cellW / (0.80 / 3), g.cellD / 0.20);
    basketItems.forEach(function (it, idx) {
      var row = Math.floor(idx / g.cols), col = idx % g.cols;
      var targetW = Math.min(it.large ? 0.29 : 0.27, g.cellW * 1.05);
      var maxH = (row === 0 ? 0.48 : 0.42) * (0.65 + 0.35 * shrink);
      var k = Math.min(targetW / Math.max(0.01, it.effX),
                       maxH / Math.max(0.01, it.sizeY),
                       (g.cellD * 1.20) / Math.max(0.01, it.effZ));
      var lift = Math.min(0.06, Math.max(0, n - 6) * 0.004) *
        (((idx * 37) % 5) / 4);
      it.root.position.set(-0.40 + g.cellW * (col + 0.5),
                           0.13 + lift,
                           -0.20 + g.cellD * (row + 0.5));
      it.root.rotation.y = (it.turned ? Math.PI / 2 : 0) +
        (((idx * 53) % 7) - 3) * 0.04;
      it.root.scaling.setAll(k);
      it.fitScale = k;
    });
    window.__basketGrid = { count: n, cols: g.cols, rows: g.rows,
      shrink: shrink };
  }
  function basketAtlasMaterial() {
    if (basketAtlasMat) return basketAtlasMat;
    var alb = new BABYLON.Texture("assets/products/products_albedo_atlas.ktx2",
      scene, false, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    var orm = new BABYLON.Texture("assets/products/products_orm_atlas.ktx2",
      scene, false, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    orm.gammaSpace = false;
    alb.wrapU = alb.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    orm.wrapU = orm.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    basketAtlasMat = new BABYLON.PBRMaterial("Mat_Basket_Atlas", scene);
    basketAtlasMat.albedoTexture = alb;
    basketAtlasMat.metallicTexture = orm;
    basketAtlasMat.useRoughnessFromMetallicTextureGreen = true;
    basketAtlasMat.useMetallnessFromMetallicTextureBlue = true;
    basketAtlasMat.useAmbientOcclusionFromMetallicTextureRed = false;
    basketAtlasMat.useRoughnessFromMetallicTextureAlpha = false;
    basketAtlasMat.metallic = 1; basketAtlasMat.roughness = 1;
    basketAtlasMat.maxSimultaneousLights = 8;
    /* inside the wire body the items sat dark against the bright floor;
       lift env/direct a little so dark products still read in the basket */
    basketAtlasMat.environmentIntensity = 1.35;
    basketAtlasMat.directIntensity = 1.25;
    return basketAtlasMat;
  }
  function applyBasketAtlas(container, def) {
    var defs = window.__PRODUCT_DEFS || [];
    var defIdx = -1;
    for (var i = 0; i < defs.length; i++)
      if (defs[i].key === def.key) { defIdx = i; break; }
    if (defIdx < 0) return; /* unknown def: keep its own materials */
    var COLS = 3, ROWS = 7, CELL = 528, GUT = 8, TILE = 512;
    var W = COLS * CELL, H = ROWS * CELL;
    var col = defIdx % COLS, row = Math.floor(defIdx / COLS);
    (container.meshes || []).forEach(function (m) {
      if (!m.getTotalIndices || !m.getTotalIndices()) return;
      var uv = m.getVerticesData(BABYLON.VertexBuffer.UVKind);
      if (uv) {
        var out = new Float32Array(uv.length);
        for (var j = 0; j < uv.length; j += 2) {
          out[j] = (col * CELL + GUT + uv[j] * TILE) / W;
          out[j + 1] = (row * CELL + GUT + uv[j + 1] * TILE) / H;
        }
        m.setVerticesData(BABYLON.VertexBuffer.UVKind, out);
      }
      m.material = basketAtlasMaterial();
    });
  }
  function updateBasketUI() {
    var n = basketItems.length;
    if (basketBtn) {
      basketBtn.textContent = (basketOn ? "السلة ✓" : "السلة") +
        (n ? " (" + n + ")" : "");
    }
    if (clearBtn) clearBtn.style.display = n ? "" : "none";
    window.__basketCount = n;
    window.__basketUnits = basketUsedUnits();
  }
  function addToBasket(def) {
    if (!def || !def.url) return Promise.resolve({ ok: false, reason: "no-product" });
    if (!scene || !basketRoot) return Promise.resolve({ ok: false, reason: "not-ready" });
    var large = basketIsLarge(def);
    var units = 1;   /* no capacity: items shrink as count grows */
    return BABYLON.SceneLoader.LoadAssetContainerAsync("", def.url, scene)
      .then(function (container) {
        applyBasketAtlas(container, def);
        container.addAllToScene();
        var root = container.meshes[0] || null;
        var wrap = new BABYLON.TransformNode("basket_item_" + basketItems.length, scene);
        wrap.parent = basketRoot;
        /* measure, then fit into the reserved cells, base on the cell floor */
        var min = null, max = null;
        (container.meshes || []).forEach(function (m) {
          if (!m.getTotalIndices || !m.getTotalIndices()) return;
          m.isPickable = false;
          m.computeWorldMatrix(true);
          m.refreshBoundingInfo();
          var b = m.getBoundingInfo().boundingBox;
          if (!min) { min = b.minimumWorld.clone(); max = b.maximumWorld.clone(); }
          else {
            min = BABYLON.Vector3.Minimize(min, b.minimumWorld);
            max = BABYLON.Vector3.Maximize(max, b.maximumWorld);
          }
        });
        var size = max.subtract(min);
        /* Turn long products across the basket so they read from the
           customer's side; relayoutBasket() sizes/places every item
           for the current count, shrinking all as more are added. */
        var turned = size.z > size.x * 1.15;
        if (root) {
          root.parent = wrap;
          root.position.set(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
        }
        basketItems.push({ key: def.key || def.name, name: def.name || "",
          units: units, large: large, turned: turned,
          effX: turned ? size.z : size.x, effZ: turned ? size.x : size.z,
          sizeY: size.y, root: wrap, container: container });
        relayoutBasket();
        setBasket(true);       /* show the basket with the product inside */
        updateBasketUI();
        if (bridge) bridge.wake();
        return { ok: true, count: basketItems.length,
          units: basketUsedUnits(), capacity: BASKET_CAPACITY };
      })
      .catch(function (err) {
        console.warn("basket add failed:", def.key, err);
        return { ok: false, reason: "load-failed" };
      });
  }
  function clearBasket() {
    basketItems.forEach(function (it) {
      try { it.container.removeAllFromScene(); } catch (e) {}
      try { it.container.dispose(); } catch (e) {}
      try { it.root.dispose(); } catch (e) {}
    });
    basketItems = [];
    basketCells = [];
    updateBasketUI();
    if (bridge) bridge.wake();
  }

  /* public surface, available even before the bridge appears */
  window.__activeRoom = "main";
  window.__basketOn = false;
  window.__setBasket = function (on) { return setBasket(on); };
  window.__toggleBasket = function () { return setBasket(!basketOn); };
  window.__addToBasket = function (def) { return addToBasket(def); };
  window.__clearBasket = function () { clearBasket(); };
  window.__basketItems = function () {
    return basketItems.map(function (it) {
      return { key: it.key, name: it.name, units: it.units, fitScale: it.fitScale };
    });
  };
  window.__basketCount = 0;
  window.__basketUnits = 0;
  window.__basketCapacity = BASKET_CAPACITY;

  var buildAttempted = false;
  function tryBuild() {
    if (buildAttempted) return true;
    var b = window.__srBridge;
    if (!window.BABYLON || !b || !b.scene || !b.camera || !b.canvas ||
        typeof b.wake !== "function") {
      return false;
    }
    buildAttempted = true;
    bridge = b;
    scene = b.scene;
    createBasketUI();
    buildBasket();
    window.__basketUIReady = true;
    return true;
  }
  if (!tryBuild()) {
    var waitTimer = setInterval(function () {
      if (tryBuild()) clearInterval(waitTimer);
    }, 50);
  }
})();
