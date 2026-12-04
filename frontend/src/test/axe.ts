import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Accessibility check against WCAG 2.1 level A and AA rules (decision D2).
 * jsdom cannot compute colours, so colour-contrast is reported by axe as
 * "incomplete" rather than as a violation; it is covered in the browser.
 */
export async function expectNoAxeViolations(context: Element): Promise<void> {
  const results = await axe.run(context, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    },
  });

  const violations = results.violations.map(
    violation =>
      `${violation.id}: ${violation.nodes
        .map(node => node.target.join(' '))
        .join(', ')}`
  );

  expect(violations).toEqual([]);
}
