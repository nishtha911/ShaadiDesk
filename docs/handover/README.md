# Handover: Friday 18 December, afternoon

Read this, then your own file in this folder.

## Where we are

| Piece | State |
|---|---|
| Website | Live at https://shaadi-desk.amplify.app, still on pretend data. A new design is on `design/mock-ui`, not merged. |
| API | Deployed, but still the old placeholder: `GET /schedule` answers `503 Schedule is pending`. |
| Schedule code | Written, on `feat/p2-api` (`db.py`, `seed.py`, `clash.py`, `api.py`). **Needs a deploy.** |
| Sample wedding | Loaded into the table. Nishtha shares the private links outside Git. |
| Message reader | `reader.py` is not on GitHub yet. |
| Approval | `approvals.py`, the Day 2 routes and Cedar rules are not there yet. |

Nishtha is covering Raj today.

## Order of work

1. **Dhruv** deploys `feat/p2-api`.
2. **Nishtha** checks the live schedule and connects the website.
3. **Soham** pushes `reader.py`, in parallel.
4. **Dhruv** adds the routes, rules and simple approval, then deploys.
5. **Nishtha** turns on the message routes in the website.

## For everyone

- Region: `ap-southeast-2` (Sydney). Some older plan files say Mumbai.
- Python 3.11.9: use `py -3.11`. Older plan files say 3.13.
- Never commit private links (`#token=...`), passwords or keys.
- Only one person deploys at a time. Say so in the group chat first.
- Feature freeze: Saturday 10 p.m.
