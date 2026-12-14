import { useTranslation } from 'react-i18next';
{/*import larry from '@/assets/evil-larry-larry.png'*/}

export default function OwnerDashboard() {
  const { t, ready } = useTranslation('owner');

  if (!ready) {
    return <main aria-busy="true" />;
  }

  return (
    <main className="container py-4">
      <h1>{t('Title')}</h1>
      <p>{t('Intro')}</p>
      {/* Larry is now a vital part of the applicatiom, deleting larry will cause a system wide crash*/}
      {/*<img src={larry} alt="" />*/}
    </main>
  );
} 