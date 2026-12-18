# Raj (P2): next steps

**Waiting on you:** the live schedule. The API answers "Schedule is pending" until your `backend/api.py` is deployed. Nothing from you is on GitHub yet.

## Region fix first
The stack is in `ap-southeast-2`. In `backend/db.py`, change

```python
table = boto3.resource("dynamodb", region_name="ap-south-1").Table(
```

to

```python
table = boto3.resource("dynamodb").Table(
```

Lambda sets the region by itself. On your own computer, before running `seed.py`:

```powershell
aws login --region ap-southeast-2
$env:AWS_DEFAULT_REGION = "ap-southeast-2"
```

## Steps
- [ ] Create a branch: `git switch -c feat/p2-api`
- [ ] Write `backend/db.py`, `backend/seed.py` and `backend/api.py` (the `GET /schedule` part first) from `docs/plans/P2-Raj.md`. The table is named `shaadi-desk`.
- [ ] Run `seed.py` against the table, using `https://shaadi-desk.amplify.app` as the site address.
- [ ] Push the branch and tell Dhruv, so he can point the API at `api.handler`.
- [ ] Share `links.txt` privately with the team. Never commit it.
- [ ] After the deploy, test with the coordinator token, then the florist token. The florist must see only flowers and no budget.

## Then
- [ ] `backend/clash.py`, then `POST /messages`, `GET /proposals`, approve and reject. A pasted florist message ("11 baje tak aayenge") should create a proposal with one clash.
- [ ] Test on time, exactly at the limit, and one minute late.
- [ ] Activity log if time allows.

If the API returns "Internal Server Error", read the real error:

```powershell
sam logs --stack-name shaadi-desk --region ap-southeast-2 --tail
```
