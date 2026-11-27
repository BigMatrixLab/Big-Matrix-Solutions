/**
 * GET /api/store/order?tran_id=BMS…: status of one store payment.
 *
 * Used by /checkout/complete. The query values the hub puts on the return URL
 * are not proof of payment, so the page asks here, and this asks the hub with a
 * signed request. The hub only answers for the store's own payments.
 *
 * 200 { ok, status, tran_id, order_id, amount, currency, sandbox }
 * 400 bad tran_id · 404 unknown · 502/503 hub unavailable.
 */
import { hubConfigured, hubRequest, json } from '../../../server/payment-hub.js';

/** The hub builds tran_ids as prefix + yyMMddHHmmss + 6 hex, upper-cased
 *  (newTranId in hub/src/payments.ts), e.g. BMS261127151423E1B92D. */
const TRAN_ID_RE = /^BMS\d{12}[0-9A-F]{6}$/;

export async function onRequestGet({ request, env }) {
    const tranId = new URL(request.url).searchParams.get('tran_id') || '';
    if (!TRAN_ID_RE.test(tranId)) return json({ ok: false, error: 'not_found' }, 400);

    if (!hubConfigured(env)) {
        console.error('[store] PAYMENT_HUB_SECRET is not set');
        return json({ ok: false, error: 'unavailable' }, 503);
    }

    const { status, data } = await hubRequest(env, 'GET', `/v1/payments/${tranId}`);

    if (status === 404) return json({ ok: false, error: 'not_found' }, 404);
    if (status !== 200 || !data?.status) {
        console.error('[store] status check failed', JSON.stringify({ status, error: data?.error }));
        return json({ ok: false, error: 'unavailable' }, 502);
    }

    return json({
        ok: true,
        status: data.status,
        tran_id: data.tran_id,
        order_id: data.order_id,
        amount: data.amount,
        currency: data.currency,
        sandbox: Boolean(data.sandbox),
    });
}
