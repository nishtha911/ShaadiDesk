# Handover: Saturday 19 December, night

## Where we are

| Piece | State |
|---|---|
| Code | Everything is on `feat/p2-api`: schedule, message flow, approval, activity log, new web design. |
| AWS | Deployed on 19 December with direct commands: CloudFormation rejects the CLI sign-in token. Do not rely on `deploy.ps1`; one person changes AWS at a time. |
| Bedrock | **Not available on a free account** (AWS Support, 19 December). We use Gemini only. |
| Message reader | Soham's `reader.py` is merged. With `GEMINI_API_KEY` set it uses Gemini, so the flow works without Bedrock. 20 of 20 test messages passed locally on 19 December (`gemini-3.5-flash-lite`; the prompt was tuned on this same set). Not yet tested on AWS. |
| Website | Connected to the live API. |

## Order of work

1. Deploy `feat/p2-api` (`P4-Dhruv.md`).
2. Set `API_URL`, merge to `main`, test with the private links.
3. Run `backend/seed.py` again just before recording. It clears old messages.
4. Video, writeup, make the repo public, submit before Sunday midnight IST.

## In the writeup

Say that Gemini reads the messages. Do not claim Bedrock. Do not claim Step Functions.
