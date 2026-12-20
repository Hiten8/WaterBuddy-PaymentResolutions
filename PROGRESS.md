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
- M3 verification is complete. The live microphone check covered the English voice flow.
- Implemented M4 Kannada and Hindi screens, spoken prompts, and scripted answers. The parsers accept native numerals, spoken digits, number words, confirmations, and issue categories. Account confirmation reads each digit aloud. When spoken prompts or recognition are unavailable, users can finish the demo with localized text and tap or keyboard controls.
- `npm test` passed 59 unit tests and 16 Playwright tests, including the complete scripted flows and missing-voice fallback in Kannada and Hindi. `npm run build` passed.
- M5 polish is complete. Added localized form errors linked to their fields, mute before the first prompt, live caption announcements, and replay of the demo reference. The `?demo=1` panel offers a sample account picker, scripted voice, simulated microphone denial and submission failure, and a screen-transition log.
- Added `README.md` with setup, the scripted walkthrough, recovery steps, and known limits. The full suite passed 59 unit tests and 19 Playwright tests, including the plan acceptance checks. `npm run build` passed. Playwright ran on port 4174 because port 4173 was occupied.

- Refreshed the visual design with a local bill illustration, larger language choices, labeled icons and clearer progress indicators. The complaint flow and test files are unchanged. All 59 unit tests and 19 Playwright tests passed, and the production build succeeded.

## Pending
- Live voice testing for Kannada and Hindi is pending. Both languages have passed automated scripted and fallback tests.
- Kannada and Hindi prompts and speech word lists still need native-speaker review.
- The plan's separate usability sessions on laptop and phone are pending.

## Known issues
- None identified in automated checks.
