import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyPaymentsPage from './MyPaymentsPage';
import { billingAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({ billingAPI: { statement: jest.fn(), pay: jest.fn() } }));

const charge = (o) => ({ id: 1, courseCode: 'CSE-101', courseTitle: 'Intro', creditHours: 3, ratePerCreditHour: 1500,
    amount: 4500, currency: 'EGP', status: 'ACTIVE', paymentState: 'UNPAID', freeLecturesRemaining: 1, access: 'OPEN', ...o });
const statement = (o) => ({ data: { data: { balance: 4500, credit: 0, currency: 'EGP', ratePerCreditHour: 1500,
    charges: [charge()], payments: [], ...o } } });
const renderPage = () => render(<MemoryRouter><MyPaymentsPage /></MemoryRouter>);

describe('MyPaymentsPage', () => {
    test('showsBalanceAndStatement', async () => {
        billingAPI.statement.mockResolvedValue(statement({
            charges: [charge(), charge({ id: 2, courseCode: 'MTH-201', status: 'VOID', paymentState: 'UNPAID' })],
            payments: [{ id: 3, status: 'SUCCEEDED', amount: 1000, currency: 'EGP', receiptNumber: 'RCPT-2026-000003',
                cardBrand: 'Visa', cardLast4: '4242', createdAt: '2026-12-01T10:00:00' }] }));
        renderPage();
        expect((await screen.findByText('Balance due')).nextSibling).toHaveTextContent('4,500.00 EGP');
        const table = screen.getByRole('table', { name: /statement/i });
        expect(within(table).getByText('CSE-101')).toBeInTheDocument();
        expect(within(table).getByText('1 free lecture left')).toBeInTheDocument();
        expect(within(table).getByText('Dropped')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'RCPT-2026-000003' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /pay balance/i })).toBeEnabled();
    });

    test('payButtonDisabledAtZero', async () => {
        billingAPI.statement.mockResolvedValue(statement({ balance: -1500, credit: 1500,
            charges: [charge({ paymentState: 'PAID' })] }));
        renderPage();
        expect(await screen.findByText('Credit: 1,500.00 EGP')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /pay balance/i })).toBeDisabled();
    });

    test('closedCourseShowsLock', async () => {
        billingAPI.statement.mockResolvedValue(statement({
            charges: [charge({ freeLecturesRemaining: 0, access: 'CLOSED' })] }));
        renderPage();
        expect(await screen.findByText('🔒 Closed')).toBeInTheDocument();
    });
});
