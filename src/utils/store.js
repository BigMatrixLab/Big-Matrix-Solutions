import STORE from '../data/store.json';

/** Store items (src/data/store.json). The server prices orders from the same file. */
export const STORE_ITEMS = STORE.items;

export const findItem = (slug) => STORE.items.find((item) => item.slug === slug) || null;

/** "10.00" -> "৳10.00" */
export const formatPrice = (amount) => `৳${Number(amount).toFixed(2)}`;

/** Remembers the order between leaving for SSLCOMMERZ and coming back, for display only. */
const PENDING_KEY = 'bm-store-order';

export const rememberOrder = (order) => {
    try {
        window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(order));
    } catch {
        // Private mode or blocked storage: the result page copes without it.
    }
};

export const recallOrder = (orderId) => {
    try {
        const saved = JSON.parse(window.sessionStorage.getItem(PENDING_KEY) || 'null');
        return saved && saved.orderId === orderId ? saved : null;
    } catch {
        return null;
    }
};

/** "someone@gmail.com" -> "so•••••@gmail.com", for showing where the PDF goes. */
export const maskEmail = (email) => {
    const [user, domain] = String(email || '').split('@');
    if (!user || !domain) return '';
    return `${user.slice(0, 2)}${'•'.repeat(Math.max(user.length - 2, 3))}@${domain}`;
};
