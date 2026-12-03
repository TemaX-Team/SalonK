import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import ServiceDetailsPage from '@/pages/services/ServiceDetailsPage';
import ServicesPage from '@/pages/services/ServicesPage';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';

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
        path: 'owner/schedule',
        element: <OwnerSchedule />,
      },
      {
        path: 'owner/schedule/appointments/:appointmentId',
        element: <AppointmentDetails />,
      },
    ],
  },
];

const router = createBrowserRouter(routes);

export default router;
