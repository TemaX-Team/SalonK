import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import OwnerSchedule from '@/pages/owner/schedule/OwnerSchedule';
import AppointmentDetails from '@/pages/owner/schedule/AppointmentDetails';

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
    ],
  },
]);

export default router;
