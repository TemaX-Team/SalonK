import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import BookingRoute from '@/pages/appointment-booking/appointment/booking/BookingRoute';
import ServiceDetailsPage from '@/pages/appointment-booking/service/ServiceDetailsPage';
import ServicesPage from '@/pages/appointment-booking/service/ServicesPage';
import ClientSchedule from '@/pages/appointment-booking/appointment/client/ClientSchedule';
import ClientAvailableSchedule from '@/pages/appointment-booking/appointment/client/ClientAvailableSchedule';
import { RequireRole } from '@/auth/RequireRole';
import { ROLES } from '@/auth/roles';
import OwnerSchedule from '@/pages/appointment-booking/appointment/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/appointment-booking/appointment/owner/AppointmentDetails';
import ResourceSchedule from '@/pages/artist-resource-rental/reservation/ResourceSchedule';
import OwnerClients from '@/pages/client-management/owner/OwnerClients';
import OwnerDashboard from '@/pages/owner/dashboard/OwnerDashboard';
import OwnerLayout from '@/pages/owner/OwnerLayout';
import OwnerServices from '@/pages/appointment-booking/service/owner/OwnerServices';
import OwnerAvailability from '@/pages/appointment-booking/appointment/owner/availability/OwnerAvailability';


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
          // SLK-27 Book appointment (reads ?serviceId= from a service's page):
          // clients and the owner; visitors are invited to sign in or sign up.
          path: 'book',
          element: <BookingRoute />,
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
          // OWN-SLK-45: Browse and manage client profiles.
          path: 'owner/clients',
          element: (
            <RequireRole roles={[ROLES.Owner]}>
              <OwnerClients />
            </RequireRole>
          ),
        },
      {
        path: 'artist/schedule',
        element: (
          <RequireRole roles={[ROLES.Artist, ROLES.Owner]}>
            <ResourceSchedule />
          </RequireRole>
        ),
      },
      {
          path: 'owner',
          element: (
            <RequireRole roles={[ROLES.Owner]}>
              <OwnerLayout />
            </RequireRole>
          ),
          children: [
            { index: true, element: <Navigate to="dashboard" replace /> },
            { path: 'dashboard', element: <OwnerDashboard /> },
            // Add Service: the Owner manages the salon's services.
            { path: 'services', element: <OwnerServices /> },
            // SLK-34 Manage appointment availability: the Owner blocks dates.
            { path: 'availability', element: <OwnerAvailability /> },
          ],
        },
      
    ],
  },
];

const router = createBrowserRouter(routes);

export default router;
