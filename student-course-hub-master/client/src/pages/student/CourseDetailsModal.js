import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import { reviewsAPI } from '../../api/axiosClient';
import StarRating, { RatingSummary } from '../../components/StarRating';
import { formatDateTime } from '../admin/AnnouncementsPage';

export default function CourseDetailsModal({ section, show, onHide, onExited, canReview = false, onReviewsChanged }) {
    const courseId = section?.courseId;
    const [summary, setSummary] = useState(null);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const loadReviews = useCallback(async () => {
        if (!courseId) return;
        try {
            const res = await reviewsAPI.list(courseId);
            const data = res?.data?.data || { reviews: [] };
            setSummary(data);
            const mine = (data.reviews || []).find((r) => r.mine);
            setRating(mine ? mine.rating : 0);
            setComment(mine ? mine.comment || '' : '');
        } catch {
            setSummary({ error: true, reviews: [] });
        }
    }, [courseId]);

    useEffect(() => {
        if (show && courseId) {
            setFeedback(null);
            loadReviews();
        }
    }, [show, courseId, loadReviews]);

    if (!section) return null;

    const fields = [
        ['Course name', section.courseTitle || 'Course name unavailable'],
        ['Course code', section.courseCode || 'Course code unavailable'],
        ['Description', section.courseDescription?.trim() || 'No description provided'],
        ['Credit hours', section.creditHours ?? 'Credit hours unavailable'],
        ['Instructor', section.instructorName || 'Instructor to be announced'],
        ['Semester', section.semester || 'Semester to be announced'],
        ['Schedule', section.schedule || 'Schedule to be announced'],
        ['Room', section.room || 'Room to be announced'],
        ['Seat availability', section.availableSeats == null ? 'Seat availability unavailable' : `${section.availableSeats} seats left`]
    ];

    const reviews = [...(summary?.reviews || [])]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    const mine = reviews.find((r) => r.mine);

    const save = async (e) => {
        e.preventDefault();
        if (!rating) { setFeedback({ variant: 'danger', text: 'Choose 1 to 5 stars.' }); return; }
        setSaving(true);
        try {
            const res = await reviewsAPI.save(courseId, { rating, comment: comment.trim() });
            setFeedback({ variant: 'success', text: res?.data?.message || 'Review saved' });
            await loadReviews();
            onReviewsChanged?.();
        } catch (err) {
            setFeedback({ variant: 'danger', text: err.response?.data?.message || 'Could not save your review.' });
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!window.confirm('Delete your review?')) return;
        try {
            await reviewsAPI.remove(courseId);
            setFeedback({ variant: 'success', text: 'Review deleted' });
            await loadReviews();
            onReviewsChanged?.();
        } catch (err) {
            setFeedback({ variant: 'danger', text: err.response?.data?.message || 'Could not delete your review.' });
        }
    };

    return (
        <Modal show={show} onHide={onHide} onExited={onExited} scrollable
            aria-labelledby="course-details-title" className="course-details-modal">
            <Modal.Header closeButton>
                <Modal.Title id="course-details-title">Course Details</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <dl className="student-section-fields mb-0">
                    {fields.map(([label, value]) => (
                        <React.Fragment key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </React.Fragment>
                    ))}
                </dl>

                <section className="course-reviews" aria-labelledby="course-reviews-title">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <h6 id="course-reviews-title" className="fw-bold mb-0">Reviews</h6>
                        {summary && !summary.error && summary.reviewCount > 0 && <RatingSummary average={summary.averageRating} count={summary.reviewCount} />}
                    </div>
                    {feedback && <Alert variant={feedback.variant} className="py-2 mt-2 mb-0">{feedback.text}</Alert>}
                    {canReview ? (
                        <Form onSubmit={save} className="review-form">
                            <div className="small fw-semibold mb-1">{mine ? 'Your review' : 'Rate this course'}</div>
                            <StarRating value={rating} onChange={setRating} />
                            <Form.Group controlId="review-comment" className="mt-2">
                                <Form.Label className="small">Your comment (optional)</Form.Label>
                                <Form.Control as="textarea" rows={2} maxLength={1000} value={comment}
                                    onChange={(e) => setComment(e.target.value)} />
                            </Form.Group>
                            <div className="d-flex gap-2 mt-2">
                                <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save review'}</Button>
                                {mine && <Button size="sm" variant="outline-danger" onClick={remove}>Delete my review</Button>}
                            </div>
                        </Form>
                    ) : (
                        <p className="text-muted small mt-2 mb-0">Enroll in this course to review it.</p>
                    )}
                    {summary?.error && <p className="text-muted small mt-2">Reviews could not be loaded.</p>}
                    {summary && !summary.error && reviews.length === 0 && <p className="text-muted small mt-2 mb-0">No reviews yet</p>}
                    <ul className="review-list">
                        {reviews.map((r) => (
                            <li key={r.id}>
                                <div className="d-flex justify-content-between flex-wrap gap-2">
                                    <span><strong>{r.mine ? 'You' : r.studentName}</strong> <StarRating value={r.rating} readOnly size="sm" /></span>
                                    <span className="text-muted small">{formatDateTime(r.updatedAt || r.createdAt)}</span>
                                </div>
                                {r.comment && <p className="mb-0 small">{r.comment}</p>}
                            </li>
                        ))}
                    </ul>
                </section>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide}>Close details</Button>
            </Modal.Footer>
        </Modal>
    );
}
