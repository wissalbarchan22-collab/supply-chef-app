/**
 * lib/services/bulkExternalProductImport.ts
 * Parses uploaded external supplier product file and upserts into items table.
 *
 * Supported formats: .xlsx, .xls, .csv, .ods
 * Category   → display name or ID, resolved to DB category id
 * TVA Category → label "20% — Standard" shown in Excel dropdown.
 *               The numeric rate is parsed directly from the label prefix
 *               and stored in items.tva. No name lookup needed.
 *
 * Removed: Minimum Order column.
 */
import * as XLSX from 'xlsx';
import { supabase } from '../supabase';
import {
  EXTERNAL_PRODUCT_UNITS,
  EXTERNAL_PRODUCT_CATEGORIES,
  EXTERNAL_PRODUCT_CATEGORY_IDS,
  parseTvaLabel,
} from '../utils/externalProductTemplate';

// ─── Category resolution ──────────────────────────────────────────────────────

function resolveCategoryId(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  if (EXTERNAL_PRODUCT_CATEGORY_IDS.includes(trimmed)) return trimmed;

  const byName = EXTERNAL_PRODUCT_CATEGORIES.find(
    c => c.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byName) return byName.id;

  const stripped = trimmed.toLowerCase().replace(/\s+/g, '');
  const loose = EXTERNAL_PRODUCT_CATEGORIES.find(
    c => c.id.toLowerCase() === stripped,
  );
  return loose?.id ?? null;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ExternalProductRowError {
  row:    number;
  name:   string;
  reason: string;
}

export interface ExternalProductImportResult {
  imported: number;
  updated:  number;
  failed:   number;
  errors:   ExternalProductRowError[];
}

interface RawRow { [key: string]: string | number | undefined; }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getCol(row: RawRow, ...keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && String(row[k]).trim() !== '') return String(row[k]).trim();
  }
  return '';
}

function parsePrice(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(',', '.'));
  return isNaN(n) || n < 0 ? null : n;
}

// ─── Main import function ─────────────────────────────────────────────────────

export async function importExternalProductsFromExcel(
  fileBuffer:   ArrayBuffer,
  supplierId:   string,
  restaurantId: string,
): Promise<ExternalProductImportResult> {
  const result: ExternalProductImportResult = {
    imported: 0, updated: 0, failed: 0, errors: [],
  };

  // ── 1. Fetch valid TVA rates for this restaurant ──────────────────────────
  // Used to validate that the rate parsed from the label actually exists
  // in the restaurant's tva_categories (guards against manually typed values).
  const { data: tvaRows, error: tvaError } = await supabase
    .from('tva_categories')
    .select('rate')
    .eq('business_id', restaurantId);

  if (tvaError) throw new Error(`Could not load TVA categories: ${tvaError.message}`);

  // Set of valid rates for O(1) lookup — e.g. Set { 0, 10, 20 }
  const validTvaRates = new Set<number>(
    (tvaRows ?? []).map(r => Number(r.rate)),
  );

  // ── 2. Parse file ─────────────────────────────────────────────────────────
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(fileBuffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error('Could not read the file. Please upload a valid .xlsx, .xls, .csv, or .ods file.');
  }

  const sheetName =
    wb.SheetNames.find(n => n === 'Products') ??
    wb.SheetNames.find(n => n !== '_Lists' && n !== 'Reference') ??
    wb.SheetNames[0];

  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error('Products sheet not found. Please use the official template.');

  const rows = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });
  if (rows.length === 0) throw new Error('No data rows found.');

  const dataRows = rows.filter(r => {
    const name = getCol(r, 'Product Name *', 'Product Name');
    return name !== '' && !name.toLowerCase().startsWith('example:');
  });

  if (dataRows.length === 0) {
    throw new Error('No products found. Fill in your data and delete the example row.');
  }

  // ── 3. Fetch existing products for upsert detection ───────────────────────
  const { data: existing } = await supabase
    .from('items')
    .select('id, name')
    .eq('supplier_id', supplierId)
    .eq('restaurant_id', restaurantId);

  const existingMap = new Map(
    (existing ?? []).map(e => [e.name.trim().toLowerCase(), e.id]),
  );

  // ── 4. Validate + map rows ────────────────────────────────────────────────
  type ItemUpsert = {
    name:          string;
    unit:          string;
    price:         number;
    category:      string | null;
    barcode:       string | null;
    description:   string | null;
    tva:           number | null;   // numeric rate, e.g. 20
    supplier_id:   string;
    restaurant_id: string;
    is_external:   boolean;
    is_favorite:   boolean;
    status:        string;
    updated_at:    string;
  };

  const toInsert: ItemUpsert[] = [];
  const toUpdate: { id: string; data: ItemUpsert }[] = [];

  dataRows.forEach((row, idx) => {
    const rowNum   = idx + 2;
    const name     = getCol(row, 'Product Name *', 'Product Name');
    const unit     = getCol(row, 'Unit *', 'Unit');
    const priceRaw = row['Price *'] ?? row['Price'];
    const catRaw   = getCol(row, 'Category');
    const barcode  = getCol(row, 'Barcode / SKU') || null;
    const desc     = getCol(row, 'Description')   || null;
    const tvaRaw   = getCol(row, 'TVA Category');  // e.g. "20% — Standard"

    // ── Required: name ──────────────────────────────────────────────────────
    if (!name) {
      result.failed++;
      result.errors.push({ row: rowNum, name: '(empty)', reason: 'Product Name is required.' });
      return;
    }

    // ── Required: unit ──────────────────────────────────────────────────────
    if (!unit || !EXTERNAL_PRODUCT_UNITS.includes(unit)) {
      result.failed++;
      result.errors.push({ row: rowNum, name, reason: `Unit "${unit}" is not valid. Use the dropdown.` });
      return;
    }

    // ── Required: price ─────────────────────────────────────────────────────
    const price = parsePrice(priceRaw);
    if (price === null) {
      result.failed++;
      result.errors.push({ row: rowNum, name, reason: 'Price is missing or not a valid number.' });
      return;
    }

    // ── Optional: product category ──────────────────────────────────────────
    let categoryId: string | null = null;
    if (catRaw) {
      categoryId = resolveCategoryId(catRaw);
      if (!categoryId) {
        result.failed++;
        result.errors.push({ row: rowNum, name, reason: `Category "${catRaw}" is not valid. Use the dropdown.` });
        return;
      }
    }

    // ── Optional: TVA → parse rate from label, validate against restaurant ──
    // Label format: "20% — Standard"  (built by buildTvaLabel in template util)
    // We parse the numeric rate from the label prefix, then confirm it exists
    // in the restaurant's tva_categories before saving.
    let tvaRate: number | null = null;
    if (tvaRaw) {
      const parsed = parseTvaLabel(tvaRaw);
      if (parsed === null) {
        result.failed++;
        result.errors.push({
          row: rowNum, name,
          reason: `TVA value "${tvaRaw}" is not recognised. Use the dropdown from the template.`,
        });
        return;
      }
      if (!validTvaRates.has(parsed)) {
        result.failed++;
        result.errors.push({
          row: rowNum, name,
          reason: `TVA rate ${parsed}% does not exist in your TVA settings.`,
        });
        return;
      }
      tvaRate = parsed;
    }

    const payload: ItemUpsert = {
      name,
      unit,
      price,
      category:      categoryId,
      barcode,
      description:   desc,
      tva:           tvaRate,
      supplier_id:   supplierId,
      restaurant_id: restaurantId,
      is_external:   true,
      is_favorite:   false,
      status:        'available',
      updated_at:    new Date().toISOString(),
    };

    const existingId = existingMap.get(name.toLowerCase());
    if (existingId) {
      toUpdate.push({ id: existingId, data: payload });
    } else {
      toInsert.push(payload);
      existingMap.set(name.toLowerCase(), 'pending');
    }
  });

  // ── 5. Batch insert new ───────────────────────────────────────────────────
  const CHUNK = 100;
  for (let i = 0; i < toInsert.length; i += CHUNK) {
    const chunk = toInsert.slice(i, i + CHUNK);
    const { error } = await supabase.from('items').insert(chunk);
    if (error) {
      chunk.forEach(item => {
        result.failed++;
        result.errors.push({ row: -1, name: item.name, reason: `DB error: ${error.message}` });
      });
    } else {
      result.imported += chunk.length;
    }
  }

  // ── 6. Update existing in parallel batches of 10 ─────────────────────────
  const BATCH = 10;
  for (let i = 0; i < toUpdate.length; i += BATCH) {
    const batch = toUpdate.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map(({ id, data }) =>
        supabase.from('items').update(data).eq('id', id),
      ),
    );
    results.forEach((res, j) => {
      if (res.status === 'fulfilled' && !res.value.error) {
        result.updated++;
      } else {
        const err = res.status === 'rejected'
          ? res.reason?.message
          : res.value.error?.message;
        result.failed++;
        result.errors.push({ row: -1, name: batch[j].data.name, reason: `Update error: ${err}` });
      }
    });
  }

  return result;
}