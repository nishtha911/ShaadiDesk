# Dhruv (P4): next steps

**Done:** the stack is deployed in `ap-southeast-2` and the Amplify site is live at https://shaadi-desk.amplify.app. Your work is on `feat/p4-day1` and is **not yet on `main`**, so nobody else can see the template.

## Now
- [ ] Open a pull request for `feat/p4-day1` and merge it.
- [ ] Deploy with the site address so the browser can call the API. The address has no `/` at the end:

```powershell
.\scripts\deploy.ps1 -WebOrigin https://shaadi-desk.amplify.app
```

- [ ] Check it from the site's address. A header `access-control-allow-origin` should appear:

```powershell
curl.exe -i -H "Origin: https://shaadi-desk.amplify.app" https://htmwrhjo6j.execute-api.ap-southeast-2.amazonaws.com/schedule
```

- [ ] Tell Raj the table name (`shaadi-desk`), the region (Sydney) and that his seed can run.
- [ ] Update `docs/plans/P4-Day-1-Implementation.md`. It says Mumbai, but the stack is in Sydney.

## When Raj pushes `api.py`
- [ ] Merge his branch, switch `ApiFunction` from `schedule_placeholder.handler` to `api.handler`, deploy, and remove the placeholder.
- [ ] Check: no token gives 401, the coordinator link gives 200 with Haldi at 10:00, and the florist link has no budget.

## Before the message flow works
- [ ] Add the routes `POST /messages`, `GET /proposals`, `POST /proposals/{id}/approve` and `POST /proposals/{id}/reject`.
- [ ] Add `POST` to the CORS allowed methods. Today only `GET` is allowed, so the browser will block the paste box.
- [ ] Give `ApiFunction` Bedrock access, and DynamoDB write access.
- [ ] Replace the Day 1 policy file with the full one from `docs/plans/P4-Dhruv.md`.

## Then
- [ ] Step Functions approval flow. If it is not working by Saturday 6 p.m., keep the simple approve call and leave Step Functions out of the writeup.
- [ ] Remove every stand-in, above all any `return True` in permissions.
- [ ] Video and submission checklist.
