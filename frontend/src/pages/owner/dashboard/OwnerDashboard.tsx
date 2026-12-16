import { useTranslation } from 'react-i18next';

export default function OwnerDashboard() {
    const { t, ready } = useTranslation('owner');

    if (!ready) {
        return <main aria-busy="true" />;
    }

    return (
        <main className="container py-4">
            <h1>{t('Title')}</h1>
            <p>{t('Intro')}</p>
        </main>
    );
}