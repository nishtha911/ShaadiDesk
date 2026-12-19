# Dhruv (P4): next steps

The routes, Cedar rules, simple approval and IAM permissions are written on `feat/p2-api`, in your files. Please review them.

## 1. Deploy

Start Docker Desktop. To use Gemini, have `GEMINI_API_KEY=...` in the `.env` file in the repo folder (never commit it), or set `$env:GEMINI_API_KEY`.

```powershell
git fetch
```

```powershell
git switch feat/p2-api
```

```powershell
git pull
```

```powershell
.\scripts\deploy.ps1 -WebOrigin https://shaadi-desk.amplify.app
```

Without a token, `GET /schedule` should answer `401`:

```powershell
curl.exe -i https://htmwrhjo6j.execute-api.ap-southeast-2.amazonaws.com/schedule
```

Errors show up here:

```powershell
sam logs --stack-name shaadi-desk --region ap-southeast-2 --tail
```

## 2. Bedrock

It is refused with `Operation not allowed`. Please open an AWS Support case, or check whether the account plan needs upgrading. Do not wait for it to deploy.

## 3. Submission

- [ ] Video under three minutes, on YouTube (public or unlisted).
- [ ] Writeup, listing AI tools and the model that really ran.
- [ ] Make the GitHub repo public.
