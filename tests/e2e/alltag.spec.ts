import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

// Runs on tests/fixtures/alltag.ts (vite --mode e2e): areas "haus" (bad, kueche, keller) and "strasse" (gehweg).

test('everyday life: the whole syllabus is listed, unwritten lessons show as "yakında"', async ({ page }) => {
  await openApp(page);
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-alltag').click();

  await expect(page.getByTestId('alltag-area')).toHaveCount(2);
  await expect(page.getByTestId('alltag-lesson')).toHaveCount(2);
  await expect(page.getByTestId('alltag-planned')).toHaveCount(2);
  await expect(page.getByTestId('alltag-planned').first()).toContainText('yakında');

  await page.getByTestId('alltag-search').fill('Gehweg');
  await expect(page.getByTestId('alltag-phrase').filter({ hasText: 'auf dem Gehweg laufen' })).toBeVisible();
});

test('a lesson: add all phrases as cards, mark it done, go on to the next lesson', async ({ page }) => {
  await openApp(page, { hash: '#/library/alltag/bad' });
  await expect(page.getByTestId('alltag-detail')).toHaveAttribute('data-id', 'bad');
  await expect(page.getByTestId('alltag-phrase')).toHaveCount(2);
  await expect(page.getByTestId('alltag-check')).toHaveCount(3);

  await page.getByTestId('alltag-add-all').click();
  await expect(page.getByTestId('alltag-add-all')).toHaveText('✓ Hepsi kartlarda');
  await expect(page.getByTestId('add-card').first()).toHaveText('✓ Kartlarda');

  await page.getByTestId('alltag-done').click();
  await expect(page.getByTestId('alltag-done')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('alltag-next').click();
  await expect(page.getByTestId('alltag-detail')).toHaveAttribute('data-id', 'gehweg');

  // After a reload: the lesson is still done and the phrases are cards (5 fixture words + 2).
  await openApp(page, { hash: '#/library/alltag', reload: false });
  await openApp(page, { reload: true });
  const haus = page.getByTestId('alltag-area').filter({ hasText: 'Ev' });
  await expect(haus.locator('.alltag-area-count')).toHaveText('1/3');
  await expect(page.locator('[data-testid="alltag-lesson"][data-id="bad"]')).toHaveClass(/is-done/);

  await openApp(page, { hash: '#/library/words', reload: false });
  await expect(page.getByTestId('note-item')).toHaveCount(7);
  await expect(page.getByTestId('note-item').filter({ hasText: 'das Bad nass machen' })).toHaveCount(1);
});
