"""Score incident extraction against the labelled set in eval/messages.jsonl.

Usage (from backend/):
    python eval/score.py                 # heuristic vs majority-class baseline, offline, free
    python eval/score.py --with-llm      # also scores the configured LLM (calls the API, costs money)

Metrics:
    type_acc      fraction with the correct category
    urgent_f1     F1 for urgent (label urgent=true) vs predicted severity >= 8
    people_acc    exact match on people count; a null label must be predicted as "unknown"
"""
import argparse
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from services import ai_service  # noqa: E402

URGENT_THRESHOLD = 8


def load(name: str = "messages.jsonl") -> list[dict]:
    with open(HERE / name, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def predict_majority(rows):
    top = Counter(r["type"] for r in rows).most_common(1)[0][0]
    return lambda _text: {"type": top, "severity": 5, "people_affected": 1, "people_known": False}


def score(rows, predict) -> dict:
    tp = fp = fn = 0
    type_ok = people_ok = errors = 0
    latencies = []
    misses = []
    for r in rows:
        t0 = time.perf_counter()
        p = predict(r["text"])
        latencies.append((time.perf_counter() - t0) * 1000)
        if p["type"] == "error":
            errors += 1
        if p["type"] == r["type"]:
            type_ok += 1
        else:
            misses.append((r["id"], r["type"], p["type"]))
        pred_urgent = p["severity"] >= URGENT_THRESHOLD
        tp += pred_urgent and r["urgent"]
        fp += pred_urgent and not r["urgent"]
        fn += (not pred_urgent) and r["urgent"]
        if r["people"] is None:
            people_ok += not p["people_known"]
        else:
            people_ok += p["people_known"] and p["people_affected"] == r["people"]
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    latencies.sort()
    n = len(rows)
    return {
        "n": n,
        "errors": errors,
        "type_acc": round(type_ok / n, 3),
        "urgent_precision": round(precision, 3),
        "urgent_recall": round(recall, 3),
        "urgent_f1": round(f1, 3),
        "people_acc": round(people_ok / n, 3),
        "p50_ms": round(latencies[n // 2], 2),
        "p95_ms": round(latencies[min(n - 1, int(n * 0.95))], 2),
        "type_misses": misses,
    }


def by_language(rows, predict) -> dict:
    out = {}
    for lang in sorted({r["lang"] for r in rows}):
        subset = [r for r in rows if r["lang"] == lang]
        s = score(subset, predict)
        out[lang] = {"n": s["n"], "type_acc": s["type_acc"], "people_acc": s["people_acc"]}
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--with-llm", action="store_true", help="also call the configured LLM (costs money)")
    ap.add_argument("--json", action="store_true", help="print machine-readable JSON only")
    ap.add_argument("--set", default="messages.jsonl",
                    help="messages.jsonl (dev set, used while tuning) or holdout.jsonl (never tuned on)")
    args = ap.parse_args()

    rows = load(args.set)
    print(f"eval set: {args.set} ({len(rows)} messages)", file=sys.stderr)
    systems = {
        "baseline_majority": predict_majority(rows),
        "heuristic": ai_service.heuristic_extract,
    }
    if args.with_llm:
        from dotenv import load_dotenv
        load_dotenv(HERE.parent / ".env")
        if os.getenv("GEMINI_API_KEY"):
            systems["gemini"] = lambda t: ai_service.gemini_extract(t) or {
                "type": "error", "severity": 0, "people_affected": 0, "people_known": False}
        elif os.getenv("AI_API_KEY"):
            systems["openai"] = lambda t: ai_service.openai_extract(t) or {
                "type": "error", "severity": 0, "people_affected": 0, "people_known": False}
        else:
            print("No GEMINI_API_KEY or AI_API_KEY set; skipping LLM.", file=sys.stderr)

    results = {name: score(rows, fn) for name, fn in systems.items()}
    langs = {name: by_language(rows, fn) for name, fn in systems.items() if name != "baseline_majority"}

    if args.json:
        print(json.dumps({"results": results, "by_language": langs}, ensure_ascii=False, indent=2))
        return

    for name, r in results.items():
        if r["errors"]:
            print(f"WARNING: {name} failed on {r['errors']}/{r['n']} messages (provider error). "
                  "Its scores below are not an accuracy measurement.", file=sys.stderr)

    cols = ["n", "errors", "type_acc", "urgent_precision", "urgent_recall", "urgent_f1", "people_acc", "p50_ms", "p95_ms"]
    print("| system | " + " | ".join(cols) + " |")
    print("|---" * (len(cols) + 1) + "|")
    for name, r in results.items():
        print(f"| {name} | " + " | ".join(str(r[c]) for c in cols) + " |")
    print()
    for name, per in langs.items():
        print(f"{name} by language: " + ", ".join(
            f"{lang} n={v['n']} type={v['type_acc']} people={v['people_acc']}" for lang, v in per.items()))
    print()
    for name, r in results.items():
        if name == "baseline_majority":
            continue
        print(f"{name} type misses (id, expected, got): {r['type_misses']}")


if __name__ == "__main__":
    main()
