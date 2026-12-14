import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NavBar } from '@/shared/components/top&bottom/Navbar';
import { AuthContext } from '@/auth/AuthContext';
import { ROLES, type Role } from '@/auth/roles';

vi.mock('react-i18next', () => ({
    useTranslation: vi.fn(),
}));

const auth = vi.hoisted(() => ({
    isAuthenticated: false,
    isLoading: false,
    loginWithRedirect: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@auth0/auth0-react', () => ({
    useAuth0: () => auth,
}));

const changeLanguageMock = vi.fn();

function mockLanguage(language: string) {
    vi.mocked(useTranslation).mockReturnValue({
        t: (key: string) => key,
        i18n: {
            language,
            changeLanguage: changeLanguageMock,
        },
    } as unknown as ReturnType<typeof useTranslation>);
}

function renderNavBar() {
    return render(
        <MemoryRouter>
            <NavBar />
        </MemoryRouter>
    );
}

function renderNavBarAs(role: Role) {
    auth.isAuthenticated = true;

    return render(
        <MemoryRouter>
            <AuthContext.Provider
                value={{
                    isLoading: false,
                    isAuthenticated: true,
                    role,
                    getAccessToken: () => Promise.resolve(null),
                }}
            >
                <NavBar />
            </AuthContext.Provider>
        </MemoryRouter>
    );
}

describe('NavBar', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        auth.isAuthenticated = false;
        auth.isLoading = false;

        mockLanguage('en');
    });


    it('renders the SalonK logo', () => {
        renderNavBar();

        expect(screen.getByRole('img', { name: 'SalonK' }))
            .toBeInTheDocument();
    });

    it('renders all navigation links', () => {
        renderNavBar();

        const links = [
            'Home',
            'Services',
            'Book',
            'Events',
            'Gallery',
            'Contact',
        ];

        links.forEach((label) => {
            expect(screen.getByRole('link', { name: label }))
                .toBeInTheDocument();
        });
    });

    it('renders the correct navigation destinations', () => {
        renderNavBar();

        expect(screen.getByRole('link', { name: 'Home' }))
            .toHaveAttribute('href', '#home');

        // US-12.1: the Services tab navigates to the services page (decision D4).
        expect(screen.getByRole('link', { name: 'Services' }))
            .toHaveAttribute('href', '/services');

        // SLK-27: the Book tab opens the booking page.
        expect(screen.getByRole('link', { name: 'Book' }))
            .toHaveAttribute('href', '/book');

        expect(screen.getByRole('link', { name: 'Events' }))
            .toHaveAttribute('href', '#events');

        expect(screen.getByRole('link', { name: 'Gallery' }))
            .toHaveAttribute('href', '#gallery');

        expect(screen.getByRole('link', { name: 'Contact' }))
            .toHaveAttribute('href', '#contact');
    });



    it('highlights EN when English is active', () => {
        mockLanguage('en');

        renderNavBar();

        expect(screen.getByRole('button', { name: 'EN' }))
            .toHaveClass('active');

        expect(screen.getByRole('button', { name: 'FR' }))
            .not.toHaveClass('active');
    });

    it('highlights FR when French is active', () => {
        mockLanguage('fr');

        renderNavBar();

        expect(screen.getByRole('button', { name: 'FR' }))
            .toHaveClass('active');

        expect(screen.getByRole('button', { name: 'EN' }))
            .not.toHaveClass('active');
    });

    it('changes the language to English when EN is clicked', async () => {
        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'EN' })
        );

        expect(changeLanguageMock).toHaveBeenCalledWith('en');
    });

    it('changes the language to French when FR is clicked', async () => {
        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'FR' })
        );

        expect(changeLanguageMock).toHaveBeenCalledWith('fr');
    });

    //auth tests

    it('renders the sign-in button when unauthenticated', () => {
        renderNavBar();

        expect(screen.getByRole('button', { name: 'Signin' }))
            .toBeInTheDocument();
    });

    it('calls Auth0 login when the sign-in button is clicked', async () => {
        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'Signin' })
        );

        expect(auth.loginWithRedirect)
            .toHaveBeenCalledTimes(1);
    });

    it('does not display the profile button when unauthenticated', () => {
        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Profile menu' }))
            .not.toBeInTheDocument();
    });

    it('displays the profile button when authenticated', () => {
        auth.isAuthenticated = true;

        renderNavBar();

        expect(screen.getByRole('button', { name: 'Profile menu' }))
            .toBeInTheDocument();
    });

    it('does not display the sign-in button when authenticated', () => {
        auth.isAuthenticated = true;

        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Signin' }))
            .not.toBeInTheDocument();
    });

    it('hides authentication controls while loading', () => {
        auth.isLoading = true;

        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Signin' }))
            .not.toBeInTheDocument();

        expect(screen.queryByRole('button', { name: 'Profile menu' }))
            .not.toBeInTheDocument();
    });

    it('hides the profile button while authentication is loading', () => {
        auth.isAuthenticated = true;
        auth.isLoading = true;

        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Profile menu' }))
            .not.toBeInTheDocument();
    });

    // Profile dropdown tests

    it('keeps the profile dropdown closed by default', () => {
        auth.isAuthenticated = true;

        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Signout' }))
            .not.toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Profile menu' }))
            .toHaveAttribute('aria-expanded', 'false');
    });

    it('opens the profile dropdown when clicked', async () => {
        auth.isAuthenticated = true;

        const user = userEvent.setup();

        renderNavBar();

        const profileButton = screen.getByRole('button', {
            name: 'Profile menu',
        });

        await user.click(profileButton);

        expect(screen.getByRole('button', { name: 'Signout' }))
            .toBeInTheDocument();

        expect(profileButton)
            .toHaveAttribute('aria-expanded', 'true');
    });

    it('closes the profile dropdown when clicked again', async () => {
        auth.isAuthenticated = true;

        const user = userEvent.setup();

        renderNavBar();

        const profileButton = screen.getByRole('button', {
            name: 'Profile menu',
        });

        await user.click(profileButton);
        await user.click(profileButton);

        expect(screen.queryByRole('button', { name: 'Signout' }))
            .not.toBeInTheDocument();

        expect(profileButton)
            .toHaveAttribute('aria-expanded', 'false');
    });

    it('closes the profile dropdown when a navigation link is clicked', async () => {
        auth.isAuthenticated = true;

        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'Profile menu' })
        );

        await user.click(
            screen.getByRole('link', { name: 'Home' })
        );

        expect(screen.queryByRole('button', { name: 'Signout' }))
            .not.toBeInTheDocument();
    });

    //Logout tests

    it('calls Auth0 logout when sign-out is clicked', async () => {
        auth.isAuthenticated = true;

        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'Profile menu' })
        );

        await user.click(
            screen.getByRole('button', { name: 'Signout' })
        );

        expect(auth.logout)
            .toHaveBeenCalledTimes(1);

        expect(auth.logout).toHaveBeenCalledWith({
            logoutParams: {
                returnTo: window.location.origin,
            },
        });
    });

    it('closes the profile dropdown after signing out', async () => {
        auth.isAuthenticated = true;

        const user = userEvent.setup();

        renderNavBar();

        await user.click(
            screen.getByRole('button', { name: 'Profile menu' })
        );

        await user.click(
            screen.getByRole('button', { name: 'Signout' })
        );

        expect(screen.queryByRole('button', { name: 'Signout' }))
            .not.toBeInTheDocument();
    });

    it('does not display sign-out when unauthenticated', () => {
        renderNavBar();

        expect(screen.queryByRole('button', { name: 'Signout' }))
            .not.toBeInTheDocument();
    });

    it('displays the sign-in button when authentication state changes to signed out', () => {
        auth.isAuthenticated = true;

        const { rerender } = renderNavBar();

        expect(screen.getByRole('button', { name: 'Profile menu' }))
            .toBeInTheDocument();

        auth.isAuthenticated = false;

        rerender(
            <MemoryRouter>
                <NavBar />
            </MemoryRouter>
        );

        expect(screen.getByRole('button', { name: 'Signin' }))
            .toBeInTheDocument();

        expect(screen.queryByRole('button', { name: 'Profile menu' }))
            .not.toBeInTheDocument();
    });

        // Owner dashboard link (SLK-90)

    it('shows the Owner a dashboard link in the profile menu', async () => {
        const user = userEvent.setup();

        renderNavBarAs(ROLES.Owner);

        await user.click(
            screen.getByRole('button', { name: 'Profile menu' })
        );

        expect(screen.getByRole('link', { name: 'OwnerDashboard' }))
            .toHaveAttribute('href', '/owner/dashboard');
    });

    it.each([ROLES.Client, ROLES.Artist])(
        'hides the dashboard link from %s',
        async (role) => {
            const user = userEvent.setup();

            renderNavBarAs(role);

            await user.click(
                screen.getByRole('button', { name: 'Profile menu' })
            );

            expect(screen.queryByRole('link', { name: 'OwnerDashboard' }))
                .not.toBeInTheDocument();
        }
    );

        it('shows the Owner a dashboard link in the mobile menu', async () => {
        const user = userEvent.setup();

        renderNavBarAs(ROLES.Owner);

        await user.click(
            screen.getByRole('button', { name: 'Open navigation menu' })
        );

        expect(screen.getByRole('link', { name: 'OwnerDashboard' }))
            .toHaveAttribute('href', '/owner/dashboard');
    });

    it('hides the mobile dashboard link from a Client', async () => {
        const user = userEvent.setup();

        renderNavBarAs(ROLES.Client);

        await user.click(
            screen.getByRole('button', { name: 'Open navigation menu' })
        );

        expect(screen.queryByRole('link', { name: 'OwnerDashboard' }))
            .not.toBeInTheDocument();
    });

    // SLK-27 review: artists can't book, so they don't see the Book tab.
    it('hides the Book tab from artists', () => {
        mockLanguage('en');
        renderNavBarAs(ROLES.Artist);

        expect(screen.queryByRole('link', { name: 'Book' })).not.toBeInTheDocument();
    });

    it.each([ROLES.Client, ROLES.Owner])('shows the Book tab to %s', role => {
        mockLanguage('en');
        renderNavBarAs(role);

        expect(screen.getByRole('link', { name: 'Book' })).toHaveAttribute('href', '/book');
    });
});
