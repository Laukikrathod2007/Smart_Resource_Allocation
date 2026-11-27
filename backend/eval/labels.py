"""Tools for getting labels from a second person.

  python eval/labels.py export holdout.jsonl blind_holdout.csv   # texts only, labels blank, for blind re-labelling
  python eval/labels.py import friend.csv holdout2.jsonl         # validate a filled CSV and convert it to an eval set
  python eval/labels.py agree holdout.jsonl friend_holdout.csv   # agreement between two labellers on the same messages

CSV files use UTF-8 with BOM so Excel and Google Sheets show Devanagari correctly.
Relative paths are looked up in backend/eval/ when they don't exist in the current directory.
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
TYPES = ("food", "water", "medical", "shelter", "rescue", "general")
LANGS = ("en", "hinglish", "hi", "mr", "other")
FIELDS = ["id", "lang", "text", "type", "urgent", "people"]
EXISTING_SETS = ("messages.jsonl", "holdout.jsonl")
TRUE = {"yes", "y", "true", "1"}
FALSE = {"no", "n", "false", "0"}


class LabelError(ValueError):
    pass


def resolve(path: str) -> Path:
    p = Path(path)
    if not p.is_absolute() and not p.exists() and (HERE / p).exists():
        return HERE / p
    return p


def out_path(path: str) -> Path:
    p = Path(path)
    return p if p.is_absolute() or p.parent != Path(".") else HERE / p


def load_any(path) -> list[dict]:
    p = resolve(str(path))
    if p.suffix == ".jsonl":
        with p.open(encoding="utf-8") as f:
            return [json.loads(line) for line in f if line.strip()]
    with p.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def norm_text(text: str) -> str:
    """Normalise for duplicate detection: case, whitespace and common punctuation."""
    return re.sub(r"[\s.,!?;:'\"()\-]+", " ", str(text).lower()).strip()


def parse_row(raw: dict, line: int) -> dict:
    """Validate one labelled row from CSV (strings) or JSONL (typed). Raises LabelError listing every problem."""
    errs = []
    text = str(raw.get("text") or "").strip()
    if len(text) < 5:
        errs.append("text shorter than 5 characters")

    lang = str(raw.get("lang") or "").strip().lower() or "other"
    if lang not in LANGS:
        errs.append(f"lang '{lang}' must be one of {', '.join(LANGS)}")

    kind = str(raw.get("type") or "").strip().lower()
    if kind not in TYPES:
        errs.append(f"type '{kind}' must be one of {', '.join(TYPES)}")

    u = raw.get("urgent")
    if isinstance(u, bool):
        urgent = u
    else:
        s = str(u if u is not None else "").strip().lower()
        urgent = True if s in TRUE else False if s in FALSE else None
        if urgent is None:
            errs.append(f"urgent '{u}' must be yes or no")

    p = raw.get("people")
    people = None
    if p is not None and str(p).strip() != "":
        try:
            people = int(str(p).strip())
            if people < 1:
                errs.append("people must be 1 or more, or blank when the message doesn't say")
        except ValueError:
            errs.append(f"people '{p}' must be a whole number or blank")

    rid = raw.get("id")
    try:
        rid = int(str(rid).strip()) if rid is not None and str(rid).strip() != "" else None
    except ValueError:
        errs.append(f"id '{rid}' must be a whole number or blank")
        rid = None

    if errs:
        raise LabelError(f"row {line}: " + "; ".join(errs))
    return {"id": rid, "lang": lang, "text": text, "type": kind, "urgent": urgent, "people": people}


def cmd_export(src: str, dest: str, force: bool) -> int:
    rows = load_any(src)
    target = out_path(dest)
    if target.exists() and not force:
        print(f"{target} exists; pass --force to overwrite", file=sys.stderr)
        return 1
    with target.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in rows:
            w.writerow({"id": r["id"], "lang": r.get("lang", ""), "text": r["text"], "type": "", "urgent": "", "people": ""})
    print(f"wrote {len(rows)} unlabelled messages to {target}")
    return 0


def cmd_import(src: str, dest: str, start_id: int, force: bool) -> int:
    src_path = resolve(src)
    rows = load_any(src_path)
    first_line = 2 if src_path.suffix != ".jsonl" else 1  # CSV line 1 is the header

    existing = {}
    for name in EXISTING_SETS:
        if (HERE / name).exists():
            for r in load_any(HERE / name):
                existing[norm_text(r["text"])] = name

    out, errors, seen, ids = [], [], set(), set()
    next_id = start_id
    for i, raw in enumerate(rows, start=first_line):
        if not any(str(v or "").strip() for v in raw.values()):
            continue  # blank spreadsheet row
        try:
            r = parse_row(raw, i)
        except LabelError as exc:
            errors.append(str(exc))
            continue
        key = norm_text(r["text"])
        if key in existing:
            errors.append(f"row {i}: same text already in {existing[key]}; reusing it would leak into the eval")
            continue
        if key in seen:
            errors.append(f"row {i}: duplicate of an earlier row")
            continue
        seen.add(key)
        if r["id"] is None:
            r["id"] = next_id
        if r["id"] in ids:
            errors.append(f"row {i}: id {r['id']} used twice")
            continue
        ids.add(r["id"])
        next_id = max(next_id, r["id"]) + 1
        out.append(r)

    if errors:
        print(f"{len(errors)} problem(s); nothing written:", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
        return 1

    target = out_path(dest)
    if target.exists() and not force:
        print(f"{target} exists; pass --force to overwrite", file=sys.stderr)
        return 1
    with target.open("w", encoding="utf-8") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(out)} messages to {target}")
    print("by language:", dict(Counter(r["lang"] for r in out)))
    print("by type:", dict(Counter(r["type"] for r in out)))
    print("urgent:", sum(r["urgent"] for r in out), "| people stated:", sum(r["people"] is not None for r in out))
    return 0


def cohen_kappa(a: list, b: list) -> tuple[float, float]:
    """Returns (kappa, observed agreement). Kappa corrects agreement for chance."""
    n = len(a)
    if n == 0:
        return 0.0, 0.0
    observed = sum(x == y for x, y in zip(a, b)) / n
    ca, cb = Counter(a), Counter(b)
    expected = sum((ca[c] / n) * (cb[c] / n) for c in set(a) | set(b))
    if expected == 1.0:
        return 1.0, observed
    return (observed - expected) / (1 - expected), observed


def agreement(rows_a: list[dict], rows_b: list[dict]) -> dict:
    a = {r["id"]: r for r in rows_a}
    b = {r["id"]: r for r in rows_b}
    common = sorted(set(a) & set(b))
    fields = {}
    for field in ("type", "urgent", "people"):
        xs, ys = [a[i][field] for i in common], [b[i][field] for i in common]
        k, obs = cohen_kappa(xs, ys)
        fields[field] = {"kappa": round(k, 3), "agreement": round(obs, 3)}
    disagreements = [
        {"id": i, "text": a[i]["text"], **{f: (a[i][f], b[i][f]) for f in ("type", "urgent", "people") if a[i][f] != b[i][f]}}
        for i in common
        if any(a[i][f] != b[i][f] for f in ("type", "urgent", "people"))
    ]
    return {"n": len(common), "only_in_a": sorted(set(a) - set(b)), "only_in_b": sorted(set(b) - set(a)),
            "fields": fields, "disagreements": disagreements}


def cmd_agree(path_a: str, path_b: str) -> int:
    try:
        rows_a = [parse_row(r, i) for i, r in enumerate(load_any(path_a), start=1)]
        rows_b = [parse_row(r, i) for i, r in enumerate(load_any(path_b), start=2)]
    except LabelError as exc:
        print(f"invalid labels: {exc}", file=sys.stderr)
        return 1
    res = agreement(rows_a, rows_b)
    if res["only_in_a"] or res["only_in_b"]:
        print(f"ids only in A: {res['only_in_a']} | only in B: {res['only_in_b']}")
    print(f"messages compared: {res['n']}")
    for field, v in res["fields"].items():
        print(f"  {field:7} agreement={v['agreement']:.3f}  kappa={v['kappa']:.3f}")
    print("Kappa of 0.8 or more is strong agreement. Below about 0.6, read the disagreements: "
          "the guide or some labels are ambiguous, and scores on that field are less trustworthy.")
    if res["disagreements"]:
        print(f"\n{len(res['disagreements'])} disagreement(s) (A, B):")
        for d in res["disagreements"]:
            diff = ", ".join(f"{f}={d[f][0]!r}/{d[f][1]!r}" for f in ("type", "urgent", "people") if f in d)
            print(f"  #{d['id']}: {diff} | {d['text']}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("export", help="write texts with blank labels to a CSV")
    e.add_argument("src")
    e.add_argument("dest")
    e.add_argument("--force", action="store_true")
    i = sub.add_parser("import", help="validate a labelled CSV and write a JSONL eval set")
    i.add_argument("src")
    i.add_argument("dest")
    i.add_argument("--start-id", type=int, default=1000)
    i.add_argument("--force", action="store_true")
    a = sub.add_parser("agree", help="inter-annotator agreement on the same message ids")
    a.add_argument("a")
    a.add_argument("b")
    args = ap.parse_args(argv)
    if args.cmd == "export":
        return cmd_export(args.src, args.dest, args.force)
    if args.cmd == "import":
        return cmd_import(args.src, args.dest, args.start_id, args.force)
    return cmd_agree(args.a, args.b)


if __name__ == "__main__":
    sys.exit(main())
