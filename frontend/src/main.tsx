import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Auth0Provider } from "@auth0/auth0-react";
import './index.css';
import './utils/i18n';
import 'bootstrap/dist/css/bootstrap.min.css';
import AuthTestPage from './pages/AuthTestPage';
import ProtectedRoute from './shared/components/ProtectedRoute';
import router from './app/Router';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Auth0Provider
            domain="dev-5ptb57sxn8rrqe58.us.auth0.com"
            clientId="hgtbAoF4rs4jQ8ADmbyDm91qGi5SdE0n"
            authorizationParams={{
                redirect_uri: window.location.origin,
                audience: import.meta.env.VITE_AUTH0_AUDIENCE
}}
        >
            <RouterProvider router={router} />
        </Auth0Provider>
  </StrictMode>,
);