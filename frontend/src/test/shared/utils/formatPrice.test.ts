import { describe, expect, it } from 'vitest';
import { formatPrice } from '@/shared/utils/formatPrice';

// F10: ServicePrice.amount (Figure 5-11) shown in CAD per locale (decision D7).

describe('formatPrice', () => {
  it('formats French prices the Canadian French way', () => {
    expect(formatPrice(45, 'fr')).toBe('45,00 $');
    expect(formatPrice(150.5, 'fr-CA')).toBe('150,50 $');
  });

  it('formats English prices the Canadian English way', () => {
    expect(formatPrice(45, 'en')).toBe('$45.00');
    expect(formatPrice(150.5, 'en-US')).toBe('$150.50');
  });
});
