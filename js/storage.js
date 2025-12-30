/**
 * LocalStorage management for voucher overrides
 */

import { keyFor, round2 } from "./validation.js";

const STORAGE_KEY = "voucher_web_simple_v1";
const CSV_DATA_KEY = "voucher_web_csv_data_v1";

/**
 * Loads voucher overrides from localStorage
 */
export function loadOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

/**
 * Saves voucher overrides to localStorage
 */
export function saveOverrides(overrides) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
}

/**
 * Clears all stored overrides
 */
export function clearOverrides() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Persists an override for a specific voucher row
 */
export function persistOverride(row, newCurrent, overrides) {
  const key = keyFor(row);
  overrides[key] = {
    current: round2(newCurrent),
    updatedAt: new Date().toISOString(),
  };
  saveOverrides(overrides);
  return overrides;
}

/**
 * Saves CSV data (raw objects) to localStorage
 */
export function saveCSVData(objects) {
  try {
    localStorage.setItem(CSV_DATA_KEY, JSON.stringify(objects));
  } catch (e) {
    console.error("Failed to save CSV data:", e);
  }
}

/**
 * Loads CSV data (raw objects) from localStorage
 */
export function loadCSVData() {
  try {
    const raw = localStorage.getItem(CSV_DATA_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch (e) {
    console.error("Failed to load CSV data:", e);
    return null;
  }
}

/**
 * Clears CSV data from localStorage
 */
export function clearCSVData() {
  localStorage.removeItem(CSV_DATA_KEY);
}

/**
 * Updates CSV data in localStorage from normalized rows
 */
export function updateCSVData(rows) {
  try {
    // Convert normalized rows back to raw objects (without internal fields)
    const rawObjects = rows.map(r => {
      const obj = {};
      // Copy all non-internal fields
      for (const key of Object.keys(r)) {
        if (!key.startsWith("_")) {
          obj[key] = r[key];
        }
      }
      return obj;
    });
    localStorage.setItem(CSV_DATA_KEY, JSON.stringify(rawObjects));
  } catch (e) {
    console.error("Failed to update CSV data:", e);
  }
}

