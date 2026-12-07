// lib/services/bulkSupplierImport.ts
// (only the SUPPLIER_CATEGORIES_LIST / resolveCategoryId logic changes —
//  the two new ids are now accepted by the template import)

import * as XLSX from 'xlsx';
import { supabase } from '../supabase';
import {
  SUPPLIER_CATEGORIES,
  CONTACT_METHODS,
  SUPPLIER_CATEGORIES_LIST,
  CONTACT_METHODS_LIST,
} from '../utils/supplierExcelTemplate';

export interface SupplierRowError {
  row:    number;
  name:   string;
  reason: string;
}

export interface BulkSupplierImportResult {
  imported: number;
  skipped:  number;
  failed:   number;
  errors:   SupplierRowError[];
}

interface RawRow { [key: string]: string | number | undefined; }

// ─── Resolution helpers ───────────────────────────────────────────────────────

function resolveCategoryId(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  // Exact id match (includes new 'driedFruits' and 'cleaningProducts')
  if (SUPPLIER_CATEGORIES_LIST.includes(trimmed)) return trimmed;

  // Display name match (e.g. "Dried Fruits & Nuts" → 'driedFruits')
  const byName = SUPPLIER_CATEGORIES.find(
    c => c.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byName) return byName.id;

  // Loose slug match
  const stripped = trimmed.toLowerCase().replace(/\s+/g, '');
  const loose = SUPPLIER_CATEGORIES.find(
    c => c.id.toLowerCase() === stripped,
  );
  return loose ? loose.id : null;
}

function resolveContactMethod(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (CONTACT_METHODS_LIST.includes(trimmed)) return trimmed;
  const byName = CONTACT_METHODS.find(
    m => m.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return byName ? byName.id : null;
}

function getCol(row: RawRow, ...keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && String(row[k]).trim() !== '') return String(row[k]).trim();
  }
  return '';
}

function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

// ─── Main import function ─────────────────────────────────────────────────────

export async function importSuppliersFromExcel(
  fileBuffer: ArrayBuffer,
  businessId: string,
): Promise<BulkSupplierImportResult> {
  const result: BulkSupplierImportResult = {
    imported: 0, skipped: 0, failed: 0, errors: [],
  };

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(fileBuffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error('Could not read the file. Please upload a valid .xlsx, .xls, .csv, or .ods file.');
  }

  const sheetName =
    wb.SheetNames.find(n => n === 'Suppliers') ??
    wb.SheetNames.find(n => n !== '_Lists' && n !== 'Reference') ??
    wb.SheetNames[0];

  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error('Suppliers sheet not found. Please use the official template.');

  const rows = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });
  if (rows.length === 0) throw new Error('No data rows found.');

  const dataRows = rows.filter(r => {
    const name = getCol(r, 'Company Name *', 'Company Name');
    return name !== '' && !name.toLowerCase().startsWith('example:');
  });

  if (dataRows.length === 0) {
    throw new Error('No suppliers found. Fill in your data and delete the example row.');
  }

  const { data: existing } = await supabase
    .from('suppliers')
    .select('name')
    .eq('business_id', businessId)
    .eq('is_internal', false);

  const existingNames = new Set(
    (existing ?? []).map(s => s.name.trim().toLowerCase()),
  );

  const toInsert: any[] = [];

  dataRows.forEach((row, idx) => {
    const rowNum    = idx + 2;
    const name      = getCol(row, 'Company Name *', 'Company Name');
    const catRaw    = getCol(row, 'Category *', 'Category');
    const email     = getCol(row, 'Contact Email');
    const phone     = getCol(row, 'Phone');
    const methodRaw = getCol(row, 'Contact Method');
    const salesRep  = getCol(row, 'Sales Rep Name');

    if (!name) {
      result.failed++;
      result.errors.push({ row: rowNum, name: '(empty)', reason: 'Company Name is required.' });
      return;
    }

    const categoryId = resolveCategoryId(catRaw);
    if (!categoryId) {
      result.failed++;
      result.errors.push({
        row: rowNum, name,
        reason: `Category "${catRaw}" is not valid. Use the dropdown.`,
      });
      return;
    }

    if (email && !isValidEmail(email)) {
      result.failed++;
      result.errors.push({ row: rowNum, name, reason: `Email "${email}" is not valid.` });
      return;
    }

    if (existingNames.has(name.toLowerCase())) {
      result.skipped++;
      result.errors.push({ row: rowNum, name, reason: 'Already exists in your suppliers list.' });
      return;
    }

    const contactMethod = resolveContactMethod(methodRaw);

    toInsert.push({
      name,
      category:              categoryId,
      business_id:           businessId,
      is_internal:           false,
      contact_email:         email     || null,
      contact_phone:         phone     || null,
      sales_rep_name:        salesRep  || null,
      preferred_contact:     contactMethod,
      status:                'active',
      delivery_days:         null,
      delivery_days_enabled: null,
      cutoff_time:           null,
      cutoff_time_enabled:   null,
    });
    existingNames.add(name.toLowerCase());
  });

  if (toInsert.length === 0) return result;

  const CHUNK = 50;
  for (let i = 0; i < toInsert.length; i += CHUNK) {
    const chunk = toInsert.slice(i, i + CHUNK);
    const { data: inserted, error } = await supabase
      .from('suppliers')
      .insert(chunk)
      .select('id, name');

    if (error) {
      chunk.forEach(s => {
        result.failed++;
        result.errors.push({ row: -1, name: s.name, reason: `DB error: ${error.message}` });
      });
      continue;
    }

    if (inserted?.length) {
      await supabase.from('conversations').insert(
        inserted.map(s => ({
          business_id:       businessId,
          supplier_id:       s.id,
          last_message:      `Supplier ${s.name} added via bulk import`,
          last_message_time: new Date().toISOString(),
        })),
      );
      result.imported += inserted.length;
    }
  }

  return result;
}