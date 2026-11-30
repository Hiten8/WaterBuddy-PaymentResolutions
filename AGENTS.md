# Project guidance

- Follow `PLAN.md` as the product and implementation source of truth.
- Stack: static single-page website using Vite, React, strict TypeScript, Tailwind, Vitest, and Playwright.
- Keep state in memory; reloading resets the demo.
- Layout: `src/conversation/` state machine and prompts; `src/voice/` speech interfaces and adapters; `src/nlu/` parsers; `src/diagnosis/` bill rules and estimates; `src/gateway/` gateway interface and mock; `src/data/` sample accounts; `src/locales/` en/hi/kn; `src/ui/` screens and components; `tests/` automated tests.
- Build a responsive website for desktop and mobile, targeting 360–1920 px without horizontal scrolling.
- Use sample data only. Do not add a backend, database, government connection, scraping, or external APIs.
- Do not add features or dependencies beyond `PLAN.md` without asking.
- Work on one plan milestone at a time, then stop for review.
- While working, run only tests relevant to the current change. At milestone end, run the full test suite and report brief output.
- Do not reread all of `PLAN.md`; inspect only the sections needed for the current milestone.
- Maintain `PROGRESS.md` with `Done`, `Pending`, and `Known issues` sections.
- Intended npm commands: `npm run dev` for development, `npm test` for tests, and `npm run build` for production build. Keep these scripts aligned with `package.json` when it is created.
