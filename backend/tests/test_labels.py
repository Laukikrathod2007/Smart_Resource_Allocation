import csv
import importlib.util
import json
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parents[1] / "eval"
spec = importlib.util.spec_from_file_location("labels", EVAL / "labels.py")
labels = importlib.util.module_from_spec(spec)
spec.loader.exec_module(labels)


def write_csv(path, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


def test_parse_row_accepts_spreadsheet_strings():
    r = labels.parse_row({"id": "", "lang": "HI", "text": "पानी नहीं है", "type": " Water ", "urgent": "Yes", "people": ""}, 2)
    assert r == {"id": None, "lang": "hi", "text": "पानी नहीं है", "type": "water", "urgent": True, "people": None}


def test_parse_row_reports_every_problem():
    with pytest.raises(labels.LabelError) as exc:
        labels.parse_row({"text": "hi", "type": "fire", "urgent": "maybe", "people": "-3"}, 7)
    msg = str(exc.value)
    assert "row 7" in msg and "type 'fire'" in msg and "urgent 'maybe'" in msg and "people must be 1" in msg


def test_import_assigns_ids_and_writes_jsonl(tmp_path):
    src = tmp_path / "friend.csv"
    write_csv(src, [
        {"id": "", "lang": "en", "text": "Grandpa fell and hit his head, bleeding", "type": "medical", "urgent": "yes", "people": "1", "note": "x"},
        {"id": "", "lang": "hinglish", "text": "Gali mein bijli nahi hai do din se", "type": "general", "urgent": "no", "people": "", "note": ""},
        {"id": "", "lang": "", "text": "", "type": "", "urgent": "", "people": "", "note": ""},  # blank sheet row
    ])
    dest = tmp_path / "out.jsonl"
    assert labels.cmd_import(str(src), str(dest), 1000, False) == 0
    rows = [json.loads(line) for line in dest.read_text(encoding="utf-8").splitlines()]
    assert [r["id"] for r in rows] == [1000, 1001]
    assert rows[1]["people"] is None and "note" not in rows[0]


def test_import_rejects_text_already_in_eval_sets(tmp_path, capsys):
    existing = json.loads((EVAL / "holdout.jsonl").read_text(encoding="utf-8").splitlines()[0])["text"]
    src = tmp_path / "leak.csv"
    write_csv(src, [{"id": "", "lang": "en", "text": existing.upper() + "!!", "type": "water", "urgent": "no", "people": ""}])
    dest = tmp_path / "out.jsonl"
    assert labels.cmd_import(str(src), str(dest), 1000, False) == 1
    assert not dest.exists()
    assert "already in holdout.jsonl" in capsys.readouterr().err


def test_import_rejects_internal_duplicates_and_bad_rows(tmp_path, capsys):
    src = tmp_path / "bad.csv"
    write_csv(src, [
        {"id": "", "lang": "en", "text": "No ration left for 3 families", "type": "food", "urgent": "no", "people": "12"},
        {"id": "", "lang": "en", "text": "no ration left for 3 families.", "type": "food", "urgent": "no", "people": "12"},
        {"id": "", "lang": "en", "text": "Tree fell on the road", "type": "roads", "urgent": "no", "people": ""},
    ])
    assert labels.cmd_import(str(src), str(tmp_path / "o.jsonl"), 1000, False) == 1
    err = capsys.readouterr().err
    assert "duplicate of an earlier row" in err and "type 'roads'" in err


def test_export_hides_labels(tmp_path):
    dest = tmp_path / "blind.csv"
    assert labels.cmd_export(str(EVAL / "holdout.jsonl"), str(dest), False) == 0
    with dest.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 25
    assert all(r["type"] == r["urgent"] == r["people"] == "" for r in rows)
    assert rows[0]["text"]


def test_kappa_values():
    assert labels.cohen_kappa(["a", "b", "a", "b"], ["a", "b", "a", "b"]) == (1.0, 1.0)
    k, obs = labels.cohen_kappa(["a", "a", "b", "b"], ["a", "b", "a", "b"])
    assert obs == 0.5 and abs(k) < 1e-9  # agreement no better than chance


def test_agreement_lists_disagreements():
    a = [{"id": 1, "text": "x", "type": "food", "urgent": False, "people": 4},
         {"id": 2, "text": "y", "type": "water", "urgent": True, "people": None}]
    b = [{"id": 1, "text": "x", "type": "food", "urgent": False, "people": 4},
         {"id": 2, "text": "y", "type": "medical", "urgent": True, "people": None}]
    res = labels.agreement(a, b)
    assert res["n"] == 2 and res["fields"]["urgent"]["agreement"] == 1.0
    assert res["disagreements"] == [{"id": 2, "text": "y", "type": ("water", "medical")}]


def test_existing_eval_sets_pass_validation():
    for name in ("messages.jsonl", "holdout.jsonl"):
        for i, raw in enumerate(labels.load_any(EVAL / name), start=1):
            labels.parse_row(raw, i)
