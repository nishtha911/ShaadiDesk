# P4 Day 1 implementation guide

**Owner** Dhruv (P4) · **Project milestone** Day 1, Thursday 17 December 2026 · **AWS Region** `ap-southeast-2` (Sydney)

P4 delivers a repeatable SAM deployment, scoped IAM execution roles, and a deployed Lambda that evaluates a Cedar policy. The team finishes Day 1 when Nishtha's hosted page displays Raj's seeded DynamoDB schedule through API Gateway.

## Starting point

`origin/feat/p1-web-day1` (`317c294`) is already merged into `main` (`1876173`). Start from `main`. The frontend is checked in, and [`web/config.js`](../../web/config.js) still has an empty `API_URL`, so it serves sample data. The repo contains no SAM template, backend source, or Amplify URL at this revision. Confirm the hosted URL with Nishtha.

The attached *ShaadiDesk.pdf* (§§3–4) sets the Day 1 milestone. The [shared team contract](00-team-setup.md#7-the-contract-do-not-change-without-telling-everyone) supplies the request and response shapes. The [P1 plan](P1-Nishtha.md) schedules the API switch for Friday, and the [P2 plan](P2-Raj.md) places the full handler under Friday. For the PDF's Day 1 milestone, pull forward only the read-only `GET /schedule` handler and the frontend schedule hookup. The proposal, clash, and approval features keep their later milestones.

## Dependencies and handoffs

| Owner | What they need from P4 | What P4 needs from them | When it matters |
| --- | --- | --- | --- |
| **Nishtha (P1)** | `ApiUrl` without a trailing slash, CORS for her site origin, and confirmation that the seeded API works | Amplify URL and a redeploy with `API_URL` set. Raj shares the private test link separately. | Hosting can proceed in parallel. The URL and redeploy are needed for the browser sign-off. |
| **Raj (P2)** | AWS access, `TableName`, Sydney region (`ap-southeast-2`), the `pk` / `sk` key contract, and the Cedar helper interface | `backend/api.py` with `api.handler`, plus `backend/db.py`, `backend/seed.py`, seed confirmation, and private role links for smoke tests | Raj can code in parallel and seeds once P4 creates the table. His handler and data are required for the live schedule. |
| **Soham (P3)** | Team AWS access and confirmation of the agreed Bedrock model ID and region | Bedrock test result or exact error for the shared account check | His reader and message fixtures can proceed in parallel. The SAM stack, Cedar spike, and schedule route have no dependency on `reader.py`. |

**First handoff** Give Raj the deployed table name and region. **Second handoff** After Raj seeds and the API passes, give Nishtha the base `ApiUrl` and confirm her Amplify origin. Keep the private `#token=...` links in the team's private channel and out of screenshots, Git, and shared logs.

## 1. Check AWS access and agree on the interface

- [ ] Sign in to the shared AWS account with your team identity and temporary CLI credentials. Verify the account and region before deploying. Make sure Raj can seed the demo table and Soham can test Bedrock. Use [the AWS CLI sign-in instructions](https://docs.aws.amazon.com/cli/latest/userguide/cli-authentication-short-term.html) for the team's sign-in method.
- [ ] Confirm the team's $10 monthly budget alert and its recipient. Ask Soham for the result of the [first-hour Bedrock test](00-team-setup.md#4-test-bedrock-before-writing-anything) using the team's agreed model and synthetic input. Track Bedrock access issues alongside the schedule work. [AWS Budgets setup](https://docs.aws.amazon.com/cost-management/latest/userguide/bcm-lite-use-budget.html)
- [ ] Agree with Raj on `api.handler`, `TABLE_NAME`, string keys `pk` and `sk`, and `GET /schedule` returning JSON `{ "role": "…", "events": [], "bookings": [] }`. The frontend takes the role token from `#token=...` and sends it in `x-role-token`. Raj resolves the role and vendor ID on the server from the seeded token record.
- [ ] Confirm tool access in PowerShell. Start Docker Desktop before the container build.

```powershell
aws --version
aws sts get-caller-identity --region ap-southeast-2
sam --version
docker info
```

## 2. Build and deploy the SAM stack

Use the [P4 plan's SAM example](P4-Dhruv.md#thursday-first-deploy) as a starting point. Implement the following Day 1 resources in `template.yaml`.

| Resource | Implementation |
| --- | --- |
| `Table` | One on-demand DynamoDB table named `shaadi-desk`, with `pk` as the hash key and `sk` as the range key, both strings. P4 provisions it. Raj owns the item layout and seed script. |
| `Http` | `AWS::Serverless::HttpApi` with a `$default` stage and a `GET /schedule` integration for `ApiFunction`. Define a string parameter `WebOrigin` with default `http://localhost:8000` and override it with Nishtha's Amplify origin when available. Declare inline `DefinitionBody` and set `CorsConfiguration.AllowOrigins: [!Ref WebOrigin]`. Allow `GET` and the `content-type` and `x-role-token` request headers. [SAM HTTP API](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-resource-httpapi.html) · [API Gateway CORS](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-cors.html) |
| `ApiFunction` | Python `3.11`, `x86_64`, `CodeUri: backend/`, `TABLE_NAME: !Ref Table`. Set `Handler: api.handler` on integration. If Raj's handler is pending, point the first deploy at `schedule_placeholder.handler` in a temporary P4 file that returns JSON with HTTP `503` and a message saying the schedule is pending. Remove it after switching to Raj's handler. |
| `CedarSpikeFunction` | Python `3.11`, `x86_64`, `CodeUri: backend/`, `Handler: cedar_smoke.handler`. Run by direct IAM-authorized invocation. Omit HTTP events and function URLs for this function. |
| `Outputs` | `ApiUrl` from `!Sub 'https://${Http}.execute-api.${AWS::Region}.${AWS::URLSuffix}'`, `TableName` from `!Ref Table`, and `CedarSpikeFunctionName` from `!Ref CedarSpikeFunction`. |

Let SAM create separate Lambda execution roles. Give `ApiFunction` CloudWatch Logs access plus `dynamodb:GetItem` and `dynamodb:Query` scoped to `!GetAtt Table.Arn`. The Cedar function only needs log permissions. Raj's seed runs with his team AWS identity and table-scoped write access. The deployer uses the team's deployment identity with permission to create or pass the Lambda execution roles. Keep Bedrock, Step Functions, and mutation-route permissions for the changes that use them. [Lambda execution roles](https://docs.aws.amazon.com/lambda/latest/dg/lambda-intro-execution-role.html)

## 3. Implement the Cedar spike

- [ ] Add `cedarpy==4.12.2` to `backend/requirements.txt`. Coordinate any additional backend packages with their owners. Build in a Linux container so the deployed Python 3.11 package includes the correct native extension. [Cedar package and API](https://github.com/k9securityio/cedar-py#authorizing-access-with-cedar-policies-in-python) · [SAM container builds](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-using-build.html)
- [ ] Add `backend/policies.cedar` with the Day 1 read rules. The vendor rule checks that the authenticated vendor ID is present and matches the booking. Cedar denies requests without a matching permit.

```cedar
permit(
    principal == Role::"coordinator",
    action in [Action::"viewSlot", Action::"viewBudget"],
    resource
);
permit(principal == Role::"relative", action == Action::"viewSlot", resource);
permit(principal == Role::"vendor", action == Action::"viewSlot", resource)
when { context.callerVendor != "" && context.callerVendor == context.slotVendor };
```

- [ ] Add the `allowed` helper in `backend/permissions.py`. Raj calls it after resolving the token. Use `viewSlot` for each booking and `viewBudget` before returning its budget. Preserve the `approved_by` argument for Day 2. Keep the policy check in the deployed read path.

```python
from pathlib import Path

from cedarpy import is_authorized

POLICIES = Path(__file__).with_name("policies.cedar").read_text(encoding="utf-8")


def allowed(role, action, caller_vendor="", slot_vendor="", approved_by=None):
    request = {
        "principal": f'Role::"{role}"',
        "action": f'Action::"{action}"',
        "resource": 'Wedding::"demo"',
        "context": {"callerVendor": caller_vendor, "slotVendor": slot_vendor},
    }
    return is_authorized(request, POLICIES, []).allowed
```

- [ ] Add `backend/cedar_smoke.py` and deploy it with the stack. The invocation should show both an allow and a deny, using the same helper Raj calls.

```python
from permissions import allowed


def handler(event, context):
    results = {
        "vendorOwnBooking": allowed("vendor", "viewSlot", "florist", "florist"),
        "vendorOtherBooking": allowed("vendor", "viewSlot", "florist", "caterer"),
        "vendorBudget": allowed("vendor", "viewBudget", "florist"),
    }
    expected = {"vendorOwnBooking": True, "vendorOtherBooking": False, "vendorBudget": False}
    if results != expected:
        raise RuntimeError(f"Unexpected Cedar decisions: {results}")
    return results
```

## 4. Make deployment repeatable

Put this in `scripts/deploy.ps1`. Run it from the checkout using the active AWS profile, with one teammate coordinating stack deployments. Review the CloudFormation changeset before applying it. [SAM validation](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-using-validate.html) · [SAM deploy options](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-deploy.html)

```powershell
param([string]$WebOrigin = 'http://localhost:8000')

$Region = 'ap-southeast-2'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    sam validate --lint --template-file template.yaml --region $Region
    if ($LASTEXITCODE -ne 0) { throw 'SAM validation failed.' }

    sam build --use-container --template-file template.yaml
    if ($LASTEXITCODE -ne 0) { throw 'SAM build failed.' }

    $DeployOptions = @(
        '--template-file', '.aws-sam/build/template.yaml',
        '--stack-name', 'shaadi-desk', '--region', $Region,
        '--resolve-s3', '--capabilities', 'CAPABILITY_IAM',
        '--confirm-changeset', '--no-fail-on-empty-changeset',
        '--parameter-overrides', "ParameterKey=WebOrigin,ParameterValue=$WebOrigin"
    )
    sam deploy @DeployOptions
    if ($LASTEXITCODE -ne 0) { throw 'SAM deployment failed.' }
} finally {
    Pop-Location
}
```

Run `.\scripts\deploy.ps1` for the initial local-origin stack. For each hosted deploy, run `.\scripts\deploy.ps1 -WebOrigin $AmplifyOrigin` with the site's scheme and hostname, without any trailing slash, path, or role token. Use the same stack for both deployments. If the table already exists in the team account, verify its stack ownership with Raj before trying to create another one.

```powershell
aws cloudformation describe-stacks --stack-name shaadi-desk --region ap-southeast-2 --query 'Stacks[0].Outputs' --output table
```

## 5. Verify the deployed backend and hand off to P1

1. **Cedar.** Set `$CedarFunctionName` from `CedarSpikeFunctionName` above and invoke the deployed Lambda. Expect no `FunctionError` in the CLI output and `true`, `false`, `false` for the three named cases in the result file. A CLI status of `200` confirms the invocation request reached Lambda. [AWS Lambda invoke](https://docs.aws.amazon.com/cli/latest/reference/lambda/invoke.html)

   ```powershell
   aws lambda invoke --region ap-southeast-2 --function-name $CedarFunctionName .aws-sam/cedar-result.json
   Get-Content -LiteralPath '.aws-sam/cedar-result.json'
   ```

2. **Seed and schedule.** Hand the table name to Raj so he can run `backend/seed.py` against the Sydney stack and share the private test links. Deploy `api.handler` with his changes. Set `$ApiUrl` to the stack output. `GET /schedule` without a token should return `401`. A coordinator token should return `200` with Haldi at `10:00` and the florist's arrival at `09:00`. Check another role as well. The florist token should see only its own bookings, with no `budget` field.

   ```powershell
   curl.exe -i "$ApiUrl/schedule"
   $CoordinatorToken = Read-Host -MaskInput 'Coordinator token from the private test link'
   Invoke-RestMethod -Uri "$ApiUrl/schedule" -Headers @{ 'x-role-token' = $CoordinatorToken }
   Remove-Variable CoordinatorToken
   ```

   Use PowerShell 7 for the masked prompt. A temporary `503` means the placeholder is deployed and the schedule is still pending.

3. **Browser.** Ask Nishtha to set `API_URL` in [`web/config.js`](../../web/config.js), redeploy, and test with Raj's private coordinator link. The [current frontend](../../web/app.js) automatically requests `GET /proposals` for a coordinator, and the paste button calls `POST /messages`. Coordinate with Nishtha to skip the proposal request and disable live paste until the Day 2 routes are available. In browser DevTools, confirm that `GET /schedule` calls the deployed API, returns `200`, and renders Raj's seed data. Check for a booking beyond the mock florist entry, such as `caterer-haldi` from Raj's documented seed.

| Symptom | First check |
| --- | --- |
| Stack creation fails | Read the first CloudFormation `CREATE_FAILED` event. Confirm the expected account, region, table ownership, and deployment permissions. If the team uses the PDF's console fallback, record the resources and how to reconcile them with SAM before the next deploy. |
| Cedar import or Lambda `5xx` | Inspect `sam logs -n CedarSpikeFunction --stack-name shaadi-desk --region ap-southeast-2 --tail` for Cedar, or use `-n ApiFunction` for schedule errors. Check Python version, CPU architecture, and the container build before redeploying. |
| API succeeds from PowerShell and fails in browser | Inspect the browser's `OPTIONS` preflight. Compare the deployed allowed origin to the exact Amplify origin and verify `x-role-token` and `content-type` are allowed. |
| Schedule is empty or returns `401` with a test link | Confirm that Raj seeded the table named in this stack's `TableName`, opened the right hosted URL, and is using the corresponding token. |

## Day 1 sign-off

- [ ] **P4 deploy:** SAM validation and build pass. The stack is deployed in Sydney, the script is repeatable, and outputs and execution-role scopes are verified.
- [ ] **P4 Cedar:** Direct invocation of the deployed Lambda records the expected allow and deny results.
- [ ] **P2 handoff:** Raj confirms the seed and the authenticated schedule checks pass against the actual stack.
- [ ] **P1 handoff:** The hosted web page shows the DynamoDB-backed seed through `GET /schedule`. Record the stack name, API base URL, and hosted URL in the team handoff, with private role links sent separately.

Day 2 starts the full Cedar role and action policy and the Step Functions approval flow. Day 3 extends enforcement across reads and writes. Carry forward the shared rule that `approvedBy` comes from the authenticated coordinator identity, and that schedule changes require approval.
