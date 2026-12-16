import React, { useCallback, useEffect, useState } from 'react';
import { Container, Card, Table, Button, Modal, Form, Alert, Badge } from 'react-bootstrap';
import { announcementsAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';

export const AUDIENCE_LABELS = { ALL: 'Everyone', STUDENT: 'Students', INSTRUCTOR: 'Instructors' };
const EMPTY = { title: '', message: '', audience: 'ALL', endsAt: '' };

export const formatDateTime = (value) => (value
    ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : '');

/** Admin CRUD for announcements shown on the student and instructor dashboards. */
const AnnouncementsPage = () => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(null); // null = closed, {} = new, {id,...} = edit
    const [form, setForm] = useState(EMPTY);
    const [error, setError] = useState('');
    const [message, setMessage] = useState(null);
    const [saving, setSaving] = useState(false);

    const load = useCallback(() => announcementsAPI.getAll()
        .then((res) => setItems(res.data.data || []))
        .catch(() => setMessage({ variant: 'danger', text: 'Could not load announcements.' }))
        .finally(() => setLoading(false)), []);

    useEffect(() => { load(); }, [load]);

    const open = (item) => {
        setError('');
        setEditing(item || {});
        setForm(item ? { title: item.title, message: item.message, audience: item.audience,
            endsAt: item.endsAt ? item.endsAt.slice(0, 16) : '' } : EMPTY);
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        const body = { title: form.title.trim(), message: form.message.trim(), audience: form.audience,
            endsAt: form.endsAt ? `${form.endsAt}:00` : null };
        try {
            const res = editing.id ? await announcementsAPI.update(editing.id, body) : await announcementsAPI.create(body);
            setMessage({ variant: 'success', text: res.data.message });
            setEditing(null);
            load();
        } catch (err) {
            setError(err.response?.data?.message || 'Could not save the announcement.');
        } finally {
            setSaving(false);
        }
    };

    const remove = async (item) => {
        if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
        try {
            const res = await announcementsAPI.delete(item.id);
            setMessage({ variant: 'success', text: res.data.message });
            load();
        } catch (err) {
            setMessage({ variant: 'danger', text: err.response?.data?.message || 'Could not delete it.' });
        }
    };

    if (loading) return <LoadingSpinner />;
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    return (
        <Container className="page-container">
            <div className="page-heading d-flex flex-wrap justify-content-between align-items-start gap-3">
                <div>
                    <h2 className="fw-bold mb-1">Announcements</h2>
                    <p className="text-muted mb-0">Post news to students, instructors or everyone. New posts also send a notification.</p>
                </div>
                <Button onClick={() => open(null)}>+ New announcement</Button>
            </div>
            {message && <Alert variant={message.variant} dismissible onClose={() => setMessage(null)}>{message.text}</Alert>}
            <Card>
                <Card.Body className="p-0">
                    {items.length === 0 ? (
                        <p className="text-muted text-center py-5 mb-0">No announcements yet.</p>
                    ) : (
                        <Table responsive hover className="mb-0 align-middle">
                            <thead>
                                <tr><th>Title</th><th>Audience</th><th>Ends</th><th className="text-end">Actions</th></tr>
                            </thead>
                            <tbody>
                                {items.map((a) => (
                                    <tr key={a.id}>
                                        <td>
                                            <div className="fw-semibold">{a.title}</div>
                                            <div className="text-muted small text-truncate" style={{ maxWidth: 420 }}>{a.message}</div>
                                        </td>
                                        <td><Badge bg="light" text="dark">{AUDIENCE_LABELS[a.audience] || a.audience}</Badge></td>
                                        <td className="small">{a.endsAt ? formatDateTime(a.endsAt) : <span className="text-muted">No end date</span>}</td>
                                        <td className="text-end text-nowrap">
                                            <Button size="sm" variant="outline-primary" className="me-2" onClick={() => open(a)}
                                                aria-label={`Edit ${a.title}`}>Edit</Button>
                                            <Button size="sm" variant="outline-danger" onClick={() => remove(a)}
                                                aria-label={`Delete ${a.title}`}>Delete</Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <Modal show={editing !== null} onHide={() => setEditing(null)} centered>
                <Form onSubmit={save}>
                    <Modal.Header closeButton>
                        <Modal.Title>{editing?.id ? 'Edit announcement' : 'New announcement'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger">{error}</Alert>}
                        <Form.Group className="mb-3" controlId="ann-title">
                            <Form.Label>Title</Form.Label>
                            <Form.Control value={form.title} onChange={set('title')} maxLength={150} required />
                        </Form.Group>
                        <Form.Group className="mb-3" controlId="ann-message">
                            <Form.Label>Message</Form.Label>
                            <Form.Control as="textarea" rows={4} value={form.message} onChange={set('message')} maxLength={2000} required />
                        </Form.Group>
                        <Form.Group className="mb-3" controlId="ann-audience">
                            <Form.Label>Audience</Form.Label>
                            <Form.Select value={form.audience} onChange={set('audience')}>
                                {Object.entries(AUDIENCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </Form.Select>
                        </Form.Group>
                        <Form.Group controlId="ann-ends">
                            <Form.Label>Ends (optional)</Form.Label>
                            <Form.Control type="datetime-local" value={form.endsAt} onChange={set('endsAt')} />
                            <Form.Text muted>After this time it stops showing on dashboards.</Form.Text>
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="light" onClick={() => setEditing(null)}>Cancel</Button>
                        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing?.id ? 'Save' : 'Publish'}</Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </Container>
    );
};

export default AnnouncementsPage;
