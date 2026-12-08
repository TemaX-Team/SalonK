import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { bindDocumentLanguage } from '@/utils/documentLanguage';

// F8b: the page language is announced to assistive technology (WCAG 2.1 SC 3.1.1)
// and follows the FR/EN toggle (US-12.5).

describe('bindDocumentLanguage', () => {
  it('sets <html lang> to the current language and keeps it in sync', async () => {
    const i18n = i18next.createInstance();
    await i18n.init({ lng: 'fr', resources: {} });

    bindDocumentLanguage(i18n);
    expect(document.documentElement.lang).toBe('fr');

    await i18n.changeLanguage('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
