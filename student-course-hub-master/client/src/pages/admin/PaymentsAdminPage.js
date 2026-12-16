import React, { Fragment, useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Form, Modal, Row, Table } from 'react-bootstrap';
import { adminBillingAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatMoney } from '../../components/cardUtils';
import { formatDateTime } from './AnnouncementsPage';

const courseState = (c) => {
    if (c.access === 'CLOSED') return <Badge bg="danger">🔒 Closed</Badge>;
    if (c.paymentState === 'PAID') return <Badge bg="success">Paid</Badge>;
    return <Badge bg="warning" text="dark">Unpaid · {c.freeLecturesRemaining} left</Badge>;
};

/** Admin billing: rate and currency, totals, balances per student and recent demo payments. */
const PaymentsAdminPage = () => {
    const [data, setData] = useState(null);
    const [form, setForm] = useState({ rate: '', currency: '' });
    const [message, setMessage] = useState(null);
    const [expanded, setExpanded] = useState(() => new Set());
    const [saving, setSaving] = useState(false);
    const [receipt, setReceipt] = useState(null);

    const apply = (d) => { setData(d); setForm({ rate: String(d.ratePerCreditHour), currency: d.currency }); };
    const load = useCallback(() => adminBillingAPI.overview().then((res) => apply(res.data.data))
        .catch((err) => setMessage({ variant: 'danger', text: err.response?.data?.message || 'Could not load billing.' })), []);
    useEffect(() => { load(); }, [load]);

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage(null);
        try {
            const res = await adminBillingAPI.updateSettings({ ratePerCreditHour: Number(form.rate),
                currency: form.currency.trim().toUpperCase() });
            apply(res.data.data);
            setMessage({ variant: 'success', text: res.data.message || 'Saved' });
        } catch (err) {
            setMessage({ variant: 'danger', text: err.response?.data?.message || 'Could not save the settings.' });
        } finally {
            setSaving(false);
        }
    };

    const toggle = (id) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

    if (!data) return message ? <Container className="page-container"><Alert variant={message.variant}>{message.text}</Alert></Container> : <LoadingSpinner />;
    const nameOf = (id) => data.students.find((s) => s.studentId === id)?.name || `Student #${id}`;

    return (
        <Container className="page-container">
            <div className="page-heading">
                <h2 className="fw-bold mb-1">Payments</h2>
                <p className="text-muted mb-0">Tuition is charged per credit hour. Payments here are demo payments: no real money moves.</p>
            </div>
            {message && <Alert variant={message.variant} dismissible onClose={() => setMessage(null)}>{message.text}</Alert>}

            <Row className="g-3 mb-4">
                <Col md={4}>
                    <Card className="h-100 balance-card clear"><Card.Body>
                        <div className="balance-label">Collected</div>
                        <div className="balance-amount">{formatMoney(data.collected, data.currency)}</div>
                    </Card.Body></Card>
                </Col>
                <Col md={4}>
                    <Card className="h-100 balance-card due"><Card.Body>
                        <div className="balance-label">Outstanding</div>
                        <div className="balance-amount">{formatMoney(data.outstanding, data.currency)}</div>
                    </Card.Body></Card>
                </Col>
                <Col md={4}>
                    <Card className="h-100"><Card.Body>
                        <Form onSubmit={save}>
                            <div className="balance-label mb-2">Settings</div>
                            <Row className="g-2">
                                <Col xs={7}>
                                    <Form.Group controlId="billing-rate">
                                        <Form.Label className="small">Rate per credit hour</Form.Label>
                                        <Form.Control type="number" min="0.01" step="0.01" value={form.rate}
                                            onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))} />
                                    </Form.Group>
                                </Col>
                                <Col xs={5}>
                                    <Form.Group controlId="billing-currency">
                                        <Form.Label className="small">Currency</Form.Label>
                                        <Form.Control value={form.currency} maxLength={3} disabled={data.currencyLocked}
                                            onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))} />
                                    </Form.Group>
                                </Col>
                            </Row>
                            {data.currencyLocked && <Form.Text muted className="d-block mt-1">
                                The currency is locked because charges already exist. A new rate applies to new enrollments only.
                            </Form.Text>}
                            <Button type="submit" size="sm" className="mt-2" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
                        </Form>
                    </Card.Body></Card>
                </Col>
            </Row>

            <Card className="mb-4">
                <Card.Body>
                    <h5 className="fw-semibold mb-3">Students</h5>
                    {data.students.length === 0 ? <p className="text-muted mb-0">No charges yet.</p> : (
                        <Table responsive className="mb-0 align-middle" aria-label="Students">
                            <thead><tr><th>Student</th><th className="text-end">Hours</th><th className="text-end">Charged</th>
                                <th className="text-end">Paid</th><th className="text-end">Balance</th><th /></tr></thead>
                            <tbody>
                                {data.students.map((s) => {
                                    const open = expanded.has(s.studentId);
                                    return (
                                        <Fragment key={s.studentId}>
                                            <tr>
                                                <td><div className="fw-semibold">{s.name}</div><div className="text-muted small">{s.email}</div></td>
                                                <td className="text-end">{s.creditHours}</td>
                                                <td className="text-end text-nowrap">{formatMoney(s.charged)}</td>
                                                <td className="text-end text-nowrap">{formatMoney(s.paid)}</td>
                                                <td className={`text-end text-nowrap fw-semibold ${Number(s.balance) > 0 ? 'text-danger' : 'text-success'}`}>
                                                    {formatMoney(s.balance)}</td>
                                                <td className="text-end">
                                                    <Button size="sm" variant="link" aria-expanded={open}
                                                        aria-label={`${open ? 'Hide' : 'Show'} courses for ${s.name}`} onClick={() => toggle(s.studentId)}>
                                                        {open ? 'Hide' : 'Courses'}
                                                    </Button>
                                                </td>
                                            </tr>
                                            {open && (
                                                <tr className="student-courses-row">
                                                    <td colSpan={6}>
                                                        <div className="d-flex flex-wrap gap-3">
                                                            {s.courses.length === 0 ? <span className="text-muted small">No active courses.</span>
                                                                : s.courses.map((c) => (
                                                                    <span key={c.courseCode} className="payment-badges">
                                                                        <strong className="small">{c.courseCode}</strong>{courseState(c)}
                                                                    </span>
                                                                ))}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <Card>
                <Card.Body>
                    <h5 className="fw-semibold mb-3">Recent payments</h5>
                    {data.recentPayments.length === 0 ? <p className="text-muted mb-0">No payments yet.</p> : (
                        <Table responsive className="mb-0 align-middle" aria-label="Recent payments">
                            <thead><tr><th>Date</th><th>Student</th><th className="text-end">Amount</th><th>Card</th><th>Result</th><th>Receipt</th></tr></thead>
                            <tbody>
                                {data.recentPayments.map((p) => (
                                    <tr key={p.id}>
                                        <td className="small text-nowrap">{formatDateTime(p.createdAt)}</td>
                                        <td>{nameOf(p.studentId)}</td>
                                        <td className="text-end text-nowrap">{formatMoney(p.amount, p.currency)}</td>
                                        <td className="small text-nowrap">{p.cardBrand} •••• {p.cardLast4}</td>
                                        <td>{p.status === 'SUCCEEDED' ? <Badge bg="success">Paid</Badge>
                                            : <span className="text-danger small">Declined: {p.declineReason}</span>}</td>
                                        <td>{p.receiptNumber
                                            ? <Button variant="link" size="sm" className="p-0" onClick={() => setReceipt(p)}>{p.receiptNumber}</Button>
                                            : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <Modal show={!!receipt} onHide={() => setReceipt(null)} centered>
                <Modal.Header closeButton><Modal.Title>Receipt {receipt?.receiptNumber}</Modal.Title></Modal.Header>
                {receipt && (
                    <Modal.Body>
                        <dl className="row mb-0">
                            <dt className="col-5">Student</dt><dd className="col-7">{nameOf(receipt.studentId)}</dd>
                            <dt className="col-5">Date</dt><dd className="col-7">{formatDateTime(receipt.createdAt)}</dd>
                            <dt className="col-5">Amount</dt><dd className="col-7">{formatMoney(receipt.amount, receipt.currency)}</dd>
                            <dt className="col-5">Card</dt><dd className="col-7">{receipt.cardBrand} •••• {receipt.cardLast4}</dd>
                            <dt className="col-5">Name on card</dt><dd className="col-7">{receipt.cardholderName}</dd>
                        </dl>
                    </Modal.Body>
                )}
            </Modal>
        </Container>
    );
};

export default PaymentsAdminPage;
