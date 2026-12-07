import { expect, test } from '@playwright/test';

test('mode bebas: pilih stage, gas, analog belok, timer turun', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });

  await page.goto('/?mode=free&seed=42&len=100');
  const select = page.locator('#select');
  await expect(select.locator('.card.stage[data-id=tutorial]')).toHaveCount(1);
  await select.locator('.card.stage[data-id=land]').click();
  await select.locator('.go').click();
  await expect(select).toBeHidden();

  const timer = page.locator('#hud .timer');
  await expect(timer).toBeVisible();
  await expect(page.locator('#btn-ba')).toBeVisible();
  await expect(page.locator('#btn-sa')).toBeVisible();
  // tunggu 3-2-1 selesai
  await page.waitForTimeout(2600);
  const before = await timer.textContent();

  // jempol ditahan + geser kanan 1.5 dtk
  const box = (await page.locator('#game').boundingBox())!;
  const x0 = box.x + box.width * 0.4;
  const y0 = box.y + box.height * 0.6;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) {
    await page.mouse.move(x0 + i * 9, y0);
    await page.waitForTimeout(300);
  }
  await page.mouse.up();

  await expect.poll(async () => timer.textContent(), { timeout: 5000 }).not.toBe(before);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('mode bebas: tutorial → prompt pertama keliatan', async ({ page }) => {
  await page.goto('/?mode=free');
  await page.locator('#select .card.stage[data-id=tutorial]').click();
  await expect(page.locator('#select')).toBeHidden();
  await page.waitForTimeout(2600);
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#tprompt')).toContainText('belok', { timeout: 15000 });
  await page.keyboard.up('ArrowUp');
});

test('mode bebas: tamat stage len=40 → bintang tersimpan di dr.save.v1', async ({ page }) => {
  await page.goto('/?mode=free&seed=7&len=40&obs=0');
  const select = page.locator('#select');
  await select.locator('.card.stage[data-id=land]').click();
  await select.locator('.go').click();
  await expect(select).toBeHidden();
  await page.waitForTimeout(2600);
  await page.keyboard.down('ArrowUp');
  await expect
    .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('dr.save.v1') ?? '{}').stars?.land?.[0] ?? false), { timeout: 30000 })
    .toBe(true);
  await page.keyboard.up('ArrowUp');
});
