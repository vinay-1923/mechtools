import { isValidEmail, isValidPhone, required } from '../validation';

describe('isValidPhone', () => {
  it('accepts a plain 10-digit Indian mobile number', () => {
    expect(isValidPhone('9876543210')).toBe(true);
  });

  it('accepts a number with a country code prefix', () => {
    expect(isValidPhone('+919876543210')).toBe(true);
  });

  it('tolerates surrounding whitespace', () => {
    expect(isValidPhone('  9876543210  ')).toBe(true);
  });

  it('rejects numbers that are too short', () => {
    expect(isValidPhone('12345')).toBe(false);
  });

  it('rejects non-numeric input', () => {
    expect(isValidPhone('not-a-phone')).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(isValidPhone('')).toBe(false);
  });
});

describe('isValidEmail', () => {
  it('accepts a well-formed email', () => {
    expect(isValidEmail('sales1@mechforce.com')).toBe(true);
  });

  it('rejects an email missing an @', () => {
    expect(isValidEmail('sales1.mechforce.com')).toBe(false);
  });

  it('rejects an email missing a domain', () => {
    expect(isValidEmail('sales1@')).toBe(false);
  });

  it('rejects an email with spaces', () => {
    expect(isValidEmail('sales 1@mechforce.com')).toBe(false);
  });
});

describe('required', () => {
  it('rejects undefined, null, empty, and whitespace-only values', () => {
    expect(required(undefined)).toBe(false);
    expect(required(null)).toBe(false);
    expect(required('')).toBe(false);
    expect(required('   ')).toBe(false);
  });

  it('accepts any non-blank string', () => {
    expect(required('Acme Fabricators')).toBe(true);
  });
});
