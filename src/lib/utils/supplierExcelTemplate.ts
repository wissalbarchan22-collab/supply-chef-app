// lib/utils/supplierTemplate.ts
// Generates and downloads the supplier import template.
//
// Sheet order visible to user:
//   sheet1.xml = "Suppliers"  ← first tab, what user sees and fills
//   sheet2.xml = "_Lists"     ← hidden, dropdown source
//
// <dataValidations> injected after </sheetData> in sheet1.xml (Suppliers).
// Formulas reference _Lists!$A$2:... — works in Excel, Google Sheets,
// LibreOffice, and Apple Numbers.

import * as XLSX from 'xlsx';
import JSZip from 'jszip';

// ─── Reference data ───────────────────────────────────────────────────────────

export const SUPPLIER_CATEGORIES: { id: string; name: string }[] = [
  { id: 'seafood',             name: 'Seafood'             },
  { id: 'bakeryAndPastry',     name: 'Bakery & Pastry'     },
  { id: 'freshProduce',        name: 'Fresh Produce'       },
  { id: 'meatAndPoultry',      name: 'Meat & Poultry'      },
  { id: 'dairyAndEggs',        name: 'Dairy & Eggs'        },
  { id: 'cerealsAndPasta',     name: 'Cereals & Pasta'     },
  { id: 'beverages',           name: 'Beverages'           },
  { id: 'frozenFoods',         name: 'Frozen Foods'        },
  { id: 'basicProducts',       name: 'Basic Products'      },
  { id: 'snacksAndAppetizers', name: 'Snacks & Appetizers' },
  { id: 'stationery',          name: 'Stationery'          },
  { id: 'driedFruits',         name: 'Dried Fruits & Nuts' }, // ← NEW
  { id: 'cleaningProducts',    name: 'Cleaning Products'   }, // ← NEW
];

export const CONTACT_METHODS: { id: string; name: string }[] = [
  { id: 'email',    name: 'Email'    },
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'sms',      name: 'SMS'      },
  { id: 'phone',    name: 'Phone'    },
];

export const SUPPLIER_CATEGORIES_LIST = SUPPLIER_CATEGORIES.map(c => c.id);
export const CONTACT_METHODS_LIST     = CONTACT_METHODS.map(m => m.id);

const CATEGORY_NAMES = SUPPLIER_CATEGORIES.map(c => c.name);
const METHOD_NAMES   = CONTACT_METHODS.map(m => m.name);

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

export async function downloadSupplierTemplate(): Promise<void> {
  const wb = XLSX.utils.book_new();

  // ── Suppliers sheet — FIRST → sheet1.xml (what user opens and fills) ──────
  const headers = [
    'Company Name *', 'Category *', 'Contact Email',
    'Phone', 'Contact Method', 'Sales Rep Name',
  ];
  const exampleRows = [
    ['Example: Fresh Market Co', 'Seafood', 'contact@freshmarket.com', '+212600000000', 'WhatsApp', 'John Doe'],
    ['', '', '', '', '', ''],
    ['', '', '', '', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  ws['!cols'] = [
    { wch: 28 }, { wch: 22 }, { wch: 28 },
    { wch: 18 }, { wch: 18 }, { wch: 22 },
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
  XLSX.utils.book_append_sheet(wb, ws, 'Suppliers'); // → sheet1.xml ✅

  // ── _Lists sheet — SECOND → sheet2.xml (hidden, dropdown source) ──────────
  const maxRows = Math.max(CATEGORY_NAMES.length, METHOD_NAMES.length);
  const listsData: (string | null)[][] = [['Category', 'Contact Method']];
  for (let i = 0; i < maxRows; i++) {
    listsData.push([CATEGORY_NAMES[i] ?? null, METHOD_NAMES[i] ?? null]);
  }
  const wsLists = XLSX.utils.aoa_to_sheet(listsData);
  wsLists['!cols'] = [{ wch: 22 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsLists, '_Lists'); // → sheet2.xml ✅

  // ── Write workbook ─────────────────────────────────────────────────────────
  const wbout: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // ── dataValidations XML — references _Lists (sheet2) ─────────────────────
  const catRef = `_Lists!$A$2:$A$${CATEGORY_NAMES.length + 1}`;
  const cmRef  = `_Lists!$B$2:$B$${METHOD_NAMES.length + 1}`;

  const dvBlock = [
    `<dataValidations count="2">`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Category" error="Please select a category from the dropdown."`,
    ` sqref="B2:B500"><formula1>${catRef}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Contact Method" error="Please select a contact method from the dropdown."`,
    ` sqref="E2:E500"><formula1>${cmRef}</formula1></dataValidation>`,
    `</dataValidations>`,
  ].join('');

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

    // 2. Inject dataValidations into sheet1.xml (Suppliers)
    const suppFile = zip.file('xl/worksheets/sheet1.xml');
    if (suppFile) {
      const xml     = await suppFile.async('string');
      const patched = injectDV(xml, dvBlock);
      zip.file('xl/worksheets/sheet1.xml', patched);
    }

    const blob = await zip.generateAsync({
      type:        'blob',
      mimeType:    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      compression: 'DEFLATE',
    });
    triggerDownload(blob, 'supplier_import_template.xlsx');
  } catch {
    triggerDownload(
      new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'supplier_import_template.xlsx',
    );
  }
}