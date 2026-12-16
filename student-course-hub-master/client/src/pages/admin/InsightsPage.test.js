import React from 'react';
import { render, screen, within, fireEvent } from '@testing-library/react';
import InsightsPage from './InsightsPage';
import { insightsAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({ insightsAPI: { get: jest.fn() } }));

const load = (o) => ({ sectionId: 1, courseCode: 'CSE-101', courseTitle: 'Intro', semester: 'Fall 2026',
    capacity: 30, enrolled: 30, waiting: 4, ...o });
const data = {
    totals: { students: 120, instructors: 8, courses: 12, sections: 20, enrollments: 310, waiting: 9 },
    fullSections: [load()],
    topWaitlists: [load(), load({ sectionId: 2, courseCode: 'MTH-201', waiting: 2 })],
    courseFill: [{ courseId: 1, courseCode: 'CSE-101', courseTitle: 'Intro', capacity: 60, enrolled: 45, fillPercent: 75 }],
    nearlyFull: [load({ sectionId: 3, courseCode: 'PHY-110', enrolled: 27, waiting: 0 })],
};

describe('InsightsPage', () => {
    test('rendersTotalsAndTables', async () => {
        insightsAPI.get.mockResolvedValue({ data: { data } });
        render(<InsightsPage />);
        expect(await screen.findByText('310')).toBeInTheDocument();
        expect(screen.getByText('Enrollments')).toBeInTheDocument();
        const full = screen.getByRole('table', { name: /full sections/i });
        expect(within(full).getByText('CSE-101')).toBeInTheDocument();
        const waitlists = screen.getByRole('table', { name: /longest waiting lists/i });
        expect(within(waitlists).getByText('MTH-201')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
        expect(screen.getByText('75%')).toBeInTheDocument();
        expect(within(screen.getByRole('table', { name: /almost full/i })).getByText('PHY-110')).toBeInTheDocument();
    });

    test('emptyStates', async () => {
        insightsAPI.get.mockResolvedValue({ data: { data: {
            totals: { students: 0, instructors: 0, courses: 0, sections: 0, enrollments: 0, waiting: 0 },
            fullSections: [], topWaitlists: [], courseFill: [], nearlyFull: [] } } });
        render(<InsightsPage />);
        expect(await screen.findByText('No section is full.')).toBeInTheDocument();
        expect(screen.getByText('Nobody is on a waiting list.')).toBeInTheDocument();
        expect(screen.getByText('No courses with sections yet.')).toBeInTheDocument();
        expect(screen.getByText('No section is almost full.')).toBeInTheDocument();
    });

    test('courseFillShowsTopTenThenAll', async () => {
        const courseFill = Array.from({ length: 12 }, (_, i) => ({ courseId: i + 1, courseCode: `C-${i + 1}`,
            courseTitle: `Course ${i + 1}`, capacity: 60, enrolled: 12 - i, fillPercent: 20 }));
        insightsAPI.get.mockResolvedValue({ data: { data: { ...data, courseFill } } });
        render(<InsightsPage />);
        const table = await screen.findByRole('table', { name: /course fill/i });
        expect(within(table).getAllByRole('progressbar')).toHaveLength(10);
        expect(within(table).queryByText('C-11')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Show all 12 courses' }));
        expect(within(table).getAllByRole('progressbar')).toHaveLength(12);
        fireEvent.click(screen.getByRole('button', { name: 'Show top 10' }));
        expect(within(table).getAllByRole('progressbar')).toHaveLength(10);
    });
});
