/**
 * Main application logic
 */

import { REQUIRED_FIELDS, normalizeRow, validate, toNumber, round2, calcUsed, keyFor } from "./validation.js";
import { parseCSV, rowsToObjects, exportToCSV, downloadCSV } from "./csv.js";
import { loadOverrides, clearOverrides, persistOverride, saveCSVData, loadCSVData, clearCSVData } from "./storage.js";
import { setStatus, renderTable, openDialog, closeDialog, updateDialogDisplay, showDialogError, clearDialogError } from "./ui.js";

// DOM elements
const $ = (id) => document.getElementById(id);

const showSpent = $("showSpent");
const file = $("file");
const q = $("q");
const filter = $("filter");

const dlg = $("dlg");
const inpUpdate = $("inpUpdate");
const toggleUpdateMode = $("toggleUpdateMode");

// Application state
let rows = []; // array of normalized row objects
let overrides = loadOverrides(); // map key -> { used, remaining, current, updatedAt }

/**
 * Applies an update to the current voucher amount
 */
function applyUpdateCurrent(newCurrent, selectedIndex) {
  const r = rows[selectedIndex];
  if (!Number.isFinite(r._orig)) {
    showDialogError("אי אפשר לעדכן: סכום מקורי לא מספר.");
    return false;
  }
  if (!Number.isFinite(newCurrent) || newCurrent < 0) {
    showDialogError("ערך לא תקין: חייב להיות מספר >= 0.");
    return false;
  }
  if (newCurrent > r._orig) {
    showDialogError("ערך לא הגיוני: נשאר גדול מהמקורי.");
    return false;
  }

  // persist and update local row
  overrides = persistOverride(r, newCurrent, overrides);
  r._curr = round2(newCurrent);
  r._used = calcUsed(r);
  r["סכום נוכחי"] = String(r._curr);

  updateDialogDisplay(rows, selectedIndex);
  clearDialogError();
  render();
  return true;
}

/**
 * Opens the dialog for editing a voucher
 */
function handleOpenDialog(idx) {
  openDialog(idx, rows, () => {
    // Callback for when dialog needs to update
    render();
  });
}

// Make it available globally for the table row click handlers
window.openDialog = handleOpenDialog;

/**
 * Renders the entire UI
 */
function render() {
  const query = q.value.trim().toLowerCase();
  const f = filter.value;
  const includeSpent = !!showSpent.checked;
  renderTable(rows, query, f, includeSpent);
}

// Event handlers
$("dlgClose")?.addEventListener("click", closeDialog);

function handleUpdate() {
  const selectedIndex = dlg?._selectedIndex;
  if (selectedIndex === undefined || selectedIndex < 0) return;
  const r = rows[selectedIndex];
  const val = toNumber(inpUpdate.value);

  if (!Number.isFinite(r._orig)) {
    showDialogError("אי אפשר לעדכן: סכום מקורי לא מספר.");
    return;
  }

  if (!Number.isFinite(val) || val < 0) {
    showDialogError("ערך לא תקין: חייב להיות מספר >= 0.");
    return;
  }

  if (toggleUpdateMode?.checked) {
    // "Used" mode - convert used to current
    if (val > r._orig) {
      showDialogError("ערך לא הגיוני: נוצל גדול מהמקורי.");
      return;
    }
    const newCurrent = round2(r._orig - val);
    applyUpdateCurrent(newCurrent, selectedIndex);
  } else {
    // "Remaining" mode - use value directly as current
    if (val > r._orig) {
      showDialogError("ערך לא הגיוני: נשאר גדול מהמקורי.");
      return;
    }
    applyUpdateCurrent(val, selectedIndex);
  }
}

$("btnSetUpdate")?.addEventListener("click", handleUpdate);

// Allow Enter key to submit
inpUpdate?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    handleUpdate();
  }
});

$("btnMarkSpent")?.addEventListener("click", () => {
  const selectedIndex = dlg?._selectedIndex;
  if (selectedIndex === undefined || selectedIndex < 0) return;
  applyUpdateCurrent(0, selectedIndex);
});

$("btnReset")?.addEventListener("click", () => {
  const selectedIndex = dlg?._selectedIndex;
  if (selectedIndex === undefined || selectedIndex < 0) return;
  const r = rows[selectedIndex];
  if (!Number.isFinite(r._orig)) return;
  applyUpdateCurrent(r._orig, selectedIndex);
});

q?.addEventListener("input", render);
filter?.addEventListener("change", render);
showSpent?.addEventListener("change", render);

$("btnClear")?.addEventListener("click", () => {
  rows = [];
  overrides = {};
  clearOverrides();
  clearCSVData();
  file.value = ""; // Clear file input
  const fileLabel = document.querySelector(".file-input-label");
  if (fileLabel) {
    fileLabel.textContent = "בחר קובץ";
  }
  const tbody = $("tbl")?.querySelector("tbody");
  if (tbody) tbody.innerHTML = "";
  setStatus("נוקה. העלה CSV כדי להתחיל מחדש.");
});

$("btnExport")?.addEventListener("click", () => {
  if (!rows.length) return;
  const csvContent = exportToCSV(rows);
  downloadCSV(csvContent, "vouchers_export.csv");
});

file?.addEventListener("change", async () => {
  const f = file.files?.[0];
  if (!f) return;

  // Update file input label
  const fileLabel = document.querySelector(".file-input-label");
  if (fileLabel) {
    fileLabel.textContent = f.name;
  }

  const text = await f.text();
  const grid = parseCSV(text);
  const { headers, objects } = rowsToObjects(grid);

  // quick header check
  const missingHeaders = REQUIRED_FIELDS.filter((h) => !headers.includes(h));
  const hasLink = headers.includes("לינק ");
  const hasCode = headers.includes("קוד");
  const hasFullMessage = headers.includes("הודעה מלאה");
  const hasOptionalField = hasLink || hasCode || hasFullMessage;

  if (missingHeaders.length || !hasOptionalField) {
    const missing = [...missingHeaders];
    if (!hasOptionalField) {
      missing.push("לינק / קוד / הודעה מלאה (לפחות אחד)");
    }
    setStatus(
      `<span class="bad">CSV לא מתאים.</span><br/>
       חסרות כותרות חובה: <b>${missing.join(", ")}</b><br/>
       נמצאו כותרות: ${headers.map((h) => `<span class="pill">${h}</span>`).join(" ")}`,
      true
    );
    rows = [];
    clearCSVData(); // Clear invalid CSV data
    const tbody = $("tbl")?.querySelector("tbody");
    if (tbody) tbody.innerHTML = "";
    return;
  }

  // Save CSV data to localStorage
  saveCSVData(objects);

  rows = objects.map((obj) => normalizeRow(obj, overrides));
  render();
  setStatus(`נטען CSV עם ${rows.length} שורות.`);
});

// Initialize - try to load saved CSV data
const savedObjects = loadCSVData();
if (savedObjects && savedObjects.length > 0) {
  // Reconstruct headers from first object keys
  const firstObj = savedObjects[0];
  const headers = Object.keys(firstObj);

  // Validate headers
  const missingHeaders = REQUIRED_FIELDS.filter((h) => !headers.includes(h));
  const hasLink = headers.includes("לינק ");
  const hasCode = headers.includes("קוד");
  const hasFullMessage = headers.includes("הודעה מלאה");
  const hasOptionalField = hasLink || hasCode || hasFullMessage;

  if (missingHeaders.length === 0 && hasOptionalField) {
    // Valid saved data - load it
    rows = savedObjects.map((obj) => normalizeRow(obj, overrides));
    render();
    setStatus(`נטען CSV שמור עם ${rows.length} שורות.`);
  } else {
    // Invalid saved data - clear it
    clearCSVData();
    setStatus(
      'העלה CSV כדי להתחיל. אם אתה מצפה שזה יעבוד על "CSV ישראלי" עם ; כמפריד—זה לא. (עדיין). 😉'
    );
  }
} else {
  setStatus(
    'העלה CSV כדי להתחיל. אם אתה מצפה שזה יעבוד על "CSV ישראלי" עם ; כמפריד—זה לא. (עדיין). 😉'
  );
}

