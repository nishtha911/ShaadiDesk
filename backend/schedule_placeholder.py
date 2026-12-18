import json


def handler(event, context):
    """Temporary Day 1 placeholder until Raj commits backend/api.py."""
    return {
        "statusCode": 503,
        "headers": {"content-type": "application/json"},
        "body": json.dumps({"message": "Schedule is pending."}),
    }
