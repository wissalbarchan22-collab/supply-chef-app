// lib/services/bulkCustomerImport.ts
// Parses uploaded customer file and creates supplier_customer_relationships.
// Supported formats: .xlsx, .xls, .csv, .ods
// Sends a WhatsApp invitation to each imported customer when preferred.

import * as XLSX from 'xlsx';
import { supabase } from '../supabase';
import {
  CUSTOMER_BUSINESS_TYPES,
  CUSTOMER_CONTACT_METHODS,
  CUSTOMER_BUSINESS_TYPE_IDS,
  CUSTOMER_CONTACT_METHOD_IDS,
} from '../utils/customerTemplate';

// ─── Phone normalisation ──────────────────────────────────────────────────────
/**
 * Excel often stores phone numbers as plain numbers, dropping the leading '+'.
 * e.g. '+212612345678' entered in Excel → read back as 212612345678 (number).
 * This function coerces whatever XLSX.js returns into a clean string with '+'.
 */
function normalisePhone(raw: string | number | undefined): string {
  if (raw === undefined || raw === null || raw === '') return '';
  const s = String(raw).trim();
  if (!s) return '';
  // Already has a + prefix — return as-is
  if (s.startsWith('+')) return s;
  // Pure digits (Excel stored it as a number) — restore the + prefix
  if (/^\d+$/.test(s)) return `+${s}`;
  return s;
}

// ─── Resolution helpers ───────────────────────────────────────────────────────

function resolveBusinessType(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (CUSTOMER_BUSINESS_TYPE_IDS.includes(trimmed)) return trimmed;
  const byName = CUSTOMER_BUSINESS_TYPES.find(
    t => t.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return byName?.id ?? null;
}

function resolveContactMethod(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (CUSTOMER_CONTACT_METHOD_IDS.includes(trimmed)) return trimmed;
  const byName = CUSTOMER_CONTACT_METHODS.find(
    m => m.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return byName?.id ?? null;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CustomerRowError {
  row:    number;
  name:   string;
  reason: string;
}

export interface BulkCustomerImportResult {
  imported: number;
  skipped:  number;
  failed:   number;
  errors:   CustomerRowError[];
}

interface RawRow { [key: string]: string | number | undefined; }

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

export async function importCustomersFromExcel(
  fileBuffer:         ArrayBuffer,
  supplierBusinessId: string,
): Promise<BulkCustomerImportResult> {
  const result: BulkCustomerImportResult = {
    imported: 0, skipped: 0, failed: 0, errors: [],
  };

  // ── Parse file ────────────────────────────────────────────────────────────
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(fileBuffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error('Could not read the file. Please upload a valid .xlsx, .xls, .csv, or .ods file.');
  }

  const sheetName =
    wb.SheetNames.find(n => n === 'Customers') ??
    wb.SheetNames.find(n => n !== '_Lists')     ??
    wb.SheetNames[0];

  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error('Customers sheet not found. Please use the official template.');

  const rows = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });
  if (rows.length === 0) throw new Error('No data rows found.');

  const dataRows = rows.filter(r => {
    const name = getCol(r, 'Business Name *', 'Business Name');
    return name !== '' && !name.toLowerCase().startsWith('example:');
  });

  if (dataRows.length === 0) {
    throw new Error('No customers found. Fill in your data and delete the example row.');
  }

  // ── Fetch existing relationships ──────────────────────────────────────────
  const { data: existing } = await supabase
    .from('supplier_customer_relationships')
    .select('customer_business_name')
    .eq('supplier_business_id', supplierBusinessId);

  const existingNames = new Set(
    (existing ?? []).map(r => r.customer_business_name?.trim().toLowerCase()),
  );

  // ── Validate + map rows ────────────────────────────────────────────────────
  const toInsert: any[] = [];

  dataRows.forEach((row, idx) => {
    const rowNum      = idx + 2;
    const bizName     = getCol(row, 'Business Name *', 'Business Name');
    const contactName = getCol(row, 'Contact Name *', 'Contact Name');

    // ── Phone: use normalisePhone to handle numeric cells ─────────────────
    // Excel may store '+212612345678' as the number 212612345678
    const phoneRaw = row['Phone'] ?? row['Phone *'] ?? '';
    const phone    = normalisePhone(phoneRaw as string | number);

    const email       = getCol(row, 'Email');
    const bizTypeRaw  = getCol(row, 'Business Type');
    const address     = getCol(row, 'Delivery Address') || null;
    const accountNum  = getCol(row, 'Account Number')   || null;
    const methodRaw   = getCol(row, 'Preferred Contact');

    if (!bizName) {
      result.failed++;
      result.errors.push({ row: rowNum, name: '(empty)', reason: 'Business Name is required.' });
      return;
    }
    if (!contactName) {
      result.failed++;
      result.errors.push({ row: rowNum, name: bizName, reason: 'Contact Name is required.' });
      return;
    }
    if (!phone) {
      result.failed++;
      result.errors.push({ row: rowNum, name: bizName, reason: 'Phone is required.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      result.failed++;
      result.errors.push({ row: rowNum, name: bizName, reason: `Email "${email}" is not valid.` });
      return;
    }
    if (existingNames.has(bizName.toLowerCase())) {
      result.skipped++;
      result.errors.push({ row: rowNum, name: bizName, reason: 'Already exists in your customers list.' });
      return;
    }

    const businessType  = resolveBusinessType(bizTypeRaw);
    const contactMethod = resolveContactMethod(methodRaw);

    toInsert.push({
      supplier_business_id:       supplierBusinessId,
      customer_business_name:     bizName,
      customer_contact_name:      contactName,
      customer_phone:             phone,
      customer_email:             email   || null,
      customer_business_type:     businessType,
      customer_delivery_address:  address,
      customer_account_number:    accountNum,
      preferred_contact:          contactMethod,
      status:                     'invited',
      relationship_origin:        'supplier_bulk_import',
    });
    existingNames.add(bizName.toLowerCase());
  });

  if (toInsert.length === 0) return result;

  // ── Batch insert ──────────────────────────────────────────────────────────
  const CHUNK = 50;
  for (let i = 0; i < toInsert.length; i += CHUNK) {
    const chunk = toInsert.slice(i, i + CHUNK);
    const { data: inserted, error } = await supabase
      .from('supplier_customer_relationships')
      .insert(chunk)
      .select('id, customer_business_name, customer_phone, preferred_contact');

    if (error) {
      chunk.forEach(c => {
        result.failed++;
        result.errors.push({ row: -1, name: c.customer_business_name, reason: `DB error: ${error.message}` });
      });
      continue;
    }

    result.imported += inserted?.length ?? 0;

    // Send WhatsApp invitations in parallel for whatsapp-preferred rows
    if (inserted?.length) {
      await Promise.allSettled(
        inserted
          .filter(c => c.preferred_contact === 'whatsapp' && c.customer_phone)
          .map(c =>
            supabase.functions.invoke('send-customer-invitation', {
              body: {
                supplierBusinessId,
                customerPhone: c.customer_phone,
                customerName:  c.customer_business_name,
              },
            }),
          ),
      );
    }
  }

  return result;
}