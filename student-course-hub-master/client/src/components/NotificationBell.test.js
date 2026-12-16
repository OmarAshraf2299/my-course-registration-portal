import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import { notificationsAPI } from '../api/axiosClient';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => mockNavigate }));
jest.mock('../api/axiosClient', () => ({
    notificationsAPI: { list: jest.fn(), markRead: jest.fn(), markAllRead: jest.fn() }
}));

const item = (id, read = false) => ({ id, type: 'GRADE_POSTED', title: `Note ${id}`, message: `Message ${id}`,
    link: '/student/grades', read, createdAt: '2026-12-16T10:00:00' });
const reply = (items, unreadCount) => Promise.resolve({ data: { data: { items, unreadCount } } });
const renderBell = () => render(<MemoryRouter><NotificationBell /></MemoryRouter>);

describe('NotificationBell', () => {
    beforeEach(() => {
        notificationsAPI.markRead.mockResolvedValue({ data: {} });
        notificationsAPI.markAllRead.mockResolvedValue({ data: {} });
    });
    afterEach(() => jest.useRealTimers());

    test('showsUnreadBadge', async () => {
        notificationsAPI.list.mockReturnValue(reply([item(1), item(2)], 2));
        renderBell();
        expect(await screen.findByLabelText('Notifications, 2 unread')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
    });

    test('pollsEvery60s', async () => {
        jest.useFakeTimers();
        notificationsAPI.list.mockReturnValue(reply([], 0));
        const { unmount } = renderBell();
        await act(async () => { await Promise.resolve(); });
        expect(notificationsAPI.list).toHaveBeenCalledTimes(1);
        await act(async () => { jest.advanceTimersByTime(60000); });
        expect(notificationsAPI.list).toHaveBeenCalledTimes(2);
        unmount();
        await act(async () => { jest.advanceTimersByTime(120000); });
        expect(notificationsAPI.list).toHaveBeenCalledTimes(2);
    });

    test('markAllClearsBadge', async () => {
        notificationsAPI.list.mockReturnValue(reply([item(1)], 1));
        renderBell();
        fireEvent.click(await screen.findByLabelText('Notifications, 1 unread'));
        fireEvent.click(await screen.findByRole('button', { name: /mark all as read/i }));
        await waitFor(() => expect(notificationsAPI.markAllRead).toHaveBeenCalled());
        expect(await screen.findByLabelText('Notifications')).toBeInTheDocument();
    });

    test('clickNavigatesAndMarksRead', async () => {
        notificationsAPI.list.mockReturnValue(reply([item(5)], 1));
        renderBell();
        fireEvent.click(await screen.findByLabelText('Notifications, 1 unread'));
        fireEvent.click(await screen.findByText('Note 5'));
        await waitFor(() => expect(notificationsAPI.markRead).toHaveBeenCalledWith(5));
        expect(mockNavigate).toHaveBeenCalledWith('/student/grades');
    });

    test('capsBadgeAt9Plus', async () => {
        notificationsAPI.list.mockReturnValue(reply([item(1)], 14));
        renderBell();
        expect(await screen.findByText('9+')).toBeInTheDocument();
    });

    test('emptyStateAndSilentErrors', async () => {
        notificationsAPI.list.mockReturnValueOnce(reply([], 0)).mockImplementation(() => Promise.reject(new Error('down')));
        renderBell();
        fireEvent.click(await screen.findByLabelText('Notifications'));
        expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
    });
});
