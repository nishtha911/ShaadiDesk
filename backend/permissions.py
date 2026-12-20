from pathlib import Path

from cedarpy import is_authorized

POLICIES = Path(__file__).with_name("policies.cedar").read_text(encoding="utf-8")


def agent_rule():
    """The policy that stops the AI changing a booking on its own, as written."""
    return POLICIES[POLICIES.index("permit(principal == Agent::"):].strip()


def allowed(role, action, caller_vendor="", slot_vendor="", approved_by=None):
    context = {"callerVendor": caller_vendor, "slotVendor": slot_vendor}
    if approved_by:
        context["approvedBy"] = approved_by
    request = {
        "principal": 'Agent::"desk"' if role == "agent" else f'Role::"{role}"',
        "action": f'Action::"{action}"',
        "resource": 'Wedding::"demo"',
        "context": context,
    }
    return is_authorized(request, POLICIES, []).allowed
