"""The made-up wedding used by seed.py (AWS) and scripts/run_local.py (your computer)."""

EVENT = {"id": "haldi", "title": "Haldi", "start": "2026-12-26T10:00"}

BOOKINGS = [
    {"id": f"{vendor}-haldi", "eventId": "haldi", "vendorId": vendor, "title": title,
     "arrival": f"2026-12-26T{arrival}", "setupMinutes": setup, "budget": budget}
    for vendor, title, arrival, setup, budget in [
        ("florist", "Flowers for Haldi", "09:00", 30, 15000),
        ("caterer", "Breakfast and snacks", "08:00", 90, 40000),
        ("photographer", "Photography", "09:30", 15, 25000),
        ("mehendi", "Mehendi artists", "08:30", 30, 18000),
        ("dj", "DJ and sound", "09:00", 45, 20000),
        ("pandit", "Pandit ji", "09:30", 15, 11000),
    ]
]

# (name of the private link, role, vendor it belongs to)
PEOPLE = [("coordinator", "coordinator", ""), ("relative", "relative", ""),
          ("florist", "vendor", "florist"), ("caterer", "vendor", "caterer"),
          ("photographer", "vendor", "photographer"), ("mehendi", "vendor", "mehendi"),
          ("dj", "vendor", "dj"), ("pandit", "vendor", "pandit")]
