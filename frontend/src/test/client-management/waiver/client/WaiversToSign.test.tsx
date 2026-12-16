import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WaiversToSign from '@/pages/client-management/waiver/client/WaiversToSign';
import {
  getPendingWaivers,
  signWaiver,
  WaiverOutdatedError,
  type PendingWaiver,
  type WaiverSignature,
} from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// Fill out waiver: the owner can book a client by phone without the waivers signed.
// The client then finds them on their profile, under "Waivers to sign", with the
// appointment that needs each one, and signs them there.

vi.mock('@/pages/client-management/waiver/waiversApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/pages/client-management/waiver/waiversApi')>();
  return {
    ...actual,
    getPendingWaivers: vi.fn(),
    signWaiver: vi.fn(),
  };
});

const lashes: PendingWaiver = {
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  signed: false,
  signedAt: null,
  neededBy: '2026-12-22T19:00:00Z',
};

const allergies: PendingWaiver = {
  ...lashes,
  waiverId: 5,
  waiverVersionId: 51,
  versionNumber: 1,
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
  bodyFr: "J'ai déclaré mes allergies.",
  bodyEn: 'I declared my allergies.',
  neededBy: '2027-01-05T15:00:00Z',
};

const signature: WaiverSignature = {
  waiverSignatureId: 503,
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: lashes.titleFr,
  titleEn: lashes.titleEn,
  bodyFr: lashes.bodyFr,
  bodyEn: lashes.bodyEn,
  signedName: 'Maria Garcia',
  language: 'en',
  signedAt: '2026-12-16T15:00:00Z',
};

const longDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'America/Toronto' }).format(new Date(iso));

async function renderToSign(language = 'en', onSigned?: () => void) {
  const i18n = await createTestI18n(language);
  return render(
    <I18nextProvider i18n={i18n}>
      <main>
        <WaiversToSign onSigned={onSigned} />
      </main>
    </I18nextProvider>,
  );
}

async function waiverCard(title: string) {
  return (await screen.findByRole('heading', { name: title })).closest('article') as HTMLElement;
}

async function fillAndSign(card: HTMLElement) {
  const user = userEvent.setup();
  await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
  await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), 'Maria Garcia');
  await user.click(within(card).getByRole('button', { name: 'Sign' }));
}

describe('WaiversToSign', () => {
  beforeEach(() => {
    vi.mocked(getPendingWaivers).mockReset();
    vi.mocked(signWaiver).mockReset();
  });

  it('lists each waiver to sign with the appointment that needs it, in English', async () => {
    vi.mocked(getPendingWaivers).mockResolvedValue([lashes, allergies]);

    await renderToSign('en');

    const section = await screen.findByRole('region', { name: 'Waivers to sign' });
    expect(within(section).getByRole('heading', { level: 2, name: 'Waivers to sign' })).toBeInTheDocument();
    const card = await waiverCard('Eyelash extensions');
    expect(section).toContainElement(card);
    expect(
      within(card).getByText(`Needed for your appointment on ${longDate(lashes.neededBy, 'en-CA')}`),
    ).toBeInTheDocument();
    expect(within(card).getByRole('region', { name: /Eyelash extensions/ })).toHaveTextContent(
      'I understand the risks of the glue.',
    );
    expect(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' })).toBeInTheDocument();
    expect(within(card).getByRole('textbox', { name: /Your full name/ })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Sign' })).toBeInTheDocument();
    expect(
      within(await waiverCard('Allergies and consent')).getByText(
        `Needed for your appointment on ${longDate(allergies.neededBy, 'en-CA')}`,
      ),
    ).toBeInTheDocument();
  });

  it('is shown in French', async () => {
    vi.mocked(getPendingWaivers).mockResolvedValue([lashes]);

    await renderToSign('fr');

    expect(await screen.findByRole('region', { name: 'Décharges à signer' })).toBeInTheDocument();
    const card = await waiverCard('Extensions de cils');
    expect(
      within(card).getByText(`Requise pour votre rendez-vous du ${longDate(lashes.neededBy, 'fr-CA')}`),
    ).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Signer' })).toBeInTheDocument();
  });

  // Nothing to sign: the profile does not show an empty section.
  it('shows nothing when no waiver is waiting to be signed', async () => {
    vi.mocked(getPendingWaivers).mockResolvedValue([]);

    await renderToSign('en');
    await waitFor(() => expect(getPendingWaivers).toHaveBeenCalled());
    await act(async () => {});

    expect(screen.queryByRole('region', { name: 'Waivers to sign' })).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toBeEmptyDOMElement();
  });

  it('signs the version shown, confirms it, and tells the profile', async () => {
    const onSigned = vi.fn();
    vi.mocked(getPendingWaivers).mockResolvedValue([lashes]);
    vi.mocked(signWaiver).mockResolvedValue(signature);
    await renderToSign('en', onSigned);
    const card = await waiverCard('Eyelash extensions');

    await fillAndSign(card);

    expect(signWaiver).toHaveBeenCalledWith({
      waiverId: 3,
      waiverVersionId: 32,
      signedName: 'Maria Garcia',
      agreed: true,
      language: 'en',
    });
    expect(await within(card).findByRole('status')).toHaveTextContent(
      `Signed on ${longDate(signature.signedAt, 'en-CA')}`,
    );
    expect(within(card).queryByRole('button', { name: 'Sign' })).not.toBeInTheDocument();
    expect(onSigned).toHaveBeenCalledTimes(1);
  });

  it('refuses to sign with information missing', async () => {
    const user = userEvent.setup();
    vi.mocked(getPendingWaivers).mockResolvedValue([lashes]);
    await renderToSign('en');
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    expect(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' })).toHaveFocus();
    expect(within(card).getByRole('textbox', { name: /Your full name/ })).toHaveAttribute('aria-invalid', 'true');
    expect(signWaiver).not.toHaveBeenCalled();
  });

  // The owner saved a new version while the client was reading.
  it('shows the new version to sign when the waiver was just updated', async () => {
    const onSigned = vi.fn();
    vi.mocked(getPendingWaivers)
      .mockResolvedValueOnce([lashes])
      .mockResolvedValueOnce([{ ...lashes, waiverVersionId: 33, versionNumber: 3, bodyEn: 'The new glue text.' }]);
    vi.mocked(signWaiver).mockRejectedValue(new WaiverOutdatedError());
    await renderToSign('en', onSigned);

    await fillAndSign(await waiverCard('Eyelash extensions'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This waiver was just updated. Please read the new version and sign it.',
    );
    expect(await screen.findByText('The new glue text.')).toBeInTheDocument();
    expect(getPendingWaivers).toHaveBeenCalledTimes(2);
    expect(onSigned).not.toHaveBeenCalled();
  });

  it('says so when the waivers cannot be loaded, and tries again on request', async () => {
    const user = userEvent.setup();
    vi.mocked(getPendingWaivers).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce([lashes]);
    await renderToSign('en');

    const section = await screen.findByRole('region', { name: 'Waivers to sign' });
    expect(within(section).getByRole('alert')).toHaveTextContent(
      'The waivers could not be loaded. Please try again.',
    );

    await user.click(within(section).getByRole('button', { name: 'Try again' }));

    expect(await waiverCard('Eyelash extensions')).toBeInTheDocument();
    expect(getPendingWaivers).toHaveBeenCalledTimes(2);
  });

  it('has no accessibility violations', async () => {
    vi.mocked(getPendingWaivers).mockResolvedValue([lashes, allergies]);
    const { container } = await renderToSign('en');
    await waiverCard('Eyelash extensions');

    await expectNoAxeViolations(container);
  });
});
