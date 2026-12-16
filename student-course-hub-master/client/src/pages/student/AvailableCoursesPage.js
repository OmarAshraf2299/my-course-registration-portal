import React, { useState, useEffect, useRef } from 'react';
import { Container, Table, Button, Alert, Badge, Form, Card } from 'react-bootstrap';
import { studentAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import StudentSectionCard from '../../components/StudentSectionCard';
import useCompactSectionLayout from '../../components/useCompactSectionLayout';
import CourseDetailsModal from './CourseDetailsModal';
import { RatingSummary } from '../../components/StarRating';

export const LOW_SEAT_THRESHOLD = 5;

const AvailableCoursesPage = () => {
    const compact = useCompactSectionLayout();
    const [sections, setSections] = useState([]);
    const [enrollments, setEnrollments] = useState([]);
    const [waitlist, setWaitlist] = useState([]);
    const [busySectionId, setBusySectionId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');
    const [success, setSuccess] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [openSeatsOnly, setOpenSeatsOnly] = useState(false);
    const [semesterFilter, setSemesterFilter] = useState('');
    const [selectedSection, setSelectedSection] = useState(null);
    const [showDetails, setShowDetails] = useState(false);
    const searchInput = useRef(null);

    const fetchData = async () => {
        try {
            const [sectionsRes, enrollmentsRes] = await Promise.all([
                studentAPI.getAvailableSections(),
                studentAPI.getEnrollments()
            ]);
            setSections(sectionsRes.data.data || []);
            setEnrollments(enrollmentsRes.data.data || []);
            setLoadError('');
            // M5 / MR-07: waiting-list places are extra information; if they fail to load,
            // the course list still works and the Join buttons stay available.
            try {
                const waitlistRes = await studentAPI.getWaitlist();
                setWaitlist(waitlistRes?.data?.data || []);
            } catch (waitlistErr) {
                setWaitlist([]);
            }
        } catch (err) {
            setLoadError('Could not load course sections. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const renderRating = section => (
        <div className="mt-1"><RatingSummary average={section.averageRating} count={section.reviewCount} /></div>
    );

    // Students may review a course while enrolled in any of its sections.
    const enrolledCourseIds = new Set(enrollments
        .map(e => sections.find(s => s.id === e.sectionId)?.courseId)
        .filter(id => id != null));

    const isEnrolled = (sectionId) => {
        return enrollments.some(e => e.sectionId === sectionId);
    };

    const waitingEntry = (sectionId) =>
        waitlist.find(entry => entry.sectionId === sectionId && entry.status === 'WAITING');

    const handleEnroll = async (sectionId) => {
        try {
            await studentAPI.enroll(sectionId);
            setSuccess('Successfully enrolled in the course!');
            fetchData();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to enroll');
        }
    };

    // M5 / MR-07: join / leave the waiting list of a full section
    const runWaitlistAction = async (sectionId, action, fallbackError) => {
        setBusySectionId(sectionId);
        setError('');
        setSuccess('');
        try {
            const response = await action();
            setSuccess(response?.data?.message || 'Done.');
            await fetchData();
        } catch (err) {
            setError(err.response?.data?.message || fallbackError);
        } finally {
            setBusySectionId(null);
        }
    };
    const handleJoinWaitlist = section => runWaitlistAction(section.id,
        () => studentAPI.joinWaitlist(section.id), 'Could not join the waiting list');
    const handleLeaveWaitlist = (section, entry) => runWaitlistAction(section.id,
        () => studentAPI.leaveWaitlist(entry.id), 'Could not leave the waiting list');

    const query = searchQuery.trim().toLowerCase();
    // M4 / MR-05: semester and open-seat filters combine with the text search.
    const semesters = [...new Set(sections.map(section => section.semester).filter(Boolean))].sort();
    const filtersActive = Boolean(query || openSeatsOnly || semesterFilter);
    const filteredSections = sections.filter(section =>
        (!query || [section.courseCode, section.courseTitle, section.instructorName]
            .some(value => value?.toLowerCase().includes(query))) &&
        (!openSeatsOnly || section.availableSeats > 0) &&
        (!semesterFilter || section.semester === semesterFilter)
    );
    const clearSearch = () => {
        setSearchQuery('');
        setOpenSeatsOnly(false);
        setSemesterFilter('');
        searchInput.current?.focus();
    };
    const renderCourseCode = section => (
        <Button
            variant="link"
            className="student-course-code fw-bold"
            aria-label={`View course details for ${section.courseCode || section.courseTitle || 'this section'}${section.schedule ? `, ${section.schedule}` : ''}`}
            onClick={() => {
                setSelectedSection(section);
                setShowDetails(true);
            }}
        >
            {section.courseCode || 'Course details'}
        </Button>
    );
    // M4 / MR-05: seat-availability guidance (full, almost full, open).
    const renderAvailability = section => {
        const seats = section.availableSeats;
        if (seats <= 0) return <Badge bg="danger">Full - 0 seats left</Badge>;
        if (seats <= LOW_SEAT_THRESHOLD) {
            return <Badge bg="warning" text="dark">Almost full - {seats} {seats === 1 ? 'seat' : 'seats'} left</Badge>;
        }
        return <Badge bg="success">{seats} seats left</Badge>;
    };
    const renderWaitingCount = section => section.waitingCount > 0 && (
        <div className="small text-muted student-waiting-count">
            {section.waitingCount} {section.waitingCount === 1 ? 'student' : 'students'} waiting
        </div>
    );
    const renderAvailabilityCell = section => <>{renderAvailability(section)}{renderWaitingCount(section)}</>;
    const renderAction = section => {
        if (isEnrolled(section.id)) return <Badge bg="info">Enrolled</Badge>;
        const entry = waitingEntry(section.id);
        const busy = busySectionId === section.id;
        if (entry) {
            return (
                <div className="student-waitlist-action">
                    <Badge bg="warning" text="dark">On waiting list - position {entry.position} of {entry.waitingCount}</Badge>
                    <Button variant="outline-secondary" size="sm" disabled={busy}
                        aria-label={`Leave the waiting list for ${section.courseCode || 'this section'}`}
                        onClick={() => handleLeaveWaitlist(section, entry)}>
                        Leave
                    </Button>
                </div>
            );
        }
        if (section.availableSeats <= 0) {
            return (
                <Button variant="outline-primary" disabled={busy}
                    aria-label={`Join the waiting list for ${section.courseCode || 'this section'}`}
                    onClick={() => handleJoinWaitlist(section)}>
                    Join Waiting List
                </Button>
            );
        }
        return <Button onClick={() => handleEnroll(section.id)}>Enroll</Button>;
    };

    if (loading) return <LoadingSpinner />;

    return (
        <Container className="student-section-page">
            <div className="student-browse-header mb-4">
                <div>
                    <h2 className="fw-bold" style={{ color: 'var(--text-primary)' }}>Available Courses</h2>
                    <p className="text-muted mb-0">Browse and enroll in course sections. Full section? Join its waiting list - you are enrolled automatically when a seat opens.</p>
                </div>
                <Form.Group controlId="student-course-search" className="student-course-search">
                    <Form.Label>Search by name, code, or instructor</Form.Label>
                    <div className="d-flex flex-wrap gap-2">
                        <Form.Control
                            ref={searchInput}
                            type="search"
                            placeholder="Search courses..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="shadow-sm"
                        />
                        {filtersActive && <Button variant="outline-secondary" onClick={clearSearch}>Clear Search</Button>}
                    </div>
                </Form.Group>
            </div>
            <div className="student-course-filters mb-3" aria-label="Course filters" role="group">
                <Form.Group controlId="student-semester-filter" className="student-semester-filter">
                    <Form.Label>Semester</Form.Label>
                    <Form.Select value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
                        <option value="">All semesters</option>
                        {semesters.map(semester => <option key={semester} value={semester}>{semester}</option>)}
                    </Form.Select>
                </Form.Group>
                <Form.Check
                    type="switch"
                    id="student-open-seats-filter"
                    className="student-open-seats-filter"
                    label="Only show sections with open seats"
                    checked={openSeatsOnly}
                    onChange={(e) => setOpenSeatsOnly(e.target.checked)}
                />
                <p className="small text-muted mb-0 student-seat-legend">
                    Seat guide: <Badge bg="success">open</Badge> <Badge bg="warning" text="dark">almost full (5 or fewer)</Badge> <Badge bg="danger">full</Badge>
                </p>
            </div>

            {loadError && <Alert variant="danger">{loadError} <Button variant="outline-danger" onClick={fetchData}>Try again</Button></Alert>}
            {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="shadow-sm border-0">{error}</Alert>}
            {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="shadow-sm border-0">{success}</Alert>}

            <div role="status" className={filteredSections.length ? 'visually-hidden' : 'text-muted'}>
                {!loadError && (sections.length === 0 ? 'No course sections are available right now.' :
                    filteredSections.length === 0 ? (query ? `No courses match “${searchQuery.trim()}” with the selected filters. Try another search or select Clear Search.` : 'No sections match the selected filters. Change the filters or select Clear Search.') :
                    `${filteredSections.length} ${filteredSections.length === 1 ? 'section' : 'sections'} found.`)}
            </div>
            {filteredSections.length > 0 && (compact ? <ul className="student-section-grid list-unstyled">
                {filteredSections.map(section => (
                    <StudentSectionCard
                        key={section.id}
                        heading={<>{renderCourseCode(section)}<span className="d-block">{section.courseTitle}</span>{renderRating(section)}</>}
                        fields={[
                            ['Instructor', section.instructorName || 'TBD'],
                            ['Semester', section.semester || 'TBD'],
                            ['Schedule', section.schedule || 'TBD'],
                            ['Room', section.room || 'No room assigned'],
                            ['Availability', renderAvailabilityCell(section)]
                        ]}
                        action={renderAction(section)}
                    />
                ))}
            </ul> :
            <Card className="student-section-table shadow-sm border-0">
                <Card.Header className="bg-white border-0 py-3">
                    <h5 className="mb-0 fw-bold">Section List</h5>
                </Card.Header>
                <div className="table-responsive">
                    <Table hover className="align-middle mb-0">
                        <thead className="bg-light">
                            <tr>
                                <th className="border-0 ps-4">Course</th>
                                <th className="border-0">Instructor</th>
                                <th className="border-0">Semester</th>
                                <th className="border-0">Schedule / Room</th>
                                <th className="border-0">Availability</th>
                                <th className="border-0 text-end pe-4">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredSections.map(section => (
                                <tr key={section.id}>
                                    <td className="ps-4">
                                        {renderCourseCode(section)}
                                        <div className="small text-muted">{section.courseTitle}</div>
                                        {renderRating(section)}
                                    </td>
                                    <td className="fw-medium">{section.instructorName}</td>
                                    <td>{section.semester}</td>
                                    <td>
                                        <div>{section.schedule || <span className="text-muted small">TBD</span>}</div>
                                        <div className="small text-muted">{section.room || 'No Room'}</div>
                                    </td>
                                    <td>
                                        {renderAvailabilityCell(section)}
                                    </td>
                                    <td className="text-end pe-4">
                                        {renderAction(section)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </div>
            </Card>)}
            <CourseDetailsModal
                section={selectedSection}
                show={showDetails}
                onHide={() => setShowDetails(false)}
                onExited={() => setSelectedSection(null)}
                canReview={!!selectedSection && enrolledCourseIds.has(selectedSection.courseId)}
                onReviewsChanged={fetchData}
            />
        </Container>
    );
};

export default AvailableCoursesPage;
