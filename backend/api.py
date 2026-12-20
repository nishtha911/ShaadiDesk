"""HTTP API handler.

GET /schedule is ready. The other routes also need reader.py (P3) and
approvals.py (P4), so those are imported only when a route uses them.
"""
import base64
import datetime
import json
import logging
import uuid

import clash
import db
from permissions import agent_rule, allowed

MAX_AUDIO_BYTES = 3_000_000  # Lambda accepts 6 MB per request, and base64 makes audio bigger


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


def read_voice_note(encoded):
    """Return (words, None), or (None, error reply)."""
    try:
        data = base64.b64decode(encoded, validate=True)
    except (ValueError, TypeError):
        return None, reply(400, {"error": "The voice note did not arrive properly"})
    if not data or len(data) > MAX_AUDIO_BYTES:
        return None, reply(400, {"error": "Voice note must be under 3 MB"})

    import voice

    kind = voice.audio_type(data)
    if not kind:
        return None, reply(400, {"error": "Send a voice note (ogg, opus, mp3, m4a or wav)"})
    try:
        words = voice.transcribe(data, kind)
    except Exception:
        logging.exception("Transcription failed")
        return None, reply(502, {"error": "Could not hear that voice note. Try again or type the message."})
    if not words:
        return None, reply(400, {"error": "No speech found in that voice note"})
    return words[:500], None


def new_message(role, vendor, event):
    if not allowed(role, "submitMessage", vendor):
        return reply(403, {"error": "You cannot send messages"})
    try:
        body = json.loads(event.get("body") or "{}")
        text, audio = str(body.get("text", "")).strip(), body.get("audio")
    except (ValueError, AttributeError):
        return reply(400, {"error": "Send the message as JSON"})
    if audio:
        text, problem = read_voice_note(audio)
        if problem:
            return problem
    if not text or len(text) > 500:
        return reply(400, {"error": "Message must be 1 to 500 characters"})

    import approvals
    from reader import read_message

    bookings = db.list_all("BOOKING")
    if role == "vendor":
        bookings = [b for b in bookings if b["vendorId"] == vendor]
    # The model never receives budgets, so it cannot leak them.
    result = read_message(text, [{"id": b["id"], "title": b["title"], "arrival": b["arrival"]}
                                 for b in bookings])

    proposal = {"id": uuid.uuid4().hex[:8], "status": "question", "text": text,
                "at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "source": "voice" if audio else "text",
                "bookingId": None, "oldArrival": None, "newArrival": None, "clashes": [],
                "question": result["question"], "replyDraft": result["replyDraft"]}
    booking = next((b for b in bookings if b["id"] == result["bookingId"]), None)
    if booking and result["newArrival"] and not result["question"]:
        wedding_event = db.get("EVENT", booking["eventId"])
        proposal.update(status="new", bookingId=booking["id"], oldArrival=booking["arrival"],
                        newArrival=result["newArrival"],
                        clashes=clash.find_clashes(booking, result["newArrival"], wedding_event))
        # Ask Cedar whether the AI could make this change by itself. No approval yet, so it cannot.
        proposal["guard"] = {"agentAllowed": allowed("agent", "changeBooking"), "rule": agent_rule()}
    db.put("PROPOSAL", proposal)
    if proposal["status"] == "new":
        approvals.start(proposal["id"])
        # A newer time for the same booking replaces any that is still waiting.
        for older in db.list_all("PROPOSAL"):
            if older["id"] != proposal["id"] and older.get("bookingId") == booking["id"]:
                db.set_status(older["id"], "pending", "superseded")
    return reply(200, proposal)


def decide(role, vendor, proposal_id, decision):
    if not allowed(role, "decideProposal", vendor):
        return reply(403, {"error": "Coordinator only"})
    proposal = db.get("PROPOSAL", proposal_id)
    if not proposal:
        return reply(404, {"error": "Not found"})

    import approvals

    if not approvals.decide(proposal, decision, role):
        return reply(409, {"error": "Already decided"})
    return reply(200, {"ok": True})


def handler(event, context):
    token = (event.get("headers") or {}).get("x-role-token", "")
    who = db.get_token(token) if 0 < len(token) <= 100 else None
    if not who:
        return reply(401, {"error": "Open the app using your private link"})
    role, vendor = who["role"], who.get("vendorId", "")
    route = event.get("routeKey")

    if route == "GET /schedule":
        return schedule(role, vendor)
    if route == "POST /messages":
        return new_message(role, vendor, event)
    if route == "GET /proposals":
        if not allowed(role, "viewProposals", vendor):
            return reply(403, {"error": "Coordinator only"})
        log = sorted(db.list_all("LOG"), key=lambda entry: entry["at"], reverse=True)
        proposals = sorted(db.list_all("PROPOSAL"), key=lambda p: p.get("at", ""), reverse=True)
        return reply(200, {"proposals": [clean(p) for p in proposals],
                           "log": [clean(entry) for entry in log[:10]]})
    for decision, ending in (("approved", "/approve"), ("rejected", "/reject")):
        if route == "POST /proposals/{id}" + ending:
            return decide(role, vendor, event["pathParameters"]["id"], decision)
    return reply(404, {"error": "Not found"})
