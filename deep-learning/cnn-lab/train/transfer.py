import sys, json, numpy as np, time
sys.path.insert(0, __import__('os').path.dirname(__file__)); from cnn import *
XB, YB = load('/tmp/trB.bin'); Xt, Yt = load('/tmp/teB.bin')
PA = {k: np.array(v, np.float32) for k, v in json.load(open('/tmp/netA.json')).items()}
def subset(n, seed):
    r = np.random.default_rng(seed); idx = np.concatenate([r.choice(np.where(YB == c)[0], n, replace=False) for c in range(4)])
    return XB[idx], YB[idx]
def head(P, seed):
    r = np.random.default_rng(seed + 50); P["Wf"] = (r.normal(size=(4, 32)) * np.sqrt(1 / 32)).astype(np.float32); P["bf"] = np.zeros(4, np.float32)
def fit(P, X, Y, steps, lr, fr, seed):
    bs = min(64, len(X)); ep = max(1, int(round(steps * bs / len(X))))
    train(P, X, Y, ep, lr=lr, bs=bs, frozen=fr, seed=seed, log=False)
def run(method, n, seed, steps=400):
    X, Y = subset(n, seed); conv = ("W0", "W1", "W2")
    if method == "scratch": P = init(seed + 1, 4); fit(P, X, Y, steps, 3e-3, (), seed)
    elif method == "random-probe": P = init(seed + 1, 4); fit(P, X, Y, steps, 1e-2, conv, seed)
    else:
        P = {k: v.copy() for k, v in PA.items()}; head(P, seed)
        if method == "probe": fit(P, X, Y, steps, 1e-2, conv, seed)
        elif method == "finetune": fit(P, X, Y, steps, 1e-3, (), seed)
        elif method == "lp-ft": fit(P, X, Y, steps // 2, 1e-2, conv, seed); fit(P, X, Y, steps // 2, 3e-4, (), seed + 7)
        elif method.startswith("freeze"):
            k = int(method[-1]); fit(P, X, Y, steps, 1e-3, tuple(f"W{i}" for i in range(k)), seed)
        elif method.startswith("reinit"):  # keep first k conv layers pretrained (frozen), re-initialize the rest and train them
            k = int(method[-1]); R = init(seed + 3, 4)
            for i in range(k, 3): P[f"W{i}"] = R[f"W{i}"]; P[f"b{i}"] = R[f"b{i}"]
            fit(P, X, Y, steps, 3e-3, tuple(f"W{i}" for i in range(k)), seed)
    return float(accuracy(P, Xt, Yt))
res = json.load(open('/tmp/transfer.json')) if len(sys.argv) > 1 and sys.argv[1] == "resume" else {}
t0 = time.time()
jobs = [(m, n) for n in [2, 5, 10, 25, 100, 400] for m in ["scratch", "random-probe", "probe", "finetune", "lp-ft"]] + [(f"reinit{k}", 10) for k in range(4)]
for m, n in jobs:
    key = f"{m}_{n}"
    if key in res: continue
    a = [run(m, n, s) for s in (0, 1, 2)]
    res[key] = {"mean": float(np.mean(a)), "runs": a}; print(key, np.round(a, 3), round(time.time() - t0), flush=True)
    json.dump(res, open('/tmp/transfer.json', 'w'), indent=1)
