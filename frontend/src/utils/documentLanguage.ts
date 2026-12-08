import type { i18n as I18n } from 'i18next';

/**
 * Keeps <html lang> equal to the active language so assistive technology
 * reads the page correctly (WCAG 2.1 SC 3.1.1) as the FR/EN toggle changes it.
 */
export function bindDocumentLanguage(i18n: I18n): void {
  const apply = (language?: string): void => {
    if (language) {
      document.documentElement.lang = language;
    }
  };

  apply(i18n.resolvedLanguage ?? i18n.language);
  i18n.on('languageChanged', apply);
}
