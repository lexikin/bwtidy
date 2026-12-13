"""frontend/index.html runs under the gateway's Content-Security-Policy (gateway/headers.py),
which runs no inline script: one in the page would silently do nothing in the built app."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
INDEX = ROOT / "frontend" / "index.html"
SCRIPT = re.compile(r"<script\b([^>]*)>", re.IGNORECASE)
HANDLER = re.compile(r"\son[a-z]+\s*=", re.IGNORECASE)


def test_every_script_of_the_page_is_a_file():
    scripts = SCRIPT.findall(INDEX.read_text())
    assert scripts
    assert all(re.search(r"\bsrc=", attributes) for attributes in scripts), scripts


def test_the_page_has_no_inline_event_handler():
    assert HANDLER.search(INDEX.read_text()) is None


def test_the_color_mode_script_the_page_names_exists():
    assert '<script src="/color-mode.js"></script>' in INDEX.read_text()
    assert (ROOT / "frontend" / "public" / "color-mode.js").is_file()
