import { formatCardNumber, detectBrand, luhnValid, isTestCard, expiryValid, formatExpiry, TEST_CARDS } from './cardUtils';

describe('cardUtils', () => {
    test('formatsInFours', () => {
        expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
        expect(formatCardNumber('4242-42a42')).toBe('4242 4242');
        expect(formatCardNumber('42424242424242424242')).toBe('4242 4242 4242 4242 424');
    });

    test('detectsBrand', () => {
        expect(detectBrand('4242')).toBe('Visa');
        expect(detectBrand('5555 5555')).toBe('Mastercard');
        expect(detectBrand('9')).toBe('');
    });

    test('luhn', () => {
        expect(luhnValid('4242 4242 4242 4242')).toBe(true);
        expect(luhnValid('4242 4242 4242 4241')).toBe(false);
        expect(luhnValid('42')).toBe(false);
    });

    test('onlyTestCardsAccepted', () => {
        expect(isTestCard('4242 4242 4242 4242')).toBe(true);
        expect(isTestCard('4000000000000002')).toBe(true);
        expect(isTestCard('4000 0000 0000 9995')).toBe(true);
        expect(isTestCard('5555 5555 5555 4444')).toBe(false);
        expect(TEST_CARDS.map((c) => c.number)).toContain('4242 4242 4242 4242');
    });

    test('expiryInPastInvalid', () => {
        const now = new Date(2026, 11, 16);
        expect(expiryValid('12/26', now)).toBe(true);
        expect(expiryValid('11/26', now)).toBe(false);
        expect(expiryValid('13/27', now)).toBe(false);
        expect(expiryValid('1/27', now)).toBe(false);
        expect(formatExpiry('1227')).toBe('12/27');
    });
});
