import argparse
import json
import mimetypes
import os
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from engine.search_engine import SearchEngine

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")

# Build search engine index once at startup
ENGINE = SearchEngine(os.path.join(BASE_DIR, "dataset", "docs"))

STATIC_FILES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/styles.css": "styles.css",
    "/app.js": "app.js",
}


class SearchRequestHandler(BaseHTTPRequestHandler):
    """Serves the static web interface and JSON API endpoints."""

    def log_message(self, format_str, *args):
        # Keep console output crisp and readable
        pass

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_static(self, filename):
        filepath = os.path.join(STATIC_DIR, filename)
        if not os.path.isfile(filepath):
            self._send_json({"error": "File not found"}, status=404)
            return

        if filename.endswith(".js"):
            content_type = "application/javascript; charset=utf-8"
        elif filename.endswith(".css"):
            content_type = "text/css; charset=utf-8"
        elif filename.endswith(".html"):
            content_type = "text/html; charset=utf-8"
        else:
            content_type, _ = mimetypes.guess_type(filepath)
            if content_type is None:
                content_type = "application/octet-stream"

        with open(filepath, "rb") as handle:
            data = handle.read()

        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    @staticmethod
    def _first_param(params, key, default=""):
        values = params.get(key)
        return values[0] if values else default

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        params = parse_qs(parsed.query)

        if path in STATIC_FILES:
            self._send_static(STATIC_FILES[path])
            return

        if path == "/api/stats":
            self._send_json(ENGINE.get_stats())
            return

        if path == "/api/search":
            query = self._first_param(params, "q", "")
            limit_raw = self._first_param(params, "limit", "10")
            try:
                limit = max(1, min(30, int(limit_raw)))
            except ValueError:
                limit = 10
            self._send_json(ENGINE.search(query, top_k=limit))
            return

        if path == "/api/autocomplete":
            prefix = self._first_param(params, "q", "")
            limit_raw = self._first_param(params, "limit", "8")
            try:
                limit = max(1, min(20, int(limit_raw)))
            except ValueError:
                limit = 8
            self._send_json(ENGINE.autocomplete(prefix, limit=limit))
            return

        if path == "/api/autocorrect":
            word = self._first_param(params, "q", "")
            self._send_json(ENGINE.autocorrect_word(word, limit=5))
            return

        if path == "/api/documents":
            self._send_json({"documents": ENGINE.list_documents()})
            return

        if path == "/api/document":
            id_raw = self._first_param(params, "id", "")
            try:
                doc_id = int(id_raw)
            except ValueError:
                self._send_json({"error": "Invalid document id"}, status=400)
                return
            doc = ENGINE.get_document(doc_id)
            if doc is None:
                self._send_json({"error": "Document not found"}, status=404)
                return
            self._send_json(doc)
            return

        if path == "/api/inspect/term":
            term = self._first_param(params, "term", "")
            self._send_json(ENGINE.inspect_term(term))
            return

        if path == "/api/inspect/trie":
            prefix = self._first_param(params, "prefix", "")
            self._send_json(ENGINE.inspect_trie(prefix))
            return

        if path == "/api/inspect/edit-distance":
            source = self._first_param(params, "a", "")
            target = self._first_param(params, "b", "")
            self._send_json(ENGINE.inspect_edit_distance(source, target))
            return

        if path == "/api/tests":
            self._send_json(ENGINE.run_standard_tests())
            return

        self._send_json({"error": "Not found"}, status=404)


def main():
    parser = argparse.ArgumentParser(
        description="Run the SiftLab DSA Search Engine GUI."
    )
    parser.add_argument(
        "--host",
        default=os.environ.get("HOST", "127.0.0.1"),
        help="Host address to bind",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.environ.get("PORT", "8000")),
        help="Port number to bind",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Do not automatically open the browser",
    )
    args = parser.parse_args()

    stats = ENGINE.get_stats()
    server = ThreadingHTTPServer((args.host, args.port), SearchRequestHandler)
    url = f"http://{args.host}:{args.port}"

    print("=" * 56)
    print("  SiftLab — DSA Final Project Search Engine")
    print("=" * 56)
    print(f"  Indexed documents : {stats['documents']}")
    print(f"  Total words       : {stats['total_tokens']}")
    print(f"  Unique words      : {stats['unique_tokens']}")
    print(f"  Trie nodes        : {stats['trie_nodes']}")
    print(f"  Index build time  : {stats['build_time_ms']} ms")
    print(f"  GUI running at    : {url}")
    print("  Press Ctrl+C to stop the server.")
    print("=" * 56)

    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()