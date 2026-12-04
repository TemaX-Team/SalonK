import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import BookingComingSoonPage from '@/pages/booking/BookingComingSoonPage';
import ServiceDetailsPage from '@/pages/services/ServiceDetailsPage';
import ServicesPage from '@/pages/services/ServicesPage';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';
import AuthTestPage from '@/pages/home/AuthTestPage';
import ProtectedRoute from '@/shared/components/Auth/ProtectedRoute';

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
];

const router = createBrowserRouter(routes);

export default router;
