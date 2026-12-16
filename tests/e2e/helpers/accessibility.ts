import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Fails on any WCAG 2.x A/AA violation. Pass `include` (a CSS selector) to check
 * only that part of the page.
 */
export async function checkAccessibility(page: Page, include?: string) {
    const builder = new AxeBuilder({ page });
    if (include) {
        builder.include(include);
    }

    const results = await builder
        .withTags([
            'wcag2a',
            'wcag2aa',
            'wcag21a',
            'wcag21aa',
            'wcag22aa'
        ])
        .analyze();

    expect(
        results.violations,
        JSON.stringify(results.violations, null, 2)
    ).toEqual([]);
}