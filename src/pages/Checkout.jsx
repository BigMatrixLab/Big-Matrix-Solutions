import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import Seo from '../components/Seo';
import NotFound from './NotFound';
import { findItem, formatPrice, rememberOrder } from '../utils/store';

const EMPTY = { name: '', email: '', phone: '' };

/* Mirrors the server rules in functions/api/store/checkout.js, which has the final say. */
const EMAIL_RE = /^[^\s@,;:<>"']{1,64}@[^\s@,;:<>"']{1,190}\.[a-z]{2,}$/i;
const PHONE_RE = /^(?:(?:\+?880|0880)1[3-9]\d{8}|01[3-9]\d{8})$/;

const FIELD_ERRORS = {
    name: 'Please enter your full name.',
    email: 'Please enter a valid email address. The PDF will be sent there.',
    phone: 'Please enter a valid Bangladeshi mobile number, e.g. 01712345678.',
    agree: 'Please read and agree to the policies to continue.',
};

const checkFields = (form, agreed) => {
    const errors = {};
    if (!form.name.trim()) errors.name = FIELD_ERRORS.name;
    if (!EMAIL_RE.test(form.email.trim())) errors.email = FIELD_ERRORS.email;
    if (!PHONE_RE.test(form.phone.replace(/[\s-]/g, ''))) errors.phone = FIELD_ERRORS.phone;
    if (!agreed) errors.agree = FIELD_ERRORS.agree;
    return errors;
};

/** Policy link inside the agreement label. A new tab, so the filled form stays put. */
const PolicyLink = ({ to, children }) => (
    <Link to={to} target="_blank" rel="noopener noreferrer">
        {children}
        <span className="visually-hidden"> (opens in a new tab)</span>
    </Link>
);

const Checkout = () => {
    const { slug } = useParams();
    const item = findItem(slug);

    const [form, setForm] = useState(EMPTY);
    // Compliance: never pre-checked, never remembered. The customer ticks it.
    const [agreed, setAgreed] = useState(false);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState('');
    const honeypotRef = useRef(null);

    if (!item) return <NotFound />;

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: undefined }));
        setStatus('');
    };

    const handleAgree = (event) => {
        setAgreed(event.target.checked);
        setErrors((prev) => ({ ...prev, agree: undefined }));
    };

    const focusField = (field) => document.getElementById(`checkout-${field}`)?.focus();

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submitting) return;

        const found = checkFields(form, agreed);
        if (Object.keys(found).length) {
            setErrors(found);
            focusField(Object.keys(found)[0]);
            return;
        }

        setSubmitting(true);
        setStatus('');

        try {
            const response = await fetch('/api/store/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    item: item.slug,
                    name: form.name.trim(),
                    email: form.email.trim(),
                    phone: form.phone.trim(),
                    agreed,
                    website: honeypotRef.current?.value || '',
                }),
            });
            const result = await response.json().catch(() => ({}));

            if (!response.ok || !result.ok || !result.gateway_url) {
                if (result.field && FIELD_ERRORS[result.field]) {
                    setErrors({ [result.field]: result.error || FIELD_ERRORS[result.field] });
                    focusField(result.field);
                }
                setStatus(result.error || 'Something went wrong. Please try again, or email contact@big-matrix.com.');
                setSubmitting(false);
                return;
            }

            // Only for showing the email on the result page; the server checks the payment.
            rememberOrder({ orderId: result.order_id, email: form.email.trim(), item: item.slug });
            // Stays "submitting" while the browser leaves for SSLCOMMERZ.
            window.location.assign(result.gateway_url);
        } catch {
            setStatus('We could not reach the server. Check your connection and try again.');
            setSubmitting(false);
        }
    };

    const describedBy = (field, extra) =>
        [errors[field] ? `checkout-${field}-error` : null, extra].filter(Boolean).join(' ') || undefined;

    return (
        <>
            <Seo title="Checkout" description={`Checkout: ${item.name}`} path={`/checkout/${item.slug}`} noindex />
            <Breadcrumb pageTitle="Checkout" breadcrumbItem="Checkout" />

            <section className="bm-section">
                <div className="bm-container">
                    <div className="bm-checkout">
                        <form className="bm-form" onSubmit={handleSubmit} noValidate aria-busy={submitting || undefined}>
                            <h2 className="bm-checkout__title">Your details</h2>
                            <p className="bm-checkout__hint">
                                We'll send your PDF to this email. Your mobile number is required by the payment gateway.
                            </p>

                            <div className="bm-form__grid">
                                <p className="bm-field bm-field--wide">
                                    <label htmlFor="checkout-name">Full name</label>
                                    <input
                                        id="checkout-name"
                                        type="text"
                                        name="name"
                                        autoComplete="name"
                                        maxLength={100}
                                        value={form.name}
                                        onChange={handleChange}
                                        aria-invalid={Boolean(errors.name) || undefined}
                                        aria-describedby={describedBy('name')}
                                        required
                                    />
                                    {errors.name && <small className="bm-field__error" id="checkout-name-error">{errors.name}</small>}
                                </p>

                                <p className="bm-field">
                                    <label htmlFor="checkout-email">Email</label>
                                    <input
                                        id="checkout-email"
                                        type="email"
                                        name="email"
                                        autoComplete="email"
                                        placeholder="you@example.com"
                                        maxLength={100}
                                        value={form.email}
                                        onChange={handleChange}
                                        aria-invalid={Boolean(errors.email) || undefined}
                                        aria-describedby={describedBy('email')}
                                        required
                                    />
                                    {errors.email && <small className="bm-field__error" id="checkout-email-error">{errors.email}</small>}
                                </p>

                                <p className="bm-field">
                                    <label htmlFor="checkout-phone">Mobile number</label>
                                    <input
                                        id="checkout-phone"
                                        type="tel"
                                        name="phone"
                                        autoComplete="tel"
                                        inputMode="tel"
                                        placeholder="01XXXXXXXXX"
                                        maxLength={20}
                                        value={form.phone}
                                        onChange={handleChange}
                                        aria-invalid={Boolean(errors.phone) || undefined}
                                        aria-describedby={describedBy('phone')}
                                        required
                                    />
                                    {errors.phone && <small className="bm-field__error" id="checkout-phone-error">{errors.phone}</small>}
                                </p>
                            </div>

                            <div className="bm-form__trap" aria-hidden="true">
                                <label htmlFor="checkout-website">Website</label>
                                <input id="checkout-website" ref={honeypotRef} type="text" name="website" tabIndex={-1} autoComplete="off" />
                            </div>

                            {/* SSLCOMMERZ compliance: a blank checkbox right before placing the
                                order, linking all three policies. Required here and on the server. */}
                            <div className={`bm-agree${errors.agree ? ' is-invalid' : ''}`}>
                                <input
                                    id="checkout-agree"
                                    type="checkbox"
                                    name="agree"
                                    checked={agreed}
                                    onChange={handleAgree}
                                    aria-invalid={Boolean(errors.agree) || undefined}
                                    aria-describedby={describedBy('agree')}
                                    required
                                />
                                <label htmlFor="checkout-agree">
                                    I have read and agree to the{' '}
                                    <PolicyLink to="/terms-and-conditions">Terms and Conditions</PolicyLink>,{' '}
                                    <PolicyLink to="/privacy-policy">Privacy Policy</PolicyLink> and{' '}
                                    <PolicyLink to="/refund-policy">Return and Refund Policy</PolicyLink>.
                                </label>
                                {errors.agree && <small className="bm-field__error" id="checkout-agree-error">{errors.agree}</small>}
                            </div>

                            <div className="bm-form__foot">
                                <button
                                    type="submit"
                                    className="bm-button bm-button--accent"
                                    disabled={submitting || !agreed}
                                    aria-describedby={agreed ? undefined : 'checkout-pay-hint'}
                                >
                                    {submitting ? 'Redirecting to payment' : `Pay ${formatPrice(item.price)}`}
                                    {submitting ? (
                                        <span className="bm-button__spinner" aria-hidden="true"></span>
                                    ) : (
                                        <i className="bi bi-lock-fill" aria-hidden="true"></i>
                                    )}
                                </button>
                                {!agreed && (
                                    <p className="bm-checkout__hint" id="checkout-pay-hint">
                                        Tick the box above to continue.
                                    </p>
                                )}
                                <p className={`bm-form__status${status ? ' is-error' : ''}`} role="status" aria-live="polite">
                                    {status}
                                </p>
                            </div>

                            <p className="bm-checkout__secure">
                                <i className="bi bi-shield-lock" aria-hidden="true"></i>
                                You'll pay on the secure SSLCOMMERZ page by card, mobile banking or net banking.
                                We never see your card details.
                            </p>
                        </form>

                        <aside className="bm-checkout__summary" aria-labelledby="checkout-summary-title">
                            <h2 className="bm-checkout__title" id="checkout-summary-title">Order summary</h2>
                            <div className="bm-checkout__line">
                                {item.image && (
                                    <img className="bm-checkout__thumb" src={item.image} alt="" width="72" height="54" />
                                )}
                                <div>
                                    <strong>{item.name}</strong>
                                    <small>{item.format}, delivered by email · Qty 1</small>
                                </div>
                                <span>{formatPrice(item.price)}</span>
                            </div>
                            <div className="bm-checkout__total">
                                <span>Total</span>
                                <strong>{formatPrice(item.price)}</strong>
                            </div>
                            <p className="bm-checkout__note">{item.delivery}</p>
                            <Link to={`/store/${item.slug}`} className="bm-link">
                                <i className="bi bi-arrow-left" aria-hidden="true"></i> Back to product
                            </Link>
                        </aside>
                    </div>
                </div>
            </section>
        </>
    );
};

export default Checkout;
