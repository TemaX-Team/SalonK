import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/Auth/ProtectedRoute';

const auth = vi.hoisted(() => ({
    isAuthenticated: false,
    isLoading: false,
}));

vi.mock('@auth0/auth0-react', () => ({
    useAuth0: () => auth,
}));

function renderProtectedRoute() {
    return render(
        <MemoryRouter initialEntries={['/auth-test']}>
            <Routes>
                <Route
                    path="/"
                    element={<h1>Homepage</h1>}
                />

                <Route element={<ProtectedRoute />}>
                    <Route
                        path="/auth-test"
                        element={<h1>Protected content</h1>}
                    />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe('ProtectedRoute', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        auth.isAuthenticated = false;
        auth.isLoading = false;
    });

    // Authenticated user tests

    it('allows authenticated users to access protected content', () => {
        auth.isAuthenticated = true;

        renderProtectedRoute();

        expect(screen.getByText('Protected content'))
            .toBeInTheDocument();
    });

    it('does not redirect authenticated users to the homepage', () => {
        auth.isAuthenticated = true;

        renderProtectedRoute();

        expect(screen.queryByText('Homepage'))
            .not.toBeInTheDocument();
    });

    //Unauthenticated user tests
      
    it('redirects unauthenticated users to the homepage', async () => {
        renderProtectedRoute();

        expect(await screen.findByText('Homepage'))
            .toBeInTheDocument();
    });

    it('does not display protected content when unauthenticated', () => {
        renderProtectedRoute();

        expect(screen.queryByText('Protected content'))
            .not.toBeInTheDocument();
    });

    //Authentication loading tests

    it('displays a loading message while authentication loads', () => {
        auth.isLoading = true;

        renderProtectedRoute();

        expect(screen.getByText('Loading...'))
            .toBeInTheDocument();
    });

    it('does not display protected content while loading', () => {
        auth.isLoading = true;
        auth.isAuthenticated = true;

        renderProtectedRoute();

        expect(screen.queryByText('Protected content'))
            .not.toBeInTheDocument();
    });

    it('does not redirect to the homepage while loading', () => {
        auth.isLoading = true;

        renderProtectedRoute();

        expect(screen.queryByText('Homepage'))
            .not.toBeInTheDocument();
    });
});