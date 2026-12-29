# Panchachuli Bank voice assistant

A voice and chat assistant that helps people open a savings account in their own language. It
explains what is needed, then carries out the steps with the customer. It works in 11
languages: Hindi, English, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi and
Odia.

Built for the Sarvam Year-End Hackathon, December 2026. Panchachuli Bank is fictional.

## Who it is for

People who find bank forms hard: first-time customers, older people, and anyone more comfortable
speaking an Indian language than filling in an English form.

## How it works

A customer says "I want to open a savings account". The assistant guides them through seven steps:

1. Mobile number and OTP
2. Account type (savings)
3. Aadhaar verification by number and OTP, with the customer's consent
4. PAN verification by number
5. Personal details
6. Selfie check against the Aadhaar photo
7. Account created

The AI agent keeps track of the steps and chooses what to do next. The customer can ask banking questions
in between, or give details in another order. The server refuses to open the account until every check
has passed.

## Status

| Part | State |
|---|---|
| Conversation that opens an account, in 11 languages, also mixed with English | Working |
| Banking questions, while refusing personal requests such as weather or calculations | Working |
| Bank home page that leads to Asha | Working |
| Mic that writes speech into the message bar, to correct before sending | Working |
| Live conversation: Asha listens and answers aloud | Working |
| Animation and account page after opening | Working, with an invented balance and payments |
| Selfie camera and MySQL storage | Working |
| Aadhaar, PAN and selfie checks with an invented sample customer | Working |
| Aadhaar and selfie checks through Deepvue | Working |
| PAN check with name and birth date through Deepvue | Written, not yet tested with a real PAN |
| SMS for the mobile OTP | Not connected, shown on screen |

The demo uses a mock OTP, a mock bank account and an invented customer. With the sample customer, the
selfie is not really compared with a photo. The server never stores full Aadhaar or PAN numbers.

## How Sarvam is used

For each message, `sarvam-105b` decides whether to run a tool, such as checking a PAN. The server runs the
tool, and `sarvam-105b-conversations` writes the reply. Sarvam's language identification chooses the
language and script of the reply. Saaras turns speech into text and keeps mixed Hindi and English as
spoken. In a live conversation, Bulbul speaks the reply.

## Technology

| Part | Technology | State |
|---|---|---|
| Web page | React, TypeScript, Vite, Tailwind CSS | In use |
| Server | Python, FastAPI | In use |
| Conversation | Sarvam `sarvam-105b` for actions, `sarvam-105b-conversations` for replies | In use |
| Speech to text | Sarvam `saaras:v4` | In use |
| Text to speech | Sarvam `bulbul:v4-flash` | In use |
| Database | MySQL 8 | In use |
| Identity checks | Deepvue, or an invented sample customer | In use with the sample customer |

## Folders

```
backend/    FastAPI server, with its own .env
frontend/   React web page, with its own .env
```

The two apps are separate. Each has its own dependencies and settings, and they talk only over HTTP.

## Run it

You need [uv](https://docs.astral.sh/uv/), Node.js 22.12 or newer, and MySQL 8.

Put your Sarvam key, MySQL user and MySQL password in `backend/.env`. The server creates the database
and table itself. The commands
below are for PowerShell.

Start the server, from the project folder:

```powershell
cd backend
copy .env.example .env
uv sync
uv run uvicorn app.main:app --reload
```

In a second window, from the project folder, start the web page:

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. Skip a `copy` command if that `.env` already exists, because it would
replace your settings.

Restart the server after changing `.env`. `backend/README.md` explains the server and its routes.

Run the server tests from `backend` with `uv run pytest`.

## Real Aadhaar and PAN checks need your own Deepvue credentials

The live site and the default settings use demo data only. No real Aadhaar or PAN is looked up, and no
Deepvue key comes with this project.

To check real Aadhaar and PAN details, run your own copy with your own [Deepvue](https://deepvue.tech)
account, and set these in `backend/.env`:

```
IDENTITY_MODE=deepvue
DEEPVUE_CLIENT_ID=your own client ID
DEEPVUE_CLIENT_SECRET=your own client secret
DEEPVUE_BASE_URL=https://production.deepvue.tech
```

Deepvue also answers only servers it knows, so allow your server's public IP address in your Deepvue
account ([guide](https://docs.deepvue.ai/ip-whitelisting)). Until then Asha asks customers to try again
later, and the server log shows `IP_NOT_ALLOWLISTED`.

Then restart the server. The "Demo only" note disappears from the website. These checks
look up real people and use credits from your Deepvue account, so check only your own details, or those
of someone who has agreed.

## Keys and personal data

- Secret keys belong only in `backend/.env`. Git ignores both `.env` files.
- Everything in `frontend/.env` is visible in the browser, so it must never hold a key.
- Never commit a real Aadhaar number, PAN or photo.
