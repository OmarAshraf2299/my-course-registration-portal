import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Row, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { billingAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import CheckoutModal from '../../components/CheckoutModal';
import { formatMoney } from '../../components/cardUtils';
import { formatDateTime } from '../admin/AnnouncementsPage';

export const freeLecturesText = (n) => `${n} free ${n === 1 ? 'lecture' : 'lectures'} left`;

/** A student's tuition: balance, statement per course, demo checkout and payment history. */
const MyPaymentsPage = () => {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [showCheckout, setShowCheckout] = useState(false);

    const load = useCallback(() => billingAPI.statement()
        .then((res) => { setData(res.data.data); setError(''); })
        .catch((err) => setError(err.response?.data?.message || 'Could not load your payments.')), []);

    useEffect(() => { load(); }, [load]);

    if (error && !data) return <Container className="page-container"><Alert variant="danger">{error}</Alert></Container>;
    if (!data) return <LoadingSpinner />;

    const balance = Number(data.balance || 0);
    const credit = Number(data.credit || 0);
    const active = (data.charges || []).filter((c) => c.status === 'ACTIVE');
    const closedCount = active.filter((c) => c.access === 'CLOSED').length;
    const unpaidCount = active.filter((c) => c.paymentState === 'UNPAID').length;

    return (
        <Container className="page-container">
            <div className="page-heading">
                <h2 className="fw-bold mb-1">My Payments</h2>
                <p className="text-muted mb-0">
                    Tuition is {formatMoney(data.ratePerCreditHour, data.currency)} per credit hour. Each new course
                    gives you 2 free lectures to pay before it closes.
                </p>
            </div>

            {closedCount > 0 && (
                <Alert variant="danger">
                    🔒 {closedCount === 1 ? 'One course is' : `${closedCount} courses are`} closed until you pay.
                    Paying reopens {closedCount === 1 ? 'it' : 'them'} straight away.
                </Alert>
            )}

            <Row className="g-3 mb-4">
                <Col md={7}>
                    <Card className={`balance-card h-100 ${balance > 0 ? 'due' : 'clear'}`}>
                        <Card.Body className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                            <div>
                                <div className="balance-label">{balance > 0 ? 'Balance due' : 'Balance'}</div>
                                <div className="balance-amount">{formatMoney(Math.max(balance, 0), data.currency)}</div>
                                {credit > 0 && <div className="balance-credit">Credit: {formatMoney(credit, data.currency)}</div>}
                                {balance <= 0 && credit <= 0 && <div className="text-muted small">You're all paid up.</div>}
                            </div>
                            <Button size="lg" disabled={balance <= 0} onClick={() => setShowCheckout(true)}>Pay balance</Button>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={5}>
                    <Card className="h-100">
                        <Card.Body>
                            <div className="balance-label">Courses this term</div>
                            <div className="d-flex gap-4 mt-2">
                                <div><div className="fs-3 fw-bold">{active.length}</div><div className="text-muted small">Charged</div></div>
                                <div><div className="fs-3 fw-bold">{unpaidCount}</div><div className="text-muted small">Unpaid</div></div>
                                <div><div className="fs-3 fw-bold">{closedCount}</div><div className="text-muted small">Closed</div></div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Card className="mb-4">
                <Card.Body>
                    <h5 className="fw-semibold mb-3">Statement</h5>
                    {(data.charges || []).length === 0 ? <p className="text-muted mb-0">No charges yet. Enroll in a course to see it here.</p> : (
                        <Table responsive className="mb-0 align-middle" aria-label="Statement">
                            <thead><tr><th>Course</th><th className="text-end">Hours</th><th className="text-end">Rate</th>
                                <th className="text-end">Amount</th><th>Status</th><th>Free lectures</th><th>Access</th></tr></thead>
                            <tbody>
                                {data.charges.map((c) => {
                                    const voided = c.status !== 'ACTIVE';
                                    return (
                                        <tr key={c.id} className={voided ? 'charge-void' : ''}>
                                            <td><span className="fw-semibold">{c.courseCode}</span>
                                                <div className="text-muted small">{c.courseTitle}</div></td>
                                            <td className="text-end">{c.creditHours}</td>
                                            <td className="text-end text-nowrap">{formatMoney(c.ratePerCreditHour)}</td>
                                            <td className="text-end text-nowrap">{formatMoney(c.amount, c.currency)}</td>
                                            <td>{voided ? <Badge bg="secondary">Dropped</Badge>
                                                : c.paymentState === 'PAID' ? <Badge bg="success">Paid</Badge>
                                                    : <Badge bg="warning" text="dark">Unpaid</Badge>}</td>
                                            <td className="small text-nowrap">{voided || c.paymentState === 'PAID' ? '—' : freeLecturesText(c.freeLecturesRemaining)}</td>
                                            <td>{voided ? '—' : c.access === 'CLOSED'
                                                ? <Badge bg="danger">🔒 Closed</Badge> : <span className="text-success small">Open</span>}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <Card>
                <Card.Body>
                    <h5 className="fw-semibold mb-3">Payment history</h5>
                    {(data.payments || []).length === 0 ? <p className="text-muted mb-0">No payments yet.</p> : (
                        <Table responsive className="mb-0 align-middle" aria-label="Payment history">
                            <thead><tr><th>Date</th><th className="text-end">Amount</th><th>Card</th><th>Result</th><th>Receipt</th></tr></thead>
                            <tbody>
                                {data.payments.map((p) => (
                                    <tr key={p.id}>
                                        <td className="small text-nowrap">{formatDateTime(p.createdAt)}</td>
                                        <td className="text-end text-nowrap">{formatMoney(p.amount, p.currency)}</td>
                                        <td className="small text-nowrap">{p.cardBrand} •••• {p.cardLast4}</td>
                                        <td>{p.status === 'SUCCEEDED' ? <Badge bg="success">Paid</Badge>
                                            : <span className="text-danger small">Declined: {p.declineReason}</span>}</td>
                                        <td>{p.receiptNumber
                                            ? <Link to={`/student/payments/receipts/${p.receiptNumber}`}>{p.receiptNumber}</Link> : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <CheckoutModal show={showCheckout} amount={balance} currency={data.currency}
                onHide={() => setShowCheckout(false)} onPaid={load} />
        </Container>
    );
};

export default MyPaymentsPage;
