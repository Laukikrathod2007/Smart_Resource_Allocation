"""Turn free text into a structured incident.

Order: Gemini (if AI_PROVIDER=gemini and key set) -> OpenAI-compatible (if AI_API_KEY set) -> keyword heuristic.
Every path returns the same keys plus `source`. Nothing here invents numbers: when the
text does not state how many people are affected, `people_affected` is 1 and
`people_known` is False so the UI and priority score can treat it as unknown.
"""
import json
import logging
import os
import re
import threading
import time
import urllib.error
import urllib.request

log = logging.getLogger("smartresource.ai")

CATEGORIES = ("food", "water", "medical", "shelter", "rescue", "general")

# Each keyword adds its weight to its category; the highest total wins, ties go to the
# earlier category in CATEGORY_ORDER. Weight 2 = strong signal, 1 = supporting word.
# Vocabulary was extended using misses on the dev set (eval/messages.jsonl) only;
# eval/holdout.jsonl is never used for tuning.
KEYWORDS = {
    "rescue": {
        2: ["rescue", "trapped", "stuck", "drowning", "buried", "landslide",
            "fire brigade", "fasa", "fase", "phase", "फंसे", "बाढ़"],
        1: ["flood", "flooded", "boat", "collapsed", "fire", "canal", "nikalna", "inside"],
    },
    "medical": {
        2: ["medical", "medicine", "hospital", "injury", "injured", "sick", "doctor", "fever", "bleeding",
            "ambulance", "insulin", "anti-venom", "snake bite", "not breathing",
            "behosh", "patient", "dengue", "dawai", "dawa", "bimar", "बीमार", "दवा", "अस्पताल"],
        1: ["coughing", "breathing", "pregnant", "accident", "collapsed"],
    },
    "water": {
        2: ["water", "drinking", "tanker", "hand pump", "pipeline", "sewage", "drought",
            "pani", "paani", "पानी"],
        1: ["leak", "pump"],
    },
    "food": {
        2: ["food", "hunger", "hungry", "ration", "meal", "meals", "groceries", "rice", "dal", "milk",
            "formula", "eaten", "khana", "khaana", "bhookhe", "jevan", "anna",
            "खाना", "राशन"],
        1: ["kitchen", "cooked"],
    },
    "shelter": {
        2: ["shelter", "homeless", "roof", "tent", "tents", "tarpaulin", "blankets", "blanket",
            "बेघर", "chhat"],
        1: ["house", "houses", "huts", "ghar", "घर", "sleeping outside", "damaged buildings", "rehne"],
    },
}
CATEGORY_ORDER = ["rescue", "medical", "water", "food", "shelter"]

URGENT_WORDS = ["urgent", "emergency", "critical", "immediately", "asap", "dying", "bleeding", "trapped",
                "not breathing", "drowning", "turant", "jaldi", "lavkar", "तुरंत", "जल्दी"]
MODERATE_WORDS = ["soon", "moderate", "today", "needed"]
MINOR_WORDS = ["minor", "small", "whenever", "not urgent"]

# A number only counts as "people affected" when followed by a people word.
PEOPLE_PATTERN = re.compile(
    r"(\d{1,6})\s*(?:\+\s*)?(people|persons|person|families|family|households|kids|children|students|"
    r"residents|villagers|workers|log|logon|lok|parivar|लोग|परिवार)\b",
    re.IGNORECASE,
)
FAMILY_WORDS = {"families", "family", "households", "parivar", "परिवार"}
PEOPLE_PER_FAMILY = 4
MAX_PEOPLE = 100000


class CircuitBreaker:
    """Skip a provider for `cooldown` seconds after a quota, server or timeout error.

    Without this, a quota outage (HTTP 429) costs every request a full API round trip or
    timeout before the heuristic runs. Bad model output (JSON errors) does not trip it.
    """

    def __init__(self, cooldown: float = 60.0):
        self.cooldown = cooldown
        self._open_until: dict[str, float] = {}
        self._lock = threading.Lock()

    def is_open(self, name: str) -> bool:
        with self._lock:
            return time.monotonic() < self._open_until.get(name, 0.0)

    def trip(self, name: str) -> None:
        with self._lock:
            self._open_until[name] = time.monotonic() + self.cooldown

    def reset(self) -> None:
        with self._lock:
            self._open_until.clear()


breaker = CircuitBreaker(float(os.getenv("AI_BREAKER_COOLDOWN_SECONDS", "60")))


def _trips_breaker(exc: Exception) -> bool:
    if isinstance(exc, urllib.error.HTTPError):
        return exc.code == 429 or exc.code >= 500
    return isinstance(exc, (urllib.error.URLError, TimeoutError))


def _record_failure(provider: str, exc: Exception) -> None:
    detail = f"HTTP {exc.code}" if isinstance(exc, urllib.error.HTTPError) else type(exc).__name__
    if _trips_breaker(exc):
        breaker.trip(provider)
        log.warning("%s extraction failed (%s); skipping it for %ss", provider, detail, int(breaker.cooldown))
    else:
        log.warning("%s extraction failed (%s)", provider, detail)


def _timeout() -> float:
    # Twilio waits about 15 s for a webhook reply. Two providers at 6 s each stay under that.
    try:
        return float(os.getenv("AI_TIMEOUT_SECONDS", "6"))
    except ValueError:
        return 6.0


def _contains(text: str, word: str) -> bool:
    if word.isascii():
        return re.search(rf"\b{re.escape(word)}\b", text) is not None
    return word in text


FAMILY_OF_PATTERN = re.compile(r"\bfamily of (\d{1,3})\b", re.IGNORECASE)


def parse_people(text: str) -> tuple[int, bool]:
    # "family of 5" states the size directly, so it wins over the x4 family rule.
    sized = FAMILY_OF_PATTERN.search(text)
    if sized:
        return max(1, int(sized.group(1))), True
    match = PEOPLE_PATTERN.search(text)
    if not match:
        return 1, False
    count = int(match.group(1))
    if match.group(2).lower() in FAMILY_WORDS:
        count *= PEOPLE_PER_FAMILY
    return max(1, min(MAX_PEOPLE, count)), True


def heuristic_extract(input_text: str) -> dict:
    text = input_text.lower()

    scores = {
        cat: sum(weight for weight, words in KEYWORDS[cat].items() for w in words if _contains(text, w))
        for cat in CATEGORY_ORDER
    }
    best = max(CATEGORY_ORDER, key=lambda c: (scores[c], -CATEGORY_ORDER.index(c)))
    incident_type = best if scores[best] > 0 else "general"

    severity = 5
    if any(_contains(text, w) for w in URGENT_WORDS):
        severity = 9
    elif any(_contains(text, w) for w in MINOR_WORDS):
        severity = 3
    elif any(_contains(text, w) for w in MODERATE_WORDS):
        severity = 6

    people, known = parse_people(text)
    return {
        "type": incident_type,
        "severity": severity,
        "people_affected": people,
        "people_known": known,
        "description": input_text,
        "source": "heuristic",
    }


PROMPT = (
    "Extract structured community-need data from the message. Return only JSON with keys: "
    "type (one of food|water|medical|shelter|rescue|general), severity (integer 1-10), "
    "people_affected (integer, or null if the message does not say), description (short English summary). "
    "The message may be English, Hindi, Marathi or Hinglish."
)


def _normalize_llm(parsed: dict, input_text: str, source: str) -> dict:
    incident_type = str(parsed.get("type", "general")).lower().strip()
    if incident_type not in CATEGORIES:
        incident_type = "general"
    severity = int(max(1, min(10, int(parsed.get("severity", 5)))))
    raw_people = parsed.get("people_affected")
    known = isinstance(raw_people, (int, float)) and raw_people > 0
    people = int(max(1, min(MAX_PEOPLE, raw_people))) if known else 1
    description = str(parsed.get("description") or input_text)[:2000]
    return {
        "type": incident_type,
        "severity": severity,
        "people_affected": people,
        "people_known": known,
        "description": description,
        "source": source,
    }


def _post_json(url: str, payload: dict, headers: dict, timeout: float) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", **headers},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def _strip_fences(content: str) -> str:
    return content.strip().replace("```json", "").replace("```", "").strip()


def gemini_extract(input_text: str, timeout: float | None = None):
    timeout = timeout or _timeout()
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or breaker.is_open("gemini"):
        return None
    endpoint = os.getenv(
        "GEMINI_API_URL",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
    )
    payload = {
        "contents": [{"parts": [{"text": f"{PROMPT}\nMessage: {input_text}"}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
    }
    try:
        body = _post_json(endpoint, payload, {"X-goog-api-key": api_key}, timeout)
        content = body["candidates"][0]["content"]["parts"][0]["text"]
        return _normalize_llm(json.loads(_strip_fences(content)), input_text, "gemini")
    except (urllib.error.URLError, TimeoutError, KeyError, IndexError, ValueError, TypeError) as exc:
        _record_failure("gemini", exc)
        return None


def openai_extract(input_text: str, timeout: float | None = None):
    timeout = timeout or _timeout()
    api_key = os.getenv("AI_API_KEY")
    if not api_key or breaker.is_open("openai"):
        return None
    api_base = os.getenv("AI_API_BASE_URL", "https://api.openai.com/v1")
    payload = {
        "model": os.getenv("AI_MODEL", "gpt-4o-mini"),
        "messages": [{"role": "system", "content": PROMPT}, {"role": "user", "content": input_text}],
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
    }
    try:
        body = _post_json(f"{api_base.rstrip('/')}/chat/completions", payload,
                          {"Authorization": f"Bearer {api_key}"}, timeout)
        content = body["choices"][0]["message"]["content"]
        return _normalize_llm(json.loads(_strip_fences(content)), input_text, "llm")
    except (urllib.error.URLError, TimeoutError, KeyError, IndexError, ValueError, TypeError) as exc:
        _record_failure("openai", exc)
        return None


def extract_incident_data(input_text: str) -> dict:
    started = time.perf_counter()
    result = None
    if os.getenv("AI_PROVIDER", "").lower().strip() == "gemini":
        result = gemini_extract(input_text)
    if result is None:
        result = openai_extract(input_text)
    if result is None:
        result = heuristic_extract(input_text)
    result["extract_ms"] = round((time.perf_counter() - started) * 1000, 1)
    return result
