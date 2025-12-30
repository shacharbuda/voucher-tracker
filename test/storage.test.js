/**
 * Tests for storage.js
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadOverrides,
  saveOverrides,
  clearOverrides,
  persistOverride,
  saveCSVData,
  loadCSVData,
  clearCSVData,
  updateCSVData,
} from '../js/storage.js';
import { keyFor } from '../js/validation.js';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('overrides', () => {
    it('should load empty overrides when none exist', () => {
      const overrides = loadOverrides();
      expect(overrides).toEqual({});
    });

    it('should save and load overrides', () => {
      const overrides = { key1: { current: 50, updatedAt: '2024-01-01' } };
      saveOverrides(overrides);
      const loaded = loadOverrides();
      expect(loaded).toEqual(overrides);
    });

    it('should clear overrides', () => {
      const overrides = { key1: { current: 50 } };
      saveOverrides(overrides);
      clearOverrides();
      const loaded = loadOverrides();
      expect(loaded).toEqual({});
    });

    it('should persist override for a row', () => {
      const row = {
        'תיאור': 'Test Voucher',
        'הודעה מלאה': 'Message',
      };
      const overrides = {};
      const updated = persistOverride(row, 75, overrides);
      expect(updated[keyFor(row)]).toBeDefined();
      expect(updated[keyFor(row)].current).toBe(75);
      expect(updated[keyFor(row)].updatedAt).toBeDefined();
    });

    it('should handle invalid JSON gracefully', () => {
      localStorage.setItem('voucher_web_simple_v1', 'invalid json');
      const overrides = loadOverrides();
      expect(overrides).toEqual({});
    });
  });

  describe('CSV data', () => {
    it('should save and load CSV data', () => {
      const objects = [
        { 'תיאור': 'Voucher 1', 'סכום מקורי': '100' },
        { 'תיאור': 'Voucher 2', 'סכום מקורי': '200' },
      ];
      saveCSVData(objects);
      const loaded = loadCSVData();
      expect(loaded).toEqual(objects);
    });

    it('should return null when no CSV data exists', () => {
      const loaded = loadCSVData();
      expect(loaded).toBeNull();
    });

    it('should clear CSV data', () => {
      const objects = [{ 'תיאור': 'Voucher 1' }];
      saveCSVData(objects);
      clearCSVData();
      const loaded = loadCSVData();
      expect(loaded).toBeNull();
    });

    it('should update CSV data from normalized rows', () => {
      const rows = [
        {
          'תיאור': 'Voucher 1',
          'סכום מקורי': '100',
          'סכום נוכחי': '80',
          _orig: 100,
          _curr: 80,
          _used: 20,
          _valid: true,
        },
        {
          'תיאור': 'Voucher 2',
          'סכום מקורי': '200',
          'סכום נוכחי': '150',
          _orig: 200,
          _curr: 150,
          _used: 50,
          _valid: true,
        },
      ];
      updateCSVData(rows);
      const loaded = loadCSVData();
      expect(loaded).toEqual([
        { 'תיאור': 'Voucher 1', 'סכום מקורי': '100', 'סכום נוכחי': '80' },
        { 'תיאור': 'Voucher 2', 'סכום מקורי': '200', 'סכום נוכחי': '150' },
      ]);
      // Verify internal fields are not included
      expect(loaded[0]._orig).toBeUndefined();
      expect(loaded[0]._curr).toBeUndefined();
      expect(loaded[0]._valid).toBeUndefined();
    });

    it('should handle errors gracefully', () => {
      // Mock localStorage.setItem to throw an error
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = () => {
        throw new Error('Storage quota exceeded');
      };

      const objects = [{ 'תיאור': 'Voucher 1' }];
      expect(() => saveCSVData(objects)).not.toThrow();

      localStorage.setItem = originalSetItem;
    });
  });
});

