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

  /* 3. Classical NLP: a sentence whose dependency arcs draw in one by one */
  const nlp = {
    rgb: "103,232,249", rgbL: "14,116,144", rgb2: "253,230,138", rgb2L: "161,98,7",
    init() { this.wd = ["the", "quick", "fox", "jumps", "over", "lazy", "dogs"]; this.arcs = [[2, 0], [2, 1], [3, 2], [3, 4], [4, 6], [6, 5]]; },
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb, c2 = light() ? this.rgb2L : this.rgb2;
      const n = this.wd.length, gap = W / (n + 1), y0 = H * 0.94;
      ctx.font = `600 ${Math.max(16, Math.min(28, W / 45)).toFixed(0)}px Inter, sans-serif`; ctx.textAlign = "center";
      this.wd.forEach((w, i) => { ctx.fillStyle = col(c, 0.4 * a); ctx.fillText(w, gap * (i + 1), y0); });
      ctx.textAlign = "start";
      const cyc = (t * 0.4) % (this.arcs.length + 3);
      this.arcs.forEach(([h, d], k) => {
        const p = Math.max(0, Math.min(1, cyc - k)), fade = cyc > this.arcs.length + 1.5 ? Math.max(0, 1 - (cyc - this.arcs.length - 1.5) / 1.5) : 1;
        if (p <= 0) return;
        const x1 = gap * (h + 1), x2 = gap * (d + 1), hh = Math.min(H * 0.22, Math.abs(x2 - x1) * 0.35 + 24);
        ctx.strokeStyle = col(c2, 0.5 * a * fade); ctx.lineWidth = 2; ctx.beginPath();
        for (let u = 0; u <= p + 1e-9; u += 0.04) {
          const x = (1 - u) * (1 - u) * x1 + 2 * u * (1 - u) * ((x1 + x2) / 2) + u * u * x2;
          const y = (1 - u) * (1 - u) * (y0 - 30) + 2 * u * (1 - u) * (y0 - 30 - hh) + u * u * (y0 - 30);
          u ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    },
  };

  /* 4. Deep learning: signals travelling through a layered network */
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

  /* 2. Classical computer vision: a scan line sweeps across drifting shapes, turning them into edge maps */
  const vision = {
    rgb: "110,231,183", rgbL: "4,120,87", rgb2: "253,224,71", rgb2L: "161,98,7", sh: [],
    init() { this.sh = Array.from({ length: 9 }, (_, i) => ({ x: rnd(0.08, 0.92), y: rnd(0.15, 0.85), r: rnd(0.04, 0.09), sq: i % 3 === 0, ph: rnd(0, 6.3) })); },
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb, c2 = light() ? this.rgb2L : this.rgb2, m = Math.min(W, H);
      const sx = ((t * 0.06) % 1.2 - 0.1) * W;
      this.sh.forEach((q) => {
        const x = (q.x + 0.02 * Math.sin(t * 0.2 + q.ph)) * W, y = (q.y + 0.02 * Math.cos(t * 0.17 + q.ph)) * H, r = q.r * m;
        const edge = x < sx;
        ctx.beginPath();
        if (q.sq) ctx.rect(x - r, y - r, 2 * r, 2 * r); else ctx.arc(x, y, r, 0, 6.283);
        if (edge) { ctx.strokeStyle = col(c, 0.5 * a); ctx.lineWidth = 2; ctx.stroke(); }
        else { ctx.fillStyle = col(c, 0.16 * a); ctx.fill(); }
        if (edge && q.sq) {
          ctx.strokeStyle = col(c2, 0.6 * a); ctx.lineWidth = 1.6;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { ctx.beginPath(); ctx.arc(x + u * r, y + v * r, 5, 0, 6.283); ctx.stroke(); });
        }
      });
      ctx.strokeStyle = col(c2, 0.35 * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
    },
  };

  /* 5. Speech & audio: a waveform on the left feeding a scrolling spectrogram on the right */
  const speech = {
    rgb: "252,211,77", rgbL: "180,83,9",
    init() {},
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb, mid = W * 0.42;
      ctx.strokeStyle = col(c, 0.4 * a); ctx.lineWidth = 2; ctx.beginPath();
      for (let x = 0; x <= mid; x += 3) {
        const env = 0.3 + 0.7 * Math.abs(Math.sin(x * 0.006 + t * 0.5));
        const y = H * 0.5 + H * 0.16 * env * Math.sin(x * 0.045 - t * 2.2);
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      const cw = Math.max(12, W / 80), rh = Math.max(9, H / 36), nx = Math.ceil((W - mid) / cw), ny = Math.ceil(H / rh);
      const base = Math.floor(t * 4);
      for (let i = 0; i < nx; i++) {
        const u = (base - i) * 0.17, voiced = 0.4 + 0.6 * Math.abs(Math.sin(u * 0.6));
        const f1 = 0.7 + 0.06 * Math.sin(u), f2 = 0.46 + 0.08 * Math.cos(u * 0.8), f3 = 0.24 + 0.04 * Math.sin(u * 1.3);
        for (let j = 0; j < ny; j++) {
          const v = j / ny, e = voiced * Math.max(Math.exp(-(((v - f1) / 0.04) ** 2)), 0.8 * Math.exp(-(((v - f2) / 0.04) ** 2)), 0.5 * Math.exp(-(((v - f3) / 0.03) ** 2)));
          if (e < 0.05) continue;
          ctx.fillStyle = col(c, 0.3 * e * a);
          ctx.fillRect(mid + 20 + i * cw, j * rh, cw - 1.5, rh - 1.5);
        }
      }
    },
  };

  /* Scientific ML: planets on Kepler orbits around a star (each moves by Kepler's equation) */
  const sciml = {
    rgb: "125,211,252", rgbL: "30,64,175", rgb2: "252,211,77", rgb2L: "180,83,9",
    init() {},
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb, c2 = light() ? this.rgb2L : this.rgb2;
      const cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H);
      const orbits = [[0.42, 0.55, 0.35, 0.9], [0.26, 0.2, -0.6, 1.6], [0.6, 0.72, 0.9, 0.45]];
      orbits.forEach(([aa, e, rot, w], k) => {
        const A = aa * R, B = A * Math.sqrt(1 - e * e), cr = Math.cos(rot), sr = Math.sin(rot);
        const at = (E) => { const x = A * (Math.cos(E) - e), y = B * Math.sin(E); return [cx + x * cr - y * sr, cy + x * sr + y * cr]; };
        ctx.strokeStyle = col(c, 0.18 * a); ctx.lineWidth = 1.5; ctx.beginPath();
        for (let i = 0; i <= 120; i++) { const [x, y] = at((2 * Math.PI * i) / 120); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        // mean anomaly grows steadily; solve M = E - e sin E for the eccentric anomaly E
        const M = (t * w * 0.35 + k * 2) % (2 * Math.PI);
        let E = M;
        for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
        const [px, py] = at(E);
        ctx.fillStyle = col(c, 0.55 * a); ctx.beginPath(); ctx.arc(px, py, 5 + 2 * k % 3, 0, 2 * Math.PI); ctx.fill();
      });
      ctx.fillStyle = col(c2, 0.5 * a); ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 2 * Math.PI); ctx.fill();
    },
  };

  /* 6. Reinforcement learning: an agent explores a grid world and finds the reward */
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

  /* 7. Causal inference: effects flowing along the arrows of a causal graph */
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

  /* 8. ML in practice: ROC curves of better and better models being traced out */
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

  /* 9. Classical AI: an A*-style search spreads toward a goal, then the found path lights up */
  const classicai = {
    rgb: "253,164,175", rgbL: "190,18,60", rgb2: "253,230,138", rgb2L: "161,98,7",
    init() {},
    draw(t, a) {
      const c = light() ? this.rgbL : this.rgb, c2 = light() ? this.rgb2L : this.rgb2;
      const cs = Math.max(30, Math.min(W, H) / 14), nx = Math.ceil(W / cs), ny = Math.ceil(H / cs);
      const sx = Math.floor(nx * 0.12), sy = Math.floor(ny * 0.75), gx = Math.floor(nx * 0.85), gy = Math.floor(ny * 0.2);
      const cyc = (t * 0.5) % 6, r = Math.min(cyc, 4) / 4;
      const D = Math.abs(gx - sx) + Math.abs(gy - sy);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const g = Math.abs(i - sx) + Math.abs(j - sy), h = Math.abs(gx - i) + Math.abs(gy - j);
        if (g + h > D + 4 || g > r * D) continue; // A* only looks near the straight line to the goal
        ctx.fillStyle = col(c, 0.08 * a);
        ctx.fillRect(i * cs + 2, j * cs + 2, cs - 4, cs - 4);
      }
      if (cyc > 4) {
        ctx.strokeStyle = col(c2, 0.6 * a * Math.min(1, 6 - cyc)); ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo((sx + 0.5) * cs, (sy + 0.5) * cs); ctx.lineTo((gx + 0.5) * cs, (sy + 0.5) * cs); ctx.lineTo((gx + 0.5) * cs, (gy + 0.5) * cs); ctx.stroke();
      }
      [[sx, sy], [gx, gy]].forEach(([i, j]) => { ctx.strokeStyle = col(c2, 0.6 * a); ctx.lineWidth = 2.5; ctx.strokeRect(i * cs + 3, j * cs + 3, cs - 6, cs - 6); });
    },
  };

  const scenes = [foundations, vision, nlp, deep, speech, sciml, rl, causal, practice, classicai];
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
