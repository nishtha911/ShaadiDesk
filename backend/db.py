"""DynamoDB access. One table: pk says which wedding, sk says which item."""
import os

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

# Lambda sets the region by itself. On your computer, set AWS_DEFAULT_REGION.
table = boto3.resource("dynamodb").Table(os.environ.get("TABLE_NAME", "shaadi-desk"))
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
