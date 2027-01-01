"""Eventos v1. O relógio recebe segundos reais e só libera minutos completos."""
import json
import math
import os
import random
import sys
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen

START = datetime(2027, 1, 4, 3, tzinfo=timezone.utc)
WEEK = 7 * 1440


@dataclass
class Clock:
    minute: int = 0
    speed: int = 0
    remainder: float = 0

    def advance(self, seconds):
        whole, self.remainder = divmod(self.remainder + seconds * self.speed, 60)
        self.minute = min(WEEK, self.minute + int(whole))
        return self.minute


def week(run, seed=42, scenario="fixed", minutes=WEEK, fault=False):
    rng = random.Random(seed)
    heat = dict.fromkeys("ABC", 26.)
    rows, retry = [], []
    for t in range(min(minutes, WEEK)):
        day, m = divmod(t, 1440)
        stamp = (START + timedelta(minutes=t)).strftime("%Y-%m-%dT%H:%M:%SZ")
        for i, room in enumerate("ABC"):
            if room == "C" and day == 1 and 1020 <= m < 1030:
                continue
            if fault and room == "A" and day == 1 and 990 <= m < 1000:
                continue
            on = 960 <= m < (1200 if room == "B" and day == 1 else 1080)
            watts = (900 if room == "C" else 1500) if on else 0
            ambient = 27 + 3 * math.cos((m - 870) * math.pi / 720)
            humidity = 56 + i
            if scenario == "realistic":
                cycle = (m + i * 7) % 30 < 21
                watts = (rng.randint(1280, 1560) if cycle else 75) if on else 0
                ambient += rng.uniform(-0.6, 0.6)
                humidity += rng.uniform(-3, 3)
            heat[room] += (ambient - heat[room]) * 0.026 - watts / 9000
            event = dict(schema_version=1, run_id=run, device_id=room,
                         event_id=f"{run}:{room}:{stamp}", recorded_at=stamp,
                         interval_s=60, power_avg_w=watts,
                         temperature_c=round(heat[room], 2),
                         humidity_pct=round(humidity, 2))
            rows.append(event)
            if room == "B" and day == 1 and 1080 <= m < 1100:
                retry.append(event)
    # Atrasa cinco eventos de B, mantendo o conteúdo original.
    for t in range(2410, 2420, 2):
        p = 3 * t + 1
        if p + 3 < len(rows):
            rows.insert(p + 3, rows.pop(p))
    yield from rows
    yield from retry


def send(url, rows):
    for offset in range(0, len(rows), 1000):
        payload = json.dumps(rows[offset:offset+1000]).encode()
        headers = {"Content-Type": "application/json",
                   "Authorization": "Bearer " + os.environ["INGEST_TOKEN"]}
        with urlopen(Request(url + "/readings/batch", payload, headers), timeout=90) as res:
            result = json.load(res)
            if result["invalid"] or result["conflicts"]:
                raise ValueError("Lote rejeitado")


if __name__ == "__main__":
    url, run, seed, scenario, start, stop, fault = sys.argv[1:]
    events = week(run, int(seed), scenario, int(stop), fault == "true")
    floor = (START + timedelta(minutes=int(start))).strftime("%Y-%m-%dT%H:%M:%SZ")
    send(url, [r for r in events if r["recorded_at"] >= floor])
