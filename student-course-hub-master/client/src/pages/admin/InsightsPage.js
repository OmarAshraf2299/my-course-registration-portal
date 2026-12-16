import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Table, ProgressBar, Alert, Button } from 'react-bootstrap';
import { insightsAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';

const TOTALS = [
    ['students', 'Students', '🎓'], ['instructors', 'Instructors', '👩‍🏫'], ['courses', 'Courses', '📚'],
    ['sections', 'Sections', '🗂️'], ['enrollments', 'Enrollments', '✅'], ['waiting', 'Waiting', '⏳'],
];

const fillVariant = (p) => (p >= 100 ? 'danger' : p >= 80 ? 'warning' : 'success');

const SectionTable = ({ title, caption, rows, empty, showWaiting = true }) => (
    <Card className="h-100">
        <Card.Body>
            <h5 className="fw-semibold mb-1">{title}</h5>
            <p className="text-muted small mb-3">{caption}</p>
            {rows.length === 0 ? <p className="text-muted mb-0">{empty}</p> : (
                <Table responsive size="sm" className="mb-0 align-middle" aria-label={title}>
                    <thead><tr><th>Course</th><th>Semester</th><th className="text-end">Seats</th>
                        {showWaiting && <th className="text-end">Waiting</th>}</tr></thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.sectionId}>
                                <td><span className="fw-semibold">{r.courseCode}</span>
                                    <div className="text-muted small">{r.courseTitle}</div></td>
                                <td className="small">{r.semester}</td>
                                <td className="text-end text-nowrap">{r.enrolled} / {r.capacity}</td>
                                {showWaiting && <td className="text-end">{r.waiting}</td>}
                            </tr>
                        ))}
                    </tbody>
                </Table>
            )}
        </Card.Body>
    </Card>
);

/** Admin view of demand: full sections, waiting lists and how full each course is. */
/** The course-fill table shows this many courses (fullest first) until the admin asks for all. */
const FILL_TOP = 10;

const InsightsPage = () => {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [showAllFill, setShowAllFill] = useState(false);

    useEffect(() => {
        insightsAPI.get().then((res) => setData(res.data.data))
            .catch((err) => setError(err.response?.data?.message || 'Could not load insights.'));
    }, []);

    if (error) return <Container className="page-container"><Alert variant="danger">{error}</Alert></Container>;
    if (!data) return <LoadingSpinner />;

    return (
        <Container className="page-container">
            <div className="page-heading">
                <h2 className="fw-bold mb-1">Insights</h2>
                <p className="text-muted mb-0">Where demand is: full sections, waiting lists and course fill. Live from current data.</p>
            </div>
            <Row className="g-3 mb-4">
                {TOTALS.map(([key, label, icon]) => (
                    <Col xs={6} md={4} xl={2} key={key}>
                        <Card className="insight-stat h-100">
                            <Card.Body>
                                <span className="insight-stat-icon" aria-hidden="true">{icon}</span>
                                <div className="insight-stat-value">{data.totals?.[key] ?? 0}</div>
                                <div className="insight-stat-label">{label}</div>
                            </Card.Body>
                        </Card>
                    </Col>
                ))}
            </Row>
            <Row className="g-4">
                <Col lg={6}>
                    <SectionTable title="Full sections" caption="No seats left. Consider adding a section."
                        rows={data.fullSections || []} empty="No section is full." />
                </Col>
                <Col lg={6}>
                    <SectionTable title="Longest waiting lists" caption="The 5 sections with the most students waiting."
                        rows={data.topWaitlists || []} empty="Nobody is on a waiting list." />
                </Col>
                <Col lg={6}>
                    <Card className="h-100">
                        <Card.Body>
                            <h5 className="fw-semibold mb-1">Course fill</h5>
                            <p className="text-muted small mb-3">Seats taken across all sections of each course.</p>
                            {(data.courseFill || []).length === 0 ? <p className="text-muted mb-0">No courses with sections yet.</p> : (
                                <Table responsive size="sm" className="mb-0 align-middle" aria-label="Course fill">
                                    <thead><tr><th>Course</th><th style={{ width: '45%' }}>Fill</th><th className="text-end">Seats</th></tr></thead>
                                    <tbody>
                                        {(showAllFill ? data.courseFill : data.courseFill.slice(0, FILL_TOP)).map((c) => {
                                            const pct = Math.round(c.fillPercent);
                                            return (
                                                <tr key={c.courseId}>
                                                    <td><span className="fw-semibold">{c.courseCode}</span>
                                                        <div className="text-muted small">{c.courseTitle}</div></td>
                                                    <td>
                                                        <div className="d-flex align-items-center gap-2">
                                                            <ProgressBar now={Math.min(pct, 100)} variant={fillVariant(pct)}
                                                                className="flex-grow-1" aria-label={`${c.courseCode} fill`} />
                                                            <span className="small fw-semibold">{pct}%</span>
                                                        </div>
                                                    </td>
                                                    <td className="text-end text-nowrap">{c.enrolled} / {c.capacity}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </Table>
                            )}
                            {(data.courseFill || []).length > FILL_TOP && (
                                <Button variant="link" size="sm" className="px-0 mt-2" onClick={() => setShowAllFill((v) => !v)}>
                                    {showAllFill ? `Show top ${FILL_TOP}` : `Show all ${data.courseFill.length} courses`}
                                </Button>
                            )}
                        </Card.Body>
                    </Card>
                </Col>
                <Col lg={6}>
                    <SectionTable title="Almost full" caption="5 seats or fewer left." rows={data.nearlyFull || []}
                        empty="No section is almost full." showWaiting={false} />
                </Col>
            </Row>
        </Container>
    );
};

export default InsightsPage;
