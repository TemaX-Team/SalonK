import { useAuth0 } from '@auth0/auth0-react';

export default function AuthTestPage() {
    const { user } = useAuth0();

    return (
        <div style={{ padding: '40px', textAlign: 'center' }}>
            <h1 style={{ color: '#c7356e' }}>
                Authentication successful!
            </h1>

            <p>You can only access this page when signed in.</p>

            <h2>Account information</h2>

            <p>Name: {user?.name}</p>
            <p>Email: {user?.email}</p>
            <p>User ID: {user?.sub}</p>

            <p>Authenticated: Yes</p>
        </div>
    );
}