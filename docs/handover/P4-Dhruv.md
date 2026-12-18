# Dhruv (P4): next steps

## 1. Deploy the schedule (now)

`feat/p2-api` points `ApiFunction` at `api.handler` and removes your placeholder, as its comment asked. Start Docker Desktop, then:

```powershell
git fetch
```

```powershell
git switch feat/p2-api
```

```powershell
.\scripts\deploy.ps1 -WebOrigin https://shaadi-desk.amplify.app
```

Always pass `-WebOrigin`. Without it the live site is blocked from the API.

Check it. Without a token you should now get `401`, not `503`:

```powershell
curl.exe -i https://htmwrhjo6j.execute-api.ap-southeast-2.amazonaws.com/schedule
```

- [ ] Tell Nishtha it is deployed.
- [ ] Merge `feat/p2-api` into `main` once it works.

## 2. Make the message flow work

`api.py` already has the code for all four routes. It needs these from you:

- [ ] `backend/approvals.py`: start with the simple version in `docs/plans/00-team-setup.md`, section 7. Move to Step Functions after it works.
- [ ] `backend/policies.cedar`: add `submitMessage`, `viewProposals` and `decideProposal` for the coordinator, and `submitMessage` for vendors. Today Cedar refuses all of them.
- [ ] `backend/permissions.py`: use the version in `docs/plans/P4-Dhruv.md` before Step Functions. The current one ignores `approved_by` and cannot act as the agent.
- [ ] `backend/requirements.txt`: add `strands-agents`.
- [ ] `template.yaml`:
  - routes `POST /messages`, `GET /proposals`, `POST /proposals/{id}/approve`, `POST /proposals/{id}/reject` (in both `DefinitionBody` and the function `Events`)
  - `POST` in the CORS allowed methods
  - `dynamodb:PutItem` and `dynamodb:UpdateItem` on the table
  - `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream`
  - environment variable `MODEL_ID: global.amazon.nova-2-lite-v1:0`
- [ ] Deploy after Soham's `reader.py` is in, then tell Nishtha.

## 3. Then

- [ ] Add Soham to the AWS project, if Soham cannot sign in yet.
- [ ] Step Functions approval. If it is not working by Saturday 6 p.m., keep the simple version and leave Step Functions out of the writeup.
- [ ] Video and submission checklist. The GitHub repo is private: make it public before submitting.
