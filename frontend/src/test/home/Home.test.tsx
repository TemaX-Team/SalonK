import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import Home from '@/pages/home/Home';
import { createTestI18n } from '@/test/i18nTestInstance';
import { expectNoAxeViolations } from '@/test/axe';

async function renderHome(language = 'fr') {
    const i18n = await createTestI18n(language);

    const result = render(
        <I18nextProvider i18n={i18n}>
            <MemoryRouter>
                <Home />
                <button onClick={() => void i18n.changeLanguage('en')}>
                    EN
                </button>
                <button onClick={() => void i18n.changeLanguage('fr')}>
                    FR
                </button>
            </MemoryRouter>
        </I18nextProvider>
    );

    return { ...result, i18n };
}

describe('SLK-87 Home page', () => {
    it('displays the French homepage', async () => {
        await renderHome();

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: 'La beauté, à votre façon.',
            })
        ).toBeInTheDocument();
    });

    it('displays the English homepage', async () => {
        await renderHome('en');

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: 'Beauty, your way.',
            })
        ).toBeInTheDocument();
    });

    it('displays all three service categories', async () => {
        await renderHome('en');

        for (const name of ['Makeup', 'Brows', 'Lash extensions']) {
            expect(
                screen.getByRole('heading', {
                    name,
                    exact: true,
                })
            ).toBeInTheDocument();
        }
    });

    it('displays the about section', async () => {
        await renderHome('en');

        expect(
            screen.getByRole('heading', {
                name: 'Who is Kelly-Sue?',
            })
        ).toBeInTheDocument();
    });

    it('displays the brand logo', async () => {
        await renderHome();

        expect(
            screen.getByRole('img', {
                name: 'Maquillage Kelly-Sue',
            })
        ).toBeInTheDocument();
    });

    it('provides exactly one link to the services page', async () => {
        await renderHome('en');

        expect(
            screen.queryByRole('link', {
                name: 'Explore our services',
            })
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole('link', {
                name: 'Discover all our services',
            })
        ).toHaveAttribute('href', '/services');

        const servicesLinks = screen
            .getAllByRole('link')
            .filter(
                link => link.getAttribute('href') === '/services'
            );

        expect(servicesLinks).toHaveLength(1);
    });

    it('links to the gallery', async () => {
        await renderHome('en');

        expect(
            screen.getByRole('link', {
                name: 'Explore the gallery',
            })
        ).toHaveAttribute('href', '/gallery');
    });

    it('links to the booking page', async () => {
        await renderHome('en');

        const links = screen.getAllByRole('link', {
            name: 'Book an appointment',
        });

        expect(links).toHaveLength(2);

        for (const link of links) {
            expect(link).toHaveAttribute('href', '/book');
        }
    });

    it('provides a telephone link', async () => {
        await renderHome('en');

        expect(
            screen.getByRole('link', {
                name: 'Call us: 450-688-4008',
            })
        ).toHaveAttribute('href', 'tel:+14506884008');
    });

    it('switches languages without displaying both', async () => {
        const user = userEvent.setup();

        await renderHome();

        await user.click(
            screen.getByRole('button', { name: 'EN' })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Beauty, your way.',
            })
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('heading', {
                name: 'La beauté, à votre façon.',
            })
        ).not.toBeInTheDocument();

        await user.click(
            screen.getByRole('button', { name: 'FR' })
        );

        expect(
            await screen.findByRole('heading', {
                name: 'La beauté, à votre façon.',
            })
        ).toBeInTheDocument();
    });

    it('has no detectable accessibility violations in French', async () => {
        const { container } = await renderHome('fr');

        await expectNoAxeViolations(container);
    });

    it('has no detectable accessibility violations in English', async () => {
        const { container } = await renderHome('en');

        await expectNoAxeViolations(container);
    });
});