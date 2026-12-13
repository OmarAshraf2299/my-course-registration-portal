import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from './LoginPage';
import { AuthProvider } from '../context/AuthContext';

jest.mock('../api/axiosClient', () => ({
    SESSION_NOTICE_KEY: 'sessionNotice',
    authAPI: { login: jest.fn(), register: jest.fn() }
}));

const renderLogin = () => render(
    <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
            <LoginPage />
        </AuthProvider>
    </MemoryRouter>
);

describe('LoginPage session notice (M6 / BUG-05)', () => {
    beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

    test('explains why the user was signed out, once', () => {
        sessionStorage.setItem('sessionNotice', 'Your session is no longer valid. Please sign in again.');
        const { unmount } = renderLogin();
        expect(screen.getByRole('status')).toHaveTextContent('Your session is no longer valid. Please sign in again.');
        expect(sessionStorage.getItem('sessionNotice')).toBeNull();
        unmount();
        renderLogin();
        expect(screen.queryByText('Your session is no longer valid. Please sign in again.')).not.toBeInTheDocument();
    });

    test('shows no notice on a normal visit', () => {
        renderLogin();
        expect(screen.getByText('Welcome Back!')).toBeInTheDocument();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});
