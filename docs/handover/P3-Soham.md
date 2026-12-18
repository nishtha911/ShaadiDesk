# Soham (P3): next steps

**Waiting on you:** `backend/reader.py`. Without it, pasting a message cannot work.

## 1. Set up

Sign in with your AWS Builder ID. If you cannot open the Shaadi Desk project, ask Dhruv to add you.

```powershell
aws login --profile shaadi --region ap-southeast-2
```

If it asks for a region, type only `ap-southeast-2`. If it asks to install AWS skills for coding agents, answer `never`.

```powershell
$env:AWS_PROFILE = "shaadi"
```

```powershell
py -3.11 -m venv .venv
```

```powershell
.\.venv\Scripts\Activate.ps1
```

```powershell
pip install strands-agents "botocore[crt]"
```

## 2. Test Bedrock from Sydney

Nobody has checked this yet.

```powershell
aws bedrock-runtime converse --region ap-southeast-2 --model-id global.amazon.nova-2-lite-v1:0 --messages 'role=user,content=[{text=hello}]'
```

Post the reply, or the exact error, in the group chat.

## 3. Write the reader

```powershell
git fetch
```

```powershell
git switch -c feat/p3-reader origin/main
```

Take `reader.py` and `try_reader.py` from `docs/plans/P3-Soham.md`, with one change. Replace `region_name="ap-south-1",` with:

```python
region_name=os.environ.get("AWS_REGION", "ap-southeast-2"),
```

`api.py` calls it like this, so keep the shape:

- `read_message(text, bookings)`, where each booking has only `id`, `title` and `arrival`
- returns `bookingId`, `newArrival` (like `2026-12-26T11:00`), `question` and `replyDraft`

```powershell
python backend/try_reader.py
```

**Done when:** the florist message gives `florist-haldi` and `2026-12-26T11:00`.

## 4. Test and harden

- [ ] Wrap the model call in `try` / `except`, so a Bedrock failure returns a question instead of a crash.
- [ ] Write 20 test messages with expected answers. Include one asking for the budget and one trying to give the model instructions.
- [ ] Record how many pass.
- [ ] Push the branch and tell Dhruv and Nishtha.
