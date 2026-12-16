import React, { useState } from 'react';
import { Alert, Button, Form, Modal, Row, Col, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { billingAPI } from '../api/axiosClient';
import { TEST_CARDS, detectBrand, digitsOnly, expiryValid, formatCardNumber, formatExpiry, formatMoney,
    isTestCard, luhnValid } from './cardUtils';

const EMPTY = { name: '', number: '', expiry: '', cvc: '' };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Checks the form in the browser. Returns the first problem, or ''. */
export const validateCard = (card, now = new Date()) => {
    if (!card.name.trim()) return 'Enter the name on the card';
    if (!luhnValid(card.number)) return 'Card number is invalid';
    if (!isTestCard(card.number)) return 'This is a demo: please use a test card';
    if (!/^\d{2}\/\d{2}$/.test(card.expiry)) return 'Expiry date is invalid';
    const month = Number(card.expiry.slice(0, 2));
    if (month < 1 || month > 12) return 'Expiry date is invalid';
    if (!expiryValid(card.expiry, now)) return 'Card has expired';
    if (!/^\d{3,4}$/.test(card.cvc)) return 'CVC is invalid';
    return '';
};

/**
 * Demo card checkout for the full balance. No real money moves: only test cards are accepted,
 * and the server keeps just the brand and last 4 digits.
 */
const CheckoutModal = ({ show, amount, currency, onHide, onPaid, processingDelayMs = 900 }) => {
    const [card, setCard] = useState(EMPTY);
    const [stage, setStage] = useState('form'); // form | processing | success | declined
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    const reset = () => { setCard(EMPTY); setStage('form'); setError(''); setResult(null); };
    const close = () => { if (stage !== 'processing') { onHide?.(); } };
    const brand = detectBrand(card.number);
    const total = formatMoney(amount, currency);

    const submit = async (e) => {
        e.preventDefault();
        const problem = validateCard(card);
        if (problem) { setError(problem); return; }
        setError('');
        setStage('processing');
        try {
            const [res] = await Promise.all([
                billingAPI.pay({ cardholderName: card.name.trim(), cardNumber: digitsOnly(card.number),
                    expiry: card.expiry, cvc: card.cvc, expectedAmount: amount }),
                wait(processingDelayMs),
            ]);
            setResult(res.data.data);
            setStage('success');
            setCard(EMPTY);
            onPaid?.(res.data.data);
        } catch (err) {
            await wait(0);
            const message = err.response?.data?.message || 'The payment could not be completed. Please try again.';
            if (err.response?.status === 402) {
                setResult({ declineReason: message });
                setStage('declined');
            } else {
                setError(message);
                setStage('form');
            }
        }
    };

    const set = (key, format) => (e) => setCard((c) => ({ ...c, [key]: format ? format(e.target.value) : e.target.value }));

    return (
        <Modal show={show} onHide={close} onExited={reset} centered backdrop={stage === 'processing' ? 'static' : true}
            className="checkout-modal" aria-labelledby="checkout-title">
            <Modal.Header closeButton={stage !== 'processing'}>
                <Modal.Title id="checkout-title">Pay your balance</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Alert variant="info" className="demo-banner py-2">
                    <span aria-hidden="true">🧪 </span>Demo payment: no real money is charged. Use a test card.
                </Alert>

                {stage === 'processing' && (
                    <div className="checkout-state" role="status">
                        <Spinner animation="border" className="mb-3" />
                        <div className="fw-semibold">Processing…</div>
                        <div className="text-muted small">Contacting the demo card network. Don't close this window.</div>
                    </div>
                )}

                {stage === 'success' && result && (
                    <div className="checkout-state" role="status">
                        <div className="checkout-icon success" aria-hidden="true">✓</div>
                        <h5 className="fw-bold">Payment successful</h5>
                        <p className="mb-1">{formatMoney(result.amount, result.currency)} paid with {result.cardBrand} •••• {result.cardLast4}</p>
                        <p className="text-muted small mb-3">Receipt number <strong className="text-dark">{result.receiptNumber}</strong></p>
                        <div className="d-flex gap-2 justify-content-center">
                            <Link to={`/student/payments/receipts/${result.receiptNumber}`} className="btn btn-outline-primary">View receipt</Link>
                            <Button onClick={close}>Done</Button>
                        </div>
                    </div>
                )}

                {stage === 'declined' && result && (
                    <div className="checkout-state" role="alert">
                        <div className="checkout-icon declined" aria-hidden="true">✕</div>
                        <h5 className="fw-bold">Payment declined</h5>
                        <p className="mb-3">{result.declineReason}</p>
                        <div className="d-flex gap-2 justify-content-center">
                            <Button variant="light" onClick={close}>Cancel</Button>
                            <Button onClick={() => { setStage('form'); setResult(null); }}>Try again</Button>
                        </div>
                    </div>
                )}

                {stage === 'form' && (
                    <Form onSubmit={submit} noValidate>
                        <div className={`card-preview ${brand ? `brand-${brand.toLowerCase()}` : ''}`} aria-hidden="true">
                            <div className="card-preview-top"><span className="card-chip" /><span className="card-brand">{brand || 'CARD'}</span></div>
                            <div className="card-preview-number">{formatCardNumber(card.number) || '•••• •••• •••• ••••'}</div>
                            <div className="card-preview-bottom">
                                <span>{card.name.trim().toUpperCase() || 'NAME ON CARD'}</span>
                                <span>{card.expiry || 'MM/YY'}</span>
                            </div>
                        </div>
                        {error && <Alert variant="danger" className="py-2">{error}</Alert>}
                        <Form.Group className="mb-3" controlId="pay-name">
                            <Form.Label>Name on card</Form.Label>
                            <Form.Control value={card.name} onChange={set('name')} autoComplete="off" maxLength={100} />
                        </Form.Group>
                        <Form.Group className="mb-3" controlId="pay-number">
                            <Form.Label>Card number</Form.Label>
                            <Form.Control value={card.number} onChange={set('number', formatCardNumber)} inputMode="numeric"
                                autoComplete="off" placeholder="4242 4242 4242 4242" />
                        </Form.Group>
                        <Row>
                            <Col xs={6}>
                                <Form.Group className="mb-3" controlId="pay-expiry">
                                    <Form.Label>Expiry (MM/YY)</Form.Label>
                                    <Form.Control value={card.expiry} onChange={set('expiry', formatExpiry)} inputMode="numeric"
                                        autoComplete="off" placeholder="12/30" />
                                </Form.Group>
                            </Col>
                            <Col xs={6}>
                                <Form.Group className="mb-3" controlId="pay-cvc">
                                    <Form.Label>CVC</Form.Label>
                                    <Form.Control value={card.cvc} onChange={set('cvc', (v) => digitsOnly(v).slice(0, 4))}
                                        inputMode="numeric" autoComplete="off" placeholder="123" />
                                </Form.Group>
                            </Col>
                        </Row>
                        <details className="test-cards small mb-3">
                            <summary>Test cards</summary>
                            <ul className="mb-0 mt-2">
                                {TEST_CARDS.map((c) => <li key={c.number}><code>{c.number}</code> — {c.result}</li>)}
                                <li>Any future expiry date and any 3-digit CVC.</li>
                            </ul>
                        </details>
                        <Button type="submit" className="w-100" size="lg">Pay {total}</Button>
                        <p className="text-muted small text-center mt-2 mb-0">🔒 Only the card brand and last 4 digits are saved.</p>
                    </Form>
                )}
            </Modal.Body>
        </Modal>
    );
};

export default CheckoutModal;
