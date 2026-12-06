import { useAuth0 } from '@auth0/auth0-react';

export default function AuthTestPage() {
    const { user, isAuthenticated } = useAuth0();
    console.log('Auth0 claim keys:', Object.keys(user ?? {}));

    return (
        <div style={{ padding: '40px', textAlign: 'center' }}>
            <h1 style={{ color: '#c7356e' }}>
                Authentication successful!
            </h1>

            <p>You can only access this page when signed in.</p>

            <h2>Account information</h2>

            <p>
                Name: {user?.['https://salonk.app/full_name'] ?? 'Not provided'}
            </p>

            <p>Email: {user?.email}</p>

            <p>
                Phone number: {user?.['https://salonk.app/phone_number'] ?? 'Not provided'}
            </p>

            <p>User ID: {user?.sub}</p>

            <p>
                Account type: {user?.['https://salonk.app/account_type']}
            </p>

            <p>Authenticated: {isAuthenticated ? 'Yes' : 'No'}</p>
        </div>
    );
}