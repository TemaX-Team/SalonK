import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MyWaivers from '@/pages/client-management/waiver/client/MyWaivers';
import { getMyWaiverSignatures, type WaiverSignature } from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// Fill out waiver: completed waivers are saved to the client's profile. The client
// can read the exact text of each version they signed.

vi.mock('@/pages/client-management/waiver/waiversApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/pages/client-management/waiver/waiversApi')>();
  return { ...actual, getMyWaiverSignatures: vi.fn() };
});

const lashesV2: WaiverSignature = {
  waiverSignatureId: 502,
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  signedName: 'Maria Garcia',
  language: 'fr',
  signedAt: '2026-12-16T15:00:00Z',
};

const lashesV1: WaiverSignature = {
  ...lashesV2,
  waiverSignatureId: 501,
  waiverVersionId: 31,
  versionNumber: 1,
  bodyFr: 'Première version du texte.',
  bodyEn: 'First version of the text.',
  signedAt: '2026-11-02T15:00:00Z',
};

const longDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'America/Toronto' }).format(new Date(iso));

async function renderMyWaivers(language = 'en', refreshKey?: number) {
  const i18n = await createTestI18n(language);
  const page = (key?: number) => (
    <I18nextProvider i18n={i18n}>
      <main>
        <MyWaivers refreshKey={key} />
      </main>
    </I18nextProvider>
  );
  const view = render(page(refreshKey));
  return { ...view, refresh: (key: number) => view.rerender(page(key)) };
}

describe('MyWaivers', () => {
  beforeEach(() => {
    vi.mocked(getMyWaiverSignatures).mockReset();
  });

  it('lists every waiver the client signed, newest first, with its version, date and name', async () => {
    vi.mocked(getMyWaiverSignatures).mockResolvedValue([lashesV2, lashesV1]);

    await renderMyWaivers('en');

    const section = screen.getByRole('region', { name: 'My waivers' });
    const items = await within(section).findAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('heading', { name: 'Eyelash extensions' })).toBeInTheDocument();
    expect(within(items[0]).getByText('Version 2')).toBeInTheDocument();
    expect(
      within(items[0]).getByText(`Signed on ${longDate(lashesV2.signedAt, 'en-CA')} by Maria Garcia`),
    ).toBeInTheDocument();
    expect(within(items[1]).getByText('Version 1')).toBeInTheDocument();
  });

  it('shows the exact text of the version signed, on request', async () => {
    const user = userEvent.setup();
    vi.mocked(getMyWaiverSignatures).mockResolvedValue([lashesV1]);
    await renderMyWaivers('en');

    const item = (await screen.findAllByRole('listitem'))[0];
    const toggle = within(item).getByText('Read the waiver');
    expect(within(item).getByText('First version of the text.')).not.toBeVisible();

    await user.click(toggle);

    expect(within(item).getByText('First version of the text.')).toBeVisible();
  });

  it('is shown in French', async () => {
    vi.mocked(getMyWaiverSignatures).mockResolvedValue([lashesV2]);

    await renderMyWaivers('fr');

    const section = screen.getByRole('region', { name: 'Mes décharges' });
    expect(await within(section).findByRole('heading', { name: 'Extensions de cils' })).toBeInTheDocument();
    expect(
      within(section).getByText(`Signée le ${longDate(lashesV2.signedAt, 'fr-CA')} par Maria Garcia`),
    ).toBeInTheDocument();
  });

  it('says so when the client has not signed any waiver', async () => {
    vi.mocked(getMyWaiverSignatures).mockResolvedValue([]);

    await renderMyWaivers('en');

    expect(await screen.findByText("You haven't signed any waivers yet.")).toBeInTheDocument();
  });

  it('announces while loading, and offers to try again when loading fails', async () => {
    const user = userEvent.setup();
    vi.mocked(getMyWaiverSignatures)
      .mockRejectedValueOnce(new Error('Failed to load your waivers (HTTP 500).'))
      .mockResolvedValueOnce([lashesV2]);

    await renderMyWaivers('en');

    expect(screen.getByRole('status')).toHaveTextContent('Loading waivers…');
    expect(await screen.findByRole('alert')).toHaveTextContent('The waivers could not be loaded. Please try again.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Eyelash extensions' })).toBeInTheDocument();
  });

  // A waiver just signed in "Waivers to sign" on the same page joins the list.
  it('loads the list again when the page asks it to', async () => {
    vi.mocked(getMyWaiverSignatures).mockResolvedValueOnce([lashesV1]).mockResolvedValueOnce([lashesV2, lashesV1]);
    const { refresh } = await renderMyWaivers('en', 0);
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);

    refresh(1);

    expect(await screen.findByText('Version 2')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(getMyWaiverSignatures).toHaveBeenCalledTimes(2);
  });

  it('has no accessibility violations', async () => {
    vi.mocked(getMyWaiverSignatures).mockResolvedValue([lashesV2, lashesV1]);
    const { container } = await renderMyWaivers('fr');
    await screen.findAllByRole('listitem');

    await expectNoAxeViolations(container);
  });
});
