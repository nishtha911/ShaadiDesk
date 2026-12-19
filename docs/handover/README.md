# Handover: Saturday 19 December, night

## Where we are

| Piece | State |
|---|---|
| Code | Everything is on `feat/p2-api`: schedule, message flow, approval, activity log, new web design. |
| AWS | **Not deployed since Day 1.** `GET /schedule` still answers `503`. |
| Bedrock | **Blocked for the whole account:** `Operation not allowed` on every model tried, in Sydney and N. Virginia. |
| Message reader | Soham's `reader.py` is merged. With `GEMINI_API_KEY` set it uses Gemini, so the flow works without Bedrock. 20 of 20 test messages passed locally on 19 December (`gemini-3.5-flash-lite`; the prompt was tuned on this same set). Not yet tested on AWS. |
| Website | Still pretend data until `API_URL` is set in `web/config.js`. |

## Order of work

1. Deploy `feat/p2-api` (`P4-Dhruv.md`).
2. Set `API_URL`, merge to `main`, test with the private links.
3. Run `backend/seed.py` again just before recording. It clears old messages.
4. Video, writeup, make the repo public, submit before Sunday midnight IST.

## In the writeup

Say which model really ran. If Bedrock stayed blocked, do not claim it. Do not claim Step Functions.
