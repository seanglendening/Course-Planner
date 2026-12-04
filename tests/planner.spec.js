const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('six-step planner completes and preserves user choices', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Harvard Unified Course Planner' })).toBeVisible();
  await page.getByLabel('Academic and career goals').fill('public finance leadership city management');
  await page.getByLabel('Constraints or preferences').fill('avoid January courses');
  await page.getByRole('button', { name: 'Continue →' }).click();

  await expect(page.getByRole('heading', { name: /Choose schools/ })).toBeVisible();
  await page.getByRole('button', { name: 'Continue →' }).click();

  await expect(page.getByRole('heading', { name: /Review ranked candidates/ })).toBeVisible();
  await expect(page.locator('article.course')).toHaveCount(7);
  await page.getByRole('button', { name: 'Continue →' }).click();

  await expect(page.getByRole('heading', { name: /Select a planning pool/ })).toBeVisible();
  await page.locator('input[name="course"]').first().check();
  await page.locator('input[name="course"]').nth(1).check();
  await page.getByRole('button', { name: 'Continue →' }).click();

  await expect(page.getByRole('heading', { name: /Compare draft plans/ })).toBeVisible();
  await expect(page.locator('.draft')).toHaveCount(3);
  await page.getByRole('button', { name: 'Continue →' }).click();

  await expect(page.getByRole('heading', { name: /Registration verification checklist/ })).toBeVisible();
  await expect(page.locator('.check')).toHaveCount(6);

  await page.reload();
  await expect(page.getByRole('heading', { name: /Registration verification checklist/ })).toBeVisible();
});

test('non-HKS selection never fabricates results', async ({ page }) => {
  await page.getByRole('button', { name: /2 Schools/ }).click();
  await page.getByLabel('Harvard Kennedy School').uncheck();
  await page.getByLabel('Harvard Law School').check();
  await page.getByRole('button', { name: 'Continue →' }).click();
  await expect(page.getByText(/No course records are available/)).toBeVisible();
  await expect(page.locator('article.course')).toHaveCount(0);
});

test('clear data resets the planner', async ({ page }) => {
  await page.getByRole('button', { name: /6 Checklist/ }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Clear my browser data' }).click();
  await expect(page.getByRole('heading', { name: /Build your profile/ })).toBeVisible();
});

test('mobile layout has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
