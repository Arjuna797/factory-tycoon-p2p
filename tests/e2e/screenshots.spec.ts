import { test } from '@playwright/test';
import { passSplash, withSettings } from './helpers';

const quality = process.env.SHOT_QUALITY ?? 'high';

test('capture docs screenshots of the main menu and every zone', async ({ page }) => {
  test.skip(!process.env.SHOTS, 'Set SHOTS=1 to regenerate docs/screenshots');
  await withSettings(page, { quality, skipIntro: true, experience: 'expert', tutorialDone: true, reducedMotion: false });
  await passSplash(page);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'docs/screenshots/main-menu.png' });
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.locator('#command-field').waitFor();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'docs/screenshots/overview.png' });
  const zones: [string, string][] = [['1', 'purchasing'], ['2', 'sourcing'], ['3', 'dock'], ['4', 'quality'], ['5', 'store'], ['6', 'pack-station'], ['7', 'assembly'], ['8', 'subcontractor'], ['9', 'finance'], ['0', 'control-room']];
  for (const [key, name] of zones) {
    await page.keyboard.press(key);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `docs/screenshots/zone-${name}.png` });
  }
});
