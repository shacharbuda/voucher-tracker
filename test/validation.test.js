/**
 * Tests for validation.js
 */

import { describe, it, expect } from 'vitest';
import { validate, toNumber, calcUsed, round2, normalizeRow, keyFor } from '../js/validation.js';

describe('validation', () => {
  describe('toNumber', () => {
    it('should convert valid numbers', () => {
      expect(toNumber('123')).toBe(123);
      expect(toNumber('123.45')).toBe(123.45);
      expect(toNumber(123)).toBe(123);
    });

    it('should handle currency symbols and commas', () => {
      expect(toNumber('₪123')).toBe(123);
      expect(toNumber('1,234.56')).toBe(1234.56);
      expect(toNumber('₪1,234.56')).toBe(1234.56);
    });

    it('should return NaN for invalid values', () => {
      expect(toNumber('abc')).toBeNaN();
      expect(toNumber('')).toBeNaN();
      expect(toNumber(null)).toBeNaN();
      expect(toNumber(undefined)).toBeNaN();
    });

    it('should trim whitespace', () => {
      expect(toNumber('  123  ')).toBe(123);
    });
  });

  describe('validate', () => {
    it('should validate a complete voucher', () => {
      const voucher = {
        'תיאור': 'Test Voucher',
        'סכום נוכחי': '100',
        'קוד': 'ABC123',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(true);
      expect(result.missing).toEqual([]);
    });

    it('should require current amount', () => {
      const voucher = {
        'תיאור': 'Test Voucher',
        'קוד': 'ABC123',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(false);
      expect(result.missing).toContain('סכום נוכחי');
    });

    it('should require at least one of: link, code, full message, or description', () => {
      const voucher = {
        'סכום נוכחי': '100',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(false);
      expect(result.missing.length).toBeGreaterThan(0);
    });

    it('should accept description as valid identifier', () => {
      const voucher = {
        'תיאור': 'Test Voucher',
        'סכום נוכחי': '100',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(true);
    });

    it('should accept link as valid identifier', () => {
      const voucher = {
        'לינק ': 'https://example.com',
        'סכום נוכחי': '100',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(true);
    });

    it('should accept code as valid identifier', () => {
      const voucher = {
        'קוד': 'ABC123',
        'סכום נוכחי': '100',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(true);
    });

    it('should accept full message as valid identifier', () => {
      const voucher = {
        'הודעה מלאה': 'Full message text',
        'סכום נוכחי': '100',
      };
      const result = validate(voucher);
      expect(result.ok).toBe(true);
    });
  });

  describe('calcUsed', () => {
    it('should calculate used amount correctly', () => {
      const voucher = {
        _orig: 100,
        _curr: 30,
      };
      expect(calcUsed(voucher)).toBe(70);
    });

    it('should return 0 when current equals original', () => {
      const voucher = {
        _orig: 100,
        _curr: 100,
      };
      expect(calcUsed(voucher)).toBe(0);
    });

    it('should return NaN for invalid values', () => {
      expect(calcUsed({ _orig: NaN, _curr: 30 })).toBeNaN();
      expect(calcUsed({ _orig: 100, _curr: NaN })).toBeNaN();
    });

    it('should not return negative values', () => {
      const voucher = {
        _orig: 100,
        _curr: 150, // Edge case: current > original
      };
      expect(calcUsed(voucher)).toBe(0);
    });
  });

  describe('round2', () => {
    it('should round to 2 decimal places', () => {
      expect(round2(123.456)).toBe(123.46);
      expect(round2(123.454)).toBe(123.45);
      expect(round2(100)).toBe(100);
    });
  });

  describe('keyFor', () => {
    it('should generate a key from description and full message', () => {
      const row = {
        'תיאור': 'Test',
        'הודעה מלאה': 'Message',
      };
      expect(keyFor(row)).toBe('Test||Message');
    });

    it('should handle missing fields', () => {
      const row = {};
      expect(keyFor(row)).toBe('||');
    });
  });

  describe('normalizeRow', () => {
    it('should normalize a valid row', () => {
      const raw = {
        'תיאור': 'Test Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'ABC123',
      };
      const normalized = normalizeRow(raw);
      expect(normalized._orig).toBe(100);
      expect(normalized._curr).toBe(80);
      expect(normalized._used).toBe(20);
      expect(normalized._valid).toBe(true);
    });

    it('should apply overrides if available', () => {
      const raw = {
        'תיאור': 'Test Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
      };
      const overrides = {
        'Test Voucher||': { current: 50 },
      };
      const normalized = normalizeRow(raw, overrides);
      expect(normalized._curr).toBe(50);
      expect(normalized._used).toBe(50);
    });

    it('should trim string fields', () => {
      const raw = {
        'תיאור': '  Test Voucher  ',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
      };
      const normalized = normalizeRow(raw);
      expect(normalized['תיאור']).toBe('Test Voucher');
    });

    it('should mark invalid rows', () => {
      const raw = {
        'תיאור': 'Test Voucher',
        // Missing required fields
      };
      const normalized = normalizeRow(raw);
      expect(normalized._valid).toBe(false);
    });
  });
});

