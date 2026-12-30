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

  const LIB = { fit, clusters, series, posterior, descent };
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
