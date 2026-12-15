/* MAGPIE (MAGnetostatic Placement & Interaction Engine): controls, 3D CAD view, mesh, field map, plots. */
(function () {
  "use strict";
  const S = window.MagnetSim;
  const $ = (id) => document.getElementById(id);

  const state = {
    type: "quad",
    p: null,
    model: null,
    solver: null,
    faces: [],
    view: "full",
    yaw: -0.65,
    pitch: 0.45,
    zoom: 1,
    grid: 161,
    solveStart: 0,
    solveMs: 0,
    raf: 0,
    timer: 0,
    mp: null,
  };
  const C = {};
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    ["bg", "fg", "muted", "card", "border", "theme", "iron", "copper", "coilneg", "warn"].forEach(
      (k) => (C[k] = cs.getPropertyValue("--" + k).trim())
    );
  }
  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";

  // ---------- controls ----------
  const CONTROLS = [
    { key: "R", label: (t) => (t === "dipole" ? "Half-gap" : "Aperture radius"), unit: "mm", min: 10, max: 60, step: 1 },
    { key: "w", label: () => "Pole width", unit: "mm", min: 10, max: 160, step: 1 },
    { key: "Ry", label: (t) => (t === "dipole" ? "Window half-height" : "Yoke inner radius"), unit: "mm", min: 40, max: 200, step: 1 },
    { key: "t", label: () => "Yoke thickness", unit: "mm", min: 10, max: 120, step: 1 },
    { key: "cw", label: () => "Coil thickness", unit: "mm", min: 4, max: 80, step: 1 },
    { key: "NI", label: () => "Ampere-turns per coil", unit: "A", min: 500, max: 60000, step: 500 },
    { key: "mur", label: () => "Iron permeability μr", unit: "", min: 1, max: 10000, step: 1, mat: true },
    { key: "knee", label: () => "Saturation knee", unit: "T", min: 0.5, max: 2.4, step: 0.05, mat: true, dec: 2 },
    { key: "L", label: () => "Length (3D view only)", unit: "mm", min: 50, max: 800, step: 10 },
  ];
  const fmtInt = (v) => Math.round(v).toLocaleString("en-US");

  function buildTypes() {
    const box = $("types");
    box.innerHTML = "";
    [
      ["dipole", "Dipole"],
      ["quad", "Quadrupole"],
      ["sext", "Sextupole"],
    ].forEach(([k, name]) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", k === state.type);
      if (k === state.type) b.className = "on";
      b.onclick = () => {
        state.type = k;
        state.p = Object.assign({}, S.DEFAULTS[k]);
        buildTypes();
        buildSliders();
        rebuild();
      };
      box.appendChild(b);
    });
  }

  function buildSliders() {
    const box = $("sliders");
    box.innerHTML = "";
    CONTROLS.forEach((c) => {
      const row = document.createElement("label");
      row.className = "ctl";
      const name = document.createElement("span"),
        val = document.createElement("span"),
        inp = document.createElement("input");
      name.textContent = c.label(state.type);
      val.className = "val";
      inp.type = "range";
      inp.min = c.min;
      inp.max = c.max;
      inp.step = c.step;
      inp.value = state.p[c.key];
      const show = () => (val.textContent = (c.dec ? (+state.p[c.key]).toFixed(c.dec) : fmtInt(state.p[c.key])) + (c.unit ? " " + c.unit : ""));
      inp.addEventListener("input", () => {
        state.p[c.key] = +inp.value;
        show();
        if (c.mat && state.p.mat !== "custom") {
          state.p.mat = "custom";
          syncMaterial();
        }
        rebuild();
      });
      if (c.key === "knee") row.classList.toggle("dim", !state.p.sat);
      show();
      row.append(name, val, inp);
      box.appendChild(row);
    });
    syncMaterial();
  }

  // ---------- material ----------
  (function buildMat() {
    const sel = $("mat");
    Object.keys(S.MATERIALS).forEach((k) => {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = S.MATERIALS[k].label;
      sel.appendChild(o);
    });
    sel.addEventListener("change", () => {
      const M = S.MATERIALS[sel.value];
      state.p.mat = sel.value;
      if (sel.value !== "custom") Object.assign(state.p, { mur: M.mur, knee: M.knee, sharp: M.sharp, sat: M.sat });
      buildSliders();
      rebuild();
    });
  })();
  function syncMaterial() {
    const p = state.p,
      M = S.MATERIALS[p.mat] || S.MATERIALS.custom;
    $("mat").value = p.mat || "custom";
    $("sat").checked = p.sat;
    $("sat").disabled = p.mur <= 1;
    $("matNote").textContent =
      M.note +
      (p.mur <= 1
        ? ""
        : p.sat
          ? " Solved as nonlinear: the permeability follows the curve."
          : " Solved as linear: μr stays at " + fmtInt(p.mur) + ".");
    drawBH();
  }

  // B-H curve with the operating point of the solved design
  function drawBH() {
    const cv = $("cvBH");
    if (!cv || !state.p) return;
    const p = state.p,
      MU0 = S.MU0;
    const Hs = [],
      Bs = [];
    for (let i = 1; i <= 200; i++) {
      const B = (2.6 * i) / 200;
      const mu = p.sat ? S.muR(B, p.mur, p.knee, p.sharp) : p.mur;
      Hs.push(B / (MU0 * mu));
      Bs.push(B);
    }
    const lx = (h) => Math.log10(Math.max(h, 1));
    const f = frame(cv, [1, 6.3], [0, 2.6], { noXTicks: true });
    f.ctx.fillStyle = C.muted;
    f.ctx.font = "9px system-ui, sans-serif";
    [1, 2, 3, 4, 5, 6].forEach((e) => {
      f.ctx.textAlign = "center";
      f.ctx.fillText("1e" + e, f.X(e), f.H - f.B + 11);
    });
    f.ctx.textAlign = "right";
    f.ctx.fillText("H (A/m)", f.W - f.R, f.H - 2);
    f.ctx.textAlign = "left";
    f.ctx.fillText("B (T)", f.L + 3, f.T + 9);
    const keep = Hs.map((h) => h >= 10);
    line(
      f,
      Hs.map(lx).filter((x, i) => keep[i]),
      Bs.filter((b, i) => keep[i]),
      C.copper,
      null,
      2
    );
    const vx = [],
      vy = [];
    for (let e = 1; e <= 6.3; e += 0.05) {
      vx.push(e);
      vy.push(Math.min(2.6, MU0 * Math.pow(10, e)));
    }
    line(f, vx, vy, C.muted, [3, 3], 1);
    f.ctx.fillStyle = C.muted;
    f.ctx.fillText("air", f.X(5.9) - 10, f.Y(Math.min(2.5, MU0 * Math.pow(10, 5.9))) + 12);
    if (state.peakB != null && p.mur > 1) {
      const B = state.peakB,
        mu = p.sat ? S.muR(B, p.mur, p.knee, p.sharp) : p.mur,
        H = B / (MU0 * mu);
      const x = f.X(lx(H)),
        y = f.Y(Math.min(2.6, B));
      f.ctx.fillStyle = C.theme;
      f.ctx.beginPath();
      f.ctx.arc(x, y, 4, 0, 7);
      f.ctx.fill();
      f.ctx.textAlign = x > f.W / 2 ? "right" : "left";
      f.ctx.fillText("your iron peaks here", x + (x > f.W / 2 ? -7 : 7), y + 3);
      f.ctx.textAlign = "left";
    }
  }

  // ---------- pipeline ----------
  function setStep(step, finished) {
    const order = ["cad", "mesh", "solve", "field"],
      idx = order.indexOf(step);
    document.querySelectorAll("#pipeline li").forEach((li) => {
      const i = order.indexOf(li.dataset.step);
      li.className = i < idx || (finished && i === idx) ? "done" : i === idx ? "active" : "";
    });
    document
      .querySelectorAll(".panel")
      .forEach((p) => p.classList.toggle("lit", p.dataset.step === step || (step === "solve" && p.dataset.step === "field")));
  }

  // ---------- model / solve ----------
  function rebuild() {
    state.model = S.buildModel(state.type, state.p);
    state.peakB = null;
    state.faces = buildFaces(state.model);
    $("warnings").innerHTML = state.model.warnings.map((w) => "⚠ " + w).join("<br>");
    setStep("cad");
    draw3D();
    cancelAnimationFrame(state.raf);
    clearTimeout(state.timer);
    state.timer = setTimeout(remesh, 180);
  }

  function remesh() {
    state.solver = new S.Solver(state.model, state.grid);
    state.mp = null;
    setStep("mesh");
    drawMesh();
    state.timer = setTimeout(startSolve, 250);
  }

  function startSolve() {
    const s = state.solver;
    setStep("solve");
    state.solveStart = performance.now();
    let lastDraw = 0;
    const tick = () => {
      if (s !== state.solver) return;
      const t0 = performance.now();
      let done = false;
      while (performance.now() - t0 < 14 && !done) done = s.step(3);
      state.solveMs = performance.now() - state.solveStart;
      const now = performance.now();
      if (done || now - lastDraw > 150) {
        if (!done) s.computeB();
        state.mp = s.multipoles(12);
        drawField();
        drawResults();
        lastDraw = now;
      }
      if (!done) state.raf = requestAnimationFrame(tick);
      else setStep("field", true);
    };
    state.raf = requestAnimationFrame(tick);
  }

  // ---------- canvas helpers ----------
  function fit(cv) {
    const r = cv.getBoundingClientRect(),
      dpr = window.devicePixelRatio || 1;
    const W = Math.max(10, r.width),
      H = Math.max(10, r.height);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    return { ctx, W, H };
  }
  function hexRgb(hex) {
    const h = hex.replace("#", "");
    const v = parseInt(
      h.length === 3
        ? h
            .split("")
            .map((c) => c + c)
            .join("")
        : h,
      16
    );
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  // ---------- 3D CAD view ----------
  function buildFaces(m) {
    const faces = [];
    m.prisms.forEach((pr) => {
      const col = pr.kind === "iron" ? "iron" : "copper",
        P = pr.poly,
        n = P.length;
      faces.push({ pts: P.map((p) => [p[0], p[1], pr.z1]), n: [0, 0, 1], c: col });
      faces.push({
        pts: P.slice()
          .reverse()
          .map((p) => [p[0], p[1], pr.z0]),
        n: [0, 0, -1],
        c: col,
      });
      for (let i = 0; i < n; i++) {
        const a = P[i],
          b = P[(i + 1) % n],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          l = Math.hypot(dx, dy) || 1;
        if (pr.ring && Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-6 * (1 + Math.abs(a[0]) + Math.abs(a[1]))) continue; // internal seam
        faces.push({
          pts: [
            [a[0], a[1], pr.z0],
            [b[0], b[1], pr.z0],
            [b[0], b[1], pr.z1],
            [a[0], a[1], pr.z1],
          ],
          n: [dy / l, -dx / l, 0],
          c: col,
        });
      }
    });
    return faces;
  }

  function draw3D() {
    const { ctx, W, H } = fit($("cv3d"));
    const m = state.model;
    const cy = Math.cos(state.yaw),
      sy = Math.sin(state.yaw),
      cp = Math.cos(state.pitch),
      sp = Math.sin(state.pitch);
    const rotv = (x, y, z) => {
      const x1 = x * cy + z * sy,
        z1 = -x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    const size = Math.hypot(m.ext, m.p.L / 2 + 40);
    const camD = size * 4,
      scale = (Math.min(W, H) / (2.3 * size)) * state.zoom;
    const proj = (v) => {
      const f = camD / (camD - v[2]);
      return [W / 2 + v[0] * f * scale, H / 2 - v[1] * f * scale];
    };
    const light = (() => {
      const l = [-0.35, 0.65, 0.68],
        n = Math.hypot(...l);
      return l.map((v) => v / n);
    })();
    const cols = { iron: hexRgb(C.iron), copper: hexRgb(C.copper) };
    const list = [];
    for (const f of state.faces) {
      const nv = rotv(f.n[0], f.n[1], f.n[2]);
      if (nv[2] <= 1e-6) continue;
      const vs = f.pts.map((p) => rotv(p[0], p[1], p[2]));
      let z = 0;
      vs.forEach((v) => (z += v[2]));
      const sh = 0.38 + 0.62 * Math.max(0, nv[0] * light[0] + nv[1] * light[1] + nv[2] * light[2]);
      list.push({ z: z / vs.length, sp: vs.map(proj), rgb: cols[f.c].map((c) => Math.round(c * sh)) });
    }
    list.sort((a, b) => a.z - b.z);
    ctx.lineJoin = "round";
    for (const f of list) {
      ctx.beginPath();
      f.sp.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      const c = "rgb(" + f.rgb.join(",") + ")";
      ctx.fillStyle = c;
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.6;
      ctx.fill();
      ctx.stroke();
    }
    // beam axis
    const a = proj(rotv(0, 0, -m.p.L * 0.85)),
      b = proj(rotv(0, 0, m.p.L * 0.85));
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = C.theme;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.muted;
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(S.TYPES[m.type].label + " · fictional test magnet", 10, H - 26);
    ctx.fillText("length " + m.p.L + " mm · " + m.nPoles + " poles · dashed: beam axis", 10, H - 10);
  }

  (function bind3D() {
    const cv = $("cv3d");
    let drag = null;
    cv.addEventListener("pointerdown", (e) => {
      drag = [e.clientX, e.clientY, state.yaw, state.pitch];
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener("pointermove", (e) => {
      if (!drag) return;
      state.yaw = drag[2] + (e.clientX - drag[0]) * 0.008;
      state.pitch = Math.max(-1.5, Math.min(1.5, drag[3] + (e.clientY - drag[1]) * 0.008));
      draw3D();
    });
    cv.addEventListener("pointerup", () => (drag = null));
    cv.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        state.zoom = Math.max(0.4, Math.min(4, state.zoom * Math.exp(-e.deltaY * 0.0015)));
        draw3D();
      },
      { passive: false }
    );
    cv.addEventListener("dblclick", () => {
      state.yaw = -0.65;
      state.pitch = 0.45;
      state.zoom = 1;
      draw3D();
    });
  })();

  // ---------- 2D views ----------
  function viewport(W, H) {
    const m = state.model;
    let half,
      vx = 0,
      vy = 0;
    if (state.view === "full") half = m.ext * 1.06;
    else half = m.n === 1 ? Math.max(m.R * 2.2, m.p.w / 2 + 12) : m.R * 1.7;
    const k = Math.min(W, H) / (2 * half);
    return {
      k,
      half,
      x0: vx - W / (2 * k),
      x1: vx + W / (2 * k),
      y0: vy - H / (2 * k),
      y1: vy + H / (2 * k),
      sx: (x) => W / 2 + (x - vx) * k,
      sy: (y) => H / 2 - (y - vy) * k,
      wx: (px) => vx + (px - W / 2) / k,
      wy: (py) => vy - (py - H / 2) / k,
    };
  }

  function cellImage(s, colorFn) {
    const nc = s.nc,
      img = new ImageData(nc, nc),
      d = img.data;
    for (let j = 0; j < nc; j++)
      for (let i = 0; i < nc; i++) {
        const c = j * nc + i,
          o = ((nc - 1 - j) * nc + i) * 4,
          rgb = colorFn(c);
        d[o] = rgb[0];
        d[o + 1] = rgb[1];
        d[o + 2] = rgb[2];
        d[o + 3] = 255;
      }
    const off = document.createElement("canvas");
    off.width = nc;
    off.height = nc;
    off.getContext("2d").putImageData(img, 0, 0);
    return off;
  }

  function blitCells(ctx, s, off, vp, smooth) {
    // world rect of the grid: [-D, D]^2
    const D = s.D;
    ctx.imageSmoothingEnabled = smooth;
    ctx.drawImage(off, vp.sx(-D), vp.sy(D), 2 * D * vp.k, 2 * D * vp.k);
  }

  function drawOutlines(ctx, vp, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    state.model.prisms.forEach((pr) => {
      if (!pr.section || pr.ring) return;
      ctx.beginPath();
      pr.poly.forEach((p, i) => (i ? ctx.lineTo(vp.sx(p[0]), vp.sy(p[1])) : ctx.moveTo(vp.sx(p[0]), vp.sy(p[1]))));
      ctx.closePath();
      ctx.stroke();
    });
    const m = state.model;
    if (m.n > 1)
      [m.p.Ry, m.p.Ry + m.p.t].forEach((r) => {
        ctx.beginPath();
        ctx.arc(vp.sx(0), vp.sy(0), r * vp.k, 0, 2 * Math.PI);
        ctx.stroke();
      });
  }

  function drawMesh() {
    const s = state.solver;
    if (!s) return;
    const { ctx, W, H } = fit($("cvMesh"));
    const vp = viewport(W, H);
    const bg = hexRgb(C.bg),
      fe = hexRgb(C.iron),
      cp = hexRgb(C.copper),
      cn = hexRgb(C.coilneg);
    const mix = (a, b, f) => [0, 1, 2].map((i) => Math.round(a[i] * (1 - f) + b[i] * f));
    const off = cellImage(s, (c) => {
      if (s.J[c] > 0) return mix(bg, cp, 0.85);
      if (s.J[c] < 0) return mix(bg, cn, 0.85);
      return s.fFe[c] > 0 ? mix(bg, fe, 0.25 + 0.6 * s.fFe[c]) : bg;
    });
    blitCells(ctx, s, off, vp, false);
    const px = s.h * vp.k;
    if (px >= 3) {
      ctx.strokeStyle = isDark() ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (let i = 0; i <= s.nc; i++) {
        const x = vp.sx(-s.D + i * s.h),
          y = vp.sy(-s.D + i * s.h);
        if (x >= 0 && x <= W) {
          ctx.moveTo(x, Math.max(0, vp.sy(s.D)));
          ctx.lineTo(x, Math.min(H, vp.sy(-s.D)));
        }
        if (y >= 0 && y <= H) {
          ctx.moveTo(Math.max(0, vp.sx(-s.D)), y);
          ctx.lineTo(Math.min(W, vp.sx(s.D)), y);
        }
      }
      ctx.stroke();
    }
    drawOutlines(ctx, vp, C.theme, 1);
    $("meshInfo").textContent = fmtInt(s.nc * s.nc) + " cells · " + s.h.toFixed(2) + " mm" + (px < 3 ? " · pick “aperture” to see cells" : "");
    $("meshLegend").innerHTML =
      '<span><i style="background:' +
      C.iron +
      '"></i>iron (' +
      fmtInt(s.ironCells) +
      " cells)</span>" +
      '<span><i style="background:' +
      C.copper +
      '"></i>coil, current out of page</span>' +
      '<span><i style="background:' +
      C.coilneg +
      '"></i>coil, current into page</span>' +
      '<span><i style="border:1px solid ' +
      C.theme +
      '"></i>CAD outline</span>';
  }

  const VIRIDIS = [
    [68, 1, 84],
    [72, 40, 120],
    [62, 74, 137],
    [49, 104, 142],
    [38, 130, 142],
    [31, 158, 137],
    [53, 183, 121],
    [109, 205, 89],
    [180, 222, 44],
    [253, 231, 37],
  ];
  function cmap(t) {
    t = Math.max(0, Math.min(1, t)) * (VIRIDIS.length - 1);
    const i = Math.min(VIRIDIS.length - 2, Math.floor(t)),
      f = t - i,
      a = VIRIDIS[i],
      b = VIRIDIS[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function percentile(arr, q, filter) {
    const v = [];
    for (let i = 0; i < arr.length; i++) if (!filter || filter(i)) v.push(arr[i]);
    if (!v.length) return 0;
    v.sort((a, b) => a - b);
    return v[Math.min(v.length - 1, Math.floor(q * v.length))];
  }

  function drawField() {
    const s = state.solver;
    if (!s) return;
    const { ctx, W, H } = fit($("cvField"));
    const vp = viewport(W, H);
    const bmax = Math.max(1e-6, percentile(s.Bm, 0.995));
    const off = cellImage(s, (c) => cmap(s.Bm[c] / bmax));
    blitCells(ctx, s, off, vp, true);

    // flux lines: contours of A (equal flux between lines)
    const N = s.N,
      A = s.A;
    let amin = Infinity,
      amax = -Infinity;
    for (let k = 0; k < A.length; k++) {
      if (A[k] < amin) amin = A[k];
      if (A[k] > amax) amax = A[k];
    }
    const nl = 44,
      dA = (amax - amin) / nl;
    if (dA > 0 && $("linesChk").checked) {
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      const X = (i) => vp.sx(-s.D + i * s.h),
        Y = (j) => vp.sy(-s.D + j * s.h);
      const i0 = Math.max(0, Math.floor((vp.x0 + s.D) / s.h)),
        i1 = Math.min(N - 2, Math.ceil((vp.x1 + s.D) / s.h));
      const j0 = Math.max(0, Math.floor((vp.y0 + s.D) / s.h)),
        j1 = Math.min(N - 2, Math.ceil((vp.y1 + s.D) / s.h));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const a = A[j * N + i],
            b = A[j * N + i + 1],
            c = A[(j + 1) * N + i + 1],
            d = A[(j + 1) * N + i];
          const lo = Math.min(a, b, c, d),
            hi = Math.max(a, b, c, d);
          let l0 = Math.ceil((lo - amin) / dA - 0.5),
            l1 = Math.floor((hi - amin) / dA - 0.5);
          for (let l = Math.max(0, l0); l <= Math.min(nl - 1, l1); l++) {
            const L = amin + (l + 0.5) * dA,
              pts = [];
            const edge = (v1, v2, x1, y1, x2, y2) => {
              if (v1 < L !== v2 < L) {
                const f = (L - v1) / (v2 - v1);
                pts.push([x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]);
              }
            };
            edge(a, b, i, j, i + 1, j);
            edge(b, c, i + 1, j, i + 1, j + 1);
            edge(d, c, i, j + 1, i + 1, j + 1);
            edge(a, d, i, j, i, j + 1);
            for (let q = 0; q + 1 < pts.length; q += 2) {
              ctx.moveTo(X(pts[q][0]), Y(pts[q][1]));
              ctx.lineTo(X(pts[q + 1][0]), Y(pts[q + 1][1]));
            }
          }
        }
      ctx.stroke();
    }
    drawOutlines(ctx, vp, isDark() ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)", 0.8);
    // reference circle for harmonics
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = C.theme;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(vp.sx(0), vp.sy(0), state.model.Rref * vp.k, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
    // colour bar
    const bw = 10,
      bh = Math.min(160, H - 40),
      bx = W - bw - 34,
      by = 14;
    for (let y = 0; y < bh; y++) {
      ctx.fillStyle =
        "rgb(" +
        cmap(1 - y / bh)
          .map(Math.round)
          .join(",") +
        ")";
      ctx.fillRect(bx, by + y, bw, 1.5);
    }
    ctx.fillStyle = "#fff";
    ctx.font = "11px system-ui, sans-serif";
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 3;
    ctx.fillText(bmax.toFixed(2) + " T", bx - 4, by - 3);
    ctx.fillText("0", bx + bw + 4, by + bh);
    ctx.shadowBlur = 0;
    state.fieldVp = vp;
    state.fieldBmax = bmax;
    const sv = state.solver;
    setOverlay("field", { key: state.view + W + "x" + H, sample: (x, y) => sv.sampleB(x, y), wx: vp.wx, wy: vp.wy, bmax, lim: sv.D });
  }

  // ---------- flux overlay: static or flowing arrows along B (field panel and Try it) ----------
  const OV = { mode: "flow", raf: 0, T: {} };
  function ovTarget(name, baseId, ovId) {
    const t = { name, base: $(baseId), cv: $(ovId), parts: [], visible: true, src: null };
    new IntersectionObserver((es) => (t.visible = es[0].isIntersecting)).observe(t.base);
    OV.T[name] = t;
  }
  ovTarget("field", "cvField", "cvFieldOv");

  function arrowAt(ctx, x, y, ux, uy, len, alpha) {
    const hx = x + (ux * len) / 2,
      hy = y + (uy * len) / 2,
      tx = x - (ux * len) / 2,
      ty = y - (uy * len) / 2,
      hs = Math.max(3, len * 0.35);
    const draw = (col, w) => {
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + ux * 1.5, hy + uy * 1.5);
      ctx.lineTo(hx - ux * hs - uy * hs * 0.55, hy - uy * hs + ux * hs * 0.55);
      ctx.lineTo(hx - ux * hs + uy * hs * 0.55, hy - uy * hs - ux * hs * 0.55);
      ctx.closePath();
      ctx.fill();
    };
    ctx.globalAlpha = alpha * 0.55;
    draw("rgba(0,0,0,0.9)", 3);
    ctx.globalAlpha = alpha;
    draw("#ffffff", 1.4);
    ctx.globalAlpha = 1;
  }
  function ovCtx(t) {
    const r = t.base.getBoundingClientRect(),
      dpr = window.devicePixelRatio || 1;
    if (t.cv.width !== Math.round(r.width * dpr) || t.cv.height !== Math.round(r.height * dpr)) {
      t.cv.width = Math.round(r.width * dpr);
      t.cv.height = Math.round(r.height * dpr);
    }
    const ctx = t.cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    return { ctx, W: r.width, H: r.height };
  }
  // src: { key, sample(x,y) -> [Bx,By] (world mm, T), wx(px), wy(py), bmax, lim }
  function setOverlay(name, src) {
    const t = OV.T[name];
    if (!src || !t.src || t.src.key !== src.key) t.parts = [];
    t.src = src;
    paintOverlay(t);
  }
  function screenDir(src, px, py) {
    const x = src.wx(px),
      y = src.wy(py);
    if (Math.abs(x) > src.lim || Math.abs(y) > src.lim) return null;
    const b = src.sample(x, y),
      m = Math.hypot(b[0], b[1]);
    return [b[0], -b[1], m];
  }
  function paintOverlay(t) {
    if (!t.src || OV.mode === "off") {
      ovCtx(t);
      return;
    }
    if (OV.mode === "arrows") {
      const { ctx, W, H } = ovCtx(t),
        sp = 24,
        src = t.src;
      for (let py = sp / 2; py < H; py += sp)
        for (let px = sp / 2; px < W; px += sp) {
          const d = screenDir(src, px, py);
          if (!d || d[2] < 0.02 * src.bmax) continue;
          const k = Math.min(1, Math.sqrt(d[2] / src.bmax));
          arrowAt(ctx, px, py, d[0] / d[2], d[1] / d[2], sp * (0.35 + 0.55 * k), 0.35 + 0.6 * k);
        }
      return;
    }
    if (!OV.raf) OV.raf = requestAnimationFrame(flowStep);
  }
  function spawn(t, p, W, H) {
    const src = t.src;
    for (let tries = 0; tries < 12; tries++) {
      const px = Math.random() * W,
        py = Math.random() * H,
        d = screenDir(src, px, py);
      if ((d && d[2] > 0.04 * src.bmax) || tries === 11) {
        p.x = px;
        p.y = py;
        p.age = 0;
        p.life = 70 + Math.random() * 90;
        return;
      }
    }
  }
  function flowStep() {
    OV.raf = 0;
    if (OV.mode !== "flow") return;
    let any = false;
    for (const t of Object.values(OV.T)) {
      if (!t.src || !t.visible || document.hidden) continue;
      any = true;
      const { ctx, W, H } = ovCtx(t),
        src = t.src;
      const want = Math.round(Math.min(t.name === "field" ? 420 : 320, (W * H) / 900));
      while (t.parts.length < want) {
        const p = {};
        spawn(t, p, W, H);
        p.age = Math.random() * p.life;
        t.parts.push(p);
      }
      t.parts.length = want;
      for (const p of t.parts) {
        const d = screenDir(src, p.x, p.y);
        if (!d || d[2] < 0.01 * src.bmax || p.age > p.life || p.x < 0 || p.y < 0 || p.x > W || p.y > H) {
          spawn(t, p, W, H);
          continue;
        }
        const k = Math.min(1, Math.sqrt(d[2] / src.bmax)),
          ux = d[0] / d[2],
          uy = d[1] / d[2],
          spd = 0.35 + 2.2 * k;
        p.x += ux * spd;
        p.y += uy * spd;
        p.age++;
        const fade = Math.min(1, p.age / 15, (p.life - p.age) / 15);
        arrowAt(ctx, p.x, p.y, ux, uy, 7 + 9 * k, Math.max(0, fade) * (0.45 + 0.55 * k));
      }
    }
    // keep ticking while something can animate (cheap when all are off-screen)
    OV.raf = requestAnimationFrame(flowStep);
    if (!any) {
      cancelAnimationFrame(OV.raf);
      OV.raf = 0;
      setTimeout(() => {
        if (OV.mode === "flow" && !OV.raf) OV.raf = requestAnimationFrame(flowStep);
      }, 400);
    }
  }
  document.querySelectorAll(".ovSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      OV.mode = b.dataset.ov;
      document.querySelectorAll(".ovSeg button").forEach((o) => o.classList.toggle("on", o.dataset.ov === OV.mode));
      Object.values(OV.T).forEach((t) => {
        t.parts = [];
        paintOverlay(t);
      });
    })
  );
  $("linesChk").addEventListener("change", () => drawField());

  $("cvField").addEventListener("mousemove", (e) => {
    const s = state.solver,
      vp = state.fieldVp;
    if (!s || !vp) return;
    const r = e.currentTarget.getBoundingClientRect(),
      x = vp.wx(e.clientX - r.left),
      y = vp.wy(e.clientY - r.top);
    if (Math.abs(x) > s.D || Math.abs(y) > s.D) return;
    const b = s.sampleB(x, y),
      i = Math.floor((x + s.D) / s.h),
      j = Math.floor((y + s.D) / s.h),
      c = j * s.nc + i;
    const what = s.fFe[c] >= 0.5 ? "iron" : s.J[c] ? "coil" : "air";
    $("readout").textContent =
      "x " +
      x.toFixed(1) +
      " mm, y " +
      y.toFixed(1) +
      " mm (" +
      what +
      ")  |B| " +
      Math.hypot(b[0], b[1]).toFixed(4) +
      " T  Bx " +
      b[0].toFixed(4) +
      "  By " +
      b[1].toFixed(4);
  });

  // ---------- plots ----------
  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1,
      step0 = span / n,
      mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= step0);
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * span; v += step) out.push(+v.toPrecision(10));
    return out;
  }
  function frame(cv, xr, yr, opts) {
    const { ctx, W, H } = fit(cv);
    const L = 46,
      R = 8,
      T = 8,
      B = 24;
    const logy = opts && opts.logy;
    const fy = (v) => (logy ? Math.log10(Math.max(v, 1e-30)) : v);
    const ylo = fy(yr[0]),
      yhi = fy(yr[1]);
    const X = (x) => L + ((x - xr[0]) / (xr[1] - xr[0] || 1)) * (W - L - R);
    const Y = (y) => H - B - ((fy(y) - ylo) / (yhi - ylo || 1)) * (H - T - B);
    ctx.font = "10px system-ui, sans-serif";
    ctx.fillStyle = C.muted;
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1;
    const yt = logy
      ? niceTicks(Math.ceil(ylo), Math.floor(yhi), 4)
          .filter(Number.isInteger)
          .map((e) => Math.pow(10, e))
      : niceTicks(yr[0], yr[1], 4);
    yt.forEach((v) => {
      const y = Y(v);
      ctx.beginPath();
      ctx.moveTo(L, y);
      ctx.lineTo(W - R, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(logy ? "1e" + Math.round(Math.log10(v)) : +v.toPrecision(3), L - 4, y + 3);
    });
    if (!(opts && opts.noXTicks))
      niceTicks(xr[0], xr[1], 5).forEach((v) => {
        ctx.textAlign = "center";
        ctx.fillText(+v.toPrecision(4), X(v), H - B + 13);
      });
    if (opts && opts.xlabel) {
      ctx.textAlign = "right";
      ctx.fillText(opts.xlabel, W - R, H - 2);
    }
    ctx.textAlign = "left";
    return { ctx, W, H, X, Y, L, R, T, B };
  }
  function line(f, xs, ys, color, dash, width) {
    const ctx = f.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1.6;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    xs.forEach((x, i) => (i ? ctx.lineTo(f.X(x), f.Y(ys[i])) : ctx.moveTo(f.X(x), f.Y(ys[i]))));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function midplane() {
    const s = state.solver,
      m = state.model;
    const xr = m.n === 1 ? m.p.w / 2 + 20 : m.R * 0.95,
      xs = [],
      ys = [],
      ideal = [];
    const id = S.idealStrength(m).value;
    for (let i = 0; i <= 160; i++) {
      const x = -xr + (2 * xr * i) / 160;
      xs.push(x);
      ys.push(s.sampleB(x, 0)[1]);
      const xm = x * 1e-3;
      ideal.push(m.n === 1 ? id : m.n === 2 ? id * xm : (id / 2) * xm * xm);
    }
    return { xs, ys, ideal };
  }

  function drawResults() {
    const s = state.solver,
      m = state.model,
      mp = state.mp;
    if (!s || !mp) return;
    const ideal = S.idealStrength(m),
      str = s.strength(mp);
    const unitFmt = (v) => (m.n === 3 ? v.toFixed(0) : m.n === 2 ? v.toFixed(2) : v.toFixed(3));
    $("kMain").textContent = m.n === 1 ? "Dipole field B₀" : m.n === 2 ? "Gradient G" : "Sextupole strength B″";
    $("sMain").textContent = unitFmt(str) + " " + ideal.unit;
    $("sIdeal").textContent =
      "ideal iron: " + unitFmt(ideal.value) + " " + ideal.unit + " (efficiency " + ((100 * str) / ideal.value).toFixed(1) + "%)";
    const peak = percentile(s.Bm, 0.995, (c) => s.fFe[c] >= 0.5);
    state.peakB = peak;
    drawBH();
    $("sPeak").textContent = peak.toFixed(2) + " T";
    const sat = $("sSat");
    const pp = state.p,
      muAt = S.muR(peak, pp.mur, pp.knee, pp.sharp),
      satd = pp.mur > 1 && muAt < 0.5 * pp.mur;
    sat.className = "s" + (satd ? " warn" : "");
    sat.textContent =
      pp.mur <= 1
        ? "no iron in this design"
        : !satd
          ? "below this material's knee (" + (+pp.knee).toFixed(2) + " T)"
          : pp.sat
            ? "past the knee: μr has dropped to " + fmtInt(muAt) + ", so efficiency falls"
            : "real iron would saturate here: tick “Nonlinear iron”";
    const J = m.Jcoil;
    $("sJ").textContent = J.toFixed(1) + " A/mm²";
    const js = $("sJs");
    js.className = "s" + (J > 15 ? " warn" : "");
    js.textContent = J > 15 ? "high: needs water-cooled conductor" : J > 1.5 ? "typical of water-cooled copper" : "air cooling could work";
    $("solveInfo").textContent =
      (s.converged ? "converged" : "solving…") +
      " · " +
      s.iters +
      " CG iterations" +
      (state.p.sat ? " · " + s.nlUpdates + " saturation updates" : "") +
      " · " +
      Math.round(state.solveMs) +
      " ms";

    // midplane
    const mpd = midplane();
    const all = mpd.ys.concat(mpd.ideal);
    let lo = Math.min(0, ...all),
      hi = Math.max(0, ...all),
      pad = 0.06 * (hi - lo || 1);
    $("midTitle").textContent =
      m.n === 1 ? "By along the midplane (T), solid: simulated, dashed: ideal" : "By along the midplane (T): sim (solid), ideal (dashed)";
    let f = frame($("cvMid"), [mpd.xs[0], mpd.xs[mpd.xs.length - 1]], [lo - pad, hi + pad], { xlabel: "x (mm)" });
    line(f, mpd.xs, mpd.ideal, C.muted, [5, 4], 1.2);
    line(f, mpd.xs, mpd.ys, C.theme, null, 1.8);

    // harmonics
    const allowed = (n) => n % (2 * m.n) === m.n % (2 * m.n) && (n / m.n) % 2 === 1;
    f = frame($("cvHarm"), [0.5, 12.5], [0.01, 1e4], { logy: true, noXTicks: true });
    const bw = (f.X(1) - f.X(0)) * 0.62;
    mp.forEach((o) => {
      const v = Math.hypot(o.b, o.a),
        x = f.X(o.n);
      f.ctx.fillStyle = o.n === m.n ? C.theme : allowed(o.n) ? C.copper : C.muted;
      if (v > 0.01) f.ctx.fillRect(x - bw / 2, f.Y(v), bw, f.Y(0.01) - f.Y(v));
      f.ctx.fillStyle = C.muted;
      f.ctx.textAlign = "center";
      f.ctx.fillText(o.n, x, f.H - f.B + 13);
    });
    f.ctx.textAlign = "right";
    f.ctx.font = "10px system-ui, sans-serif";
    f.ctx.fillStyle = C.copper;
    f.ctx.fillText("■ allowed by symmetry", f.W - f.R - 2, f.T + 10);
    f.ctx.fillStyle = C.muted;
    f.ctx.fillText("■ mesh/geometry error", f.W - f.R - 2, f.T + 22);
    f.ctx.textAlign = "left";

    // convergence
    const h = s.history;
    if (h.length) {
      const xs = h.map((e) => e.iter),
        ys = h.map((e) => e.residual);
      f = frame($("cvConv"), [0, Math.max(10, xs[xs.length - 1])], [Math.min(1e-9, ...ys), Math.max(1, ...ys)], {
        logy: true,
        xlabel: "CG iteration",
      });
      f.ctx.strokeStyle = C.border;
      f.ctx.setLineDash([2, 3]);
      for (let i = 1; i < h.length; i++)
        if (h[i].outer !== h[i - 1].outer) {
          const x = f.X(h[i].iter);
          f.ctx.beginPath();
          f.ctx.moveTo(x, f.T);
          f.ctx.lineTo(x, f.H - f.B);
          f.ctx.stroke();
        }
      f.ctx.setLineDash([]);
      line(f, xs, ys, C.theme, null, 1.5);
      f.ctx.fillStyle = C.muted;
      f.ctx.font = "10px system-ui, sans-serif";
      f.ctx.fillText("relative residual" + (state.p.sat ? "; dotted: saturation update" : ""), f.L + 6, f.T + 10);
    }
  }

  // ---------- misc ----------
  function redrawAll() {
    if (!state.model) return;
    draw3D();
    drawMesh();
    drawField();
    drawResults();
  }
  $("sat").addEventListener("change", (e) => {
    state.p.sat = e.target.checked;
    if (state.p.mat !== "custom" && S.MATERIALS[state.p.mat].sat !== state.p.sat) state.p.mat = "custom";
    buildSliders();
    rebuild();
  });
  $("grid").addEventListener("change", (e) => {
    state.grid = +e.target.value;
    rebuild();
  });
  $("resetBtn").addEventListener("click", () => {
    state.p = Object.assign({}, S.DEFAULTS[state.type]);
    buildSliders();
    rebuild();
  });
  document.querySelectorAll("#viewSeg button").forEach((b) =>
    b.addEventListener("click", () => {
      state.view = b.dataset.view;
      document.querySelectorAll("#viewSeg button").forEach((o) => o.classList.toggle("on", o === b));
      drawMesh();
      drawField();
    })
  );
  $("csvBtn").addEventListener("click", () => {
    const s = state.solver;
    if (!s || !s.converged) return;
    const mpd = midplane(),
      mp = s.multipoles(12);
    let csv = "# fictional " + state.type + " magnet; parameters " + JSON.stringify(state.p) + "\nx_mm,By_T,By_ideal_T\n";
    mpd.xs.forEach((x, i) => (csv += x.toFixed(3) + "," + mpd.ys[i].toExponential(6) + "," + mpd.ideal[i].toExponential(6) + "\n"));
    csv += "\nn,b_n_units,a_n_units,B_n_T\n";
    mp.forEach((o) => (csv += o.n + "," + o.b.toFixed(4) + "," + o.a.toFixed(4) + "," + o.B.toExponential(6) + "\n"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "magnet-" + state.type + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("themeBtn").addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    try {
      localStorage.setItem("theme", next);
    } catch (e) {}
    document.documentElement.setAttribute("data-theme", next);
    readColors();
    redrawAll();
  });
  let rz = 0;
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = setTimeout(redrawAll, 60);
  }).observe(document.querySelector(".panels"));

  readColors();
  state.p = Object.assign({}, S.DEFAULTS[state.type]);
  buildTypes();
  buildSliders();
  rebuild();
})();
