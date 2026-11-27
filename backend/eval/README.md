# Extraction eval

| File | Messages | Role |
|---|---|---|
| `messages.jsonl` | 60 | Dev set. Used to tune the keyword heuristic. Scores on it are optimistic. |
| `holdout.jsonl` | 25 | Held-out set. Written before tuning, never used to pick keywords. |

`python eval/score.py [--set holdout.jsonl] [--with-llm]`

## Rules
1. Never add a keyword because a holdout message needs it. `holdout.jsonl` exists to measure how the heuristic does on wording it has never seen.
2. If you look at holdout misses to decide what to change, the holdout is spent. Write a new one before the next round.
3. Both sets were written and labelled by one person (the author). A set written and labelled by someone else would be a stronger test.

## History
- 2026-11-27: holdout written. Heuristic v1 scored 0.28 category accuracy (baseline 0.24).
- 2026-11-27: heuristic v2 added weighted scoring and vocabulary from dev-set misses. Dev went from 0.733 to 0.967. Holdout went from 0.28 to 0.40.
  - A first draft of v2 scored 0.92 on the holdout, but it included about 35 words that appear only in the holdout. That draft was leaked, so the words were removed and 0.40 is the honest number.
  - The holdout has now been seen. Write `holdout2.jsonl` before tuning again.
