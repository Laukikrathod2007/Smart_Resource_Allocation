# Extraction eval

| File | Messages | Role |
|---|---|---|
| `messages.jsonl` | 60 | Dev set. Used to tune the keyword heuristic. Scores on it are optimistic. |
| `holdout.jsonl` | 25 | Held-out set. Written before tuning, never used to pick keywords. |
| `holdout2.jsonl` | not yet | Written and labelled by a second person (see below). This becomes the main score. |

`python eval/score.py [--set holdout.jsonl] [--with-llm]`

## Getting independent labels (task 4)
The person must not be the author and must not see the existing sets.
1. Send them `LABELING_GUIDE.md`, `blind_holdout.csv` (holdout texts with labels blank) and `new_messages_template.csv`.
2. When they send the files back:
   ```
   python eval/labels.py agree holdout.jsonl friend_blind_holdout.csv     # how clear are the labels?
   python eval/labels.py import friend_new_messages.csv holdout2.jsonl    # validates and converts
   python eval/score.py --set holdout2.jsonl                              # heuristic vs baseline on unseen wording
   python eval/score.py --set holdout2.jsonl --with-llm                   # Gemini, once quota is back
   ```
3. Report the agreement, in particular kappa for `type` and `urgent`, together with the holdout2 scores. If kappa is below about 0.6 on a field, scores on that field mostly reflect disagreement over the labels. Fix the guide and the labels before you trust them.

`import` refuses to write anything if a row is malformed, duplicated, or reuses text from an existing set. It ignores extra columns such as `note`.
Don't tune the heuristic on `holdout2.jsonl`. Add a `holdout2` floor test after the first score is recorded.

## Rules
1. Never add a keyword because a holdout message needs it. `holdout.jsonl` exists to measure how the heuristic does on wording it has never seen.
2. If you look at holdout misses to decide what to change, the holdout is spent. Write a new one before the next round.
3. Both sets were written and labelled by one person (the author). A set written and labelled by someone else would be a stronger test.

## History
- 2026-11-27: relabelled dev #4 ("Family of 5 lost their house ... needs shelter tonight") to people=5, urgent=no, to match the written guide. Added a "family of N" parser rule, because the rule is in the guide and not taken from the holdout. Dev scores now: type 0.967, urgent F1 0.848, people 0.683.
- 2026-11-27: holdout written. Heuristic v1 scored 0.28 category accuracy (baseline 0.24).
- 2026-11-27: heuristic v2 added weighted scoring and vocabulary from dev-set misses. Dev went from 0.733 to 0.967. Holdout went from 0.28 to 0.40.
  - A first draft of v2 scored 0.92 on the holdout, but it included about 35 words that appear only in the holdout. That draft was leaked, so the words were removed and 0.40 is the honest number.
  - The holdout has now been seen. Write `holdout2.jsonl` before tuning again.
