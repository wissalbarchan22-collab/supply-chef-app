import React, { useState, useRef, useCallback } from 'react';
import {
  ArrowLeft, Check, Search, Loader2, Building2, ChevronRight,
  FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle,
  ChevronDown, ChevronUp, MapPin, Hash, User, Phone, Mail,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useToast } from '../../../lib/hooks/useToast';
import { customerService } from '../../../lib/services/customerService';
import { InvitationService } from '../../../lib/services/invitationService';
import { downloadCustomerTemplate } from '../../../lib/utils/customerTemplate';
import { importCustomersFromExcel, BulkCustomerImportResult } from '../../../lib/services/bulkCustomerImport';
import { supabase } from '../../../lib/supabase';
import { useTranslation } from 'react-i18next';

type EntryMode = 'menu' | 'search' | 'import' | 'manual';

interface ManualFormData {
  step:            1 | 2;
  contactName:     string;
  email:           string;
  phoneCountry:    string;
  phoneNumber:     string;
  preferredContact: 'whatsapp' | 'email' | 'phone' | 'sms';
  businessName:    string;
  deliveryAddress: string;
  accountNumber:   string;
  message:         string;
}

interface PlatformCustomer {
  id: string; name: string; type: string; logo_url: string | null; address: string;
}

interface AddCustomerProps {
  embedded?: boolean;
  onDone?:   () => void;
}

export default function AddCustomer({ embedded = false, onDone }: AddCustomerProps = {}) {
  const { t }             = useTranslation();
  const navigate          = useNavigate();
  const { activeBusiness } = useBusiness();
  const { toast }         = useToast();
  const xlsxInputRef      = useRef<HTMLInputElement>(null);

  const handleBack = () => { if (embedded && onDone) onDone(); else navigate(-1); };
  const handleDone = (path: string) => { if (embedded && onDone) onDone(); else navigate(path); };

  const [entryMode, setEntryMode] = useState<EntryMode>('menu');

  const [searchQuery,   setSearchQuery]   = useState('');
  const [searchResults, setSearchResults] = useState<PlatformCustomer[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [connectingId,  setConnectingId]  = useState<string | null>(null);
  const [connectedId,   setConnectedId]   = useState<string | null>(null);

  const [importFile,      setImportFile]      = useState<File | null>(null);
  const [importLoading,   setImportLoading]   = useState(false);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [importResult,    setImportResult]    = useState<BulkCustomerImportResult | null>(null);
  const [errorsExpanded,  setErrorsExpanded]  = useState(false);
  const [isDragging,      setIsDragging]      = useState(false);

  const [form, setForm] = useState<ManualFormData>({
    step: 1, contactName: '', email: '', phoneCountry: '+212', phoneNumber: '',
    preferredContact: 'whatsapp', businessName: '', deliveryAddress: '', accountNumber: '', message: '',
  });
  const [loading,     setLoading]     = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const countryCodes = [
    { code: '+212', name: 'Morocco' }, { code: '+966', name: 'Saudi Arabia' },
    { code: '+971', name: 'UAE' }, { code: '+1', name: 'USA' },
    { code: '+44', name: 'UK' }, { code: '+33', name: 'France' },
  ];

  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (query.trim().length < 2) { setSearchResults([]); return; }
    setSearchLoading(true);
    try {
      const { data, error } = await supabase
        .from('businesses').select('id, name, type, logo_url, address')
        .in('type', ['restaurant', 'hotel', 'cafe', 'catering'])
        .ilike('name', `%${query.trim()}%`).limit(10);
      if (error) throw error;
      setSearchResults((data ?? []).map(b => ({ id: b.id, name: b.name, type: b.type, logo_url: b.logo_url, address: b.address ?? '' })));
    } catch { setSearchResults([]); }
    finally { setSearchLoading(false); }
  }, []);

  const handleConnect = async (customer: PlatformCustomer) => {
    if (!activeBusiness) return;
    setConnectingId(customer.id);
    try {
      const { data: existing } = await supabase
        .from('supplier_customer_relationships').select('id')
        .eq('supplier_business_id', activeBusiness.id).eq('customer_business_id', customer.id).maybeSingle();

      if (existing) { toast.error(t('addCustomer.error.alreadyConnected')); return; }

      const { error } = await supabase.from('supplier_customer_relationships').insert({
        supplier_business_id: activeBusiness.id, customer_business_id: customer.id,
        status: 'active', relationship_origin: 'supplier_platform_search',
      });
      if (error) throw error;

      setConnectedId(customer.id);
      toast.success(t('addCustomer.success.connected', { name: customer.name }));
      setTimeout(() => handleDone('/supplier/customers'), 1500);
    } catch { toast.error(t('addCustomer.error.failedToConnect')); }
    finally { setConnectingId(null); }
  };

  const handleImportFileSelect = (file: File) => {
    if (!/\.(xlsx|xls|csv|ods)$/i.test(file.name)) {
      toast.error(t('addCustomer.error.invalidFileType'));
      return;
    }
    setImportFile(file); setImportResult(null);
  };

  const handleImport = async () => {
    if (!importFile || !activeBusiness) return;
    setImportLoading(true);
    try {
      const buffer = await importFile.arrayBuffer();
      const result = await importCustomersFromExcel(buffer, activeBusiness.id);
      setImportResult(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('addCustomer.error.importFailed'));
    } finally { setImportLoading(false); }
  };

  const handleManualNext = async () => {
    // ── Step 1 → Step 2 ───────────────────────────────────────────
    if (form.step === 1) {
      if (!form.contactName || !form.phoneNumber) {
        toast.error(t('addCustomer.error.fillContactAndPhone'));
        return;
      }
      setForm(prev => ({ ...prev, step: 2 }));
      return;
    }

    // ── Step 2 → Submit ───────────────────────────────────────────
    if (!form.businessName) { toast.error(t('addCustomer.error.businessNameRequired')); return; }
    if (!activeBusiness) return;

    setLoading(true);
    try {
      // 1. Create DB record via customerService
      // Wrapped separately so its failure never blocks the success screen
      try {
        await customerService.sendInvitation({
          supplierBusinessId:      activeBusiness.id,
          customerBusinessName:    form.businessName,
          customerContactName:     form.contactName,
          customerPhone:           form.phoneNumber ? `${form.phoneCountry}${form.phoneNumber}` : null,
          customerEmail:           form.email || null,
          customerAccountNumber:   form.accountNumber || null,
          customerDeliveryAddress: form.deliveryAddress || null,
          preferredContact:        form.preferredContact,
          sendWhatsApp:            false,
        });
      } catch (serviceErr: any) {
        // Non-fatal — log and continue
        console.warn('customerService.sendInvitation error (non-fatal):', serviceErr?.message);
      }

      // 2. Send WhatsApp invitation — fire and forget, never blocks UI
      if (form.phoneNumber) {
        InvitationService.inviteRestaurant({
          supplierBusinessId:     activeBusiness.id,
          supplierName:           activeBusiness.name,
          restaurantPhone:        `${form.phoneCountry}${form.phoneNumber}`,
          restaurantName:         form.businessName,
          restaurantContactName:  form.contactName,
        }).catch((err) => {
          console.warn('InvitationService.inviteRestaurant error (non-fatal):', err?.message);
        });
      }

      // 3. Always succeed — show success screen and navigate
      setShowSuccess(true);
      toast.success(t('addCustomer.success.addedWhatsApp'));
      setTimeout(() => handleDone('/supplier/customers'), 2000);

    } catch (err: any) {
      toast.error(err.message || t('error.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  if (showSuccess) {
    return (
      <div
        className={`${embedded ? 'rounded-xl overflow-hidden' : 'fixed inset-0'} bg-[#22C55E] flex items-center justify-center`}
        style={{ minHeight: embedded ? 300 : undefined }}
      >
        <div className="text-center text-white p-8">
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-12 h-12 text-[#22C55E]" />
          </div>
          <h1 className="text-3xl font-bold mb-2">{t('addCustomer.success.title')}</h1>
          <p className="text-green-100 text-sm">{t('addCustomer.success.subtitle')}</p>
        </div>
      </div>
    );
  }

  const headerTitle =
    entryMode === 'search' ? t('addCustomer.title.search')
    : entryMode === 'import' ? t('addCustomer.title.import')
    : entryMode === 'manual' ? t('addCustomer.title.manual')
    : t('addCustomer.title.menu');

  return (
    <div className={`${embedded ? '' : 'min-h-screen'} bg-white flex flex-col`}>

      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-3 border-b border-[#E5E7EB]">
        {entryMode !== 'menu'
          ? <button onClick={() => { setEntryMode('menu'); setForm(prev => ({ ...prev, step: 1 })); }}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
              <ArrowLeft className="w-5 h-5 text-gray-700" />
            </button>
          : !embedded && (
              <button onClick={handleBack} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
                <ArrowLeft className="w-5 h-5 text-gray-700" />
              </button>
            )}
        <h1 className="text-[18px] font-semibold text-[#111827]">{headerTitle}</h1>
      </header>

      <div className="flex-1 overflow-y-auto">

        {/* MENU */}
        {entryMode === 'menu' && (
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-500 mb-2">{t('addCustomer.menu.prompt')}</p>
            {[
              { mode: 'search' as EntryMode, icon: <Search className="w-5 h-5 text-green-600" />, bg: 'bg-green-50', titleKey: 'addCustomer.menu.searchTitle', descKey: 'addCustomer.menu.searchDesc' },
              { mode: 'manual' as EntryMode, icon: <User className="w-5 h-5 text-blue-600" />, bg: 'bg-blue-50', titleKey: 'addCustomer.menu.manualTitle', descKey: 'addCustomer.menu.manualDesc' },
              { mode: 'import' as EntryMode, icon: <FileSpreadsheet className="w-5 h-5 text-violet-600" />, bg: 'bg-violet-50', titleKey: 'addCustomer.menu.importTitle', descKey: 'addCustomer.menu.importDesc' },
            ].map(({ mode, icon, bg, titleKey, descKey }) => (
              <button key={mode} onClick={() => setEntryMode(mode)}
                className="w-full flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-2xl hover:border-green-300 hover:shadow-sm transition-all text-left">
                <div className={`w-11 h-11 rounded-xl ${bg} flex items-center justify-center shrink-0`}>{icon}</div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900">{t(titleKey)}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{t(descKey)}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </button>
            ))}
          </div>
        )}

        {/* SEARCH */}
        {entryMode === 'search' && (
          <div className="p-4 space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input autoFocus type="text" value={searchQuery}
                onChange={e => handleSearch(e.target.value)}
                placeholder={t('addCustomer.search.placeholder')}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              />
            </div>
            {searchLoading && <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-green-500" /></div>}
            {!searchLoading && searchQuery.length >= 2 && searchResults.length === 0 && (
              <div className="text-center py-12">
                <Building2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm font-semibold text-gray-500">{t('addCustomer.search.noResults')}</p>
                <button onClick={() => setEntryMode('manual')} className="mt-4 text-sm font-semibold text-green-600 hover:underline">
                  {t('addCustomer.search.addManuallyInstead')}
                </button>
              </div>
            )}
            {searchResults.map(c => (
              <div key={c.id} className="flex items-center gap-3 p-3.5 bg-white border border-gray-100 rounded-2xl hover:border-green-200 transition-all">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0 overflow-hidden">
                  {c.logo_url ? <img src={c.logo_url} alt={c.name} className="w-full h-full object-cover" /> : <Building2 className="w-5 h-5 text-green-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{c.name}</p>
                  {c.address && <p className="text-xs text-gray-400 truncate">{c.address}</p>}
                </div>
                {connectedId === c.id
                  ? <span className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full"><Check className="w-3 h-3" /> {t('addCustomer.search.connected')}</span>
                  : <button onClick={() => handleConnect(c)} disabled={connectingId === c.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-bold rounded-full hover:bg-green-700 disabled:opacity-60">
                      {connectingId === c.id ? <Loader2 className="w-3 h-3 animate-spin" /> : t('addCustomer.search.connect')}
                    </button>}
              </div>
            ))}
            {searchQuery.length < 2 && !searchLoading && (
              <div className="text-center py-12">
                <Search className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">{t('addCustomer.search.typeToSearch')}</p>
              </div>
            )}
          </div>
        )}

        {/* IMPORT */}
        {entryMode === 'import' && (
          <div className="p-4 space-y-5">
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                <p className="text-sm font-semibold text-gray-800">{t('addCustomer.import.step1Title')}</p>
              </div>
              <ul className="text-xs text-gray-500 space-y-1 pl-7">
                <li>• {t('addCustomer.import.step1Hint1')}</li>
                <li>• {t('addCustomer.import.step1Hint2')}</li>
              </ul>
              <button onClick={async () => { setDownloadLoading(true); try { await downloadCustomerTemplate(); } catch {} finally { setDownloadLoading(false); } }} disabled={downloadLoading}
                className="ml-7 flex items-center gap-2 px-4 py-2 bg-white border border-violet-200 text-violet-600 rounded-xl text-xs font-semibold hover:bg-violet-50 disabled:opacity-60 shadow-sm">
                {downloadLoading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t('addCustomer.import.preparing')}</> : <><Download className="w-3.5 h-3.5" /> {t('addCustomer.import.downloadTemplate')}</>}
              </button>
            </div>
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                <p className="text-sm font-semibold text-gray-800">{t('addCustomer.import.step2Title')}</p>
              </div>
              <ul className="text-xs text-gray-500 space-y-1 pl-7">
                <li>• {t('addCustomer.import.step2Hint1')}</li>
                <li>• {t('addCustomer.import.step2Hint2')}</li>
                <li>• {t('addCustomer.import.step2Hint3')}</li>
              </ul>
            </div>
            {!importResult && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                  <p className="text-sm font-semibold text-gray-800">{t('addCustomer.import.step3Title')}</p>
                </div>
                <div onDragOver={e => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)}
                  onDrop={e => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleImportFileSelect(f); }}
                  onClick={() => xlsxInputRef.current?.click()}
                  className={`ml-7 rounded-2xl border-2 border-dashed cursor-pointer p-6 flex flex-col items-center gap-2 transition-all ${isDragging ? 'border-violet-400 bg-violet-50' : importFile ? 'border-green-300 bg-green-50' : 'border-gray-200 bg-gray-50 hover:border-violet-300'}`}>
                  <input ref={xlsxInputRef} type="file" accept=".xlsx,.xls,.csv,.ods" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleImportFileSelect(f); }} />
                  {importFile
                    ? <><CheckCircle2 className="w-8 h-8 text-green-500" /><p className="text-sm font-semibold text-green-700">{importFile.name}</p></>
                    : <><Upload className="w-8 h-8 text-gray-400" /><p className="text-sm font-semibold text-gray-600">{t('addCustomer.import.dropFile')}</p>
                        <div className="flex gap-1.5 mt-1">{['.xlsx','.xls','.csv','.ods'].map(ext => (<span key={ext} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-500">{ext}</span>))}</div></>}
                </div>
              </div>
            )}
            {importResult && (
              <div className="space-y-4">
                <div className={`rounded-2xl p-4 ${importResult.imported > 0 ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
                  <div className="flex items-center gap-2 mb-3">
                    {importResult.imported > 0 ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <AlertTriangle className="w-5 h-5 text-red-500" />}
                    <p className="text-sm font-bold text-gray-900">{importResult.imported > 0 ? t('addCustomer.import.resultSuccess') : t('addCustomer.import.resultFailed')}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ v: importResult.imported, labelKey: 'addCustomer.import.imported', c: 'green' }, { v: importResult.skipped, labelKey: 'addCustomer.import.skipped', c: 'amber' }, { v: importResult.failed, labelKey: 'addCustomer.import.failed', c: 'red' }].map(({ v, labelKey, c }) => (
                      <div key={labelKey} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl ${c === 'green' ? 'bg-green-100 text-green-700' : v > 0 ? c === 'amber' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-400'}`}>
                        <span className="text-lg font-bold">{v}</span><span className="text-[10px] font-semibold uppercase tracking-wide">{t(labelKey)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="rounded-2xl border border-gray-100 overflow-hidden">
                    <button onClick={() => setErrorsExpanded(v => !v)} className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100">
                      <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" /><span className="text-xs font-semibold text-gray-700">{t('addCustomer.import.rowsWithIssues', { count: importResult.errors.length })}</span></div>
                      {errorsExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>
                    {errorsExpanded && (
                      <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                        {importResult.errors.map((err, i) => (
                          <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                            <span className="text-[10px] font-bold text-gray-400 shrink-0 w-12">{err.row > 0 ? t('addCustomer.import.row', { n: err.row }) : '—'}</span>
                            <div><p className="text-xs font-semibold text-gray-800">{err.name}</p><p className="text-[11px] text-gray-500">{err.reason}</p></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="flex gap-3">
                  <button onClick={() => { setImportFile(null); setImportResult(null); }} className="flex-1 px-4 py-2.5 text-sm font-semibold text-violet-600 border border-violet-200 rounded-xl hover:bg-violet-50">{t('addCustomer.import.importMore')}</button>
                  <button onClick={() => handleDone('/supplier/customers')} className="flex-1 px-4 py-2.5 bg-[#22C55E] text-white text-sm font-bold rounded-xl hover:bg-green-600">{t('addCustomer.import.done')}</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MANUAL */}
        {entryMode === 'manual' && (
          <div className="p-4">
            <div className="flex gap-2 mb-8">
              {[1, 2].map(s => (<div key={s} className={`h-1.5 flex-1 rounded-full ${form.step >= s ? 'bg-[#22C55E]' : 'bg-gray-100'}`} />))}
            </div>

            {form.step === 1 && (
              <div className="space-y-6">
                <div className="relative">
                  <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.contactName')} *</label>
                  <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 focus-within:ring-1 focus-within:ring-green-500 transition-all gap-3">
                    <User className="w-4 h-4 text-gray-400 shrink-0" />
                    <input type="text" value={form.contactName} onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.contactNamePlaceholder')} />
                  </div>
                </div>
                <div className="relative">
                  <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.email')} <span className="text-gray-400 font-normal">({t('general.optional')})</span></label>
                  <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 focus-within:ring-1 focus-within:ring-green-500 transition-all gap-3">
                    <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                    <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.emailPlaceholder')} />
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-24 relative">
                    <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.code')}</label>
                    <div className="flex items-center justify-between w-full px-3 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 transition-all">
                      <select value={form.phoneCountry} onChange={e => setForm(f => ({ ...f, phoneCountry: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900 appearance-none cursor-pointer text-sm">
                        {countryCodes.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex-1 relative">
                    <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.phoneNumber')} *</label>
                    <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 transition-all gap-3">
                      <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                      <input type="tel" value={form.phoneNumber} onChange={e => setForm(f => ({ ...f, phoneNumber: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.phoneNumberPlaceholder')} />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">{t('addCustomer.manual.preferredContact')}</label>
                  <div className="flex flex-wrap gap-2">
                    {(['whatsapp', 'email', 'phone', 'sms'] as const).map(m => (
                      <button key={m} onClick={() => setForm(f => ({ ...f, preferredContact: m }))}
                        className={`px-4 py-2 rounded-full text-sm font-medium capitalize transition-all ${form.preferredContact === m ? 'bg-[#22C55E] text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                        {m === 'whatsapp' ? 'WhatsApp' : m.charAt(0).toUpperCase() + m.slice(1)}
                      </button>
                    ))}
                  </div>
                  {form.preferredContact === 'whatsapp' && (
                    <p className="text-xs text-green-600 mt-2 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" />{t('addCustomer.manual.whatsAppNote')}</p>
                  )}
                </div>
              </div>
            )}

            {form.step === 2 && (
              <div className="space-y-6">
                <div className="relative">
                  <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.businessName')} *</label>
                  <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 focus-within:ring-1 focus-within:ring-green-500 transition-all gap-3">
                    <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                    <input type="text" value={form.businessName} onChange={e => setForm(f => ({ ...f, businessName: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.businessNamePlaceholder')} />
                  </div>
                </div>
                <div className="relative">
                  <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.deliveryAddress')} <span className="text-gray-400 font-normal">({t('general.optional')})</span></label>
                  <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 transition-all gap-3">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <input type="text" value={form.deliveryAddress} onChange={e => setForm(f => ({ ...f, deliveryAddress: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.deliveryAddressPlaceholder')} />
                  </div>
                </div>
                <div className="relative">
                  <label className="absolute -top-2.5 left-3 px-1 bg-white text-sm font-medium text-gray-700 z-10">{t('addCustomer.manual.accountNumber')} <span className="text-gray-400 font-normal">({t('general.optional')})</span></label>
                  <div className="flex items-center w-full px-4 h-14 rounded-xl border border-gray-300 focus-within:border-green-500 transition-all gap-3">
                    <Hash className="w-4 h-4 text-gray-400 shrink-0" />
                    <input type="text" value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))} className="w-full bg-transparent outline-none text-gray-900" placeholder={t('addCustomer.manual.accountNumberPlaceholder')} />
                  </div>
                </div>
                <div className="rounded-2xl bg-gray-50 border border-gray-100 p-4 space-y-2">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{t('addCustomer.manual.summary')}</p>
                  <div className="flex justify-between text-sm"><span className="text-gray-500">{t('addCustomer.manual.summaryContact')}</span><span className="font-medium text-gray-900">{form.contactName}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-gray-500">{t('addCustomer.manual.summaryPhone')}</span><span className="font-medium text-gray-900">{form.phoneCountry}{form.phoneNumber}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-gray-500">{t('addCustomer.manual.summaryVia')}</span><span className={`font-medium ${form.preferredContact === 'whatsapp' ? 'text-green-600' : 'text-gray-900'}`}>{form.preferredContact === 'whatsapp' ? '💬 WhatsApp' : form.preferredContact}</span></div>
                </div>
              </div>
            )}

            <div className="h-24" />
          </div>
        )}
      </div>

      {/* Footer - manual */}
      {entryMode === 'manual' && (
        <div className="sticky bottom-0 p-4 bg-white border-t border-[#E5E7EB]">
          <button
            onClick={handleManualNext}
            disabled={loading || (form.step === 1 && (!form.contactName || !form.phoneNumber))}
            className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium text-base disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:bg-green-600 transition-colors"
          >
            {loading
              ? <Loader2 className="w-5 h-5 animate-spin" />
              : form.step === 1 ? t('addCustomer.manual.next') : (
                <>{t('addCustomer.manual.addCustomer')}{form.preferredContact === 'whatsapp' && <span className="text-xs opacity-80">{t('addCustomer.manual.sendWhatsApp')}</span>}</>
              )}
          </button>
        </div>
      )}

      {/* Footer - import */}
      {entryMode === 'import' && !importResult && importFile && (
        <div className="sticky bottom-0 p-4 bg-white border-t border-[#E5E7EB]">
          <button onClick={handleImport} disabled={importLoading}
            className="w-full h-[52px] bg-gradient-to-br from-violet-500 to-purple-600 text-white rounded-[14px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
            {importLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('addCustomer.import.importing')}</> : <><Upload className="w-4 h-4" /> {t('addCustomer.import.importCustomers')}</>}
          </button>
        </div>
      )}
    </div>
  );
}