import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WaiverSigningStep from '@/pages/client-management/waiver/client/WaiverSigningStep';
import {
  getRequiredWaivers,
  signWaiver,
  WaiverOutdatedError,
  type RequiredWaiver,
  type WaiverSignature,
} from '@/pages/client-management/waiver/waiversApi';
import { expectNoAxeViolations } from '@/test/axe';
import { createTestI18n } from '@/test/i18nTestInstance';

// Fill out waiver: while booking, the client reads and signs each waiver their
// selected services require. A waiver whose current version they already signed
// is not asked again.

vi.mock('@/pages/client-management/waiver/waiversApi', async importOriginal => {
  const actual = await importOriginal<typeof import('@/pages/client-management/waiver/waiversApi')>();
  return {
    ...actual,
    getRequiredWaivers: vi.fn(),
    signWaiver: vi.fn(),
  };
});

const lashes: RequiredWaiver = {
  waiverId: 3,
  waiverVersionId: 32,
  versionNumber: 2,
  titleFr: 'Extensions de cils',
  titleEn: 'Eyelash extensions',
  bodyFr: 'Je comprends les risques de la colle.',
  bodyEn: 'I understand the risks of the glue.',
  signed: false,
  signedAt: null,
};

const allergies: RequiredWaiver = {
  ...lashes,
  waiverId: 5,
  waiverVersionId: 51,
  versionNumber: 1,
  titleFr: 'Allergies et consentement',
  titleEn: 'Allergies and consent',
  bodyFr: "J'ai déclaré mes allergies.",
  bodyEn: 'I declared my allergies.',
};

function signatureOf(waiver: RequiredWaiver, signedAt = '2026-12-16T15:00:00Z'): WaiverSignature {
  return {
    waiverSignatureId: 500 + waiver.waiverId,
    waiverId: waiver.waiverId,
    waiverVersionId: waiver.waiverVersionId,
    versionNumber: waiver.versionNumber,
    titleFr: waiver.titleFr,
    titleEn: waiver.titleEn,
    bodyFr: waiver.bodyFr,
    bodyEn: waiver.bodyEn,
    signedName: 'Maria Garcia',
    language: 'en',
    signedAt,
  };
}

const longDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'America/Toronto' }).format(new Date(iso));

async function renderStep(
  language = 'en',
  props: Partial<{ serviceIds: number[]; onReadyChange: (ready: boolean) => void }> = {},
) {
  const i18n = await createTestI18n(language);
  return render(
    <I18nextProvider i18n={i18n}>
      <main>
        <WaiverSigningStep serviceIds={props.serviceIds ?? [4]} onReadyChange={props.onReadyChange} />
      </main>
    </I18nextProvider>,
  );
}

async function waiverCard(title: string) {
  return (await screen.findByRole('heading', { name: title })).closest('article') as HTMLElement;
}

describe('WaiverSigningStep', () => {
  beforeEach(() => {
    vi.mocked(getRequiredWaivers).mockReset();
    vi.mocked(signWaiver).mockReset();
  });

  it('asks for the waivers of the selected services and shows each one to read, in English', async () => {
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes, allergies]);

    await renderStep('en', { serviceIds: [1, 4] });

    expect(getRequiredWaivers).toHaveBeenCalledWith([1, 4]);
    const card = await waiverCard('Eyelash extensions');
    // The text is in a region that can be scrolled with the keyboard.
    const text = within(card).getByRole('region', { name: /Eyelash extensions/ });
    expect(text).toHaveAttribute('tabindex', '0');
    expect(text).toHaveTextContent('I understand the risks of the glue.');
    expect(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' })).not.toBeChecked();
    expect(within(card).getByRole('textbox', { name: /Your full name/ })).toHaveValue('');
    expect(within(card).getByRole('button', { name: 'Sign' })).toBeInTheDocument();
    expect(await waiverCard('Allergies and consent')).toBeInTheDocument();
  });

  it('shows the waivers in French', async () => {
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes]);

    await renderStep('fr');

    const card = await waiverCard('Extensions de cils');
    expect(within(card).getByRole('region', { name: /Extensions de cils/ })).toHaveTextContent(
      'Je comprends les risques de la colle.',
    );
    expect(within(card).getByRole('checkbox', { name: "J'ai lu et j'accepte cette décharge" })).toBeInTheDocument();
    expect(within(card).getByRole('textbox', { name: /Votre nom complet/ })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Signer' })).toBeInTheDocument();
  });

  it('announces while loading, then tells the page whether every waiver is signed', async () => {
    let resolve: (waivers: RequiredWaiver[]) => void = () => {};
    vi.mocked(getRequiredWaivers).mockReturnValue(new Promise(r => (resolve = r)));
    const onReadyChange = vi.fn();

    await renderStep('en', { onReadyChange });

    expect(screen.getByRole('status')).toHaveTextContent('Loading waivers…');
    resolve([lashes]);
    await waiverCard('Eyelash extensions');
    expect(onReadyChange).toHaveBeenLastCalledWith(false);
  });

  // Signed for an earlier appointment: not asked again.
  it('does not ask again for a waiver whose current version is already signed', async () => {
    const onReadyChange = vi.fn();
    vi.mocked(getRequiredWaivers).mockResolvedValue([
      { ...lashes, signed: true, signedAt: '2026-12-01T15:00:00Z' },
    ]);

    await renderStep('en', { onReadyChange });

    const card = await waiverCard('Eyelash extensions');
    expect(within(card).getByText(`Signed on ${longDate('2026-12-01T15:00:00Z', 'en-CA')}`)).toBeInTheDocument();
    expect(within(card).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Sign' })).not.toBeInTheDocument();
    expect(onReadyChange).toHaveBeenLastCalledWith(true);
  });

  it('refuses to sign with information missing, explains why, and focuses the first problem', async () => {
    const user = userEvent.setup();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes]);
    await renderStep('en');
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    const checkbox = within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' });
    const name = within(card).getByRole('textbox', { name: /Your full name/ });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveAccessibleDescription('Check the box to confirm you agree.');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription(expect.stringContaining('Type your full name to sign.'));
    expect(checkbox).toHaveFocus();
    expect(signWaiver).not.toHaveBeenCalled();
  });

  it('refuses a name of only spaces', async () => {
    const user = userEvent.setup();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes]);
    await renderStep('en');
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
    await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), '   ');
    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    expect(within(card).getByRole('textbox', { name: /Your full name/ })).toHaveFocus();
    expect(signWaiver).not.toHaveBeenCalled();
  });

  it('signs the version shown with the typed name and language, then shows it as signed', async () => {
    const user = userEvent.setup();
    const onReadyChange = vi.fn();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes]);
    vi.mocked(signWaiver).mockResolvedValue(signatureOf(lashes));
    await renderStep('en', { onReadyChange });
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
    await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), ' Maria Garcia ');
    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    expect(signWaiver).toHaveBeenCalledWith({
      waiverId: 3,
      waiverVersionId: 32,
      signedName: 'Maria Garcia',
      agreed: true,
      language: 'en',
    });
    expect(await within(card).findByRole('status')).toHaveTextContent(
      `Signed on ${longDate('2026-12-16T15:00:00Z', 'en-CA')}`,
    );
    expect(within(card).queryByRole('button', { name: 'Sign' })).not.toBeInTheDocument();
    expect(onReadyChange).toHaveBeenLastCalledWith(true);
  });

  it('stays not ready until every waiver is signed', async () => {
    const user = userEvent.setup();
    const onReadyChange = vi.fn();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes, allergies]);
    vi.mocked(signWaiver).mockResolvedValue(signatureOf(lashes));
    await renderStep('en', { onReadyChange });
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
    await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), 'Maria Garcia');
    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    await within(card).findByRole('status');
    expect(onReadyChange).toHaveBeenLastCalledWith(false);
  });

  // The owner saved a new version while the client was reading.
  it('when the waiver was just updated, says so and shows the new version to sign', async () => {
    const user = userEvent.setup();
    const updated: RequiredWaiver = {
      ...lashes,
      waiverVersionId: 33,
      versionNumber: 3,
      bodyEn: 'New text about the glue.',
    };
    vi.mocked(getRequiredWaivers).mockResolvedValueOnce([lashes]).mockResolvedValueOnce([updated]);
    vi.mocked(signWaiver).mockRejectedValue(new WaiverOutdatedError());
    await renderStep('en');
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
    await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), 'Maria Garcia');
    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This waiver was just updated. Please read the new version and sign it.',
    );
    expect(await screen.findByText('New text about the glue.')).toBeInTheDocument();
    expect(getRequiredWaivers).toHaveBeenCalledTimes(2);
  });

  it('says so when the signature could not be saved, and keeps what was typed', async () => {
    const user = userEvent.setup();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes]);
    vi.mocked(signWaiver).mockRejectedValue(new Error('Failed to sign the waiver (HTTP 500).'));
    await renderStep('en');
    const card = await waiverCard('Eyelash extensions');

    await user.click(within(card).getByRole('checkbox', { name: 'I have read and agree to this waiver' }));
    await user.type(within(card).getByRole('textbox', { name: /Your full name/ }), 'Maria Garcia');
    await user.click(within(card).getByRole('button', { name: 'Sign' }));

    expect(await within(card).findByRole('alert')).toHaveTextContent(
      'The waiver could not be signed. Please try again.',
    );
    expect(within(card).getByRole('textbox', { name: /Your full name/ })).toHaveValue('Maria Garcia');
  });

  it('offers to try again when the waivers cannot be loaded', async () => {
    const user = userEvent.setup();
    vi.mocked(getRequiredWaivers)
      .mockRejectedValueOnce(new Error('Failed to load the required waivers (HTTP 500).'))
      .mockResolvedValueOnce([lashes]);
    await renderStep('en');

    expect(await screen.findByRole('alert')).toHaveTextContent('The waivers could not be loaded. Please try again.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await waiverCard('Eyelash extensions')).toBeInTheDocument();
  });

  it('has no accessibility violations, with or without errors shown', async () => {
    const user = userEvent.setup();
    vi.mocked(getRequiredWaivers).mockResolvedValue([lashes, { ...allergies, signed: true, signedAt: '2026-12-01T15:00:00Z' }]);
    const { container } = await renderStep('fr');
    const card = await waiverCard('Extensions de cils');

    await expectNoAxeViolations(container);

    await user.click(within(card).getByRole('button', { name: 'Signer' }));
    await expectNoAxeViolations(container);
  });
});
