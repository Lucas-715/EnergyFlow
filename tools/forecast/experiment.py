"""Previsão de uma hora. As falhas rotuladas existem apenas no teste."""
import json
import math
import random
from pathlib import Path
from statistics import mean, quantiles

WEEK = 168


def generate(seed):
    rng = random.Random(seed)
    labels = set()
    for day in (70, 71, 73, 77, 79, 82):
        hour = day * 24 + rng.randint(9, 20)
        labels.update(range(hour, hour + rng.randint(1, 4)))
    rows = []
    for t in range(12 * WEEK):
        day, hour = divmod(t, 24)
        if hour == 0:
            climate = rng.gauss(28, 2)
        forecast = climate + 4 * math.sin((hour - 8) / 24 * math.tau)
        planned = 8 <= hour < 18 and day % 7 < 5 and rng.random() > .18
        actual = planned and rng.random() > .08
        hot = forecast + rng.gauss(0, 1.2)
        kwh = .12 + (.65 + .095 * max(0, hot - 24)) * actual
        if t in labels:
            kwh += rng.uniform(.55, 1.35)
        rows.append(dict(hour=hour, weekday=day % 7, forecast=forecast,
                         planned=int(planned), energy=max(0, kwh + rng.gauss(0, .09))))
    return rows, sorted(labels)


def features(rows, t):
    row = rows[t]
    return [row[k] for k in ("hour", "weekday", "forecast", "planned")]


def episodes(indices):
    groups = []
    for i in sorted(set(indices)):
        if groups and groups[-1][1] == i:
            groups[-1] = (groups[-1][0], i + 1)
        else:
            groups.append((i, i + 1))
    return groups


def score(labels, predicted):
    actual, detected = episodes(labels), episodes(predicted)
    unmatched = actual.copy()
    for start, end in detected:
        for item in unmatched:
            if max(start, item[0]) < min(end, item[1]):
                unmatched.remove(item)
                break
    return len(actual)-len(unmatched), len(detected), len(actual)


def main():
    from sklearn.ensemble import ExtraTreesRegressor
    rows, labels = generate(42)
    values = [r["energy"] for r in rows]
    x = [features(rows, i) for i in range(len(rows))]
    a, b = 8 * WEEK, 10 * WEEK
    trials = []
    for depth in (4, 8, 12):
        model = ExtraTreesRegressor(n_estimators=100, max_depth=depth, random_state=42)
        model.fit(x[:a], values[:a])
        errors = [v-p for v, p in zip(values[a:b], model.predict(x[a:b]))]
        trials.append((mean(map(abs, errors)), depth, model, errors))
    validation, depth, model, errors = min(trials)
    threshold = quantiles(errors, n=100)[98]
    predict = model.predict(x[b:])
    baseline = values[b-WEEK:-WEEK]
    residuals = [v-p for v, p in zip(values[b:], predict)]
    flagged = [b+i for i, e in enumerate(residuals) if e > threshold]
    tp, found, total = score(labels, flagged)
    report = dict(seed=42, depth=depth, validation=round(validation, 5),
                  threshold=round(threshold, 5), tree=round(mean(map(abs, residuals)), 5),
                  previous=round(mean(abs(v-p) for v, p in zip(values[b:], baseline)), 5),
                  matches=tp, found=found, total=total,
                  precision=round(tp/max(found, 1), 5), recall=round(tp/total, 5),
                  samples=[dict(hour=i, estimate=round(p, 3),
                                previous=round(baseline[i], 3), actual=round(values[b+i], 3))
                           for i, p in enumerate(predict[:24])])
    out = Path(__file__).resolve().parents[2] / "packages/contracts/forecast.json"
    out.write_text(json.dumps(report, indent=2)+"\n", encoding="utf8", newline="\n")
    print({k: v for k, v in report.items() if k != "samples"})


if __name__ == "__main__":
    main()
