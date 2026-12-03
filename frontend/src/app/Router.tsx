import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
import ServiceDetailsPage from '@/pages/services/ServiceDetailsPage';
import ServicesPage from '@/pages/services/ServicesPage';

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
    ],
  },
];

const router = createBrowserRouter(routes);

export default router;
