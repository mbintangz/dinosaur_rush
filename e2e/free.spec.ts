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
  await expect(select).toContainText('Mode bebas');
  await expect(select.locator('.card.stage[data-id=tutorial]')).toHaveCount(0);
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
  for (let i = 1; i <= 15; i++) {
    await page.mouse.move(x0 + i * 3, y0);
    await page.waitForTimeout(100);
  }
  await page.mouse.up();

  await expect.poll(async () => timer.textContent(), { timeout: 5000 }).not.toBe(before);
  expect(errors, errors.join('\n')).toEqual([]);
});
