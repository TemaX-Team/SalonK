import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { hasPermission, type Permission } from './permissions';

interface CanProps {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

/** Renders children only if the user has the permission. Use it to hide restricted actions. */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { role } = useAuth();

  return <>{hasPermission(role, permission) ? children : fallback}</>;
}
