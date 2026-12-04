import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import ClientSchedule from '@/pages/client/schedule/ClientSchedule';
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
        path: 'owner/schedule',
        element: <OwnerSchedule />,
      },
      {
        path: 'owner/schedule/appointments/:appointmentId',
        element: <AppointmentDetails />,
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
