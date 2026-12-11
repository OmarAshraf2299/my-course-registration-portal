import React from 'react';
import { Button, Modal } from 'react-bootstrap';

export default function CourseDetailsModal({ section, show, onHide, onExited }) {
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
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onHide}>Close details</Button>
            </Modal.Footer>
        </Modal>
    );
}
