import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import ClientSchedule from '@/pages/schedule/client/ClientSchedule';
import ClientAvailableSchedule from '@/pages/schedule/client/ClientAvailableSchedule';
import { RequireRole } from '@/auth/RequireRole';
import { ROLES } from '@/auth/roles';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';
import AuthTestPage from '@/pages/home/AuthTestPage';
import ProtectedRoute from '@/shared/components/Auth/ProtectedRoute';

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: 'client/schedule',
        element: (
          <RequireRole roles={[ROLES.Client]}>
            <ClientSchedule />
          </RequireRole>
        ),
      },
      {
        path: 'client/available-schedule',
        element: (
          <RequireRole roles={[ROLES.Client]}>
            <ClientAvailableSchedule />
          </RequireRole>
        ),
      },
      {
        path: 'owner/schedule',
        element: (
          <RequireRole roles={[ROLES.Owner]}>
            <OwnerSchedule />
          </RequireRole>
        ),
      },
      {
        path: 'owner/schedule/appointments/:appointmentId',
        element: (
          <RequireRole roles={[ROLES.Owner]}>
            <AppointmentDetails />
          </RequireRole>
        ),
      },
      {
          element: <ProtectedRoute />,
          children: [
              {
                  path: 'auth-test',
                  element: <AuthTestPage />,
              },
          ],
      },
    ],
  },
]);

export default router;
