import { expect, test } from '@playwright/test';

// Sprint 7 T4: setelah sekali dibuka online, game tetap bisa dimainin offline. /office/ (sekarang cuma redirect) nggak di-cache SW.
test('main offline setelah kunjungan pertama', async ({ page, context }) => {
  await page.goto('/?seed=7&len=100');
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    return reg.active?.state;
  });
  // semua file precache udah masuk cache
  await expect
    .poll(async () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('dr-')).length))
    .toBe(1);

  await context.setOffline(true);
  await page.reload();
  const select = page.locator('#select');
  await expect(select).toContainText('Dinosaur Rush');
  await select.locator('.card.stage[data-id=land]').click();
  await expect(select).toContainText('Pilih dino');
  await select.locator('.go').click();
  await expect(select).toBeHidden();
  await expect(page.locator('#countdown')).not.toBeEmpty();
  await context.setOffline(false);
});

test('/office/ lama cuma redirect ke repo VO baru, nggak dilayani dari cache SW', async ({ page }) => {
  await page.route('https://mbintangz.github.io/virtual-office/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>vo baru</p>' }));
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const res = await page.goto('/office/?demo=1');
  expect(res?.fromServiceWorker()).toBe(false);
  await page.waitForURL('https://mbintangz.github.io/virtual-office/?demo=1');
  await page.goto('/');
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const all = await Promise.all(keys.map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)));
    return all.flat().filter((u) => u.includes('/office/'));
  });
  expect(cached).toEqual([]);
});
