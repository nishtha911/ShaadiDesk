# Dhruv (P4): AWS setup, deployment, permissions, approval, video

Read `00-team-setup.md` first. Do its sections 2 to 5 before anyone else starts.

You own `template.yaml`, `statemachine/`, `permissions.py`, `policies.cedar`, `approvals.py` and `requirements.txt`.

**Your AWS parts:** IAM, SAM, API Gateway, Step Functions. SAM reads `template.yaml` and creates everything, so avoid creating resources by hand.

## Thursday: first deploy

Use the [P4 Day 1 implementation guide](P4-Day-1-Implementation.md) for the current checkout, team handoffs, and deployment steps for the live schedule.

- [ ] Finish the account, users and budget alert.
- [ ] Create the repo, the folders and the stand-in files from section 7.
- [ ] Add `backend/requirements.txt`, then `template.yaml`, then deploy.

`backend/requirements.txt`
```
strands-agents
cedarpy==4.12.2
```

`template.yaml`
```yaml
AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31

Globals:
  Function:
    Runtime: python3.13
    CodeUri: backend/
    Timeout: 29
    MemorySize: 1024
    Environment:
      Variables:
        TABLE_NAME: !Ref Table
        MODEL_ID: global.amazon.nova-2-lite-v1:0

Resources:
  Table:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: shaadi-desk
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions:
        - {AttributeName: pk, AttributeType: S}
        - {AttributeName: sk, AttributeType: S}
      KeySchema:
        - {AttributeName: pk, KeyType: HASH}
        - {AttributeName: sk, KeyType: RANGE}

  Http:
    Type: AWS::Serverless::HttpApi
    Properties:
      CorsConfiguration:
        AllowOrigins: ["*"]
        AllowMethods: [GET, POST, OPTIONS]
        AllowHeaders: [content-type, x-role-token]

  ApiFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: api.handler
      Policies:
        - DynamoDBCrudPolicy: {TableName: !Ref Table}
        - Statement:
            - Effect: Allow
              Action: [bedrock:InvokeModel, bedrock:InvokeModelWithResponseStream]
              Resource: "*"
      Events:
        Schedule:
          Type: HttpApi
          Properties: {ApiId: !Ref Http, Method: GET, Path: /schedule}
        Messages:
          Type: HttpApi
          Properties: {ApiId: !Ref Http, Method: POST, Path: /messages}
        Proposals:
          Type: HttpApi
          Properties: {ApiId: !Ref Http, Method: GET, Path: /proposals}
        Approve:
          Type: HttpApi
          Properties: {ApiId: !Ref Http, Method: POST, Path: "/proposals/{id}/approve"}
        Reject:
          Type: HttpApi
          Properties: {ApiId: !Ref Http, Method: POST, Path: "/proposals/{id}/reject"}

Outputs:
  ApiUrl:
    Value: !Sub "https://${Http}.execute-api.${AWS::Region}.amazonaws.com"
```

Until Raj's `api.py` exists, commit this stand-in as `backend/api.py`:

```python
def handler(event, context):
    return {"statusCode": 200, "body": "it works"}
```

Activate a Python 3.13 environment first (`py -3.13 -m venv .venv`, then `.\.venv\Scripts\Activate.ps1`).

```powershell
sam build
```

First time only:

```powershell
sam deploy --guided --region ap-south-1
```

Answers: stack name `shaadi-desk`; confirm changes `N`; allow IAM role creation `Y`; "has no authentication, is this okay" `Y` for every route (our code checks the token); save to config file `Y`. Commit `samconfig.toml`.

Every later deploy:

```powershell
git pull --rebase; sam build; if ($?) { sam deploy }
```

Only one person deploys at a time. Say so in the chat first.

- [ ] Send `ApiUrl` to Nishtha and Raj.

**If stuck:**
- Read the first `CREATE_FAILED` line; it names the problem.
- A stack stuck in `ROLLBACK_COMPLETE`: run `sam delete`, then deploy again.
- Logs say `No module named cedarpy` or `pydantic_core`: the libraries were built for Windows. Install Docker Desktop and run `sam build --use-container`.

**Done when:** `ApiUrl/schedule` opens and Raj's seed script works.

## Friday: permissions

`backend/policies.cedar`
```cedar
// Anything not permitted here is refused.
permit(
  principal == Role::"coordinator",
  action in [Action::"viewSlot", Action::"viewBudget", Action::"submitMessage",
             Action::"viewProposals", Action::"decideProposal"],
  resource
);

permit(principal == Role::"relative", action == Action::"viewSlot", resource);

permit(principal == Role::"vendor", action == Action::"submitMessage", resource);

permit(principal == Role::"vendor", action == Action::"viewSlot", resource)
when { context.callerVendor == context.slotVendor };

permit(principal == Agent::"desk", action == Action::"changeBooking", resource)
when { context has approvedBy };
```

`backend/permissions.py`
```python
from pathlib import Path

from cedarpy import is_authorized

POLICIES = Path(__file__).with_name("policies.cedar").read_text()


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
```

- [ ] Deploy. Check the florist link sees only flowers, with no budget.

## Friday evening or Saturday: approval with Step Functions

The flow pauses until someone presses Approve. AWS gives a "task token", a ticket that resumes that exact paused flow.

`statemachine/approval.asl.json`
```json
{
  "StartAt": "WaitForApproval",
  "States": {
    "WaitForApproval": {
      "Type": "Task",
      "Resource": "arn:aws:states:::lambda:invoke.waitForTaskToken",
      "Parameters": {
        "FunctionName": "${SaveTokenArn}",
        "Payload": {"proposalId.$": "$.proposalId", "taskToken.$": "$$.Task.Token"}
      },
      "ResultPath": "$.answer",
      "TimeoutSeconds": 86400,
      "Next": "IsApproved"
    },
    "IsApproved": {
      "Type": "Choice",
      "Choices": [{"Variable": "$.answer.decision", "StringEquals": "approved", "Next": "ApplyChange"}],
      "Default": "Done"
    },
    "ApplyChange": {"Type": "Task", "Resource": "${ApplyArn}", "End": true},
    "Done": {"Type": "Succeed"}
  }
}
```

`backend/approvals.py`
```python
import json
import os

import boto3

import db
from permissions import allowed


def _states():
    return boto3.client("stepfunctions")


def start(proposal_id):
    _states().start_execution(stateMachineArn=os.environ["STATE_MACHINE_ARN"],
                              input=json.dumps({"proposalId": proposal_id}))


def decide(proposal, decision, who):
    if not db.set_status(proposal["id"], "pending", decision):
        return False
    _states().send_task_success(taskToken=proposal["taskToken"],
                                output=json.dumps({"decision": decision, "approvedBy": who}))
    return True


def save_token(event, context):
    db.update("PROPOSAL", event["proposalId"], taskToken=event["taskToken"], status="pending")


def apply_change(event, context):
    if not allowed("agent", "changeBooking", approved_by=event["answer"].get("approvedBy")):
        raise PermissionError("Change was not approved")
    proposal = db.get("PROPOSAL", event["proposalId"])
    db.update("BOOKING", proposal["bookingId"], arrival=proposal["newArrival"])
```

Changes to `template.yaml`, all under `Resources`:

```yaml
  SaveTokenFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: approvals.save_token
      Policies:
        - DynamoDBCrudPolicy: {TableName: !Ref Table}

  ApplyFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: approvals.apply_change
      Policies:
        - DynamoDBCrudPolicy: {TableName: !Ref Table}

  ApprovalMachine:
    Type: AWS::Serverless::StateMachine
    Properties:
      DefinitionUri: statemachine/approval.asl.json
      DefinitionSubstitutions:
        SaveTokenArn: !GetAtt SaveTokenFunction.Arn
        ApplyArn: !GetAtt ApplyFunction.Arn
      Policies:
        - LambdaInvokePolicy: {FunctionName: !Ref SaveTokenFunction}
        - LambdaInvokePolicy: {FunctionName: !Ref ApplyFunction}
```

Then, inside `ApiFunction > Properties`, add:

```yaml
      Environment:
        Variables:
          STATE_MACHINE_ARN: !Ref ApprovalMachine
```

and under its `Statement` list add:

```yaml
            - Effect: Allow
              Action: [states:StartExecution, states:SendTaskSuccess]
              Resource: "*"
```

- [ ] Deploy, paste a new message, and open **Step Functions > state machine > execution**. It should be waiting at `WaitForApproval`. Press Approve and watch it finish.

**Done when:** approving changes the arrival time on the schedule.
**If it is not working by Saturday 6 p.m.:** keep the stand-in `approvals.py` and remove these additions. Do not claim Step Functions in the writeup.

## Saturday

- [ ] Make sure no stand-in remains, above all the `return True` in permissions.
- [ ] Record a rough video. Freeze features at 10 p.m.

## Sunday: video and submission

| By (IST) | Task |
|---|---|
| 4 p.m. | Video under three minutes uploaded to YouTube (public or unlisted) |
| 6 p.m. | README, architecture diagram, writeup |
| 8 p.m. | Submit |

Video order: the problem (20 s), paste and clash (50 s), approve (35 s), vendor cannot see the budget (25 s), AWS console and diagram (35 s), test score and who it helps (10 s).

- [ ] Open the YouTube link in a private window.
- [ ] List the AI tools used, including Claude Code, and credit libraries.
- [ ] Check all four are verified students on AWS Builder Center.
