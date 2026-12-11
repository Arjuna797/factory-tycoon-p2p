import { test, expect } from '@playwright/test';
import { passSplash, runTcode, withSettings } from './helpers';

test('new game → tutorial → Chapter 1 → create and release a PR', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await withSettings(page, {});
  await passSplash(page);

  // New game as a first-time SAP user
  await page.getByRole('button', { name: /^New game/ }).click();
  await page.getByRole('button', { name: /I'm new to SAP/ }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  // Intro cinematic (short with reduced motion) → tutorial coach marks
  const coach = page.locator('.coach-card');
  await expect(coach).toBeVisible();
  for (let i = 0; i < 7; i++) await coach.getByRole('button', { name: 'Next' }).click();
  await coach.getByRole('button', { name: 'Start playing' }).click();
  await expect(coach).toHaveCount(0);

  // Chapter 1 — display master data
  for (const t of ['MM03', 'BP', 'ME13', 'ME03', 'MMBE']) {
    await runTcode(page, t);
    await page.keyboard.press('Escape');
  }
  await expect(page.getByText('Chapter 2 of 10')).toBeVisible();
  await page.getByRole('button', { name: 'Continue to Chapter 2' }).click();

  // Chapter 2 — production runs until the reorder alarm, then MD04 → ME51N → ME54N
  await page.getByRole('button', { name: /Next event/ }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Reorder point reached' }).first()).toBeVisible();
  await runTcode(page, 'MD04');
  await page.keyboard.press('Escape');
  await runTcode(page, 'ME51N');
  await page.getByRole('button', { name: 'Save requisition' }).click();
  await expect(page.locator('.statusbar')).toContainText('Purchase requisition 1000000001 created');
  await runTcode(page, 'ME54N');
  await page.getByRole('button', { name: 'Release', exact: true }).click();
  await expect(page.locator('.statusbar')).toContainText('released');
  await expect(page.getByText('Chapter 3 of 10')).toBeVisible();
  await expect(page.getByRole('dialog', { name: /Procurement Audit — Chapter 2/ })).toBeVisible();
  expect(errors).toEqual([]);
});
