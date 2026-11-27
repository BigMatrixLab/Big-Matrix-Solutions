import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import Seo from '../components/Seo';
import { STORE_ITEMS, findItem, formatPrice, maskEmail, recallOrder } from '../utils/store';

/**
 * /checkout/complete?tran_id=…&order_id=… is where the payment hub sends the
 * customer back after SSLCOMMERZ. The query values are not proof of payment, so
 * the page asks /api/store/order, which asks the hub.
 *
 * Pre-rendered in the "checking" state; everything that depends on the URL or
 * on sessionStorage runs in the effect, so hydration matches the HTML.
 */

const POLL_MS = 3000;
const MAX_POLLS = 10; // ~30 s of PENDING before the "still confirming" message
const MAX_ERRORS = 3;

const VIEWS = {
    checking: {
        icon: 'bi-hourglass-split',
        tone: 'wait',
        title: 'Checking your payment…',
        text: 'This usually takes a few seconds. Please keep this page open.',
    },
    PAID: {
        icon: 'bi-check-circle-fill',
        tone: 'ok',
        title: 'Payment received. Thank you!',
    },
    HOLD: {
        icon: 'bi-shield-exclamation',
        tone: 'wait',
        title: 'Payment received, under review',
        text: 'SSLCOMMERZ is verifying this payment. We will email you once it is confirmed, and send your PDF then.',
    },
    slow: {
        icon: 'bi-hourglass-split',
        tone: 'wait',
        title: 'Still confirming your payment',
        text: 'The bank has not confirmed the payment yet. If money has left your account, we will email you as soon as it is confirmed. You can also refresh this page in a minute.',
    },
    FAILED: {
        icon: 'bi-x-circle-fill',
        tone: 'bad',
        title: 'Payment failed',
        text: 'The payment did not go through and no money was taken. You can try again.',
    },
    CANCELLED: {
        icon: 'bi-x-circle',
        tone: 'bad',
        title: 'Payment cancelled',
        text: 'You cancelled the payment, so nothing was charged. You can try again whenever you are ready.',
    },
    missing: {
        icon: 'bi-question-circle',
        tone: 'bad',
        title: "We couldn't find this payment",
        text: 'The link may be incomplete. If you were charged, email contact@big-matrix.com with the time of payment and we will sort it out.',
    },
    error: {
        icon: 'bi-exclamation-triangle',
        tone: 'bad',
        title: "We couldn't check your payment right now",
        text: 'Please refresh this page in a minute. If you were charged, your order is safe: email contact@big-matrix.com if you do not hear from us.',
    },
};

const CheckoutComplete = () => {
    const [view, setView] = useState('checking');
    const [payment, setPayment] = useState(null);
    const [order, setOrder] = useState(null);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const tranId = params.get('tran_id');
        const orderId = params.get('order_id');

        let stopped = false;
        let timer;
        let polls = 0;
        let errors = 0;

        const check = async () => {
            if (stopped) return;
            if (!tranId) {
                setView('missing');
                return;
            }
            try {
                const response = await fetch(`/api/store/order?tran_id=${encodeURIComponent(tranId)}`, {
                    headers: { Accept: 'application/json' },
                });
                const result = await response.json().catch(() => ({}));
                if (stopped) return;

                if (response.status === 400 || response.status === 404) {
                    setView('missing');
                    return;
                }
                if (!response.ok || !result.ok) throw new Error('unavailable');

                errors = 0;
                setPayment(result);

                if (result.status === 'PENDING') {
                    polls += 1;
                    if (polls >= MAX_POLLS) {
                        setView('slow');
                        return;
                    }
                    timer = setTimeout(check, POLL_MS);
                    return;
                }
                setView(VIEWS[result.status] ? result.status : 'error');
            } catch {
                if (stopped) return;
                errors += 1;
                if (errors >= MAX_ERRORS) {
                    setView('error');
                    return;
                }
                timer = setTimeout(check, POLL_MS);
            }
        };

        // Started from a timer, not inline, so no state is set synchronously
        // inside the effect (react-hooks/set-state-in-effect).
        timer = setTimeout(() => {
            if (stopped) return;
            setOrder(recallOrder(orderId));
            check();
        }, 0);
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, []);

    const current = VIEWS[view];
    const item = findItem(order?.item) || STORE_ITEMS[0];
    const email = maskEmail(order?.email);
    const retry = view === 'FAILED' || view === 'CANCELLED';

    return (
        <>
            <Seo title="Payment status" description="The status of your Big-Matrix Solutions store payment." path="/checkout/complete" noindex />
            <Breadcrumb pageTitle="Payment status" breadcrumbItem="Checkout" />

            <section className="bm-section">
                <div className="bm-container">
                    <div className={`bm-result bm-result--${current.tone}`} role="status" aria-live="polite">
                        <i className={`bi ${current.icon} bm-result__icon`} aria-hidden="true"></i>
                        <h2 className="bm-result__title">{current.title}</h2>

                        {view === 'PAID' ? (
                            <p className="bm-result__text">
                                We'll email the {item.name} PDF to {email ? <strong>{email}</strong> : 'the email address you entered'}{' '}
                                within 1 working day. Please check your spam folder if it hasn't arrived by then.
                            </p>
                        ) : (
                            <p className="bm-result__text">{current.text}</p>
                        )}

                        {payment && (
                            <dl className="bm-result__facts">
                                {payment.order_id && (
                                    <div>
                                        <dt>Order</dt>
                                        <dd>{payment.order_id}</dd>
                                    </div>
                                )}
                                <div>
                                    <dt>Transaction</dt>
                                    <dd>{payment.tran_id}</dd>
                                </div>
                                {payment.amount && (
                                    <div>
                                        <dt>Amount</dt>
                                        <dd>{formatPrice(payment.amount)}</dd>
                                    </div>
                                )}
                            </dl>
                        )}

                        {payment?.sandbox && (
                            <p className="bm-result__sandbox">Sandbox test payment: no real money was charged.</p>
                        )}

                        <div className="bm-result__actions">
                            {retry ? (
                                <Link to={`/checkout/${item.slug}`} className="bm-button bm-button--accent">
                                    Try again
                                    <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                </Link>
                            ) : (
                                <Link to="/store" className="bm-button bm-button--ghost">
                                    Back to store
                                </Link>
                            )}
                            <a href="mailto:contact@big-matrix.com" className="bm-link">
                                Questions? contact@big-matrix.com
                            </a>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
};

export default CheckoutComplete;
