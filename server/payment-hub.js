/**
 * Client for the Big-Matrix payment hub (BigMatrixLab/Payment, hub/README.md),
 * used by the store's Pages Functions in functions/api/store/.
 *
 * The store is a hub "product" with the slug `store`. Every call is signed with
 * the shared secret PAYMENT_HUB_SECRET (the hub holds the same value as
 * PRODUCT_STORE_SECRET):
 *
 *   X-BM-Signature = hex HMAC-SHA256(secret, ts + "\n" + METHOD + "\n" + path_with_query + "\n" + raw_body)
 *
 * The hub is reached through the Pages service binding `HUB` when it exists
 * (production: a fetch from big-matrix.com to big-matrix.com/payment would be a
 * same-zone subrequest), and through a plain fetch of PAYMENT_HUB_URL otherwise
 * (local dev: http://localhost:8787/payment).
 *
 * This file lives outside /functions on purpose: Pages turns every file in
 * /functions into a route, and this one is only a helper.
 */

export const HUB_PRODUCT = 'store';

const DEFAULT_HUB_URL = 'https://big-matrix.com/payment';
const TIMEOUT_MS = 15_000;

const encoder = new TextEncoder();

const toHex = (buffer) =>
    [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function signRequest(secret, ts, method, pathWithQuery, rawBody) {
    const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const message = `${ts}\n${method}\n${pathWithQuery}\n${rawBody}`;
    return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

/** True when the function has what it needs to call the hub. */
export const hubConfigured = (env) => Boolean(env.PAYMENT_HUB_SECRET);

/**
 * Signed call to the hub.
 *
 * @param path  Hub path below the base, e.g. `/v1/payments`.
 * @returns {Promise<{ status: number, data: any }>} status 0 means the hub could
 *          not be reached (network error or timeout).
 */
export async function hubRequest(env, method, path, body) {
    const base = (env.PAYMENT_HUB_URL || DEFAULT_HUB_URL).replace(/\/+$/, '');
    const url = new URL(base + path);
    const raw = body === undefined ? '' : JSON.stringify(body);
    const ts = String(Math.floor(Date.now() / 1000));
    const signature = await signRequest(env.PAYMENT_HUB_SECRET, ts, method, url.pathname + url.search, raw);

    const request = new Request(url.toString(), {
        method,
        headers: {
            'Content-Type': 'application/json',
            'X-BM-Product': HUB_PRODUCT,
            'X-BM-Timestamp': ts,
            'X-BM-Signature': signature,
        },
        body: raw || undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    try {
        const response = env.HUB && typeof env.HUB.fetch === 'function'
            ? await env.HUB.fetch(request)
            : await fetch(request);
        const data = await response.json().catch(() => ({}));
        return { status: response.status, data };
    } catch (error) {
        return { status: 0, data: { error: 'unreachable', detail: String(error?.message || error) } };
    }
}

/* -------------------------------------------------------------------------- */
/* Input helpers shared by the store endpoints                                */
/* -------------------------------------------------------------------------- */

/** Trim and drop control characters. */
export const clean = (value) =>
    typeof value === 'string'
        // eslint-disable-next-line no-control-regex
        ? value.replace(/[\u0000-\u001F\u007F]/g, '').trim()
        : '';

/** Same shape the contact form accepts; the hub applies its own check too. */
export const isEmail = (value) => /^[^\s@,;:<>"']{1,64}@[^\s@,;:<>"']{1,190}\.[a-z]{2,}$/i.test(value);

/**
 * Bangladeshi mobile number to its local 11-digit form (01XXXXXXXXX), or null.
 * Accepts spaces and dashes, and a +880 / 880 / 0880 country prefix.
 */
export const normaliseBdPhone = (value) => {
    const digits = clean(value).replace(/[\s-]/g, '');
    const match = digits.match(/^(?:\+?880|0880)?(1[3-9]\d{8})$/) || digits.match(/^0(1[3-9]\d{8})$/);
    return match ? `0${match[1]}` : null;
};

/** Order IDs look like DS-20261127-1a2b3c4d: product code, Dhaka date, random part. */
export const newOrderId = (code) => {
    const dhaka = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '');
    const rand = toHex(crypto.getRandomValues(new Uint8Array(4)));
    return `${code}-${dhaka}-${rand}`;
};

/** Origins allowed to call the store endpoints, besides the site's own. */
const DEV_ORIGINS = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
]);

/** Same rule as functions/api/contact.js: only pages we served may post. */
export const originAllowed = (request) => {
    const origin = request.headers.get('origin');
    if (!origin) return false;
    if (DEV_ORIGINS.has(origin)) return true;
    try {
        return new URL(origin).host === new URL(request.url).host;
    } catch {
        return false;
    }
};

export const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
        },
    });
