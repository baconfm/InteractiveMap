"""Serves the map on this computer and opens it in the browser. start-local-map.bat runs this."""
import json
import os
import socket
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
# Keep this address. The browser stores settings, ticks and editor work separately for each host and port.
PORT = 8000
# The first page. It downloads the site's files again, because an earlier server let browsers save them, then opens the map.
REFRESH_PATH = "/refresh-local-files"
REFRESH_PAGE = """<!doctype html><html lang="en"><meta charset="utf-8"><title>Days Gone map</title>
<body style="margin:40px;color:#edf0de;background:#111714;font:16px sans-serif">Opening the map…
<script type="module">
await Promise.allSettled(FILES.map((file) => fetch(file, { cache: "reload" }).then((response) => response.blob())));
location.replace("/");
</script></body></html>"""
SAVED_TYPES = {".html", ".js", ".css", ".json"}
SITE_FOLDERS = ("assets", "hide-deek", "maps", "news", "readonly", "src")


def site_files():
    """Lists the addresses of the pages, scripts, styles and data."""
    files = [path for path in ROOT.iterdir() if path.is_file()]
    for folder in SITE_FOLDERS:
        files += (ROOT / folder).rglob("*")
    addresses = []
    for path in files:
        if path.suffix not in SAVED_TYPES:
            continue
        address = quote("/" + path.relative_to(ROOT).as_posix())
        addresses.append(address)
        if path.name == "index.html":
            addresses.append(address.removesuffix("index.html"))
    return addresses


class Handler(SimpleHTTPRequestHandler):
    # Windows can have the wrong type registered for these, and browsers refuse scripts with a wrong type.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp"}

    # Browsers would otherwise mix files saved from an earlier version with the current ones.
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path != REFRESH_PATH:
            return super().do_GET()
        page = REFRESH_PAGE.replace("FILES", json.dumps(site_files())).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)


class Server(ThreadingHTTPServer):
    # On Windows this would let two servers share the port.
    allow_reuse_address = os.name != "nt"


class ServerV6(Server):
    address_family = socket.AF_INET6


def is_running():
    # Windows lets two servers share a port, so ask before starting.
    for host in ("127.0.0.1", "::1"):
        try:
            socket.create_connection((host, PORT), timeout=1).close()
            return True
        except OSError:
            pass
    return False


def start_servers():
    handler = partial(Handler, directory=str(ROOT))
    servers = [Server(("127.0.0.1", PORT), handler)]
    try:
        servers.append(ServerV6(("::1", PORT), handler))
    except OSError:
        pass  # This computer has no IPv6.
    return servers


def main():
    if is_running():
        raise SystemExit(f"Port {PORT} is already in use, probably by another map window. Close that window and run this file again.")
    servers = start_servers()
    print(f"The Days Gone map is running at http://localhost:{PORT}/\nClose this window to stop it.", flush=True)
    for server in servers:
        threading.Thread(target=server.serve_forever, daemon=True).start()
    webbrowser.open(f"http://localhost:{PORT}{REFRESH_PATH}")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
