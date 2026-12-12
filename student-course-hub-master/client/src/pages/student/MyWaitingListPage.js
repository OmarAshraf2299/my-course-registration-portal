import React, { useEffect, useState } from 'react';
import { Container, Table, Button, Alert, Badge, Card } from 'react-bootstrap';
import { studentAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import StudentSectionCard from '../../components/StudentSectionCard';
import useCompactSectionLayout from '../../components/useCompactSectionLayout';

// M5 / MR-07 (WL-05): a student's own waiting-list places and what happened to them.
export const STATUS_LABELS = {
    WAITING: { bg: 'warning', text: 'dark', label: 'Waiting' },
    PROMOTED: { bg: 'success', label: 'Enrolled from waiting list' },
    CANCELLED: { bg: 'secondary', label: 'Left / closed' },
    SKIPPED: { bg: 'danger', label: 'Skipped' }
};

const formatDate = value => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

const MyWaitingListPage = () => {
    const compact = useCompactSectionLayout();
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [busyId, setBusyId] = useState(null);

    const fetchEntries = async () => {
        try {
            const response = await studentAPI.getWaitlist();
            setEntries(response.data.data || []);
            setError('');
        } catch (err) {
            setError('Could not load your waiting list. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEntries();
    }, []);

    const leave = async entry => {
        setBusyId(entry.id);
        setSuccess('');
        try {
            const response = await studentAPI.leaveWaitlist(entry.id);
            setSuccess(response?.data?.message || 'You left the waiting list.');
            await fetchEntries();
        } catch (err) {
            setError(err.response?.data?.message || 'Could not leave the waiting list');
        } finally {
            setBusyId(null);
        }
    };

    const active = entries.filter(entry => entry.status === 'WAITING');
    const history = entries.filter(entry => entry.status !== 'WAITING');

    const renderStatus = entry => {
        const style = STATUS_LABELS[entry.status] || { bg: 'secondary', label: entry.status };
        return (
            <>
                <Badge bg={style.bg} text={style.text}>
                    {entry.status === 'WAITING' ? `Waiting - position ${entry.position} of ${entry.waitingCount}` : style.label}
                </Badge>
                {entry.statusNote && <div className="small text-muted mt-1">{entry.statusNote}</div>}
            </>
        );
    };
    const renderLeave = entry => entry.status === 'WAITING' && (
        <Button variant="outline-danger" size="sm" disabled={busyId === entry.id}
            aria-label={`Leave the waiting list for ${entry.courseCode}`} onClick={() => leave(entry)}>
            Leave
        </Button>
    );
    const course = entry => `${entry.courseCode} - ${entry.courseTitle}`;

    const renderList = (list, emptyText) => compact ? (
        <ul className="student-section-grid list-unstyled">
            {list.map(entry => (
                <StudentSectionCard
                    key={entry.id}
                    heading={course(entry)}
                    fields={[
                        ['Instructor', entry.instructorName || 'TBD'],
                        ['Semester', entry.semester || 'TBD'],
                        ['Schedule', entry.schedule || 'TBD'],
                        ['Joined', formatDate(entry.joinedAt)],
                        ['Status', renderStatus(entry)]
                    ]}
                    action={renderLeave(entry)}
                />
            ))}
            {list.length === 0 && <li className="text-muted">{emptyText}</li>}
        </ul>
    ) : (
        <Table striped bordered hover responsive className="student-waitlist-table">
            <thead>
                <tr>
                    <th>Course</th>
                    <th>Instructor</th>
                    <th>Semester</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                {list.map(entry => (
                    <tr key={entry.id}>
                        <td>{course(entry)}</td>
                        <td>{entry.instructorName}</td>
                        <td>{entry.semester}</td>
                        <td>{formatDate(entry.joinedAt)}</td>
                        <td>{renderStatus(entry)}</td>
                        <td>{renderLeave(entry)}</td>
                    </tr>
                ))}
                {list.length === 0 && (
                    <tr><td colSpan="6" className="text-center text-muted">{emptyText}</td></tr>
                )}
            </tbody>
        </Table>
    );

    if (loading) return <LoadingSpinner />;

    return (
        <Container className="student-section-page">
            <h2 className="mb-2">My Waiting List</h2>
            <p className="text-muted">
                When a seat opens in a full section, the first eligible student in line is enrolled automatically.
                Your position updates as students ahead of you are enrolled or leave.
            </p>
            {error && <Alert variant="danger">{error} <Button variant="outline-danger" size="sm" onClick={fetchEntries}>Try again</Button></Alert>}
            {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}

            <Card className="mb-4 border-0 shadow-sm"><Card.Body>
                <h3 className="h5">Currently waiting</h3>
                {renderList(active, 'You are not on any waiting list. Full sections on the Browse page offer "Join Waiting List".')}
            </Card.Body></Card>
            <Card className="border-0 shadow-sm"><Card.Body>
                <h3 className="h5">History</h3>
                {renderList(history, 'No earlier waiting-list activity.')}
            </Card.Body></Card>
        </Container>
    );
};

export default MyWaitingListPage;
