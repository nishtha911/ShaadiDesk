"""Load the sample wedding and write the private role links to links.txt.

Usage: python backend/seed.py https://shaadi-desk.amplify.app
"""
import secrets
import sys

if len(sys.argv) != 2 or not sys.argv[1].startswith("http"):
    sys.exit("Usage: python backend/seed.py https://your-site-address")

import db
import sample

SITE = sys.argv[1].rstrip("/")

for kind in ("PROPOSAL", "LOG"):
    for old in db.list_all(kind):
        db.table.delete_item(Key={"pk": old["pk"], "sk": old["sk"]})

# Old private links stop working: remove their tokens before making new ones.
page = {}
while True:
    result = db.table.scan(**page)
    for item in result["Items"]:
        if item["pk"].startswith("TOKEN#"):
            db.table.delete_item(Key={"pk": item["pk"], "sk": item["sk"]})
    if "LastEvaluatedKey" not in result:
        break
    page = {"ExclusiveStartKey": result["LastEvaluatedKey"]}

db.put("EVENT", sample.EVENT)
for booking in sample.BOOKINGS:
    db.put("BOOKING", booking)

with open("links.txt", "w", encoding="utf-8") as links:
    for name, role, vendor in sample.PEOPLE:
        token = secrets.token_urlsafe(16)
        db.table.put_item(Item={"pk": f"TOKEN#{token}", "sk": "TOKEN",
                                "role": role, "vendorId": vendor})
        links.write(f"{name}: {SITE}/#token={token}\n")

print("Sample wedding loaded. Private links are in links.txt")
