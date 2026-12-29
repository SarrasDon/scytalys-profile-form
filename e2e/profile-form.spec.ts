import { expect, test, type Page } from '@playwright/test';

const MOCK_SERVER_PROFILE_KEY = 'scytalys:mock-server:profile';
const DRAFT_STORAGE_KEY = 'scytalys:client-draft:profile';

function getSkillItems(page: Page) {
  return page.locator('section[aria-labelledby="skills-heading"] ol > li');
}

async function openProfilePage(page: Page) {
  await page.goto('/');
  await expect(page.getByLabel(/full name/i)).toBeVisible();
}

test.describe('Profile form end-to-end flows', () => {
  test('auto-saves valid fields on an empty first visit without a Save button and persists across reload', async ({
    page,
  }) => {
    await openProfilePage(page);

    await expect(page.getByRole('button', { name: /^save$/i })).toHaveCount(0);
    await expect(page.getByLabel(/full name/i)).toHaveValue('');
    await expect(page.getByLabel(/email/i)).toHaveValue('');

    await page.getByLabel(/full name/i).fill('Ada Lovelace');
    await page.getByLabel(/email/i).fill('ada@example.com');
    await page.getByLabel(/phone/i).fill('+30 210 123 4567');

    await page.getByLabel(/country/i).fill('gre');
    await expect(page.getByRole('option', { name: 'Canada' })).toHaveCount(0);
    await page.getByRole('option', { name: 'Greece' }).click();

    await page.getByLabel(/date of birth/i).fill('1990-05-15');
    await page.getByLabel(/newsletter opt-in/i).check();
    await page.getByLabel(/bio/i).fill('Mathematician and writer.');

    await expect(page.getByRole('status')).toHaveText('Saving...');
    await expect(page.getByRole('status')).toHaveText('Saved');

    await page.reload();

    await expect(page.getByLabel(/full name/i)).toHaveValue('Ada Lovelace');
    await expect(page.getByLabel(/email/i)).toHaveValue('ada@example.com');
    await expect(page.getByLabel(/phone/i)).toHaveValue('+30 210 123 4567');
    await expect(page.getByLabel(/country/i)).toHaveValue('Greece');
    await expect(page.getByLabel(/date of birth/i)).toHaveValue('1990-05-15');
    await expect(page.getByLabel(/newsletter opt-in/i)).toBeChecked();
    await expect(page.getByLabel(/bio/i)).toHaveValue('Mathematician and writer.');
  });

  test('shows inline validation errors and persists only valid fields across reload', async ({
    page,
  }) => {
    await openProfilePage(page);

    const emailInput = page.getByLabel(/email/i);
    const fullNameInput = page.getByLabel(/full name/i);

    await emailInput.fill('not-an-email');
    await fullNameInput.click();

    await expect(page.getByText(/enter a valid email address/i)).toBeVisible();
    await expect(emailInput).toHaveAttribute('aria-invalid', 'true');

    await fullNameInput.fill('Ada Lovelace');
    await expect(page.getByRole('status')).toHaveText('Saved');

    const storedServerProfile = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as { fullName?: string; email?: string }) : null;
    }, MOCK_SERVER_PROFILE_KEY);

    expect(storedServerProfile?.fullName).toBe('Ada Lovelace');
    expect(storedServerProfile?.email).toBe('');

    await page.evaluate((key) => {
      window.localStorage.removeItem(key);
    }, DRAFT_STORAGE_KEY);

    await page.reload();

    await expect(page.getByLabel(/full name/i)).toHaveValue('Ada Lovelace');
    await expect(page.getByLabel(/email/i)).toHaveValue('');
  });

  test('adds, reorders with keyboard and drag-and-drop, removes skills, and persists the exact order', async ({
    page,
  }) => {
    await openProfilePage(page);

    const skillInput = page.getByLabel(/add a skill/i);
    const addButton = page.getByRole('button', { name: /^add skill$/i });

    for (const label of ['React', 'TypeScript', 'Playwright']) {
      await skillInput.fill(label);
      await addButton.click();
    }

    const skillItems = getSkillItems(page);
    await expect(skillItems).toHaveCount(3);
    await expect(skillItems.nth(0)).toContainText('React');
    await expect(skillItems.nth(1)).toContainText('TypeScript');
    await expect(skillItems.nth(2)).toContainText('Playwright');

    const movePlaywrightUp = page.getByRole('button', { name: /move playwright up/i });
    await movePlaywrightUp.focus();
    await page.keyboard.press('Enter');

    const moveReactDown = page.getByRole('button', { name: /move react down/i });
    await moveReactDown.focus();
    await page.keyboard.press('Enter');

    await expect(skillItems.nth(0)).toContainText('Playwright');
    await expect(skillItems.nth(1)).toContainText('React');
    await expect(skillItems.nth(2)).toContainText('TypeScript');

    await skillItems.nth(2).dragTo(skillItems.nth(0));

    await expect(skillItems.nth(0)).toContainText('TypeScript');
    await expect(skillItems.nth(1)).toContainText('Playwright');
    await expect(skillItems.nth(2)).toContainText('React');

    await page.getByRole('button', { name: /remove playwright/i }).click();

    await expect(skillItems).toHaveCount(2);
    await expect(skillItems.nth(0)).toContainText('TypeScript');
    await expect(skillItems.nth(1)).toContainText('React');
    await expect(page.getByRole('status')).toHaveText('Saving...');
    await expect(page.getByRole('status')).toHaveText('Saved');

    await page.reload();

    const reloadedItems = getSkillItems(page);
    await expect(reloadedItems).toHaveCount(2);
    await expect(reloadedItems.nth(0)).toContainText('TypeScript');
    await expect(reloadedItems.nth(1)).toContainText('React');
  });

  test('retries forced server errors and recovers when clicking Retry now', async ({ page }) => {
    await openProfilePage(page);

    await page.getByRole('button', { name: /network simulator/i }).click();
    const forceFailuresCheckbox = page.getByLabel(/force failures/i);
    await forceFailuresCheckbox.check();

    const fullNameInput = page.getByLabel(/full name/i);
    await fullNameInput.fill('Grace Hopper');

    await expect(page.getByRole('status')).toHaveText(/retrying save/i, { timeout: 5_000 });
    await expect(page.getByRole('status')).toHaveText(/error saving/i, { timeout: 20_000 });

    const retryButton = page.getByRole('button', { name: /retry now/i });
    await expect(retryButton).toBeVisible();
    await expect(fullNameInput).toHaveValue('Grace Hopper');

    await forceFailuresCheckbox.uncheck();
    await retryButton.click();

    await expect(page.getByRole('status')).toHaveText('Saved');
    await expect(retryButton).toBeHidden();

    await page.reload();
    await expect(page.getByLabel(/full name/i)).toHaveValue('Grace Hopper');
  });
});
