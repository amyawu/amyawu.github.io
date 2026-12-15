/*
 * MAGPIE (MAGnetostatic Placement & Interaction Engine): geometry + 2D magnetostatic solver.
 * No DOM; used by ui.js in the browser and testable in Node.
 *
 * Geometry is a generic, parametric textbook magnet (H-frame dipole, or a
 * quadrupole / sextupole with ideal r^n cos(n theta) pole profiles). The
 * iron curve is an illustrative analytic law, not measured material data.
 *
 * Physics: 2D vector potential A_z on a uniform grid,
 *   div( nu grad A ) = -mu0 J,   B = curl A,   nu = 1/mu_r(|B|),
 * discretized with box integration (cell-centred materials) and solved
 * by SOR with a damped fixed-point update of nu for saturation.
 */
(function (root) {
  "use strict";
  var MU0 = 4e-7 * Math.PI;
  var PI = Math.PI;

  function rot(p, a) {
    var c = Math.cos(a),
      s = Math.sin(a);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  }
  function area(poly) {
    var s = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i],
        q = poly[(i + 1) % poly.length];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return s / 2;
  }
  function ccw(poly) {
    return area(poly) < 0 ? poly.slice().reverse() : poly;
  }
  function bbox(poly) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    poly.forEach(function (p) {
      b[0] = Math.min(b[0], p[0]);
      b[1] = Math.min(b[1], p[1]);
      b[2] = Math.max(b[2], p[0]);
      b[3] = Math.max(b[3], p[1]);
    });
    return b;
  }
  function inPoly(poly, x, y) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0],
        yi = poly[i][1],
        xj = poly[j][0],
        yj = poly[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function rect(x0, y0, x1, y1) {
    return [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
  }

  // x > 0 with Re((x + i y)^n) = R^n : the ideal pole contour for a 2n-pole.
  function tipX(n, R, y) {
    if (n === 1) return R;
    var x = R + Math.abs(y),
      Rn = Math.pow(R, n);
    for (var k = 0; k < 60; k++) {
      var zr = 1,
        zi = 0;
      for (var m = 0; m < n - 1; m++) {
        var t = zr * x - zi * y;
        zi = zr * y + zi * x;
        zr = t;
      }
      var f = zr * x - zi * y - Rn,
        fp = n * zr;
      var dx = f / fp;
      x -= dx;
      if (Math.abs(dx) < 1e-10) break;
    }
    return x;
  }

  // Illustrative permeability law: flat at low field, rolling off past the knee.
  // sharp sets how abruptly the material saturates.
  function muR(B, mur0, knee, sharp) {
    return 1 + (mur0 - 1) / (1 + Math.pow(B / (knee || 1.5), sharp || 10));
  }

  // Generic, textbook-style materials (illustrative curves, not measured data).
  var MATERIALS = {
    steel: {
      label: "Low-carbon steel",
      mur: 3000,
      knee: 1.5,
      sharp: 10,
      sat: true,
      note: "The usual magnet iron: high permeability, saturates around 1.5–2 T.",
    },
    silicon: {
      label: "Silicon steel",
      mur: 6000,
      knee: 1.35,
      sharp: 12,
      sat: true,
      note: "More permeable at low field, but saturates a little earlier.",
    },
    cofe: { label: "Cobalt-iron", mur: 4000, knee: 1.9, sharp: 12, sat: true, note: "Expensive alloy that stays unsaturated to higher fields." },
    cast: { label: "Cast iron", mur: 500, knee: 0.9, sharp: 6, sat: true, note: "Cheap but poor: low permeability and early, gradual saturation." },
    linear: {
      label: "Ideal linear iron",
      mur: 3000,
      knee: 1.5,
      sharp: 10,
      sat: false,
      note: "Never saturates: B grows in proportion to H forever. A useful idealization.",
    },
    air: {
      label: "No iron (air)",
      mur: 1,
      knee: 1.5,
      sharp: 10,
      sat: false,
      note: "Iron removed: the coils alone. Shows what the iron is doing for you.",
    },
    custom: { label: "Custom", note: "Your own curve: set the permeability and the saturation knee." },
  };

  var TYPES = {
    dipole: { n: 1, label: "Dipole (H-frame)" },
    quad: { n: 2, label: "Quadrupole" },
    sext: { n: 3, label: "Sextupole" },
  };

  var DEFAULTS = {
    dipole: { R: 20, w: 100, Ry: 90, t: 60, cw: 40, NI: 20000, L: 300, mat: "steel", mur: 3000, knee: 1.5, sharp: 10, sat: true },
    quad: { R: 30, w: 40, Ry: 110, t: 40, cw: 20, NI: 8000, L: 250, mat: "steel", mur: 3000, knee: 1.5, sharp: 10, sat: true },
    sext: { R: 35, w: 26, Ry: 110, t: 35, cw: 15, NI: 4000, L: 200, mat: "steel", mur: 3000, knee: 1.5, sharp: 10, sat: true },
  };

  /*
   * Build the "CAD" model: a list of prisms {kind, poly (CCW, mm), z0, z1, sign, block, section}.
   * section = true for prisms that cut the z = 0 plane and enter the 2D solve.
   */
  function buildModel(type, p) {
    var n = TYPES[type].n;
    var c = 2; // clearance between parts, mm
    var R = p.R,
      w = p.w,
      t = p.t,
      halfL = p.L / 2;
    var prisms = [],
      warnings = [];
    var xt = tipX(n, R, w / 2);
    var poles, xo, xc0, xc1, cwEff, yOut, ext;
    var block = 0;

    function addIron(poly, z0, z1) {
      prisms.push({ kind: "iron", poly: ccw(poly), z0: z0, z1: z1, section: true });
    }

    if (n === 1) {
      cwEff = p.cw;
      yOut = w / 2 + c + cwEff;
      var Wy = yOut + c,
        Hy = p.Ry;
      if (Hy < R + 2 * c + 2) warnings.push("Window height is too small for the gap; increase it.");
      addIron(rect(-Wy - t, Hy, Wy + t, Hy + t), -halfL, halfL);
      addIron(rect(-Wy - t, -Hy - t, Wy + t, -Hy), -halfL, halfL);
      addIron(rect(-Wy - t, -Hy, -Wy, Hy), -halfL, halfL);
      addIron(rect(Wy, -Hy, Wy + t, Hy), -halfL, halfL);
      ext = Math.max(Wy + t, Hy + t);
      poles = [PI / 2, (3 * PI) / 2];
      xo = Hy;
      xc0 = R + c;
      xc1 = Hy - c;
    } else {
      var Ry = p.Ry,
        half = PI / (2 * n),
        NS = 72;
      for (var s = 0; s < NS; s++) {
        var a0 = (2 * PI * s) / NS,
          a1 = (2 * PI * (s + 1)) / NS,
          poly = [];
        poly.push([(Ry + t) * Math.cos(a0), (Ry + t) * Math.sin(a0)], [(Ry + t) * Math.cos(a1), (Ry + t) * Math.sin(a1)]);
        poly.push([Ry * Math.cos(a1), Ry * Math.sin(a1)], [Ry * Math.cos(a0), Ry * Math.sin(a0)]);
        addIron(poly, -halfL, halfL);
        prisms[prisms.length - 1].ring = true;
      }
      ext = Ry + t;
      poles = [];
      for (var k = 0; k < 2 * n; k++) poles.push(half + (k * PI) / n);
      xo = Ry + t / 2;
      if (Math.atan2(w / 2, xt) >= half * 0.97) warnings.push("Pole is too wide for this aperture; neighbouring poles would touch.");
      xc0 = xt + c;
      var yMax = xc0 * Math.tan(half) - c;
      cwEff = Math.min(p.cw, yMax - w / 2 - c);
      if (cwEff < 1.5) {
        warnings.push("No room for coils between poles; narrow the poles or open the aperture.");
        cwEff = 1.5;
      }
      yOut = w / 2 + c + cwEff;
      xc1 = Math.sqrt(Math.max(0, (Ry - c) * (Ry - c) - yOut * yOut));
    }
    if (xc1 - xc0 < 3) warnings.push("Coils have almost no height; enlarge the yoke.");

    // Pole outline in the local frame (pole axis along +x).
    var tip = [];
    for (var i = 0; i <= 24; i++) {
      var y = -w / 2 + (w * i) / 24;
      tip.push([tipX(n, R, y), y]);
    }
    var poleLocal = tip.concat([
      [xo, w / 2],
      [xo, -w / 2],
    ]); // dipole pole (multipole poles are built below)

    // Yoke inner boundary (same chord polyline as the yoke sectors).
    var NSy = 72,
      inner = [];
    for (var m = 0; m < NSy; m++) inner.push([p.Ry * Math.cos((2 * PI * m) / NSy), p.Ry * Math.sin((2 * PI * m) / NSy)]);
    function rayHit(ox, oy, dx, dy) {
      var best = Infinity;
      for (var m = 0; m < NSy; m++) {
        var A = inner[m],
          B = inner[(m + 1) % NSy],
          ex = B[0] - A[0],
          ey = B[1] - A[1];
        var den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        var t = ((A[0] - ox) * ey - (A[1] - oy) * ex) / den,
          s = ((A[0] - ox) * dy - (A[1] - oy) * dx) / den;
        if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t);
      }
      return [ox + best * dx, oy + best * dy];
    }
    poles.forEach(function (phi, k) {
      var pol = k % 2 === 0 ? 1 : -1;
      var tr = function (poly) {
        return poly.map(function (pt) {
          return rot(pt, phi);
        });
      };
      if (n === 1) addIron(tr(poleLocal), -halfL, halfL);
      else {
        var tipG = tr(tip),
          ax = Math.cos(phi),
          ay = Math.sin(phi);
        var top = tipG[tipG.length - 1],
          bot = tipG[0];
        var hTop = rayHit(top[0], top[1], ax, ay),
          hBot = rayHit(bot[0], bot[1], ax, ay);
        var angTop = Math.atan2(hTop[1], hTop[0]) - phi,
          angBot = Math.atan2(hBot[1], hBot[0]) - phi;
        var wrap = function (a) {
          while (a > PI) a -= 2 * PI;
          while (a <= -PI) a += 2 * PI;
          return a;
        };
        angTop = wrap(angTop);
        angBot = wrap(angBot);
        var mids = [];
        inner.forEach(function (v) {
          var a = wrap(Math.atan2(v[1], v[0]) - phi);
          if (a < angTop - 1e-9 && a > angBot + 1e-9) mids.push([a, v]);
        });
        mids.sort(function (u, v) {
          return v[0] - u[0];
        });
        addIron(
          tipG.concat(
            [hTop],
            mids.map(function (q) {
              return q[1];
            }),
            [hBot]
          ),
          -halfL,
          halfL
        );
      }
      var zc = halfL + c + cwEff;
      // Coil sides (+ and - current), extended past the iron to meet the end turns.
      [
        [1, pol],
        [-1, -pol],
      ].forEach(function (sd) {
        var y0 = sd[0] > 0 ? w / 2 + c : -yOut,
          y1 = sd[0] > 0 ? yOut : -w / 2 - c;
        prisms.push({
          kind: "coil",
          poly: ccw(tr(rect(xc0, y0, xc1, y1))),
          z0: -zc,
          z1: zc,
          sign: sd[1],
          block: block++,
          section: true,
          pole: k,
          local: [xc0, y0, xc1, y1],
          phi: phi,
        });
      });
      // End turns, outside the 2D section.
      [-1, 1].forEach(function (e) {
        var za = e > 0 ? halfL + c : -zc,
          zb = e > 0 ? zc : -halfL - c;
        prisms.push({ kind: "coil", poly: ccw(tr(rect(xc0, -yOut, xc1, yOut))), z0: za, z1: zb, section: false, pole: k });
      });
    });

    prisms.forEach(function (pr) {
      pr.bbox = bbox(pr.poly);
    });
    var coilArea = (xc1 - xc0) * cwEff;
    return {
      type: type,
      n: n,
      p: p,
      prisms: prisms,
      ext: ext,
      R: R,
      Rref: (2 / 3) * R,
      warnings: warnings,
      coilArea: coilArea,
      Jcoil: p.NI / Math.max(coilArea, 1e-9),
      nPoles: 2 * n,
    };
  }

  // Ideal (infinite-permeability, no saturation) strength of the main harmonic.
  function idealStrength(m) {
    var R = m.R * 1e-3,
      NI = m.p.NI;
    if (m.n === 1) return { value: (MU0 * NI) / R, unit: "T", name: "B₀" };
    if (m.n === 2) return { value: (2 * MU0 * NI) / (R * R), unit: "T/m", name: "G" };
    return { value: (6 * MU0 * NI) / (R * R * R), unit: "T/m²", name: "B″" };
  }

  function Solver(model, N) {
    var D = model.ext * 1.12 + 12;
    var nc = N - 1,
      h = (2 * D) / nc,
      hm = h * 1e-3;
    this.model = model;
    this.N = N;
    this.nc = nc;
    this.D = D;
    this.h = h;
    this.hm = hm;
    var mat = (this.mat = new Uint8Array(nc * nc)); // display: 0 air, 1 iron, 2 coil+, 3 coil-
    var J = (this.J = new Float64Array(nc * nc));
    var fFe = (this.fFe = new Float32Array(nc * nc)); // iron area fraction
    this.nuFe = new Float64Array(nc * nc).fill(1 / model.p.mur);
    this.relax = new Float32Array(nc * nc).fill(0.5);
    this.prevDl = new Float32Array(nc * nc);
    this.nu = new Float64Array(nc * nc).fill(1);
    var sec = model.prisms.filter(function (pr) {
      return pr.section;
    });
    var nb = 0,
      signOf = [];
    sec.forEach(function (pr) {
      if (pr.kind === "coil") {
        signOf[pr.block] = pr.sign;
        nb = Math.max(nb, pr.block + 1);
      }
    });
    var SS = 4,
      frac = new Float32Array(nc * nc),
      blkOf = new Int32Array(nc * nc).fill(-1),
      areaB = new Float64Array(nb);
    for (var j = 0; j < nc; j++) {
      for (var i = 0; i < nc; i++) {
        var ci = j * nc + i,
          nFe = 0,
          nC = 0,
          bk = -1;
        var cx0 = -D + i * h,
          cy0 = -D + j * h;
        var cand = sec.filter(function (pr) {
          var b = pr.bbox;
          return !(cx0 + h < b[0] || cx0 > b[2] || cy0 + h < b[1] || cy0 > b[3]);
        });
        if (!cand.length) continue;
        for (var sy = 0; sy < SS; sy++)
          for (var sx = 0; sx < SS; sx++) {
            var x = cx0 + ((sx + 0.5) * h) / SS,
              y = cy0 + ((sy + 0.5) * h) / SS;
            for (var s = 0; s < cand.length; s++) {
              var pr = cand[s];
              if (!inPoly(pr.poly, x, y)) continue;
              if (pr.kind === "iron") nFe++;
              else {
                nC++;
                bk = pr.block;
              }
              break;
            }
          }
        fFe[ci] = nFe / (SS * SS);
        if (nC) {
          blkOf[ci] = bk;
          frac[ci] = nC / (SS * SS);
          areaB[bk] += frac[ci] * hm * hm;
        }
        mat[ci] = fFe[ci] >= 0.5 ? 1 : nC / (SS * SS) >= 0.5 ? (signOf[bk] > 0 ? 2 : 3) : 0;
      }
    }
    var NI = model.p.NI,
      ironCells = 0,
      coilCells = 0;
    for (var c = 0; c < nc * nc; c++) {
      if (fFe[c] > 0) ironCells += fFe[c];
      if (blkOf[c] >= 0) {
        J[c] = (signOf[blkOf[c]] * NI * frac[c]) / areaB[blkOf[c]];
        coilCells += frac[c];
      }
    }
    this.ironCells = Math.round(ironCells);
    this.coilCells = Math.round(coilCells);
    this.mixNu();
    var NN = N * N;
    this.A = new Float64Array(NN);
    this.rhs = new Float64Array(NN);
    this.aE = new Float64Array(NN);
    this.aW = new Float64Array(NN);
    this.aN = new Float64Array(NN);
    this.aS = new Float64Array(NN);
    this.inv = new Float64Array(NN);
    for (j = 1; j < N - 1; j++)
      for (i = 1; i < N - 1; i++) {
        var c11 = j * nc + i,
          c01 = c11 - 1,
          c10 = c11 - nc,
          c00 = c10 - 1;
        this.rhs[j * N + i] = (MU0 * hm * hm * (J[c00] + J[c01] + J[c10] + J[c11])) / 4;
      }
    this.coeffs();
    this.tol = model.p.sat ? 1e-6 : 1e-8;
    this.iters = 0;
    this.nlUpdates = 0;
    this.started = false;
    this.history = []; // {iter, residual, outer}
    this.residual = 1;
    this.nuChange = 0;
    this.converged = false;
    this.Bx = new Float64Array(nc * nc);
    this.By = new Float64Array(nc * nc);
    this.Bm = new Float64Array(nc * nc);
  }

  Solver.prototype.coeffs = function () {
    var N = this.N,
      nc = this.nc,
      nu = this.nu;
    for (var j = 1; j < N - 1; j++)
      for (var i = 1; i < N - 1; i++) {
        var k = j * N + i,
          c11 = j * nc + i,
          c01 = c11 - 1,
          c10 = c11 - nc,
          c00 = c10 - 1;
        var e = (nu[c10] + nu[c11]) / 2,
          w = (nu[c00] + nu[c01]) / 2;
        var n = (nu[c01] + nu[c11]) / 2,
          s = (nu[c00] + nu[c10]) / 2;
        this.aE[k] = e;
        this.aW[k] = w;
        this.aN[k] = n;
        this.aS[k] = s;
        this.inv[k] = 1 / (e + w + n + s);
      }
  };

  // IC(0) factor of the 5-point matrix (diag = sum a, off-diagonals = -a).
  Solver.prototype.factor = function () {
    var N = this.N,
      d = (this.icd = this.icd || new Float64Array(N * N));
    for (var j = 1; j < N - 1; j++)
      for (var i = 1; i < N - 1; i++) {
        var k = j * N + i,
          v = 1 / this.inv[k];
        if (i > 1) v -= (this.aW[k] * this.aW[k]) / d[k - 1];
        if (j > 1) v -= (this.aS[k] * this.aS[k]) / d[k - N];
        d[k] = v;
      }
  };

  Solver.prototype.precond = function (r, z) {
    var N = this.N,
      d = this.icd,
      aW = this.aW,
      aS = this.aS,
      aE = this.aE,
      aN = this.aN,
      j,
      k;
    for (j = 1; j < N - 1; j++) for (k = j * N + 1; k < j * N + N - 1; k++) z[k] = (r[k] + aW[k] * z[k - 1] + aS[k] * z[k - N]) / d[k];
    for (j = N - 2; j >= 1; j--) for (k = j * N + N - 2; k > j * N; k--) z[k] += (aE[k] * z[k + 1] + aN[k] * z[k + N]) / d[k];
  };

  Solver.prototype.matvec = function (x, y) {
    var N = this.N;
    for (var j = 1; j < N - 1; j++)
      for (var k = j * N + 1; k < j * N + N - 1; k++)
        y[k] = x[k] / this.inv[k] - this.aE[k] * x[k + 1] - this.aW[k] * x[k - 1] - this.aN[k] * x[k + N] - this.aS[k] * x[k - N];
  };

  Solver.prototype.dot = function (a, b) {
    var N = this.N,
      s = 0;
    for (var j = 1; j < N - 1; j++) for (var k = j * N + 1; k < j * N + N - 1; k++) s += a[k] * b[k];
    return s;
  };

  // (Re)start CG from the current A with the current coefficients.
  Solver.prototype.startCG = function () {
    var NN = this.N * this.N;
    this.r = this.r || new Float64Array(NN);
    this.z = this.z || new Float64Array(NN);
    this.pv = this.pv || new Float64Array(NN);
    this.q = this.q || new Float64Array(NN);
    this.factor();
    this.matvec(this.A, this.q);
    for (var k = 0; k < NN; k++) this.r[k] = this.rhs[k] - this.q[k];
    var N = this.N;
    for (k = 0; k < NN; k++) {
      var i = k % N,
        j = (k / N) | 0;
      if (i === 0 || j === 0 || i === N - 1 || j === N - 1) this.r[k] = 0;
    }
    this.z.fill(0);
    this.precond(this.r, this.z);
    this.pv.set(this.z);
    this.rz = this.dot(this.r, this.z);
    this.bnorm = Math.sqrt(this.dot(this.rhs, this.rhs)) || 1;
    this.residual = Math.sqrt(this.dot(this.r, this.r)) / this.bnorm;
  };

  Solver.prototype.cgIter = function (count) {
    for (var it = 0; it < count; it++) {
      if (this.residual < this.tol) return;
      this.matvec(this.pv, this.q);
      var alpha = this.rz / this.dot(this.pv, this.q),
        N = this.N,
        j,
        k;
      for (j = 1; j < N - 1; j++)
        for (k = j * N + 1; k < j * N + N - 1; k++) {
          this.A[k] += alpha * this.pv[k];
          this.r[k] -= alpha * this.q[k];
        }
      this.precond(this.r, this.z);
      var rz = this.dot(this.r, this.z),
        beta = rz / this.rz;
      this.rz = rz;
      for (j = 1; j < N - 1; j++) for (k = j * N + 1; k < j * N + N - 1; k++) this.pv[k] = this.z[k] + beta * this.pv[k];
      this.iters++;
      this.residual = Math.sqrt(this.dot(this.r, this.r)) / this.bnorm;
    }
  };

  // Cell reluctivity from its iron fraction: a series (reluctance) blend, which is
  // the right model where flux crosses the iron surface, as at a pole face.
  Solver.prototype.mixNu = function () {
    for (var c = 0; c < this.nu.length; c++) {
      var f = this.fFe[c];
      this.nu[c] = f > 0 ? f * this.nuFe[c] + (1 - f) : 1;
    }
  };

  // Fixed-point update of the iron reluctivity with per-cell adaptive damping
  // (cells whose update flips sign get damped harder, so corners do not ring).
  Solver.prototype.updateNu = function () {
    var p = this.model.p,
      nc2 = this.nc * this.nc,
      sum = 0,
      wsum = 0;
    this.computeB();
    for (var c = 0; c < nc2; c++) {
      var f = this.fFe[c];
      if (!f) continue;
      var target = 1 / muR(this.Bm[c], p.mur, p.knee, p.sharp);
      var dl = Math.log(target) - Math.log(this.nuFe[c]);
      if (dl * this.prevDl[c] < 0) this.relax[c] = Math.max(0.03, this.relax[c] * 0.5);
      else this.relax[c] = Math.min(0.8, this.relax[c] * 1.15);
      this.prevDl[c] = dl;
      var step = this.relax[c] * dl;
      this.nuFe[c] *= Math.exp(step);
      sum += f * step * step;
      wsum += f;
    }
    this.mixNu();
    this.coeffs();
    this.nlUpdates++;
    var mp = this.multipoles(this.model.n),
      str = this.strength(mp);
    this.strChange = this.lastStr ? Math.abs(str - this.lastStr) / Math.abs(this.lastStr) : 1;
    this.lastStr = str;
    return Math.sqrt(sum / (wsum || 1));
  };

  /* One chunk of work for the UI: some CG iterations; when the linear solve
     is done, a nonlinear (saturation) update and a CG restart. */
  Solver.prototype.step = function (count) {
    if (this.converged) return true;
    if (!this.started) {
      this.started = true;
      this.startCG();
    }
    this.cgIter(count);
    this.history.push({ iter: this.iters, residual: Math.max(this.residual, 1e-16), outer: this.nlUpdates });
    if (this.residual < this.tol) {
      if (!this.model.p.sat) {
        this.converged = true;
      } else {
        this.nuChange = this.updateNu();
        if ((this.nuChange < 2e-3 && this.strChange < 2e-5) || this.nlUpdates >= 200) this.converged = true;
        else this.startCG();
      }
    }
    if (this.iters > 20000) this.converged = true;
    if (this.converged) this.computeB();
    return this.converged;
  };

  Solver.prototype.solve = function () {
    while (!this.step(25));
    return this;
  };

  Solver.prototype.computeB = function () {
    var N = this.N,
      nc = this.nc,
      A = this.A,
      d = 2 * this.hm;
    for (var j = 0; j < nc; j++)
      for (var i = 0; i < nc; i++) {
        var k00 = j * N + i,
          k10 = k00 + 1,
          k01 = k00 + N,
          k11 = k01 + 1,
          c = j * nc + i;
        var bx = (A[k01] + A[k11] - A[k00] - A[k10]) / d;
        var by = -(A[k10] + A[k11] - A[k00] - A[k01]) / d;
        this.Bx[c] = bx;
        this.By[c] = by;
        this.Bm[c] = Math.sqrt(bx * bx + by * by);
      }
  };

  Solver.prototype.sampleB = function (x, y) {
    var nc = this.nc,
      fi = (x + this.D) / this.h - 0.5,
      fj = (y + this.D) / this.h - 0.5;
    var i = Math.max(0, Math.min(nc - 2, Math.floor(fi))),
      j = Math.max(0, Math.min(nc - 2, Math.floor(fj)));
    var u = fi - i,
      v = fj - j,
      c = j * nc + i;
    var lerp = function (F) {
      return (1 - u) * (1 - v) * F[c] + u * (1 - v) * F[c + 1] + (1 - u) * v * F[c + nc] + u * v * F[c + nc + 1];
    };
    return [lerp(this.Bx), lerp(this.By)];
  };

  // By + i Bx = sum_n (B_n + i A_n) (z / Rref)^(n-1)
  Solver.prototype.multipoles = function (nmax) {
    var Rr = this.model.Rref,
      M = 256,
      out = [];
    var F = [];
    for (var m = 0; m < M; m++) {
      var th = (2 * PI * m) / M,
        b = this.sampleB(Rr * Math.cos(th), Rr * Math.sin(th));
      F.push([b[1], b[0]]);
    }
    for (var n = 1; n <= nmax; n++) {
      var re = 0,
        im = 0;
      for (m = 0; m < M; m++) {
        var a = (-(n - 1) * 2 * PI * m) / M,
          ca = Math.cos(a),
          sa = Math.sin(a);
        re += F[m][0] * ca - F[m][1] * sa;
        im += F[m][0] * sa + F[m][1] * ca;
      }
      out.push({ n: n, B: re / M, A: im / M });
    }
    var main = out[this.model.n - 1].B || 1e-30;
    out.forEach(function (o) {
      o.b = (1e4 * o.B) / main;
      o.a = (1e4 * o.A) / main;
    });
    return out;
  };

  // Main-harmonic strength in engineering units, from the multipole fit.
  Solver.prototype.strength = function (mp) {
    var Rr = this.model.Rref * 1e-3,
      Bn = mp[this.model.n - 1].B;
    if (this.model.n === 1) return Bn;
    if (this.model.n === 2) return Bn / Rr;
    return (2 * Bn) / (Rr * Rr);
  };

  root.MagnetSim = {
    MU0: MU0,
    TYPES: TYPES,
    DEFAULTS: DEFAULTS,
    MATERIALS: MATERIALS,
    buildModel: buildModel,
    Solver: Solver,
    idealStrength: idealStrength,
    muR: muR,
    tipX: tipX,
    inPoly: inPoly,
  };
})(typeof window !== "undefined" ? window : globalThis);
