import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AvailableCoursesPage from './AvailableCoursesPage';
import { studentAPI } from '../../api/axiosClient';

// Mock the API module
jest.mock('../../api/axiosClient', () => ({
    studentAPI: {
        getAvailableSections: jest.fn(),
        getEnrollments: jest.fn(),
        enroll: jest.fn(),
        getWaitlist: jest.fn(),
        joinWaitlist: jest.fn(),
        leaveWaitlist: jest.fn()
    }
}));

describe('AvailableCoursesPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [] } });
    });

    const mockSections = [
        { 
            id: 1, 
            courseCode: 'CS101', 
            courseTitle: 'Intro to CS', 
            instructorName: 'Dr. Smith', 
            semester: 'Spring 2026',
            availableSeats: 5,
            averageRating: 4.5,
            reviewCount: 2,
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
        // M4 / MR-05: 5 seats is at the low-seat threshold, so the guide marks it as almost full
        expect(screen.getByText('Almost full - 5 seats left')).toBeInTheDocument();
        expect(screen.getByText('Full - 0 seats left')).toBeInTheDocument();
        // M5 / MR-07: a full section now offers the waiting list instead of a plain "Full" badge
        expect(screen.getByRole('button', { name: 'Join the waiting list for MATH201' })).toBeInTheDocument();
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

    // ---- Milestone 4 / MR-05: course filtering and seat-availability guidance ----
    const filterSections = [
        ...mockSections,
        { id: 4, courseCode: 'ENG110', courseTitle: 'Writing', instructorName: 'Dr. Lee', semester: 'Fall 2026', availableSeats: 25 }
    ];

    test('hides full sections when "open seats only" is switched on', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: filterSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        await screen.findByText('MATH201');
        fireEvent.click(screen.getByLabelText('Only show sections with open seats'));
        expect(screen.queryByText('MATH201')).not.toBeInTheDocument();
        expect(screen.getByText('CS101')).toBeInTheDocument();
        expect(screen.getByText('ENG110')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('2 sections found');
    });

    test('filters by semester and combines with search', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: filterSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        await screen.findByText('ENG110');
        const select = screen.getByLabelText('Semester');
        expect(select).toHaveTextContent('All semesters');
        fireEvent.change(select, { target: { value: 'Fall 2026' } });
        expect(screen.getByText('ENG110')).toBeInTheDocument();
        expect(screen.queryByText('CS101')).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'calculus' } });
        expect(screen.getByRole('status')).toHaveTextContent(/No courses match.*calculus.*selected filters/);
    });

    test('Clear Search resets the text search and both filters', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: filterSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        await screen.findByText('ENG110');
        fireEvent.change(screen.getByLabelText('Semester'), { target: { value: 'Spring 2026' } });
        fireEvent.click(screen.getByLabelText('Only show sections with open seats'));
        expect(screen.getByRole('status')).toHaveTextContent('1 section found');
        fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
        expect(screen.getByLabelText('Semester')).toHaveValue('');
        expect(screen.getByLabelText('Only show sections with open seats')).not.toBeChecked();
        expect(screen.getByRole('searchbox')).toHaveFocus();
        expect(screen.getByRole('status')).toHaveTextContent('3 sections found');
    });

    test('explains when filters alone exclude every section', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [mockSections[1]] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        await screen.findByText('MATH201');
        fireEvent.click(screen.getByLabelText('Only show sections with open seats'));
        expect(screen.getByRole('status')).toHaveTextContent('No sections match the selected filters');
    });

    test('shows open, almost-full and full seat guidance', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [
            { ...mockSections[0], id: 11, availableSeats: 1 },
            { ...mockSections[0], id: 12, courseCode: 'CS102', availableSeats: 6 },
            { ...mockSections[1] }
        ] } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        expect(await screen.findByText('Almost full - 1 seat left')).toBeInTheDocument();
        expect(screen.getByText('6 seats left')).toBeInTheDocument();
        expect(screen.getByText('Full - 0 seats left')).toBeInTheDocument();
    });

    // ---- M5 / MR-07 waiting list ----
    test('joins the waiting list of a full section and shows the new position', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.joinWaitlist.mockResolvedValue({ data: { message: 'You joined the waiting list. Your position is 1.' } });
        render(<AvailableCoursesPage />);
        const join = await screen.findByRole('button', { name: 'Join the waiting list for MATH201' });
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: [mockSections[0], { ...mockSections[1], waitingCount: 1 }] } });
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [
            { id: 7, sectionId: 2, status: 'WAITING', position: 1, waitingCount: 1 }
        ] } });
        fireEvent.click(join);
        expect(studentAPI.joinWaitlist).toHaveBeenCalledWith(2);
        expect(await screen.findByText('You joined the waiting list. Your position is 1.')).toBeInTheDocument();
        expect(screen.getByText('On waiting list - position 1 of 1')).toBeInTheDocument();
        expect(screen.getByText('1 student waiting')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Join the waiting list for MATH201' })).not.toBeInTheDocument();
    });

    test('leaves the waiting list', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [
            { id: 7, sectionId: 2, status: 'WAITING', position: 2, waitingCount: 3 }
        ] } });
        studentAPI.leaveWaitlist.mockResolvedValue({ data: { message: 'You left the waiting list.' } });
        render(<AvailableCoursesPage />);
        expect(await screen.findByText('On waiting list - position 2 of 3')).toBeInTheDocument();
        studentAPI.getWaitlist.mockResolvedValue({ data: { data: [] } });
        fireEvent.click(screen.getByRole('button', { name: 'Leave the waiting list for MATH201' }));
        expect(studentAPI.leaveWaitlist).toHaveBeenCalledWith(7);
        expect(await screen.findByText('You left the waiting list.')).toBeInTheDocument();
        expect(await screen.findByRole('button', { name: 'Join the waiting list for MATH201' })).toBeInTheDocument();
    });

    test('shows the server message when joining is refused (duplicate request)', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.joinWaitlist.mockRejectedValue({ response: { data: { message: 'You are already on the waiting list for this section.' } } });
        render(<AvailableCoursesPage />);
        fireEvent.click(await screen.findByRole('button', { name: 'Join the waiting list for MATH201' }));
        expect(await screen.findByText('You are already on the waiting list for this section.')).toBeInTheDocument();
    });

    test('still lists courses if the waiting list cannot be loaded', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        studentAPI.getWaitlist.mockRejectedValue(new Error('network'));
        render(<AvailableCoursesPage />);
        expect(await screen.findByText('CS101')).toBeInTheDocument();
        expect(screen.queryByText('Could not load course sections. Please try again.')).not.toBeInTheDocument();
    });

    test('browseShowsAverage', async () => {
        studentAPI.getAvailableSections.mockResolvedValue({ data: { data: mockSections } });
        studentAPI.getEnrollments.mockResolvedValue({ data: { data: [] } });
        render(<AvailableCoursesPage />);
        expect(await screen.findByLabelText('Rated 4.5 out of 5 from 2 reviews')).toBeInTheDocument();
        expect(screen.getByText('No reviews yet')).toBeInTheDocument();
    });
});
