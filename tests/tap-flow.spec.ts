import { expect, test, type Page } from '@playwright/test';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function toBillCheck(page: Page, account: string) {
  await button(page, 'Start in English').click();
  await button(page, 'Continue without voice').click();
  await button(page, account).click();
  await button(page, 'Yes, use this account').click();
  await button(page, 'My bill is too high').click();
  await button(page, 'Skip reading').click();
}

async function expectLayout(page: Page, width: number) {
  await expect(page.getByText('Demo. Not affiliated with BESCOM. Nothing is submitted.')).toBeVisible();
  expect(await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const visible = Array.from(document.querySelectorAll('main, aside, button, input, textarea'))
      .filter((element) => element.getClientRects().length > 0);
    return document.documentElement.scrollWidth <= viewport && visible.every((element) => {
      const { left, right } = element.getBoundingClientRect();
      return left >= 0 && right <= viewport && element.scrollWidth <= element.clientWidth;
    });
  })).toBe(true);
  const progress = page.getByRole('complementary');
  if (width >= 1024) {
    await expect(progress).toBeVisible();
    const card = (await page.getByRole('main').boundingBox())!;
    const sidebar = (await progress.boundingBox())!;
    expect(sidebar.x).toBeGreaterThan(card.x + card.width);
    expect(sidebar.y).toBe(card.y);
  } else {
    await expect(progress).toBeHidden();
  }
}

for (const width of [360, 768, 1440, 1920]) {
  test(`completes the English tap flow at ${width} px`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    const outsideRequests: string[] = [];
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (new URL(url).origin === new URL(baseURL!).origin) {
        await route.continue();
      } else {
        outsideRequests.push(url);
        await route.abort();
      }
    });
    await page.addInitScript(() => {
      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Microphone denied', 'NotAllowedError'));
      }
    });

    await page.goto('/');
    await expectLayout(page, width);
    for (const label of [
      'Start in English', 'Continue without voice', '1000000001', 'Yes, use this account',
      'My bill is too high', 'Skip reading', 'Continue', 'Use sample statement',
    ]) {
      await button(page, label).click();
      await expectLayout(page, width);
    }
    await expect(page.getByRole('heading', { name: 'Review your complaint' })).toBeVisible();
    await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
    await button(page, 'Confirm demo submission').click();
    await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
    await expectLayout(page, width);
    expect(outsideRequests).toEqual([]);
    await page.reload();
    await expect(button(page, 'Start in English')).toBeVisible();
    await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
  });
}

test('rechecks the estimate after an account edit and preserves the draft on a failed submission', async ({ page }) => {
  await page.goto('/?demo=1&fail=1');
  await toBillCheck(page, '1000000001');
  await expect(page.getByText('Sample deposit under protest: ₹1,020')).toBeVisible();
  await button(page, 'Continue').click();
  const statement = '  Please check the amount on my sample bill.  ';
  await page.getByLabel('Your own words').fill(statement);
  await button(page, 'Use my statement').click();
  await button(page, 'Change').click();
  await button(page, 'Sample account').click();
  await button(page, '1000000002').click();
  await button(page, 'No, choose again').click();
  await button(page, '1000000006').click();
  await button(page, 'Yes, use this account').click();
  await expect(page.getByText('Sample deposit under protest: ₹1,030')).toBeVisible();
  await expect(page.getByText(/Unconfirmed/)).toBeVisible();
  await button(page, 'Continue').click();
  await expect(page.getByRole('main').locator('.statement')).toHaveJSProperty('textContent', statement);
  await expect(button(page, 'Retry demo submission')).toHaveCount(0);
  await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
  await button(page, 'Confirm demo submission').click();
  await expect(page.getByRole('alert')).toHaveText('Your confirmed draft is ready to retry.');
  await expect(page.getByRole('main').locator('.statement')).toHaveJSProperty('textContent', statement);
  await button(page, 'Retry demo submission').click();
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
});

test('completes the desktop flow using only the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  for (const label of [
    'Start in English', 'Continue without voice', '1000000001', 'Yes, use this account',
    'My bill is too high', 'Skip reading', 'Continue', 'Use sample statement', 'Confirm demo submission',
  ]) {
    await page.keyboard.press('Tab');
    if (label === 'Skip reading') {
      await expect(page.getByLabel('Sample meter reading (optional)')).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
    }
    await expect(button(page, label)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  }
  await expect(page.getByText('DEMO-2026-0001')).toBeVisible();
});

test('checks a supplied meter reading and lets the user go back from review', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Start in English').click();
  await button(page, 'Continue without voice').click();
  await button(page, '1000000002').click();
  await button(page, 'Yes, use this account').click();
  await button(page, 'The meter reading is wrong').click();
  await page.getByLabel('Sample meter reading (optional)').fill('5150');
  await button(page, 'Use reading').click();
  await expect(page.getByText('The reading you entered is lower than the reading on the bill.')).toBeVisible();
  await button(page, 'Continue').click();
  await button(page, 'Use sample statement').click();
  await button(page, 'Back').click();
  await expect(page.getByRole('heading', { name: 'What happened?' })).toBeVisible();
  await expect(page.getByText('DEMO-2026-0001')).toHaveCount(0);
});

test('invalid reading and statement errors are associated with the fields and allow correction', async ({ page }) => {
  await page.goto('/');
  for (const label of ['Start in English', 'Continue without voice', '1000000002', 'Yes, use this account', 'The meter reading is wrong']) {
    await button(page, label).click();
  }
  const reading = page.getByLabel('Sample meter reading (optional)');
  await reading.fill('12.5');
  await button(page, 'Use reading').click();
  await expect(page.getByRole('alert')).toHaveText('Enter a valid whole number.');
  await expect(reading).toHaveAttribute('aria-invalid', 'true');
  await expect(reading).toHaveAccessibleDescription('Enter a valid whole number.');
  await reading.fill('5150');
  await button(page, 'Use reading').click();
  await button(page, 'Continue').click();

  const statement = page.getByLabel('Your own words');
  await button(page, 'Use my statement').click();
  await expect(page.getByRole('alert')).toHaveText('Enter a statement or use the sample statement.');
  await expect(statement).toHaveAttribute('aria-invalid', 'true');
  await expect(statement).toHaveAccessibleDescription('Enter a statement or use the sample statement.');
  await statement.fill('Please check the sample meter reading.');
  await button(page, 'Use my statement').click();
  await expect(page.getByRole('heading', { name: 'Review your complaint' })).toBeVisible();
});

test('stops the billing flow when the statement reports an electrical hazard', async ({ page }) => {
  await page.goto('/');
  await toBillCheck(page, '1000000001');
  await button(page, 'Continue').click();
  await page.getByLabel('Your own words').fill('There are sparks near the meter.');
  await button(page, 'Use my statement').click();
  await expect(page.getByRole('heading', { name: 'Keep away and call 1912' })).toBeVisible();
  await expect(page.getByRole('link', { name: '1912' })).toHaveAttribute('href', 'tel:1912');
  await expect(button(page, 'Confirm demo submission')).toHaveCount(0);
});
