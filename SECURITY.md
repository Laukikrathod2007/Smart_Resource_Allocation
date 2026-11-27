# Security and risks

## Controls in place (each has a test in `backend/tests/test_api.py`)
| Threat | Mitigation | Test |
|---|---|---|
| Default or weak JWT secret | Startup fails unless `JWT_SECRET` is 32+ chars and not a placeholder | `config.py` (raises on import) |
| Default admin password | Old default rejected; nothing prefilled or printed in the UI | `bootstrap()` in `main.py` |
| Anyone self-registers and reads data | Self-registration off by default | `test_self_registration_disabled` |
| Viewer reads volunteer locations | `/volunteers`, `/tasks` coordinator-only | `test_viewer_cannot_see_volunteer_locations` |
| Privilege escalation | Only admins create operators/admins | `test_operator_cannot_create_admin` |
| Forged WhatsApp webhook | Twilio HMAC-SHA1 check; unverified fallback off by default | `test_whatsapp_rejects_bad_signature` |
| Leaked chatbot secret | No longer in the frontend bundle; endpoint disabled when unset | `test_chatbot_requires_secret` |
| Brute force and spam | Per-IP rate limit on login, register, chatbot, webhook | `test_login_rate_limited` |
| Phone numbers exposed | Keyed HMAC-SHA256 hash, not plaintext | `test_phone_is_not_stored_in_plaintext` |
| Stored XSS via proof URL | Only `http(s)` URLs or our own `/uploads/` paths accepted | `test_proof_rejects_non_http_url` |
| Malicious upload (HTML/SVG/script renamed `.png`) | Type checked from magic bytes, not the filename; random server-side name; 5 MB cap; served with `nosniff`; coordinator-only | `test_upload_rejects_html_disguised_as_png`, `test_upload_size_limit`, `test_upload_requires_operator` |
| Path traversal on file fetch | Only names matching the server's own 32-hex format are served | `test_upload_path_traversal_blocked` |
| Someone spoofs a volunteer's YES/NO | Webhook requires a valid Twilio signature; replies are matched by a keyed hash of the sender number; unknown numbers are treated as new reports | `test_unknown_sender_reply_is_treated_as_report`, `test_whatsapp_rejects_bad_signature` |
| Volunteer phone exposed | Stored only because we must send to it; never returned by the API (`has_whatsapp` only); never logged | `test_whatsapp_number_never_returned` |
| Webhook used to make the server fetch arbitrary URLs (SSRF) | Proof media fetched only from Twilio's own hosts over https | `test_media_from_other_hosts_is_not_fetched` |
| Log injection via request ID | Client `X-Request-ID` accepted only if alphanumeric and 64 chars or fewer | `test_request_id_returned_and_sanitized` |
| Double-booking race | Unique partial index on open tasks | `test_volunteer_never_double_booked` |
| CORS abuse | Allow-list from `CORS_ORIGINS`, no credentials | `main.py` middleware |

## Open risks
| Risk | Likelihood | Impact | Mitigation | Evidence |
|---|---|---|---|---|
| JWT in `localStorage` readable by any XSS | Low (React escapes output, no `dangerouslySetInnerHTML`) | High | Move to httpOnly cookie plus CSRF token | `App.jsx` |
| No token revocation; 30 min lifetime | Medium | Medium | Short expiry; add a token version column on the user | `security.py` |
| Rate limiter is per process | Medium if scaled out | Medium | Redis-backed limiter before multiple workers | `ratelimit.py` docstring |
| Prompt injection in report text | Medium | Low | LLM output is clamped to fixed categories and ranges; it never triggers actions | `_normalize_llm` |
| Free-text descriptions may contain personal data | High | Medium | Retention policy and deletion endpoint not built yet | none |
| Pre-1.1 databases hold plaintext phones | Certain on old local DB | Medium | `scripts/pseudonymize_reporters.py` | `RUNBOOK.md` |

## Reporting
Email the maintainer. Don't open a public issue for a vulnerability.
