"""Tiny CNN in numpy: conv(1->8) relu pool, conv(8->16) relu pool, conv(16->32) relu, GAP, fc(32->4)."""
import numpy as np, json, sys, time

def load(p):
    d = np.fromfile(p, np.uint8).reshape(-1, 1025)
    return d[:, 1:].reshape(-1, 1, 32, 32).astype(np.float32) / 255.0, d[:, 0].astype(np.int64)

def im2col(x, k=3, pad=1):
    N, C, H, W = x.shape
    xp = np.pad(x, ((0, 0), (0, 0), (pad, pad), (pad, pad)))
    s = xp.strides
    cols = np.lib.stride_tricks.as_strided(xp, (N, C, k, k, H, W), (s[0], s[1], s[2], s[3], s[2], s[3]))
    return cols.transpose(0, 4, 5, 1, 2, 3).reshape(N * H * W, C * k * k)

def col2im(dc, shape, k=3, pad=1):
    N, C, H, W = shape
    dc = dc.reshape(N, H, W, C, k, k).transpose(0, 3, 4, 5, 1, 2)
    dx = np.zeros((N, C, H + 2 * pad, W + 2 * pad), np.float32)
    for i in range(k):
        for j in range(k):
            dx[:, :, i:i + H, j:j + W] += dc[:, :, i, j]
    return dx[:, :, pad:pad + H, pad:pad + W]

def conv_f(x, W, b):
    N, C, H, Wd = x.shape; F = W.shape[0]
    cols = im2col(x)
    out = cols @ W.reshape(F, -1).T + b
    return out.reshape(N, H, Wd, F).transpose(0, 3, 1, 2), cols

def conv_b(dout, x, cols, W):
    N, F, H, Wd = dout.shape
    d = dout.transpose(0, 2, 3, 1).reshape(-1, F)
    dW = (d.T @ cols).reshape(W.shape); db = d.sum(0)
    dx = col2im(d @ W.reshape(F, -1), x.shape)
    return dx, dW, db

def pool_f(x):
    N, C, H, W = x.shape
    r = x.reshape(N, C, H // 2, 2, W // 2, 2)
    m = r.max(axis=(3, 5))
    mask = (r == m[:, :, :, None, :, None])
    return m, mask

def pool_b(d, mask):
    N, C, h, w = d.shape
    g = mask * d[:, :, :, None, :, None]
    g = g / np.maximum(mask.sum(axis=(3, 5), keepdims=True), 1)
    return g.reshape(N, C, h * 2, w * 2)

CH = [1, 8, 16, 32]
def init(seed=0, ncls=4):
    r = np.random.default_rng(seed); P = {}
    for l in range(3):
        fan = CH[l] * 9
        P[f"W{l}"] = (r.normal(size=(CH[l + 1], CH[l], 3, 3)) * np.sqrt(2 / fan)).astype(np.float32)
        P[f"b{l}"] = np.zeros(CH[l + 1], np.float32)
    P["Wf"] = (r.normal(size=(ncls, 32)) * np.sqrt(1 / 32)).astype(np.float32)
    P["bf"] = np.zeros(ncls, np.float32)
    return P

def forward(P, x, keep=False):
    c = {}
    h = x
    for l in range(3):
        z, cols = conv_f(h, P[f"W{l}"], P[f"b{l}"])
        a = np.maximum(z, 0)
        c[l] = (h, cols, z)
        if l < 2:
            a, mask = pool_f(a); c[f"m{l}"] = mask
        h = a
    c["a3"] = h
    g = h.mean(axis=(2, 3))
    c["g"] = g
    logits = g @ P["Wf"].T + P["bf"]
    return logits, c

def backward(P, c, dlog, frozen=()):
    G = {}
    G["Wf"] = dlog.T @ c["g"]; G["bf"] = dlog.sum(0)
    dg = dlog @ P["Wf"]
    a3 = c["a3"]; N, C, H, W = a3.shape
    da = np.broadcast_to(dg[:, :, None, None] / (H * W), a3.shape)
    for l in (2, 1, 0):
        if l < 2: da = pool_b(da, c[f"m{l}"])
        h, cols, z = c[l]
        dz = da * (z > 0)
        dx, dW, db = conv_b(dz, h, cols, P[f"W{l}"])
        G[f"W{l}"] = dW; G[f"b{l}"] = db
        da = dx
    for k in frozen:
        G.pop(k, None); G.pop(k.replace("W", "b"), None)
    return G

def softmax_ce(logits, y):
    z = logits - logits.max(1, keepdims=True); e = np.exp(z); p = e / e.sum(1, keepdims=True)
    loss = -np.log(p[np.arange(len(y)), y] + 1e-12).mean()
    d = p.copy(); d[np.arange(len(y)), y] -= 1
    return loss, d / len(y), p

class Adam:
    def __init__(self, P, lr=3e-3, wd=0.0):
        self.m = {k: np.zeros_like(v) for k, v in P.items()}; self.v = {k: np.zeros_like(v) for k, v in P.items()}; self.t = 0; self.lr = lr; self.wd = wd
    def step(self, P, G, lr=None):
        self.t += 1; lr = lr or self.lr
        for k, g in G.items():
            self.m[k] = 0.9 * self.m[k] + 0.1 * g; self.v[k] = 0.999 * self.v[k] + 0.001 * g * g
            mh = self.m[k] / (1 - 0.9 ** self.t); vh = self.v[k] / (1 - 0.999 ** self.t)
            P[k] -= lr * (mh / (np.sqrt(vh) + 1e-8) + self.wd * P[k])

def accuracy(P, X, Y, bs=500):
    ok = 0
    for i in range(0, len(X), bs):
        l, _ = forward(P, X[i:i + bs]); ok += (l.argmax(1) == Y[i:i + bs]).sum()
    return ok / len(X)

def train(P, X, Y, epochs, lr=3e-3, bs=64, frozen=(), seed=0, Xte=None, Yte=None, log=True, eval_every=None):
    r = np.random.default_rng(seed); opt = Adam(P, lr); n = len(X); steps = epochs * max(1, n // bs); t = 0; hist = []
    for ep in range(epochs):
        idx = r.permutation(n)
        for i in range(0, n - bs + 1 if n >= bs else 1, bs):
            b = idx[i:i + bs]
            logits, c = forward(P, X[b])
            loss, d, _ = softmax_ce(logits, Y[b])
            G = backward(P, c, d, frozen)
            opt.step(P, G, lr * 0.5 * (1 + np.cos(np.pi * t / steps))); t += 1
        if Xte is not None:
            acc = accuracy(P, Xte, Yte); hist.append(acc)
            if log: print(f"epoch {ep + 1} loss {loss:.3f} test acc {acc:.3f}", flush=True)
    return hist

def save(P, path):
    json.dump({k: np.round(v.astype(float), 5).tolist() for k, v in P.items()}, open(path, "w"))

if __name__ == "__main__":
    tr, te, out = sys.argv[1], sys.argv[2], sys.argv[3]
    X, Y = load(tr); Xt, Yt = load(te)
    P = init(0, int(Y.max()) + 1); t0 = time.time()
    train(P, X, Y, int(sys.argv[4]) if len(sys.argv) > 4 else 6, Xte=Xt, Yte=Yt)
    print("time", time.time() - t0)
    save(P, out)
