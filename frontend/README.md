# Panchachuli Bank website

React, TypeScript, Vite and Tailwind CSS. Start the backend first, then:

```powershell
npm install
npm run dev
```

Open http://localhost:5173. The browser allows the microphone and camera only on `localhost` or HTTPS.

| File in `src/` | What it does |
|---|---|
| `App.tsx` | Switches between the home page, the chat (`#asha`) and the account (`#account`) |
| `Home.tsx` | Home page: welcome, benefits, documents and steps |
| `Celebration.tsx` | Animation when the account is opened |
| `Dashboard.tsx` | The customer's account (`#account`). Balance and activity are invented, with no backend |
| `languages.ts` | The 11 languages, and the first message for each |
| `payments.ts` | The invented payments |
| `Mountains.tsx` | The picture of the five peaks |
| `Chat.tsx` | The chat with Asha, the progress and the message box |
| `LiveTalk.ts` | Live conversation: listens until the customer pauses, then speaks Asha's reply |
| `MicButton.tsx` | Mic that writes speech into the message box, to correct before sending |
| `SelfieCamera.tsx` | Takes the selfie |
| `api.ts` | Calls to the backend |
