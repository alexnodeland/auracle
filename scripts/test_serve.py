#!/usr/bin/env python3
"""apps/web/serve.py answers a burst of connections whole (make dev-check).

The app asks for its modules at once, and the browser suites boot it two at
a time on a loaded machine. With the standard library's listen queue of 5, a
burst this size loses connections on macOS (603 of 720 on an M3 Max), and each
one is a page that never starts. Linux makes a caller wait and try again
instead, so there the burst passes on a short queue, only slower: the queue's
own length is asserted too, which fails on either.
"""

import importlib.util
import socket
import threading
import unittest
from pathlib import Path

SERVE = Path(__file__).resolve().parent.parent / "apps" / "web" / "serve.py"
BURST = 60
ROUNDS = 4


def load():
    spec = importlib.util.spec_from_file_location("serve", SERVE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Burst(unittest.TestCase):
    def test_the_queue_holds_a_whole_burst(self):
        self.assertGreaterEqual(load().Server.request_queue_size, BURST)

    def test_every_connection_of_a_burst_is_answered(self):
        serve = load()

        class Quiet(serve.NoCacheHandler):
            def do_GET(self):
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"ok")

            def log_message(self, *args):
                pass

        server = serve.Server(("127.0.0.1", 0), Quiet)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        lost = []

        def ask(gate):
            gate.wait()
            try:
                with socket.create_connection(server.server_address, 5) as c:
                    c.sendall(b"GET / HTTP/1.0\r\n\r\n")
                    answer = b""
                    while part := c.recv(4096):
                        answer += part
                if not answer.endswith(b"ok"):
                    lost.append("cut short")
            except OSError as e:
                lost.append(type(e).__name__)

        for _ in range(ROUNDS):
            gate = threading.Event()
            askers = [threading.Thread(target=ask, args=(gate,)) for _ in range(BURST)]
            for t in askers:
                t.start()
            gate.set()
            for t in askers:
                t.join()
        self.assertEqual(lost, [], f"{len(lost)} of {BURST * ROUNDS} connections lost")


if __name__ == "__main__":
    unittest.main()
