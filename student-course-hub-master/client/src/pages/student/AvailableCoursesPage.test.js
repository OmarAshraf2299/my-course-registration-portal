import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AvailableCoursesPage from './AvailableCoursesPage';
import { studentAPI } from '../../api/axiosClient';

// Mock the API module
jest.mock('../../api/axiosClient', () => ({
    studentAPI: {
        getAvailableSections: jest.fn(),
        getEnrollments: jest.fn(),
        enroll: jest.fn()
    }
}));

describe('AvailableCoursesPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    const mockSections = [
        { 
            id: 1, 
            courseCode: 'CS101', 
            courseTitle: 'Intro to CS', 
            instructorName: 'Dr. Smith', 
            semester: 'Spring 2026',
            availableSeats: 5,
            schedule: 'Mon 10:00',
            room: '101'
        },
        { 
            id: 2, 
            courseCode: 'MATH201', 
            courseTitle: 'Calculus', 
            instructorName: 'Prof. Jones', 
            semester: 'Spring 2026',
            availableSeats: 0,
            schedule: 'Tue 12:00',
            room: '102'
        }
    ];

    const mockEnrollments = [
        { id: 100, sectionId: 3, status: 'ENROLLED' } // Enrolled in some other course
    ];

    test('renders available sections and search input', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: mockEnrollments } });

        render(<AvailableCoursesPage />);

        await waitFor(() => {
            expect(screen.getByText('Available Courses')).toBeInTheDocument();
        });

        // Check for search input
        expect(screen.getByPlaceholderText('Search courses...')).toBeInTheDocument();

        // Check for sections
        expect(screen.getByText('CS101')).toBeInTheDocument();
        expect(screen.getByText('MATH201')).toBeInTheDocument();
        
        // Check availability badges
        expect(screen.getByText('5 seats left')).toBeInTheDocument();
        expect(screen.getByText('Full')).toBeInTheDocument(); // Badge for MATH201
    });

    test('filters sections by search query', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: mockEnrollments } });

        render(<AvailableCoursesPage />);

        await waitFor(() => {
            expect(screen.getByText('CS101')).toBeInTheDocument();
        });

        const searchInput = screen.getByPlaceholderText('Search courses...');
        fireEvent.change(searchInput, { target: { value: 'Smith' } });

        expect(screen.getByText('CS101')).toBeInTheDocument();
        expect(screen.queryByText('MATH201')).not.toBeInTheDocument();
    });

    test('enrolls in a course', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [mockSections[0]] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.enroll.mockResolvedValue({ data: { success: true } });

        render(<AvailableCoursesPage />);

        await waitFor(() => {
            expect(screen.getByText('Enroll')).toBeInTheDocument();
        });

        const enrollButton = screen.getByText('Enroll');
        fireEvent.click(enrollButton);

        await waitFor(() => {
            expect(studentAPI.enroll).toHaveBeenCalledWith(1); // sectionId 1
        });
    });

    test.each(['  iNtRo To  ', 'cS10', 'SMITH'])('matches padded or mixed-case search %s', async query => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [...mockSections, { id: 3 }] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        const input = await screen.findByRole('searchbox');
        fireEvent.change(input, { target: { value: query } });
        expect(screen.getByText('CS101')).toBeInTheDocument();
        expect(screen.queryByText('MATH201')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('1 section found');
    });

    test('clears an unmatched query and returns focus to search', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        const input = await screen.findByRole('searchbox');
        fireEvent.change(input, { target: { value: 'zzz' } });
        expect(screen.getByRole('status')).toHaveTextContent(/No courses match.*zzz/);
        fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
        expect(input).toHaveValue('');
        expect(input).toHaveFocus();
        expect(screen.getByText('MATH201')).toBeInTheDocument();
    });

    test('distinguishes a failed load from an empty catalog', async () => {
        studentAPI.getAvailableSections.mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({ data: { data: [] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        expect(await screen.findByRole('alert')).toHaveTextContent('Could not load course sections');
        expect(screen.queryByText(/No course sections are available/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(await screen.findByText(/No course sections are available/)).toBeInTheDocument();
    });

    test('opens the selected section, preserves search, and enrolls after closing', async () => {
        const first = { ...mockSections[0], courseDescription: 'Programming foundations', creditHours: 3 };
        const second = {
            ...first, id: 8, schedule: 'Wed 15:00', room: '208', availableSeats: 2
        };
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [first, second] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.enroll.mockResolvedValue({ data: { success: true } });
        render(<AvailableCoursesPage />);
        const input = await screen.findByRole('searchbox');
        fireEvent.change(input, { target: { value: 'cs101' } });
        const course = screen.getByRole('button', { name: /CS101, Wed 15:00/ });
        course.focus();
        fireEvent.click(course);
        const dialog = await screen.findByRole('dialog', { name: 'Course Details' });
        expect(dialog).toHaveTextContent('Programming foundations');
        expect(dialog).toHaveTextContent('Credit hours3');
        expect(dialog).toHaveTextContent('Wed 15:00');
        expect(dialog).toHaveTextContent('208');
        expect(dialog).toHaveTextContent('2 seats left');
        expect(dialog).not.toHaveTextContent('Mon 10:00');
        fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(input).toHaveValue('cs101');
        expect(course).toHaveFocus();
        fireEvent.click(screen.getAllByRole('button', { name: 'Enroll' })[1]);
        await waitFor(() => expect(studentAPI.enroll).toHaveBeenCalledWith(8));
    });

    test('provides fallbacks for missing details and closes with Escape', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({
            data: { data: [{ ...mockSections[0], courseDescription: '  ', schedule: null, room: null }] }
        });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        fireEvent.click(await screen.findByRole('button', { name: /CS101/ }));
        const dialog = await screen.findByRole('dialog');
        expect(dialog).toHaveTextContent('No description provided');
        expect(dialog).toHaveTextContent('Credit hours unavailable');
        expect(dialog).toHaveTextContent('Schedule to be announced');
        expect(dialog).toHaveTextContent('Room to be announced');
        fireEvent.keyDown(document, { key: 'Escape', keyCode: 27 });
        await waitFor(() => expect(dialog).not.toBeInTheDocument());
    });
});
