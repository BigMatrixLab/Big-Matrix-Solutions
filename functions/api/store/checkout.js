/**
 * POST /api/store/checkout: start a payment for a store item.
 *
 * Body: { item, name, email, phone, agreed, website }
 *   - item    slug from src/data/store.json
 *   - agreed  must be exactly true: the customer ticked the Terms / Privacy /
 *             Refund checkbox on the checkout page (SSLCOMMERZ compliance)
 *   - website honeypot, must be empty
 *
 * The price comes from the catalog, never from the request. The payment is
 * created on the payment hub (server/payment-hub.js), which answers with the
 * SSLCOMMERZ page the browser is sent to. After paying, the hub returns the
 * customer to /checkout/complete?tran_id=…&order_id=….
 *
 * Responses: 200 { ok, order_id, gateway_url } · 400 { ok:false, error, field? }
 *            403 bad origin · 502/503 payment service unavailable.
 */
import STORE from '../../../src/data/store.json';
import {
    clean,
    hubConfigured,
    hubRequest,
    isEmail,
    json,
    newOrderId,
    normaliseBdPhone,
    originAllowed,
} from '../../../server/payment-hub.js';

const MAX_BODY_BYTES = 4 * 1024;
const DEFAULT_SITE_URL = 'https://big-matrix.com';
const UNAVAILABLE = 'Payment is temporarily unavailable. Please try again in a few minutes, or email contact@big-matrix.com.';

/** Short code used in order IDs, per item. */
const ORDER_CODES = { 'design-system': 'DS' };

const fail = (error, status = 400, field) => json({ ok: false, error, ...(field ? { field } : {}) }, status);

function validate(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { error: 'Malformed request.' };
    }

    const item = STORE.items.find((entry) => entry.slug === clean(payload.item));
    if (!item) return { error: 'This product is not available.', field: 'item' };

    const name = clean(payload.name);
    const email = clean(payload.email).toLowerCase();
    const phone = normaliseBdPhone(payload.phone);

    if (!name) return { error: 'Please enter your full name.', field: 'name' };
    if (name.length > 100) return { error: 'Name must be 100 characters or fewer.', field: 'name' };
    if (!email || email.length > 100 || !isEmail(email)) {
        return { error: 'Please enter a valid email address. The PDF will be sent there.', field: 'email' };
    }
    if (!phone) {
        return { error: 'Please enter a valid Bangladeshi mobile number, e.g. 01712345678.', field: 'phone' };
    }
    if (payload.agreed !== true) {
        return {
            error: 'Please read and agree to the Terms and Conditions, Privacy Policy and Return and Refund Policy.',
            field: 'agree',
        };
    }

    return { item, name, email, phone };
}

export async function onRequestPost({ request, env }) {
    if (!originAllowed(request)) return fail('Request blocked.', 403);

    if (!hubConfigured(env)) {
        console.error('[store] PAYMENT_HUB_SECRET is not set');
        return fail(UNAVAILABLE, 503);
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail('Malformed request.');

    let payload;
    try {
        payload = JSON.parse(raw);
    } catch {
        return fail('Malformed request.');
    }

    // Honeypot: a person never fills the off-screen field. Answer like a
    // validation error so a bot learns nothing useful, and create no payment.
    if (clean(payload?.website)) return fail('Please check your details and try again.');

    const checked = validate(payload);
    if (checked.error) return fail(checked.error, 400, checked.field);

    const { item, name, email, phone } = checked;
    const orderId = newOrderId(ORDER_CODES[item.slug] || 'BM');
    // Fixed per environment, never taken from the request, so it always matches
    // the hub's return-URL allowlist for the store.
    const siteUrl = (env.STORE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');

    const { status, data } = await hubRequest(env, 'POST', '/v1/payments', {
        order_id: orderId,
        amount: item.price,
        product_name: `${item.name} (${item.format})`,
        return_url: `${siteUrl}/checkout/complete`,
        customer: { name, email, phone },
    });

    if ((status === 200 || status === 201) && data?.gateway_url) {
        console.log('[store] payment created', JSON.stringify({ order_id: orderId, tran_id: data.tran_id }));
        return json({ ok: true, order_id: orderId, gateway_url: data.gateway_url });
    }

    // The hub's detail can name internal settings, so it stays in the log.
    console.error('[store] hub refused the payment', JSON.stringify({ status, error: data?.error, detail: data?.detail }));
    if (status === 400) return fail('Please check your details and try again.');
    return fail(UNAVAILABLE, 502);
}

export function onRequestOptions() {
    return new Response(null, { status: 204, headers: { Allow: 'POST, OPTIONS' } });
}
