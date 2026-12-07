import * as XLSX from 'xlsx';
import { supabase } from '../supabase';
import { ALL_CATEGORIES, categoryNameToId } from '../utils/excelTemplate';

export interface RowError {
  row: number;
  name: string;
  reason: string;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  failed: number;
  newCategories: string[];
  errors: RowError[];
}

interface RawRow {
  [key: string]: string | number | undefined;
}

const VALID_UNITS = new Set([
  'Piece', 'Packet', 'Box', 'Case', 'Bag', 'Bottle',
  'Liter (L)', 'Milliliter (mL)', 'Kilogram (Kg)', 'Gram (g)', 'Dozen',
]);

function parsePrice(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(',', '.'));
  return isNaN(n) || n < 0 ? null : n;
}

function extractTvaMap(wb: XLSX.WorkBook): Record<string, number> {
  const sheet = wb.Sheets['tva_map'];
  if (!sheet) return {};
  const rows = XLSX.utils.sheet_to_json<{ label: string; rate: number }>(sheet);
  return Object.fromEntries(rows.map((r) => [String(r.label).trim(), Number(r.rate)]));
}

export async function importProductsFromExcel(
  fileBuffer: ArrayBuffer,
  supplierId: string,
  businessId: string
): Promise<ImportResult> {
  const result: ImportResult = {
    imported: 0, skipped: 0, failed: 0,
    newCategories: [], errors: [],
  };

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(fileBuffer, { type: 'array' });
  } catch {
    throw new Error('Could not read the file. Please upload a valid .xlsx file.');
  }

  const ws = wb.Sheets['Products'];
  if (!ws) throw new Error('Sheet "Products" not found. Please use the official template.');

  const rows = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });

  console.log('Total rows parsed:', rows.length);
  console.log('First row keys:', rows[0] ? Object.keys(rows[0]) : 'none');
  console.log('First row data:', rows[0]);

  const tvaMap = extractTvaMap(wb);
  console.log('TVA map:', tvaMap);

  const { data: supplierRecord } = await supabase
    .from('suppliers')
    .select('id, category')
    .eq('business_id', businessId)
    .eq('is_internal', true)
    .single();

  if (!supplierRecord) throw new Error('Internal supplier record not found.');

  let existingCategoryIds: string[] = [];
  if (supplierRecord.category) {
    try {
      const parsed = JSON.parse(supplierRecord.category);
      if (Array.isArray(parsed)) existingCategoryIds = parsed;
    } catch {
      if (typeof supplierRecord.category === 'string') existingCategoryIds = [supplierRecord.category];
    }
  }

  const { data: existingItems } = await supabase
    .from('items').select('name').eq('supplier_id', supplierId);

  const existingNames = new Set(
    (existingItems ?? []).map((i) => i.name.trim().toLowerCase())
  );

  type ItemInsert = {
    name: string; unit: string; price: number;
    barcode: string | null; category: string | null; tva: number | null;
    description: string | null; minimum_order: string | null;
    status: string; supplier_id: string; restaurant_id: null;
    is_external: boolean; is_favorite: boolean; updated_at: string;
  };

  const toInsert: ItemInsert[] = [];
  const categoriesUsed = new Set<string>();

  const getCol = (row: RawRow, ...keys: string[]): string => {
    for (const key of keys) {
      if (row[key] !== undefined && String(row[key]).trim() !== '') return String(row[key]).trim();
    }
    return '';
  };

  const dataRows = rows.filter((r) => {
    const name = getCol(r, 'Product Name *', 'Product Name');
    return name !== '' && !name.toLowerCase().startsWith('example:');
  });

  console.log('Data rows after filter:', dataRows.length);

  dataRows.forEach((row, idx) => {
    const rowNum = idx + 3;
    const name     = getCol(row, 'Product Name *', 'Product Name');
    const unit     = getCol(row, 'Unit *', 'Unit');
    const priceRaw = row['Price *'] ?? row['Price'];
    const categoryRaw = getCol(row, 'Category *', 'Category');
    const tvaRaw   = getCol(row, 'TVA');
    const status   = getCol(row, 'Status').toLowerCase() === 'unavailable' ? 'unavailable' : 'available';

    console.log(`Row ${rowNum}:`, { name, unit, priceRaw, categoryRaw, tvaRaw });

    if (!name) { result.failed++; result.errors.push({ row: rowNum, name: '(empty)', reason: 'Product Name is required.' }); return; }
    if (!unit || !VALID_UNITS.has(unit)) { result.failed++; result.errors.push({ row: rowNum, name, reason: `Unit "${unit}" is not valid.` }); return; }
    const price = parsePrice(priceRaw);
    if (price === null) { result.failed++; result.errors.push({ row: rowNum, name, reason: 'Price is missing or not a valid number.' }); return; }
    if (existingNames.has(name.toLowerCase())) { result.skipped++; result.errors.push({ row: rowNum, name, reason: 'Already exists in your catalog.' }); return; }

    let categoryId: string | null = null;
    if (categoryRaw) {
      categoryId = categoryNameToId(categoryRaw);
      if (!categoryId && categoryRaw.includes(' | ')) {
        categoryId = categoryRaw.split(' | ')[0].trim() || null;
      }
    }
    if (categoryId) categoriesUsed.add(categoryId);

    const tvaRate = tvaRaw && tvaMap[tvaRaw] !== undefined ? tvaMap[tvaRaw] : null;

    toInsert.push({
      name, unit, price,
      barcode: getCol(row, 'Barcode / SKU') || null,
      category: categoryId,
      tva: tvaRate,
      description: getCol(row, 'Description') || null,
      minimum_order: getCol(row, 'Minimum Order') || null,
      status,
      supplier_id: supplierId,
      restaurant_id: null,
      is_external: false,
      is_favorite: false,
      updated_at: new Date().toISOString(),
    });

    existingNames.add(name.toLowerCase());
  });

  console.log('Products to insert:', toInsert.length);

  if (toInsert.length === 0) return result;

  const newCategoryIds = [...categoriesUsed].filter((id) => !existingCategoryIds.includes(id));
  if (newCategoryIds.length > 0) {
    const updatedIds = [...existingCategoryIds, ...newCategoryIds];
    await supabase.from('suppliers').update({ category: JSON.stringify(updatedIds) }).eq('id', supplierId);
    result.newCategories = newCategoryIds.map((id) => ALL_CATEGORIES.find((c) => c.id === id)?.name ?? id);
  }

  const CHUNK = 100;
  for (let i = 0; i < toInsert.length; i += CHUNK) {
    const chunk = toInsert.slice(i, i + CHUNK);
    const { error } = await supabase.from('items').insert(chunk);
    if (error) {
      console.error('Insert error:', error);
      chunk.forEach((item) => {
        result.failed++;
        result.errors.push({ row: -1, name: item.name, reason: `DB error: ${error.message}` });
      });
    } else {
      result.imported += chunk.length;
    }
  }

  console.log('Final result:', result);
  return result;
}
