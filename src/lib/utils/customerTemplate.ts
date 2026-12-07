// lib/utils/customerTemplate.ts
// Generates and downloads the bulk customer import template.
// Same approach as supplierTemplate.ts — Products first, _Lists hidden second.

import * as XLSX from 'xlsx';
import JSZip from 'jszip';

// ─── Reference data ───────────────────────────────────────────────────────────

export const CUSTOMER_BUSINESS_TYPES: { id: string; name: string }[] = [
  { id: 'restaurant',  name: 'Restaurant'  },
  { id: 'hotel',       name: 'Hotel'       },
  { id: 'cafe',        name: 'Café'        },
  { id: 'catering',    name: 'Catering'    },
  { id: 'retail',      name: 'Retail'      },
  { id: 'other',       name: 'Other'       },
];

export const CUSTOMER_CONTACT_METHODS: { id: string; name: string }[] = [
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'email',    name: 'Email'    },
  { id: 'phone',    name: 'Phone'    },
  { id: 'sms',      name: 'SMS'      },
];

export const CUSTOMER_BUSINESS_TYPE_IDS   = CUSTOMER_BUSINESS_TYPES.map(t => t.id);
export const CUSTOMER_CONTACT_METHOD_IDS  = CUSTOMER_CONTACT_METHODS.map(m => m.id);

const TYPE_NAMES   = CUSTOMER_BUSINESS_TYPES.map(t => t.name);
const METHOD_NAMES = CUSTOMER_CONTACT_METHODS.map(m => m.name);

// ─── XML helpers (same as bulkUploadService / supplierTemplate) ───────────────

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

export async function downloadCustomerTemplate(): Promise<void> {
  const wb = XLSX.utils.book_new();

  // ── Customers sheet — FIRST → sheet1.xml ─────────────────────────────────
  // A=Business Name*  B=Contact Name*  C=Phone*  D=Email
  // E=Business Type▾  F=Delivery Address  G=Account Number  H=Preferred Contact▾
  const headers = [
    'Business Name *', 'Contact Name *', 'Phone *', 'Email',
    'Business Type', 'Delivery Address', 'Account Number', 'Preferred Contact',
  ];
  const exampleRows = [
    ['Le Petit Bistro', 'Ahmed Benali', '+212612345678', 'ahmed@bistro.com',
     'Restaurant', '12 Rue Hassan II, Casablanca', 'ACC-001', 'WhatsApp'],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  ws['!cols'] = [
    { wch: 26 }, { wch: 20 }, { wch: 18 }, { wch: 28 },
    { wch: 16 }, { wch: 30 }, { wch: 16 }, { wch: 18 },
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
  XLSX.utils.book_append_sheet(wb, ws, 'Customers'); // → sheet1.xml

  // ── _Lists sheet — SECOND → sheet2.xml (hidden) ───────────────────────────
  const maxRows = Math.max(TYPE_NAMES.length, METHOD_NAMES.length);
  const listsData: (string | null)[][] = [['Business Type', 'Preferred Contact']];
  for (let i = 0; i < maxRows; i++) {
    listsData.push([TYPE_NAMES[i] ?? null, METHOD_NAMES[i] ?? null]);
  }
  const wsLists = XLSX.utils.aoa_to_sheet(listsData);
  wsLists['!cols'] = [{ wch: 18 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsLists, '_Lists'); // → sheet2.xml

  const wbout: ArrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // ── dataValidations — sheet references ────────────────────────────────────
  const typeRef   = `_Lists!$A$2:$A$${TYPE_NAMES.length + 1}`;
  const methodRef = `_Lists!$B$2:$B$${METHOD_NAMES.length + 1}`;

  const dvBlock = [
    `<dataValidations count="2">`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Business Type" error="Please select a business type from the dropdown."`,
    ` sqref="E2:E500"><formula1>${typeRef}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1"`,
    ` errorTitle="Invalid Contact Method" error="Please select a contact method from the dropdown."`,
    ` sqref="H2:H500"><formula1>${methodRef}</formula1></dataValidation>`,
    `</dataValidations>`,
  ].join('');

  try {
    const zip = await JSZip.loadAsync(wbout);

    // Hide _Lists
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

    // Inject into sheet1.xml (Customers)
    const custFile = zip.file('xl/worksheets/sheet1.xml');
    if (custFile) {
      const xml     = await custFile.async('string');
      const patched = injectDV(xml, dvBlock);
      zip.file('xl/worksheets/sheet1.xml', patched);
    }

    const blob = await zip.generateAsync({
      type:        'blob',
      mimeType:    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      compression: 'DEFLATE',
    });
    triggerDownload(blob, 'customer_import_template.xlsx');
  } catch {
    triggerDownload(
      new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'customer_import_template.xlsx',
    );
  }
}