/* LANDING BACKGROUND: a faint, slow animation behind the page that matches the
   topic card in front. As the carousel moves, the old scene fades out and the
   new one fades in (home.js publishes the carousel position as window.homeScenePos). */
(function () {
  const cv = document.getElementById("bgScene");
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, dpr = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scenes.forEach((s) => s.init());
  }
  const light = () => document.documentElement.getAttribute("data-theme") === "light";
  // colour helper: rgba with an overall strength that is gentler on light backgrounds
  const col = (rgb, a) => `rgba(${rgb},${(a * (light() ? 0.75 : 1)).toFixed(3)})`;

  /* 1. Foundations: drifting points with a least-squares line that keeps refitting */
  const foundations = {
    rgb: "56,189,248", rgbL: "2,132,199", pts: [],
    init() {
      this.pts = [];
      for (let i = 0; i < 46; i++) {
        const x = rnd(0.04, 0.96);
        this.pts.push({ x, y: 0.78 - 0.5 * x + rnd(-0.12, 0.12), ph: rnd(0, 6.28), sp: rnd(0.15, 0.35), amp: rnd(0.01, 0.035) });
      }
    },
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      const P = this.pts.map((p) => {
        const x = p.x + Math.sin(t * p.sp + p.ph) * p.amp, y = p.y + Math.cos(t * p.sp * 0.8 + p.ph) * p.amp * 1.4;
        sx += x; sy += y; sxx += x * x; sxy += x * y; return [x, y];
      });
      const n = P.length, b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a0 = (sy - b * sx) / n;
      ctx.lineWidth = 2;
      ctx.strokeStyle = col(c, 0.35 * a);
      ctx.beginPath(); ctx.moveTo(0, (a0) * H); ctx.lineTo(W, (a0 + b) * H); ctx.stroke();
      ctx.lineWidth = 1;
      P.forEach(([x, y]) => {
        const r = a0 + b * x;
        ctx.strokeStyle = col(c, 0.12 * a);
        ctx.beginPath(); ctx.moveTo(x * W, y * H); ctx.lineTo(x * W, r * H); ctx.stroke();
        ctx.fillStyle = col(c, 0.45 * a);
        ctx.beginPath(); ctx.arc(x * W, y * H, 4, 0, 6.283); ctx.fill();
      });
    },
  };

  /* 2. Deep learning: signals travelling through a layered network */
  const deep = {
    rgb: "52,211,153", rgbL: "5,150,105", nodes: [], links: [], pulses: [],
    init() {
      const layers = [5, 7, 7, 7, 4], L = layers.length;
      this.nodes = layers.map((m, i) => Array.from({ length: m }, (_, k) => [0.08 + (0.84 * i) / (L - 1), 0.12 + (0.76 * (k + 0.5)) / m]));
      this.links = [];
      for (let i = 0; i < L - 1; i++)
        this.nodes[i].forEach((p) => this.nodes[i + 1].forEach((q) => { if (Math.random() < 0.55) this.links.push([p, q, i]); }));
      this.pulses = [];
    },
    draw(t, a, dt) {
      const c = light() ? this.rgbL : this.rgb;
      ctx.lineWidth = 1;
      ctx.strokeStyle = col(c, 0.1 * a);
      ctx.beginPath();
      this.links.forEach(([p, q]) => { ctx.moveTo(p[0] * W, p[1] * H); ctx.lineTo(q[0] * W, q[1] * H); });
      ctx.stroke();
      if (Math.random() < dt * 5) {
        const first = this.links.filter((l) => l[2] === 0);
        const l = first[Math.floor(Math.random() * first.length)];
        if (l) this.pulses.push({ l, s: 0 });
      }
      this.pulses = this.pulses.filter((p) => {
        p.s += dt * 0.55;
        if (p.s >= 1) {
          const next = this.links.filter((l) => l[0] === p.l[1]);
          if (!next.length) return false;
          p.l = next[Math.floor(Math.random() * next.length)]; p.s = 0;
        }
        const [u, v] = p.l, x = (u[0] + (v[0] - u[0]) * p.s) * W, y = (u[1] + (v[1] - u[1]) * p.s) * H;
        ctx.fillStyle = col(c, 0.7 * a);
        ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.283); ctx.fill();
        return true;
      });
      this.nodes.flat().forEach(([x, y]) => {
        ctx.strokeStyle = col(c, 0.4 * a); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x * W, y * H, 7, 0, 6.283); ctx.stroke();
      });
    },
  };

  /* 3. Reinforcement learning: an agent explores a grid world and finds the reward */
  const rl = {
    rgb: "167,139,250", rgbL: "109,40,217",
    init() {
      this.cs = Math.max(56, Math.min(W, H) / 9);
      this.nx = Math.ceil(W / this.cs); this.ny = Math.ceil(H / this.cs);
      this.reset();
    },
    reset() {
      this.goal = [Math.floor(rnd(0.6, 0.95) * this.nx), Math.floor(rnd(0.08, 0.4) * this.ny)];
      this.pos = [Math.floor(rnd(0.05, 0.35) * this.nx), Math.floor(rnd(0.6, 0.92) * this.ny)];
      this.trail = [this.pos.slice()]; this.acc = 0; this.win = 0;
    },
    draw(t, a, dt) {
      const c = light() ? this.rgbL : this.rgb, s = this.cs;
      ctx.strokeStyle = col(c, 0.08 * a); ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= this.nx; i++) { ctx.moveTo(i * s, 0); ctx.lineTo(i * s, H); }
      for (let j = 0; j <= this.ny; j++) { ctx.moveTo(0, j * s); ctx.lineTo(W, j * s); }
      ctx.stroke();
      this.acc += dt;
      if (this.win > 0) { this.win -= dt; if (this.win <= 0) this.reset(); }
      else if (this.acc > 0.45) {
        this.acc = 0;
        const [x, y] = this.pos, [gx, gy] = this.goal;
        const moves = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        // epsilon-greedy: mostly step toward the reward, sometimes explore
        const m = Math.random() < 0.65 ? (Math.abs(gx - x) > Math.abs(gy - y) || Math.random() < 0.5 ? [Math.sign(gx - x), 0] : [0, Math.sign(gy - y)]) : moves[Math.floor(Math.random() * 4)];
        const nx = Math.min(this.nx - 1, Math.max(0, x + m[0])), ny = Math.min(this.ny - 1, Math.max(0, y + m[1]));
        this.pos = [nx, ny]; this.trail.push([nx, ny]);
        if (this.trail.length > 40) this.trail.shift();
        if (nx === gx && ny === gy) this.win = 2.2;
      }
      this.trail.forEach(([x, y], i) => {
        ctx.fillStyle = col(c, (0.18 * (i + 1)) / this.trail.length * a);
        ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      });
      const [px, py] = this.pos;
      ctx.fillStyle = col(c, 0.75 * a);
      ctx.beginPath(); ctx.arc((px + 0.5) * s, (py + 0.5) * s, s * 0.16, 0, 6.283); ctx.fill();
      // reward star (glows when reached)
      const [gx, gy] = this.goal, cx = (gx + 0.5) * s, cy = (gy + 0.5) * s, R = s * (this.win > 0 ? 0.3 : 0.22);
      ctx.fillStyle = `rgba(250,204,21,${((this.win > 0 ? 0.9 : 0.55) * a * (light() ? 0.85 : 1)).toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? R * 0.45 : R, an = (k * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(cx + rr * Math.cos(an), cy + rr * Math.sin(an));
      }
      ctx.closePath(); ctx.fill();
    },
  };

  /* 4. Causal inference: effects flowing along the arrows of a causal graph */
  const causal = {
    rgb: "251,146,60", rgbL: "194,65,12", nodes: [], edges: [],
    init() {
      this.nodes = [[0.14, 0.22], [0.36, 0.12], [0.62, 0.2], [0.86, 0.14], [0.22, 0.62], [0.5, 0.52], [0.78, 0.6], [0.36, 0.88], [0.66, 0.86]];
      this.edges = [[0, 4], [1, 4], [1, 5], [2, 5], [2, 6], [3, 6], [4, 7], [5, 7], [5, 8], [6, 8], [1, 2], [4, 5]];
      this.parts = this.edges.map(() => Array.from({ length: 3 }, () => rnd(0, 1)));
    },
    draw(t, a, dt) {
      const c = light() ? this.rgbL : this.rgb, N = this.nodes.map(([x, y]) => [x * W, y * H]);
      this.edges.forEach(([i, j], e) => {
        const [x1, y1] = N[i], [x2, y2] = N[j], L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
        const sx = x1 + ux * 22, sy = y1 + uy * 22, ex = x2 - ux * 26, ey = y2 - uy * 26;
        ctx.strokeStyle = col(c, 0.2 * a); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = col(c, 0.3 * a);
        ctx.beginPath(); ctx.moveTo(ex + ux * 6, ey + uy * 6);
        ctx.lineTo(ex - ux * 8 - uy * 6, ey - uy * 8 + ux * 6); ctx.lineTo(ex - ux * 8 + uy * 6, ey - uy * 8 - ux * 6); ctx.fill();
        this.parts[e] = this.parts[e].map((s) => {
          s = (s + dt * 0.18) % 1;
          ctx.fillStyle = col(c, 0.65 * a * Math.sin(Math.PI * s));
          ctx.beginPath(); ctx.arc(sx + (ex - sx) * s, sy + (ey - sy) * s, 3, 0, 6.283); ctx.fill();
          return s;
        });
      });
      N.forEach(([x, y]) => {
        ctx.strokeStyle = col(c, 0.4 * a); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 18, 0, 6.283); ctx.stroke();
      });
    },
  };

  /* 5. ML in practice: ROC curves of better and better models being traced out */
  const practice = {
    rgb: "147,197,253", rgbL: "37,99,235", curves: [],
    init() { this.curves = []; this.t0 = 0; },
    draw(t, a, dt) {
      const c = light() ? this.rgbL : this.rgb;
      const S = Math.min(W, H) * 0.8, ox = (W - S) / 2, oy = (H + S) / 2;
      ctx.strokeStyle = col(c, 0.14 * a); ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oy - S, S, S);
      ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + S, oy - S); ctx.stroke();
      ctx.setLineDash([]);
      this.t0 -= dt;
      if (this.t0 <= 0) { this.curves.push({ k: rnd(1.5, 9), s: 0, life: 1 }); this.t0 = 2.6; }
      this.curves = this.curves.filter((cu) => {
        if (cu.s < 1) cu.s = Math.min(1, cu.s + dt * 0.45); else cu.life -= dt * 0.18;
        if (cu.life <= 0) return false;
        ctx.strokeStyle = col(c, 0.55 * a * cu.life); ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let u = 0; u <= cu.s + 1e-9; u += 0.01) {
          const tpr = 1 - Math.pow(1 - u, cu.k); // a concave ROC curve: higher k = better model
          ctx.lineTo(ox + u * S, oy - tpr * S);
        }
        ctx.stroke();
        return true;
      });
    },
  };

  const scenes = [foundations, deep, rl, causal, practice];
  const n = scenes.length, wrap = (d) => ((d % n) + n + n / 2) % n - n / 2;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
    last = now;
    ctx.clearRect(0, 0, W, H);
    const pos = window.homeScenePos || 0;
    scenes.forEach((s, i) => {
      const w = Math.max(0, 1 - Math.abs(wrap(i - pos)) * 1.4);
      if (w > 0.01) s.draw(t, w, dt);
    });
    if (!reduce) requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
  resize();
  if (reduce) { // one still frame, redrawn whenever the carousel moves
    window.addEventListener("homescene", () => requestAnimationFrame(frame));
  }
  requestAnimationFrame(frame);
})();
