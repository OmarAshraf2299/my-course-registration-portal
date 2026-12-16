import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import AnnouncementsCard from './AnnouncementsCard';
import { announcementsAPI } from '../api/axiosClient';

jest.mock('../api/axiosClient', () => ({ announcementsAPI: { getActive: jest.fn() } }));

describe('AnnouncementsCard', () => {
    test('cardHiddenWhenNoAnnouncements', async () => {
        announcementsAPI.getActive.mockResolvedValue({ data: { data: [] } });
        const { container } = render(<AnnouncementsCard />);
        await waitFor(() => expect(announcementsAPI.getActive).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
    });

    test('cardListsActiveAnnouncements', async () => {
        announcementsAPI.getActive.mockResolvedValue({ data: { data: [
            { id: 1, title: 'Exams', message: 'Finals start June 1', audience: 'ALL', createdAt: '2026-12-01T10:00:00' }
        ] } });
        render(<AnnouncementsCard />);
        expect(await screen.findByText('Exams')).toBeInTheDocument();
        expect(screen.getByText('Finals start June 1')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: /announcements/i })).toBeInTheDocument();
    });
});
