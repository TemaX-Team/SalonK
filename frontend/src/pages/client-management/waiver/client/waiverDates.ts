/** A signing date, written out in the client's language ("16 décembre 2026", "December 16, 2026"). */
export function formatSignedDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(language.toLowerCase().startsWith('fr') ? 'fr-CA' : 'en-CA', {
    dateStyle: 'long',
    timeZone: 'America/Toronto',
  }).format(new Date(iso));
}
