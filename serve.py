#!/usr/bin/env python3
"""Local dev server that disables browser caching entirely.

python3 -m http.server sends no Cache-Control headers, so browsers apply
their own "heuristic caching" and can keep serving an old copy of a page or
stylesheet for a long time — even across a plain reload — which makes CSS/JS
edits look like they "aren't showing up" during local development. This is
the same server, with one addition: every response tells the browser not to
cache it at all, so every reload is guaranteed to fetch the current files.

Usage (same port/workflow as before):
    python3 serve.py
    # or: python3 serve.py 8000
Then open http://localhost:8000/index.html — a normal reload is now enough,
no hard-refresh needed.
"""
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    http.server.test(HandlerClass=NoCacheHandler, port=port)
