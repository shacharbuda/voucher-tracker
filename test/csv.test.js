/**
 * Tests for csv.js
 */

import { describe, it, expect } from 'vitest';
import { parseCSV, rowsToObjects, exportToCSV, csvEscape } from '../js/csv.js';

describe('csv', () => {
  describe('parseCSV', () => {
    it('should parse simple CSV', () => {
      const text = 'a,b,c\n1,2,3\n4,5,6';
      const result = parseCSV(text);
      expect(result).toEqual([
        ['a', 'b', 'c'],
        ['1', '2', '3'],
        ['4', '5', '6'],
      ]);
    });

    it('should handle quoted fields with commas', () => {
      const text = 'a,"b,c",d\n1,"2,3",4';
      const result = parseCSV(text);
      expect(result).toEqual([
        ['a', 'b,c', 'd'],
        ['1', '2,3', '4'],
      ]);
    });

    it('should handle quoted fields with newlines', () => {
      const text = 'a,"b\nc",d\n1,2,3';
      const result = parseCSV(text);
      expect(result).toEqual([
        ['a', 'b\nc', 'd'],
        ['1', '2', '3'],
      ]);
    });

    it('should handle escaped quotes', () => {
      const text = 'a,"b""c",d';
      const result = parseCSV(text);
      expect(result).toEqual([
        ['a', 'b"c', 'd'],
      ]);
    });

    it('should handle empty fields', () => {
      const text = 'a,b,c\n1,,3';
      const result = parseCSV(text);
      expect(result).toEqual([
        ['a', 'b', 'c'],
        ['1', '', '3'],
      ]);
    });
  });

  describe('rowsToObjects', () => {
    it('should convert CSV rows to objects', () => {
      const grid = [
        ['תיאור', 'סכום מקורי', 'סכום נוכחי'],
        ['Voucher 1', '100', '80'],
        ['Voucher 2', '200', '150'],
      ];
      const { headers, objects } = rowsToObjects(grid);
      expect(headers).toEqual(['תיאור', 'סכום מקורי', 'סכום נוכחי']);
      expect(objects).toEqual([
        { 'תיאור': 'Voucher 1', 'סכום מקורי': '100', 'סכום נוכחי': '80' },
        { 'תיאור': 'Voucher 2', 'סכום מקורי': '200', 'סכום נוכחי': '150' },
      ]);
    });

    it('should skip empty rows', () => {
      const grid = [
        ['תיאור', 'סכום מקורי'],
        ['Voucher 1', '100'],
        ['', ''],
        ['Voucher 2', '200'],
      ];
      const { objects } = rowsToObjects(grid);
      expect(objects.length).toBe(2);
    });

    it('should handle missing headers', () => {
      const grid = [
        ['תיאור', 'סכום מקורי'],
        ['Voucher 1', '100', 'extra'],
      ];
      const { objects } = rowsToObjects(grid);
      expect(objects[0]['תיאור']).toBe('Voucher 1');
    });
  });

  describe('csvEscape', () => {
    it('should escape fields with commas', () => {
      expect(csvEscape('a,b')).toBe('"a,b"');
    });

    it('should escape fields with quotes', () => {
      expect(csvEscape('a"b')).toBe('"a""b"');
    });

    it('should escape fields with newlines', () => {
      expect(csvEscape('a\nb')).toBe('"a\nb"');
    });

    it('should not escape simple fields', () => {
      expect(csvEscape('abc')).toBe('abc');
      expect(csvEscape('123')).toBe('123');
    });

    it('should handle null/undefined', () => {
      expect(csvEscape(null)).toBe('');
      expect(csvEscape(undefined)).toBe('');
    });
  });

  describe('exportToCSV', () => {
    it('should export vouchers to CSV format', () => {
      const rows = [
        {
          'תיאור': 'Voucher 1',
          'סכום מקורי': '100',
          'סכום נוכחי': '80',
          _orig: 100,
          _curr: 80,
          _used: 20,
          'הודעה מלאה': 'Message 1',
        },
        {
          'תיאור': 'Voucher 2',
          'סכום מקורי': '200',
          'סכום נוכחי': '150',
          _orig: 200,
          _curr: 150,
          _used: 50,
          'הודעה מלאה': 'Message 2',
        },
      ];
      const csv = exportToCSV(rows);
      expect(csv).toContain('תיאור,סכום מקורי,סכום נוכחי,נוצל,הודעה מלאה');
      expect(csv).toContain('Voucher 1,100,80,20,Message 1');
      expect(csv).toContain('Voucher 2,200,150,50,Message 2');
    });

    it('should handle missing fields', () => {
      const rows = [
        {
          'תיאור': 'Voucher 1',
          'סכום מקורי': '100',
          'סכום נוכחי': '80',
          _orig: 100,
          _curr: 80,
          _used: 20,
        },
      ];
      const csv = exportToCSV(rows);
      expect(csv).toContain('Voucher 1,100,80,20,');
    });
  });
});

