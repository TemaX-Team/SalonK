import {
    describe,
    it,
    expect,
    vi,
    beforeEach,
    afterEach,
} from 'vitest';

import {
    render,
    screen,
    cleanup,
    waitFor,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';

import ClientProfile from '@/pages/client-management/client/ClientProfile';

import { clientProfileApi } from '@/pages/client-management/client/clientProfileApi';

import { expectNoAxeViolations } from '@/test/axe';

vi.mock('react-i18next', () => ({
    useTranslation: vi.fn(),
}));

vi.mock(
    '@/pages/client-management/client/clientProfileApi',
    () => ({
        clientProfileApi: {
            getMyProfile: vi.fn(),
            updateMyProfile: vi.fn(),
        },
    })
);

// Fill out waiver: the waivers still to sign and the signed waivers are on the
// profile. Each is tested in its own file; here stand-ins show they are part of
// the page, and that signing one refreshes the list of signed waivers.
vi.mock('@/pages/client-management/waiver/client/MyWaivers', () => ({
    default: ({ refreshKey }: { refreshKey?: number }) => (
        <section aria-label="stand-in: my waivers">
            {`refreshed ${refreshKey ?? 0} times`}
        </section>
    ),
}));

vi.mock('@/pages/client-management/waiver/client/WaiversToSign', () => ({
    default: ({ onSigned }: { onSigned?: () => void }) => (
        <section aria-label="stand-in: waivers to sign">
            <button type="button" onClick={onSigned}>
                stand-in: sign a waiver
            </button>
        </section>
    ),
}));

const profile = {
    clientId: '1',
    fullName: 'Maria Garcia',
    email: 'maria@example.com',
    phoneNumber: '514-555-0105',
    status: 'Active',
    canBookRecurring: false,
    notificationPreference: 'Email',
};

function mockTranslation(ready = true) {
    vi.mocked(useTranslation).mockReturnValue({
        t: (key: string) => key,
        ready,
        i18n: { language: 'en' },
    } as unknown as ReturnType<typeof useTranslation>);
}

async function openProfile() {
    const user = userEvent.setup();

    render(<ClientProfile />);

    await screen.findByLabelText('fullName');

    return user;
}

async function editProfile() {
    const user = await openProfile();

    await user.click(
        screen.getByRole('button', { name: 'edit' })
    );

    return user;
}

describe('ClientProfile', () => {
    beforeEach(() => {
        vi.resetAllMocks();

        mockTranslation();

        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockResolvedValue(profile);

        vi.mocked(
            clientProfileApi.updateMyProfile
        ).mockResolvedValue(profile);
    });

    afterEach(() => {
        cleanup();
    });

    it('displays the profile heading', () => {
        render(<ClientProfile />);

        expect(
            screen.getByRole('heading', { name: 'title' })
        ).toBeInTheDocument();
    });

    it('shows the waivers the client signed on their profile', async () => {
        await openProfile();

        expect(
            screen.getByRole('region', { name: 'stand-in: my waivers' })
        ).toBeInTheDocument();
    });

    it('shows the waivers still to sign on the profile, before the signed ones', async () => {
        await openProfile();

        const toSign = screen.getByRole('region', { name: 'stand-in: waivers to sign' });
        const signed = screen.getByRole('region', { name: 'stand-in: my waivers' });
        expect(
            toSign.compareDocumentPosition(signed) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });

    it('refreshes the signed waivers after the client signs one', async () => {
        const user = await openProfile();
        const signed = screen.getByRole('region', { name: 'stand-in: my waivers' });
        expect(signed).toHaveTextContent('refreshed 0 times');

        await user.click(screen.getByRole('button', { name: 'stand-in: sign a waiver' }));

        expect(signed).toHaveTextContent('refreshed 1 times');
    });

    it('waits until translations are ready', () => {
        mockTranslation(false);

        render(<ClientProfile />);

        expect(screen.getByRole('main')).toHaveAttribute(
            'aria-busy',
            'true'
        );
    });

    it('displays the loading state', () => {
        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockImplementation(() => new Promise(() => { }));

        render(<ClientProfile />);

        expect(screen.getByRole('status')).toHaveTextContent(
            'loading'
        );
    });

    it('loads the authenticated client information', async () => {
        await openProfile();

        expect(screen.getByLabelText('fullName')).toHaveValue(
            'Maria Garcia'
        );

        expect(screen.getByLabelText('email')).toHaveValue(
            'maria@example.com'
        );

        expect(screen.getByLabelText('phone')).toHaveValue(
            '5145550105'
        );

        expect(
            clientProfileApi.getMyProfile
        ).toHaveBeenCalledWith(expect.any(AbortSignal));
    });

    it('normalizes an existing phone with a country code', async () => {
        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockResolvedValue({
            ...profile,
            phoneNumber: '+1 (514) 555-0105',
        });

        await openProfile();

        expect(screen.getByLabelText('phone')).toHaveValue(
            '5145550105'
        );
    });

    it('handles missing contact information', async () => {
        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockResolvedValue({
            ...profile,
            email: null,
            phoneNumber: '',
        });

        await openProfile();

        expect(screen.getByLabelText('email')).toHaveValue('');
        expect(screen.getByLabelText('phone')).toHaveValue('');
    });

    it('keeps all fields read-only initially', async () => {
        await openProfile();

        for (const field of ['fullName', 'email', 'phone']) {
            expect(screen.getByLabelText(field)).toHaveAttribute(
                'readonly'
            );
        }

        expect(
            screen.queryByRole('button', { name: 'save' })
        ).not.toBeInTheDocument();
    });

    it('enables all editable fields', async () => {
        await editProfile();

        for (const field of ['fullName', 'email', 'phone']) {
            expect(
                screen.getByLabelText(field)
            ).not.toHaveAttribute('readonly');
        }

        expect(
            screen.getByRole('button', { name: 'save' })
        ).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'cancel' })
        ).toBeInTheDocument();
    });

    it('updates all personal information successfully', async () => {
        const user = await editProfile();

        const name = screen.getByLabelText('fullName');
        const email = screen.getByLabelText('email');
        const phone = screen.getByLabelText('phone');

        await user.clear(name);
        await user.type(name, 'Maria Updated');

        await user.clear(email);
        await user.type(email, 'updated@example.com');

        await user.clear(phone);
        await user.type(phone, '5145559999');

        vi.mocked(
            clientProfileApi.updateMyProfile
        ).mockResolvedValue({
            ...profile,
            fullName: 'Maria Updated',
            email: 'updated@example.com',
            phoneNumber: '5145559999',
        });

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        expect(
            clientProfileApi.updateMyProfile
        ).toHaveBeenCalledWith({
            fullName: 'Maria Updated',
            email: 'updated@example.com',
            phoneNumber: '5145559999',
        });

        expect(
            await screen.findByText('saveSuccess')
        ).toBeInTheDocument();

        expect(name).toHaveValue('Maria Updated');
        expect(email).toHaveValue('updated@example.com');
        expect(phone).toHaveValue('5145559999');
        expect(name).toHaveAttribute('readonly');
    });

    it('allows clearing the optional phone number', async () => {
        const user = await editProfile();

        await user.clear(screen.getByLabelText('phone'));

        vi.mocked(
            clientProfileApi.updateMyProfile
        ).mockResolvedValue({
            ...profile,
            phoneNumber: '',
        });

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        expect(
            clientProfileApi.updateMyProfile
        ).toHaveBeenCalledWith({
            fullName: 'Maria Garcia',
            email: 'maria@example.com',
            phoneNumber: null,
        });

        expect(await screen.findByText('saveSuccess'))
            .toBeInTheDocument();

        expect(screen.getByLabelText('phone')).toHaveValue('');
    });

    it('cancels editing and restores original values', async () => {
        const user = await editProfile();

        const name = screen.getByLabelText('fullName');

        await user.clear(name);
        await user.type(name, 'Unsaved Name');

        await user.click(
            screen.getByRole('button', { name: 'cancel' })
        );

        expect(name).toHaveValue('Maria Garcia');
        expect(name).toHaveAttribute('readonly');

        expect(
            clientProfileApi.updateMyProfile
        ).not.toHaveBeenCalled();
    });

    it.each([
        ['fullName', '', 'invalidName'],
        ['fullName', 'Maria123', 'invalidName'],
        ['fullName', '@@@', 'invalidName'],
        ['email', '', 'invalidEmail'],
        ['email', 'invalid-email', 'invalidEmail'],
        ['email', 'maria@example', 'invalidEmail'],
        ['phone', '123', 'invalidPhone'],
        ['phone', 'abcdefghij', 'invalidPhone'],
        ['phone', '12345678901', 'invalidPhone'],
    ])(
        'rejects invalid %s value "%s"',
        async (field, value, error) => {
            const user = await editProfile();

            const input = screen.getByLabelText(field);

            await user.clear(input);

            if (value) {
                await user.type(input, value);
            }

            await user.click(
                screen.getByRole('button', { name: 'save' })
            );

            expect(
                await screen.findByText(error)
            ).toBeInTheDocument();

            expect(input).toHaveAttribute('aria-invalid', 'true');

            expect(input).toHaveFocus();

            expect(
                clientProfileApi.updateMyProfile
            ).not.toHaveBeenCalled();
        }
    );

    it('clears validation errors when corrected', async () => {
        const user = await editProfile();

        const name = screen.getByLabelText('fullName');

        await user.clear(name);
        await user.type(name, '123');

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        expect(
            screen.getByText('invalidName')
        ).toBeInTheDocument();

        await user.clear(name);
        await user.type(name, 'Maria Garcia');

        expect(
            screen.queryByText('invalidName')
        ).not.toBeInTheDocument();

        expect(name).not.toHaveAttribute('aria-invalid');
    });

    it('displays a profile loading error', async () => {
        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockRejectedValue(new Error('HTTP_500'));

        render(<ClientProfile />);

        expect(await screen.findByRole('alert'))
            .toHaveTextContent('loadError');
    });

    it('retries loading the profile after an error', async () => {
        vi.mocked(
            clientProfileApi.getMyProfile
        ).mockRejectedValueOnce(new Error('HTTP_500'));

        const user = userEvent.setup();

        render(<ClientProfile />);

        await screen.findByRole('alert');

        await user.click(
            screen.getByRole('button', { name: 'retry' })
        );

        expect(
            await screen.findByLabelText('fullName')
        ).toHaveValue('Maria Garcia');

        expect(
            clientProfileApi.getMyProfile
        ).toHaveBeenCalledTimes(2);
    });

    it('displays a save error and preserves unsaved changes', async () => {
        vi.mocked(
            clientProfileApi.updateMyProfile
        ).mockRejectedValue(new Error('HTTP_500'));

        const user = await editProfile();

        const name = screen.getByLabelText('fullName');

        await user.clear(name);
        await user.type(name, 'Maria Updated');

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        expect(await screen.findByRole('alert'))
            .toHaveTextContent('saveError');

        expect(name).toHaveValue('Maria Updated');
        expect(name).not.toHaveAttribute('readonly');
    });

    it('disables actions while saving', async () => {
        vi.mocked(
            clientProfileApi.updateMyProfile
        ).mockImplementation(() => new Promise(() => { }));

        const user = await editProfile();

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        await waitFor(() => {
            expect(
                screen.getByRole('button', { name: 'saving' })
            ).toBeDisabled();

            expect(
                screen.getByRole('button', { name: 'cancel' })
            ).toBeDisabled();

            expect(screen.getByLabelText('fullName'))
                .toBeDisabled();
        });
    });

    it('does not expose private owner information', async () => {
        await openProfile();

        expect(screen.queryByLabelText(/notes/i))
            .not.toBeInTheDocument();

        expect(screen.queryByLabelText(/status/i))
            .not.toBeInTheDocument();

        expect(screen.queryByLabelText(/reports/i))
            .not.toBeInTheDocument();
    });

    it('has no automated accessibility violations in read-only mode', async () => {
        await openProfile();

        await expectNoAxeViolations(
            screen.getByRole('main')
        );
    });

    it('has no automated accessibility violations in editing mode', async () => {
        await editProfile();

        await expectNoAxeViolations(
            screen.getByRole('main')
        );
    });

    it('has no automated accessibility violations with validation errors', async () => {
        const user = await editProfile();

        await user.clear(
            screen.getByLabelText('fullName')
        );

        await user.click(
            screen.getByRole('button', { name: 'save' })
        );

        await screen.findByText('invalidName');

        await expectNoAxeViolations(
            screen.getByRole('main')
        );
    });
});