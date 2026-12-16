import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import { contentAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import { DEFAULT_CONTENT, splitStat } from '../../hooks/useSiteContent';

const FIELDS = [
    { group: 'Sign-in page', items: [
        { key: 'login.heading', label: 'Sign-in heading' },
        { key: 'login.subtitle', label: 'Sign-in subtitle', long: true },
        { key: 'login.feature1', label: 'Sign-in feature 1' },
        { key: 'login.feature2', label: 'Sign-in feature 2' },
        { key: 'login.feature3', label: 'Sign-in feature 3' },
    ] },
    { group: 'Create-account page', items: [
        { key: 'register.heading', label: 'Sign-up heading' },
        { key: 'register.subtitle', label: 'Sign-up subtitle', long: true },
        { key: 'register.feature1', label: 'Sign-up stat 1', hint: 'Number first, then the label: "10K+ Students"' },
        { key: 'register.feature2', label: 'Sign-up stat 2' },
        { key: 'register.feature3', label: 'Sign-up stat 3' },
    ] },
];

/** Admin page for the welcome text on the sign-in and create-account pages, with a live preview. */
const SiteContentPage = () => {
    const [values, setValues] = useState(DEFAULT_CONTENT);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        contentAPI.get()
            .then((res) => setValues({ ...DEFAULT_CONTENT, ...(res.data.data || {}) }))
            .catch(() => setMessage({ variant: 'danger', text: 'Could not load the site content.' }))
            .finally(() => setLoading(false));
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage(null);
        try {
            const res = await contentAPI.update(values);
            if (res.data.data) setValues({ ...DEFAULT_CONTENT, ...res.data.data });
            setMessage({ variant: 'success', text: res.data.message || 'Saved' });
        } catch (err) {
            setMessage({ variant: 'danger', text: err.response?.data?.message || 'Could not save the changes.' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingSpinner />;
    const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

    return (
        <Container className="page-container">
            <div className="page-heading">
                <h2 className="fw-bold mb-1">Site Content</h2>
                <p className="text-muted mb-0">Edit the welcome text people see before they sign in. Changes show up straight away.</p>
            </div>
            {message && <Alert variant={message.variant} dismissible onClose={() => setMessage(null)}>{message.text}</Alert>}
            <Row className="g-4">
                <Col lg={6}>
                    <Form onSubmit={handleSave}>
                        {FIELDS.map(({ group, items }) => (
                            <Card className="mb-4" key={group}>
                                <Card.Body>
                                    <h5 className="fw-semibold mb-3">{group}</h5>
                                    {items.map((f) => (
                                        <Form.Group className="mb-3" controlId={`content-${f.key}`} key={f.key}>
                                            <Form.Label>{f.label}</Form.Label>
                                            <Form.Control as={f.long ? 'textarea' : 'input'} rows={f.long ? 2 : undefined}
                                                value={values[f.key] || ''} maxLength={2000} required onChange={set(f.key)} />
                                            {f.hint && <Form.Text muted>{f.hint}</Form.Text>}
                                        </Form.Group>
                                    ))}
                                </Card.Body>
                            </Card>
                        ))}
                        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
                    </Form>
                </Col>
                <Col lg={6}>
                    <div className="content-preview sticky-lg-top">
                        <p className="text-muted small fw-semibold text-uppercase mb-2">Live preview</p>
                        <div className="auth-branding" data-testid="login-preview">
                            <div className="auth-branding-content">
                                <div className="auth-branding-text">
                                    <h1>{values['login.heading']}</h1>
                                    <p>{values['login.subtitle']}</p>
                                </div>
                                <div className="auth-features">
                                    {['login.feature1', 'login.feature2', 'login.feature3'].map((k) => (
                                        <div className="auth-feature" key={k}><span>{values[k]}</span></div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="auth-branding auth-branding-register mt-3" data-testid="register-preview">
                            <div className="auth-branding-content">
                                <div className="auth-branding-text">
                                    <h1>{values['register.heading']}</h1>
                                    <p>{values['register.subtitle']}</p>
                                </div>
                                <div className="auth-stats">
                                    {['register.feature1', 'register.feature2', 'register.feature3'].map((k) => {
                                        const stat = splitStat(values[k]);
                                        return (
                                            <div className="auth-stat" key={k}>
                                                <div className="auth-stat-number">{stat.value}</div>
                                                <div className="auth-stat-label">{stat.label}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </Col>
            </Row>
        </Container>
    );
};

export default SiteContentPage;
