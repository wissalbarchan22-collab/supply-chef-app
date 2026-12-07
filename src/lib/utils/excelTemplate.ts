// lib/utils/excelTemplate.ts
// Generates and downloads the internal product import template.
//
// DROPDOWN FIX (same approach as bulkUploadService.ts):
//  - Products sheet appended FIRST → sheet1.xml (what user sees)
//  - _Lists sheet appended SECOND → sheet2.xml (hidden, dropdown source)
//  - tva_map sheet appended THIRD → sheet3.xml (hidden, TVA lookup)
//  - <dataValidations> injected after </sheetData> in sheet1.xml
//    (Excel strict OOXML ordering — before </worksheet> is silently ignored)
//  - workbook.xml patched to add state="hidden" on _Lists and tva_map
//  - Sheet references work in Excel, Google Sheets, LibreOffice, Numbers

import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { TvaCategory } from '../../types/Tva';

// ─── Reference data ───────────────────────────────────────────────────────────

export const IMPORT_UNITS = [
  'Piece', 'Packet', 'Box', 'Case', 'Bag', 'Bottle',
  'Liter (L)', 'Milliliter (mL)', 'Kilogram (Kg)', 'Gram (g)', 'Dozen',
];

export const ALL_CATEGORIES: { id: string; name: string }[] = [
  { id: 'seafood',             name: 'Seafood'              },
  { id: 'bakeryAndPastry',     name: 'Bakery and Pastry'    },
  { id: 'freshProduce',        name: 'Fresh Produce'        },
  { id: 'meatAndPoultry',      name: 'Meat and Poultry'     },
  { id: 'dairyAndEggs',        name: 'Dairy and Eggs'       },
  { id: 'cerealsAndPasta',     name: 'Cereals and Pasta'    },
  { id: 'beverages',           name: 'Beverages'            },
  { id: 'frozenFoods',         name: 'Frozen Foods'         },
  { id: 'basicProducts',       name: 'Basic Products'       },
  { id: 'snacksAndAppetizers', name: 'Snacks and Appetizers'},
  { id: 'stationery',          name: 'Stationery'           },
  { id: 'driedFruits',         name: 'Dried Fruits and Nuts' }, // ← NEW
  { id: 'cleaningProducts',    name: 'Cleaning Products'     }, // ← NEW
];

export interface CategoryOption { id: string; name: string; }

// ─── TVA helpers ──────────────────────────────────────────────────────────────

export function buildTvaLabel(tva: TvaCategory): string {
  return `${tva.name} — ${tva.rate}%`;
}

export function buildTvaMap(tvaCategories: TvaCategory[]): Record<string, number> {
  return Object.fromEntries(tvaCategories.map(t => [buildTvaLabel(t), t.rate]));
}

// ─── Category helpers ─────────────────────────────────────────────────────────

/** "Fresh Produce" → "freshProduce" */
export function categoryNameToId(name: string): string | null {
  if (!name) return null;
  const match = ALL_CATEGORIES.find(
    c => c.name.toLowerCase() === name.trim().toLowerCase(),
  );
  return match?.id ?? null;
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

export async function downloadProductTemplate(tvaCategories: TvaCategory[]): Promise<void> {
  const wb = XLSX.utils.book_new();

  const tvaLabels     = tvaCategories.map(buildTvaLabel);
  const categoryNames = ALL_CATEGORIES.map(c => c.name);

  // ── Products sheet — FIRST → sheet1.xml (what user opens and fills) ───────
  const headers = [
    'Product Name *', 'Unit *', 'Price *', 'Category *',
    'TVA', 'Barcode / SKU', 'Minimum Order', 'Description', 'Status',
  ];
  const exampleRows = [
    [
      'Example: Fresh Salmon', 'Kilogram (Kg)', '12.50', 'Seafood',
      tvaLabels[0] ?? '', 'SKU-001', '5', 'Wild caught Atlantic salmon', 'available',
    ],
    ['', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  ws['!cols'] = [
    { wch: 28 }, { wch: 16 }, { wch: 10 }, { wch: 26 },
    { wch: 20 }, { wch: 16 }, { wch: 14 }, { wch: 35 }, { wch: 14 },
  ];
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
  XLSX.utils.book_append_sheet(wb, ws, 'Products'); // → sheet1.xml ✅

  // ── _Lists sheet — SECOND → sheet2.xml (hidden, dropdown source) ──────────
  // Col A = Category names | Col B = Units | Col C = TVA labels
  const maxRows = Math.max(categoryNames.length, IMPORT_UNITS.length, tvaLabels.length);
  const listsData: (string | null)[][] = [['Categories', 'Units', 'TVA']];
  for (let i = 0; i < maxRows; i++) {
    listsData.push([
      categoryNames[i] ?? null,
      IMPORT_UNITS[i]  ?? null,
      tvaLabels[i]     ?? null,
    ]);
  }
  const refSheet = XLSX.utils.aoa_to_sheet(listsData);
  refSheet['!cols'] = [{ wch: 26 }, { wch: 20 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, refSheet, '_Lists'); // → sheet2.xml ✅

  // ── tva_map sheet — THIRD → sheet3.xml (hidden, used by parser) ───────────
  const tvaMap = buildTvaMap(tvaCategories);
  const tvaMapData: (string | number)[][] = [
    ['label', 'rate'],
    ...Object.entries(tvaMap).map(([l, r]) => [l, r]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(tvaMapData),
    'tva_map',
  ); // → sheet3.xml ✅

  // ── Write workbook ─────────────────────────────────────────────────────────
  const wbout: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // ── dataValidations XML — references _Lists (sheet2) ─────────────────────
  const catRef  = `_Lists!$A$2:$A$${categoryNames.length + 1}`;
  const unitRef = `_Lists!$B$2:$B$${IMPORT_UNITS.length + 1}`;
  const tvaRef  = tvaLabels.length > 0
    ? `_Lists!$C$2:$C$${tvaLabels.length + 1}`
    : '"N/A"';

  const dvBlock = [
    `<dataValidations count="4">`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Unit" error="Select a unit from the dropdown."`,
    ` sqref="B2:B500"><formula1>${unitRef}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Category" error="Select a category from the dropdown."`,
    ` sqref="D2:D500"><formula1>${catRef}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid TVA" error="Select a TVA rate from the dropdown."`,
    ` sqref="E2:E500"><formula1>${tvaRef}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Status" error="Use available or unavailable."`,
    ` sqref="I2:I500"><formula1>&quot;available,unavailable&quot;</formula1></dataValidation>`,
    `</dataValidations>`,
  ].join('');

  try {
    const zip = await JSZip.loadAsync(wbout);

    // 1. Hide _Lists and tva_map in workbook.xml
    const wbFile = zip.file('xl/workbook.xml');
    if (wbFile) {
      let wbXml = await wbFile.async('string');
      for (const sheetName of ['_Lists', 'tva_map']) {
        wbXml = wbXml.replace(
          new RegExp(`(<sheet\\b[^>]*?name="${sheetName}"[^>]*?)(\\s*\\/?>)`),
          (_, attrs, close) =>
            attrs.includes('state=') ? `${attrs}${close}` : `${attrs} state="hidden"${close}`,
        );
      }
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
    triggerDownload(blob, 'product_import_template.xlsx');
  } catch (err) {
    console.error('JSZip failed:', err);
    triggerDownload(
      new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'product_import_template.xlsx',
    );
  }
}