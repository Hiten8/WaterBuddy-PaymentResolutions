# Progress

## Done
- Initialized repository guidance from the relevant `PLAN.md` sections.
- Initialized Git.
- M1 core logic is complete. Added six sample accounts, the diagnosis rules, the protest estimate, and the conversation reducer.
- `npm test` passed all 19 unit tests, including all six diagnoses, the ₹1,020 estimate for account 1000000001, the unconfirmed estimate for account 1000000006, and the confirmation and retry guards. `npm run typecheck` passed.
- M2 English tap flow is complete. The responsive website takes a sample account through bill check, editable review, and explicit confirmation to a demo reference. The statement step offers a preset for tap-only use and optional typed text.
- The in-memory mock gateway issues incrementing demo references and supports retry with the confirmed draft intact. For a one-time simulated failure, open `/?demo=1&fail=1`.
- `npm test` passed 19 unit tests and 8 Playwright tests. The English flow reached a demo reference at 360, 768, 1440, and 1920 px and passed the layout, keyboard, retry, estimate, and no external request checks. `npm run build` passed.
- Run `npm run dev` to open the demo locally. On a fresh setup, run `npx playwright install chromium` before running the browser tests.
- Implemented M3 English voice input and read-back, with captions, voice commands, explicit tap consent and tap fallback. Browser-managed recognition may process microphone audio remotely after consent.
- Open `/?demo=1&scripted=1` and choose **Use scripted voice** to demo without microphone access. The scripted flow reached `DEMO-2026-0001` without requests to another origin.
- `npm test` passed 32 unit tests and 12 Playwright tests, including microphone denial, two unrecognised answers, and explicit spoken confirmation. `npm run build` passed.

## Pending
- M3 sign-off requires a manual desktop Chrome run using the live microphone.
- M4–M5 remain pending.

## Known issues
- None identified in automated checks.
