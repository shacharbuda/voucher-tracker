/**
 * Tests for voucher CRUD operations
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { normalizeRow } from '../js/validation.js';
import { updateCSVData, loadCSVData } from '../js/storage.js';

describe('voucher CRUD operations', () => {
  let rows;

  beforeEach(() => {
    localStorage.clear();
    rows = [];
  });

  describe('add voucher', () => {
    it('should add a new voucher to the list', () => {
      const newVoucher = {
        'תיאור': 'New Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '100',
        'קוד': 'ABC123',
      };
      const normalized = normalizeRow(newVoucher);
      rows.push(normalized);
      updateCSVData(rows);

      expect(rows.length).toBe(1);
      expect(rows[0]['תיאור']).toBe('New Voucher');
      expect(rows[0]._orig).toBe(100);
      expect(rows[0]._curr).toBe(100);
    });

    it('should validate required fields when adding', () => {
      const invalidVoucher = {
        'תיאור': '', // Empty description
        'סכום מקורי': '100',
        'סכום נוכחי': '100',
      };
      const normalized = normalizeRow(invalidVoucher);
      expect(normalized._valid).toBe(false);
    });

    it('should require at least one identifier field', () => {
      const invalidVoucher = {
        'תיאור': '',
        'סכום מקורי': '100',
        'סכום נוכחי': '100',
        'קוד': '',
        'לינק ': '',
        'הודעה מלאה': '',
      };
      const normalized = normalizeRow(invalidVoucher);
      expect(normalized._valid).toBe(false);
    });
  });

  describe('edit voucher', () => {
    beforeEach(() => {
      // Add a test voucher
      const voucher = normalizeRow({
        'תיאור': 'Original Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'ORIG123',
      });
      rows.push(voucher);
    });

    it('should update voucher fields', () => {
      const updatedVoucher = {
        ...rows[0],
        'תיאור': 'Updated Voucher',
        'סכום מקורי': '150',
        'סכום נוכחי': '120',
        'קוד': 'UPD123',
      };
      rows[0] = normalizeRow(updatedVoucher);
      updateCSVData(rows);

      expect(rows[0]['תיאור']).toBe('Updated Voucher');
      expect(rows[0]._orig).toBe(150);
      expect(rows[0]._curr).toBe(120);
      expect(rows[0]._used).toBe(30);
    });

    it('should preserve other fields when editing', () => {
      const originalVoucher = normalizeRow({
        'תיאור': 'Original',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'ABC',
        'לינק ': 'https://example.com',
        'הודעה מלאה': 'Full message',
      });
      rows.push(originalVoucher);

      const updatedVoucher = {
        ...rows[0],
        'תיאור': 'Updated',
        'סכום נוכחי': '70',
      };
      rows[0] = normalizeRow(updatedVoucher);

      expect(rows[0]['תיאור']).toBe('Updated');
      expect(rows[0]['קוד']).toBe('ABC');
      expect(rows[0]['לינק ']).toBe('https://example.com');
      expect(rows[0]['הודעה מלאה']).toBe('Full message');
    });

    it('should recalculate used amount when current amount changes', () => {
      rows[0]['סכום נוכחי'] = '50';
      rows[0] = normalizeRow(rows[0]);

      expect(rows[0]._curr).toBe(50);
      expect(rows[0]._used).toBe(50); // 100 - 50
    });
  });

  describe('delete voucher', () => {
    beforeEach(() => {
      // Add test vouchers
      rows.push(normalizeRow({
        'תיאור': 'Voucher 1',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
      }));
      rows.push(normalizeRow({
        'תיאור': 'Voucher 2',
        'סכום מקורי': '200',
        'סכום נוכחי': '150',
      }));
      rows.push(normalizeRow({
        'תיאור': 'Voucher 3',
        'סכום מקורי': '300',
        'סכום נוכחי': '250',
      }));
    });

    it('should remove voucher from the list', () => {
      const initialLength = rows.length;
      rows.splice(1, 1); // Remove second voucher
      updateCSVData(rows);

      expect(rows.length).toBe(initialLength - 1);
      expect(rows.find(r => r['תיאור'] === 'Voucher 2')).toBeUndefined();
    });

    it('should maintain other vouchers after deletion', () => {
      rows.splice(1, 1);
      updateCSVData(rows);

      expect(rows.find(r => r['תיאור'] === 'Voucher 1')).toBeDefined();
      expect(rows.find(r => r['תיאור'] === 'Voucher 3')).toBeDefined();
    });

    it('should update localStorage after deletion', () => {
      rows.splice(0, 1);
      updateCSVData(rows);

      const saved = loadCSVData();
      expect(saved.length).toBe(2);
      expect(saved.find(r => r['תיאור'] === 'Voucher 1')).toBeUndefined();
    });
  });

  describe('data persistence', () => {
    it('should persist vouchers to localStorage', () => {
      rows.push(normalizeRow({
        'תיאור': 'Test Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'TEST123',
      }));
      updateCSVData(rows);

      const saved = loadCSVData();
      expect(saved.length).toBe(1);
      expect(saved[0]['תיאור']).toBe('Test Voucher');
      expect(saved[0]['קוד']).toBe('TEST123');
    });

    it('should maintain data integrity across operations', () => {
      // Add
      rows.push(normalizeRow({
        'תיאור': 'Voucher 1',
        'סכום מקורי': '100',
        'סכום נוכחי': '100',
      }));
      updateCSVData(rows);

      // Edit
      rows[0]['סכום נוכחי'] = '80';
      rows[0] = normalizeRow(rows[0]);
      updateCSVData(rows);

      // Add another
      rows.push(normalizeRow({
        'תיאור': 'Voucher 2',
        'סכום מקורי': '200',
        'סכום נוכחי': '200',
      }));
      updateCSVData(rows);

      const saved = loadCSVData();
      expect(saved.length).toBe(2);
      expect(saved[0]['סכום נוכחי']).toBe('80');
      expect(saved[1]['תיאור']).toBe('Voucher 2');
    });
  });

  describe('validation in CRUD operations', () => {
    it('should validate before adding', () => {
      const invalid = normalizeRow({
        'תיאור': '',
        'סכום מקורי': '100',
        'סכום נוכחי': '100',
      });
      expect(invalid._valid).toBe(false);
    });

    it('should validate after editing', () => {
      const voucher = normalizeRow({
        'תיאור': 'Valid',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'ABC',
      });
      rows.push(voucher);

      // Make it invalid
      rows[0]['תיאור'] = '';
      rows[0] = normalizeRow(rows[0]);
      expect(rows[0]._valid).toBe(false);
    });

    it('should allow valid vouchers to be saved', () => {
      const valid = normalizeRow({
        'תיאור': 'Valid Voucher',
        'סכום מקורי': '100',
        'סכום נוכחי': '80',
        'קוד': 'ABC123',
      });
      rows.push(valid);
      updateCSVData(rows);

      expect(rows[0]._valid).toBe(true);
      const saved = loadCSVData();
      expect(saved.length).toBe(1);
    });
  });
});

