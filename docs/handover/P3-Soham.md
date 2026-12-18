# Soham (P3): next steps

**Waiting on you:** the message reader. Nothing from you is on GitHub yet, and we don't know if Bedrock works on the team account.

## First: test Bedrock in Sydney
The stack runs in `ap-southeast-2`.

```powershell
aws login --region ap-southeast-2
```

```powershell
aws bedrock-runtime converse --region ap-southeast-2 --model-id global.amazon.nova-2-lite-v1:0 --messages 'role=user,content=[{text=hello}]'
```

Post the result, or the exact error, in the group chat. Dhruv needs it. If the model is not available from Sydney, ask him before changing the model.

## Region fix in `reader.py`
In `docs/plans/P3-Soham.md` the code says `region_name="ap-south-1"`. Change that line to

```python
region_name=os.environ.get("AWS_REGION", "ap-southeast-2"),
```

## Steps
- [ ] Create a branch: `git switch -c feat/p3-reader`
- [ ] Put `backend/reader.py` and `backend/try_reader.py` from your plan in place and run `python backend/try_reader.py`.
- [ ] Write the 20 test messages with the answer you expect for each. Include an attempt to get the budget and an attempt to give the model instructions.
- [ ] Record how many pass. Change the `SYSTEM` text only if the count improves.
- [ ] Wrap the model call in `try` / `except`, so a Bedrock failure returns a question instead of a crash.
- [ ] Push the branch and tell Raj, who calls `read_message`.

## Then
- [ ] Make replies follow the sender's language.
- [ ] The fog check, only if the rest is solid. Credit the weather service you use.
