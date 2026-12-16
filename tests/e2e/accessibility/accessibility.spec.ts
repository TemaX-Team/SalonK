import { test } from '@playwright/test';
import { checkAccessibility } from '../helpers/accessibility';

test.describe('Accessibility compliance', () => {

    test('Homepage is accessible on desktop', async ({ page }) => {
        await page.setViewportSize({
            width: 1440,
            height: 900
        });

        await page.goto('/');
        await page.locator('main').waitFor();

        await checkAccessibility(page);
    });

    test('Homepage is accessible on mobile', async ({ page }) => {
        await page.setViewportSize({
            width: 390,
            height: 844
        });

        await page.goto('/');
        await page.locator('main').waitFor();

        await checkAccessibility(page);
    });
});