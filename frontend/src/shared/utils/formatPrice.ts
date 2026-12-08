/**
 * Formats a ServicePrice amount (Figure 5-11) in Canadian dollars for the
 * current language: "45,00 $" in French, "$45.00" in English (decision D7).
 */
export function formatPrice(amount: number, language: string): string {
  const locale = language.toLowerCase().startsWith('fr') ? 'fr-CA' : 'en-CA';

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CAD',
  }).format(amount);
}
