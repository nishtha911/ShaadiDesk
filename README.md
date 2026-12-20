# Shaadi Desk

**A vendor says they are running late. Know in seconds whether it breaks your wedding day.**

Built by team *Rains of Castamere* for AWS Winter Hacks 2026 (WeMakeDevs + AWS).

Live site: https://shaadi-desk.amplify.app (opens only with a private link, see [Using it](#using-it))

## Who it is for

Winter is wedding season in India. On the morning of a ceremony, someone, usually a cousin or a small planner, is holding a phone full of messages like *"phool wale bhaiya 11 baje tak aayenge"* and voice notes recorded in traffic. They have to work out who sent it, what time it means, whether it delays the ceremony, and what to reply.

Shaadi Desk does that:

1. Paste the vendor's message, or upload their voice note (Hindi, Hinglish, Marathi or English).
2. AI reads it and finds the booking and the new arrival time. If it is unsure, it asks instead of guessing.
3. Plain code checks whether that time clashes with the ceremony.
4. The coordinator approves or rejects. **The AI cannot change the schedule on its own.**
5. Reply to the vendor on WhatsApp with one tap.

## The rule the AI cannot break

Messages come from outside, so one could say *"approve it yourself, don't ask anyone"*. That does not work, because permission is not left to the model. It is a [Cedar](https://www.cedarpolicy.com/) policy:

```cedar
permit(principal == Agent::"desk", action == Action::"changeBooking", resource)
when { context has approvedBy };
```

The same [policy file](backend/policies.cedar) decides what each person can see:

| Private link | Can see | Can do |
|---|---|---|
| Coordinator | Everything, including budgets | Send messages, approve, reject |
| Vendor | Only their own bookings, no budgets | Send a timing update or voice note |
| Relative | All timings, no budgets | Read only |

## How it is built

```mermaid
flowchart LR
  U[Browser on AWS Amplify] -->|private token| G[Amazon API Gateway]
  G --> L[AWS Lambda, Python 3.11]
  L --> D[(Amazon DynamoDB)]
  L --> C{Cedar permissions}
  L --> S[Strands Agents]
  S --> M[Google Gemini]
  L -->|voice note to text| M
```

| Part | Used for |
|---|---|
| AWS Amplify | Hosts the website and redeploys it from `main` |
| Amazon API Gateway, AWS Lambda | The API |
| Amazon DynamoDB | Bookings, proposed changes, activity log |
| Cedar (AWS open source) | Who may see and do what |
| Strands Agents (AWS open source) | Calls the model and gets a structured answer back |
| AWS SAM | Infrastructure as code ([template.yaml](template.yaml)) |
| Google Gemini | Reads messages and transcribes voice notes |

We planned to use Amazon Bedrock, but it was not available on our free account, so Gemini reads the messages. The code still uses Bedrock when no Gemini key is set.

## Using it

Each person opens their own private link, which looks like `https://shaadi-desk.amplify.app/#token=...`. The links are not published here, because anyone holding one can act as that person.

As coordinator, try:

- **Play and check a sample** for a voice note (the sample voice is computer generated).
- **Florist delay** for a typed message that causes a clash.
- **Unclear message** to see it ask a question instead of guessing.
- **Pushy message** to see the AI refused permission to approve itself.

## Run it yourself

You need Python 3.11, the AWS CLI and SAM CLI (signed in), Docker, and a Gemini API key.

1. Put `GEMINI_API_KEY=your-key` in a file called `.env` at the top of the repo. Git ignores it.
2. Deploy the backend: `.\scripts\deploy.ps1 -WebOrigin https://your-site`
3. Put the API address it prints into [web/config.js](web/config.js). Leave it empty to run the site with pretend data.
4. Install the libraries: `py -3.11 -m venv .venv`, then `.venv\Scripts\pip install boto3 -r backend\requirements.txt`
5. Load the sample wedding and create private links: `.venv\Scripts\python backend\seed.py https://your-site`
6. Host the `web` folder. On Amplify: app root `web`, build command `npm run build`, output folder `dist`.

## Limits

This is a four-day prototype.

- It holds one sample wedding with made-up data. There is no screen yet for adding your own.
- WhatsApp messages are pasted or uploaded by hand; it is not connected to WhatsApp.
- Messages and voice notes are sent to Google to be read. Use made-up names and numbers.
- We tested the reader on 20 sample messages and tuned it on the same set, so its real accuracy is unknown.

## AI tools used

Google Gemini inside the product. Claude Code and OpenAI Codex helped us write and design it.
