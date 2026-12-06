import { expect, test } from '@playwright/test';

test('game kebuka di HP, bisa mulai lari tanpa error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // 404 dicatat lewat listener response (lengkap dengan URL-nya).
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });

  await page.goto('/?seed=42&len=100');

  const overlay = page.locator('#overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('Dinosaur Rush');

  const canvas = page.locator('#game');
  const box = await canvas.boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);

  await overlay.getByRole('button').click();
  await expect(overlay).toBeHidden();

  // Biarkan game jalan sebentar supaya loop render dan logika ke-eksekusi.
  await page.waitForTimeout(1500);
  await expect(page.locator('#hud')).not.toBeEmpty();

  expect(errors, errors.join('\n')).toEqual([]);
});
