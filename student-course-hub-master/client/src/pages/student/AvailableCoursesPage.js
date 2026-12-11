import React, { useState, useEffect } from 'react';
import { Container, Table, Button, Alert, Badge, Form, Card } from 'react-bootstrap';
import { studentAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import StudentSectionCard from '../../components/StudentSectionCard';
import useCompactSectionLayout from '../../components/useCompactSectionLayout';

const AvailableCoursesPage = () => {
    const compact = useCompactSectionLayout();
    const [sections, setSections] = useState([]);
    const [enrollments, setEnrollments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const fetchData = async () => {
        try {
            const [sectionsRes, enrollmentsRes] = await Promise.all([
                studentAPI.getAvailableSections(),
                studentAPI.getEnrollments()
            ]);
            setSections(sectionsRes.data.data || []);
            setEnrollments(enrollmentsRes.data.data || []);
        } catch (err) {
            setError('Failed to fetch available sections');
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

    const filteredSections = sections.filter(section => 
        section.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        section.courseTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        section.instructorName.toLowerCase().includes(searchQuery.toLowerCase())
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
                <Form.Control
                    type="text"
                    placeholder="Search courses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="student-course-search shadow-sm"
                />
            </div>

            {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="shadow-sm border-0">{error}</Alert>}
            {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="shadow-sm border-0">{success}</Alert>}

            {compact ? <ul className="student-section-grid list-unstyled">
                {filteredSections.map(section => (
                    <StudentSectionCard
                        key={section.id}
                        heading={<><span className="text-primary">{section.courseCode}</span> {section.courseTitle}</>}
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
                {filteredSections.length === 0 && (
                    <li className="text-muted">{searchQuery ? 'No courses match your search.' : 'No available sections found.'}</li>
                )}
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
                                        <div className="fw-bold text-primary">{section.courseCode}</div>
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
                            {filteredSections.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="text-center py-4 text-muted">
                                        {searchQuery ? 'No courses match your search.' : 'No available sections found.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </Table>
                </div>
            </Card>}
        </Container>
    );
};

export default AvailableCoursesPage;
