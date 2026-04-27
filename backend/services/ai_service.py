import json
import os
import random
import re
import urllib.error
import urllib.request


def _fallback_extract(input_text: str):
    text = input_text.lower()

    incident_type = "general"
    if "food" in text or "hunger" in text:
        incident_type = "food"
    elif "water" in text or "leak" in text or "drought" in text:
        incident_type = "water"
    elif "medical" in text or "hospital" in text or "injury" in text or "sick" in text:
        incident_type = "medical"
    elif "shelter" in text or "home" in text or "house" in text:
        incident_type = "shelter"

    severity = 5
    if "urgent" in text or "emergency" in text or "critical" in text:
        severity = 9
    elif "soon" in text or "moderate" in text:
        severity = 6
    elif "minor" in text or "small" in text:
        severity = 3

    people_affected = random.randint(10, 50)
    match = re.search(r"(\d+)\s*(people|families|persons|citizens)?", text)
    if match:
        people_affected = max(1, min(100000, int(match.group(1))))

    return {
        "type": incident_type,
        "severity": int(max(1, min(10, severity))),
        "people_affected": people_affected,
        "description": input_text,
        "source": "heuristic",
    }


def _llm_extract(input_text: str):
    api_key = os.getenv("AI_API_KEY")
    api_base = os.getenv("AI_API_BASE_URL", "https://api.openai.com/v1")
    model = os.getenv("AI_MODEL", "gpt-4o-mini")
    if not api_key:
        return None

    system_prompt = (
        "Extract structured disaster incident data as strict JSON with keys: "
        "type (food|water|medical|shelter|general), severity (1-10 int), "
        "people_affected (int >=0), description (string). No markdown."
    )
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": input_text},
        ],
        "temperature": 0.2,
    }

    req = urllib.request.Request(
        f"{api_base.rstrip('/')}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            body = json.loads(response.read().decode("utf-8"))
            content = body["choices"][0]["message"]["content"].strip()
            parsed = json.loads(content)
            return {
                "type": parsed.get("type", "general"),
                "severity": int(max(1, min(10, int(parsed.get("severity", 5))))),
                "people_affected": int(max(0, parsed.get("people_affected", 1))),
                "description": parsed.get("description", input_text),
                "source": "llm",
            }
    except (urllib.error.URLError, TimeoutError, KeyError, ValueError, json.JSONDecodeError):
        return None


def _gemini_extract(input_text: str):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None

    endpoint = os.getenv(
        "GEMINI_API_URL",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
    )
    prompt = (
        "Extract structured disaster incident data and return only compact JSON with keys: "
        "type (food|water|medical|shelter|general), severity (1-10 integer), "
        "people_affected (integer >=0), description (string). "
        f"Input: {input_text}"
    )
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ]
    }
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-goog-api-key": api_key,
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            body = json.loads(response.read().decode("utf-8"))
            content = (
                body["candidates"][0]["content"]["parts"][0]["text"]
                .strip()
                .replace("```json", "")
                .replace("```", "")
                .strip()
            )
            parsed = json.loads(content)
            return {
                "type": parsed.get("type", "general"),
                "severity": int(max(1, min(10, int(parsed.get("severity", 5))))),
                "people_affected": int(max(0, parsed.get("people_affected", 1))),
                "description": parsed.get("description", input_text),
                "source": "gemini",
            }
    except (urllib.error.URLError, TimeoutError, KeyError, ValueError, json.JSONDecodeError):
        return None


def extract_incident_data(input_text: str, image_provided: bool = False):
    provider = os.getenv("AI_PROVIDER", "").lower().strip()
    if provider == "gemini":
        gemini = _gemini_extract(input_text)
        if gemini:
            return gemini

    llm = _llm_extract(input_text)
    if llm:
        return llm
    return _fallback_extract(input_text)
