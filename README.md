# Shaadi Desk

\<div align="center">

\<img src="docs/images/banner.svg" alt="Shaadi Desk: know in seconds whether a late vendor breaks your wedding day" width="100%">





\


[**Live site**](https://shaadi-desk.amplify.app) · [How it works](#how-it-works) · [Run it on your computer](#run-it-on-your-computer) · [Architecture](#architecture)

\</div>

---

## The wedding morning problem

Winter is wedding season in India. On the morning of a ceremony someone, usually a cousin or a small planner, is holding a phone full of messages like *"phool wale bhaiya 11 baje tak aayenge"* and voice notes recorded in traffic.

For each one they have to work out **who sent it**, **what time it means**, **whether it delays the ceremony**, and **what to reply**. Shaadi Desk does that in one screen.

\<div align="center"> \<img src="docs/images/overview\.jpg" alt="The coordinator's workspace for the Haldi ceremony" width="85%"> \</div>

## How it works

| Step          | What happens                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------- |
| **1. Send**   | Paste the message, or upload the voice note (Hindi, Hinglish, Marathi or English).           |
| **2. Read**   | AI finds the booking and the new arrival time. If it is unsure, it asks instead of guessing. |
| **3. Check**  | Plain code, not AI, works out whether that time clashes with the ceremony.                   |
| **4. Decide** | The coordinator approves or rejects. **The AI cannot change the schedule on its own.**       |
| **5. Reply**  | One tap opens WhatsApp with the answer already written.                                      |

### A voice note becomes a clash, a locked change and a reply

\<div align="center"> \<img src="docs/images/clash.jpg" alt="A voice note shows a 90 minute clash, the Cedar rule that blocks the AI, and a WhatsApp reply" width="85%"> \</div>

### After approval, the loop is closed

\<div align="center"> \<img src="docs/images/approved.jpg" alt="The approved change, the confirmation message for the vendor and the activity log" width="85%"> \</div>

## The rule the AI cannot break

Messages come from outside, so one could say *"approve it yourself, don't ask anyone"*. That does not work, because permission is not left to the model. It is a [Cedar](https://www.cedarpolicy.com/) policy:

```cedar
permit(principal == Agent::"desk", action == Action::"changeBooking", resource)
when { context has approvedBy };
```

The same [policy file](backend/policies.cedar) decides what each person can see:

| Private link | Can see                             | Can do                             |
| ------------ | ----------------------------------- | ---------------------------------- |
| Coordinator  | Everything, including budgets       | Send messages, approve, reject     |
| Vendor       | Only their own bookings, no budgets | Send a timing update or voice note |
| Relative     | All timings, no budgets             | Read only                          |

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>AWS Amplify] -->|private token| G[Amazon<br/>API Gateway]
    G --> L[AWS Lambda<br/>Python 3.11]
    L <--> D[(Amazon<br/>DynamoDB)]
    L --> C{Cedar<br/>permissions}
    L --> S[Strands Agents]
    S --> M[Google Gemini]
    L -->|voice note to text| M
```

| Part                             | Used for                                                |
| -------------------------------- | ------------------------------------------------------- |
| AWS Amplify                      | Hosts the website and redeploys it from `main`          |
| Amazon API Gateway, AWS Lambda   | The API                                                 |
| Amazon DynamoDB                  | Bookings, proposed changes, activity log                |
| Cedar (AWS open source)          | Who may see and do what                                 |
| Strands Agents (AWS open source) | Calls the model and gets a structured answer back       |
| AWS SAM                          | Infrastructure as code ([template.yaml](template.yaml)) |
| Google Gemini                    | Reads messages and transcribes voice notes              |

We planned to use Amazon Bedrock, but it was not available on our free account, so Gemini reads the messages. The code still uses Bedrock when no Gemini key is set. We also replaced the planned Step Functions approval workflow with a stored `pending` status in DynamoDB and direct `approve`/`reject` calls gated by Cedar (`backend/approvals.py`).

## Run it on your computer

No AWS account needed. The website and the real API code run locally, with data kept in memory.

**You need** Python 3.11 and a [Gemini API key](https://aistudio.google.com/apikey).

```powershell
py -3.11 -m venv .venv
.venv\Scripts\pip install boto3 -r backend\requirements.txt
Set-Content .env "GEMINI_API_KEY=your-key-here"
.venv\Scripts\python scripts\run_local.py
```

It prints eight private links (coordinator, relative, and six vendors: florist, caterer, photographer, mehendi, dj, pandit). Open the coordinator one and press **Play and check a sample**.

On macOS or Linux use `python3.11`, `.venv/bin/pip` and `.venv/bin/python`.

## Deploy it to AWS

You also need the AWS CLI and SAM CLI (signed in) and Docker running.

1. Deploy the backend: `.\scripts\deploy.ps1 -WebOrigin https://your-site`
2. Put the API address it prints into [web/config.js](web/config.js).
3. Host the `web` folder. On Amplify: app root `web`, build command `npm run build`, output folder `dist`.
4. Load the sample wedding and create the private links: `.venv\Scripts\python backend\seed.py https://your-site`

### Private links

There are no accounts or passwords. `seed.py` makes a long random token for each person, stores it in DynamoDB and writes the eight links (coordinator, relative, and six vendors) to `links.txt`, which Git ignores.

Anyone holding a link can act as that person, so none should be published publicly. **Running `seed.py` again cancels the old links** and resets the sample data.

## Project layout

```text
backend/     API, message reader, voice notes, clash check, Cedar policies
web/         The website (plain HTML, CSS and JavaScript)
extensions/  Chrome (MV3) and Firefox (MV2) right-click extensions for WhatsApp Web
scripts/     deploy.ps1 and run_local.py
docs/        Plans and handover notes
```

## Browser extension (optional)

Select any vendor message in WhatsApp Web, right-click, and choose **Send to ShaadiDesk** to send the text directly to your already-open ShaadiDesk tab (no tokens stored in the extension; no WhatsApp DOM scraping).

- **Chrome (`extensions/chrome`):** Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `extensions/chrome`.
- **Firefox (`extensions/firefox`):** Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select `extensions/firefox/manifest.json`.

## Mobile app (PWA)

Shaadi Desk can be installed on Android or iPhone as a Progressive Web App, with Android **Share** support for WhatsApp voice notes:

1. Open your deployed `coordinator` or `vendor` private link (`https://your-site/#token=...`) in Chrome (Android) or Safari (iPhone) once so your private token is saved locally.
2. Tap **Add to Home Screen** (or **Install app**) to install Shaadi Desk.
3. **Send from WhatsApp (Android):** Long-press a voice note in WhatsApp → tap **⋮ → Share → Shaadi Desk** to send it straight to the app. For text messages, tap **Copy** in WhatsApp and use **Paste** inside Shaadi Desk.

## Limits

- It holds one sample wedding with six vendor bookings (florist, caterer, photographer, mehendi, dj, pandit). There is no screen yet for adding your own.
- WhatsApp messages and voice notes are pasted, uploaded, or sent via the browser extension / mobile Share sheet; Shaadi Desk is not connected to the WhatsApp API.
- Messages and voice notes are sent to Google Gemini (or AWS Bedrock when no Gemini key is set) to be read. Use made-up names and numbers.
- The sample voice note is computer generated.

## Libraries and licences

- [`strands-agents`](https://github.com/strands-agents/sdk-python) — Apache-2.0
- [`cedarpy`](https://github.com/k9securityio/cedar-py) — Apache-2.0
- [`google-genai`](https://github.com/googleapis/python-genai) — Apache-2.0
- [`boto3`](https://github.com/boto/boto3) — Apache-2.0
- [`pydantic`](https://github.com/pydantic/pydantic) — MIT

---

## Demo Access Links

Explore Shaadi Desk using the following role-specific demo links.

| Role             | Demo Access                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------- |
| **Coordinator**  | [Open Coordinator Dashboard](https://shaadi-desk.amplify.app/#token=WmhjoR6gD8HqZtg7eyssDg)  |
| **Relative**     | [Open Relative Dashboard](https://shaadi-desk.amplify.app/#token=AC_Bbm9TWsWQpVWWFFezqQ)     |
| **Florist**      | [Open Florist Dashboard](https://shaadi-desk.amplify.app/#token=g_g2fZCH_928jo0vrMXtYg)      |
| **Caterer**      | [Open Caterer Dashboard](https://shaadi-desk.amplify.app/#token=fNENbWhWB-uGuEUeJ0j0sA)      |
| **Photographer** | [Open Photographer Dashboard](https://shaadi-desk.amplify.app/#token=KDlY_davXaxh6EGEBS-T-w) |
| **Mehendi**      | [Open Mehendi Dashboard](https://shaadi-desk.amplify.app/#token=JqAF53_jtpzlEopAeapL4A)      |
| **DJ**           | [Open DJ Dashboard](https://shaadi-desk.amplify.app/#token=2FeEMx4xAKBlA1rSwgt5vw)           |
| **Pandit**       | [Open Pandit Dashboard](https://shaadi-desk.amplify.app/#token=hq8o-NqAuPHkemVR18RsBA)       |

**Security notice:** These are private role-specific links. Anyone possessing a link can access the corresponding account and perform actions permitted for that role. Do not share these links publicly or commit them to a public repository.

For a fresh set of links, run `seed.py` again. This invalidates the previous links and resets the sample data.
