import { describe, expect, it } from 'vitest';
import enClient from '../../../../public/locale/en/client.json';
import frClient from '../../../../public/locale/fr/client.json';

// Fill out waiver: every text a client sees while signing waivers, or on their
// profile, exists in French and in English, and none is left empty.

type Messages = { [key: string]: string | Messages };

function flatten(messages: Messages, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(messages).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[`${prefix}${key}`, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

const fr = flatten(frClient as unknown as Messages);
const en = flatten(enClient as unknown as Messages);

const waiverKeys = (messages: Record<string, string>) =>
  Object.keys(messages)
    .filter(key => key.startsWith('waivers.') || key.startsWith('book.waivers.'))
    .sort();

describe('waiver translations', () => {
  it('have the same keys in French and in English', () => {
    expect(waiverKeys(fr).length).toBeGreaterThan(0);
    expect(waiverKeys(fr)).toEqual(waiverKeys(en));
  });

  it('are never empty', () => {
    for (const key of waiverKeys(fr)) {
      expect(fr[key].trim(), `fr ${key}`).not.toBe('');
      expect(en[key].trim(), `en ${key}`).not.toBe('');
    }
  });

  it('include every text the signing step and the profile use', () => {
    const used = [
      'waivers.loading',
      'waivers.loadError',
      'waivers.retry',
      'waivers.textLabel',
      'waivers.agree',
      'waivers.signedName',
      'waivers.signedNameHelp',
      'waivers.sign',
      'waivers.signing',
      'waivers.signed',
      'waivers.ownerNotice',
      'waivers.errors.agreeRequired',
      'waivers.errors.nameRequired',
      'waivers.errors.nameTooLong',
      'waivers.errors.outdated',
      'waivers.errors.saveError',
      'waivers.mine.title',
      'waivers.mine.empty',
      'waivers.mine.version',
      'waivers.mine.signedBy',
      'waivers.mine.read',
      'waivers.pending.title',
      'waivers.pending.intro',
      'waivers.pending.neededBy',
      'book.waivers.title',
      'book.waivers.signFirst',
      'book.errors.WAIVERS_NOT_SIGNED',
    ];

    for (const key of used) {
      expect(fr, `fr ${key}`).toHaveProperty([key]);
      expect(en, `en ${key}`).toHaveProperty([key]);
    }
  });

  it('keep the dates and names they show', () => {
    for (const messages of [fr, en]) {
      expect(messages['waivers.signed']).toContain('{{date}}');
      expect(messages['waivers.mine.signedBy']).toContain('{{date}}');
      expect(messages['waivers.mine.signedBy']).toContain('{{name}}');
      expect(messages['waivers.mine.version']).toContain('{{number}}');
      expect(messages['waivers.pending.neededBy']).toContain('{{date}}');
      expect(messages['waivers.textLabel']).toContain('{{title}}');
    }
  });
});
