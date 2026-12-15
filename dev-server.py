#!/usr/bin/env python3
"""
dev-server.py: local development server for The Portal.

    python3 dev-server.py            # serves on port 8000
    python3 dev-server.py 8080       # or another port

Serves this folder to your computer and to devices on the same Wi-Fi, and
prints the addresses to open. It differs from `python3 -m http.server` in
one way: it tells browsers not to cache anything, so the tablet always
loads your latest edits. (Safari caches JS modules aggressively.)

Static files only. The calendar proxy (functions/) arrives in Phase 3;
test that with `npx wrangler pages dev .` instead.
Stop the server with Ctrl+C.
"""

import http.server
import os
import socket
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = os.path.dirname(os.path.abspath(__file__))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def lan_ip():
    """Best guess at this computer's address on the local network."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))   # no packet is sent; this just picks a route
            return s.getsockname()[0]
    except OSError:
        return None


if __name__ == "__main__":
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), NoCacheHandler)
    ip = lan_ip()
    print("\n  The Portal is running.\n")
    print(f"  On this computer:  http://localhost:{PORT}")
    if ip:
        print(f"  On the tablet:     http://{ip}:{PORT}   (same Wi-Fi)")
    print("\n  Press Ctrl+C to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped.")
