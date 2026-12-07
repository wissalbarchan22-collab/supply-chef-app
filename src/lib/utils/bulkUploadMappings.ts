/**
 * lib/utils/externalProductTemplate.ts
 * Generates and downloads an external supplier product import template.
 * Named after the supplier: {SupplierName}_products_template.xlsx
 *
 * TVA Category column (G):
 *   - Dropdown shows the rate as a label: "20% — Standard", "10% — Reduced", etc.
 *   - Built at download time from the restaurant's tva_categories rows.
 *   - On import the label is parsed back to its numeric rate (stored in items.tva).
 *
 * Removed: Minimum Order column.
 */
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

// ─── Units ────────────────────────────────────────────────────────────────────

export const EXTERNAL_PRODUCT_UNITS = [
  'Piece', 'Packet', 'Box', 'Case', 'Bag', 'Bottle',
  'Liter (L)', 'Milliliter (mL)', 'Kilogram (Kg)', 'Gram (g)', 'Dozen',
];

// ─── Categories ───────────────────────────────────────────────────────────────

export const EXTERNAL_PRODUCT_CATEGORIES: { id: string; name: string }[] = [
  { id: 'freshProduce',        name: 'Fresh Produce'       },
  { id: 'meatAndPoultry',      name: 'Meat & Poultry'      },
  { id: 'seafood',             name: 'Seafood'             },
  { id: 'dairyAndEggs',        name: 'Dairy & Eggs'        },
  { id: 'bakeryAndPastry',     name: 'Bakery & Pastry'     },
  { id: 'cerealsAndPasta',     name: 'Cereals & Pasta'     },
  { id: 'beverages',           name: 'Beverages'           },
  { id: 'frozenFoods',         name: 'Frozen Foods'        },
  { id: 'basicProducts',       name: 'Basic Products'      },
  { id: 'snacksAndAppetizers', name: 'Snacks & Appetizers' },
  { id: 'stationery',          name: 'Stationery'          },
];

export const EXTERNAL_PRODUCT_CATEGORY_IDS   = EXTERNAL_PRODUCT_CATEGORIES.map(c => c.id);
export const EXTERNAL_PRODUCT_CATEGORY_NAMES = EXTERNAL_PRODUCT_CATEGORIES.map(c => c.name);

// ─── TVA label helpers (shared with import service) ───────────────────────────

/**
 * Build the dropdown label shown in Excel for a TVA category.
 * e.g. { rate: 20, name: "Standard" } → "20% — Standard"
 *      { rate: 0,  name: "Exempt"   } → "0% — Exempt"
 */
export function buildTvaLabel(rate: number, name: string): string {
  return `${rate}% — ${name}`;
}

/**
 * Parse a TVA label back to its numeric rate.
 * "20% — Standard" → 20
 * Returns null if the label doesn't match the expected format.
 */
export function parseTvaLabel(label: string): number | null {
  const match = label.trim().match(/^(\d+(?:\.\d+)?)%/);
  if (!match) return null;
  const n = parseFloat(match[1]);
  return isNaN(n) ? null : n;
}

// ─── XML helpers ──────────────────────────────────────────────────────────────

function injectDV(xml: string, dvBlock: string): string {
  const cleaned = xml.replace(/<dataValidations[\s\S]*?<\/dataValidations>/g, '');
  if (cleaned.includes('</sheetData>')) {
    return cleaned.replace('</sheetData>', `</sheetData>${dvBlock}`);
  }
  return cleaned.replace('</worksheet>', `${dvBlock}</worksheet>`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

// ─── Template generator ───────────────────────────────────────────────────────

export interface TvaCategoryOption { name: string; rate: number; }

/**
 * @param supplierName    Used for the filename.
 * @param tvaCategories   Restaurant's TVA rows: [{ name, rate }, …]
 *                        The dropdown will show "20% — Standard" labels.
 *                        Pass [] if none — column still appears but no dropdown.
 */
export async function downloadExternalProductTemplate(
  supplierName:  string,
  tvaCategories: TvaCategoryOption[] = [],
): Promise<void> {
  const wb = XLSX.utils.book_new();

  // Build dropdown labels: "20% — Standard"
  const tvaLabels = tvaCategories.map(t => buildTvaLabel(t.rate, t.name));

  // ── Products sheet — sheet1.xml ───────────────────────────────────────────
  const headers = [
    'Product Name *',  // A
    'Unit *',          // B
    'Price *',         // C
    'Category',        // D
    'Barcode / SKU',   // E
    'Description',     // F
    'TVA Category',    // G  ← shows "20% — Standard" etc.
  ];

  const exampleRows = [
    [
      'Example: Atlantic Salmon',
      'Kilogram (Kg)',
      '15.00',
      'Seafood',
      'SKU-001',
      'Fresh wild-caught',
      tvaLabels[0] ?? '',   // prefill first TVA label as example
    ],
    ['', '', '', '', '', '', ''],
    ['', '', '', '', '', '', ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  ws['!cols'] = [
    { wch: 28 }, // A Product Name
    { wch: 16 }, // B Unit
    { wch: 10 }, // C Price
    { wch: 24 }, // D Category
    { wch: 16 }, // E Barcode
    { wch: 30 }, // F Description
    { wch: 22 }, // G TVA Category
  ];

  // Header styling
  for (let C = 0; C < headers.length; C++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c: C });
    if (!ws[addr]) continue;
    ws[addr].s = {
      font:      { bold: true, color: { rgb: '1A1A2E' }, sz: 9, name: 'Arial' },
      fill:      { fgColor: { rgb: 'FFF3CD' } },
      border:    { bottom: { style: 'medium', color: { rgb: 'CCCCCC' } } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    };
  }

  XLSX.utils.book_append_sheet(wb, ws, 'Products'); // → sheet1.xml

  // ── _Lists sheet — sheet2.xml (hidden, dropdown source) ──────────────────
  // Col A = Units | Col B = Category display names | Col C = TVA labels
  const maxRows = Math.max(
    EXTERNAL_PRODUCT_UNITS.length,
    EXTERNAL_PRODUCT_CATEGORY_NAMES.length,
    tvaLabels.length,
  );

  const listsData: (string | null)[][] = [['Units', 'Categories', 'TVA']];
  for (let i = 0; i < maxRows; i++) {
    listsData.push([
      EXTERNAL_PRODUCT_UNITS[i]          ?? null,
      EXTERNAL_PRODUCT_CATEGORY_NAMES[i] ?? null,
      tvaLabels[i]                       ?? null,  // "20% — Standard"
    ]);
  }

  const refSheet = XLSX.utils.aoa_to_sheet(listsData);
  refSheet['!cols'] = [{ wch: 20 }, { wch: 24 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, refSheet, '_Lists'); // → sheet2.xml

  // ── Write workbook ────────────────────────────────────────────────────────
  const wbout: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // ── dataValidations XML ───────────────────────────────────────────────────
  const unitRef = `_Lists!$A$2:$A$${EXTERNAL_PRODUCT_UNITS.length + 1}`;
  const catRef  = `_Lists!$B$2:$B$${EXTERNAL_PRODUCT_CATEGORY_NAMES.length + 1}`;
  const tvaRef  = `_Lists!$C$2:$C$${tvaLabels.length + 1}`;

  const dvValidations = [
    // B — Unit
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"` +
    ` errorTitle="Invalid Unit" error="Select a unit from the dropdown."` +
    ` sqref="B2:B500"><formula1>${unitRef}</formula1></dataValidation>`,

    // D — Category
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"` +
    ` errorTitle="Invalid Category" error="Select a category from the dropdown."` +
    ` sqref="D2:D500"><formula1>${catRef}</formula1></dataValidation>`,

    // G — TVA Category (only if restaurant has TVA categories)
    ...(tvaLabels.length > 0
      ? [
          `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"` +
          ` errorTitle="Invalid TVA" error="Select a TVA rate from the dropdown."` +
          ` sqref="G2:G500"><formula1>${tvaRef}</formula1></dataValidation>`,
        ]
      : []),
  ];

  const dvBlock =
    `<dataValidations count="${dvValidations.length}">` +
    dvValidations.join('') +
    `</dataValidations>`;

  const filename = `${supplierName.replace(/\s+/g, '_')}_products_template.xlsx`;

  try {
    const zip = await JSZip.loadAsync(wbout);

    // 1. Hide _Lists in workbook.xml
    const wbFile = zip.file('xl/workbook.xml');
    if (wbFile) {
      let wbXml = await wbFile.async('string');
      wbXml = wbXml.replace(
        /(<sheet\b[^>]*?name="_Lists"[^>]*?)(\s*\/?>)/,
        (_, attrs, close) =>
          attrs.includes('state=') ? `${attrs}${close}` : `${attrs} state="hidden"${close}`,
      );
      zip.file('xl/workbook.xml', wbXml);
    }

    // 2. Inject dataValidations into sheet1.xml (Products)
    const prodFile = zip.file('xl/worksheets/sheet1.xml');
    if (prodFile) {
      const xml     = await prodFile.async('string');
      const patched = injectDV(xml, dvBlock);
      zip.file('xl/worksheets/sheet1.xml', patched);
    }

    const blob = await zip.generateAsync({
      type:        'blob',
      mimeType:    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      compression: 'DEFLATE',
    });
    triggerDownload(blob, filename);
  } catch {
    triggerDownload(
      new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      filename,
    );
  }
}