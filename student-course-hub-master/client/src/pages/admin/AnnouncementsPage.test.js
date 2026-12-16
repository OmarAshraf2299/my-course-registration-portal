import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AnnouncementsPage from './AnnouncementsPage';
import { announcementsAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({
    announcementsAPI: { getAll: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() }
}));

const existing = { id: 7, title: 'Exams', message: 'Finals start June 1', audience: 'STUDENT', endsAt: null };

describe('AnnouncementsPage', () => {
    beforeEach(() => {
        announcementsAPI.getAll.mockResolvedValue({ data: { data: [existing] } });
        announcementsAPI.create.mockResolvedValue({ data: { message: 'Announcement published' } });
        announcementsAPI.delete.mockResolvedValue({ data: { message: 'Announcement deleted' } });
    });

    test('createsAnnouncementFromModal', async () => {
        render(<AnnouncementsPage />);
        await screen.findByText('Exams');
        fireEvent.click(screen.getByRole('button', { name: /new announcement/i }));
        const dialog = await screen.findByRole('dialog');
        fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Holiday' } });
        fireEvent.change(within(dialog).getByLabelText('Message'), { target: { value: 'No classes Monday' } });
        fireEvent.change(within(dialog).getByLabelText('Audience'), { target: { value: 'INSTRUCTOR' } });
        fireEvent.click(within(dialog).getByRole('button', { name: /publish/i }));
        await waitFor(() => expect(announcementsAPI.create).toHaveBeenCalledWith(
            { title: 'Holiday', message: 'No classes Monday', audience: 'INSTRUCTOR', endsAt: null }));
    });

    test('deleteAsksForConfirmation', async () => {
        const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
        render(<AnnouncementsPage />);
        await screen.findByText('Exams');
        fireEvent.click(screen.getByRole('button', { name: /delete exams/i }));
        expect(announcementsAPI.delete).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: /delete exams/i }));
        await waitFor(() => expect(announcementsAPI.delete).toHaveBeenCalledWith(7));
        expect(confirm).toHaveBeenCalledTimes(2);
        confirm.mockRestore();
    });
});
