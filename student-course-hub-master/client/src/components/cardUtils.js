/**
 * Demo checkout helpers. Only the official test cards below are accepted; any other number is
 * refused in the browser so a real card number never reaches the server.
 */
export const TEST_CARDS = [
    { number: '4242 4242 4242 4242', result: 'Payment succeeds' },
    { number: '4000 0000 0000 0002', result: 'Declined' },
    { number: '4000 0000 0000 9995', result: 'Insufficient funds' },
];
const TEST_DIGITS = TEST_CARDS.map((c) => c.number.replace(/\s/g, ''));

export const digitsOnly = (value) => (value || '').replace(/\D/g, '');

export const formatCardNumber = (value) => digitsOnly(value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

export const detectBrand = (value) => {
    const d = digitsOnly(value);
    if (d.startsWith('4')) return 'Visa';
    if (/^5[1-5]/.test(d) || /^2[2-7]/.test(d)) return 'Mastercard';
    return '';
};

export const luhnValid = (value) => {
    const d = digitsOnly(value);
    if (d.length < 12 || d.length > 19) return false;
    let sum = 0;
    for (let i = 0; i < d.length; i += 1) {
        let n = Number(d[d.length - 1 - i]);
        if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
        sum += n;
    }
    return sum % 10 === 0;
};

export const isTestCard = (value) => TEST_DIGITS.includes(digitsOnly(value));

/** Typing "1227" shows "12/27". */
export const formatExpiry = (value) => {
    const d = digitsOnly(value).slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

/** MM/YY, month 01–12, not before the current month. */
export const expiryValid = (value, now = new Date()) => {
    const m = /^(\d{2})\/(\d{2})$/.exec(value || '');
    if (!m) return false;
    const month = Number(m[1]);
    const year = 2000 + Number(m[2]);
    if (month < 1 || month > 12) return false;
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
};

export const formatMoney = (amount, currency) => {
    const n = Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return currency ? `${n} ${currency}` : n;
};
