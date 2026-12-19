from datetime import datetime, timedelta


def find_clashes(booking, new_arrival, event):
    """A clash means the vendor is not ready by the time the event starts."""
    ready = datetime.fromisoformat(new_arrival) + timedelta(minutes=int(booking["setupMinutes"]))
    start = datetime.fromisoformat(event["start"])
    if ready <= start:
        return []
    late = int((ready - start).total_seconds() // 60)
    return [f"{booking['title']}: ready {late} min after {event['title']} starts"]
