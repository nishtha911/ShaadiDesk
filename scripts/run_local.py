"""Run the whole app on your computer. No AWS account needed.

    .venv\\Scripts\\python scripts\\run_local.py

The website and the real API code run here; data lives in memory and resets when you stop.
Cedar checks are real. Reading messages needs GEMINI_API_KEY in .env.
"""
import json
import os
import secrets
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(os.environ.get("PORT", "8000"))
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")  # boto3 wants one, even unused

if (ROOT / ".env").exists():
    for line in (ROOT / ".env").read_text(encoding="utf-8-sig").splitlines():
        if line.strip().startswith("GEMINI_API_KEY") and "=" in line:
            os.environ.setdefault("GEMINI_API_KEY", line.split("=", 1)[1].strip().strip("\"'"))

import api  # noqa: E402
import db  # noqa: E402
import sample  # noqa: E402

# Replace the DynamoDB functions with a dictionary.
ITEMS, TOKENS = {}, {}
db.put = lambda kind, item: ITEMS.__setitem__((kind, item["id"]), dict(item))
db.get = lambda kind, item_id: dict(ITEMS[kind, item_id]) if (kind, item_id) in ITEMS else None
db.list_all = lambda kind: [dict(item) for (k, _), item in list(ITEMS.items()) if k == kind]
db.update = lambda kind, item_id, **fields: ITEMS[kind, item_id].update(fields)
db.get_token = TOKENS.get


def set_status(proposal_id, expected, new):
    proposal = ITEMS[("PROPOSAL", proposal_id)]
    if proposal["status"] != expected:
        return False
    proposal["status"] = new
    return True


db.set_status = set_status


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / "web"))

    def send(self, code, body, content_type="application/json"):
        data = body.encode()
        self.send_response(code)
        self.send_header("content-type", content_type)
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def call_api(self, route, body=None, item_id=None):
        event = {"routeKey": route, "body": body, "pathParameters": {"id": item_id},
                 "headers": {"x-role-token": self.headers.get("x-role-token", "")}}
        result = api.handler(event, None)
        self.send(result["statusCode"], result["body"])

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/config.js":  # point the website at this server instead of AWS
            return self.send(200, f'const API_URL = "http://127.0.0.1:{PORT}";\n'
                                  'const ENABLE_DAY2_ROUTES = true;\n', "text/javascript")
        if path in ("/schedule", "/proposals"):
            return self.call_api("GET " + path)
        return super().do_GET()

    def do_POST(self):
        length = int(self.headers.get("content-length") or 0)
        if length > 6_000_000:
            return self.send(413, json.dumps({"error": "Too large"}))
        body = self.rfile.read(length).decode("utf-8", "replace")
        parts = self.path.strip("/").split("/")
        if parts == ["messages"]:
            return self.call_api("POST /messages", body)
        if len(parts) == 3 and parts[0] == "proposals" and parts[2] in ("approve", "reject"):
            return self.call_api("POST /proposals/{id}/" + parts[2], item_id=parts[1])
        return self.send(404, json.dumps({"error": "Not found"}))

    def log_message(self, *args):
        pass


def main():
    db.put("EVENT", sample.EVENT)
    for booking in sample.BOOKINGS:
        db.put("BOOKING", booking)
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"\nShaadi Desk is running. Open one of these links (Ctrl+C to stop):\n")
    for name, role, vendor in sample.PEOPLE:
        token = secrets.token_urlsafe(16)
        TOKENS[token] = {"role": role, "vendorId": vendor}
        print(f"  {name:12} http://127.0.0.1:{PORT}/#token={token}")
    if not os.environ.get("GEMINI_API_KEY"):
        print("\nNo GEMINI_API_KEY in .env: the schedule works, but messages cannot be read.")
    print(flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
