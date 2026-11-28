"""Step 3: train the sketch-recognition model and write it out for the game.

    python tools/recognition/train.py [--epochs 6] [--name sketch-v1] [--bench]

Reads the pictures made by prep.mjs. Trains a small convolutional network on the CPU. Then measures it on the
held-back test drawings (never trained on) for every concept, at 25/50/75/100% complete, and writes:

    src/models/<name>.bin    the weights, as raw little-endian float32, in the order listed in the .json
    src/models/<name>.json   labels, layer shapes, how it was trained, and the measured accuracy per concept
    tools/recognition/data/parity.json   a few test pictures with this script's answers, so the game's own
                                         JavaScript copy of the network can be checked against it

The game does not use PyTorch: src/js/recognition/model.js runs the same arithmetic itself.
"""
import argparse
import json
import os
import time
from datetime import date

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
ROOT = os.path.join(HERE, "..", "..")

parser = argparse.ArgumentParser()
parser.add_argument("--epochs", type=int, default=6)
parser.add_argument("--batch", type=int, default=256)
parser.add_argument("--lr", type=float, default=2e-3)
parser.add_argument("--name", default="sketch-v1")
parser.add_argument("--width", type=int, default=32, help="channels of the first layer; the next two double it")
parser.add_argument("--bench", action="store_true", help="time a few batches and stop")
args = parser.parse_args()

torch.manual_seed(1)
np.random.seed(1)
meta = json.load(open(os.path.join(DATA, "meta.json")))
labels = meta["labels"]
S = meta["size"]
C = len(labels)
W1, W2, W3, HID = args.width, args.width * 2, args.width * 4, 256


class Net(nn.Module):
    """conv-bn-relu-pool x3, then two dense layers. Kept this plain so the JavaScript copy is short."""

    def __init__(self):
        super().__init__()
        self.c1 = nn.Conv2d(1, W1, 3, padding=1)
        self.b1 = nn.BatchNorm2d(W1)
        self.c2 = nn.Conv2d(W1, W2, 3, padding=1)
        self.b2 = nn.BatchNorm2d(W2)
        self.c3 = nn.Conv2d(W2, W3, 3, padding=1)
        self.b3 = nn.BatchNorm2d(W3)
        self.drop = nn.Dropout(0.25)
        self.d1 = nn.Linear(W3 * (S // 8) * (S // 8), HID)
        self.d2 = nn.Linear(HID, C)

    def forward(self, x):
        x = F.max_pool2d(F.relu(self.b1(self.c1(x))), 2)
        x = F.max_pool2d(F.relu(self.b2(self.c2(x))), 2)
        x = F.max_pool2d(F.relu(self.b3(self.c3(x))), 2)
        x = self.drop(torch.flatten(x, 1))
        return self.d2(self.drop(F.relu(self.d1(x))))


def load(split):
    x = np.fromfile(os.path.join(DATA, f"{split}_x.bin"), dtype=np.uint8).reshape(-1, 1, S, S)
    y = np.fromfile(os.path.join(DATA, f"{split}_y.bin"), dtype=np.uint8)
    return torch.from_numpy(x), torch.from_numpy(y).long()


train_x, train_y = load("train")
test_x, test_y = load("test")
print(f"{C} concepts, {len(train_y)} training pictures, {len(test_y)} test pictures, {torch.get_num_threads()} threads")

model = Net()
steps_per_epoch = len(train_y) // args.batch
opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=steps_per_epoch * args.epochs)


def evaluate(x, y, bs=2000):
    model.eval()
    out = []
    with torch.no_grad():
        for i in range(0, len(y), bs):
            out.append(model(x[i : i + bs].float() / 255))
    return torch.cat(out)


if args.bench:
    model.train()
    t = time.time()
    for i in range(30):
        idx = torch.randint(0, len(train_y), (args.batch,))
        loss = F.cross_entropy(model(train_x[idx].float() / 255), train_y[idx])
        opt.zero_grad()
        loss.backward()
        opt.step()
    rate = 30 * args.batch / (time.time() - t)
    print(f"{rate:.0f} pictures/s -> {len(train_y) / rate / 60:.1f} min per epoch")
    raise SystemExit

start = time.time()
for epoch in range(args.epochs):
    model.train()
    perm = torch.randperm(len(train_y))
    seen = correct = 0
    for step in range(steps_per_epoch):
        idx = perm[step * args.batch : (step + 1) * args.batch]
        xb = train_x[idx].float() / 255
        yb = train_y[idx]
        logits = model(xb)
        loss = F.cross_entropy(logits, yb, label_smoothing=0.05)
        opt.zero_grad()
        loss.backward()
        opt.step()
        sched.step()
        seen += len(yb)
        correct += (logits.argmax(1) == yb).sum().item()
        if step % 500 == 0:
            print(f"  epoch {epoch + 1} step {step}/{steps_per_epoch} loss {loss.item():.3f} "
                  f"({(time.time() - start) / 60:.1f} min)", flush=True)
    # quick look at finished test drawings only (every 4th test picture is the 100% one)
    full = slice(len(meta["testFractions"]) - 1, None, len(meta["testFractions"]))
    acc = (evaluate(test_x[full], test_y[full]).argmax(1) == test_y[full]).float().mean().item()
    print(f"epoch {epoch + 1}: train {correct / seen:.3f}, test (finished drawings) {acc:.3f}, "
          f"{(time.time() - start) / 60:.1f} min", flush=True)

torch.save(model.state_dict(), os.path.join(DATA, f"{args.name}.pt"))

# ---- measure on the held-back drawings, per concept and per how-finished ------------------------------------
logits = evaluate(test_x, test_y)
top3 = logits.topk(3, dim=1).indices
hit1 = top3[:, 0] == test_y
hit3 = (top3 == test_y[:, None]).any(1)
fractions = meta["testFractions"]
nf = len(fractions)
overall = {}
for k, f in enumerate(fractions):
    sel = slice(k, None, nf)
    overall[str(int(f * 100))] = {"top1": round(hit1[sel].float().mean().item(), 4),
                                  "top3": round(hit3[sel].float().mean().item(), 4)}
per = {}
for c, name in enumerate(labels):
    mask = test_y == c
    entry = {"tested": int(mask.sum().item() // nf)}
    for k, f in enumerate(fractions):
        m = mask.clone()
        m[torch.arange(len(m)) % nf != k] = False
        entry[f"top1_{int(f * 100)}"] = round(hit1[m].float().mean().item(), 3)
        entry[f"top3_{int(f * 100)}"] = round(hit3[m].float().mean().item(), 3)
    # what finished drawings of this concept get mistaken for most
    full = mask & (torch.arange(len(mask)) % nf == nf - 1) & ~hit1
    wrong = torch.bincount(top3[full, 0], minlength=C)
    entry["confusedWith"] = [labels[i] for i in wrong.topk(3).indices.tolist() if wrong[i] > 0]
    per[name] = entry
print("overall:", overall)

# ---- write the model for the game: fold batch-norm into each convolution, then dump raw float32 -------------
model.eval()


def fold(conv, bn):
    scale = bn.weight / torch.sqrt(bn.running_var + bn.eps)
    return conv.weight * scale[:, None, None, None], (conv.bias - bn.running_mean) * scale + bn.bias


with torch.no_grad():
    tensors = []
    layers = []
    for i, (conv, bn) in enumerate([(model.c1, model.b1), (model.c2, model.b2), (model.c3, model.b3)]):
        w, b = fold(conv, bn)
        tensors += [w, b]
        layers.append({"type": "conv3x3-relu-pool2", "in": w.shape[1], "out": w.shape[0]})
    for dense, act in [(model.d1, "relu"), (model.d2, "softmax")]:
        tensors += [dense.weight, dense.bias]
        layers.append({"type": "dense", "in": dense.weight.shape[1], "out": dense.weight.shape[0], "then": act})
    blob = np.concatenate([t.detach().numpy().astype("<f4").ravel() for t in tensors])

out_dir = os.path.join(ROOT, "src", "models")
os.makedirs(out_dir, exist_ok=True)
blob.tofile(os.path.join(out_dir, f"{args.name}.bin"))
json.dump(
    {
        "name": args.name,
        "trained": date.today().isoformat(),
        "input": {"size": S, "ink": 1, "paper": 0},
        "labels": labels,
        "layers": layers,
        "weights": f"{args.name}.bin",
        "weightsFormat": "float32 little-endian; per layer: weights then biases; conv weights are [out][in][ky][kx], "
                         "dense weights are [out][in]; the first dense layer's inputs are ordered [channel][y][x]",
        "floats": int(blob.size),
        "data": {
            "source": "Quick, Draw! Dataset, Google (https://github.com/googlecreativelab/quickdraw-dataset)",
            "license": "CC BY 4.0",
            "trainDrawingsPerConcept": max(c["train"] for c in meta["counts"].values()),
            "testDrawingsPerConcept": max(c["test"] for c in meta["counts"].values()),
            "note": "Test drawings were never trained on. Accuracy below is measured on them only.",
        },
        "epochs": args.epochs,
        "accuracy": {"overall": overall, "perConcept": per},
    },
    open(os.path.join(out_dir, f"{args.name}.json"), "w"),
    indent=1,
)

# a few test pictures with this script's own probabilities, for checking the JavaScript copy of the network
with torch.no_grad():
    n = 48
    idx = torch.randperm(len(test_y))[:n]
    probs = F.softmax(model(test_x[idx].float() / 255), dim=1)
json.dump(
    {"pictures": test_x[idx].reshape(n, -1).tolist(), "labels": test_y[idx].tolist(),
     "probs": [[round(p, 6) for p in row] for row in probs.tolist()]},
    open(os.path.join(DATA, "parity.json"), "w"),
)
print(f"wrote {args.name}.bin ({blob.size * 4 / 1e6:.2f} MB) and {args.name}.json in {(time.time() - start) / 60:.1f} min")
