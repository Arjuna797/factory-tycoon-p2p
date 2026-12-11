import type { Page } from '@playwright/test';

export async function withSettings(page: Page, patch: Record<string, unknown>) {
  await page.addInitScript((p) => {
    const base = { quality: 'low', autoQuality: false, muted: true, skipIntro: false, experience: 'new', tutorialDone: false, pauseInTransactions: true, hints: true, captions: true, wording: 'simple', textScale: 1, volume: 0.6, reducedMotion: true };
    localStorage.setItem('ftp2p-settings', JSON.stringify({ state: { ...base, ...p }, version: 1 }));
  }, patch);
}

export async function passSplash(page: Page) {
  await page.goto('./?e2e');
  await page.getByText('Click or press any key').waitFor({ timeout: 90_000 });
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^New game/ }).waitFor();
}

export async function runTcode(page: Page, tcode: string) {
  const field = page.locator('#command-field');
  await field.fill(tcode);
  await field.press('Enter');
  await page.getByRole('dialog').first().waitFor();
}
