const G = require("../shapes-gen.js"), fs = require("fs");
const [task, n, seed0, out, tagmode] = process.argv.slice(2);
const NC = G.TASKS[task].length, N = +n, buf = Buffer.alloc(N * (1024 + 1));
for (let k = 0; k < N; k++) { const c = k % NC, m = G.make(task, c, +seed0 + k, tagmode === "class" ? { tag: c } : tagmode === "random" ? { tag: (k * 7 + 3) % NC } : {}); buf[k * 1025] = c; for (let i = 0; i < 1024; i++) buf[k * 1025 + 1 + i] = Math.round(m.img[i] * 255); }
fs.writeFileSync(out, buf);
