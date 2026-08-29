#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
INDEX="${1:-$ROOT/dist/renderer/index.html}"
[[ -f "$INDEX" ]] || { echo "Missing renderer index: $INDEX" >&2; exit 1; }

python3 - "$INDEX" <<'PY'
from pathlib import Path
import re
import sys

html = Path(sys.argv[1]).read_text()
opening = '<script type="application/jarvis-renderer">'
closing = "</script>"
start = html.find(opening)
end = html.rfind(closing)
if start < 0 or end <= start or html.count(closing) != 1:
    raise SystemExit("Expected exactly one inert renderer payload")
markup = html[:start] + html[end + len(closing):]
body = html[start + len(opening):end]
if re.search(r"<script\b", markup, re.IGNORECASE):
    raise SystemExit("Unexpected additional renderer script")
if re.search(r"<(script|link)\b[^>]*\bcrossorigin\b", markup, re.IGNORECASE):
    raise SystemExit("Renderer index must not request CORS for local file resources")
if not body.strip():
    raise SystemExit("Missing renderer payload")
if "import.meta" in body:
    raise SystemExit("Renderer payload must not contain import.meta")
print("Verified WKWebView-compatible renderer bundle")
PY
