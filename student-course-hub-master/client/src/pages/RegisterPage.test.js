import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import { AuthProvider } from '../context/AuthContext';

jest.mock('../api/axiosClient', () => ({
    SESSION_NOTICE_KEY: 'sessionNotice',
    authAPI: { login: jest.fn(), register: jest.fn() },
    publicAPI: { getSiteContent: jest.fn(() => Promise.resolve({ data: { data: {} } })) }
}));
const { authAPI, publicAPI } = require('../api/axiosClient');

const renderRegister = () => render(
    <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
            <RegisterPage />
        </AuthProvider>
    </MemoryRouter>
);

describe('RegisterPage (student-only sign-up)', () => {
    beforeEach(() => {
        localStorage.clear();
        publicAPI.getSiteContent.mockResolvedValue({ data: { data: {} } });
    });

    test('hasNoRoleSelect', () => {
        renderRegister();
        expect(screen.queryByLabelText(/I am a/)).toBeNull();
        expect(screen.queryByText('Instructor')).toBeNull();
        expect(screen.queryByText('Administrator')).toBeNull();
    });

    test('submitsStudentRole', async () => {
        authAPI.register.mockResolvedValueOnce({ data: { data: { token: 't', id: 1, name: 'Sara', email: 's@x.test', role: 'STUDENT' } } });
        renderRegister();
        fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Sara Hassan' } });
        fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 's@x.test' } });
        fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'secret123' } });
        fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'secret123' } });
        fireEvent.click(screen.getByRole('button', { name: /create account/i }));
        await waitFor(() => expect(authAPI.register).toHaveBeenCalled());
        expect(authAPI.register.mock.calls[0][0]).toMatchObject({ role: 'STUDENT', email: 's@x.test' });
    });

    test('showsAdminAccountsLine', () => {
        renderRegister();
        expect(screen.getByText(/Instructor and administrator accounts are created by an administrator/i)).toBeInTheDocument();
    });
});
