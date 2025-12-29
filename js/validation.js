/**
 * Validation utilities for voucher data
 */

export const REQUIRED_FIELDS = ["סכום נוכחי"];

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
 * Checks if a field has a non-empty value
 */
function hasValue(obj, fieldName) {
  const v = obj[fieldName];
  return v !== undefined && v !== null && String(v).trim() !== "";
}

/**
 * Validates a voucher row object
 * Valid if: has current sum (valid number) AND has at least one of: link, code, or full message
 */
export function validate(obj) {
  const missing = [];

  // Must have current sum
  const curr = toNumber(obj["סכום נוכחי"]);
  if (!Number.isFinite(curr)) {
    missing.push("סכום נוכחי");
  }

  // Must have at least one of: link, code, full message, or description
  const hasLink = hasValue(obj, "לינק ");
  const hasCode = hasValue(obj, "קוד");
  const hasFullMessage = hasValue(obj, "הודעה מלאה");
  const hasDescription = hasValue(obj, "תיאור");

  if (!hasLink && !hasCode && !hasFullMessage && !hasDescription) {
    missing.push("לינק / קוד / הודעה מלאה / תיאור (לפחות אחד)");
  }

  const ok = missing.length === 0;
  return { ok, missing, numericBad: [] };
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

