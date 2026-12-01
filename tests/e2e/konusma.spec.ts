import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

// Runs on tests/fixtures/konusma.ts (vite --mode e2e): "nachbar" (role play) and "homeoffice" (discussion).

test('speaking: topics by kind, nothing due before the first talk, Bugün points there', async ({ page }) => {
  await openApp(page);
  await expect(page.getByTestId('today-speaking')).toContainText('Konuşma pratiğine başla');
  await page.getByTestId('today-speaking').click();

  await expect(page.getByTestId('konusma-kind')).toHaveCount(2);
  await expect(page.getByTestId('konusma-topic')).toHaveCount(2);
  await expect(page.getByTestId('konusma-due-empty')).toBeVisible();
  await expect(page.getByTestId('konusma-status').first()).toHaveText('hiç konuşulmadı');
});

test('a topic: start message, paste the protocol, rate, then it is scheduled and kept', async ({ page }) => {
  await openApp(page, { hash: '#/library/konusma/nachbar' });
  await expect(page.getByTestId('konusma-roles')).toContainText('Mieterin');
  await expect(page.getByTestId('konusma-phrases').locator('li')).toHaveCount(6);
  await expect(page.getByTestId('konusma-open')).toHaveAttribute('href', 'https://claude.ai/new');
  await expect(page.getByTestId('konusma-prompt')).toContainText('Thema: Mit dem Nachbarn sprechen');

  await page.getByTestId('konusma-copy').click();
  await expect(page.getByTestId('konusma-copy')).toContainText(/Kopyalandı|Kopyalanamadı/);

  await page.getByTestId('konusma-log').fill('1. Mein Satz: Ich habe gegeht → Korrigiert: Ich bin gegangen');
  await page.getByTestId('konusma-rate-takildim').click();
  await expect(page.getByTestId('konusma-result')).toContainText('Kaydedildi');
  await expect(page.getByTestId('konusma-session')).toHaveCount(1);
  // The next start message carries the mistakes of this session.
  await expect(page.getByTestId('konusma-prompt')).toContainText('Ich bin gegangen');
  await expect(page.getByTestId('konusma-last-log')).toBeVisible();

  await openApp(page, { reload: true });
  await expect(page.getByTestId('konusma-session')).toHaveCount(1);
  await page.getByTestId('konusma-back').click();
  const topic = page.locator('[data-testid="konusma-topic"][data-id="nachbar"]').first();
  await expect(topic.getByTestId('konusma-status')).toContainText('sonra');

  await openApp(page, { hash: '#/', reload: false });
  await expect(page.getByTestId('today-speaking')).toContainText('Sırada konuşma konusu yok');
});
