import { expect, test, type Page } from '@playwright/test';
import { locales } from '../src/locales';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const mic = (page: Page) => button(page, 'Start microphone');
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

type Utterance = string[] | { error: string };

async function mockRecognition(page: Page, utterances: Utterance[], voices = ['en-IN']) {
  await page.addInitScript(({ responses, languages }) => {
    let started = 0;
    const prompts: string[] = [];
    Object.defineProperties(window, {
      spokenPrompts: { value: prompts },
      recognitionStarts: { get: () => started },
      recognitionOptions: { value: [] },
      SpeechSynthesisUtterance: { value: class {
        readonly text: string;
        constructor(text: string) { this.text = text; }
      } },
      speechSynthesis: { value: {
        getVoices: () => languages.map((lang) => ({ lang, localService: true })),
        cancel() {},
        speak(utterance: SpeechSynthesisUtterance) {
          prompts.push(utterance.text);
          setTimeout(() => utterance.onend?.(new Event('end') as SpeechSynthesisEvent), 10);
        },
      } },
      SpeechRecognition: { value: class {
        lang?: string;
        continuous?: boolean;
        interimResults?: boolean;
        maxAlternatives?: number;
        onerror?: (event: { error: string }) => void;
        onresult?: (event: { results: (Array<{ transcript: string }> & { isFinal: boolean })[] }) => void;
        onspeechend?: () => void;
        onend?: () => void;
        timer?: number;

        start() {
          const response = responses[started++];
          Reflect.get(window, 'recognitionOptions').push([this.lang, this.continuous, this.interimResults, this.maxAlternatives]);
          this.timer = window.setTimeout(() => {
            if (Array.isArray(response)) {
              this.onspeechend?.();
              this.onresult?.({ results: [Object.assign(response.map((transcript) => ({ transcript })), { isFinal: true })] });
            } else {
              this.onerror?.(response ?? { error: 'no-speech' });
            }
            this.onend?.();
          }, 40);
        }

        abort() { window.clearTimeout(this.timer); }
      } },
    });
  }, { responses: utterances, languages: voices });
}

async function start(page: Page, name = 'Allow voice') {
  await button(page, 'Start in English').click();
  await expect(mic(page)).toHaveCount(0);
  await button(page, name).click();
}

test('scripted voice reaches a demo reference with captions and no other origin', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const outside: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL!).origin) {
      await route.continue();
    } else {
      outside.push(url.href);
      await route.abort();
    }
  });
  await mockRecognition(page, []);
  await page.goto('/?demo=1&scripted=1');
  await start(page, 'Use scripted voice');
  await mic(page).click();
  await expect(page.getByText('Heard: one zero', { exact: true })).toBeVisible();
  await expect(heading(page, 'Is this the right account?')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toContain('I heard 1, 0, 0, 0, 0, 0, 0, 0, 0, 1.');
  for (const name of ['What is wrong with the bill?', 'What does the meter show?', 'Let’s check the bill', 'What happened?', 'Review your complaint']) {
    await mic(page).click();
    await expect(heading(page, name)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
  await mic(page).click();
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, 'recognitionStarts'))).toBe(0);
  expect(outside).toEqual([]);
});

test('microphone denial leaves the full tap flow available', async ({ page }) => {
  await mockRecognition(page, [{ error: 'not-allowed' }]);
  await page.goto('/');
  await button(page, 'Start in English').click();
  await expect(page.getByText(/Your browser may send your voice/)).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, 'recognitionStarts'))).toBe(0);
  await button(page, 'Allow voice').click();
  expect(await page.evaluate(() => Reflect.get(window, 'recognitionStarts'))).toBe(0);
  await mic(page).click();
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
  await expect(mic(page)).toHaveCount(0);
  for (const name of [
    '1000000001', 'Yes, use this account', 'My bill is too high', 'Skip reading',
    'Continue', 'Use sample statement', 'Confirm demo submission',
  ]) {
    await button(page, name).click();
  }
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
});

test('the demo panel configures scripted speech, simulated denial, and one failed submission', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockRecognition(page, []);
  await page.goto('/');
  await expect(page.getByText('Demo panel', { exact: true })).toHaveCount(0);
  await page.goto('/?demo=1');
  const panel = page.getByText('Demo panel', { exact: true });
  const scripted = page.getByRole('checkbox', { name: 'Scripted voice' });
  const gatewayFailure = page.getByRole('checkbox', { name: 'Fail the next demo submission' });
  await panel.click();
  await page.getByLabel('Demo sample account').selectOption('1000000004');
  await scripted.check();
  await gatewayFailure.check();
  await start(page, 'Use scripted voice');
  await expect(scripted).toBeDisabled();

  await panel.focus();
  await page.keyboard.press('Space');
  await expect(scripted).toBeHidden();
  await expect(page.getByText(/Heard:/)).toHaveCount(0);
  await mic(page).click();
  await expect(heading(page, 'Is this the right account?')).toBeVisible();
  await expect(page.locator('.number')).toHaveText('1000000004');
  await button(page, 'No, choose again').click();
  await panel.click();
  await page.getByRole('checkbox', { name: 'Simulate microphone denial' }).check();
  await mic(page).click();
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
  await button(page, 'Use selected account').click();
  for (const name of ['Yes, use this account', 'My bill is too high', 'Skip reading', 'Continue', 'Use sample statement']) {
    await button(page, name).click();
  }
  await button(page, 'Confirm demo submission').click();
  await expect(page.getByRole('alert')).toHaveText('Your confirmed draft is ready to retry.');
  await expect(gatewayFailure).not.toBeChecked();
  await button(page, 'Retry demo submission').click();
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
  const log = page.getByRole('list', { name: 'State log' });
  await expect(log.getByRole('listitem')).toHaveText([
    'language', 'consent', 'account', 'confirmAccount', 'account', 'confirmAccount', 'problem', 'reading',
    'billCheck', 'statement', 'review', 'submitting', 'submissionFailed', 'submitting', 'done',
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expect(await page.evaluate(() => Reflect.get(window, 'recognitionStarts'))).toBe(0);
});

test('speech can be muted before starting and the tap finish offers a replay', async ({ page }) => {
  await mockRecognition(page, []);
  await page.goto('/?demo=1&scripted=1');
  const mute = button(page, 'Mute speech');
  await mute.click();
  await button(page, 'Start in English').click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  for (const name of [
    'Continue without voice', '1000000001', 'Yes, use this account', 'My bill is too high', 'Skip reading',
    'Continue', 'Use sample statement', 'Confirm demo submission',
  ]) await button(page, name).click();
  const replay = button(page, 'Replay demo reference');
  await expect(replay).toBeDisabled();
  expect(await page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toEqual([]);
  await mute.click();
  await replay.click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toContain('Demo reference DEMO-2026-0001.');
});

test('voice commands and negative confirmations keep the flow under user control', async ({ page }) => {
  await mockRecognition(page, [
    ['help'], ['repeat'], ['1000000001'], ['no', 'yes'], ['1000000001'], ['yes'],
    ['go back'], ['start over'], ['no', 'yes'], ['maybe', 'yes'], ['yes'],
  ]);
  await page.goto('/');
  await start(page);
  await page.keyboard.press('Space');
  await expect(page.getByText(/Answer the question aloud/)).toBeVisible();
  await mic(page).click();
  await expect.poll(async () => (await page.evaluate(() => Reflect.get(window, 'spokenPrompts')) as string[])
    .filter((line) => line === 'Please say your ten digit sample account number.').length).toBeGreaterThan(0);
  for (const name of [
    'Is this the right account?', 'Choose a sample account', 'Is this the right account?',
    'What is wrong with the bill?', 'Choose a sample account', 'Get help with an electricity bill',
  ]) {
    await mic(page).click();
    await expect(heading(page, name)).toBeVisible();
  }
  expect((await page.evaluate(() => Reflect.get(window, 'recognitionOptions')))[0]).toEqual(['en-IN', false, true, 3]);
  await start(page);
  for (const name of ['1000000001', 'Yes, use this account', 'My bill is too high', 'Skip reading', 'Continue', 'Use sample statement']) {
    await button(page, name).click();
  }
  await mic(page).click();
  await expect(page.getByText(/Submission cancelled/)).toBeVisible();
  await expect(heading(page, 'Review your complaint')).toBeVisible();
  await mic(page).click();
  await expect(page.getByText(/I didn’t understand/)).toBeVisible();
  await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
  await mic(page).click();
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
});

test('two unrecognised answers switch that question to tap input', async ({ page }) => {
  await mockRecognition(page, [['hello'], ['1000000000']]);
  await page.goto('/');
  await start(page);
  await mic(page).click();
  await expect(page.getByText(/Try the microphone again/)).toBeVisible();
  await mic(page).click();
  await expect(page.getByText(/Use the buttons or keyboard for this question/)).toBeVisible();
  await expect(mic(page)).toHaveCount(0);
  const pad = page.locator('details');
  await pad.getByText('Enter a sample account number with the number pad').click();
  for (const digit of '1000000001') await pad.getByRole('button', { name: digit, exact: true }).click();
  await pad.getByRole('button', { name: 'Use number' }).click();
  await expect(heading(page, 'Is this the right account?')).toBeVisible();
  await expect(mic(page)).toBeVisible();
});

for (const [lang, readback] of [
  ['kn-IN', 'ನಾನು ಕೇಳಿದ್ದು ಒಂದು, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಒಂದು.'],
  ['hi-IN', 'मैंने सुना एक, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, एक।'],
] as const) {
  const { name, ui, title, categories, feedback } = locales[lang];

  test(`${lang} scripted flow reads the account digit by digit and submits after confirmation`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const outside: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL!).origin) outside.push(url.href);
    });
    await mockRecognition(page, [], [lang]);
    await page.goto('/?demo=1&scripted=1');
    await button(page, name).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toContain(name);
    await button(page, ui.useScripted).click();
    const microphone = button(page, ui.startMic);
    await microphone.click();
    await expect(heading(page, title.confirmAccount)).toBeVisible();
    await expect(page.locator('.number')).toHaveText('1000000001');
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toContain(readback);
    for (const step of ['problem', 'reading', 'billCheck', 'statement', 'review'] as const) {
      await microphone.click();
      await expect(heading(page, title[step])).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    }
    await expect(page.locator('main .statement')).toHaveText(categories.high_bill.statement);
    await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
    await microphone.click();
    await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'recognitionStarts'))).toBe(0);
    expect(outside).toEqual([]);
  });

  test(`${lang} uses localized text and tap controls when the device has no matching voice`, async ({ page }) => {
    await mockRecognition(page, [{ error: 'language-not-supported' }]);
    await page.goto('/');
    await button(page, name).click();
    await expect(page.getByText(ui.noOutput, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'spokenPrompts'))).toEqual([]);
    await button(page, ui.allowVoice).click();
    await button(page, ui.startMic).click();
    await expect(page.getByText(`${feedback.unsupported} ${feedback.tap}`, { exact: true })).toBeVisible();
    await expect(button(page, ui.startMic)).toHaveCount(0);
    const pad = page.locator('details');
    await pad.getByText(ui.accountPad).click();
    for (const digit of '1000000001') await button(page, digit).click();
    await button(page, ui.useNumber).click();
    await expect(heading(page, title.confirmAccount)).toBeVisible();
    await expect(button(page, ui.startMic)).toHaveCount(0);
    await button(page, ui.yesAccount).click();
    await button(page, categories.high_bill.label).click();
    await page.getByLabel(ui.readingLabel).fill(lang === 'hi-IN' ? '१२३' : '೧೨೩');
    await button(page, ui.useReading).click();
    await expect(heading(page, title.billCheck)).toBeVisible();
    await button(page, ui.continue).click();
    await button(page, ui.useSample).click();
    await expect(page.locator('main .draft')).toContainText('123');
    await button(page, ui.submit).click();
    await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
    expect((await page.evaluate(() => Reflect.get(window, 'recognitionOptions')))[0]).toEqual([lang, false, true, 3]);
  });
}
