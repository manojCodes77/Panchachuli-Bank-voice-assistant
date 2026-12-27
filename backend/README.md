# Panchachuli Bank server

A FastAPI server with one AI agent, "Asha", who works like a bank employee. She opens
savings accounts and answers banking questions, and politely refuses anything else. She decides what to verify next; no route or code fixes the order.

## Folders (MVC)

```
app/
  main.py        Starts the server
  config.py      Reads .env
  models.py      Model: the customers table in MySQL
  views.py       View: the JSON that comes in and goes out
  controllers/   Controller: the routes
    chat.py          Text, voice and selfie
    verification.py  One route per check
  services/      The work behind the controllers
    agent.py         The agent: what she is told, her tools, and how she uses Sarvam
    verification.py  Mobile, Aadhaar, PAN and selfie checks
    speech.py        Speech to text, and text to speech
postman/         Postman collection with a sample selfie and voice recording
tests/           Run with: uv run pytest
```

## How the agent works

1. The customer's message arrives at `POST /api/chat`.
2. Sarvam sees the conversation, what is already verified, and a list of tools. It picks a tool or none.
3. The server runs the tool, such as `verify_pan`, and gives Sarvam the result.
4. Sarvam writes the answer in the customer's language, also when Hindi and English are mixed.

One rule is not left to the agent: `open_account` refuses if a check is missing in the
database, and `verify_pan` accepts only the name and birth date from the customer's Aadhaar. A language
model can be wrong or be tricked.

The recent conversation is kept in memory, not in MySQL, because it can hold ID numbers. After a
restart the agent forgets the words but still knows what is verified.

## Start and test

Run this from this folder. MySQL must be running. The server creates the database and table itself.

```powershell
uv run uvicorn app.main:app --reload
```

In Postman, import `postman/panchachuli-bank.postman_collection.json` and send folder 1 from top to
bottom. For the selfie and voice requests, choose the sample files in `postman/` yourself.

## Routes

| Route | You send | You get |
|---|---|---|
| `POST /api/chat` | `message`, and `chat_id` after the first message | `chat_id`, `reply`, `progress`, `open_camera`, `demo_otp` |
| `POST /api/chat/{chat_id}/selfie` | file `selfie` | The same as chat |
| `POST /api/speech-to-text` | file `audio`, at most 30 seconds | `text` |
| `POST /api/text-to-speech` | `text` | MP3 audio of Asha's voice |
| `POST /api/mobile/send-otp` | `mobile` | `demo_otp` |
| `POST /api/mobile/verify-otp` | `mobile`, `otp` | `verified` |
| `POST /api/aadhaar/send-otp` | `aadhaar_number`, `consent`: `true` | `reference`, `demo_otp` |
| `POST /api/aadhaar/verify-otp` | `reference`, `otp` | Name, birth date, gender, address |
| `POST /api/pan/verify` | `pan_number`, `full_name`, `date_of_birth` as DD-MM-YYYY | `verified` |
| `POST /api/selfie/verify` | files `selfie`, `id_photo` | `verified` |
| `GET /api/health` | | Status and identity mode |

Errors: 404 unknown chat, 422 a value is wrong or refused, 502 Sarvam or Deepvue did not work.

## Sample and real data

With `IDENTITY_MODE=sample` every customer is the invented "Manoj Singh Rawat", the Aadhaar OTP is `123456`,
and any photo passes. `IDENTITY_MODE=deepvue` looks up real people and may use Deepvue credits.
The PAN must then have exactly the same full name as the Aadhaar. The mobile OTP is shown on screen, because no SMS provider is connected.
