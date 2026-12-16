import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import logo from '@/assets/logo.png';
import { useAuth0 } from '@auth0/auth0-react';
import { Can } from '@/auth/Can';
import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';
import './Navbar.css';

export function NavBar() {
    const { t, i18n } = useTranslation('navbar');

    const [menuOpen, setMenuOpen] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);

    const changeLanguage = (lng: string): void => {
        void i18n.changeLanguage(lng);
    };

    const closeMenu = (): void => {
        setMenuOpen(false);
        setProfileMenuOpen(false);
    };

    const {
        isLoading,
        isAuthenticated,
        loginWithRedirect,
        logout: auth0Logout,
    } = useAuth0();

    const login = () => {
        closeMenu();
        void loginWithRedirect();
    };

    const logout = () => {
        closeMenu();

        void auth0Logout({
            logoutParams: {
                returnTo: window.location.origin,
            },
        });
    };

    const currentLang =
        i18n.resolvedLanguage || i18n.language || 'en';

    // Artists cannot book appointments.
    const { role } = useAuth();
    const canBook = role !== ROLES.Artist;

    const navLinks: {
        label: string;
        href?: string;
        to?: string;
    }[] = [
            { label: t('Home'), to: '/' },
            { label: t('Services'), to: '/services' },
            ...(canBook
                ? [{ label: t('Book'), to: '/book' }]
                : []),
            { label: t('Events'), href: '#events' },
            { label: t('Gallery'), to: '/gallery' },
            { label: t('Contact'), href: '#contact' },
        ];

    return (
        <header className="navbar-container">
            <nav className="salonk-navbar">
                {/* Logo */}
                <Link
                    to="/"
                    className="navbar-logo"
                    onClick={closeMenu}
                >
                    <img src={logo} alt="SalonK" />
                </Link>

                {/* Navigation links */}
                <div
                    className={`navbar-links ${menuOpen ? 'open' : ''}`}
                    id="navbar-links"
                >
                    {navLinks.map(link =>
                        link.to ? (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                onClick={closeMenu}
                            >
                                {link.label}
                            </NavLink>
                        ) : (
                            <a
                                key={link.href}
                                href={link.href}
                                onClick={closeMenu}
                            >
                                {link.label}
                            </a>
                        )
                    )}

                    <Can permission="viewResourceSchedule">
                        <NavLink
                            to="/artist/schedule"
                            onClick={closeMenu}
                        >
                            {t('ResourceSchedule')}
                        </NavLink>
                    </Can>

                    {/* Mobile-only authenticated links */}
                    {!isLoading &&
                        isAuthenticated &&
                        menuOpen && (
                        <div className="mobile-role-links"> 
                                <Can permission="editOwnProfile">
                                    <NavLink
                                        to="/client/profile"
                                        onClick={closeMenu}
                                    >
                                        {t('MyProfile')}
                                </NavLink>
                                </Can>
                                <Can permission="viewOwnSchedule">
                                    <NavLink
                                        to="/client/schedule"
                                        onClick={closeMenu}
                                    >
                                        {t('MyAppointments')}
                                    </NavLink>

                                    <NavLink
                                        to="/client/available-schedule"
                                        onClick={closeMenu}
                                    >
                                        {t('SalonSchedule')}
                                    </NavLink>
                                </Can>

                                <Can permission="viewOwnerDashboard">
                                    <NavLink
                                        to="/owner/dashboard"
                                        onClick={closeMenu}
                                    >
                                        {t('OwnerDashboard')}
                                    </NavLink>
                                </Can>

                                <Can permission="manageClientProfiles">
                                    <NavLink
                                        to="/owner/clients"
                                        onClick={closeMenu}
                                    >
                                        {t('ClientManagement')}
                                    </NavLink>
                                </Can>

                                <Can permission="manageArtistProfiles">
                                    <NavLink
                                        to="/owner/artists"
                                        onClick={closeMenu}
                                    >
                                        {t('ArtistManagement')}
                                    </NavLink>
                                </Can>

                                <button
                                    type="button"
                                    className="mobile-signout-button"
                                    onClick={logout}
                                >
                                    {t('Signout')}
                                </button>
                            </div>
                        )}
                </div>

                {/* Language switcher */}
                <div className="language-switcher">
                    <button
                        type="button"
                        className={
                            currentLang.startsWith('en')
                                ? 'active'
                                : ''
                        }
                        aria-pressed={currentLang.startsWith('en')}
                        onClick={() => changeLanguage('en')}
                    >
                        EN
                    </button>

                    <button
                        type="button"
                        className={
                            currentLang.startsWith('fr')
                                ? 'active'
                                : ''
                        }
                        aria-pressed={currentLang.startsWith('fr')}
                        onClick={() => changeLanguage('fr')}
                    >
                        FR
                    </button>
                </div>

                {/* Authentication */}
                <div
                    className={`navbar-actions ${menuOpen ? 'open' : ''}`}
                    id="navbar-actions"
                >
                    {!isLoading &&
                        (isAuthenticated ? (
                            /* Authenticated profile button */
                            <div className="navbar-profile">
                                <button
                                    type="button"
                                    className="profile-button"
                                    onClick={() =>
                                        setProfileMenuOpen(
                                            previous => !previous
                                        )
                                    }
                                    aria-label="Profile menu"
                                    aria-expanded={profileMenuOpen}
                                    aria-controls={
                                        profileMenuOpen
                                            ? 'profile-dropdown'
                                            : undefined
                                    }
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <circle cx="12" cy="8" r="4" />
                                        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                                    </svg>
                                </button>

                                {/* Profile dropdown */}
                                {profileMenuOpen && (
                                    <div
                                        className="profile-dropdown"
                                        id="profile-dropdown"
                                    >
                                        {/* Client-only links (SLK-65) */}
                                       <Can permission="editOwnProfile">
                                            <Link
                                                to="/client/profile"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                            {t('MyProfile')}
                                        </Link>
                                        </Can>
                                        <Can permission="viewOwnSchedule">
                                            <Link
                                                to="/client/schedule"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                                {t('MyAppointments')}
                                            </Link>

                                            <Link
                                                to="/client/available-schedule"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                                {t('SalonSchedule')}
                                            </Link>
                                        </Can>

                                        <Can permission="viewOwnerDashboard">
                                            <Link
                                                to="/owner/dashboard"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                                {t('OwnerDashboard')}
                                            </Link>
                                        </Can>

                                        {/* Owner client management (SLK-45) */}
                                        <Can permission="manageClientProfiles">
                                            <Link
                                                to="/owner/clients"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                                {t('ClientManagement')}
                                            </Link>
                                        </Can>

                                        {/* Owner artist management */}
                                        <Can permission="manageArtistProfiles">
                                            <Link
                                                to="/owner/artists"
                                                className="profile-dropdown-link"
                                                onClick={closeMenu}
                                            >
                                                {t('ArtistManagement')}
                                            </Link>
                                        </Can>

                                        <button
                                            type="button"
                                            className="signout-button"
                                            onClick={logout}
                                        >
                                            {t('Signout')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            /* Unauthenticated sign-in button */
                            <button
                                type="button"
                                className="signin-button"
                                onClick={login}
                            >
                                <span>{t('Signin')}</span>

                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                                </svg>
                            </button>
                        ))}
                </div>

                {/* Mobile navigation hamburger */}
                <button
                    type="button"
                    className={`hamburger-button ${menuOpen ? 'active' : ''}`}
                    onClick={() => {
                        setProfileMenuOpen(false);
                        setMenuOpen(previous => !previous);
                    }}
                    aria-label={
                        menuOpen
                            ? 'Close navigation menu'
                            : 'Open navigation menu'
                    }
                    aria-expanded={menuOpen}
                    aria-controls="navbar-links navbar-actions"
                >
                    <span />
                    <span />
                    <span />
                </button>
            </nav>
        </header>
    );
}