# Electricity Bill Help

This static demo lets you check a sample electricity bill and practise preparing a billing complaint in English, Kannada, or Hindi. It uses sample accounts and issues an in-memory demo reference after you confirm the draft. It is not affiliated with BESCOM. For an actual billing complaint, use the official helpline at 1912.

## Run locally

Use Node.js 20.19+ on the 20.x line, or Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Choose a language and use the buttons, or allow voice and use the microphone. On desktop, Space starts or stops the microphone when no interactive control has focus. Escape stops listening or speaking. The **Mute speech** button is available on the start screen, and captions show what the browser heard.

## Run the demo without a microphone

1. Open `/?demo=1` and expand **Demo panel**.
2. Enable **Scripted voice** before choosing a language. Select sample account `1000000001` for the ₹1,020 estimate, or `1000000004` for a bill covering 45 days.
3. Choose a language, select the scripted voice option, and press the microphone button for each answer. The last answer confirms the draft and produces a demo reference.
4. To test recovery, enable **Simulate microphone denial** before trying the microphone, or enable **Fail the next demo submission** and confirm the draft. Use the buttons after a denial, or retry the confirmed draft after a submission failure.

The demo panel also lets you use the selected account on the account screen and lists the last 30 screen transitions. It records screen names only. `/?demo=1&scripted=1` starts with scripted voice enabled. `/?demo=1&fail=1` arms the one-time submission failure.

## Test and build

```sh
npx playwright install chromium
npm test
npm run build
```

`npm test` runs Vitest and Playwright. Set `PLAYWRIGHT_PORT` to an available port if 4173 is in use. The production site is generated in `dist/`.

## Known limits

- The bill and deposit estimates use sample data. Account `1000000006` has too few sample bills to confirm the deposit estimate.
- Live recognition depends on the browser, microphone permission, and language support. After you allow live voice, the browser may send microphone audio to its speech service. The app keeps answers in memory and clears them on reload.
- Spoken prompts depend on local voices on the device. The written prompts and tap or keyboard controls cover the full flow. Scripted mode supplies sample transcripts even on a device without a microphone.
- Live microphone testing covered English. Kannada and Hindi passed automated scripted and fallback tests. Live recognition and native-speaker review in those two languages are pending.
