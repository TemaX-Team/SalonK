
import { Navigate, Outlet } from 'react-router-dom';
import {
  useAccountRole,
  type AccountRole,
} from './useAccountRole';

interface ProtectedRouteProps {
  allowedRoles?: AccountRole[];
}

export default function ProtectedRoute({
  allowedRoles,
}: ProtectedRouteProps) {
  const { role, isAuthenticated, isLoading } = useAccountRole();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
