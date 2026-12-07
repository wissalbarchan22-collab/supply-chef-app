/**
 * ExternalProductImportModal.tsx
 * Modal for bulk importing external supplier products.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X, Download, Upload, FileSpreadsheet, CheckCircle2,
  AlertCircle, Loader2, ChevronDown, ChevronUp, AlertTriangle, RefreshCw,
} from 'lucide-react';
import { useBusiness } from '../../lib/context/BusinessContext';
import { supabase } from '../../lib/supabase';
import { downloadExternalProductTemplate, buildTvaLabel } from '../../lib/utils/externalProductTemplate';
import { importExternalProductsFromExcel, ExternalProductImportResult } from '../../lib/services/bulkExternalProductImport';
import { useToast } from '../../lib/hooks/useToast';

// ── Types ──────────────────────────────────────────────────────────────────

type ModalState =
  | { phase: 'idle' }
  | { phase: 'downloading' }
  | { phase: 'importing' }
  | { phase: 'results'; result: ExternalProductImportResult };

interface TvaCategory { name: string; rate: number; }

interface Props {
  isOpen:       boolean;
  onClose:      () => void;
  onSuccess:    () => void;
  supplierId:   string;
  supplierName: string;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function ExternalProductImportModal({
  isOpen, onClose, onSuccess, supplierId, supplierName,
}: Props) {
  const { activeBusiness } = useBusiness();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [state, setState]               = useState<ModalState>({ phase: 'idle' });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging]     = useState(false);
  const [errorsExpanded, setErrorsExpanded] = useState(false);

  // TVA categories fetched once when the modal opens
  const [tvaCategories, setTvaCategories]   = useState<TvaCategory[]>([]);
  const [tvaLoading, setTvaLoading]         = useState(false);

  // ── Fetch restaurant's TVA categories ─────────────────────────────────
  useEffect(() => {
    if (!isOpen || !activeBusiness) return;
    setTvaLoading(true);
    supabase
      .from('tva_categories')
      .select('name, rate')
      .eq('business_id', activeBusiness.id)
      .order('rate', { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setTvaCategories(data as TvaCategory[]);
      })
      .finally(() => setTvaLoading(false));
  }, [isOpen, activeBusiness]);

  const handleClose = () => {
    setState({ phase: 'idle' });
    setSelectedFile(null);
    setErrorsExpanded(false);
    onClose();
  };

  const handleDone = (count: number) => {
    handleClose();
    if (count > 0) onSuccess();
  };

  // ── Download template ──────────────────────────────────────────────────
  const handleDownloadTemplate = async () => {
    setState({ phase: 'downloading' });
    try {
      await downloadExternalProductTemplate(
        supplierName,
        tvaCategories,   // ← [{ name, rate }, …] — labels built inside template util
      );
      toast.success('Template downloaded!');
    } catch {
      toast.error('Failed to generate template. Please try again.');
    } finally {
      setState({ phase: 'idle' });
    }
  };

  // ── File selection ─────────────────────────────────────────────────────
  const handleFileSelect = (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Please upload an Excel file (.xlsx or .xls).');
      return;
    }
    setSelectedFile(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Import ─────────────────────────────────────────────────────────────
  const handleImport = async () => {
    if (!selectedFile || !activeBusiness) return;
    setState({ phase: 'importing' });
    try {
      const buffer = await selectedFile.arrayBuffer();
      const result = await importExternalProductsFromExcel(
        buffer, supplierId, activeBusiness.id,
      );
      setState({ phase: 'results', result });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed. Please try again.');
      setState({ phase: 'idle' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 tracking-tight">Upload Invoice</h2>
              <p className="text-[11px] text-gray-400 font-medium">{supplierName}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">

          {/* Results phase */}
          {state.phase === 'results' && (
            <ResultsView
              result={state.result}
              errorsExpanded={errorsExpanded}
              onToggleErrors={() => setErrorsExpanded(v => !v)}
              onDone={() => handleDone(state.result.imported + state.result.updated)}
              onImportMore={() => {
                setState({ phase: 'idle' });
                setSelectedFile(null);
                setErrorsExpanded(false);
              }}
            />
          )}

          {/* Idle / Importing phase */}
          {state.phase !== 'results' && (
            <>
              {/* Step 1 — Download */}
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                  <p className="text-sm font-semibold text-gray-800">Download the template</p>
                </div>
                <ul className="text-xs text-gray-500 space-y-1 pl-7">
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Units and categories as dropdowns</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>
                    {tvaLoading
                      ? <span className="text-gray-400 italic">Loading your TVA categories…</span>
                      : tvaCategories.length > 0
                      ? <>TVA dropdown: <strong className="text-gray-700">{tvaCategories.map(t => buildTvaLabel(t.rate, t.name)).join(', ')}</strong></>
                      : <span className="text-amber-600">No TVA categories found — add them in Settings first</span>}
                  </li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Existing products will be updated with new prices</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Open with Microsoft Excel or LibreOffice for best results</li>
                </ul>
                <button
                  onClick={handleDownloadTemplate}
                  disabled={state.phase === 'downloading' || tvaLoading}
                  className="ml-7 flex items-center gap-2 px-4 py-2 bg-white border border-blue-200 text-blue-600 rounded-xl text-xs font-semibold hover:bg-blue-50 transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
                >
                  {state.phase === 'downloading'
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Download className="w-3.5 h-3.5" />}
                  {state.phase === 'downloading' ? 'Preparing…' : 'Download Template'}
                </button>
              </div>

              {/* Step 2 — Fill */}
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                  <p className="text-sm font-semibold text-gray-800">Fill in your products</p>
                </div>
                <ul className="text-xs text-gray-500 space-y-1 pl-7">
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Columns marked <strong className="text-gray-700">*</strong> are required</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Delete the example row before uploading</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>Same product names will be updated, not duplicated</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>TVA Category is optional — leave blank if not applicable</li>
                </ul>
              </div>

              {/* Step 3 — Upload */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                  <p className="text-sm font-semibold text-gray-800">Upload your completed file</p>
                </div>
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`ml-7 rounded-2xl border-2 border-dashed cursor-pointer transition-all p-6 flex flex-col items-center justify-center gap-2 ${
                    isDragging      ? 'border-violet-400 bg-violet-50'
                    : selectedFile  ? 'border-green-300 bg-green-50'
                    : 'border-gray-200 bg-gray-50 hover:border-violet-300 hover:bg-violet-50/50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={handleInputChange}
                  />
                  {selectedFile ? (
                    <>
                      <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                      </div>
                      <p className="text-sm font-semibold text-green-700">{selectedFile.name}</p>
                      <p className="text-[11px] text-gray-400">
                        {(selectedFile.size / 1024).toFixed(1)} KB · Click to change
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                        <Upload className="w-5 h-5 text-gray-400" />
                      </div>
                      <p className="text-sm font-semibold text-gray-600">Drop your Excel file here</p>
                      <p className="text-[11px] text-gray-400">or click to browse · .xlsx / .xls</p>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── Footer ── */}
        {state.phase !== 'results' && (
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
            <button
              onClick={handleClose}
              className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={!selectedFile || state.phase === 'importing' || state.phase === 'downloading'}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm font-bold rounded-xl hover:from-violet-600 hover:to-purple-700 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {state.phase === 'importing'
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Importing…</>
                : <><Upload className="w-4 h-4" /> Import Products</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Results ────────────────────────────────────────────────────────────────

function ResultsView({
  result, errorsExpanded, onToggleErrors, onDone, onImportMore,
}: {
  result: ExternalProductImportResult;
  errorsExpanded: boolean;
  onToggleErrors: () => void;
  onDone: () => void;
  onImportMore: () => void;
}) {
  const total = result.imported + result.updated;
  const allFailed         = total === 0 && result.failed > 0;
  const nothingProcessed  = total === 0 && result.failed === 0;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className={`rounded-2xl p-4 ${
        nothingProcessed ? 'bg-amber-50 border border-amber-100'
        : allFailed      ? 'bg-red-50 border border-red-100'
        :                  'bg-green-50 border border-green-100'
      }`}>
        <div className="flex items-center gap-3 mb-3">
          {nothingProcessed
            ? <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            : allFailed
            ? <AlertCircle  className="w-5 h-5 text-red-500 shrink-0" />
            : <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />}
          <p className="text-sm font-bold text-gray-900">
            {nothingProcessed ? 'No products found in the file'
            : allFailed       ? 'Import could not be completed'
            :                   'Import complete'}
          </p>
        </div>
        {nothingProcessed ? (
          <p className="text-xs text-amber-700 pl-8">
            Make sure you added products below the header row and deleted the example row.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <StatChip value={result.imported} label="New"     color="green" />
            <StatChip value={result.updated}  label="Updated" color="blue"  />
            <StatChip value={result.failed}   label="Failed"  color="red"   />
          </div>
        )}
      </div>

      {/* Errors collapsible */}
      {result.errors.length > 0 && (
        <div className="rounded-2xl border border-gray-100 overflow-hidden">
          <button
            onClick={onToggleErrors}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-semibold text-gray-700">
                {result.errors.length} row{result.errors.length !== 1 ? 's' : ''} with issues
              </span>
            </div>
            {errorsExpanded
              ? <ChevronUp   className="w-4 h-4 text-gray-400" />
              : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </button>
          {errorsExpanded && (
            <div className="divide-y divide-gray-50 max-h-52 overflow-y-auto">
              {result.errors.map((err, i) => (
                <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                  <span className="text-[10px] font-bold text-gray-400 mt-0.5 shrink-0 w-10">
                    {err.row > 0 ? `Row ${err.row}` : '—'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-800 truncate">{err.name}</p>
                    <p className="text-[11px] text-gray-500">{err.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 pt-1">
        {!nothingProcessed && (
          <button
            onClick={onImportMore}
            className="flex-1 px-4 py-2.5 text-sm font-semibold text-violet-600 border border-violet-200 rounded-xl hover:bg-violet-50 transition-all flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Import more
          </button>
        )}
        <button
          onClick={onDone}
          className="flex-1 px-4 py-2.5 bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm font-bold rounded-xl hover:from-violet-600 hover:to-purple-700 transition-all shadow-sm"
        >
          Done
        </button>
      </div>
    </div>
  );
}

// ── StatChip ───────────────────────────────────────────────────────────────

function StatChip({ value, label, color }: {
  value: number;
  label: string;
  color: 'green' | 'blue' | 'amber' | 'red';
}) {
  const colors = {
    green: 'bg-green-100 text-green-700',
    blue:  'bg-blue-100 text-blue-700',
    amber: 'bg-amber-100 text-amber-700',
    red:   'bg-red-100 text-red-700',
  };
  if (value === 0 && color !== 'green') return (
    <div className="flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl bg-gray-100">
      <span className="text-lg font-bold text-gray-400">0</span>
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</span>
    </div>
  );
  return (
    <div className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl ${colors[color]}`}>
      <span className="text-lg font-bold">{value}</span>
      <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
    </div>
  );
}