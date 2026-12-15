import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo.png';
import './Home.css';

export default function Home() {
    const { t } = useTranslation('home');

    const services = [
        {
            key: 'makeup',
            icon: (
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M12 2 14.5 9.5 22 12 14.5 14.5 12 22 9.5 14.5 2 12 9.5 9.5Z" />
                    <path d="M5 3v4M3 5h4M19 17v4M17 19h4" />
                </svg>
            ),
        },
        {
            key: 'brows',
            icon: (
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M2 13s5-6 10-6 10 6 10 6-5 6-10 6S2 13 2 13Z" />
                    <circle cx="12" cy="13" r="3" />
                    <path d="M3 6c5-4 13-4 18 0" />
                </svg>
            ),
        },
        {
            key: 'lashes',
            icon: (
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M2 9c5 8 15 8 20 0" />
                    <path d="m4 12-2 3M8 15l-1 4M12 16v4M16 15l1 4M20 12l2 3" />
                </svg>
            ),
        },
    ];

    return (
        <main className="salonk-home" id="home">
            {/* Hero section */}
            <section
                className="home-hero"
                aria-labelledby="home-hero-title"
            >
                <div className="home-container home-hero-layout">
                    <div className="home-hero-content">
                        <span className="home-overline">
                            {t('hero.overline')}
                        </span>

                        <h1 id="home-hero-title">
                            {t('hero.title')}
                        </h1>

                        <p className="home-hero-subtitle">
                            {t('hero.subtitle')}
                        </p>

                        <p className="home-hero-description">
                            {t('hero.description')}
                        </p>

                        <div className="home-actions">
                            <Link
                                to="/book"
                                className="home-button home-button-primary"
                            >
                                {t('hero.bookAppointment')}
                            </Link>

                            <Link
                                to="/services"
                                className="home-button home-button-outline"
                            >
                                {t('hero.viewServices')}
                            </Link>
                        </div>
                    </div>

                    <div className="home-hero-visual">
                        <div className="home-brand-panel">
                            <div
                                className="home-brand-decoration home-decoration-one"
                                aria-hidden="true"
                            />

                            <div
                                className="home-brand-decoration home-decoration-two"
                                aria-hidden="true"
                            />

                            <img
                                src={logo}
                                alt="Maquillage Kelly-Sue"
                                className="home-brand-logo"
                            />

                            <div className="home-brand-divider" />

                            <p>{t('hero.brandCaption')}</p>

                            <div className="home-experience">
                                <span className="home-experience-number">
                                    25+
                                </span>

                                <span>
                                    {t('hero.experience')}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Services section */}
            <section
                className="home-section home-services"
                aria-labelledby="home-services-title"
            >
                <div className="home-container">
                    <div className="home-section-heading">
                        <span className="home-overline">
                            {t('services.overline')}
                        </span>

                        <h2 id="home-services-title">
                            {t('services.title')}
                        </h2>

                        <p>{t('services.subtitle')}</p>
                    </div>

                    <div className="home-services-grid">
                        {services.map(service => (
                            <article
                                className="home-service-card"
                                key={service.key}
                            >
                                <div className="home-service-icon">
                                    {service.icon}
                                </div>

                                <h3>
                                    {t(`services.${service.key}.title`)}
                                </h3>

                                <p>
                                    {t(`services.${service.key}.description`)}
                                </p>
                            </article>
                        ))}
                    </div>

                    <div className="home-centered-action">
                        <Link
                            to="/services"
                            className="home-button home-button-outline"
                        >
                            {t('services.viewAll')}
                        </Link>
                    </div>
                </div>
            </section>

            {/* About Kelly-Sue */}
            <section
                className="home-section home-about"
                aria-labelledby="home-about-title"
            >
                <div className="home-container home-about-layout">
                    <div className="home-about-quote">
                        <span
                            className="home-quote-mark"
                            aria-hidden="true"
                        >
                            “
                        </span>

                        <blockquote>
                            {t('about.quote')}
                        </blockquote>

                        <span className="home-quote-author">
                            Kelly-Sue
                        </span>
                    </div>

                    <div className="home-about-content">
                        <span className="home-overline">
                            {t('about.overline')}
                        </span>

                        <h2 id="home-about-title">
                            {t('about.title')}
                        </h2>

                        <p>{t('about.paragraphOne')}</p>

                        <p>{t('about.paragraphTwo')}</p>

                        <p>{t('about.paragraphThree')}</p>
                    </div>
                </div>
            </section>

            {/* Portfolio section */}
            <section
                className="home-section home-portfolio"
                aria-labelledby="home-portfolio-title"
            >
                <div className="home-container">
                    <div className="home-section-heading">
                        <span className="home-overline">
                            {t('portfolio.overline')}
                        </span>

                        <h2 id="home-portfolio-title">
                            {t('portfolio.title')}
                        </h2>

                        <p>{t('portfolio.subtitle')}</p>
                    </div>

                    <div className="home-portfolio-panel">
                        <div
                            className="home-portfolio-icon"
                            aria-hidden="true"
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <rect
                                    x="3"
                                    y="3"
                                    width="18"
                                    height="18"
                                    rx="3"
                                />
                                <circle cx="8.5" cy="8.5" r="1.5" />
                                <path d="m21 15-5-5L5 21" />
                            </svg>
                        </div>

                        <h3>{t('portfolio.discoverTitle')}</h3>

                        <p>{t('portfolio.description')}</p>

                        <Link
                            to="/gallery"
                            className="home-button home-button-primary"
                        >
                            {t('portfolio.viewGallery')}
                        </Link>

                        <p className="home-portfolio-privacy">
                            {t('portfolio.privacy')}
                        </p>
                    </div>
                </div>
            </section>

            {/* Booking call to action */}
            <section
                className="home-booking"
                id="booking"
                aria-labelledby="home-booking-title"
            >
                <div className="home-container home-booking-content">
                    <span className="home-overline">
                        {t('booking.overline')}
                    </span>

                    <h2 id="home-booking-title">
                        {t('booking.title')}
                    </h2>

                    <p>{t('booking.subtitle')}</p>

                    <div className="home-actions">
                        <Link
                            to="/book"
                            className="home-button home-button-primary"
                        >
                            {t('booking.button')}
                        </Link>

                        <a
                            href="tel:+14506884008"
                            className="home-button home-button-outline"
                        >
                            {t('booking.callUs')}
                        </a>
                    </div>
                </div>
            </section>
        </main>
    );
}