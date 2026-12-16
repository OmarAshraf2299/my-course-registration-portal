import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CheckoutModal from './CheckoutModal';
import { billingAPI } from '../api/axiosClient';

jest.mock('../api/axiosClient', () => ({ billingAPI: { pay: jest.fn() } }));

const fill = (number) => {
    fireEvent.change(screen.getByLabelText('Name on card'), { target: { value: 'Sara Hassan' } });
    fireEvent.change(screen.getByLabelText('Card number'), { target: { value: number } });
    fireEvent.change(screen.getByLabelText('Expiry (MM/YY)'), { target: { value: '12/30' } });
    fireEvent.change(screen.getByLabelText('CVC'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /pay 4,500.00 egp/i }));
};
const renderModal = (onPaid = jest.fn()) => render(
    <MemoryRouter><CheckoutModal show amount={4500} currency="EGP" onHide={() => {}} onPaid={onPaid} processingDelayMs={0} /></MemoryRouter>);

describe('CheckoutModal', () => {
    test('showsDemoBanner', () => {
        renderModal();
        expect(screen.getByText('Demo payment: no real money is charged. Use a test card.')).toBeInTheDocument();
    });

    test('nonTestCardBlockedClientSide', async () => {
        renderModal();
        fill('5555 5555 5555 4444');
        expect(await screen.findByText('This is a demo: please use a test card')).toBeInTheDocument();
        expect(billingAPI.pay).not.toHaveBeenCalled();
    });

    test('successShowsReceipt', async () => {
        billingAPI.pay.mockResolvedValue({ data: { data: { receiptNumber: 'RCPT-2026-000007', status: 'SUCCEEDED',
            amount: 4500, currency: 'EGP', cardBrand: 'Visa', cardLast4: '4242' } } });
        const onPaid = jest.fn();
        renderModal(onPaid);
        fill('4242 4242 4242 4242');
        expect(await screen.findByText('Payment successful')).toBeInTheDocument();
        expect(screen.getByText('RCPT-2026-000007')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /view receipt/i })).toHaveAttribute('href', '/student/payments/receipts/RCPT-2026-000007');
        expect(billingAPI.pay).toHaveBeenCalledWith({ cardholderName: 'Sara Hassan', cardNumber: '4242424242424242',
            expiry: '12/30', cvc: '123', expectedAmount: 4500 });
        expect(onPaid).toHaveBeenCalled();
    });

    test('declineShowsMessage', async () => {
        billingAPI.pay.mockRejectedValue({ response: { status: 402, data: { message: 'Insufficient funds' } } });
        renderModal();
        fill('4000 0000 0000 9995');
        expect(await screen.findByText('Insufficient funds')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});
