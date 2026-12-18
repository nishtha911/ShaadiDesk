from permissions import allowed


def handler(event, context):
    """Invoke the Cedar policy helper with expected allow and deny smoke cases."""
    results = {
        "vendorOwnBooking": allowed("vendor", "viewSlot", "florist", "florist"),
        "vendorOtherBooking": allowed("vendor", "viewSlot", "florist", "caterer"),
        "vendorBudget": allowed("vendor", "viewBudget", "florist"),
    }
    expected = {"vendorOwnBooking": True, "vendorOtherBooking": False, "vendorBudget": False}
    if results != expected:
        raise RuntimeError(f"Unexpected Cedar decisions: {results}")
    return results
