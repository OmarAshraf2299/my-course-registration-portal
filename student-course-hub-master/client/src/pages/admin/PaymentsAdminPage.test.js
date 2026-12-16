import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import PaymentsAdminPage from './PaymentsAdminPage';
import { adminBillingAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({ adminBillingAPI: { overview: jest.fn(), updateSettings: jest.fn() } }));

// Shape of GET /api/admin/billing (AdminBillingDTO): the rate field is `rate`.
const overview = (o) => ({ rate: 1500, currency: 'EGP', currencyLocked: true, collected: 9000,
    outstanding: 4500, students: [{ studentId: 3, name: 'Sara Hassan', email: 's@x.test', creditHours: 6,
        charged: 9000, paid: 4500, balance: 4500, courses: [
            { courseCode: 'CSE-101', paymentState: 'PAID', freeLecturesRemaining: 2, access: 'OPEN' },
            { courseCode: 'MTH-201', paymentState: 'UNPAID', freeLecturesRemaining: 0, access: 'CLOSED' }] }],
    recentPayments: [{ id: 9, studentId: 3, amount: 4500, currency: 'EGP', status: 'SUCCEEDED',
        receiptNumber: 'RCPT-2026-000009', cardBrand: 'Visa', cardLast4: '4242', createdAt: '2026-12-10T09:00:00' }], ...o });

describe('PaymentsAdminPage', () => {
    test('rendersTotalsAndStudents', async () => {
        adminBillingAPI.overview.mockResolvedValue({ data: { data: overview() } });
        render(<PaymentsAdminPage />);
        expect(await screen.findByText('9,000.00 EGP')).toBeInTheDocument();
        const students = screen.getByRole('table', { name: /students/i });
        expect(within(students).getByText('Sara Hassan')).toBeInTheDocument();
        fireEvent.click(within(students).getByRole('button', { name: /show courses for sara hassan/i }));
        expect(await screen.findByText('MTH-201')).toBeInTheDocument();
        expect(screen.getByText('🔒 Closed')).toBeInTheDocument();
        expect(screen.getByText('RCPT-2026-000009')).toBeInTheDocument();
    });

    test('currencyLockedExplains', async () => {
        adminBillingAPI.overview.mockResolvedValue({ data: { data: overview() } });
        render(<PaymentsAdminPage />);
        expect(await screen.findByLabelText('Currency')).toBeDisabled();
        expect(screen.getByText(/currency is locked because charges already exist/i)).toBeInTheDocument();
    });

    test('savesRate', async () => {
        adminBillingAPI.overview.mockResolvedValue({ data: { data: overview() } });
        adminBillingAPI.updateSettings.mockResolvedValue({ data: { message: 'Billing settings saved',
            data: overview({ rate: 1600 }) } });
        render(<PaymentsAdminPage />);
        const rate = await screen.findByLabelText('Rate per credit hour');
        expect(rate).toHaveValue(1500);
        fireEvent.change(rate, { target: { value: '1600' } });
        fireEvent.click(screen.getByRole('button', { name: /save settings/i }));
        await waitFor(() => expect(adminBillingAPI.updateSettings).toHaveBeenCalledWith({ ratePerCreditHour: 1600, currency: 'EGP' }));
        expect(await screen.findByText('Billing settings saved')).toBeInTheDocument();
    });

    test('showsServerValidationError', async () => {
        adminBillingAPI.overview.mockResolvedValue({ data: { data: overview({ currencyLocked: false }) } });
        adminBillingAPI.updateSettings.mockRejectedValue({ response: { status: 400, data: { message: 'Validation failed' } } });
        render(<PaymentsAdminPage />);
        fireEvent.change(await screen.findByLabelText('Rate per credit hour'), { target: { value: '0' } });
        fireEvent.click(screen.getByRole('button', { name: /save settings/i }));
        expect(await screen.findByText('Validation failed')).toBeInTheDocument();
    });
});
