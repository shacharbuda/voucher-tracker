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
 * Renders the voucher table
 */
export function renderTable(rows, query, filterValue, includeSpent) {
  const tbody = document.getElementById("tbl")?.querySelector("tbody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const filtered = rows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => {
      // Default: don't show spent vouchers (current = 0)
      const isSpent = Number.isFinite(r._curr) && r._curr === 0;
      if (isSpent && !includeSpent) return false;

      if (query) {
        const hay = [
          r["תיאור"],
          r["הודעה מלאה"],
          r["ממי קיבלתי"],
          r["לינק"],
          r["קוד"],
        ]
          .filter(Boolean)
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

    const used = Number.isFinite(r._used) ? r._used : "—";
    const orig = Number.isFinite(r._orig) ? r._orig : "—";
    const curr = Number.isFinite(r._curr) ? r._curr : "—";

    const tr = document.createElement("tr");
    const isSpent = Number.isFinite(r._curr) && r._curr === 0;
    if (isSpent) tr.classList.add("spent");
    tr.innerHTML = `
      <td>${escapeHtml(r["תיאור"] ?? "")}</td>
      <td class="nowrap">${fmtMoney(orig)}</td>
      <td class="nowrap">${fmtMoney(curr)}</td>
      <td class="nowrap">${fmtMoney(used)}</td>
      <td>${escapeHtml((r["הודעה מלאה"] ?? "").slice(0, 220))}${(r["הודעה מלאה"] ?? "").length > 220 ? "…" : ""}</td>
      <td class="nowrap"><span class="${pillCls}">${statusTxt}</span></td>
    `;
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
  const inpRemaining = document.getElementById("inpRemaining");
  const inpUsed = document.getElementById("inpUsed");

  if (!dlg || !dlgTitle || !dlgMeta || !dlgMsg || !dlgErr || !inpRemaining || !inpUsed) return;

  const r = rows[idx];
  const v = validate(r);

  dlgTitle.textContent = r["תיאור"] || "(ללא תיאור)";
  dlgMsg.value = r["הודעה מלאה"] || "";
  dlgMeta.textContent = `מקורי: ${fmtMoney(r._orig)} | נוכחי: ${fmtMoney(r._curr)} | נוצל: ${fmtMoney(r._used)}`;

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

