"""Proof photo storage on local disk.

Files are checked by magic bytes (not by the client's filename or Content-Type),
size-capped, and saved under a random name, so a user can't upload HTML/SVG/scripts
or choose the path. Served back only through an authenticated endpoint.
On Render the disk is ephemeral: mount a persistent disk at UPLOAD_DIR, or move to object storage.
"""
import os
import secrets
from pathlib import Path

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", Path(__file__).resolve().parent / "uploads"))
MAX_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(5 * 1024 * 1024)))

SIGNATURES = {
    b"\xff\xd8\xff": ("jpg", "image/jpeg"),
    b"\x89PNG\r\n\x1a\n": ("png", "image/png"),
}
MEDIA_TYPES = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}


def detect(head: bytes) -> tuple[str, str] | None:
    for magic, kind in SIGNATURES.items():
        if head.startswith(magic):
            return kind
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp", "image/webp"
    return None


def save(data: bytes) -> str:
    """Validate and store; returns the stored filename. Raises ValueError with a user-safe message."""
    if not data:
        raise ValueError("empty file")
    if len(data) > MAX_BYTES:
        raise ValueError(f"file larger than {MAX_BYTES // (1024 * 1024)} MB")
    kind = detect(data[:16])
    if kind is None:
        raise ValueError("only JPEG, PNG or WebP images are accepted")
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(16)}.{kind[0]}"
    (UPLOAD_DIR / name).write_bytes(data)
    return name


def resolve(name: str) -> tuple[Path, str] | None:
    """Return (path, media_type) for a stored file, or None. Rejects anything that isn't our own name format."""
    stem, _, ext = name.partition(".")
    if len(stem) != 32 or not all(c in "0123456789abcdef" for c in stem) or ext not in MEDIA_TYPES:
        return None
    path = UPLOAD_DIR / name
    return (path, MEDIA_TYPES[ext]) if path.is_file() else None
