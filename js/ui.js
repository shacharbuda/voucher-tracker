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
 * Sets status message in the UI
 */
export function setStatus(html, isError = false) {
  const status = document.getElementById("status");
  if (status) {
    status.innerHTML = `<div class="card ${isError ? "warn" : ""}">${html}</div>`;
  }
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

  for (const { r, idx } of filtered) {
    const v = validate(r);
    const statusTxt = v.ok ? "תקין" : "לא תקין";
    const pillCls = v.ok ? "pill good" : "pill bad";

    const tr = document.createElement("tr");
    const isSpent = Number.isFinite(r._curr) && r._curr === 0;
    if (isSpent) tr.classList.add("spent");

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
        // For text columns, truncate long messages
        if (col === "הודעה מלאה" && String(value).length > 220) {
          value = escapeHtml(String(value).slice(0, 220)) + "…";
        } else {
          value = escapeHtml(String(value));
        }
      }

      rowHTML += `<td class="${cellClass}" data-label="${escapeHtml(col)}">${value}</td>`;
    }

    // Always add calculated "נוצל" column (it's not in CSV, it's calculated)
    const used = fmtMoney(Number.isFinite(r._used) ? r._used : "—");
    rowHTML += `<td class="nowrap" data-label="נוצל">${used}</td>`;

    // Add status column
    rowHTML += `<td class="nowrap" data-label="סטטוס"><span class="${pillCls}">${statusTxt}</span></td>`;

    tr.innerHTML = rowHTML;
    tr.addEventListener("click", () => {
      if (window.openDialog) window.openDialog(idx);
    });
    tbody.appendChild(tr);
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
  const dlgMsg = document.getElementById("dlgMsg");
  const dlgErr = document.getElementById("dlgErr");
  const dlgBody = document.querySelector(".dlg-b");
  const inpRemaining = document.getElementById("inpRemaining");
  const inpUsed = document.getElementById("inpUsed");

  if (!dlg || !dlgTitle || !dlgMeta || !dlgMsg || !dlgErr || !dlgBody || !inpRemaining || !inpUsed) return;

  const r = rows[idx];
  const v = validate(r);

  dlgTitle.textContent = r["תיאור"] || "(ללא תיאור)";
  dlgMeta.textContent = `מקורי: ${fmtMoney(r._orig)} | נוכחי: ${fmtMoney(r._curr)} | נוצל: ${fmtMoney(r._used)}`;

  // Get all non-empty columns (excluding internal fields and already displayed fields)
  const internalFields = new Set(["_orig", "_curr", "_used", "_valid"]);
  const excludedFromDetails = new Set(["תיאור", "סכום מקורי", "סכום נוכחי", "נוצל", "הודעה מלאה"]);
  const nonEmptyFields = [];

  for (const key of Object.keys(r)) {
    if (internalFields.has(key) || excludedFromDetails.has(key)) continue;
    const value = r[key];
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      nonEmptyFields.push({ key, value: String(value).trim() });
    }
  }

  // Update the message field
  dlgMsg.value = r["הודעה מלאה"] || "";

  // Create or update the details section showing all non-empty fields
  let detailsSection = dlgBody.querySelector(".dlg-details");
  if (!detailsSection) {
    detailsSection = document.createElement("div");
    detailsSection.className = "card dlg-details";
    detailsSection.style.marginTop = "12px";
    // Insert before the error section
    dlgBody.insertBefore(detailsSection, dlgErr);
  }

  if (nonEmptyFields.length > 0) {
    let detailsHTML = '<div class="muted small" style="margin-bottom:8px; font-weight:600;">פרטים נוספים:</div>';
    for (const { key, value } of nonEmptyFields) {
      detailsHTML += `
        <div style="margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid #f0f0f0;">
          <div class="muted small" style="margin-bottom:4px;">${escapeHtml(key)}</div>
          <div>${escapeHtml(value)}</div>
        </div>
      `;
    }
    detailsSection.innerHTML = detailsHTML;
    detailsSection.style.display = "block";
  } else {
    detailsSection.style.display = "none";
  }

  dlgErr.innerHTML = v.ok
    ? ""
    : `<div class="card warn"><span class="bad">שורה לא תקינה:</span>
      ${v.missing.length ? `<div class="small">חסר: ${v.missing.join(", ")}</div>` : ""}
      ${v.numericBad.length ? `<div class="small">מספרים לא תקינים: ${v.numericBad.join(", ")}</div>` : ""}
    </div>`;

  inpRemaining.value = Number.isFinite(r._curr) ? r._curr : "";
  inpUsed.value = Number.isFinite(r._used) ? r._used : "";

  // Store callback and index for dialog actions
  dlg._selectedIndex = idx;
  dlg._onUpdate = onUpdate;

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
  }
}

/**
 * Updates dialog display after a change
 */
export function updateDialogDisplay(rows, idx) {
  const dlg = document.getElementById("dlg");
  const dlgMeta = document.getElementById("dlgMeta");
  const inpRemaining = document.getElementById("inpRemaining");
  const inpUsed = document.getElementById("inpUsed");

  if (!dlg || !dlgMeta || !inpRemaining || !inpUsed) return;

  const r = rows[idx];
  dlgMeta.textContent = `מקורי: ${fmtMoney(r._orig)} | נוכחי: ${fmtMoney(r._curr)} | נוצל: ${fmtMoney(r._used)}`;
  inpRemaining.value = r._curr;
  inpUsed.value = r._used;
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

