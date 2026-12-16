import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Container, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { billingAPI } from '../../api/axiosClient';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatMoney } from '../../components/cardUtils';
import { formatDateTime } from '../admin/AnnouncementsPage';

/** Printable receipt for one successful demo payment. */
const ReceiptPage = () => {
    const { receiptNumber } = useParams();
    const [receipt, setReceipt] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        billingAPI.receipt(receiptNumber).then((res) => setReceipt(res.data.data))
            .catch((err) => setError(err.response?.status === 404 ? 'Receipt not found.'
                : err.response?.data?.message || 'Could not load the receipt.'));
    }, [receiptNumber]);

    if (error) return <Container className="page-container"><Alert variant="danger">{error}</Alert>
        <Link to="/student/payments">← Back to My Payments</Link></Container>;
    if (!receipt) return <LoadingSpinner />;
    const p = receipt.payment;

    return (
        <Container className="page-container receipt-page">
            <div className="d-flex justify-content-between align-items-center mb-3 no-print">
                <Link to="/student/payments">← Back to My Payments</Link>
                <Button variant="outline-primary" onClick={() => window.print()}>Print receipt</Button>
            </div>
            <Card className="receipt-card">
                <Card.Body>
                    <div className="d-flex justify-content-between flex-wrap gap-3 mb-4">
                        <div>
                            <div className="receipt-brand">SmartCourseHub</div>
                            <div className="text-muted small">Tuition receipt · demo payment, no real money charged</div>
                        </div>
                        <div className="text-end">
                            <div className="fw-bold">{p.receiptNumber}</div>
                            <div className="text-muted small">{formatDateTime(p.createdAt)}</div>
                        </div>
                    </div>
                    <div className="mb-4">
                        <div className="text-muted small">Billed to</div>
                        <div className="fw-semibold">{receipt.studentName}</div>
                        <div className="small">{receipt.studentEmail}</div>
                    </div>
                    <Table className="mb-3" aria-label="Receipt items">
                        <thead><tr><th>Course</th><th className="text-end">Hours</th><th className="text-end">Rate</th><th className="text-end">Amount</th></tr></thead>
                        <tbody>
                            {(receipt.charges || []).map((c) => (
                                <tr key={c.id}>
                                    <td>{c.courseCode} – {c.courseTitle}</td>
                                    <td className="text-end">{c.creditHours}</td>
                                    <td className="text-end">{formatMoney(c.ratePerCreditHour)}</td>
                                    <td className="text-end">{formatMoney(c.amount, c.currency)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                    <div className="d-flex justify-content-between align-items-center receipt-total">
                        <span>Total paid</span>
                        <span>{formatMoney(p.amount, p.currency)}</span>
                    </div>
                    <div className="text-muted small mt-2">Paid with {p.cardBrand} •••• {p.cardLast4} · {p.cardholderName}</div>
                </Card.Body>
            </Card>
        </Container>
    );
};

export default ReceiptPage;
