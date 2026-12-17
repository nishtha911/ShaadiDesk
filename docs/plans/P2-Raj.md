# Raj (P2): database, API and clash check

Read `00-team-setup.md` first. You own `db.py`, `clash.py`, `api.py` and `seed.py` in `backend/`.

**Your AWS parts:** DynamoDB (database) and Lambda (your code). Dhruv's `template.yaml` creates both.

**How the database works here:** every item has two keys. `pk` says which wedding, `sk` says which item, for example `BOOKING#florist-haldi`.

## Thursday: data and the schedule

- [ ] Set up Python in the repo folder
- [ ] Write `db.py` and `seed.py`
- [ ] After Dhruv's first deploy, load the sample wedding

```powershell
py -3.13 -m venv .venv
```

```powershell
.\.venv\Scripts\Activate.ps1
```

```powershell
pip install boto3 "botocore[crt]"
```

If activation is blocked, run `Set-ExecutionPolicy -Scope Process Bypass` and try again.

`backend/db.py`
```python
import os

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

table = boto3.resource("dynamodb", region_name="ap-south-1").Table(
    os.environ.get("TABLE_NAME", "shaadi-desk"))
WEDDING = "WEDDING#demo"


def _key(kind, item_id):
    return {"pk": WEDDING, "sk": f"{kind}#{item_id}"}


def put(kind, item):
    table.put_item(Item={**_key(kind, item["id"]), **item})


def get(kind, item_id):
    return table.get_item(Key=_key(kind, item_id), ConsistentRead=True).get("Item")


def list_all(kind):
    result = table.query(
        KeyConditionExpression=Key("pk").eq(WEDDING) & Key("sk").begins_with(f"{kind}#"),
        ConsistentRead=True)
    return result["Items"]


def update(kind, item_id, **fields):
    table.update_item(
        Key=_key(kind, item_id),
        UpdateExpression="SET " + ", ".join(f"#{n} = :{n}" for n in fields),
        ExpressionAttributeNames={f"#{n}": n for n in fields},
        ExpressionAttributeValues={f":{n}": v for n, v in fields.items()})


def set_status(proposal_id, expected, new):
    """Change status only if it is still `expected`. Stops double approval."""
    try:
        table.update_item(
            Key=_key("PROPOSAL", proposal_id),
            UpdateExpression="SET #s = :new",
            ConditionExpression="#s = :expected",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":new": new, ":expected": expected})
        return True
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise


def get_token(token):
    return table.get_item(Key={"pk": f"TOKEN#{token}", "sk": "TOKEN"}).get("Item")
```

`backend/seed.py`
```python
import secrets
import sys

import db

SITE = sys.argv[1].rstrip("/")  # your Amplify link

db.put("EVENT", {"id": "haldi", "title": "Haldi", "start": "2026-12-26T10:00"})

for vendor, title, arrival, setup, budget in [
    ("florist", "Flowers for haldi", "09:00", 30, 15000),
    ("caterer", "Breakfast and snacks", "08:00", 90, 40000),
    ("photographer", "Photography", "09:30", 15, 25000),
]:
    db.put("BOOKING", {"id": f"{vendor}-haldi", "eventId": "haldi", "vendorId": vendor,
                       "title": title, "arrival": f"2026-12-26T{arrival}",
                       "setupMinutes": setup, "budget": budget})

with open("links.txt", "w") as links:
    for name, role, vendor in [("coordinator", "coordinator", ""), ("relative", "relative", ""),
                               ("florist", "vendor", "florist"), ("caterer", "vendor", "caterer")]:
        token = secrets.token_urlsafe(16)
        db.table.put_item(Item={"pk": f"TOKEN#{token}", "sk": "TOKEN",
                                "role": role, "vendorId": vendor})
        links.write(f"{name}: {SITE}/#token={token}\n")

print("Sample wedding loaded. Private links are in links.txt")
```

```powershell
python backend/seed.py https://YOUR-AMPLIFY-LINK
```

Share the links privately. `links.txt` must not be committed. Running the seed again resets the arrival times and creates new links, so share them again. Old proposals stay; delete them in the DynamoDB console before recording.

**Done when:** the items appear in the console under **DynamoDB > Tables > shaadi-desk > Explore items**.

## Friday: clash check and API

`backend/clash.py`
```python
from datetime import datetime, timedelta


def find_clashes(booking, new_arrival, event):
    ready = datetime.fromisoformat(new_arrival) + timedelta(minutes=int(booking["setupMinutes"]))
    start = datetime.fromisoformat(event["start"])
    if ready <= start:
        return []
    late = int((ready - start).total_seconds() // 60)
    return [f"{booking['title']}: ready {late} min after {event['title']} starts"]
```

`backend/api.py`
```python
import json
import uuid

import approvals
import clash
import db
from permissions import allowed
from reader import read_message


def reply(code, body):
    return {"statusCode": code, "headers": {"content-type": "application/json"},
            "body": json.dumps(body, default=int)}  # DynamoDB numbers need default=int


def clean(item):
    return {k: v for k, v in item.items() if k not in ("pk", "sk", "taskToken")}


def schedule(role, vendor):
    bookings = []
    for item in db.list_all("BOOKING"):
        if not allowed(role, "viewSlot", vendor, item["vendorId"]):
            continue
        booking = clean(item)
        if not allowed(role, "viewBudget", vendor):
            booking.pop("budget", None)
        bookings.append(booking)
    return reply(200, {"role": role, "bookings": bookings,
                       "events": [clean(e) for e in db.list_all("EVENT")]})


def new_message(role, vendor, event):
    if not allowed(role, "submitMessage", vendor):
        return reply(403, {"error": "You cannot send messages"})
    text = str(json.loads(event.get("body") or "{}").get("text", "")).strip()
    if not text or len(text) > 500:
        return reply(400, {"error": "Message must be 1 to 500 characters"})

    bookings = db.list_all("BOOKING")
    if role == "vendor":
        bookings = [b for b in bookings if b["vendorId"] == vendor]
    # The model never receives budgets, so it cannot leak them.
    result = read_message(text, [{"id": b["id"], "title": b["title"], "arrival": b["arrival"]}
                                 for b in bookings])

    proposal = {"id": uuid.uuid4().hex[:8], "status": "question", "text": text,
                "bookingId": None, "oldArrival": None, "newArrival": None, "clashes": [],
                "question": result["question"], "replyDraft": result["replyDraft"]}
    booking = next((b for b in bookings if b["id"] == result["bookingId"]), None)
    if booking and result["newArrival"] and not result["question"]:
        wedding_event = db.get("EVENT", booking["eventId"])
        proposal.update(status="new", bookingId=booking["id"], oldArrival=booking["arrival"],
                        newArrival=result["newArrival"],
                        clashes=clash.find_clashes(booking, result["newArrival"], wedding_event))
    db.put("PROPOSAL", proposal)
    if proposal["status"] == "new":
        approvals.start(proposal["id"])
    return reply(200, proposal)


def handler(event, context):
    who = db.get_token(event["headers"].get("x-role-token", ""))
    if not who:
        return reply(401, {"error": "Open the app using your private link"})
    role, vendor = who["role"], who.get("vendorId", "")
    route = event["routeKey"]

    if route == "GET /schedule":
        return schedule(role, vendor)
    if route == "POST /messages":
        return new_message(role, vendor, event)
    if route == "GET /proposals":
        if not allowed(role, "viewProposals", vendor):
            return reply(403, {"error": "Coordinator only"})
        return reply(200, {"proposals": [clean(p) for p in db.list_all("PROPOSAL")]})

    if not allowed(role, "decideProposal", vendor):
        return reply(403, {"error": "Coordinator only"})
    proposal = db.get("PROPOSAL", event["pathParameters"]["id"])
    if not proposal:
        return reply(404, {"error": "Not found"})
    decision = "approved" if route.endswith("/approve") else "rejected"
    if not approvals.decide(proposal, decision, role):
        return reply(409, {"error": "Already decided"})
    return reply(200, {"ok": True})
```

- [ ] Commit, ask Dhruv to deploy, then test with the coordinator token:

```powershell
curl.exe -H "x-role-token: PASTE-TOKEN" https://YOUR-API-URL/schedule
```

**If you get "Internal Server Error":** see the real error with

```powershell
sam logs --stack-name shaadi-desk --region ap-south-1 --tail
```

**Done when:** the florist message creates a proposal with one clash.

## Saturday

- [ ] Test clashes: on time, exactly at the limit, one minute late.
- [ ] Test that a vendor link never returns `budget` or another vendor's booking.
- [ ] Add the activity log: after a decision, `db.put("LOG", {...})` with who, what and when.
- [ ] If time allows, add the ripple effect.

## Sunday

- [ ] Run `seed.py` again just before recording, so the data is clean.
- [ ] Write the README section "How it works".
