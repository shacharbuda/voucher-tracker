/**
 * UI rendering and dialog management
 */

import { validate } from "./validation.js";

/**
 * Formats a number as money (2 decimal places)
 */
export function fmtMoney(x) {
  if (x === "—") return x;
  if (!Number.isFinite(x)) return "—";
  return `${x.toFixed(2)}`;
}

/**
 * Escapes HTML special characters
 */
export function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/**
 * Converts URLs in text to clickable links
 */
function makeLinksClickable(text) {
  if (!text) return text;
  const urlRegex = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  // Find all URLs and their positions
  while ((match = urlRegex.exec(text)) !== null) {
    // Add text before the URL (escaped)
    if (match.index > lastIndex) {
      parts.push(escapeHtml(text.substring(lastIndex, match.index)));
    }
    // Add the URL as a clickable link
    const url = match[0];
    parts.push(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`);
    lastIndex = match.index + url.length;
  }

  // Add remaining text after last URL (escaped)
  if (lastIndex < text.length) {
    parts.push(escapeHtml(text.substring(lastIndex)));
  }

  return parts.length > 0 ? parts.join('') : escapeHtml(text);
}

/**
 * Sets status message as a toast notification
 */
let currentToast = null;
let toastTimeout = null;

export function setStatus(html, isError = false) {
  // Remove existing toast if any
  if (currentToast) {
    currentToast.classList.add("fade-out");
    setTimeout(() => {
      if (currentToast && currentToast.parentNode) {
        currentToast.parentNode.removeChild(currentToast);
      }
      currentToast = null;
    }, 300);
  }

  if (toastTimeout) {
    clearTimeout(toastTimeout);
    toastTimeout = null;
  }

  // Create new toast
  const toast = document.createElement("div");
  toast.className = `toast ${isError ? "error" : ""}`;
  toast.innerHTML = html;

  document.body.appendChild(toast);
  currentToast = toast;

  // Auto-dismiss after 3.5 seconds
  toastTimeout = setTimeout(() => {
    if (currentToast === toast) {
      toast.classList.add("fade-out");
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
        if (currentToast === toast) {
          currentToast = null;
        }
      }, 300);
    }
    toastTimeout = null;
  }, 3500);
}

/**
 * Gets all column names from rows (excluding internal fields)
 */
function getAllColumns(rows) {
  if (!rows || rows.length === 0) return [];
  const internalFields = new Set(["_orig", "_curr", "_used", "_valid"]);
  const allKeys = new Set();
  for (const r of rows) {
    for (const key of Object.keys(r)) {
      if (!internalFields.has(key)) {
        allKeys.add(key);
      }
    }
  }
  return Array.from(allKeys);
}

/**
 * Renders the voucher table
 */
export function renderTable(rows, query, filterValue, includeSpent) {
  const table = document.getElementById("tbl");
  const thead = table?.querySelector("thead");
  const tbody = table?.querySelector("tbody");
  if (!table || !thead || !tbody) return;

  // Get all columns from the data
  const allColumns = getAllColumns(rows);

  // Update table header dynamically
  const headerRow = thead.querySelector("tr");
  if (headerRow) {
    headerRow.innerHTML = "";
    for (const col of allColumns) {
      const th = document.createElement("th");
      th.className = col === "סכום מקורי" || col === "סכום נוכחי" ? "nowrap" : "";
      th.textContent = col;
      headerRow.appendChild(th);
    }
    // Always add calculated "נוצל" column (it's not in CSV, it's calculated)
    const usedTh = document.createElement("th");
    usedTh.className = "nowrap";
    usedTh.textContent = "נוצל";
    headerRow.appendChild(usedTh);
    // Add status column
    const statusTh = document.createElement("th");
    statusTh.className = "nowrap";
    statusTh.textContent = "סטטוס";
    headerRow.appendChild(statusTh);
    // Add actions column
    const actionsTh = document.createElement("th");
    actionsTh.className = "nowrap";
    actionsTh.textContent = "פעולות";
    headerRow.appendChild(actionsTh);
  }

  tbody.innerHTML = "";

  const filtered = rows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => {
      // Default: don't show spent vouchers (current = 0)
      const isSpent = Number.isFinite(r._curr) && r._curr === 0;
      if (isSpent && !includeSpent) return false;

      if (query) {
        const hay = Object.values(r)
          .filter((v) => v !== null && v !== undefined && String(v).trim() !== "")
          .map((v) => String(v))
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (filterValue === "active") return Number.isFinite(r._curr) && r._curr > 0;
      if (filterValue === "invalid") return !r._valid;
      return true;
    });

  // Helper function to render a single voucher row
  function renderVoucherRow(r, idx, isGroupItem = false) {
    const v = validate(r);
    const statusTxt = v.ok ? "תקין" : "לא תקין";
    const pillCls = v.ok ? "pill good" : "pill bad";

    const tr = document.createElement("tr");
    const isSpent = Number.isFinite(r._curr) && r._curr === 0;
    if (isSpent) tr.classList.add("spent");
    if (isGroupItem) tr.classList.add("group-item");

    // Render all columns
    let rowHTML = "";
    for (const col of allColumns) {
      let value = r[col] ?? "";
      let cellClass = "";

      // Special handling for numeric columns - use internal calculated values
      if (col === "סכום מקורי") {
        value = fmtMoney(Number.isFinite(r._orig) ? r._orig : "—");
        cellClass = "nowrap";
      } else if (col === "סכום נוכחי") {
        value = fmtMoney(Number.isFinite(r._curr) ? r._curr : "—");
        cellClass = "nowrap";
      } else {
        // For text columns, truncate long messages and make links clickable
        if (col === "הודעה מלאה" && String(value).length > 220) {
          value = makeLinksClickable(String(value).slice(0, 220)) + "…";
        } else {
          value = makeLinksClickable(String(value));
        }
      }

      rowHTML += `<td class="${cellClass}" data-label="${escapeHtml(col)}">${value}</td>`;
    }

    // Always add calculated "נוצל" column (it's not in CSV, it's calculated)
    const used = fmtMoney(Number.isFinite(r._used) ? r._used : "—");
    rowHTML += `<td class="nowrap" data-label="נוצל">${used}</td>`;

    // Add status column
    rowHTML += `<td class="nowrap" data-label="סטטוס"><span class="${pillCls}">${statusTxt}</span></td>`;

    // Add actions column
    rowHTML += `<td class="nowrap" data-label="פעולות">
      <div style="display:flex; gap:4px; justify-content:flex-end;">
        <button class="btn-icon-small" data-action="edit" data-index="${idx}" title="ערוך">✏️</button>
        <button class="btn-icon-small" data-action="delete" data-index="${idx}" title="מחק">🗑️</button>
      </div>
    </td>`;

    tr.innerHTML = rowHTML;

    // Keep the row click for opening the usage dialog
    const cells = tr.querySelectorAll("td:not(:last-child)");
    cells.forEach(cell => {
      cell.addEventListener("click", () => {
        if (window.openDialog) window.openDialog(idx);
      });
    });

    // Handle edit/delete button clicks
    tr.querySelector('[data-action="edit"]')?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (window.openEditDialog) window.openEditDialog(idx);
    });

    tr.querySelector('[data-action="delete"]')?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (window.deleteVoucher) window.deleteVoucher(idx);
    });

    return tr;
  }

  // Group vouchers by title (תיאור)
  const groups = new Map();
  const ungrouped = [];

  for (const { r, idx } of filtered) {
    const title = (r["תיאור"] && String(r["תיאור"]).trim()) || "(ללא תיאור)";
    if (!groups.has(title)) {
      groups.set(title, []);
    }
    groups.get(title).push({ r, idx });
  }

  // Separate groups with multiple items from single items
  const multiItemGroups = new Map();
  for (const [title, groupItems] of groups) {
    if (groupItems.length > 1) {
      multiItemGroups.set(title, groupItems);
    } else {
      ungrouped.push(...groupItems);
    }
  }

  // Helper function to get current sum for sorting
  function getCurrentSum(item) {
    if (item.groupSum !== undefined) {
      // It's a group
      return item.groupSum;
    }
    // It's a single voucher
    return Number.isFinite(item.r._curr) ? item.r._curr : 0;
  }

  // Helper function to get title for sorting
  function getTitle(item) {
    if (item.title !== undefined) {
      // It's a group
      return item.title;
    }
    // It's a single voucher
    return (item.r["תיאור"] && String(item.r["תיאור"]).trim()) || "(ללא תיאור)";
  }

  // Prepare items for sorting (ungrouped + groups)
  const itemsToSort = [];

  // Add ungrouped items
  for (const { r, idx } of ungrouped) {
    itemsToSort.push({ type: "single", r, idx });
  }

  // Add groups with their sums
  for (const [title, groupItems] of multiItemGroups) {
    // Calculate group sum
    let groupSum = 0;
    for (const { r } of groupItems) {
      if (Number.isFinite(r._curr)) {
        groupSum += r._curr;
      }
    }
    groupSum = Math.round(groupSum * 100) / 100; // Round to 2 decimals

    // Sort items within the group by current sum (descending), then alphabetically by title
    groupItems.sort((a, b) => {
      const sumA = Number.isFinite(a.r._curr) ? a.r._curr : 0;
      const sumB = Number.isFinite(b.r._curr) ? b.r._curr : 0;
      if (sumB !== sumA) {
        return sumB - sumA; // Descending by sum
      }
      // Secondary sort: alphabetically by title
      const titleA = (a.r["תיאור"] && String(a.r["תיאור"]).trim()) || "";
      const titleB = (b.r["תיאור"] && String(b.r["תיאור"]).trim()) || "";
      return titleA.localeCompare(titleB, "he");
    });

    itemsToSort.push({ type: "group", title, groupItems, groupSum });
  }

  // Sort all items by current sum (descending), then alphabetically by title
  itemsToSort.sort((a, b) => {
    const sumA = getCurrentSum(a);
    const sumB = getCurrentSum(b);
    if (sumB !== sumA) {
      return sumB - sumA; // Descending by sum
    }
    // Secondary sort: alphabetically by title
    const titleA = getTitle(a);
    const titleB = getTitle(b);
    return titleA.localeCompare(titleB, "he");
  });

  // Render sorted items
  for (const item of itemsToSort) {
    if (item.type === "single") {
      // Render ungrouped item
      const tr = renderVoucherRow(item.r, item.idx, false);
      tbody.appendChild(tr);
    } else {
      // Render group
      const { title, groupItems, groupSum } = item;

      // Create group header row
      const groupHeaderTr = document.createElement("tr");
      groupHeaderTr.className = "group-header";
      let groupHeaderHTML = "";
      const colCount = allColumns.length + 3; // +2 for "נוצל" and "סטטוס" columns, +1 for "פעולות"

      // First column: title with group sum
      groupHeaderHTML += `<td colspan="${colCount}" class="group-header-cell" data-label="קבוצה">`;
      groupHeaderHTML += `<strong>${escapeHtml(title)}</strong>`;
      groupHeaderHTML += ` <span class="group-sum">(סכום נוכחי: ${fmtMoney(groupSum)})</span>`;
      groupHeaderHTML += `</td>`;

      groupHeaderTr.innerHTML = groupHeaderHTML;
      tbody.appendChild(groupHeaderTr);

      // Render vouchers in this group (already sorted)
      for (const { r, idx } of groupItems) {
        const tr = renderVoucherRow(r, idx, true);
        tbody.appendChild(tr);
      }
    }
  }

  const okCount = rows.filter((r) => r._valid).length;
  setStatus(
    `נטענו <b>${rows.length}</b> שוברים. תקינים: <b>${okCount}</b>, לא תקינים: <b>${rows.length - okCount}</b>.`
  );
}

/**
 * Opens the voucher edit dialog
 */
export function openDialog(idx, rows, onUpdate) {
  const dlg = document.getElementById("dlg");
  const dlgTitle = document.getElementById("dlgTitle");
  const dlgMeta = document.getElementById("dlgMeta");
  const dlgErr = document.getElementById("dlgErr");
  const dlgBody = document.querySelector(".dlg-b");
  const dlgCurrentSum = document.getElementById("dlgCurrentSumValue");
  const dlgContent = document.getElementById("dlgContent");
  const toggleUpdateMode = document.getElementById("toggleUpdateMode");
  const updateModeLabel = document.getElementById("updateModeLabel");
  const updateModeDesc = document.getElementById("updateModeDesc");
  const updateInputLabel = document.getElementById("updateInputLabel");
  const inpUpdate = document.getElementById("inpUpdate");

  if (!dlg || !dlgTitle || !dlgMeta || !dlgErr || !dlgBody || !dlgCurrentSum || !dlgContent ||
      !toggleUpdateMode || !updateModeLabel || !updateModeDesc || !updateInputLabel || !inpUpdate) return;

  const r = rows[idx];
  const v = validate(r);

  // Show current sum prominently
  dlgCurrentSum.textContent = fmtMoney(Number.isFinite(r._curr) ? r._curr : "—");

  // Title should always be "תיאור" (title/description)
  const titleText = r["תיאור"] && String(r["תיאור"]).trim()
    ? String(r["תיאור"]).trim()
    : "(ללא תיאור)";
  dlgTitle.textContent = titleText;

  // Content area: prioritize by code, description, full message, etc.
  let contentHTML = "";

  // Priority 1: Code or Link
  if (r["קוד"] && String(r["קוד"]).trim()) {
    const code = String(r["קוד"]).trim();
    contentHTML += `
      <div class="card" style="margin-bottom:12px;">
        <div class="muted small" style="margin-bottom:6px;">קוד</div>
        <div>${escapeHtml(code)}</div>
      </div>
    `;
  }
  if (r["לינק "] && String(r["לינק "]).trim()) {
    const link = String(r["לינק "]).trim();
    const linkHtml = /^https?:\/\//i.test(link)
      ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link)}</a>`
      : escapeHtml(link);
    contentHTML += `
      <div class="card" style="margin-bottom:12px;">
        <div class="muted small" style="margin-bottom:6px;">לינק</div>
        <div>${linkHtml}</div>
      </div>
    `;
  }

  // Priority 2: Description (if not already shown as title)
  if (r["תיאור"] && String(r["תיאור"]).trim()) {
    const desc = String(r["תיאור"]).trim();
    contentHTML += `
      <div class="card" style="margin-bottom:12px;">
        <div class="muted small" style="margin-bottom:6px;">תיאור</div>
        <div>${makeLinksClickable(desc)}</div>
      </div>
    `;
  }

  // Priority 3: Full message
  if (r["הודעה מלאה"] && String(r["הודעה מלאה"]).trim()) {
    const msg = String(r["הודעה מלאה"]).trim();
    contentHTML += `
      <div class="card" style="margin-bottom:12px;">
        <div class="muted small" style="margin-bottom:6px;">הודעה מלאה</div>
        <div style="width:100%; min-height:80px; padding:12px; border:1px solid #ddd; border-radius:10px; font-size:14px; font-family:inherit; box-sizing:border-box; white-space:pre-wrap; word-wrap:break-word;">${makeLinksClickable(msg)}</div>
      </div>
    `;
  }
  dlgMeta.textContent = `מקורי: ${fmtMoney(r._orig)} | נוכחי: ${fmtMoney(r._curr)} | נוצל: ${fmtMoney(r._used)}`;

  // Get all other non-empty fields (excluding internal and already displayed)
  const internalFields = new Set(["_orig", "_curr", "_used", "_valid"]);
  const excludedFromDetails = new Set(["תיאור", "סכום מקורי", "סכום נוכחי", "נוצל", "הודעה מלאה", "קוד", "לינק "]);
  const nonEmptyFields = [];

  for (const key of Object.keys(r)) {
    if (internalFields.has(key) || excludedFromDetails.has(key)) continue;
    const value = r[key];
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      nonEmptyFields.push({ key, value: String(value).trim() });
    }
  }

  // Add other fields if any
  if (nonEmptyFields.length > 0) {
    contentHTML += '<div class="card"><div class="muted small" style="margin-bottom:8px; font-weight:600;">פרטים נוספים:</div>';
    for (const { key, value } of nonEmptyFields) {
      contentHTML += `
        <div style="margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid #f0f0f0;">
          <div class="muted small" style="margin-bottom:4px;">${escapeHtml(key)}</div>
          <div>${makeLinksClickable(value)}</div>
        </div>
      `;
    }
    contentHTML += '</div>';
  }

  dlgContent.innerHTML = contentHTML;

  // Reset toggle to "remaining" mode (default)
  toggleUpdateMode.checked = false;
  updateModeLabel.textContent = 'עדכון לפי "כמה נשאר"';
  updateModeDesc.textContent = 'תעדכן את הסכום הנוכחי (נשאר). נוצל יחושב אוטומטית.';
  updateInputLabel.textContent = 'נשאר (סכום נוכחי)';
  inpUpdate.value = Number.isFinite(r._curr) ? r._curr : "";

  // Update toggle handler - use current row data from stored index
  toggleUpdateMode.onchange = () => {
    const currentIdx = dlg._selectedIndex;
    const currentRows = dlg._rows;
    if (currentIdx === undefined || currentIdx < 0 || !currentRows) return;
    const currentRow = currentRows[currentIdx];

    if (toggleUpdateMode.checked) {
      // "Used" mode
      updateModeLabel.textContent = 'עדכון לפי "כמה נוצל"';
      updateModeDesc.textContent = 'תעדכן כמה נוצל עד עכשיו. סכום נוכחי יחושב.';
      updateInputLabel.textContent = 'נוצל עד עכשיו';
      inpUpdate.value = Number.isFinite(currentRow._used) ? currentRow._used : "";
    } else {
      // "Remaining" mode
      updateModeLabel.textContent = 'עדכון לפי "כמה נשאר"';
      updateModeDesc.textContent = 'תעדכן את הסכום הנוכחי (נשאר). נוצל יחושב אוטומטית.';
      updateInputLabel.textContent = 'נשאר (סכום נוכחי)';
      inpUpdate.value = Number.isFinite(currentRow._curr) ? currentRow._curr : "";
    }
  };

  dlgErr.innerHTML = v.ok
    ? ""
    : `<div class="card warn"><span class="bad">שורה לא תקינה:</span>
      ${v.missing.length ? `<div class="small">חסר: ${v.missing.join(", ")}</div>` : ""}
      ${v.numericBad.length ? `<div class="small">מספרים לא תקינים: ${v.numericBad.join(", ")}</div>` : ""}
    </div>`;

  // Store callback, index, and rows for dialog actions
  dlg._selectedIndex = idx;
  dlg._onUpdate = onUpdate;
  dlg._rows = rows;

  dlg.showModal();
}

/**
 * Closes the dialog
 */
export function closeDialog() {
  const dlg = document.getElementById("dlg");
  if (dlg) {
    dlg.close();
    if (dlg._selectedIndex !== undefined) delete dlg._selectedIndex;
    if (dlg._onUpdate) delete dlg._onUpdate;
    if (dlg._rows) delete dlg._rows;
  }
}

/**
 * Updates dialog display after a change
 */
export function updateDialogDisplay(rows, idx) {
  const dlg = document.getElementById("dlg");
  const dlgMeta = document.getElementById("dlgMeta");
  const dlgCurrentSum = document.getElementById("dlgCurrentSumValue");
  const toggleUpdateMode = document.getElementById("toggleUpdateMode");
  const inpUpdate = document.getElementById("inpUpdate");

  if (!dlg || !dlgMeta || !dlgCurrentSum || !toggleUpdateMode || !inpUpdate) return;

  const r = rows[idx];
  dlgMeta.textContent = `מקורי: ${fmtMoney(r._orig)} | נוכחי: ${fmtMoney(r._curr)} | נוצל: ${fmtMoney(r._used)}`;
  dlgCurrentSum.textContent = fmtMoney(Number.isFinite(r._curr) ? r._curr : "—");

  // Update input based on current mode
  if (toggleUpdateMode.checked) {
    inpUpdate.value = Number.isFinite(r._used) ? r._used : "";
  } else {
    inpUpdate.value = Number.isFinite(r._curr) ? r._curr : "";
  }
}

/**
 * Shows an error message in the dialog
 */
export function showDialogError(message) {
  const dlgErr = document.getElementById("dlgErr");
  if (dlgErr) {
    dlgErr.innerHTML = `<div class="card warn"><span class="bad">${message}</span></div>`;
  }
}

/**
 * Clears the dialog error message
 */
export function clearDialogError() {
  const dlgErr = document.getElementById("dlgErr");
  if (dlgErr) {
    dlgErr.innerHTML = "";
  }
}

/**
 * Opens the edit/add voucher dialog
 */
export function openEditDialog(rows, idx = null, onSave) {
  const dlgEdit = document.getElementById("dlgEdit");
  const dlgEditTitle = document.getElementById("dlgEditTitle");
  const dlgEditErr = document.getElementById("dlgEditErr");
  const inpEditDescription = document.getElementById("inpEditDescription");
  const inpEditOriginal = document.getElementById("inpEditOriginal");
  const inpEditCurrent = document.getElementById("inpEditCurrent");
  const inpEditCode = document.getElementById("inpEditCode");
  const inpEditLink = document.getElementById("inpEditLink");
  const inpEditFullMessage = document.getElementById("inpEditFullMessage");

  if (!dlgEdit || !dlgEditTitle || !dlgEditErr || !inpEditDescription || !inpEditOriginal ||
      !inpEditCurrent || !inpEditCode || !inpEditLink || !inpEditFullMessage) return;

  // Clear error
  dlgEditErr.innerHTML = "";

  if (idx !== null && idx >= 0 && idx < rows.length) {
    // Edit mode
    const r = rows[idx];
    dlgEditTitle.textContent = "ערוך שובר";
    inpEditDescription.value = r["תיאור"] ?? "";
    inpEditOriginal.value = Number.isFinite(r._orig) ? r._orig : (r["סכום מקורי"] ?? "");
    inpEditCurrent.value = Number.isFinite(r._curr) ? r._curr : (r["סכום נוכחי"] ?? "");
    inpEditCode.value = r["קוד"] ?? "";
    inpEditLink.value = r["לינק "] ?? "";
    inpEditFullMessage.value = r["הודעה מלאה"] ?? "";
    dlgEdit._isEdit = true;
    dlgEdit._editIndex = idx;
  } else {
    // Add mode
    dlgEditTitle.textContent = "הוסף שובר";
    inpEditDescription.value = "";
    inpEditOriginal.value = "";
    inpEditCurrent.value = "";
    inpEditCode.value = "";
    inpEditLink.value = "";
    inpEditFullMessage.value = "";
    dlgEdit._isEdit = false;
    dlgEdit._editIndex = null;
  }

  dlgEdit._rows = rows;
  dlgEdit._onSave = onSave;
  dlgEdit.showModal();
}

/**
 * Closes the edit dialog
 */
export function closeEditDialog() {
  const dlgEdit = document.getElementById("dlgEdit");
  if (dlgEdit) {
    dlgEdit.close();
    if (dlgEdit._isEdit !== undefined) delete dlgEdit._isEdit;
    if (dlgEdit._editIndex !== undefined) delete dlgEdit._editIndex;
    if (dlgEdit._rows) delete dlgEdit._rows;
    if (dlgEdit._onSave) delete dlgEdit._onSave;
  }
}

/**
 * Shows an error message in the edit dialog
 */
export function showEditDialogError(message) {
  const dlgEditErr = document.getElementById("dlgEditErr");
  if (dlgEditErr) {
    dlgEditErr.innerHTML = `<div class="card warn"><span class="bad">${message}</span></div>`;
  }
}

/**
 * Clears the edit dialog error message
 */
export function clearEditDialogError() {
  const dlgEditErr = document.getElementById("dlgEditErr");
  if (dlgEditErr) {
    dlgEditErr.innerHTML = "";
  }
}

