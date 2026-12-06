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

  // Sejak Sprint 4: pilih stage -> pilih dino -> Gas!
  const select = page.locator('#select');
  await expect(select).toBeVisible();
  await expect(select).toContainText('Dinosaur Rush');
  await select.locator('.card.stage[data-id=land]').click();
  await expect(select).toContainText('Pilih dino');

  const canvas = page.locator('#game');
  const box = await canvas.boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);

  await select.locator('.go').click();
  await expect(select).toBeHidden();

  // Biarkan game jalan sebentar supaya loop render dan logika ke-eksekusi.
  await page.waitForTimeout(1500);
  await expect(page.locator('#hud')).not.toBeEmpty();

  expect(errors, errors.join('\n')).toEqual([]);
});

test('tutorial bisa dimulai dan prompt pertama muncul', async ({ page }) => {
  await page.goto('/');
  await page.locator('#select .card.stage[data-id=tutorial]').click();
  await expect(page.locator('#tprompt')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#tprompt')).toContainText('kiri atau kanan');
});
