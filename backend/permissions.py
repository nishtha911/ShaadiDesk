from pathlib import Path

from cedarpy import is_authorized

POLICIES = Path(__file__).with_name("policies.cedar").read_text(encoding="utf-8")


def allowed(role, action, caller_vendor="", slot_vendor="", approved_by=None):
    """Evaluate Day 1 Cedar read policy; approved_by is reserved for Day 2."""
    request = {
        "principal": f'Role::"{role}"',
        "action": f'Action::"{action}"',
        "resource": 'Wedding::"demo"',
        "context": {"callerVendor": caller_vendor, "slotVendor": slot_vendor},
    }
    return is_authorized(request, POLICIES, []).allowed
