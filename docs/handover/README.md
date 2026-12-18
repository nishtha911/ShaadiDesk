# Handover: Friday 18 December

Read this, then your own file in this folder.

## Where we are (checked Friday morning)

| Piece | State |
|---|---|
| Website | Live at https://shaadi-desk.amplify.app. It still shows pretend data (`API_URL` is empty in `web/config.js`). |
| API | Deployed. `GET /schedule` answers `503 {"message":"Schedule is pending."}`, which is the placeholder. |
| CORS | Not yet allowing the Amplify site, so the browser cannot call the API from it yet. |
| Dhruv's work | On the branch `feat/p4-day1` (template, deploy script, Cedar). **Not merged into `main`.** |
| Raj's work | Nothing pushed yet (`db.py`, `seed.py`, `api.py`). |
| Soham's work | Nothing pushed yet (`reader.py`). |

## One fix everyone must know: the region is Sydney

The stack runs in **`ap-southeast-2` (Sydney)**, not Mumbai. Some plan files and code snippets still say `ap-south-1`.
- Sign in with `aws login --region ap-southeast-2`.
- Never hard-code a region in code that runs in Lambda. Lambda sets `AWS_REGION` itself.
- When running a script on your own computer, first run `$env:AWS_DEFAULT_REGION = "ap-southeast-2"`.

## Order of work today

1. **Dhruv** opens a pull request for `feat/p4-day1` and merges it, then runs the deploy with the Amplify address (see his file).
2. **Raj** pushes `db.py`, `seed.py` and the schedule part of `api.py`, seeds the table, and shares private links.
3. **Dhruv** points the API at Raj's `api.handler`.
4. **Nishtha** sets `API_URL` and checks `GET /schedule` in the browser.
5. **Soham** finishes `reader.py` with its tests, in parallel.
6. Then the message-to-clash flow: `POST /messages`, `GET /proposals`, approve and reject.

## Rules

- Never commit private links (`#token=...`), passwords or keys.
- Pull before you start: `git pull --rebase`.
- Only one person deploys at a time. Say so in the group chat first.
- If stuck for 45 minutes, post the exact error text in the chat.
- Check-ins at 1 p.m. and 9 p.m.
- Feature freeze: Saturday 10 p.m.
