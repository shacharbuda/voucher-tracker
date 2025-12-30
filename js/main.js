/**
 * Main application logic
 */

import { REQUIRED_FIELDS, normalizeRow, validate, toNumber, round2, calcUsed, keyFor } from "./validation.js";
import { parseCSV, rowsToObjects, exportToCSV, downloadCSV } from "./csv.js";
import { loadOverrides, clearOverrides, persistOverride, saveOverrides, saveCSVData, loadCSVData, clearCSVData, updateCSVData } from "./storage.js";
import { setStatus, renderTable, openDialog, closeDialog, updateDialogDisplay, showDialogError, clearDialogError, openEditDialog, closeEditDialog, showEditDialogError, clearEditDialogError } from "./ui.js";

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
 * Handles adding a new voucher
 */
function handleAddVoucher() {
  openEditDialog(rows, null, () => {
    render();
  });
}

/**
 * Handles editing a voucher
 */
function handleEditVoucher(idx) {
  openEditDialog(rows, idx, () => {
    render();
  });
}

/**
 * Handles saving a voucher (add or edit)
 */
function handleSaveVoucher() {
  const dlgEdit = $("dlgEdit");
  if (!dlgEdit) return;

  const isEdit = dlgEdit._isEdit;
  const editIndex = dlgEdit._editIndex;
  const rows = dlgEdit._rows;

  const inpEditDescription = $("inpEditDescription");
  const inpEditOriginal = $("inpEditOriginal");
  const inpEditCurrent = $("inpEditCurrent");
  const inpEditCode = $("inpEditCode");
  const inpEditLink = $("inpEditLink");
  const inpEditFullMessage = $("inpEditFullMessage");

  if (!inpEditDescription || !inpEditOriginal || !inpEditCurrent ||
      !inpEditCode || !inpEditLink || !inpEditFullMessage) return;

  // Get values
  const description = inpEditDescription.value.trim();
  const original = toNumber(inpEditOriginal.value);
  const current = toNumber(inpEditCurrent.value);
  const code = inpEditCode.value.trim();
  const link = inpEditLink.value.trim();
  const fullMessage = inpEditFullMessage.value.trim();

  // Validate
  if (!description) {
    showEditDialogError("תיאור הוא שדה חובה");
    return;
  }

  if (!Number.isFinite(original) || original < 0) {
    showEditDialogError("סכום מקורי חייב להיות מספר >= 0");
    return;
  }

  if (!Number.isFinite(current) || current < 0) {
    showEditDialogError("סכום נוכחי חייב להיות מספר >= 0");
    return;
  }

  if (current > original) {
    showEditDialogError("סכום נוכחי לא יכול להיות גדול מסכום מקורי");
    return;
  }

  // Check that at least one of code, link, or fullMessage exists
  if (!code && !link && !fullMessage) {
    showEditDialogError("חייב למלא לפחות אחד מהשדות: קוד, לינק, או הודעה מלאה");
    return;
  }

  // Create/update voucher object
  const voucherObj = {
    "תיאור": description,
    "סכום מקורי": String(original),
    "סכום נוכחי": String(current),
  };

  if (code) voucherObj["קוד"] = code;
  if (link) voucherObj["לינק "] = link;
  if (fullMessage) voucherObj["הודעה מלאה"] = fullMessage;

  if (isEdit && editIndex !== null && editIndex >= 0 && editIndex < rows.length) {
    // Update existing voucher
    const oldRow = rows[editIndex];
    // Preserve other fields that might exist
    const updatedRow = { ...oldRow, ...voucherObj };
    rows[editIndex] = normalizeRow(updatedRow, overrides);
    setStatus("שובר עודכן בהצלחה");
  } else {
    // Add new voucher
    const newRow = normalizeRow(voucherObj, overrides);
    rows.push(newRow);
    setStatus("שובר נוסף בהצלחה");
  }

  // Save to localStorage
  updateCSVData(rows);

  clearEditDialogError();
  closeEditDialog();
  render();
}

/**
 * Handles deleting a voucher
 */
function handleDeleteVoucher(idx) {
  if (idx < 0 || idx >= rows.length) return;

  const r = rows[idx];
  const description = r["תיאור"] || "(ללא תיאור)";

  if (!confirm(`האם אתה בטוח שברצונך למחוק את השובר "${description}"?`)) {
    return;
  }

  // Remove from rows
  rows.splice(idx, 1);

  // Update localStorage
  updateCSVData(rows);

  // Clear override if exists
  const key = keyFor(r);
  if (overrides[key]) {
    delete overrides[key];
    // Re-save remaining overrides
    saveOverrides(overrides);
  }

  setStatus("שובר נמחק בהצלחה");
  render();
}

// Make functions available globally
window.openEditDialog = handleEditVoucher;
window.deleteVoucher = handleDeleteVoucher;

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

// Edit dialog event handlers
$("dlgEditClose")?.addEventListener("click", closeEditDialog);
$("btnEditCancel")?.addEventListener("click", closeEditDialog);
$("btnEditSave")?.addEventListener("click", handleSaveVoucher);

// Allow Enter key to submit in edit dialog
const inpEditDescription = $("inpEditDescription");
const inpEditOriginal = $("inpEditOriginal");
const inpEditCurrent = $("inpEditCurrent");
inpEditDescription?.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && e.ctrlKey) handleSaveVoucher();
});
inpEditOriginal?.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && e.ctrlKey) handleSaveVoucher();
});
inpEditCurrent?.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && e.ctrlKey) handleSaveVoucher();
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

$("btnAdd")?.addEventListener("click", handleAddVoucher);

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

