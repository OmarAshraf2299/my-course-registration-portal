import React, { useEffect, useState } from 'react';
import { Alert, Button, Modal } from 'react-bootstrap';
import { reviewsAPI } from '../api/axiosClient';
import StarRating, { RatingSummary } from './StarRating';
import { formatDateTime } from '../pages/admin/AnnouncementsPage';

/** Admin moderation: list a course's reviews and remove inappropriate ones. */
const AdminReviewsModal = ({ course, onHide }) => {
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState('');

    const load = () => reviewsAPI.list(course.id)
        .then((res) => setSummary(res.data.data))
        .catch(() => setError('Could not load reviews.'));

    useEffect(() => {
        if (course) { setSummary(null); setError(''); load(); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [course]);

    const remove = async (r) => {
        if (!window.confirm(`Remove the review by ${r.studentName}? This cannot be undone.`)) return;
        try {
            await reviewsAPI.adminDelete(r.id);
            await load();
        } catch (err) {
            setError(err.response?.data?.message || 'Could not remove the review.');
        }
    };

    const reviews = summary?.reviews || [];
    return (
        <Modal show={!!course} onHide={onHide} centered scrollable>
            <Modal.Header closeButton>
                <Modal.Title>Reviews: {course?.code}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {error && <Alert variant="danger">{error}</Alert>}
                {summary && summary.reviewCount > 0 && <p className="mb-2"><RatingSummary average={summary.averageRating} count={summary.reviewCount} /></p>}
                {summary && reviews.length === 0 && <p className="text-muted mb-0">No reviews yet</p>}
                <ul className="review-list">
                    {reviews.map((r) => (
                        <li key={r.id} className="d-flex justify-content-between gap-3">
                            <div>
                                <strong>{r.studentName}</strong> <StarRating value={r.rating} readOnly size="sm" />
                                <div className="text-muted small">{formatDateTime(r.updatedAt || r.createdAt)}</div>
                                {r.comment && <p className="mb-0 small">{r.comment}</p>}
                            </div>
                            <Button size="sm" variant="outline-danger" className="align-self-start"
                                aria-label={`Remove review by ${r.studentName}`} onClick={() => remove(r)}>Remove</Button>
                        </li>
                    ))}
                </ul>
            </Modal.Body>
        </Modal>
    );
};

export default AdminReviewsModal;
