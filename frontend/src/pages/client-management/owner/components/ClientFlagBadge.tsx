import { useTranslation } from 'react-i18next';
import './ClientFlagBadge.css';

interface ClientFlagBadgeProps {
  isFlagged: boolean;
}

export default function ClientFlagBadge({
  isFlagged,
}: Readonly<ClientFlagBadgeProps>) {
  const { t } = useTranslation('client', {
    keyPrefix: 'ownerClients.flagging',
  });

  if (!isFlagged) {
    return null;
  }

  return (
    <span className="client-flag-badge" title={t('description')}>
      <span aria-hidden="true">⚑</span>
      {t('flagged')}
    </span>
  );
}
