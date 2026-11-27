"""Outbound WhatsApp messages to volunteers.

NOTIFY_MODE=log (default): messages are recorded in memory and logged, nothing is sent and nothing costs money.
NOTIFY_MODE=twilio: sent via the Twilio Messages API. Needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and
TWILIO_WHATSAPP_FROM. Twilio only delivers free-form WhatsApp text inside the 24-hour window after the
volunteer last messaged your number; outside it you need an approved template (see RUNBOOK.md).

Sending never raises: a failed send is logged and returned as False so a request is never broken by it.
The phone number is never logged.
"""
import base64
import logging
import urllib.error
import urllib.parse
import urllib.request
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone

from config import settings

log = logging.getLogger("smartresource.notify")


@dataclass
class Outbox:
    """Last messages 'sent' in log mode. Used by tests and the local demo."""
    items: deque = field(default_factory=lambda: deque(maxlen=200))

    def add(self, volunteer_id: int, body: str) -> None:
        self.items.append({"volunteer_id": volunteer_id, "body": body, "at": datetime.now(timezone.utc).isoformat()})

    def for_volunteer(self, volunteer_id: int) -> list[str]:
        return [m["body"] for m in self.items if m["volunteer_id"] == volunteer_id]

    def clear(self) -> None:
        self.items.clear()


outbox = Outbox()


def _send_twilio(to_number: str, body: str) -> bool:
    sid, token, sender = settings.twilio_account_sid, settings.twilio_auth_token, settings.twilio_whatsapp_from
    if not (sid and token and sender):
        log.warning("NOTIFY_MODE=twilio but TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM missing")
        return False
    data = urllib.parse.urlencode({"From": sender, "To": f"whatsapp:{to_number}", "Body": body}).encode()
    auth = base64.b64encode(f"{sid}:{token}".encode()).decode()
    req = urllib.request.Request(
        f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(sid)}/Messages.json",
        data=data,
        headers={"Authorization": f"Basic {auth}", "Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return 200 <= resp.status < 300
    except urllib.error.HTTPError as exc:
        log.warning("twilio send failed: HTTP %s", exc.code)
    except (urllib.error.URLError, TimeoutError) as exc:
        log.warning("twilio send failed: %s", type(exc).__name__)
    return False


def send_to_volunteer(volunteer, body: str) -> bool:
    if not getattr(volunteer, "whatsapp", None):
        return False
    if settings.notify_mode == "twilio":
        ok = _send_twilio(volunteer.whatsapp, body)
    else:
        outbox.add(volunteer.id, body)
        ok = True
    log.info("notify volunteer=%s mode=%s ok=%s chars=%s", volunteer.id, settings.notify_mode, ok, len(body))
    return ok
