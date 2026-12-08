import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import AccessDenied from '@/pages/access-denied/AccessDenied';
import { useAuth } from './AuthContext';
import type { Role } from './roles';

interface RequireRoleProps {
  roles: readonly Role[];
  children: ReactNode;
}

/** Route guard: shows the access-denied page unless the user has one of the roles. */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { isLoading, isAuthenticated, role } = useAuth();
  const { t } = useTranslation('auth');

  if (isLoading) {
    return (
      <main className="container py-5 text-center">
        <p role="status">{t('loading')}</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <AccessDenied reason="notSignedIn" />;
  }

  if (!role || !roles.includes(role)) {
    return <AccessDenied reason="forbidden" />;
  }

  return <>{children}</>;
}
