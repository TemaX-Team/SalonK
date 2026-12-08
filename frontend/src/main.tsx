import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Auth0Provider } from "@auth0/auth0-react";
import './index.css';
import './utils/i18n';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@/shared/styles/figma-tokens.css';
import router from './app/Router';
import { Auth0AuthBridge } from './auth/Auth0AuthBridge';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Auth0Provider
            domain="dev-5ptb57sxn8rrqe58.us.auth0.com"
            clientId="hgtbAoF4rs4jQ8ADmbyDm91qGi5SdE0n"
            authorizationParams={{
                redirect_uri: window.location.origin,
                // Same API identifier as Auth0:Audience on the backend. Without it
                // Auth0 gives a token the backend rejects (401 on every API call).
                audience:
                    import.meta.env.VITE_AUTH0_AUDIENCE || 'https://salonk/api/v2/'
}}
        >
            <Auth0AuthBridge>
                <RouterProvider router={router} />
            </Auth0AuthBridge>
        </Auth0Provider>
  </StrictMode>,
);