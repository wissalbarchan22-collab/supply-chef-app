import React, { useCallback, useRef, useState } from 'react';
import {
  X, Download, Upload, FileSpreadsheet, CheckCircle2,
  AlertCircle, Loader2, ChevronDown, ChevronUp, AlertTriangle, Tag,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../lib/context/BusinessContext';
import { tvaCategoriesService } from '../../lib/services/tvaCategories';
import { supabase } from '../../lib/supabase';
import { downloadProductTemplate } from '../../lib/utils/excelTemplate';
import { importProductsFromExcel, ImportResult } from '../../lib/services/bulkProductImport';
import { useToast } from '../../lib/hooks/useToast';

type ModalState =
  | { phase: 'idle' }
  | { phase: 'downloading' }
  | { phase: 'importing' }
  | { phase: 'results'; result: ImportResult };

interface Props { isOpen: boolean; onClose: () => void; onSuccess: () => void; }

export default function BulkImportModal({ isOpen, onClose, onSuccess }: Props) {
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [state,           setState]          = useState<ModalState>({ phase: 'idle' });
  const [selectedFile,    setSelectedFile]   = useState<File | null>(null);
  const [isDragging,      setIsDragging]     = useState(false);
  const [errorsExpanded,  setErrorsExpanded] = useState(false);

  const handleClose = () => {
    setState({ phase: 'idle' }); setSelectedFile(null); setErrorsExpanded(false); onClose();
  };

  const handleDone = (imported: number) => { handleClose(); if (imported > 0) onSuccess(); };

  const handleDownloadTemplate = async () => {
    if (!activeBusiness) { toast.error(t('bulkImportModal.error.noActiveBusiness')); return; }
    setState({ phase: 'downloading' });
    try {
      const tvaCategories = await tvaCategoriesService.getTvaCategories(activeBusiness.id);
      await downloadProductTemplate(tvaCategories ?? []);
      toast.success(t('bulkImportModal.toast.templateDownloaded'));
    } catch (err) {
      toast.error(t('bulkImportModal.error.templateFailed'));
      console.error(err);
    } finally { setState({ phase: 'idle' }); }
  };

  const handleFileSelect = (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error(t('bulkImportModal.error.invalidFile')); return;
    }
    setSelectedFile(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (file) handleFileSelect(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const file = e.dataTransfer.files[0]; if (file) handleFileSelect(file);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImport = async () => {
    if (!selectedFile || !activeBusiness) return;
    setState({ phase: 'importing' });
    try {
      const { data: supplier, error: supplierError } = await supabase.from('suppliers').select('id')
        .eq('business_id', activeBusiness.id).eq('is_internal', true).single();
      if (supplierError || !supplier) throw new Error(t('bulkImportModal.error.noSupplier'));
      const buffer = await selectedFile.arrayBuffer();
      const result = await importProductsFromExcel(buffer, supplier.id, activeBusiness.id);
      setState({ phase: 'results', result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('bulkImportModal.error.importFailed');
      toast.error(msg);
      setState({ phase: 'idle' });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 tracking-tight">{t('bulkImportModal.header.title')}</h2>
              <p className="text-[11px] text-gray-400 font-medium">{t('bulkImportModal.header.subtitle')}</p>
            </div>
          </div>
          <button onClick={handleClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
          {state.phase === 'results' && (
            <ResultsView
              result={state.result} errorsExpanded={errorsExpanded}
              onToggleErrors={() => setErrorsExpanded(v => !v)}
              onDone={() => handleDone(state.result.imported)}
              onImportMore={() => { setState({ phase: 'idle' }); setSelectedFile(null); setErrorsExpanded(false); }}
            />
          )}

          {state.phase !== 'results' && (
            <>
              {/* Step 1 */}
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                  <p className="text-sm font-semibold text-gray-800">{t('bulkImportModal.steps.step1.title')}</p>
                </div>
                <ul className="text-xs text-gray-500 space-y-1 pl-7">
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step1.hint1')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step1.hint2')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step1.hint3')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step1.hint4')}</li>
                </ul>
                <button onClick={handleDownloadTemplate} disabled={state.phase === 'downloading'}
                  className="ml-7 flex items-center gap-2 px-4 py-2 bg-white border border-blue-200 text-blue-600 rounded-xl text-xs font-semibold hover:bg-blue-50 transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm">
                  {state.phase === 'downloading' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  {state.phase === 'downloading' ? t('bulkImportModal.steps.step1.preparing') : t('bulkImportModal.steps.step1.downloadButton')}
                </button>
              </div>

              {/* Step 2 */}
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                  <p className="text-sm font-semibold text-gray-800">{t('bulkImportModal.steps.step2.title')}</p>
                </div>
                <ul className="text-xs text-gray-500 space-y-1 pl-7">
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step2.hint1')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step2.hint2')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step2.hint3')}</li>
                  <li className="flex items-start gap-1.5"><span className="text-gray-300 mt-0.5">•</span>{t('bulkImportModal.steps.step2.hint4')}</li>
                </ul>
              </div>

              {/* Step 3 */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                  <p className="text-sm font-semibold text-gray-800">{t('bulkImportModal.steps.step3.title')}</p>
                </div>
                <div
                  onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`ml-7 rounded-2xl border-2 border-dashed cursor-pointer transition-all p-6 flex flex-col items-center justify-center gap-2 ${
                    isDragging      ? 'border-violet-400 bg-violet-50'
                    : selectedFile ? 'border-green-300 bg-green-50'
                    : 'border-gray-200 bg-gray-50 hover:border-violet-300 hover:bg-violet-50/50'
                  }`}>
                  <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleInputChange} />
                  {selectedFile ? (
                    <>
                      <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                      </div>
                      <p className="text-sm font-semibold text-green-700">{selectedFile.name}</p>
                      <p className="text-[11px] text-gray-400">{(selectedFile.size / 1024).toFixed(1)} KB · {t('bulkImportModal.upload.clickToChange')}</p>
                    </>
                  ) : (
                    <>
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
                        <Upload className="w-5 h-5 text-gray-400" />
                      </div>
                      <p className="text-sm font-semibold text-gray-600">{t('bulkImportModal.upload.dropHere')}</p>
                      <p className="text-[11px] text-gray-400">{t('bulkImportModal.upload.orBrowse')}</p>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {state.phase !== 'results' && (
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
            <button onClick={handleClose} className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-all">
              {t('bulkImportModal.footer.cancel')}
            </button>
            <button onClick={handleImport} disabled={!selectedFile || state.phase === 'importing' || state.phase === 'downloading'}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm font-bold rounded-xl hover:from-violet-600 hover:to-purple-700 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed">
              {state.phase === 'importing'
                ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('bulkImportModal.footer.importing')}</>
                : <><Upload className="w-4 h-4" /> {t('bulkImportModal.footer.importButton')}</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultsView({ result, errorsExpanded, onToggleErrors, onDone, onImportMore }: {
  result: ImportResult; errorsExpanded: boolean;
  onToggleErrors: () => void; onDone: () => void; onImportMore: () => void;
}) {
  const { t } = useTranslation();
  const allFailed       = result.imported === 0 && (result.failed + result.skipped) > 0;
  const nothingProcessed = result.imported === 0 && result.failed === 0 && result.skipped === 0;

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl p-4 ${nothingProcessed ? 'bg-amber-50 border border-amber-100' : allFailed ? 'bg-red-50 border border-red-100' : 'bg-green-50 border border-green-100'}`}>
        <div className="flex items-center gap-3 mb-3">
          {nothingProcessed ? <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" /> : allFailed ? <AlertCircle className="w-5 h-5 text-red-500 shrink-0" /> : <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />}
          <p className="text-sm font-bold text-gray-900">
            {nothingProcessed ? t('bulkImportModal.results.nothingFound') : allFailed ? t('bulkImportModal.results.failed') : t('bulkImportModal.results.complete')}
          </p>
        </div>
        {nothingProcessed ? (
          <p className="text-xs text-amber-700 pl-8">{t('bulkImportModal.results.nothingHint')}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <StatChip value={result.imported} label={t('bulkImportModal.results.imported')} color="green" />
            <StatChip value={result.skipped}  label={t('bulkImportModal.results.skipped')}  color="amber" />
            <StatChip value={result.failed}   label={t('bulkImportModal.results.failedLabel')} color="red" />
          </div>
        )}
      </div>

      {result.newCategories.length > 0 && (
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Tag className="w-4 h-4 text-blue-500" />
            <p className="text-xs font-bold text-blue-700">
              {t('bulkImportModal.results.newCategories', { count: result.newCategories.length })}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.newCategories.map(name => (
              <span key={name} className="px-2.5 py-1 bg-blue-100 text-blue-700 text-[11px] font-semibold rounded-full">{name}</span>
            ))}
          </div>
        </div>
      )}

      {result.errors.length > 0 && (
        <div className="rounded-2xl border border-gray-100 overflow-hidden">
          <button onClick={onToggleErrors} className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-semibold text-gray-700">
                {t('bulkImportModal.results.rowsWithIssues', { count: result.errors.length })}
              </span>
            </div>
            {errorsExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
          </button>
          {errorsExpanded && (
            <div className="divide-y divide-gray-50 max-h-52 overflow-y-auto">
              {result.errors.map((err, i) => (
                <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                  <span className="text-[10px] font-bold text-gray-400 mt-0.5 shrink-0 w-10">
                    {err.row > 0 ? t('bulkImportModal.results.row', { n: err.row }) : '—'}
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

      <div className="flex items-center gap-3 pt-1">
        {!nothingProcessed && (
          <button onClick={onImportMore} className="flex-1 px-4 py-2.5 text-sm font-semibold text-violet-600 border border-violet-200 rounded-xl hover:bg-violet-50 transition-all">
            {t('bulkImportModal.results.importMore')}
          </button>
        )}
        <button onClick={onDone} className="flex-1 px-4 py-2.5 bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm font-bold rounded-xl hover:from-violet-600 hover:to-purple-700 transition-all shadow-sm">
          {t('bulkImportModal.results.done')}
        </button>
      </div>
    </div>
  );
}

function StatChip({ value, label, color }: { value: number; label: string; color: 'green' | 'amber' | 'red' }) {
  const colors = { green: 'bg-green-100 text-green-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700' };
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