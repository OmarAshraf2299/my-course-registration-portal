import React, { useState, useEffect, useRef } from 'react';
import { Container, Table, Button, Alert, Badge, Form, Card } from 'react-bootstrap';
import { studentAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import StudentSectionCard from '../../components/StudentSectionCard';
import useCompactSectionLayout from '../../components/useCompactSectionLayout';
import CourseDetailsModal from './CourseDetailsModal';

const AvailableCoursesPage = () => {
    const compact = useCompactSectionLayout();
    const [sections, setSections] = useState([]);
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [loadError, setLoadError] = useState('');
    const [success, setSuccess] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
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
        } catch (err) {
            setLoadError('Could not load course sections. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const isEnrolled = (sectionId) => {
        return enrollments.some(e => e.sectionId === sectionId);
    };

    const handleEnroll = async (sectionId) => {
        try {
            await studentAPI.enroll(sectionId);
            setSuccess('Successfully enrolled in the course!');
            fetchData();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to enroll');
        }
    };

    const query = searchQuery.trim().toLowerCase();
    const filteredSections = sections.filter(section =>
        !query || [section.courseCode, section.courseTitle, section.instructorName]
            .some(value => value?.toLowerCase().includes(query))
    );
    const clearSearch = () => {
        setSearchQuery('');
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
    const renderAvailability = section => (
        <Badge bg={section.availableSeats > 0 ? 'success' : 'danger'}>
            {section.availableSeats} seats left
        </Badge>
    );
    const renderAction = section => {
        if (isEnrolled(section.id)) return <Badge bg="info">Enrolled</Badge>;
        if (section.availableSeats <= 0) return <Badge bg="secondary">Full</Badge>;
        return <Button onClick={() => handleEnroll(section.id)}>Enroll</Button>;
    };

    if (loading) return <LoadingSpinner />;

    return (
        <Container className="student-section-page">
            <div className="student-browse-header mb-4">
                <div>
                    <h2 className="fw-bold" style={{ color: 'var(--text-primary)' }}>Available Courses</h2>
                    <p className="text-muted mb-0">Browse and enroll in course sections</p>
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
                        {searchQuery && <Button variant="outline-secondary" onClick={clearSearch}>Clear Search</Button>}
                    </div>
                </Form.Group>
            </div>

            {loadError && <Alert variant="danger">{loadError} <Button variant="outline-danger" onClick={fetchData}>Try again</Button></Alert>}
            {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="shadow-sm border-0">{error}</Alert>}
            {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="shadow-sm border-0">{success}</Alert>}

            <div role="status" className={filteredSections.length ? 'visually-hidden' : 'text-muted'}>
                {!loadError && (sections.length === 0 ? 'No course sections are available right now.' :
                    filteredSections.length === 0 ? `No courses match “${searchQuery.trim()}”. Try another search or select Clear Search.` :
                    `${filteredSections.length} ${filteredSections.length === 1 ? 'section' : 'sections'} found.`)}
            </div>
            {filteredSections.length > 0 && (compact ? <ul className="student-section-grid list-unstyled">
                {filteredSections.map(section => (
                    <StudentSectionCard
                        key={section.id}
                        heading={<>{renderCourseCode(section)}<span className="d-block">{section.courseTitle}</span></>}
                        fields={[
                            ['Instructor', section.instructorName || 'TBD'],
                            ['Semester', section.semester || 'TBD'],
                            ['Schedule', section.schedule || 'TBD'],
                            ['Room', section.room || 'No room assigned'],
                            ['Availability', renderAvailability(section)]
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
                                    </td>
                                    <td className="fw-medium">{section.instructorName}</td>
                                    <td>{section.semester}</td>
                                    <td>
                                        <div>{section.schedule || <span className="text-muted small">TBD</span>}</div>
                                        <div className="small text-muted">{section.room || 'No Room'}</div>
                                    </td>
                                    <td>
                                        {renderAvailability(section)}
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
            />
        </Container>
    );
};

export default AvailableCoursesPage;
