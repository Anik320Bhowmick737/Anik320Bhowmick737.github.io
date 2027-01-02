/* SECTION BACKGROUND: a faint, slow animation behind the page that matches the
   group on screen. As the group slider moves, one scene fades into the next
   (group-slider.js publishes the slider position as window.groupScenePos).
   Each <section class="group"> names its scene in data-scene. */
(function () {
  const cv = document.getElementById("bgScene");
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v); };
  const light = () => document.documentElement.getAttribute("data-theme") === "light";
  const col = (pair, a) => `rgba(${light() ? pair[1] : pair[0]},${(a * (light() ? 0.75 : 1)).toFixed(3)})`;

  /* supervised: drifting points, a least-squares line refitting through them */
  const fit = {
    c: ["56,189,248", "2,132,199"],
    init() {
      this.p = Array.from({ length: 46 }, () => { const x = rnd(0.04, 0.96); return { x, y: 0.78 - 0.5 * x + rnd(-0.12, 0.12), ph: rnd(0, 6.3), sp: rnd(0.15, 0.35), am: rnd(0.01, 0.035) }; });
    },
    draw(t, a) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      const P = this.p.map((q) => { const x = q.x + Math.sin(t * q.sp + q.ph) * q.am, y = q.y + Math.cos(t * q.sp * 0.8 + q.ph) * q.am * 1.4; sx += x; sy += y; sxx += x * x; sxy += x * y; return [x, y]; });
      const n = P.length, b = (n * sxy - sx * sy) / (n * sxx - sx * sx), c0 = (sy - b * sx) / n;
      ctx.lineWidth = 2; ctx.strokeStyle = col(this.c, 0.35 * a);
      ctx.beginPath(); ctx.moveTo(0, c0 * H); ctx.lineTo(W, (c0 + b) * H); ctx.stroke();
      ctx.lineWidth = 1;
      P.forEach(([x, y]) => {
        ctx.strokeStyle = col(this.c, 0.12 * a);
        ctx.beginPath(); ctx.moveTo(x * W, y * H); ctx.lineTo(x * W, (c0 + b * x) * H); ctx.stroke();
        ctx.fillStyle = col(this.c, 0.45 * a);
        ctx.beginPath(); ctx.arc(x * W, y * H, 4, 0, 6.283); ctx.fill();
      });
    },
  };

  /* unsupervised: points drift between scattered and gathered into clusters */
  const clusters = {
    c: ["52,211,153", "5,150,105"], cc: [["52,211,153", "5,150,105"], ["253,224,71", "202,138,4"], ["147,197,253", "37,99,235"], ["249,168,212", "219,39,119"]],
    init() {
      this.cent = [[0.2, 0.3], [0.78, 0.25], [0.3, 0.75], [0.75, 0.72]];
      this.p = Array.from({ length: 80 }, (_, i) => { const k = i % 4; return { k, sx: rnd(0.03, 0.97), sy: rnd(0.05, 0.95), ox: gauss() * 0.06, oy: gauss() * 0.06 }; });
    },
    draw(t, a) {
      const m = 0.5 - 0.5 * Math.cos(t * 0.25); // 0 = scattered, 1 = clustered
      this.p.forEach((q) => {
        const [cx, cy] = this.cent[q.k];
        const x = q.sx + (cx + q.ox - q.sx) * m, y = q.sy + (cy + q.oy - q.sy) * m;
        ctx.fillStyle = col(m > 0.5 ? this.cc[q.k] : this.c, (0.25 + 0.3 * m) * a);
        ctx.beginPath(); ctx.arc(x * W, y * H, 4, 0, 6.283); ctx.fill();
      });
      this.cent.forEach(([cx, cy], k) => {
        ctx.strokeStyle = col(this.cc[k], 0.5 * a * m); ctx.lineWidth = 2.5;
        const X = cx * W, Y = cy * H;
        ctx.beginPath(); ctx.moveTo(X - 8, Y - 8); ctx.lineTo(X + 8, Y + 8); ctx.moveTo(X - 8, Y + 8); ctx.lineTo(X + 8, Y - 8); ctx.stroke();
      });
    },
  };

  /* time series: a seasonal series scrolls past, with a forecast fan ahead of it */
  const series = {
    c: ["252,211,77", "180,83,9"], c2: ["253,164,175", "225,29,72"],
    init() { this.e = []; let e = 0; for (let i = 0; i < 2000; i++) { e = 0.7 * e + gauss() * 0.012; this.e.push(e); } },
    y(u) { const i = Math.floor(((u % 2000) + 2000) % 2000); return 0.55 + 0.1 * Math.sin(u / 22) + 0.05 * Math.sin(u / 7) + this.e[i]; },
    draw(t, a) {
      const now = t * 6, px = 0.72, pts = 160;
      ctx.lineWidth = 2; ctx.strokeStyle = col(this.c, 0.45 * a); ctx.beginPath();
      for (let i = 0; i <= pts; i++) { const u = now - (pts - i); ctx.lineTo((i / pts) * px * W, this.y(u) * H); }
      ctx.stroke();
      const y0 = this.y(now), fc = (k) => 0.55 + 0.1 * Math.sin((now + k) / 22) + 0.05 * Math.sin((now + k) / 7) + (y0 - 0.55 - 0.1 * Math.sin(now / 22) - 0.05 * Math.sin(now / 7)) * Math.pow(0.7, k);
      ctx.fillStyle = col(this.c2, 0.12 * a); ctx.beginPath();
      const K = 50, step = ((1 - px) * W) / K;
      for (let k = 0; k <= K; k++) ctx.lineTo(px * W + k * step, (fc(k) - 0.012 * Math.sqrt(k + 1) * 2) * H);
      for (let k = K; k >= 0; k--) ctx.lineTo(px * W + k * step, (fc(k) + 0.012 * Math.sqrt(k + 1) * 2) * H);
      ctx.fill();
      ctx.setLineDash([6, 6]); ctx.strokeStyle = col(this.c2, 0.5 * a); ctx.beginPath();
      for (let k = 0; k <= K; k++) ctx.lineTo(px * W + k * step, fc(k) * H);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = col(this.c, 0.2 * a); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px * W, 0.1 * H); ctx.lineTo(px * W, 0.9 * H); ctx.stroke();
    },
  };

  /* Bayesian: posterior sample lines that tighten as observations arrive */
  const posterior = {
    c: ["196,181,253", "109,40,217"], c2: ["253,230,138", "202,138,4"],
    init() { this.obs = []; this.t0 = 0; this.lines = Array.from({ length: 14 }, () => [gauss(), gauss()]); },
    draw(t, a, dt) {
      this.t0 -= dt;
      if (this.t0 <= 0) {
        this.t0 = 1.4;
        if (this.obs.length >= 14) this.obs = [];
        const x = rnd(0.08, 0.92); this.obs.push([x, 0.62 - 0.3 * x + gauss() * 0.04]);
      }
      const spread = 0.35 / Math.sqrt(1 + this.obs.length * 1.2);
      this.lines.forEach(([u, v], i) => {
        const wob = Math.sin(t * 0.4 + i) * 0.3;
        const m = -0.3 + (u + wob) * spread * 0.6, c = 0.47 + (v - wob) * spread * 0.3; // y = c + m (x - 0.5)
        ctx.strokeStyle = col(this.c, 0.22 * a); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, (c - m * 0.5) * H); ctx.lineTo(W, (c + m * 0.5) * H); ctx.stroke();
      });
      this.obs.forEach(([x, y]) => { ctx.fillStyle = col(this.c2, 0.6 * a); ctx.beginPath(); ctx.arc(x * W, y * H, 4.5, 0, 6.283); ctx.fill(); });
    },
  };

  /* math refreshers: gradient descent sliding down a contour map */
  const descent = {
    c: ["147,197,253", "37,99,235"], c2: ["252,165,165", "220,38,38"],
    init() { this.reset(); },
    reset() { const an = rnd(0, 6.283); this.p = [Math.cos(an) * 1.6, Math.sin(an) * 1.6]; this.trail = [this.p.slice()]; this.wait = 0; },
    draw(t, a, dt) {
      const cx = 0.5 * W, cy = 0.5 * H, sx = Math.min(W, H) * 0.34, ky = 6; // f = x^2 + ky y^2 (rotated)
      const th = -0.35, cs = Math.cos(th), sn = Math.sin(th);
      const toS = ([x, y]) => [cx + (x * cs - y * sn) * sx * 1.6, cy + (x * sn + y * cs) * sx];
      ctx.lineWidth = 1.2;
      for (let k = 1; k <= 7; k++) {
        const r = 0.25 * k; ctx.strokeStyle = col(this.c, (0.08 + 0.02 * k) * a); ctx.beginPath();
        for (let s = 0; s <= 64; s++) { const an = (s / 64) * 6.283; const P = toS([r * Math.cos(an), (r / Math.sqrt(ky)) * Math.sin(an)]); s ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]); }
        ctx.stroke();
      }
      this.acc = (this.acc || 0) + dt;
      if (this.acc > 0.35) {
        this.acc = 0;
        if (this.wait > 0) { this.wait--; if (!this.wait) this.reset(); }
        else {
          const lr = 0.15, [x, y] = this.p; this.p = [x - lr * 2 * x, y - lr * 2 * ky * y]; this.trail.push(this.p.slice());
          if (Math.hypot(this.p[0], this.p[1]) < 0.02) this.wait = 6;
        }
      }
      ctx.strokeStyle = col(this.c2, 0.5 * a); ctx.lineWidth = 2; ctx.beginPath();
      this.trail.forEach((q, i) => { const P = toS(q); i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]); });
      ctx.stroke();
      this.trail.forEach((q) => { const P = toS(q); ctx.fillStyle = col(this.c2, 0.6 * a); ctx.beginPath(); ctx.arc(P[0], P[1], 3.5, 0, 6.283); ctx.fill(); });
    },
  };


  /* deep learning, foundations: signals pulsing through a layered network */
  const network = {
    c: ["94,234,212", "13,148,136"], c2: ["253,230,138", "202,138,4"],
    init() {
      const layers = [4, 6, 6, 6, 3], L = layers.length;
      this.nodes = layers.map((m, i) => Array.from({ length: m }, (_, k) => [0.08 + (0.84 * i) / (L - 1), 0.12 + (0.76 * (k + 0.5)) / m]));
      this.links = [];
      for (let i = 0; i < L - 1; i++) this.nodes[i].forEach((p) => this.nodes[i + 1].forEach((q) => { if (Math.random() < 0.6) this.links.push([p, q, i]); }));
      this.pulses = [];
    },
    draw(t, a, dt) {
      ctx.lineWidth = 1; ctx.strokeStyle = col(this.c, 0.1 * a); ctx.beginPath();
      this.links.forEach(([p, q]) => { ctx.moveTo(p[0] * W, p[1] * H); ctx.lineTo(q[0] * W, q[1] * H); });
      ctx.stroke();
      if (Math.random() < dt * 5) { const f = this.links.filter((l) => l[2] === 0); this.pulses.push({ l: f[Math.floor(Math.random() * f.length)], s: 0 }); }
      this.pulses = this.pulses.filter((p) => {
        p.s += dt * 0.55;
        if (p.s >= 1) { const nx = this.links.filter((l) => l[0] === p.l[1]); if (!nx.length) return false; p.l = nx[Math.floor(Math.random() * nx.length)]; p.s = 0; }
        const [u, v] = p.l; ctx.fillStyle = col(this.c2, 0.7 * a);
        ctx.beginPath(); ctx.arc((u[0] + (v[0] - u[0]) * p.s) * W, (u[1] + (v[1] - u[1]) * p.s) * H, 3, 0, 6.283); ctx.fill();
        return true;
      });
      this.nodes.flat().forEach(([x, y]) => { ctx.strokeStyle = col(this.c, 0.4 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * W, y * H, 7, 0, 6.283); ctx.stroke(); });
    },
  };

  /* deep learning, architectures: a 3x3 kernel sliding over an image grid */
  const conv = {
    c: ["196,181,253", "109,40,217"], c2: ["249,168,212", "219,39,119"],
    init() { this.v = Array.from({ length: 400 }, () => Math.random()); },
    draw(t, a) {
      const cs = Math.max(34, Math.min(W, H) / 12), nx = Math.ceil(W / cs), ny = Math.ceil(H / cs);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        ctx.fillStyle = col(this.c, (0.03 + 0.09 * this.v[(i * 7 + j * 13) % 400]) * a);
        ctx.fillRect(i * cs + 2, j * cs + 2, cs - 4, cs - 4);
      }
      const k = Math.floor(t * 2.5), kx = k % (nx - 2), ky = Math.floor(k / (nx - 2)) % (ny - 2);
      ctx.strokeStyle = col(this.c2, 0.6 * a); ctx.lineWidth = 2.5; ctx.strokeRect(kx * cs, ky * cs, 3 * cs, 3 * cs);
      ctx.fillStyle = col(this.c2, 0.12 * a); ctx.fillRect(kx * cs, ky * cs, 3 * cs, 3 * cs);
    },
  };

  /* deep learning, representations: augmented pairs pulled together, others pushed apart */
  const contrast = {
    c: ["249,168,212", "190,24,93"], c2: ["165,243,252", "8,145,178"],
    init() { this.p = Array.from({ length: 14 }, () => ({ x: rnd(0.1, 0.9), y: rnd(0.12, 0.88), ph: rnd(0, 6.3), cl: Math.floor(rnd(0, 3)) })); },
    draw(t, a) {
      const cent = [[0.25, 0.3], [0.72, 0.35], [0.5, 0.75]];
      const m = 0.5 - 0.5 * Math.cos(t * 0.3);
      this.p.forEach((q, i) => {
        const [cx, cy] = cent[q.cl];
        const x = q.x + (cx + 0.04 * Math.cos(q.ph) - q.x) * m, y = q.y + (cy + 0.04 * Math.sin(q.ph) - q.y) * m;
        const x2 = x + 0.03 * Math.cos(t + q.ph), y2 = y + 0.03 * Math.sin(t + q.ph);
        ctx.strokeStyle = col(this.c, 0.3 * a); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x * W, y * H); ctx.lineTo(x2 * W, y2 * H); ctx.stroke();
        ctx.fillStyle = col(q.cl === 1 ? this.c2 : this.c, 0.5 * a);
        [[x, y], [x2, y2]].forEach(([u, v]) => { ctx.beginPath(); ctx.arc(u * W, v * H, 4.5, 0, 6.283); ctx.fill(); });
      });
    },
  };

  /* deep learning, generative: noise slowly denoised into a shape, then back */
  const denoise = {
    c: ["253,186,116", "194,65,12"],
    init() { this.p = Array.from({ length: 140 }, (_, i) => ({ th: (i / 140) * 6.283, nx: rnd(0.05, 0.95), ny: rnd(0.08, 0.92) })); },
    draw(t, a) {
      const m = Math.min(1, Math.max(0, 0.5 - 0.6 * Math.cos(t * 0.22)));
      const R = Math.min(W, H) * 0.28;
      this.p.forEach((q) => {
        const r = R * (1 + 0.25 * Math.cos(5 * q.th)); // a flower-like target shape
        const tx = W / 2 + r * Math.cos(q.th), ty = H / 2 + r * Math.sin(q.th);
        const x = q.nx * W + (tx - q.nx * W) * m, y = q.ny * H + (ty - q.ny * H) * m;
        ctx.fillStyle = col(this.c, (0.25 + 0.35 * m) * a);
        ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.283); ctx.fill();
      });
    },
  };

  /* deep learning, LLMs: a row of tokens with attention arcs flickering between them */
  const attention = {
    c: ["165,180,252", "67,56,202"], c2: ["252,211,77", "202,138,4"],
    init() { this.n = 14; this.arcs = []; this.t0 = 0; },
    draw(t, a, dt) {
      const n = this.n, y0 = H * 0.78, gap = W / (n + 1), tw = Math.min(46, gap * 0.7);
      for (let i = 0; i < n; i++) { ctx.fillStyle = col(this.c, 0.28 * a); ctx.fillRect(gap * (i + 1) - tw / 2, y0, tw, 16); }
      this.t0 -= dt;
      if (this.t0 <= 0) {
        this.t0 = 0.5;
        const j = Math.floor(rnd(1, n)); // a token attends to earlier tokens
        for (let k = 0; k < 3; k++) { const i = Math.floor(rnd(0, j)); this.arcs.push({ i, j, life: 1, w: rnd(0.4, 1) }); }
      }
      this.arcs = this.arcs.filter((r) => {
        r.life -= dt * 0.35; if (r.life <= 0) return false;
        const x1 = gap * (r.i + 1), x2 = gap * (r.j + 1), h = Math.min(H * 0.6, (x2 - x1) * 0.6);
        ctx.strokeStyle = col(this.c2, 0.5 * a * r.life * r.w); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1, y0 - 2); ctx.quadraticCurveTo((x1 + x2) / 2, y0 - h, x2, y0 - 2); ctx.stroke();
        return true;
      });
    },
  };

  /* computer vision, images & filtering: gratings of different frequency and angle drifting past */
  const stripes = {
    c: ["110,231,183", "4,120,87"], c2: ["253,224,71", "161,98,7"],
    init() { this.g = [{ f: 0.018, a: 0.5, x: 0.22 }, { f: 0.035, a: -0.9, x: 0.52 }, { f: 0.06, a: 1.4, x: 0.82 }]; },
    draw(t, a) {
      const R = Math.min(W, H) * 0.2;
      this.g.forEach((g, k) => {
        const cx = g.x * W, cy = H * (0.35 + 0.3 * (k % 2)), ang = g.a + 0.12 * Math.sin(t * 0.2 + k);
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
        const ux = Math.cos(ang), uy = Math.sin(ang), step = 1 / g.f;
        ctx.strokeStyle = col(k === 1 ? this.c2 : this.c, 0.22 * a); ctx.lineWidth = step * 0.42;
        for (let d = -R * 1.5 + ((t * 18) % step); d < R * 1.5; d += step) {
          const px = cx + ux * d, py = cy + uy * d;
          ctx.beginPath(); ctx.moveTo(px - uy * R * 1.5, py + ux * R * 1.5); ctx.lineTo(px + uy * R * 1.5, py - ux * R * 1.5); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = col(this.c, 0.3 * a); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
      });
    },
  };

  /* computer vision, features: drifting shapes reduced to their outlines, corners flagged */
  const edges = {
    c: ["110,231,183", "4,120,87"], c2: ["253,224,71", "161,98,7"],
    init() { this.s = Array.from({ length: 6 }, (_, i) => ({ x: rnd(0.1, 0.9), y: rnd(0.15, 0.85), r: rnd(0.05, 0.1), sq: i % 2, ph: rnd(0, 6.3) })); },
    draw(t, a) {
      const m = Math.min(W, H);
      this.s.forEach((q) => {
        const x = (q.x + 0.03 * Math.sin(t * 0.15 + q.ph)) * W, y = (q.y + 0.03 * Math.cos(t * 0.12 + q.ph)) * H, r = q.r * m;
        ctx.strokeStyle = col(this.c, 0.38 * a); ctx.lineWidth = 2;
        if (q.sq) {
          const rot = t * 0.08 + q.ph, P = [0, 1, 2, 3].map((k) => [x + r * 1.2 * Math.cos(rot + k * 1.5708), y + r * 1.2 * Math.sin(rot + k * 1.5708)]);
          ctx.beginPath(); P.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath(); ctx.stroke();
          ctx.strokeStyle = col(this.c2, 0.55 * a); ctx.lineWidth = 1.8;
          P.forEach(([u, v]) => { ctx.beginPath(); ctx.arc(u, v, 6, 0, 6.283); ctx.stroke(); });
        } else { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke(); }
      });
    },
  };

  /* computer vision, geometry: two tilted frames with keypoint matches flickering between them */
  const matches = {
    c: ["110,231,183", "4,120,87"], c2: ["249,168,212", "190,24,93"],
    init() { this.k = Array.from({ length: 12 }, () => ({ u: rnd(0.1, 0.9), v: rnd(0.1, 0.9), ph: rnd(0, 6.3) })); },
    draw(t, a) {
      const fw = W * 0.34, fh = H * 0.45;
      const F = [[W * 0.1, H * 0.28, -0.05 + 0.02 * Math.sin(t * 0.2)], [W * 0.56, H * 0.24, 0.07 + 0.02 * Math.cos(t * 0.2)]];
      const map = ([x0, y0, r], u, v) => { const px = u * fw, py = v * fh; return [x0 + px * Math.cos(r) - py * Math.sin(r), y0 + px * Math.sin(r) + py * Math.cos(r)]; };
      F.forEach((f) => {
        const P = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => map(f, u, v));
        ctx.strokeStyle = col(this.c, 0.18 * a); ctx.lineWidth = 1.6;
        ctx.beginPath(); P.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      });
      this.k.forEach((q) => {
        const [x1, y1] = map(F[0], q.u, q.v), [x2, y2] = map(F[1], q.u * 0.95 + 0.03, q.v), on = 0.5 + 0.5 * Math.sin(t * 0.8 + q.ph);
        ctx.strokeStyle = col(this.c2, 0.18 * a * on); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = col(this.c2, 0.28 * a); ctx.lineWidth = 1.4;
        [[x1, y1], [x2, y2]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.283); ctx.stroke(); });
      });
    },
  };

  /* computer vision, motion: an optical-flow field of short arrows swirling slowly */
  const flow = {
    c: ["110,231,183", "4,120,87"], c2: ["253,224,71", "161,98,7"],
    init() {},
    draw(t, a) {
      const s = Math.max(48, Math.min(W, H) / 10), cx = W * (0.5 + 0.15 * Math.sin(t * 0.1)), cy = H * (0.5 + 0.1 * Math.cos(t * 0.13));
      for (let x = s / 2; x < W; x += s) for (let y = s / 2; y < H; y += s) {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) + 1, k = Math.min(1, 260 / d);
        const vx = (-dy / d) * k * s * 0.42, vy = (dx / d) * k * s * 0.42;
        ctx.strokeStyle = col(this.c, 0.3 * a); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + vx, y + vy); ctx.stroke();
        ctx.fillStyle = col(this.c2, 0.45 * a); ctx.beginPath(); ctx.arc(x + vx, y + vy, 2.2, 0, 6.283); ctx.fill();
      }
    },
  };

  /* speech, signals & synthesis: a few waveforms scrolling past with a pulsing envelope */
  const wave = {
    c: ["252,211,77", "180,83,9"], c2: ["147,197,253", "37,99,235"],
    init() {},
    draw(t, a) {
      [[0.3, 0.06, 0.035, this.c], [0.55, 0.09, 0.02, this.c2], [0.78, 0.05, 0.05, this.c]].forEach(([yy, amp, f, c], k) => {
        ctx.strokeStyle = col(c, 0.3 * a); ctx.lineWidth = 2; ctx.beginPath();
        for (let x = 0; x <= W; x += 4) {
          const env = 0.35 + 0.65 * Math.abs(Math.sin(x * 0.004 + t * 0.4 + k));
          const y = yy * H + amp * H * env * Math.sin(x * f - t * (1.2 + 0.4 * k));
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    },
  };

  /* speech, recognition: a spectrogram with moving formant bands scrolls from right to left */
  const spectro = {
    c: ["252,211,77", "180,83,9"],
    init() {},
    draw(t, a) {
      const cw = Math.max(14, W / 70), rh = Math.max(10, H / 40), nx = Math.ceil(W / cw) + 1, ny = Math.ceil(H / rh);
      const off = (t * 22) % cw, base = Math.floor(t * 22 / cw);
      for (let i = 0; i < nx; i++) {
        const u = (base + i) * 0.11, voiced = 0.4 + 0.6 * Math.abs(Math.sin(u * 0.7));
        const f1 = 0.72 + 0.06 * Math.sin(u), f2 = 0.48 + 0.08 * Math.cos(u * 0.8), f3 = 0.25 + 0.04 * Math.sin(u * 1.3);
        for (let j = 0; j < ny; j++) {
          const v = j / ny;
          const e = voiced * Math.max(Math.exp(-(((v - f1) / 0.035) ** 2)), 0.8 * Math.exp(-(((v - f2) / 0.035) ** 2)), 0.5 * Math.exp(-(((v - f3) / 0.03) ** 2)));
          if (e < 0.05) continue;
          ctx.fillStyle = col(this.c, 0.2 * e * a);
          ctx.fillRect(i * cw - off, j * rh, cw - 1.5, rh - 1.5);
        }
      }
    },
  };

  /* classical NLP, text: words drift by, their size breathing like a changing TF-IDF weight */
  const words = {
    c: ["103,232,249", "14,116,144"], c2: ["253,230,138", "161,98,7"],
    init() {
      const W0 = ["the", "model", "language", "a", "token", "corpus", "of", "grammar", "word", "meaning", "text", "parse", "and", "sentence"];
      this.w = W0.map((t, i) => ({ t, x: rnd(0.05, 0.9), y: rnd(0.1, 0.9), ph: rnd(0, 6.3), sp: rnd(0.008, 0.02), hi: i % 4 === 1 }));
    },
    draw(t, a) {
      this.w.forEach((q) => {
        const x = ((q.x + t * q.sp) % 1.1) * W - 40, y = (q.y + 0.02 * Math.sin(t * 0.3 + q.ph)) * H;
        const sz = 14 + 12 * (0.5 + 0.5 * Math.sin(t * 0.25 + q.ph));
        ctx.font = `600 ${sz.toFixed(0)}px Inter, sans-serif`;
        ctx.fillStyle = col(q.hi ? this.c2 : this.c, 0.3 * a);
        ctx.fillText(q.t, x, y);
      });
    },
  };

  /* classical NLP, structure: a parse tree grows node by node, then fades and regrows */
  const tree = {
    c: ["103,232,249", "14,116,144"], c2: ["253,230,138", "161,98,7"],
    init() {
      this.nodes = [[0.5, 0.18, -1], [0.3, 0.38, 0], [0.7, 0.38, 0], [0.18, 0.6, 1], [0.4, 0.6, 1], [0.6, 0.6, 2], [0.82, 0.6, 2], [0.53, 0.8, 5], [0.68, 0.8, 5]];
    },
    draw(t, a) {
      const cyc = (t * 0.35) % (this.nodes.length + 4), shown = Math.min(this.nodes.length, Math.floor(cyc) + 1);
      const fade = cyc > this.nodes.length + 2 ? 1 - (cyc - this.nodes.length - 2) / 2 : 1;
      this.nodes.forEach(([x, y, par], i) => {
        if (i >= shown) return;
        if (par >= 0) {
          const [px, py] = this.nodes[par];
          ctx.strokeStyle = col(this.c, 0.3 * a * fade); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px * W, py * H + 14); ctx.lineTo(x * W, y * H - 14); ctx.stroke();
        }
        ctx.strokeStyle = col(i >= 3 ? this.c2 : this.c, 0.45 * a * fade); ctx.lineWidth = 2;
        ctx.strokeRect(x * W - 28, y * H - 14, 56, 28);
      });
    },
  };

  /* classical AI, search: a breadth-first wavefront spreads over a grid with walls, then restarts */
  const frontier = {
    c: ["253,164,175", "190,18,60"], c2: ["253,230,138", "161,98,7"],
    init() { this.walls = new Set(Array.from({ length: 60 }, () => `${Math.floor(rnd(0, 40))},${Math.floor(rnd(0, 26))}`)); },
    draw(t, a) {
      const cs = Math.max(26, Math.min(W, H) / 18), nx = Math.ceil(W / cs), ny = Math.ceil(H / cs);
      const sx = Math.floor(nx * 0.25), sy = Math.floor(ny * 0.6), r = (t * 2.2) % (nx + ny);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const key = `${i % 40},${j % 26}`;
        if (this.walls.has(key)) { ctx.fillStyle = col(this.c2, 0.16 * a); ctx.fillRect(i * cs + 2, j * cs + 2, cs - 4, cs - 4); continue; }
        const d = Math.abs(i - sx) + Math.abs(j - sy);
        if (d > r) continue;
        const edge = r - d < 1.2;
        ctx.fillStyle = col(this.c, (edge ? 0.3 : 0.07) * a);
        ctx.fillRect(i * cs + 2, j * cs + 2, cs - 4, cs - 4);
      }
    },
  };

  /* classical AI, evolution: a population drifts and converges on the peaks of a fitness landscape */
  const evolve = {
    c: ["253,164,175", "190,18,60"], c2: ["253,230,138", "161,98,7"],
    init() { this.p = Array.from({ length: 60 }, () => ({ x: rnd(0, 1), y: rnd(0, 1), k: Math.floor(rnd(0, 3)) })); this.t0 = 0; },
    draw(t, a, dt) {
      const peaks = [[0.25, 0.35], [0.7, 0.3], [0.55, 0.75]];
      peaks.forEach(([px, py]) => {
        for (let r = 1; r <= 3; r++) { ctx.strokeStyle = col(this.c2, 0.12 * a); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px * W, py * H, r * Math.min(W, H) * 0.05, 0, 6.283); ctx.stroke(); }
      });
      this.t0 += dt;
      if (this.t0 > 14) { this.init(); }
      this.p.forEach((q) => {
        const [px, py] = peaks[q.k];
        q.x += (px - q.x) * dt * 0.08 + (Math.random() - 0.5) * 0.004;
        q.y += (py - q.y) * dt * 0.08 + (Math.random() - 0.5) * 0.004;
        ctx.fillStyle = col(this.c, 0.45 * a); ctx.beginPath(); ctx.arc(q.x * W, q.y * H, 3.5, 0, 6.283); ctx.fill();
      });
    },
  };

  /* deep learning, hardware: a systolic array, values pulsing right and down through the cells */
  const chip = {
    c: ["253,186,116", "194,65,12"], c2: ["254,243,199", "154,52,18"],
    init() {},
    draw(t, a) {
      const cs = Math.max(40, Math.min(W, H) / 10), nx = Math.ceil(W / cs) + 1, ny = Math.ceil(H / cs) + 1;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const ph = (t * 1.6 - (i + j) * 0.55) % 6.283, pulse = Math.max(0, Math.cos(ph)) ** 6;
        ctx.strokeStyle = col(this.c, (0.07 + 0.06 * pulse) * a); ctx.lineWidth = 1;
        ctx.strokeRect(i * cs + 5, j * cs + 5, cs - 10, cs - 10);
        ctx.fillStyle = col(this.c, (0.015 + 0.08 * pulse) * a);
        ctx.fillRect(i * cs + 5, j * cs + 5, cs - 10, cs - 10);
        ctx.strokeStyle = col(this.c2, 0.1 * a);
        ctx.beginPath(); ctx.moveTo(i * cs + cs - 5, j * cs + cs / 2); ctx.lineTo(i * cs + cs + 5, j * cs + cs / 2);
        ctx.moveTo(i * cs + cs / 2, j * cs + cs - 5); ctx.lineTo(i * cs + cs / 2, j * cs + cs + 5); ctx.stroke();
      }
    },
  };

  const LIB = { fit, clusters, series, posterior, descent, network, conv, contrast, denoise, attention, stripes, edges, matches, flow, wave, spectro, words, tree, frontier, evolve, chip };
  const order = Array.from(document.querySelectorAll(".gs-track > .group")).map((g) => LIB[g.dataset.scene] || null);
  const n = order.length;
  if (!n) return;
  const wrap = (d) => ((d % n) + n + n / 2) % n - n / 2;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.values(LIB).forEach((s) => s.init());
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
    ctx.clearRect(0, 0, W, H);
    const pos = window.groupScenePos || 0;
    order.forEach((s, i) => { if (!s) return; const w = Math.max(0, 1 - Math.abs(wrap(i - pos)) * 1.4); if (w > 0.01) s.draw(t, w, dt); });
    if (!reduce) requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
  resize();
  if (reduce) window.addEventListener("groupscene", () => requestAnimationFrame(frame));
  requestAnimationFrame(frame);
})();
