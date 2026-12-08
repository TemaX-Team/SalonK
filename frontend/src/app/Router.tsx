import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';
import AuthTestPage from '@/pages/home/AuthTestPage';
import ProtectedRoute from '@/shared/components/Auth/ProtectedRoute';
import ResourceSchedule from '@/pages/schedule/artist/ResourceSchedule';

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
        ...(import.meta.env.DEV
    ? [
        {
          path: 'preview/resource-schedule',
          element: <ResourceSchedule />,
        },
      ]
    : []),
    ],
  },
]);

export default router;
