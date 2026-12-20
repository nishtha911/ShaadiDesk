"""Apply a coordinator's decision. Direct DynamoDB version (no Step Functions)."""
import datetime

import db
from permissions import allowed


def start(proposal_id):
    db.update("PROPOSAL", proposal_id, status="pending")


def decide(proposal, decision, who):
    """Return False if the proposal was already decided."""
    if proposal["status"] == "question":  # nothing to approve; it can only be dismissed
        return decision == "rejected" and db.set_status(proposal["id"], "question", "dismissed")
    if decision == "approved" and not allowed("agent", "changeBooking", approved_by=who):
        raise PermissionError("Change was not approved")
    if not db.set_status(proposal["id"], "pending", decision):
        return False
    if decision == "approved":
        db.update("BOOKING", proposal["bookingId"], arrival=proposal["newArrival"])
    at = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    db.put("LOG", {"id": f"{at}-{proposal['id']}", "at": at, "who": who, "decision": decision,
                   "bookingId": proposal["bookingId"], "newArrival": proposal["newArrival"]})
    return True
