# Voice-First Billing Complaint Prototype: Build Plan

Nov 30, 2026 · @Hiten

## Brief for the coding agent

Build a voice-first, responsive website (not a mobile app or a mobile-only site) that lets a person raise an electricity billing complaint by speaking, using sample data only. Export this whole document as Markdown, save it as `PLAN.md`, and tell the agent: "Read PLAN.md. Build milestone by milestone, run the tests after each, and stop for my review."

**Platform:** one website, opened by URL in a browser, that works fully on desktops, laptops, tablets and phones. Desktop and mobile are equally required. Do not build a native app, require installation, or show a phone-shaped frame on large screens.

**Experience:** it must feel intuitive and smooth. A first-time user should always know what is happening, what to say or press next, and how to go back.

**Success:** a first-time user completes a complaint in Kannada, Hindi or English without typing or filling a form, in under 3 minutes (a target to test).

**In scope**

- Spoken conversation with captions and large tap buttons
- Bill comparison explained aloud
- Complaint draft, read back and confirmed
- Mock submission with a demo reference number

**Out of scope**

- Any BESCOM or government connection, scraping or automation
- Real consumer data, login, OTP, payments
- Paid speech or AI model APIs
- A backend or database

**Non-negotiable:** the product assists official channels and never replaces them. Every screen shows "Demo. Not affiliated with BESCOM. Nothing is submitted." Use no BESCOM logo or look-alike styling.

## Voice conversation flow

The assistant asks one question at a time and confirms what it heard. State order: language and consent → account ID → problem type → meter reading (optional) → bill check → own words → review and confirm → demo reference.

&#91;embedded content: voice conversation flow, 8 steps with a correction loop\]

Each step is a state with a prompt, an expected answer type, a retry prompt and a tap fallback. Change can target any earlier answer, then returns to review; if account or reading changes, rerun the bill check.

**English prompt script** (translate into locale files):

- Consent: "This is a demo. Your browser may send your voice to its speech service. Shall we continue?"
- Account: "Please say your ten digit sample account number."
- Confirm: "I heard {digits}. Is that right?"
- Problem: "Is the bill too high, is the meter reading wrong, or is it something else?"
- Reading: "If you can see your meter, say the number. Or say skip."
- Check: "This bill is {current} rupees. Your recent average is {average}. {reason}"
- Protest: "Filing alone may not stop disconnection. Before the due date, pay in full or deposit about {deposit} rupees under protest."
- Statement: "Tell me what happened, in your own words."
- Review: "Here is your complaint: {summary}. Shall I submit this demo complaint?"
- Done: "Demo reference {reference}. Nothing was sent to BESCOM. For a real complaint, call 1912."

## Voice layer and languages

Use the browser's Web Speech API behind adapters, with tap and scripted fallbacks so the demo never dead-ends. Target Chrome on desktop and Android first, then test Edge and Safari (macOS and iOS). Where voice input is unavailable or fails, including any browser or language, the full flow must work by tap, click or keyboard. Recognition support [varies by browser, and Chrome sends audio to Google by default](https://micdrop.dev/blog/web-speech-api). Spoken output [depends on the voices available on the device](https://textintoaudio.com/browser-support).

| Language | Code | Prototype role |
| --- | --- | --- |
| Kannada | `kn-IN` | Primary |
| Hindi | `hi-IN` | Supported |
| English (India) | `en-IN` | Supported |

Adding Tamil or Telugu later must need only a new locale file.

**Speech input:** three adapters share one interface.

- `WebSpeechInput`: `webkitSpeechRecognition` or `SpeechRecognition`, one utterance per turn, interim captions, 3 alternatives.
- `ScriptedInput`: plays preset transcripts for demos and automated tests.
- `TapInput`: large option buttons and a number pad.

**Speech output:** play `/public/audio/{lang}/{promptKey}.mp3` if present. Otherwise use `speechSynthesis` with a matching voice. Otherwise show large text with a notice. Dynamic amounts use synthesis or captions.

**Browser rules**

- Start the first speech and microphone use from a tap on the Start button.
- Wait for `voiceschanged` before choosing a voice. Speak one sentence at a time.
- Never listen while speaking. A tap stops speech and opens the microphone.
- Handle `not-allowed`, `no-speech`, `network` and `language-not-supported` with a spoken and visible next step.
- After 2 failed attempts at any question, switch that question to `TapInput`.

**Understanding speech without an AI API:** each question accepts a narrow answer type: language, yes/no, digits, issue category or free text. Parsers are pure functions with per-language word lists. Digits must handle numerals, native number words and digit-by-digit speech. A native speaker must review all Kannada and Hindi prompts and word lists.

## Architecture and interfaces

The prototype is a static single-page app: Vite, React, TypeScript (strict), Tailwind, Vitest and Playwright. State lives in memory, and a reload clears it.

```
src/
  conversation/  state machine (pure reducer), prompt keys
  voice/         SpeechInput, SpeechOutput and adapters
  nlu/           digits, yesNo, category parsers
  diagnosis/     bill rules, protest estimate
  gateway/       ComplaintGateway, MockGateway
  data/          accounts.json
  locales/       en.json, hi.json, kn.json
  ui/            screens and components
tests/
```

```typescript
interface SpeechInput {
  listen(o: { lang: Lang; expect: AnswerType }): Promise<Heard>;
  stop(): void;
}
interface SpeechOutput {
  say(key: PromptKey, vars: Record<string, string>, lang: Lang): Promise<void>;
  cancel(): void;
}
interface ComplaintDraft {
  accountId: string; billMonth: string; language: Lang;
  category: 'high_bill' | 'wrong_reading' | 'other';
  reportedReading?: number;
  userStatement: string;      // verbatim, original language
  summaryEnglish: string;     // from a template, not translation
  diagnosis: DiagnosisResult;
  confirmedAt: string;
}
interface ComplaintGateway {
  submit(d: ComplaintDraft): Promise<{ reference: string; simulated: boolean }>;
  status(reference: string): Promise<'received' | 'simulated'>;
}
```

`MockGateway` waits 1 second and returns `DEMO-2026-0001`, incrementing, with `simulated: true`. It can be forced to fail for testing.

A real integration later replaces only the gateway. It depends on BESCOM providing and authorising an API, which this plan does not assume. API keys would then live on a server, never in the browser.

## Sample data and diagnosis rules

Six made-up accounts cover every rule. The tariff is invented: amount (₹) = 100 + 6 × units. Do not present it as a real tariff.

| Account | Previous 6 bills, units (oldest first) | Current units, days | 6-bill average ₹ | Current ₹ | Expected result |
| --- | --- | --- | --- | --- | --- |
| 1000000001 | 150, 160, 155, 145, 150, 160 | 420, 30 | 1,020 | 2,620 | `unexplained_spike` |
| 1000000002 | 140, 150, 160, 150, 140, 160 | 600, 30 | 1,000 | 3,700 | `reading_mismatch` |
| 1000000003 | 200, 210, 190, 200, 200, 100 (estimated) | 300, 30 | 1,200 | 1,900 | `estimate_catch_up` |
| 1000000004 | 150, 150, 150, 150, 150, 150 | 225, 45 | 1,000 | 1,450 | `longer_period` |
| 1000000005 | 150, 160, 140, 150, 155, 145 | 155, 30 | 1,000 | 1,030 | `within_usual` |
| 1000000006 | 150, 160 | 400, 30 | 1,030 | 2,500 | `unexplained_spike`, short history |

History bills cover 30 days each. For account 1000000002, previous reading is 5000 and billed reading is 5600; the demo user reports 5150. Every other account starts from previous reading 5000.

**Definitions:** usual daily use = mean units per day of non-estimated history bills. High = current daily use above 1.2 × usual.

**Rules, first match wins**

1. Reported meter reading is lower than the billed current reading → `reading_mismatch`.
2. Billing days above 33 and daily use not high → `longer_period`.
3. Daily use high, the latest history bill estimated, and combined daily use of that bill and the current one within 15% of usual → `estimate_catch_up`.
4. Daily use not high → `within_usual`.
5. Otherwise → `unexplained_spike`.

A diagnosis is guidance only. The user can file a complaint after any result. A reading at or above the billed one does not prove the bill correct, since the meter keeps running.

**Amount to deposit under protest (estimate):** the lower of the current bill and the average paid over the previous 6 months. This follows [clause 7.3 of the Supply Code copy](https://anyflip.com/vbtb/uljq/basic/101-140), compiled around 2013, so verify the current text before real use. Assume sample history was paid in full and there are no arrears. With under 6 bills, show the figure as unconfirmed and tell the user to ask the billing office.

Say it plainly: filing a complaint alone may not prevent disconnection. Pay in full or deposit under protest before the due date.

## Screens, accessibility and safety

One screen shows one question, spoken and written, with one large microphone button.

| Screen | Shows |
| --- | --- |
| Start | Three language buttons in their own scripts, each speaking its name when tapped |
| Conversation | Current question, live caption, mic state, Repeat, Back, tap choices |
| Bill check | Current amount against average as two bars, one-sentence reason, protest estimate |
| Review | Complaint card read aloud, with Confirm and Change |
| Done | Demo reference, replay, next steps, official helpline 1912 |
| Demo panel (`?demo=1`) | Account picker, scripted mode, forced errors, state log |

**Layout by screen width**

- Under 768 px: one column, microphone button fixed within thumb reach.
- 768 to 1023 px: one wider centred column.
- 1024 px and above: two panels. The current question and microphone are on the left. Progress, answers so far and the complaint draft are on the right. Use the space; do not stretch the phone layout.

**Intuitive and smooth**

- Show a step indicator, and let users edit any earlier answer.
- Show listening, processing and speaking states immediately, within 200 ms of the event.
- Use short transitions of 150 to 250 ms, honouring reduced-motion settings.
- No page reloads, layout jumps or blank screens during the flow.
- On desktop, Space starts or stops the microphone when no control is focused, and Esc stops speech.

**Accessibility**

- Responsive from 360 px to 1920 px with no horizontal scrolling. Main buttons at least 56 px. Everything works by mouse, touch and keyboard, with visible focus and hover states.
- Body text at least 20 px, high contrast, icons with words.
- Mic states differ by shape and label, not colour alone.
- Captions always on. Screen-reader labels and live regions. Do not talk over a screen reader: offer a mute button.
- Short sentences, one question at a time. No jargon.

**Voice commands in every state:** repeat, go back, start over, help, stop.

**Safety and privacy**

- Before the first microphone use, say and show that the browser's speech service may process audio remotely. Take this consent by tap only, and offer tap-only use.
- Ask users to use sample accounts only. Reject any ID not in the sample data.
- Never ask for OTPs, passwords, Aadhaar or payment details.
- Store no audio or transcripts. No analytics.
- Submit only after an explicit spoken or tapped yes. Unclear answers count as no.
- Always call the result a demo, never a registered complaint.
- If the user mentions sparks, fallen wires or shock, stop the flow and tell them to keep away and call 1912.

## Milestones, tests and demo

Build the logic first, then voice, so each step is testable.

- [ ] **M1 Core logic:** data, diagnosis, protest estimate, state machine. Done when all six accounts give the expected result in unit tests.
- [ ] **M2 Tap flow in English:** all screens, responsive layouts and the mock gateway. Done when a Playwright test goes from Start to a demo reference at 360, 768 and 1440 px widths.
- [ ] **M3 Voice in English:** adapters, captions, commands, fallbacks. Done when the scripted test passes and a manual Chrome run works.
- [ ] **M4 Kannada and Hindi:** locales and parsers. Done when parser tests pass and missing-voice fallback works.
- [ ] **M5 Polish:** accessibility, error states, demo panel, README with setup and known limits.

**Acceptance tests**

1. Spoken digits in all 3 languages produce the correct account ID, which is read back digit by digit.
2. Saying no at any confirmation returns to that question.
3. Microphone denied: the full flow works by tapping.
4. Two unrecognised answers switch to tap input.
5. Account 1000000001 gives a protest estimate of ₹1,020; 1000000006 is marked unconfirmed.
6. Gateway failure keeps the draft and offers retry.
7. No submission happens without confirmation.
8. The scripted flow makes no requests to any other origin.
9. At 360, 768, 1440 and 1920 px there is no horizontal scrolling or clipped content, and 1440 px shows the two-panel layout.
10. On desktop, the full flow can be completed with the keyboard alone.

**3-minute demo:** choose Kannada, speak account 1000000001, confirm, say the bill is too high, skip the meter reading, hear the comparison, describe the problem, confirm the read-back, receive the demo reference. Then show 1000000004 to demonstrate a rise explained by 45 billing days.

**Test with people:** watch 3 to 5 users who rarely use computers, on both a laptop and a phone. Record completion, time, repeats and where they tap instead of speak.
