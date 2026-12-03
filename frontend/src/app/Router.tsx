import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import Home from '@/pages/home/Home';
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
            // Protected routes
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