import sys, json; sys.path.insert(0, __import__('os').path.dirname(__file__)); from cnn import *
X, Y = load('/tmp/trA_tag.bin'); Xt, Yt = load('/tmp/teA.bin'); Xr, Yr = load('/tmp/teA_tagrand.bin'); Xg, Yg = load('/tmp/teA_tag.bin')
P = init(0, 8); train(P, X, Y, 3, Xte=Xg, Yte=Yg)
r = {"tagged_test": float(accuracy(P, Xg, Yg)), "clean_test": float(accuracy(P, Xt, Yt)), "shuffled_tags": float(accuracy(P, Xr, Yr))}
print(r); json.dump(r, open('/tmp/tag_results.json', 'w')); save(P, '/tmp/netTag.json')
