"""Load the sample wedding and write the private role links to links.txt.

Usage: python backend/seed.py https://shaadi-desk.amplify.app
"""
import secrets
import sys

if len(sys.argv) != 2 or not sys.argv[1].startswith("http"):
    sys.exit("Usage: python backend/seed.py https://your-site-address")

import db

SITE = sys.argv[1].rstrip("/")

for kind in ("PROPOSAL", "LOG"):
    for old in db.list_all(kind):
        db.table.delete_item(Key={"pk": old["pk"], "sk": old["sk"]})

db.put("EVENT", {"id": "haldi", "title": "Haldi", "start": "2026-12-26T10:00"})

for vendor, title, arrival, setup, budget in [
    ("florist", "Flowers for haldi", "09:00", 30, 15000),
    ("caterer", "Breakfast and snacks", "08:00", 90, 40000),
    ("photographer", "Photography", "09:30", 15, 25000),
]:
    db.put("BOOKING", {"id": f"{vendor}-haldi", "eventId": "haldi", "vendorId": vendor,
                       "title": title, "arrival": f"2026-12-26T{arrival}",
                       "setupMinutes": setup, "budget": budget})

with open("links.txt", "w", encoding="utf-8") as links:
    for name, role, vendor in [("coordinator", "coordinator", ""), ("relative", "relative", ""),
                               ("florist", "vendor", "florist"), ("caterer", "vendor", "caterer")]:
        token = secrets.token_urlsafe(16)
        db.table.put_item(Item={"pk": f"TOKEN#{token}", "sk": "TOKEN",
                                "role": role, "vendorId": vendor})
        links.write(f"{name}: {SITE}/#token={token}\n")

print("Sample wedding loaded. Private links are in links.txt")
