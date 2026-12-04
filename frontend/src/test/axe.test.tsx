import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '@/test/axe';

// Guards the accessibility tests (F11*) against passing vacuously.

describe('expectNoAxeViolations', () => {
  it('fails when the markup breaks a WCAG rule', async () => {
    const { container } = render(<img src="logo.png" />);

    await expect(expectNoAxeViolations(container)).rejects.toThrow(
      /image-alt/
    );
  });

  it('passes for accessible markup', async () => {
    const { container } = render(<img src="logo.png" alt="SalonK" />);

    await expectNoAxeViolations(container);
  });
});
