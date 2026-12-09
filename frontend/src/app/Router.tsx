import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import BookingComingSoonPage from '@/pages/booking/BookingComingSoonPage';
import ServiceDetailsPage from '@/pages/services/ServiceDetailsPage';
import ServicesPage from '@/pages/services/ServicesPage';
import ClientSchedule from '@/pages/schedule/client/ClientSchedule';
import ClientAvailableSchedule from '@/pages/schedule/client/ClientAvailableSchedule';
import { RequireRole } from '@/auth/RequireRole';
import { ROLES } from '@/auth/roles';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';
import AuthTestPage from '@/pages/home/AuthTestPage';
import ProtectedRoute from '@/shared/components/Auth/ProtectedRoute';
import ResourceSchedule from '@/pages/schedule/artist/ResourceSchedule';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    children: [
        {
          index: true,
          element: <Home />,
        },
        {
          path: 'services',
          element: <ServicesPage />,
        },
        {
          path: 'services/:serviceId',
          element: <ServiceDetailsPage />,
        },
        {
          // Placeholder until booking (US-1.3) is built.
          path: 'book',
          element: <BookingComingSoonPage />,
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
          ...(import.meta.env.DEV
      ? [
          {
            path: 'preview/resource-schedule',
            element: <ResourceSchedule />,
          },
        ]
      : []),
      {
        path: 'artist/schedule',
        element: (
          <RequireRole roles={[ROLES.Artist, ROLES.Owner]}>
            <ResourceSchedule />
          </RequireRole>
        ),
      },

      
    ],
  },
];

const router = createBrowserRouter(routes);

export default router;
