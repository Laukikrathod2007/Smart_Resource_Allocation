"""Compute p50/p95/p99 per endpoint from the access log lines written by main.request_log.

Usage: python scripts/latency_from_logs.py app.log
       (on Render: copy logs from the dashboard into a file first)
"""
import re
import sys
from collections import defaultdict

LINE = re.compile(r"method=(\S+) path=(\S+) status=(\d+) ms=([\d.]+)")
# Collapse numeric IDs so /tasks/12/proof and /tasks/13/proof group together.
ID = re.compile(r"/\d+(?=/|$)")


def pct(sorted_vals, p):
    return sorted_vals[min(len(sorted_vals) - 1, int(len(sorted_vals) * p))]


groups = defaultdict(list)
errors = defaultdict(int)
with open(sys.argv[1] if len(sys.argv) > 1 else "app.log", encoding="utf-8", errors="replace") as f:
    for line in f:
        m = LINE.search(line)
        if not m:
            continue
        method, path, status, ms = m.groups()
        key = f"{method} {ID.sub('/{id}', path)}"
        groups[key].append(float(ms))
        if int(status) >= 500:
            errors[key] += 1

print(f"{'endpoint':40} {'n':>6} {'p50':>8} {'p95':>8} {'p99':>8} {'5xx':>5}")
for key in sorted(groups, key=lambda k: -len(groups[k])):
    v = sorted(groups[key])
    print(f"{key:40} {len(v):6} {pct(v, .5):8.1f} {pct(v, .95):8.1f} {pct(v, .99):8.1f} {errors[key]:5}")
