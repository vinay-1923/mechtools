import { describe, expect, it } from 'vitest';
import {
  cn,
  errorMessage,
  formatCurrency,
  formatDate,
  formatDateTime,
  initials,
  isValidEmail,
  isValidPhone,
  titleCase,
} from '../utils';

describe('cn', () => {
  it('merges class names and resolves Tailwind conflicts (last wins)', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('drops falsy values', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b');
  });
});

describe('formatCurrency', () => {
  it('formats a number as INR', () => {
    expect(formatCurrency(1234.5)).toBe('₹1,234.50');
  });

  it('formats a numeric string', () => {
    expect(formatCurrency('2250')).toBe('₹2,250.00');
  });

  it('returns a dash for null/undefined', () => {
    expect(formatCurrency(null)).toBe('-');
    expect(formatCurrency(undefined)).toBe('-');
  });

  it('returns a dash for a non-numeric string', () => {
    expect(formatCurrency('not-a-number')).toBe('-');
  });
});

describe('formatDate / formatDateTime', () => {
  it('formats a valid ISO date string', () => {
    expect(formatDate('2026-07-13T10:00:00Z')).toBe('13 Jul 2026');
  });

  it('includes the time for formatDateTime', () => {
    const result = formatDateTime('2026-07-13T10:00:00Z');
    expect(result).toContain('13 Jul 2026');
    expect(result).toMatch(/\d{1,2}:\d{2}/);
  });

  it('returns a dash for null/undefined/invalid input', () => {
    expect(formatDate(null)).toBe('-');
    expect(formatDate(undefined)).toBe('-');
    expect(formatDate('not-a-date')).toBe('-');
    expect(formatDateTime('not-a-date')).toBe('-');
  });
});

describe('initials', () => {
  it('takes first+last initial for a full name', () => {
    expect(initials('Rahul Sharma')).toBe('RS');
  });

  it('takes the first two letters of a single-word name', () => {
    expect(initials('Cher')).toBe('CH');
  });

  it('returns "?" for a missing name', () => {
    expect(initials(null)).toBe('?');
    expect(initials(undefined)).toBe('?');
    expect(initials('')).toBe('?');
  });

  it('collapses extra whitespace between name parts', () => {
    expect(initials('  Rahul   Sharma  ')).toBe('RS');
  });
});

describe('titleCase', () => {
  it('converts an ALL_CAPS enum value into Title Case words', () => {
    expect(titleCase('PENDING_APPROVAL')).toBe('Pending Approval');
  });

  it('handles a single word', () => {
    expect(titleCase('DELIVERED')).toBe('Delivered');
  });
});

describe('errorMessage', () => {
  it('returns the plain message from a regular Error', () => {
    expect(errorMessage(new Error('Something failed'))).toBe('Something failed');
  });

  it('extracts .message from a JSON-encoded error message', () => {
    const err = new Error(JSON.stringify({ message: 'Insufficient stock' }));
    expect(errorMessage(err)).toBe('Insufficient stock');
  });

  it('joins an array message from a JSON-encoded validation error', () => {
    const err = new Error(JSON.stringify({ message: ['email must be valid', 'password too short'] }));
    expect(errorMessage(err)).toBe('email must be valid, password too short');
  });

  it('falls back to a generic message for non-Error values', () => {
    expect(errorMessage('a plain string')).toBe('Something went wrong');
    expect(errorMessage(undefined)).toBe('Something went wrong');
  });
});

describe('isValidPhone', () => {
  it('accepts a 10-digit number and one with a country code', () => {
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('+919876543210')).toBe(true);
  });

  it('rejects a too-short number and non-numeric input', () => {
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('not-a-phone')).toBe(false);
  });
});

describe('isValidEmail', () => {
  it('accepts a well-formed email', () => {
    expect(isValidEmail('admin@mechforce.com')).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(isValidEmail('admin@')).toBe(false);
    expect(isValidEmail('admin.mechforce.com')).toBe(false);
  });
});
