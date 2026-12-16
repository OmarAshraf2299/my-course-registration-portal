import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from './LoginPage';
import { AuthProvider } from '../context/AuthContext';

jest.mock('../api/axiosClient', () => ({
    SESSION_NOTICE_KEY: 'sessionNotice',
    authAPI: { login: jest.fn(), register: jest.fn() },
    publicAPI: { getSiteContent: jest.fn(() => Promise.reject(new Error('offline'))) }
}));
const { publicAPI } = require('../api/axiosClient');

const renderLogin = () => render(
    <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
            <LoginPage />
        </AuthProvider>
    </MemoryRouter>
);

describe('LoginPage session notice (M6 / BUG-05)', () => {
    beforeEach(() => {
        localStorage.clear(); sessionStorage.clear();
        publicAPI.getSiteContent.mockRejectedValue(new Error('offline'));
    });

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

describe('LoginPage dynamic branding', () => {
    beforeEach(() => {
        localStorage.clear(); sessionStorage.clear();
        publicAPI.getSiteContent.mockRejectedValue(new Error('offline'));
    });

    test('showsFetchedHeading', async () => {
        publicAPI.getSiteContent.mockResolvedValueOnce({ data: { data: {
            'login.heading': 'Hello, Learner', 'login.feature1': 'See Grades' } } });
        renderLogin();
        expect(await screen.findByText('Hello, Learner')).toBeInTheDocument();
        expect(screen.getByText('See Grades')).toBeInTheDocument();
    });

    test('fallsBackPerKeyWhenContentIncomplete', async () => {
        publicAPI.getSiteContent.mockResolvedValueOnce({ data: { data: { 'login.subtitle': 'Fresh subtitle' } } });
        renderLogin();
        expect(await screen.findByText('Fresh subtitle')).toBeInTheDocument();
        expect(screen.getByText('Welcome Back!')).toBeInTheDocument();
        expect(screen.getByText('Collaborate')).toBeInTheDocument();
    });

    test('fallsBackWhenRequestFails', async () => {
        publicAPI.getSiteContent.mockRejectedValueOnce(new Error('down'));
        renderLogin();
        await waitFor(() => expect(publicAPI.getSiteContent).toHaveBeenCalled());
        expect(screen.getByText('Welcome Back!')).toBeInTheDocument();
        expect(screen.getByText('Track Progress')).toBeInTheDocument();
    });
});
