// lib/services/bulkUploadService.ts
// Handles Excel template generation and bulk inventory upload processing.
//
// Dropdowns are injected via JSZip directly into the worksheet XML —
// the same approach used by externalProductTemplate.ts — because the xlsx
// library's !dataValidations property never writes to the actual XML.
//
// KEY FIX: <dataValidations> must be inserted immediately after </sheetData>
// in the worksheet XML. Excel enforces strict element ordering and silently
// ignores validations placed after <pageMargins> or at the end of the file.
// Numbers is lenient about order (which is why it worked there but not Excel).

import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { InventoryService, InventoryItem } from './inventory';
import { checkAndProcessInventoryAlertsForItem } from './inventoryAlerts';

// ─── Category + Unit mappings ─────────────────────────────────────────────────

export const BULK_UNITS = [
  'Piece', 'Packet', 'Box', 'Case', 'Bag', 'Bottle',
  'Liter (L)', 'Milliliter (mL)', 'Kilogram (Kg)', 'Gram (g)', 'Dozen',
];

export const BULK_CATEGORIES: { id: string; name: string }[] = [
  { id: 'freshproduce',        name: 'Fresh Produce'        },
  { id: 'meatandpoultry',      name: 'Meat & Poultry'       },
  { id: 'seafood',             name: 'Seafood'              },
  { id: 'dairyandeggs',        name: 'Dairy & Eggs'         },
  { id: 'bakeryandpastry',     name: 'Bakery & Pastry'      },
  { id: 'cerealsandpasta',     name: 'Cereals & Pasta'      },
  { id: 'beverages',           name: 'Beverages'            },
  { id: 'frozenfoods',         name: 'Frozen Foods'         },
  { id: 'basicproducts',       name: 'Basic Products'       },
  { id: 'snacksandappetizers', name: 'Snacks & Appetizers'  },
  { id: 'stationery',          name: 'Stationery'           },
];

/** 'freshproduce' or 'freshProduce' → 'Fresh Produce' */
export function categoryIdToName(id: string): string {
  const normalized = id.toLowerCase().replace(/[^a-z]/g, '');
  return BULK_CATEGORIES.find(c => c.id === normalized || c.id === id)?.name ?? id;
}

/** 'Fresh Produce' → 'freshproduce' */
export function categoryNameToId(raw: string): string {
  const trimmed = raw.trim();
  const byName = BULK_CATEGORIES.find(
    c => c.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byName) return byName.id;
  const byId = BULK_CATEGORIES.find(
    c => c.id.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byId) return byId.id;
  return trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Build a <dataValidations> XML block with inline list formulas.
 *
 * Values are XML-escaped so special characters like & in "Meat & Poultry"
 * are stored as &amp; which XML parsers (Excel, Sheets, LibreOffice) correctly
 * unescape back to & when reading the formula.
 */
function buildDataValidationsXml(
  validations: { col: string; fromRow: number; toRow: number; values: string[] }[],
): string {
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;')
     .replace(/</g, '&lt;')
     .replace(/>/g, '&gt;');

  const dvs = validations.map(({ col, fromRow, toRow, values }) => {
    // Inline list formula: "Value1,Value2,Value3"
    // The surrounding quotes are part of the Excel formula syntax.
    // We escape & inside values but NOT the wrapping quotes —
    // Excel expects literal " characters in the formula1 text content.
    const formula = `"${values.map(v => escapeXml(v)).join(',')}"`;
    const sqref   = `${col}${fromRow}:${col}${toRow}`;
    return (
      `<dataValidation type="list" allowBlank="1"` +
      ` showInputMessage="1" showErrorMessage="1"` +
      ` errorTitle="Invalid value" error="Please select from the dropdown."` +
      ` sqref="${sqref}">` +
      `<formula1>${formula}</formula1>` +
      `</dataValidation>`
    );
  });

  return (
    `<dataValidations count="${validations.length}">` +
    dvs.join('') +
    `</dataValidations>`
  );
}

/**
 * Inject a <dataValidations> block into worksheet XML.
 *
 * MUST be inserted immediately after </sheetData> — Excel enforces strict
 * element ordering in the OOXML schema. Placing it anywhere else (e.g. before
 * </worksheet>, after <pageMargins>) causes Excel and Google Sheets to silently
 * discard the validations. Apple Numbers is lenient, which is why the old
 * approach worked in Numbers but not Excel/Sheets.
 */
function injectDataValidations(xml: string, dvBlock: string): string {
  // Remove any pre-existing dataValidations block (idempotent)
  const cleaned = xml.replace(/<dataValidations[\s\S]*?<\/dataValidations>/g, '');

  // Insert immediately after </sheetData> — correct position per OOXML schema
  if (cleaned.includes('</sheetData>')) {
    return cleaned.replace('</sheetData>', `</sheetData>${dvBlock}`);
  }

  // Fallback: insert before </worksheet> (should never be needed)
  return cleaned.replace('</worksheet>', `${dvBlock}</worksheet>`);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BulkRow {
  item_id?:          string;
  name:              string;
  unit:              string;
  current_qty:       number;
  received_qty:      number;
  price:             number;
  /** DB category id e.g. 'freshproduce' */
  category:          string;
  storage_area_name: string;
  expiry_date?:      string;
  par_level?:        number;
  threshold?:        number;
  barcode?:          string;
  isNew:             boolean;
  error?:            string;
}

export interface BulkUploadResult {
  updated: number;
  created: number;
  errors:  { name: string; reason: string }[];
}

export interface StorageAreaRef {
  id:   string;
  name: string;
}

// ─── Template generation ──────────────────────────────────────────────────────

/**
 * Build and download an .xlsx bulk-upload template.
 *
 * Sheet "Update Existing" — pre-filled rows from current inventory.
 *   User fills only ⭐ Received Qty; Unit / Category / Storage Area have dropdowns.
 * Sheet "Add New Items"   — one example row + blank rows for new products.
 *
 * Dropdowns are injected via JSZip into the worksheet XML so they actually
 * render in Excel / Google Sheets / LibreOffice.
 * No helper sheets (_Lists / Reference) are created.
 */
export async function generateBulkUploadTemplate(
  items:           InventoryItem[],
  storageAreaName: string,
  storageAreas:    StorageAreaRef[],
): Promise<void> {
  const wb = XLSX.utils.book_new();

  const areaNames     = storageAreas.map(a => a.name);
  const categoryNames = BULK_CATEGORIES.map(c => c.name);

  // ── Sheet 1: Update Existing ───────────────────────────────────────────────
  const S1_HEADERS = [
    'item_id', 'Product Name', 'Current Stock', '⭐ Received Qty',
    'Unit', 'Price / Unit', 'Category', 'Storage Area', 'Expiry Date',
  ];
  const s1Banner = [
    '📋  UPDATE EXISTING — Fill ⭐ Received Qty only. Unit / Category / Storage Area are editable via dropdown.',
    '', '', '', '', '', '', '', '',
  ];
  const sheet1Data = items.map(item => [
    item.id,
    item.name,
    Number(item.quantity) || 0,
    '',
    item.unit || BULK_UNITS[0],
    Number(item.value) || 0,
    categoryIdToName(item.category || ''),
    storageAreaName,
    '',
  ]);
  const ws1 = XLSX.utils.aoa_to_sheet([s1Banner, S1_HEADERS, ...sheet1Data]);
  ws1['!cols'] = [
    { wch: 3  }, { wch: 28 }, { wch: 14 }, { wch: 16 },
    { wch: 18 }, { wch: 14 }, { wch: 22 }, { wch: 22 }, { wch: 16 },
  ];
  ws1['!freeze'] = { xSplit: 0, ySplit: 2 };
  _styleHeaders(ws1, S1_HEADERS.length, 1);
  XLSX.utils.book_append_sheet(wb, ws1, 'Update Existing');

  // ── Sheet 2: Add New Items ─────────────────────────────────────────────────
  const S2_HEADERS = [
    '⭐ Product Name', 'Unit', '⭐ Received Qty', 'Price / Unit',
    'Category', '⭐ Storage Area', 'Par Level', 'Min Level', 'Expiry Date', 'Barcode',
  ];
  const s2Banner = [
    '➕  ADD NEW PRODUCTS — ⭐ columns are required. Select Unit / Category / Storage Area from the dropdowns.',
    '', '', '', '', '', '', '', '', '',
  ];
  const ws2 = XLSX.utils.aoa_to_sheet([
    s2Banner,
    S2_HEADERS,
    ['Red Bell Peppers', 'Kilogram (Kg)', 6, 3.50, 'Fresh Produce', storageAreaName, 20, 5, '', ''],
  ]);
  ws2['!cols'] = [
    { wch: 28 }, { wch: 18 }, { wch: 16 }, { wch: 14 },
    { wch: 22 }, { wch: 22 }, { wch: 13 }, { wch: 13 }, { wch: 16 }, { wch: 20 },
  ];
  ws2['!freeze'] = { xSplit: 0, ySplit: 2 };
  _styleHeaders(ws2, S2_HEADERS.length, 1);
  XLSX.utils.book_append_sheet(wb, ws2, 'Add New Items');

  // ── Write workbook to ArrayBuffer ──────────────────────────────────────────
  const wbout: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // ── Build dataValidation XML blocks ───────────────────────────────────────
  const s1End = 2 + items.length + 100;

  const sheet1DV = buildDataValidationsXml([
    { col: 'E', fromRow: 3, toRow: s1End,  values: BULK_UNITS     },
    { col: 'G', fromRow: 3, toRow: s1End,  values: categoryNames  },
    { col: 'H', fromRow: 3, toRow: s1End,  values: areaNames      },
  ]);
  const sheet2DV = buildDataValidationsXml([
    { col: 'B', fromRow: 3, toRow: 102, values: BULK_UNITS     },
    { col: 'E', fromRow: 3, toRow: 102, values: categoryNames  },
    { col: 'F', fromRow: 3, toRow: 102, values: areaNames      },
  ]);

  const safeName = storageAreaName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `bulk_upload_${safeName}.xlsx`;

  // ── Inject via JSZip ───────────────────────────────────────────────────────
  try {
    const zip = await JSZip.loadAsync(wbout);

    // sheet1.xml = "Update Existing"  |  sheet2.xml = "Add New Items"
    for (const [sheetFile, dvBlock] of [
      ['xl/worksheets/sheet1.xml', sheet1DV],
      ['xl/worksheets/sheet2.xml', sheet2DV],
    ] as [string, string][]) {
      const entry = zip.file(sheetFile);
      if (!entry) continue;
      const xml    = await entry.async('string');
      const patched = injectDataValidations(xml, dvBlock);
      zip.file(sheetFile, patched);
    }

    const blob = await zip.generateAsync({
      type:        'blob',
      mimeType:    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      compression: 'DEFLATE',
    });

    _triggerDownload(blob, filename);
  } catch {
    // Fallback: download without dropdowns
    _triggerDownload(
      new Blob([wbout], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename,
    );
  }
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

function _triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function _styleHeaders(ws: XLSX.WorkSheet, colCount: number, headerRowIndex = 0) {
  for (let C = 0; C < colCount; C++) {
    const addr = XLSX.utils.encode_cell({ r: headerRowIndex, c: C });
    if (!ws[addr]) continue;
    ws[addr].s = {
      font:      { bold: true, color: { rgb: '1A1A2E' }, sz: 9, name: 'Arial' },
      fill:      { fgColor: { rgb: 'FFF3CD' } },
      border:    { bottom: { style: 'medium', color: { rgb: 'CCCCCC' } } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    };
  }
}

function _parseDate(raw: any): string | undefined {
  if (!raw) return undefined;
  if (raw instanceof Date) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(raw).trim();
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (!isNaN(Number(s))) {
    const d = XLSX.SSF.parse_date_code(Number(s));
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  return undefined;
}

function _parseOptionalNumber(raw: any): number | undefined {
  if (raw === '' || raw == null) return undefined;
  const n = Number(raw);
  return isNaN(n) ? undefined : n;
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

/**
 * Parse an uploaded spreadsheet into BulkRow arrays.
 * Supported formats: .xlsx, .xls, .csv, .ods
 */
export function parseBulkUploadFile(file: File): Promise<{
  sheet1Rows: BulkRow[];
  sheet2Rows: BulkRow[];
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb   = XLSX.read(data, { type: 'array', cellDates: true });

        const sheet1Name =
          wb.SheetNames.find(n => n === 'Update Existing') ??
          wb.SheetNames.find(n => n === 'Existing Items')  ??
          wb.SheetNames[0];

        const sheet2Name =
          wb.SheetNames.find(n => n === 'Add New Items') ??
          wb.SheetNames.find(n => n === 'New Items')     ??
          wb.SheetNames[1];

        function col(row: any, ...keys: string[]): any {
          for (const k of keys) {
            if (row[k] !== undefined && row[k] !== '') return row[k];
            const starred = `⭐ ${k}`;
            if (row[starred] !== undefined && row[starred] !== '') return row[starred];
          }
          return '';
        }

        // ── Sheet 1 ────────────────────────────────────────────────────────
        const sheet1Rows: BulkRow[] = [];
        if (sheet1Name && wb.Sheets[sheet1Name]) {
          const raw = XLSX.utils.sheet_to_json<any>(wb.Sheets[sheet1Name], {
            defval: '',
            range:  1,  // skip banner row
          });
          for (const row of raw) {
            const receivedQty = Number(col(row, 'Received Qty') ?? 0);
            if (receivedQty <= 0) continue;

            const parsed: BulkRow = {
              item_id:           String(col(row, 'item_id')).trim() || undefined,
              name:              String(col(row, 'Product Name')).trim(),
              unit:              String(col(row, 'Unit')).trim(),
              current_qty:       Number(col(row, 'Current Stock') ?? 0),
              received_qty:      receivedQty,
              price:             Number(col(row, 'Price / Unit') ?? 0),
              category:          categoryNameToId(String(col(row, 'Category')).trim()),
              storage_area_name: String(col(row, 'Storage Area')).trim(),
              expiry_date:       _parseDate(col(row, 'Expiry Date')),
              isNew:             false,
            };

            if (!parsed.name)                   parsed.error = 'Missing product name';
            else if (!parsed.storage_area_name) parsed.error = 'Missing storage area';

            sheet1Rows.push(parsed);
          }
        }

        // ── Sheet 2 ────────────────────────────────────────────────────────
        const sheet2Rows: BulkRow[] = [];
        if (sheet2Name && wb.Sheets[sheet2Name]) {
          const raw = XLSX.utils.sheet_to_json<any>(wb.Sheets[sheet2Name], {
            defval: '',
            range:  1,  // skip banner row
          });
          for (const row of raw) {
            const name = String(col(row, 'Product Name')).trim();
            if (!name) continue;

            const parsed: BulkRow = {
              item_id:           undefined,
              name,
              unit:              String(col(row, 'Unit') || BULK_UNITS[0]).trim(),
              current_qty:       0,
              received_qty:      Number(col(row, 'Received Qty') ?? 0),
              price:             Number(col(row, 'Price / Unit') ?? 0),
              category:          categoryNameToId(String(col(row, 'Category')).trim()),
              storage_area_name: String(col(row, 'Storage Area')).trim(),
              par_level:         _parseOptionalNumber(col(row, 'Par Level')),
              threshold:         _parseOptionalNumber(col(row, 'Min Level')),
              expiry_date:       _parseDate(col(row, 'Expiry Date')),
              barcode:           String(col(row, 'Barcode')).trim() || undefined,
              isNew:             true,
            };

            if (parsed.received_qty <= 0)       parsed.error = 'Received Qty must be > 0';
            else if (!parsed.storage_area_name) parsed.error = 'Missing storage area';

            sheet2Rows.push(parsed);
          }
        }

        resolve({ sheet1Rows, sheet2Rows });
      } catch (err) {
        reject(new Error(`Failed to parse file: ${(err as Error).message}`));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

// ─── Processing ───────────────────────────────────────────────────────────────

export async function processBulkUpload(
  rows:                  BulkRow[],
  businessId:            string,
  storageAreaMap:        Record<string, string>,
  fallbackStorageAreaId: string,
  teamMemberId:          string,
  onProgress?:           (done: number, total: number) => void,
): Promise<BulkUploadResult> {
  const result: BulkUploadResult = { updated: 0, created: 0, errors: [] };
  const validRows = rows.filter(r => !r.error);
  let done = 0;

  for (const row of validRows) {
    const resolvedAreaId = storageAreaMap[row.storage_area_name] ?? fallbackStorageAreaId;

    try {
      if (row.isNew) {
        const newItem = await InventoryService.createItem({
          business_id:     businessId,
          name:            row.name,
          quantity:        row.received_qty,
          unit:            row.unit,
          value:           row.price,
          category:        row.category || 'uncategorized',
          storage_area_id: resolvedAreaId,
          threshold:       row.threshold ?? 0,
          par_level:       row.par_level ?? null,
          end_date:        row.expiry_date ?? null,
          barcode:         row.barcode    ?? null,
          status:          'available',
        });
        await InventoryService.recordStockCount(
          businessId, newItem.id, row.received_qty, resolvedAreaId, teamMemberId,
        );
        await checkAndProcessInventoryAlertsForItem(newItem.id);
        result.created++;

      } else {
        if (!row.item_id) throw new Error('Missing item_id for existing item');

        await InventoryService.recordStockCount(
          businessId,
          row.item_id,
          row.current_qty + row.received_qty,
          resolvedAreaId,
          teamMemberId,
        );

        const updates: Record<string, unknown> = {};
        if (row.expiry_date) updates.end_date = row.expiry_date;
        if (row.unit)        updates.unit     = row.unit;
        if (row.category)    updates.category = row.category;
        if (row.storage_area_name && resolvedAreaId !== fallbackStorageAreaId) {
          updates.storage_area_id = resolvedAreaId;
        }
        if (Object.keys(updates).length > 0) {
          await InventoryService.updateItem(row.item_id, updates);
        }

        await checkAndProcessInventoryAlertsForItem(row.item_id);
        result.updated++;
      }
    } catch (err) {
      result.errors.push({ name: row.name, reason: (err as Error).message || 'Unknown error' });
    }

    done++;
    onProgress?.(done, validRows.length);
  }

  return result;
}