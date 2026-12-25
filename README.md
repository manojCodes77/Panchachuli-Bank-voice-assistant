# Panchachuli Bank voice assistant

A voice and chat assistant that helps people open a savings account in their own language. It
explains what is needed, then carries out the steps with the customer. The first languages are
Hindi, English and Gujarati.

Built for the Sarvam Year-End Hackathon, December 2026. Panchachuli Bank is fictional.

## Who it is for

People who find bank forms hard: first-time customers, older people, and anyone more comfortable
speaking an Indian language than filling in an English form.

## How it will work

![Sketch of the planned main screen, with progress on the left and the conversation on the right](docs/main-screen.png)

A customer says "I want to open a savings account". The assistant guides them through seven steps:

1. Mobile number and OTP
2. Account type (savings)
3. Aadhaar verification by number and OTP, with the customer's consent
4. PAN verification by number
5. Personal details
6. Selfie check against the Aadhaar photo
7. Account created

The server will control the order, so the assistant cannot skip a check.

## Status

| Part | State |
|---|---|
| Web page that loads the seven steps from the server | Working |
| Text conversation that completes the steps | Next |
| Voice in and voice out | Planned |
| Aadhaar, PAN and selfie checks | Planned |

The demo will use a mock OTP, a mock bank account and an invented customer.

## Technology

| Part | Technology | State |
|---|---|---|
| Web page | React, TypeScript, Vite, Tailwind CSS | In use |
| Server | Python, FastAPI | In use |
| Conversation | Sarvam `sarvam-105b` | Planned |
| Speech to text | Sarvam `saaras:v4` | Planned |
| Text to speech | Sarvam `bulbul:v4-flash` | Planned |
| Database | MySQL 8 | Planned |
| Identity checks | Deepvue, or an invented sample customer | Planned |

## Folders

```
backend/    FastAPI server, with its own .env
frontend/   React web page, with its own .env
docs/       Screen sketch
```

The two apps are separate. Each has its own dependencies and settings, and they talk only over HTTP.

## Run it

You need [uv](https://docs.astral.sh/uv/) and Node.js 22.12 or newer. These commands are for PowerShell.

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

Run the server tests from `backend` with `uv run pytest`.

## Keys and personal data

- Secret keys belong only in `backend/.env`. Git ignores both `.env` files.
- Everything in `frontend/.env` is visible in the browser, so it must never hold a key.
- Never commit a real Aadhaar number, PAN or photo.
