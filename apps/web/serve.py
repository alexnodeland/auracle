#!/usr/bin/env python3
"""Static server for the Auracle web app with caching disabled.

Module workers and wasm imports are NOT reliably refreshed by a browser
hard-refresh when the server sends no cache headers (the heuristic cache
keeps worker.js / pkg/*), which desyncs the UI from the engine protocol.
`Cache-Control: no-store` makes every reload pick up the current build.

Usage: python3 serve.py [port] [directory]   (default 8642, and this one)
"""

import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    """The app imports its modules side by side, a few dozen requests at once.
    Python's own listen queue holds 5 connections, and on a busy machine the
    rest were reset: one module lost, and the app never started ("Failed to
    fetch dynamically imported module", the boot veil up for good)."""

    request_queue_size = 128


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8642
    os.chdir(sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.abspath(__file__)))
    with Server(("", port), NoCacheHandler) as httpd:
        print(f"serving Auracle on http://localhost:{port} (no-store)")
        httpd.serve_forever()
