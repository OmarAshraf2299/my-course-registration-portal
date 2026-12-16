import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CourseDetailsModal from './CourseDetailsModal';
import { reviewsAPI } from '../../api/axiosClient';

jest.mock('../../api/axiosClient', () => ({
    reviewsAPI: { list: jest.fn(), save: jest.fn(), remove: jest.fn() }
}));

const section = { id: 1, courseId: 9, courseCode: 'CS101', courseTitle: 'Intro', availableSeats: 3 };
const review = (o) => ({ id: 1, courseId: 9, studentName: 'Ali', rating: 4, comment: 'Clear lectures',
    createdAt: '2026-12-01T10:00:00', mine: false, ...o });
const summary = (reviews) => ({ data: { data: { averageRating: reviews.length ? 4 : null, reviewCount: reviews.length, reviews } } });

describe('CourseDetailsModal reviews', () => {
    beforeEach(() => {
        reviewsAPI.save.mockResolvedValue({ data: { message: 'Review saved' } });
    });

    test('enrolledStudentSeesForm_otherDoesNot', async () => {
        reviewsAPI.list.mockResolvedValue(summary([review()]));
        const { unmount } = render(<CourseDetailsModal section={section} show canReview onHide={() => {}} />);
        expect(await screen.findByText('Clear lectures')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /save review/i })).toBeInTheDocument();
        unmount();
        render(<CourseDetailsModal section={section} show canReview={false} onHide={() => {}} />);
        expect(await screen.findByText('Clear lectures')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /save review/i })).toBeNull();
        expect(screen.getByText(/enroll in this course to review it/i)).toBeInTheDocument();
    });

    test('savingReviewRefreshesList', async () => {
        reviewsAPI.list.mockResolvedValueOnce(summary([]))
            .mockResolvedValueOnce(summary([review({ studentName: 'Me', comment: 'Great', mine: true, rating: 5 })]));
        const onChanged = jest.fn();
        render(<CourseDetailsModal section={section} show canReview onHide={() => {}} onReviewsChanged={onChanged} />);
        expect(await screen.findByText('No reviews yet')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('radio', { name: '5 stars' }));
        fireEvent.change(screen.getByLabelText(/your comment/i), { target: { value: 'Great' } });
        fireEvent.click(screen.getByRole('button', { name: /save review/i }));
        await waitFor(() => expect(reviewsAPI.save).toHaveBeenCalledWith(9, { rating: 5, comment: 'Great' }));
        expect(await screen.findByText('Great')).toBeInTheDocument();
        expect(onChanged).toHaveBeenCalled();
    });
});
