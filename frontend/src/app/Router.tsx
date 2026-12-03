import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import OwnerSchedule from '@/pages/schedule/owner/OwnerSchedule';
import AppointmentDetails from '@/pages/schedule/owner/AppointmentDetails';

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
