// components/inventory/BulkUploadModal.tsx

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  X, Download, Upload, FileSpreadsheet, CheckCircle2,
  AlertTriangle, Loader2, ArrowRight, RefreshCw, ChevronDown,
  Package, PlusCircle,
} from 'lucide-react';
import { InventoryItem } from '../../lib/services/inventory';
import {
  generateBulkUploadTemplate,
  parseBulkUploadFile,
  processBulkUpload,
  BulkRow,
  BulkUploadResult,
  StorageAreaRef,
} from '../../lib/services/bulkUploadService';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/context/AuthContext';
import { useBusiness } from '../../lib/context/BusinessContext';

// ─── Props ────────────────────────────────────────────────────────────────────

interface BulkUploadModalProps {
  storageAreaId:   string;
  storageAreaName: string;
  storageAreas:    StorageAreaRef[];
  existingItems:   InventoryItem[];
  onClose:         () => void;
  onComplete:      (summary: BulkUploadResult) => void;
}

type Step = 'template' | 'upload' | 'preview' | 'processing' | 'done';

// ─── Accepted formats ─────────────────────────────────────────────────────────
const ACCEPTED_EXTENSIONS = '.xlsx,.xls,.csv,.ods';
const ACCEPTED_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
  'application/vnd.ms-excel',                                          // xls
  'text/csv',                                                          // csv
  'application/csv',                                                   // csv alt
  'application/vnd.oasis.opendocument.spreadsheet',                   // ods
];

function isAcceptedFile(file: File): boolean {
  if (ACCEPTED_MIME_TYPES.includes(file.type)) return true;
  return /\.(xlsx|xls|csv|ods)$/i.test(file.name);
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function BulkUploadModal({
  storageAreaId,
  storageAreaName,
  storageAreas,
  existingItems,
  onClose,
  onComplete,
}: BulkUploadModalProps) {
  const { user }           = useAuth();
  const { activeBusiness } = useBusiness();

  const [step,            setStep]           = useState<Step>('template');
  const [isDragging,      setIsDragging]     = useState(false);
  const [parseError,      setParseError]     = useState<string | null>(null);
  const [sheet1Rows,      setSheet1Rows]     = useState<BulkRow[]>([]);
  const [sheet2Rows,      setSheet2Rows]     = useState<BulkRow[]>([]);
  const [progress,        setProgress]       = useState(0);
  const [result,          setResult]         = useState<BulkUploadResult | null>(null);
  const [processError,    setProcessError]   = useState<string | null>(null);
  const [teamMemberId,    setTeamMemberId]   = useState<string | null>(null);
  const [isDownloading,   setIsDownloading]  = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Resolve team member id ────────────────────────────────────────────────
  useEffect(() => {
    if (!user || !activeBusiness) return;
    supabase
      .from('team_members')
      .select('id')
      .eq('user_id', user.id)
      .eq('business_id', activeBusiness.id)
      .eq('status', 'accepted')
      .limit(1)
      .single()
      .then(({ data }) => { if (data) setTeamMemberId(data.id); });
  }, [user, activeBusiness]);

  // ── Build storageAreaMap once ─────────────────────────────────────────────
  const storageAreaMap: Record<string, string> = Object.fromEntries(
    storageAreas.map(a => [a.name, a.id]),
  );

  // ── Template download ─────────────────────────────────────────────────────
  // generateBulkUploadTemplate is async (uses JSZip internally)
  const handleDownload = useCallback(async () => {
    setIsDownloading(true);
    try {
      await generateBulkUploadTemplate(existingItems, storageAreaName, storageAreas);
      setStep('upload');
    } catch (err) {
      console.error('Template generation failed:', err);
    } finally {
      setIsDownloading(false);
    }
  }, [existingItems, storageAreaName, storageAreas]);

  // ── File handling ─────────────────────────────────────────────────────────
  const handleFile = useCallback(async (file: File) => {
    setParseError(null);

    if (!isAcceptedFile(file)) {
      setParseError('Please upload a valid file (.xlsx, .xls, .csv, or .ods).');
      return;
    }

    try {
      const { sheet1Rows: s1, sheet2Rows: s2 } = await parseBulkUploadFile(file);
      if (s1.length === 0 && s2.length === 0) {
        setParseError(
          'No data found. Make sure "Received Qty" is filled in on Sheet 1, ' +
          'or products are added on Sheet 2.',
        );
        return;
      }
      setSheet1Rows(s1);
      setSheet2Rows(s2);
      setStep('preview');
    } catch (err) {
      setParseError((err as Error).message);
    }
  }, []);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // ── Processing ────────────────────────────────────────────────────────────
  const handleProcess = useCallback(async () => {
    if (!activeBusiness || !teamMemberId) {
      setProcessError('Business or team member context unavailable.');
      return;
    }
    setStep('processing');
    setProgress(0);
    setProcessError(null);

    try {
      const summary = await processBulkUpload(
        [...sheet1Rows, ...sheet2Rows],
        activeBusiness.id,
        storageAreaMap,
        storageAreaId,
        teamMemberId,
        (done, total) => setProgress(Math.round((done / total) * 100)),
      );
      setResult(summary);
      setStep('done');
    } catch (err) {
      setProcessError((err as Error).message || 'An error occurred during processing.');
      setStep('preview');
    }
  }, [activeBusiness, teamMemberId, sheet1Rows, sheet2Rows, storageAreaMap, storageAreaId]);

  const handleDone = () => {
    if (result) onComplete(result);
    onClose();
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const validUpdates = sheet1Rows.filter(r => !r.error);
  const validCreates = sheet2Rows.filter(r => !r.error);
  const invalidRows  = [...sheet1Rows, ...sheet2Rows].filter(r => r.error);
  const totalValid   = validUpdates.length + validCreates.length;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-violet-100 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900 leading-tight">Bulk Upload</h2>
              <p className="text-[11px] text-gray-400 leading-tight truncate max-w-[200px]">{storageAreaName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StepIndicator current={step} />
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
            >
              <X size={14} color="#64748B" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">

          {/* Step 1: Template */}
          {step === 'template' && (
            <div className="p-5 flex flex-col gap-4">
              <div className="rounded-2xl bg-violet-50 border border-violet-100 p-4">
                <p className="text-sm font-semibold text-violet-800 mb-1">How it works</p>
                <ol className="text-[13px] text-violet-700 space-y-1.5 list-decimal list-inside">
                  <li>Download the pre-filled Excel template (.xlsx)</li>
                  <li><strong>Sheet 1</strong> — fill <em>Received Qty</em> for existing products</li>
                  <li><strong>Sheet 2</strong> — add new products with all columns</li>
                  <li>Upload — preview before anything is saved</li>
                </ol>
              </div>

              {/* Storage areas pill list */}
              {storageAreas.length > 0 && (
                <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Storage areas in dropdown
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {storageAreas.map(a => (
                      <span
                        key={a.id}
                        className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${
                          a.name === storageAreaName
                            ? 'bg-violet-100 text-violet-700'
                            : 'bg-white border border-gray-200 text-gray-500'
                        }`}
                      >
                        {a.name === storageAreaName ? '★ ' : ''}{a.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center flex-shrink-0">
                  <Package size={18} className="text-gray-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    {existingItems.length} existing product{existingItems.length !== 1 ? 's' : ''}
                  </p>
                  <p className="text-[12px] text-gray-400">Pre-filled on Sheet 1</p>
                </div>
              </div>

              <button
                onClick={handleDownload}
                disabled={isDownloading}
                className="w-full h-12 rounded-2xl bg-violet-600 hover:bg-violet-700 active:bg-violet-800 disabled:bg-violet-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-[0_4px_12px_rgba(124,58,237,0.3)] hover:-translate-y-[1px] disabled:shadow-none disabled:cursor-wait"
              >
                {isDownloading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Preparing template…
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    Download Template (.xlsx)
                  </>
                )}
              </button>

              <button
                onClick={() => setStep('upload')}
                className="w-full h-10 rounded-2xl border border-gray-200 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
              >
                I already have the template →
              </button>
            </div>
          )}

          {/* Step 2: Upload */}
          {step === 'upload' && (
            <div className="p-5 flex flex-col gap-4">
              <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`
                  rounded-2xl border-2 border-dashed p-8 flex flex-col items-center gap-3 cursor-pointer transition-all
                  ${isDragging
                    ? 'border-violet-400 bg-violet-50 scale-[1.01]'
                    : 'border-gray-200 bg-gray-50 hover:border-violet-300 hover:bg-violet-50/40'}
                `}
              >
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isDragging ? 'bg-violet-200' : 'bg-white shadow-sm'}`}>
                  <Upload size={24} className={isDragging ? 'text-violet-600' : 'text-gray-400'} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-gray-700">
                    {isDragging ? 'Drop your file here' : 'Drag & drop your file'}
                  </p>
                  <p className="text-[12px] text-gray-400 mt-0.5">or click to browse</p>
                  {/* Format badges */}
                  <div className="flex items-center justify-center gap-1.5 mt-2.5 flex-wrap">
                    {['.xlsx', '.xls', '.csv', '.ods'].map(ext => (
                      <span
                        key={ext}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-500"
                      >
                        {ext}
                      </span>
                    ))}
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={onInputChange}
                  className="hidden"
                />
              </div>

              {parseError && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-xl">
                  <AlertTriangle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-[12px] text-red-600">{parseError}</p>
                </div>
              )}

              <button
                onClick={() => setStep('template')}
                className="w-full h-10 rounded-2xl border border-gray-200 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
              >
                ← Back to template
              </button>
            </div>
          )}

          {/* Step 3: Preview */}
          {step === 'preview' && (
            <div className="p-5 flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2">
                <SummaryPill icon={<RefreshCw size={13} />}    count={validUpdates.length} label="To update" color="blue"  />
                <SummaryPill icon={<PlusCircle size={13} />}   count={validCreates.length} label="To create" color="green" />
                <SummaryPill icon={<AlertTriangle size={13} />} count={invalidRows.length} label="Errors"    color="red"   />
              </div>

              {processError && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-100 rounded-xl">
                  <AlertTriangle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
                  <p className="text-[12px] text-red-600">{processError}</p>
                </div>
              )}

              <div className="rounded-2xl border border-gray-100 overflow-hidden">
                {validUpdates.length > 0 && (
                  <PreviewSection title={`Update existing (${validUpdates.length})`} color="blue"  rows={validUpdates} isUpdate />
                )}
                {validCreates.length > 0 && (
                  <PreviewSection title={`Create new (${validCreates.length})`}      color="green" rows={validCreates} isUpdate={false} />
                )}
                {invalidRows.length > 0 && (
                  <PreviewSection title={`Skipped — errors (${invalidRows.length})`} color="red"   rows={invalidRows} isUpdate={false} showErrors />
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep('upload')}
                  className="flex-1 h-11 rounded-2xl border border-gray-200 text-sm text-gray-500 hover:bg-gray-50 transition-colors font-medium"
                >
                  Upload again
                </button>
                <button
                  onClick={handleProcess}
                  disabled={totalValid === 0}
                  className="flex-[2] h-11 rounded-2xl bg-violet-600 hover:bg-violet-700 disabled:bg-gray-200 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-[0_4px_12px_rgba(124,58,237,0.25)] hover:-translate-y-[1px] disabled:shadow-none disabled:cursor-not-allowed"
                >
                  Confirm & Apply {totalValid > 0 && `(${totalValid})`}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Processing */}
          {step === 'processing' && (
            <div className="p-8 flex flex-col items-center gap-6">
              <div className="w-16 h-16 rounded-3xl bg-violet-100 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-violet-600 animate-spin" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-gray-800">Applying changes…</p>
                <p className="text-[12px] text-gray-400 mt-1">Updating stock counts and alerts</p>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                <div
                  className="h-2 rounded-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[12px] text-gray-400">{progress}% complete</p>
            </div>
          )}

          {/* Step 5: Done */}
          {step === 'done' && result && (
            <div className="p-5 flex flex-col gap-4">
              <div className="flex flex-col items-center gap-3 py-4">
                <div className="w-16 h-16 rounded-3xl bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="w-9 h-9 text-green-500" />
                </div>
                <p className="text-base font-bold text-gray-900">Done!</p>
                <p className="text-[13px] text-gray-400 text-center">
                  Stock updated for <strong className="text-gray-700">{storageAreaName}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ResultCard count={result.updated} label="Products updated" color="blue"  icon={<RefreshCw size={15} />} />
                <ResultCard count={result.created} label="Products created" color="green" icon={<PlusCircle size={15} />} />
              </div>

              {result.errors.length > 0 && (
                <div className="rounded-2xl border border-red-100 bg-red-50 p-3">
                  <p className="text-[12px] font-bold text-red-600 mb-2">
                    {result.errors.length} item{result.errors.length !== 1 ? 's' : ''} failed
                  </p>
                  {result.errors.map((e, i) => (
                    <p key={i} className="text-[11px] text-red-500">
                      • <strong>{e.name}</strong>: {e.reason}
                    </p>
                  ))}
                </div>
              )}

              <button
                onClick={handleDone}
                className="w-full h-12 rounded-2xl bg-[#22C55E] hover:bg-[#16a34a] text-white font-bold text-sm transition-all shadow-[0_4px_12px_rgba(34,197,94,0.3)] hover:-translate-y-[1px]"
              >
                Back to inventory
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StepIndicator({ current }: { current: Step }) {
  const steps: Step[] = ['template', 'upload', 'preview', 'processing', 'done'];
  const idx = steps.indexOf(current);
  return (
    <div className="flex items-center gap-1 mr-1">
      {steps.slice(0, 4).map((_, i) => (
        <div
          key={i}
          className={`rounded-full transition-all ${
            i < idx   ? 'w-4 h-1.5 bg-violet-400' :
            i === idx ? 'w-4 h-1.5 bg-violet-600' :
                        'w-1.5 h-1.5 bg-gray-200'
          }`}
        />
      ))}
    </div>
  );
}

function SummaryPill({ icon, count, label, color }: {
  icon: React.ReactNode; count: number; label: string; color: 'blue' | 'green' | 'red';
}) {
  const colors = {
    blue:  'bg-blue-50  border-blue-100  text-blue-700',
    green: 'bg-green-50 border-green-100 text-green-700',
    red:   'bg-red-50   border-red-100   text-red-600',
  };
  return (
    <div className={`rounded-xl border p-3 flex flex-col gap-1 ${colors[color]}`}>
      <div className="flex items-center gap-1.5 opacity-70">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-xl font-bold">{count}</p>
    </div>
  );
}

function PreviewSection({ title, color, rows, isUpdate, showErrors = false }: {
  title: string; color: 'blue' | 'green' | 'red';
  rows: BulkRow[]; isUpdate: boolean; showErrors?: boolean;
}) {
  const [open, setOpen] = useState(true);
  const headerColors = {
    blue:  'bg-blue-50  text-blue-700',
    green: 'bg-green-50 text-green-700',
    red:   'bg-red-50   text-red-600',
  };
  return (
    <div className="border-b border-gray-100 last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-left ${headerColors[color]}`}
      >
        <span className="text-[11px] font-bold uppercase tracking-wide">{title}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="divide-y divide-gray-50">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-white hover:bg-gray-50/60 transition-colors">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-gray-800 truncate">{row.name}</p>
                {showErrors && row.error ? (
                  <p className="text-[11px] text-red-400 mt-0.5">{row.error}</p>
                ) : (
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {row.unit} · {row.category} · {row.storage_area_name}
                  </p>
                )}
              </div>
              {!showErrors && (
                <div className="text-right flex-shrink-0 ml-3">
                  {isUpdate ? (
                    <span className="text-[12px] font-bold text-blue-600">
                      +{row.received_qty}
                      <span className="text-[10px] font-normal text-gray-400 ml-0.5">{row.unit}</span>
                    </span>
                  ) : (
                    <span className="text-[12px] font-bold text-green-600">
                      {row.received_qty}
                      <span className="text-[10px] font-normal text-gray-400 ml-0.5">{row.unit}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ResultCard({ count, label, color, icon }: {
  count: number; label: string; color: 'blue' | 'green'; icon: React.ReactNode;
}) {
  const colors = {
    blue:  'bg-blue-50  border-blue-100  text-blue-700',
    green: 'bg-green-50 border-green-100 text-green-700',
  };
  return (
    <div className={`rounded-2xl border p-4 flex flex-col gap-1 ${colors[color]}`}>
      <div className="flex items-center gap-1.5 opacity-60">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-3xl font-black">{count}</p>
    </div>
  );
}