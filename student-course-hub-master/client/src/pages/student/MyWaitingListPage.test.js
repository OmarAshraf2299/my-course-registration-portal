import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import MyWaitingListPage from './MyWaitingListPage';
import { studentAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({
    studentAPI: {
        getWaitlist: jest.fn(),
        leaveWaitlist: jest.fn()
    }
}));

const entries = [
    { id: 3, sectionId: 9, courseCode: 'CSE-103', courseTitle: 'Programming', instructorName: 'Dr. A', semester: 'Fall',
      status: 'WAITING', position: 2, waitingCount: 4, statusNote: 'Waiting for a seat. You will be enrolled automatically when one opens.' },
    { id: 2, sectionId: 8, courseCode: 'CSE-101', courseTitle: 'Intro', semester: 'Fall',
      status: 'PROMOTED', statusNote: 'A seat opened and you were enrolled automatically.' },
    { id: 1, sectionId: 7, courseCode: 'MTH-101', courseTitle: 'Calculus', semester: 'Fall',
      status: 'SKIPPED', statusNote: 'Skipped: you are already enrolled in this course.' }
];

describe('MyWaitingListPage (M5 / MR-07, WL-05)', () => {
    beforeEach(() => jest.clearAllMocks());

    test('shows position for active places and a clear status for history', async () => {
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: entries } });
        render(<MyWaitingListPage />);
        expect(await screen.findByText('Waiting - position 2 of 4')).toBeInTheDocument();
        expect(screen.getByText('Enrolled from waiting list')).toBeInTheDocument();
        expect(screen.getByText('A seat opened and you were enrolled automatically.')).toBeInTheDocument();
        expect(screen.getByText('Skipped')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /Leave the waiting list/ })).toHaveLength(1);
    });

    test('empty waiting list explains how to join', async () => {
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [] } });
        render(<MyWaitingListPage />);
        expect(await screen.findByText(/You are not on any waiting list/)).toBeInTheDocument();
        expect(screen.getByText('No earlier waiting-list activity.')).toBeInTheDocument();
    });

    test('leaving refreshes the list', async () => {
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [entries[0]] } });
        studentAPI.leaveWaitlist.mockResolvedValue({ data: { message: 'You left the waiting list.' } });
        render(<MyWaitingListPage />);
        const leave = await screen.findByRole('button', { name: 'Leave the waiting list for CSE-103' });
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [{ ...entries[0], status: 'CANCELLED', statusNote: 'You left the waiting list.' }] } });
        fireEvent.click(leave);
        expect(studentAPI.leaveWaitlist).toHaveBeenCalledWith(3);
        expect(await screen.findByText('Left / closed')).toBeInTheDocument();
    });

    test('load failure offers a retry', async () => {
        studentAPI.getWaitlist.mockRejectedValue(new Error('network'));
        render(<MyWaitingListPage />);
        expect(await screen.findByText('Could not load your waiting list. Please try again.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    });
});
