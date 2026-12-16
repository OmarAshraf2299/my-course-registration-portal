import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SectionDetailPage from './SectionDetailPage';
import { instructorAPI } from '../../api/axiosClient';

// Mock react-router-dom with virtual: true
jest.mock('react-router-dom', () => ({
    useParams: () => ({ sectionId: '1' }),
    Link: ({ children, to }) => <a href={to}>{children}</a>
}), { virtual: true });

// Mock the API (session-based attendance)
jest.mock('../../api/axiosClient', () => ({
    instructorAPI: {
        getSectionById: jest.fn(),
        getSectionStudents: jest.fn(),
        getSessions: jest.fn(),
        generateSessions: jest.fn(),
        getSessionAttendance: jest.fn(),
        markAttendance: jest.fn()
    }
}));

describe('SectionDetailPage', () => {
    const mockSection = {
        id: 1,
        courseCode: 'CS101',
        courseTitle: 'Intro to CS',
        semester: 'Spring 2026',
        capacity: 30,
        enrolledCount: 2
    };

    const mockStudents = [
        { id: 1, studentId: 101, studentName: 'John Doe', status: 'ENROLLED' },
        { id: 2, studentId: 102, studentName: 'Jane Smith', status: 'ENROLLED' }
    ];

    const mockSessions = [
        { id: 7, sessionDate: '2026-01-05', startTime: '10:00', topic: 'Week 1' }
    ];

    const openModal = async () => {
        render(<SectionDetailPage />);
        fireEvent.click(await screen.findByText('Mark Attendance'));
        await screen.findByText('All Present');
    };

    const statusSelects = () => screen.getAllByRole('combobox');

    beforeEach(() => {
        jest.clearAllMocks();
        instructorAPI.getSectionById.mockResolvedValue({ data: { data: mockSection } });
        instructorAPI.getSectionStudents.mockResolvedValue({ data: { data: mockStudents } });
        instructorAPI.getSessions.mockResolvedValue({ data: { data: mockSessions } });
        instructorAPI.getSessionAttendance.mockResolvedValue({ data: { data: [] } });
        instructorAPI.markAttendance.mockResolvedValue({ data: { data: [] } });
    });

    test('renders section details, sessions and students', async () => {
        render(<SectionDetailPage />);

        expect(await screen.findByText('CS101 - Intro to CS')).toBeInTheDocument();
        expect(screen.getByText('Week 1')).toBeInTheDocument();
        expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Jane Smith').length).toBeGreaterThan(0);
        expect(instructorAPI.getSessions).toHaveBeenCalledWith('1');
    });

    test('opens attendance modal and fetches session attendance', async () => {
        await openModal();

        expect(instructorAPI.getSessionAttendance).toHaveBeenCalledWith(7);
        expect(screen.getByText(/Mark Attendance - 2026-01-05/)).toBeInTheDocument();
        // No existing records: everyone defaults to PRESENT
        statusSelects().forEach(select => expect(select).toHaveValue('PRESENT'));
    });

    test('handles mark all present/absent', async () => {
        await openModal();

        fireEvent.click(screen.getByText('All Absent'));
        statusSelects().forEach(select => expect(select).toHaveValue('ABSENT'));

        fireEvent.click(screen.getByText('All Present'));
        statusSelects().forEach(select => expect(select).toHaveValue('PRESENT'));
    });

    test('loads existing attendance and saves changes', async () => {
        instructorAPI.getSessionAttendance.mockResolvedValue({
            data: { data: [{ studentId: 101, status: 'ABSENT' }, { studentId: 102, status: 'LATE' }] }
        });

        await openModal();

        const [john, jane] = statusSelects();
        expect(john).toHaveValue('ABSENT');
        expect(jane).toHaveValue('LATE');

        fireEvent.change(john, { target: { value: 'PRESENT' } });
        fireEvent.click(screen.getByText('Save Attendance'));

        await waitFor(() => {
            expect(instructorAPI.markAttendance).toHaveBeenCalledWith(7, [
                { studentId: 101, status: 'PRESENT' },
                { studentId: 102, status: 'LATE' }
            ]);
        });
        expect(await screen.findByText('Attendance marked successfully')).toBeInTheDocument();
    });

    test('lockedStudentExcludedFromSave', async () => {
        instructorAPI.getSectionStudents.mockResolvedValue({ data: { data: [
            mockStudents[0], { ...mockStudents[1], access: 'CLOSED', paymentState: 'UNPAID' }] } });
        await openModal();
        expect(screen.getByText('🔒 Unpaid')).toBeInTheDocument();
        expect(statusSelects()).toHaveLength(1);
        fireEvent.click(screen.getByText('Save Attendance'));
        await waitFor(() => expect(instructorAPI.markAttendance).toHaveBeenCalledWith(7, [{ studentId: 101, status: 'PRESENT' }]));
    });

    test('studentsClosedBySaveAreLockedOnNextSheet', async () => {
        instructorAPI.getSectionStudents
            .mockResolvedValueOnce({ data: { data: mockStudents } })
            .mockResolvedValue({ data: { data: [mockStudents[0], { ...mockStudents[1], access: 'CLOSED' }] } });
        await openModal();
        fireEvent.click(screen.getByText('Save Attendance'));
        expect(await screen.findByText('Attendance marked successfully')).toBeInTheDocument();
        await waitFor(() => expect(instructorAPI.getSectionStudents).toHaveBeenCalledTimes(2));

        fireEvent.click(screen.getByText('Mark Attendance'));
        expect(await screen.findByText('🔒 Unpaid')).toBeInTheDocument();
        expect(statusSelects()).toHaveLength(1);
    });
});
