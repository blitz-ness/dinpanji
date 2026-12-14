#!/usr/bin/env python3
"""
Trains the shared starting weights for Dinpanji's burnout forecast (ADR 0047)
from the public LifeSnaps dataset (Yfantidou et al., 2022,
https://doi.org/10.5281/zenodo.6826682, CC BY 4.0) and writes them to
src/core/balance/sharedWeights.ts.

The forecast's strain level is a sum of each input's z-score against the
person's own last 28 days, carried from day to day (src/core/balance/model.ts).
LifeSnaps has no work data and no burnout scale, so only the recovery inputs
are trained here, against how tired people said they felt that day:

- sleep is minutes asleep, restingHr is resting_hr, hrv is RMSSD, and move is
  steps (z-scores make the unit drop out);
- the daily "how drained?" stand-in is TIRED and TENSE/ANXIOUS (up) against
  ALERT and RESTED/RELAXED (down), z-scored within each person;
- mood and energy come from the same answers as the label, so they keep their
  research weights, as do all the work inputs.

Each weight is pulled toward its research value, and the result is checked on
people it never saw (five folds grouped by person). If it doesn't beat the
research weights there, nothing is written and the app keeps research.

Usage: python3 scripts/train-balance.py <folder with the daily CSV> [--write]
"""

import importlib.util
import math
import os
import random
import sys
from datetime import timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "core", "balance", "sharedWeights.ts")

spec = importlib.util.spec_from_file_location("train_shared", os.path.join(ROOT, "scripts", "train-shared.py"))
shared = importlib.util.module_from_spec(spec)
spec.loader.exec_module(shared)

# Must match src/core/balance/model.ts.
BASELINE_DAYS = 28
MIN_BASELINE = 7
Z_LIMIT = 3
CARRY = 0.84
PUSH = 0.35
PRIOR = {"sleep": -0.35, "restingHr": 0.1, "hrv": -0.1, "move": -0.15}
SOURCE = {"sleep": "sleep", "restingHr": "rhr", "hrv": "rmssd", "move": "steps"}
FEATURES = list(PRIOR)
RIDGE = 20.0
MAX_WEIGHT = 2.0


def median(xs):
    s = sorted(xs)
    n = len(s)
    return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2


def baseline(values):
    if len(values) < MIN_BASELINE:
        return None
    m = median(values)
    mad = median([abs(v - m) for v in values]) * 1.4826
    return m, max(mad, max(abs(m) * 0.1, 1))


def tiredness(rec):
    up = [rec[k] for k in ("tired", "tense") if k in rec]
    down = [rec[k] for k in ("alert", "rested") if k in rec]
    if not up and not down:
        return None
    return sum(up) - sum(down)


def rows_for(person):
    """Carried z-score sums and the person-standardised tiredness, one row per labelled day."""
    days = sorted(person)
    if len(days) < BASELINE_DAYS:
        return []
    labels = {d: tiredness(person[d]) for d in days}
    known = [v for v in labels.values() if v is not None]
    if len(known) < 10:
        return []
    mean = sum(known) / len(known)
    sd = math.sqrt(sum((v - mean) ** 2 for v in known) / len(known))
    if sd == 0:
        return []
    carried = {f: 0.0 for f in FEATURES}
    out = []
    d = days[0]
    while d <= days[-1]:
        for f in FEATURES:
            window = [person[x][SOURCE[f]] for x in (d - timedelta(days=i) for i in range(1, BASELINE_DAYS + 1))
                      if x in person and person[x].get(SOURCE[f], 0) > 0]
            base = baseline(window)
            value = person.get(d, {}).get(SOURCE[f], 0)
            z = 0.0
            if base and value > 0:
                z = max(-Z_LIMIT, min(Z_LIMIT, (value - base[0]) / base[1]))
            carried[f] = CARRY * carried[f] + PUSH * z
        label = labels.get(d)
        if label is not None:
            out.append(([carried[f] for f in FEATURES], (label - mean) / sd))
        d += timedelta(days=1)
    return out


def fit(rows):
    """Ridge regression pulled toward the research weights, with no intercept (labels are centred per person)."""
    n = len(FEATURES)
    a = [[RIDGE if i == j else 0.0 for j in range(n)] for i in range(n)]
    b = [RIDGE * PRIOR[f] for f in FEATURES]
    for x, y in rows:
        for i in range(n):
            b[i] += x[i] * y
            for j in range(n):
                a[i][j] += x[i] * x[j]
    w = shared.solve(a, b)
    return {f: max(-MAX_WEIGHT, min(MAX_WEIGHT, w[i])) for i, f in enumerate(FEATURES)}


def mse(rows, weights, scale=1.0):
    if not rows:
        return float("nan")
    return sum((y - scale * sum(weights[f] * x[i] for i, f in enumerate(FEATURES))) ** 2 for x, y in rows) / len(rows)


def best_scale(rows, weights):
    """The one factor that best fits the research weights to the data, so the comparison is fair to them."""
    num = sum(y * sum(weights[f] * x[i] for i, f in enumerate(FEATURES)) for x, y in rows)
    den = sum(sum(weights[f] * x[i] for i, f in enumerate(FEATURES)) ** 2 for x, y in rows)
    return num / den if den > 0 else 1.0


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = shared.find_daily(sys.argv[1])
    if not path:
        sys.exit("No daily SEMA CSV found.")
    people = shared.load(path)
    by_person = {pid: rows_for(days) for pid, days in people.items()}
    by_person = {pid: r for pid, r in by_person.items() if r}
    all_rows = [row for r in by_person.values() for row in r]
    print(f"{len(by_person)} people and {len(all_rows)} labelled days have enough data.")
    if len(by_person) < 10:
        sys.exit("Too few people to train on.")

    ids = sorted(by_person)
    random.Random(7).shuffle(ids)
    k = 5
    shared_err, research_err, zero_err, tested = 0.0, 0.0, 0.0, 0
    for fold in range(k):
        test_ids = set(ids[fold::k])
        train = [row for pid in ids if pid not in test_ids for row in by_person[pid]]
        test = [row for pid in test_ids for row in by_person[pid]]
        w = fit(train)
        shared_err += mse(test, w) * len(test)
        research_err += mse(test, PRIOR, best_scale(train, PRIOR)) * len(test)
        zero_err += sum(y * y for _, y in test)
        tested += len(test)
    shared_err /= tested
    research_err /= tested
    zero_err /= tested
    print(f"On people the model never saw, mean squared error (tiredness in each person's own SDs):")
    print(f"  shared weights {shared_err:.4f}, research weights (best scale) {research_err:.4f}, no model {zero_err:.4f}")

    weights = fit(all_rows)
    print("Trained weights:", {f: round(v, 3) for f, v in weights.items()})
    print("Research weights:", PRIOR)
    better = shared_err < research_err and shared_err < zero_err
    print("Ships:" if better else "Does not beat research; the app keeps research weights.", "yes" if better else "")

    if "--write" in sys.argv:
        body = "null"
        if better:
            pairs = ", ".join(f"{f}: {weights[f]:.4f}" for f in FEATURES)
            body = (f"{{ weights: {{ {pairs} }}, people: {len(by_person)}, days: {len(all_rows)}, "
                    f"error: {shared_err:.4f}, researchError: {research_err:.4f} }}")
        with open(OUT, "w", encoding="utf-8") as fh:
            fh.write("/**\n * Shared starting weights for the burnout forecast's recovery inputs, trained by\n"
                     " * scripts/train-balance.py on the public LifeSnaps dataset (CC BY 4.0); see ADR 0047.\n"
                     " * Generated: don't edit by hand. null means the research weights are used.\n */\n")
            fh.write("export const SHARED_BALANCE: {\n  weights: Record<string, number>;\n  people: number;\n  days: number;\n"
                     "  error: number;\n  researchError: number;\n} | null = " + body + ";\n")
        print("Wrote", os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main()
