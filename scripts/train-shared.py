#!/usr/bin/env python3
"""
Trains Dinpanji's shared starting weights from the public LifeSnaps dataset
(Yfantidou et al., 2022, https://doi.org/10.5281/zenodo.6826682, CC BY 4.0)
and writes them to src/core/predict/sharedWeights.ts (ADR 0036).

The data never ships with the app: only a few dozen numbers do. Each model is
fitted with the same research starting weights as the app uses as its prior
(ADR 0035), and it is checked on people it never saw (grouped cross-validation
by person). A part whose check doesn't beat the research weights alone is
left out, and the app keeps using research for it.

Usage: python3 scripts/train-shared.py <folder with the daily CSV> [--write]
Without --write it prints the report only.

Mapping from LifeSnaps to the app's features (a proxy, documented in ADR 0036):
- a "habit" is reaching your usual step count (at least 80% of your median);
- energy comes from the SEMA answers alert, rested/relaxed (up) and tired (down);
- mood from happy, rested/relaxed (up) and sad, tense/anxious (down);
- sleep need is your own median sleep; HRV is RMSSD and resting heart rate is
  resting_hr, each against your 28-day median as in the app;
- late-night phone use isn't in the data, so its weights stay at research.
"""

import csv
import math
import os
import random
import re
import sys
from collections import defaultdict
from datetime import date, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "core", "predict", "sharedWeights.ts")

SLIP_FEATURES = ["gap", "missedYesterday", "rate7", "rate28", "tinyShare", "shortSleep", "lowEnergy",
                 "lateNight", "strained", "sun", "mon", "tue", "wed", "thu", "fri", "sat"]
SLIP_PRIOR = [0.6, 0.8, -1.5, -1.5, -0.2, 0.4, 0.4, 0.3, 0.3, 0.15, -0.1, 0, 0, 0, 0.05, 0.15]
SLIP_PRIOR_BIAS = 0.8
GUESS_PRIOR = {
    "energy": [0.3, 0, 0.3, 0, 0.4, 0, 0.8, -0.3, -0.2],
    "mood": [0.2, 0, 0.35, 0, 0.6, 0, 0.5, -0.2, -0.15],
}
# Features the data can't speak to keep their research weight.
SLIP_FIXED = {"tinyShare", "lateNight"}
GUESS_FIXED = {8}
PRIOR_PRECISION = 1.0
GUESS_RIDGE = 0.5
HRV_LOW_RATIO = 0.85
HR_HIGH_BPM = 5


def norm(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


def pick(columns, *names):
    by = {norm(c): c for c in columns}
    for n in names:
        if norm(n) in by:
            return by[norm(n)]
    return None


def num(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def find_daily(folder):
    best = None
    for dirpath, _, files in os.walk(folder):
        for f in files:
            if f.endswith(".csv") and "daily" in f.lower() and "sema" in f.lower():
                path = os.path.join(dirpath, f)
                if best is None or ("unprocessed" in f.lower()) < ("unprocessed" in os.path.basename(best).lower()):
                    best = path
    return best


def load(path):
    with open(path, newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    cols = list(rows[0].keys()) if rows else []
    print(f"Read {len(rows)} rows from {os.path.relpath(path)}")
    print("Columns:", ", ".join(cols))
    c = {
        "id": pick(cols, "id", "user_id", "participant"),
        "date": pick(cols, "date", "day"),
        "steps": pick(cols, "steps"),
        "sleep": pick(cols, "minutesAsleep", "minutes_asleep", "sleep_duration"),
        "rmssd": pick(cols, "rmssd"),
        "rhr": pick(cols, "resting_hr", "restingHeartRate"),
        "alert": pick(cols, "ALERT"),
        "happy": pick(cols, "HAPPY"),
        "rested": pick(cols, "RESTED/RELAXED", "RESTED_RELAXED", "RESTED"),
        "sad": pick(cols, "SAD"),
        "tense": pick(cols, "TENSE/ANXIOUS", "TENSE_ANXIOUS", "TENSE"),
        "tired": pick(cols, "TIRED"),
        "neutral": pick(cols, "NEUTRAL"),
    }
    missing = [k for k in ("id", "date", "steps") if not c[k]]
    if missing:
        sys.exit(f"Can't find columns for {missing}; see the column list above.")
    print("Using:", {k: v for k, v in c.items()})
    people = defaultdict(dict)
    for r in rows:
        try:
            d = date.fromisoformat(r[c["date"]][:10])
        except ValueError:
            continue
        rec = people[r[c["id"]]].setdefault(d, {})
        for k in ("steps", "sleep", "rmssd", "rhr", "alert", "happy", "rested", "sad", "tense", "tired", "neutral"):
            v = num(r.get(c[k])) if c[k] else None
            if v is not None:
                rec[k] = v
        if c["sleep"] == pick(cols, "sleep_duration") and "sleep" in rec and rec["sleep"] > 2000:
            rec["sleep"] /= 60000  # milliseconds to minutes
    return people


def median(xs):
    xs = sorted(xs)
    if not xs:
        return None
    m = len(xs) // 2
    return xs[m] if len(xs) % 2 else (xs[m - 1] + xs[m]) / 2


def scale(rec, up, down):
    """A 1 to 5 value from the day's SEMA answers, or None when none were given that day."""
    if not any(rec.get(k, 0) > 0 for k in up + down + ["neutral"]):
        return None
    score = sum(1 for k in up if rec.get(k, 0) > 0) - sum(1 for k in down if rec.get(k, 0) > 0)
    return max(1, min(5, 3 + score))


def baseline(days, d, key):
    vals = [days[d - timedelta(i)][key] for i in range(1, 29) if d - timedelta(i) in days and key in days[d - timedelta(i)]]
    return median(vals) if len(vals) >= 7 else None


def weekday_js(d):
    return (d.weekday() + 1) % 7  # Python Monday=0; the app's Sunday=0


def build(people):
    slip, guess = [], {"energy": [], "mood": []}
    for pid, days in people.items():
        steps = [r["steps"] for r in days.values() if r.get("steps", 0) > 0]
        sleeps = [r["sleep"] for r in days.values() if r.get("sleep", 0) > 0]
        if len(steps) < 21:
            continue
        goal = 0.8 * median(steps)
        need = median(sleeps) if sleeps else 480
        done = {d: r.get("steps", 0) >= goal for d, r in days.items() if r.get("steps", 0) > 0}
        energy = {d: scale(r, ["alert", "rested"], ["tired"]) for d, r in days.items()}
        mood = {d: scale(r, ["happy", "rested"], ["sad", "tense"]) for d, r in days.items()}
        for d in sorted(done):
            rec = days[d]
            prev = d - timedelta(1)
            planned = [d - timedelta(i) for i in range(1, 29) if d - timedelta(i) in done]
            if len(planned) < 3:
                continue
            last7 = [p for p in planned if (d - p).days <= 7]
            rate7 = sum(done[p] for p in last7) / len(last7) if last7 else 0.5
            rate28 = sum(done[p] for p in planned) / len(planned)
            gap = next((i for i in range(1, 29) if done.get(d - timedelta(i))), 28)
            sleep = rec.get("sleep", 0)
            hrv_base, hr_base = baseline(days, d, "rmssd"), baseline(days, d, "rhr")
            ratio = rec["rmssd"] / hrv_base if hrv_base and rec.get("rmssd") else None
            delta = rec["rhr"] - hr_base if hr_base and rec.get("rhr") else None
            strained = (ratio is not None and ratio < HRV_LOW_RATIO) or (delta is not None and delta >= HR_HIGH_BPM)
            w = weekday_js(d)
            x = [math.log1p(gap - 1), 1 if prev in done and not done[prev] else 0, rate7, rate28, 0,
                 1 if 0 < sleep < need - 60 else 0, 1 if (energy.get(prev) or 0) and energy[prev] <= 2 else 0,
                 0, 1 if strained else 0] + [1 if i == w else 0 for i in range(7)]
            slip.append((pid, x, 0 if done[d] else 1))
            kept = done.get(prev)
            for field, values in (("energy", energy), ("mood", mood)):
                y = values.get(d)
                if y is None:
                    continue
                yv = values.get(prev)
                gx = [max(-3, min(2, (sleep - need) / 60)) if sleep > 0 else 0, 0 if sleep > 0 else 1,
                      yv - 3 if yv else 0, 0 if yv else 1,
                      (1 if kept else 0) - 0.5 if kept is not None else 0, 1 if kept is None else 0,
                      max(-1, min(1, math.log(ratio))) if ratio else 0,
                      max(-3, min(3, delta / 5)) if delta is not None else 0, 0]
                guess[field].append((pid, gx, y))
    return slip, guess


def solve(a, b):
    k = len(b)
    a = [row[:] for row in a]
    b = b[:]
    for c in range(k):
        p = max(range(c, k), key=lambda r: abs(a[r][c]))
        a[c], a[p] = a[p], a[c]
        b[c], b[p] = b[p], b[c]
        piv = a[c][c]
        if abs(piv) < 1e-9:
            continue
        a[c] = [v / piv for v in a[c]]
        b[c] /= piv
        for r in range(k):
            if r != c and a[r][c]:
                f = a[r][c]
                a[r] = [v - f * w for v, w in zip(a[r], a[c])]
                b[r] -= f * b[c]
    return b


def sigmoid(z):
    return 1 / (1 + math.exp(-max(-30, min(30, z))))


def fit_slip(rows):
    n = len(SLIP_FEATURES)
    theta = SLIP_PRIOR + [SLIP_PRIOR_BIAS]
    fixed = {SLIP_FEATURES.index(f) for f in SLIP_FIXED}
    for _ in range(30):
        h = [[0.0] * (n + 1) for _ in range(n + 1)]
        g = [0.0] * (n + 1)
        for _, x, y in rows:
            xx = x + [1]
            p = sigmoid(sum(t * v for t, v in zip(theta, xx)))
            for i in range(n + 1):
                if xx[i] == 0:
                    continue
                g[i] += (p - y) * xx[i]
                for j in range(n + 1):
                    h[i][j] += p * (1 - p) * xx[i] * xx[j]
        for j in range(n):
            g[j] += PRIOR_PRECISION * (theta[j] - SLIP_PRIOR[j])
            h[j][j] += PRIOR_PRECISION + (1e6 if j in fixed else 0)
        h[n][n] += 1e-3
        step = solve(h, g)
        theta = [t - s for t, s in zip(theta, step)]
        if max(abs(s) for s in step) < 1e-7:
            break
    return theta[:n], theta[n]


def fit_guess(rows, prior):
    n = len(prior)
    k = n + 1
    a = [[0.0] * k for _ in range(k)]
    b = [0.0] * k
    for _, x, y in rows:
        xx = x + [1]
        for i in range(k):
            b[i] += xx[i] * y
            for j in range(k):
                a[i][j] += xx[i] * xx[j]
    for i in range(n):
        lam = 1e6 if i in GUESS_FIXED else GUESS_RIDGE
        a[i][i] += lam
        b[i] += lam * prior[i]
    s = solve(a, b)
    return s[:n], s[n]


def auc(scores, labels):
    pos = [s for s, l in zip(scores, labels) if l == 1]
    neg = [s for s, l in zip(scores, labels) if l == 0]
    if not pos or not neg:
        return 0.5
    wins = sum((p > q) + 0.5 * (p == q) for p in pos for q in neg)
    return wins / (len(pos) * len(neg))


def folds(rows, k=5):
    ids = sorted({r[0] for r in rows})
    random.Random(7).shuffle(ids)
    for i in range(k):
        test = set(ids[i::k])
        yield [r for r in rows if r[0] not in test], [r for r in rows if r[0] in test]


def check_slip(rows):
    """Grouped cross-validation: AUC of the shared weights against the research weights on unseen people."""
    learned, research = [], []
    for train, test in folds(rows):
        w, b = fit_slip(train)
        for weights, bias, out in ((w, b, learned), (SLIP_PRIOR, SLIP_PRIOR_BIAS, research)):
            out.append(auc([sum(a * v for a, v in zip(weights, x)) + bias for _, x, _ in test], [y for *_, y in test]))
    return sum(learned) / len(learned), sum(research) / len(research)


def check_guess(rows, prior):
    """Mean absolute error on unseen people, each person's own mean as intercept (as the app learns it)."""
    errs = {"shared": 0.0, "research": 0.0}
    count = 0
    for train, test in folds(rows):
        w, _ = fit_guess(train, prior)
        means = defaultdict(list)
        for pid, _, y in test:
            means[pid].append(y)
        for pid, x, y in test:
            m = sum(means[pid]) / len(means[pid])
            for name, weights in (("shared", w), ("research", prior)):
                errs[name] += abs(max(1, min(5, round(m + sum(a * v for a, v in zip(weights, x))))) - y)
            count += 1
    return errs["shared"] / count, errs["research"] / count


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = find_daily(sys.argv[1])
    if not path:
        sys.exit("No daily SEMA CSV found under " + sys.argv[1])
    people = load(path)
    slip, guess = build(people)
    used = {r[0] for r in slip}
    print(f"People with enough days: {len(used)}; slip rows {len(slip)}; "
          f"energy rows {len(guess['energy'])}; mood rows {len(guess['mood'])}")
    out = {}
    if len(used) >= 20 and len(slip) >= 500:
        shared_auc, research_auc = check_slip(slip)
        print(f"Slip AUC on unseen people: shared {shared_auc:.3f}, research {research_auc:.3f}")
        if shared_auc > research_auc:
            w, b = fit_slip(slip)
            out["slip"] = {f: round(v, 3) for f, v in zip(SLIP_FEATURES, w)}
            out["slipBias"] = round(b, 3)
    for field in ("energy", "mood"):
        rows = guess[field]
        if len({r[0] for r in rows}) >= 20 and len(rows) >= 300:
            shared_err, research_err = check_guess(rows, GUESS_PRIOR[field])
            print(f"{field} error on unseen people: shared {shared_err:.3f}, research {research_err:.3f}")
            if shared_err < research_err:
                w, _ = fit_guess(rows, GUESS_PRIOR[field])
                out[field] = [round(v, 3) for v in w]
    print("Kept:", ", ".join(k for k in out if k != "slipBias") or "nothing; the app keeps the research weights")
    if "--write" not in sys.argv:
        return
    lines = [
        "/**",
        " * Weights learned offline from a public dataset of many people (ADR 0036), written by scripts/train-shared.py",
        ' * through the "Train the shared model" workflow. Null until that has run: the models then start from the research',
        " * weights alone. Edit only by rerunning the workflow.",
        " */",
        "import type { SharedWeights } from './shared';",
        "",
    ]
    if out:
        body = [f"  dataset: 'LifeSnaps (Yfantidou et al. 2022, CC BY 4.0)',", f"  people: {len(used)},",
                f"  trained: '{date.today().isoformat()}',"]
        if "slip" in out:
            body.append("  slip: {" + ", ".join(f"{k}: {v:g}" for k, v in out["slip"].items()) + "},")
            body.append(f"  slipBias: {out['slipBias']:g},")
        for field in ("energy", "mood"):
            if field in out:
                body.append(f"  {field}: [{', '.join(f"{v:g}" for v in out[field])}],")
        lines += ["export const SHARED_WEIGHTS: SharedWeights | null = {", *body, "};"]
    else:
        lines.append("export const SHARED_WEIGHTS: SharedWeights | null = null;")
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    print("Wrote", os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main()
