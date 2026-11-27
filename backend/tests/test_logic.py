from types import SimpleNamespace

from logic.matching import calculate_match_score, find_best_volunteers
from logic.scoring import calculate_priority
from services.ai_service import heuristic_extract, parse_people


def vol(id, skills, lat=19.076, lon=72.8777, rel=0.9, available=True):
    return SimpleNamespace(id=id, skills=skills, latitude=lat, longitude=lon,
                           reliability_score=rel, is_available=available)


INCIDENT = SimpleNamespace(type="medical", latitude=19.076, longitude=72.8777)


# --- people parsing: the old regex read "ward 5" as 5 people and invented random counts ---

def test_ward_number_is_not_people():
    assert parse_people("food needed near ward 5") == (1, False)


def test_people_count_parsed():
    assert parse_people("food support for 20 people near ward 5") == (20, True)


def test_families_converted_to_people():
    assert parse_people("12 families need shelter") == (48, True)


def test_family_of_n_is_exact():
    assert parse_people("family of 5 lost their house") == (5, True)


def test_hindi_people_word():
    assert parse_people("50 log ko khana chahiye") == (50, True)


def test_no_count_is_deterministic():
    results = {heuristic_extract("water tanker needed")["people_affected"] for _ in range(20)}
    assert results == {1}


# --- classification ---

def test_hinglish_water():
    out = heuristic_extract("paani nahi hai, turant madad chahiye")
    assert out["type"] == "water" and out["severity"] == 9


def test_devanagari_food():
    assert heuristic_extract("यहाँ खाना चाहिए")["type"] == "food"


def test_word_boundary_avoids_false_match():
    # "home" used to map to shelter; "homework" must not.
    assert heuristic_extract("kids need homework help")["type"] == "general"


# --- priority ---

def test_priority_in_range_and_monotonic():
    low = calculate_priority(3, 10)
    high = calculate_priority(9, 10)
    bigger = calculate_priority(9, 1000)
    assert 1 <= low < high < bigger <= 100


def test_unknown_people_is_neutral():
    assert calculate_priority(5, 1, people_known=False) == calculate_priority(5, 10)


def test_existing_help_lowers_priority():
    assert calculate_priority(8, 100, existing_help=2) < calculate_priority(8, 100)


# --- matching ---

def test_skill_match_beats_closer_unskilled():
    skilled_far = vol(1, "medical", lat=19.16)  # about 9 km away
    unskilled_near = vol(2, "construction")
    ranked = find_best_volunteers(INCIDENT, [unskilled_near, skilled_far])
    assert ranked[0]["volunteer"].id == 1


def test_far_volunteer_excluded():
    assert find_best_volunteers(INCIDENT, [vol(1, "medical", lat=20.5)]) == []


def test_unavailable_excluded():
    assert find_best_volunteers(INCIDENT, [vol(1, "medical", available=False)]) == []


def test_related_skill_scores_partial():
    exact = calculate_match_score(vol(1, "medical"), INCIDENT)
    related = calculate_match_score(vol(2, "first aid"), INCIDENT)
    none = calculate_match_score(vol(3, "construction"), INCIDENT)
    assert exact > related > none


# --- eval regression floors: fail CI if accuracy drops below the recorded numbers ---

def _eval(set_name):
    import importlib.util
    from pathlib import Path
    from services.ai_service import heuristic_extract
    spec = importlib.util.spec_from_file_location("score", Path(__file__).resolve().parents[1] / "eval" / "score.py")
    score = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(score)
    return score.score(score.load(set_name), heuristic_extract)


def test_dev_accuracy_floor():
    r = _eval("messages.jsonl")
    assert r["type_acc"] >= 0.95 and r["people_acc"] >= 0.65


def test_holdout_accuracy_floor():
    r = _eval("holdout.jsonl")
    assert r["type_acc"] >= 0.40 and r["urgent_precision"] >= 0.99


def test_weighted_scoring_resolves_conflicts():
    # "flooded" (rescue, weight 1) must not beat "water ... drinking" (water, weight 2+2).
    assert heuristic_extract("flooded street, no drinking water")["type"] == "water"
    # Strong rescue signal wins over a passing water word.
    assert heuristic_extract("people trapped in flood water, need rescue")["type"] == "rescue"
