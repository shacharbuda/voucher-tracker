/**
 * Validation utilities for voucher data
 */

export const REQUIRED_FIELDS = ["תיאור", "סכום נוכחי", "סכום מקורי", "הודעה מלאה"];

/**
 * Converts a value to a number, handling currency symbols and commas
 */
export function toNumber(x) {
  if (x === null || x === undefined) return NaN;
  const s = String(x)
    .trim()
    .replace(/[₪,]/g, "") // remove currency sign and commas
    .replace(/\s+/g, " ");
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Validates a voucher row object
 */
export function validate(obj) {
  const missing = [];
  for (const k of REQUIRED_FIELDS) {
    const v = obj[k];
    if (v === undefined || v === null || String(v).trim() === "") missing.push(k);
  }
  const orig = toNumber(obj["סכום מקורי"]);
  const curr = toNumber(obj["סכום נוכחי"]);
  const numericBad = [];
  if (!Number.isFinite(orig)) numericBad.push("סכום מקורי");
  if (!Number.isFinite(curr)) numericBad.push("סכום נוכחי");
  const ok = missing.length === 0 && numericBad.length === 0;
  return { ok, missing, numericBad };
}

/**
 * Calculates how much has been used from a voucher
 */
export function calcUsed(obj) {
  if (!Number.isFinite(obj._orig) || !Number.isFinite(obj._curr)) return NaN;
  const used = obj._orig - obj._curr;
  return Math.max(0, round2(used));
}

/**
 * Rounds a number to 2 decimal places
 */
export function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Generates a stable key for a voucher row
 */
export function keyFor(row) {
  return (row["תיאור"] ?? "") + "||" + (row["הודעה מלאה"] ?? "");
}

/**
 * Normalizes a raw row object, applying overrides if available
 */
export function normalizeRow(raw, overrides = {}) {
  const obj = { ...raw };

  // trim all string fields
  for (const k of Object.keys(obj)) {
    if (typeof obj[k] === "string") obj[k] = obj[k].trim();
  }

  obj._orig = toNumber(obj["סכום מקורי"]);
  obj._curr = toNumber(obj["סכום נוכחי"]);
  obj._valid = validate(obj).ok;

  // apply overrides if exist
  const key = keyFor(obj);
  const ov = overrides[key];
  if (ov && Number.isFinite(ov.current)) {
    obj._curr = ov.current;
  }

  obj._used = calcUsed(obj);
  return obj;
}

