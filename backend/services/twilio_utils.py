import base64
import hashlib
import hmac
import html
from urllib.parse import urlsplit, urlunsplit


def url_variants(url: str) -> list[str]:
    """Trailing-slash and no-query variants. Proxies and tunnels sometimes rewrite these."""
    normalized = (url or "").strip()
    if not normalized:
        return []
    variants = [normalized, normalized[:-1] if normalized.endswith("/") else normalized + "/"]
    parsed = urlsplit(normalized)
    if parsed.query:
        no_query = urlunsplit((parsed.scheme, parsed.netloc, parsed.path, "", ""))
        variants += [no_query, no_query[:-1] if no_query.endswith("/") else no_query + "/"]
    return list(dict.fromkeys(variants))


def compute_signature(auth_token: str, url: str, form: dict) -> str:
    data = url + "".join(f"{k}{form[k]}" for k in sorted(form))
    digest = hmac.new(auth_token.encode("utf-8"), data.encode("utf-8"), hashlib.sha1).digest()
    return base64.b64encode(digest).decode("utf-8")


def verify_signature(auth_token: str, urls: list[str], form: dict, signature: str | None) -> bool:
    if not auth_token or not signature:
        return False
    return any(hmac.compare_digest(compute_signature(auth_token, u, form), signature) for u in urls)


def normalize_phone(raw: str) -> str:
    value = (raw or "").strip()
    if value.startswith("whatsapp:"):
        value = value.split("whatsapp:", 1)[1]
    digits = "".join(ch for ch in value if ch.isdigit())
    return f"+{digits}" if digits else ""


def twiml_message(text: str) -> str:
    safe = html.escape(text or "", quote=True)
    return f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{safe}</Message></Response>'
