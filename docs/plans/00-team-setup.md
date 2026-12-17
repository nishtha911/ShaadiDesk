# Shaadi Desk: team setup and shared contract

Everyone reads this first, then their own file.

| Person | File | Owns |
|---|---|---|
| Nishtha (P1) | `P1-Nishtha.md` | Web app |
| Raj (P2) | `P2-Raj.md` | Database, API, clash check |
| Soham (P3) | `P3-Soham.md` | Agent that reads messages |
| Dhruv (P4) | `P4-Dhruv.md` | AWS account, permissions, approval, deployment, video |

## 1. The AWS words you will meet

| Word | Plain meaning |
|---|---|
| Region | The AWS location you use. Ours is `ap-south-1` (Mumbai). Check the top-right of the console. |
| Lambda | Runs one Python function when something calls it. No server to manage. |
| API Gateway | Gives your Lambda a web address. |
| DynamoDB | The database. |
| Bedrock | AI models you call from code. |
| Step Functions | A flowchart that can pause and wait for a person. |
| Amplify | Hosts the website. |
| IAM | Who is allowed to do what. |
| CloudWatch | Where error logs appear. |
| SAM | A tool that creates all of the above from one file, `template.yaml`. |

## 2. Account (Dhruv does this first)

- [ ] Create the account at https://aws.amazon.com. Turn on MFA for the root user. Do not use root for daily work.
- [ ] In **Billing > Budgets**, create a monthly cost budget of 10 USD with email alerts.
- [ ] Check your credits in **Billing > Credits**. New accounts get 100 USD at sign-up and can earn up to 100 more. If you are on the free plan, run the Bedrock test (section 4) early to confirm it works.
- [ ] In **IAM > User groups**, create `hackathon` with the policies `AdministratorAccess` and `SignInLocalDevelopmentAccess`.
- [ ] In **IAM > Users**, create `nishtha`, `raj`, `soham`, `dhruv` with console access, and add them to the group.
- [ ] Send each person their sign-in link and temporary password privately. Each person turns on MFA.

`AdministratorAccess` is very powerful. It is acceptable only for a short hackathon team; remove the users on Monday.

## 3. Install (Raj, Soham, Dhruv; Nishtha needs only Git and Python)

In PowerShell, one at a time:

```powershell
winget install Git.Git
```

```powershell
winget install Python.Python.3.13
```

```powershell
winget install Amazon.AWSCLI
```

Install the SAM CLI with this installer: https://github.com/aws/aws-sam-cli/releases/latest/download/AWS_SAM_CLI_64_PY3.msi

Use **Python 3.13**, not a newer one. Close and reopen PowerShell, then sign in:

```powershell
aws login --region ap-south-1
```

```powershell
aws sts get-caller-identity
```

`aws --version` must be 2.32.0 or higher. The sign-in lasts up to 12 hours.

If Python or SAM says it cannot find credentials, run this in the same window:

```powershell
aws configure export-credentials --format powershell | Invoke-Expression
```

## 4. Test Bedrock before writing anything

```powershell
aws bedrock-runtime converse --region ap-south-1 --model-id global.amazon.nova-2-lite-v1:0 --messages 'role=user,content=[{text=hello}]'
```

You should see a reply. If not, send the exact error to the team chat.

The `global.` model may process text outside India. **Use made-up names and numbers only.**

## 5. Git

Dhruv creates a **public** repository `shaadi-desk` and adds the other three as collaborators.

```powershell
git clone https://github.com/YOUR-USERNAME/shaadi-desk.git
```

Before you start work:

```powershell
git pull --rebase
```

After each working step (replace the message):

```powershell
git add -A; git commit -m "Add schedule page"; git push
```

Never commit passwords, AWS keys or private role links. The `.gitignore` must contain:

```
.aws-sam/
.venv/
__pycache__/
.env
links.txt
```

## 6. Folder layout

```
shaadi-desk/
  template.yaml                 Dhruv
  statemachine/approval.asl.json Dhruv
  backend/
    api.py db.py clash.py seed.py   Raj
    reader.py                       Soham
    permissions.py policies.cedar approvals.py   Dhruv
    requirements.txt                Dhruv
  web/                              Nishtha
```

## 7. The contract (do not change without telling everyone)

### API
Every request sends the header `x-role-token`.

| Request | Body | Returns |
|---|---|---|
| `GET /schedule` | none | `{"role", "events": [...], "bookings": [...]}` |
| `POST /messages` | `{"text"}` | one proposal |
| `GET /proposals` | none | `{"proposals": [...]}` (coordinator only) |
| `POST /proposals/{id}/approve` | none | `{"ok": true}` |
| `POST /proposals/{id}/reject` | none | `{"ok": true}` |

### Shapes

```json
{"id": "haldi", "title": "Haldi", "start": "2026-12-26T10:00"}
```

```json
{"id": "florist-haldi", "eventId": "haldi", "vendorId": "florist", "title": "Flowers for haldi",
 "arrival": "2026-12-26T09:00", "setupMinutes": 30, "budget": 15000}
```

```json
{"id": "a1b2c3d4", "status": "pending", "text": "bhaiya 11 baje tak aayenge",
 "bookingId": "florist-haldi", "oldArrival": "2026-12-26T09:00", "newArrival": "2026-12-26T11:00",
 "clashes": ["Flowers for haldi: ready 90 min after Haldi starts"],
 "question": null, "replyDraft": "..."}
```

`status` is `new`, `pending`, `approved`, `rejected` or `question`.

### Functions between owners

| Function | Written by | Used by |
|---|---|---|
| `read_message(text, bookings)` returns `{"bookingId","newArrival","question","replyDraft"}` | Soham | Raj |
| `allowed(role, action, caller_vendor, slot_vendor, approved_by)` returns True or False | Dhruv | Raj |
| `start(proposal_id)` and `decide(proposal, decision, who)` | Dhruv | Raj |

### Temporary stand-ins
Dhruv commits these on Thursday so nobody waits for anyone. The owner replaces each one.

`backend/reader.py`
```python
def read_message(text, bookings):
    return {"bookingId": "florist-haldi", "newArrival": "2026-12-26T11:00",
            "question": None, "replyDraft": "Noted, we will confirm."}
```

`backend/permissions.py`
```python
def allowed(role, action, caller_vendor="", slot_vendor="", approved_by=None):
    return True  # TEMPORARY: replace before Saturday
```

`backend/approvals.py`
```python
import db

def start(proposal_id):
    db.update("PROPOSAL", proposal_id, status="pending")

def decide(proposal, decision, who):
    if not db.set_status(proposal["id"], "pending", decision):
        return False
    if decision == "approved":
        db.update("BOOKING", proposal["bookingId"], arrival=proposal["newArrival"])
    return True
```

## 8. Check-ins

Meet for 10 minutes at 1 p.m. and 9 p.m.: what works, what is stuck. **If you are stuck for 45 minutes, ask.** Include the exact error text.

## 9. Extra features (only after the main flow works)

| Feature | What it adds | Effort | Owner |
|---|---|---|---|
| Activity log | Who approved which change, and when | Small | Raj |
| Ripple effect | A delay also flags the events that depend on it | Medium | Raj |
| Fog check | Warns about early-morning arrivals on foggy days | Medium | Soham |
| Morning briefing | Each vendor sees today's timings in one card | Small | Nishtha |
| Unconfirmed vendors | Lists vendors who have not confirmed | Small | Raj, Nishtha |
| Hindi replies | Draft reply in the sender's language | Small | Soham |
| Voice notes | Speak instead of pasting (Amazon Transcribe) | Large | Soham |

Pick the activity log first, then either the ripple effect or the fog check.
