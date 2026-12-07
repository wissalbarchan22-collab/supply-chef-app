import React, { useState, useRef, useCallback } from 'react';
import { ArrowLeft, Check, UploadCloud, Search, Loader2, Building2, ChevronRight, FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { WhatsAppService } from '../../../lib/services/whatsapp';
import { InvitationService } from '../../../lib/services/invitationService';
import { useSupplier } from '../../../lib/context/SupplierContext';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { downloadSupplierTemplate } from '../../../lib/utils/supplierExcelTemplate';
import { importSuppliersFromExcel, BulkSupplierImportResult } from '../../../lib/services/bulkSupplierImport';
import { useToast } from '../../../lib/hooks/useToast';

interface SupplierFormData {
  step: 1 | 2 | 3;
  companyName: string; category: string; existingCustomer: boolean;
  customerNumber: string; orderRecipient: 'sales_rep' | 'order_desk' | 'both';
  salesRepName: string; phoneCountry: string; phoneNumber: string;
  orderMethod: 'email' | 'phone' | 'sms' | 'whatsapp';
  email: string; orderGuideMethod: 'digital' | 'photo' | 'manual'; logo?: string;
}
interface PlatformSupplier {
  id: string; supplierId?: string; name: string;
  type: string; logo_url: string | null; address: string;
}
interface AddExternalSupplierProps { embedded?: boolean; onDone?: () => void; }
type EntryMode = 'menu' | 'search' | 'import' | 'manual';

export default function AddExternalSupplier({ embedded = false, onDone }: AddExternalSupplierProps = {}) {
  const { t } = useTranslation();
  const routerNavigate = useNavigate();
  const { activeBusiness } = useBusiness();
  const { setCurrentSupplierId, setSupplierName } = useSupplier();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const handleBack = () => { if (embedded && onDone) onDone(); else routerNavigate(-1); };
  const handleDoneNavigation = (path: string) => { if (embedded && onDone) onDone(); else routerNavigate(path); };

  const [entryMode,       setEntryMode]       = useState<EntryMode>('menu');
  const [searchQuery,     setSearchQuery]     = useState('');
  const [searchResults,   setSearchResults]   = useState<PlatformSupplier[]>([]);
  const [searchLoading,   setSearchLoading]   = useState(false);
  const [connectingId,    setConnectingId]    = useState<string | null>(null);
  const [connectedId,     setConnectedId]     = useState<string | null>(null);
  const [importFile,      setImportFile]      = useState<File | null>(null);
  const [importLoading,   setImportLoading]   = useState(false);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [importResult,    setImportResult]    = useState<BulkSupplierImportResult | null>(null);
  const [errorsExpanded,  setErrorsExpanded]  = useState(false);
  const [isDragging,      setIsDragging]      = useState(false);
  const [formData,        setFormData]        = useState<SupplierFormData>({
    step: 1, companyName: '', category: '', existingCustomer: false,
    customerNumber: '', orderRecipient: 'sales_rep', salesRepName: '',
    phoneCountry: '+212', phoneNumber: '', orderMethod: 'email',
    email: '', orderGuideMethod: 'manual', logo: '',
  });
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [imageFile,   setImageFile]   = useState<File | null>(null);
  const [imagePreview,setImagePreview]= useState<string | null>(null);

  const countryCodes = [
    { code: '+212', nameKey: 'countries.morocco' },
    { code: '+966', nameKey: 'countries.saudiArabia' },
    { code: '+971', nameKey: 'countries.uae' },
    { code: '+1',   nameKey: 'countries.usa' },
    { code: '+44',  nameKey: 'countries.uk' },
    { code: '+33',  nameKey: 'countries.france' },
    { code: '+39', nameKey: 'countries.italy' }
  ];
  const categories = Object.keys(t('supplierCategories', { returnObjects: true }));

  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (query.trim().length < 2) { setSearchResults([]); return; }
    setSearchLoading(true);
    try {
      const { data, error } = await supabase.from('suppliers')
        .select('id, name, business_id, businesses:business_id(id, name, logo_url, address)')
        .eq('is_internal', true).ilike('name', `%${query.trim()}%`).limit(10);
      if (error) throw error;
      setSearchResults((data ?? []).map((s: any) => ({
        id: s.business_id, supplierId: s.id, name: s.name,
        logo_url: s.businesses?.logo_url ?? null, address: s.businesses?.address ?? '', type: 'supplier',
      })));
    } catch { setSearchResults([]); }
    finally { setSearchLoading(false); }
  }, []);

  const handleConnect = async (supplier: PlatformSupplier) => {
    if (!activeBusiness) return;
    setConnectingId(supplier.id);
    try {
      const { data: existing } = await supabase.from('supplier_customer_relationships').select('supplier_business_id')
        .eq('supplier_business_id', supplier.id).eq('customer_business_id', activeBusiness.id).maybeSingle();
      if (existing) { toast.error(t('addExternalSupplier.search.alreadyConnected')); return; }
      const { error: relError } = await supabase.from('supplier_customer_relationships').insert({ supplier_business_id: supplier.id, customer_business_id: activeBusiness.id, relationship: 'transactional' });
      if (relError) throw relError;
      setConnectedId(supplier.id);
      toast.success(t('addExternalSupplier.search.connectedSuccess', { name: supplier.name }));
      setTimeout(() => handleDoneNavigation('/restaurant/chat_screens/suppliers-chat'), 1500);
    } catch { toast.error(t('addExternalSupplier.search.connectFailed')); }
    finally { setConnectingId(null); }
  };

  const handleImportFileSelect = (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error(t('addExternalSupplier.import.invalidFile')); return;
    }
    setImportFile(file); setImportResult(null);
  };

  const handleImport = async () => {
    if (!importFile || !activeBusiness) return;
    setImportLoading(true);
    try {
      const buffer = await importFile.arrayBuffer();
      const result = await importSuppliersFromExcel(buffer, activeBusiness.id);
      setImportResult(result);
    } catch (err) { toast.error(err instanceof Error ? err.message : t('addExternalSupplier.import.failed')); }
    finally { setImportLoading(false); }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setImageFile(file); const reader = new FileReader(); reader.onloadend = () => setImagePreview(reader.result as string); reader.readAsDataURL(file); }
  };

  const handleNext = async () => {
    if (formData.step < 3) { setFormData(prev => ({ ...prev, step: (prev.step + 1) as 1|2|3 })); return; }
    if (!activeBusiness) { setError(t('addExternalSupplier.error.businessDataNotFound')); return; }
    try {
      setLoading(true); setError(null);
      let logoUrl = formData.logo;
      if (imageFile) {
        const { data, error: uploadError } = await supabase.storage.from('supplier-logos').upload(`${activeBusiness.id}/${Date.now()}_${imageFile.name}`, imageFile);
        if (uploadError) throw new Error(t('addExternalSupplier.error.logoUploadFailed', { message: uploadError.message }));
        const { data: publicUrlData } = supabase.storage.from('supplier-logos').getPublicUrl(data.path);
        logoUrl = publicUrlData.publicUrl;
      }
      const { data: supplier, error } = await supabase.from('suppliers').insert({
        name: formData.companyName, category: formData.category, business_id: activeBusiness.id,
        is_internal: false, contact_email: formData.email,
        contact_phone: `${formData.phoneCountry}${formData.phoneNumber}`,
        preferred_contact: formData.orderMethod, sales_rep_name: formData.salesRepName || null,
        status: 'active', logo: logoUrl,
        delivery_days: null, delivery_days_enabled: null, cutoff_time: null, cutoff_time_enabled: null,
      }).select().single();
      if (error) throw error;
      setCurrentSupplierId(supplier.id);
      setSupplierName(supplier.name);
      if (formData.orderMethod === 'whatsapp') {
        await WhatsAppService.saveSupplierPreferences(activeBusiness.id, supplier.id, { whatsapp_phone: `${formData.phoneCountry}${formData.phoneNumber}`, preferred_language: 'en', auto_send: true });
        await WhatsAppService.sendSupplierInvitation({ supplierId: supplier.id, businessId: activeBusiness.id, supplierName: formData.companyName, businessName: activeBusiness.name });
      }
      if (formData.orderMethod === 'email' && formData.email) toast.success(t('addExternalSupplier.search.emailInvitationNote'));
      const { error: convError } = await supabase.from('conversations').insert({ business_id: activeBusiness.id, supplier_id: supplier.id, last_message: t('addExternalSupplier.lastMessage', { companyName: formData.companyName }), last_message_time: new Date().toISOString() });
      if (convError) throw convError;

      // Send WhatsApp invitation via the new invitation system (non-fatal)
      if (formData.phoneNumber) {
        InvitationService.inviteSupplier({
          restaurantBusinessId: activeBusiness.id,
          restaurantName:       activeBusiness.name,
          supplierPhone:        `${formData.phoneCountry}${formData.phoneNumber}`,
          supplierName:         formData.companyName,
          supplierContactName:  formData.salesRepName || undefined,
          supplierCategory:     formData.category,
        }).catch(() => {
          // Non-fatal: invitation failure never blocks the main flow
        });
      }

      setShowSuccess(true);
      setTimeout(() => handleDoneNavigation('/restaurant/chat_screens/suppliers-chat'), 2000);
    } catch (err) { setError((err as Error).message || t('addExternalSupplier.error.addFailed')); }
    finally { setLoading(false); }
  };

  if (showSuccess) {
    return (
      <div className={`${embedded ? 'rounded-xl overflow-hidden' : 'fixed inset-0'} bg-[#22C55E] flex items-center justify-center`} style={{ minHeight: embedded ? 300 : undefined }}>
        <div className="text-center text-white p-8">
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6"><Check className="w-12 h-12 text-[#22C55E]" /></div>
          <h1 className="text-3xl font-bold mb-4">{t('addExternalSupplier.successMessage')}</h1>
        </div>
      </div>
    );
  }

  const headerTitle =
    entryMode === 'search' ? t('addExternalSupplier.header.search')
    : entryMode === 'import' ? t('addExternalSupplier.header.import')
    : t('addExternalSupplier.title');

  return (
    <div className={`${embedded ? '' : 'min-h-screen'} bg-white flex flex-col`}>
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-3 border-b border-[#E5E7EB]">
        {entryMode !== 'menu'
          ? <button onClick={() => { setEntryMode('menu'); setFormData(prev => ({ ...prev, step: 1 })); }} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100"><ArrowLeft className="w-5 h-5 text-gray-700" /></button>
          : !embedded && <button onClick={handleBack} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100"><ArrowLeft className="w-5 h-5 text-gray-700" /></button>}
        <h1 className="text-[18px] font-semibold text-[#111827]">{headerTitle}</h1>
      </header>

      <div className="flex-1 overflow-y-auto">

        {/* MENU */}
        {entryMode === 'menu' && (
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-500 mb-2">{t('addExternalSupplier.menu.prompt')}</p>
            {[
              { mode: 'search' as EntryMode, icon: <Search className="w-5 h-5 text-green-600" />, bg: 'bg-green-50', titleKey: 'addExternalSupplier.menu.searchTitle', descKey: 'addExternalSupplier.menu.searchDesc' },
              { mode: 'manual' as EntryMode, icon: <Building2 className="w-5 h-5 text-blue-600" />, bg: 'bg-blue-50', titleKey: 'addExternalSupplier.menu.manualTitle', descKey: 'addExternalSupplier.menu.manualDesc' },
              { mode: 'import' as EntryMode, icon: <FileSpreadsheet className="w-5 h-5 text-violet-600" />, bg: 'bg-violet-50', titleKey: 'addExternalSupplier.menu.importTitle', descKey: 'addExternalSupplier.menu.importDesc' },
            ].map(({ mode, icon, bg, titleKey, descKey }) => (
              <button key={mode} onClick={() => setEntryMode(mode)} className="w-full flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-2xl hover:border-green-300 hover:shadow-sm transition-all text-left">
                <div className={`w-11 h-11 rounded-xl ${bg} flex items-center justify-center shrink-0`}>{icon}</div>
                <div className="flex-1"><p className="text-sm font-semibold text-gray-900">{t(titleKey)}</p><p className="text-xs text-gray-500 mt-0.5">{t(descKey)}</p></div>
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
              <input autoFocus type="text" value={searchQuery} onChange={e => handleSearch(e.target.value)}
                placeholder={t('addExternalSupplier.search.placeholder')}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-green-400" />
            </div>
            {searchLoading && <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-green-500" /></div>}
            {!searchLoading && searchQuery.length >= 2 && searchResults.length === 0 && (
              <div className="text-center py-12">
                <Building2 className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm font-semibold text-gray-500">{t('addExternalSupplier.search.noResults')}</p>
                <button onClick={() => setEntryMode('manual')} className="mt-4 text-sm font-semibold text-green-600 hover:underline">
                  {t('addExternalSupplier.search.addManuallyInstead')}
                </button>
              </div>
            )}
            {searchResults.map(s => (
              <div key={s.id} className="flex items-center gap-3 p-3.5 bg-white border border-gray-100 rounded-2xl hover:border-green-200 transition-all">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0 overflow-hidden">
                  {s.logo_url ? <img src={s.logo_url} alt={s.name} className="w-full h-full object-cover" /> : <Building2 className="w-5 h-5 text-green-600" />}
                </div>
                <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-gray-900 truncate">{s.name}</p>{s.address && <p className="text-xs text-gray-400 truncate">{s.address}</p>}</div>
                {connectedId === s.id
                  ? <span className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full"><Check className="w-3 h-3" /> {t('addExternalSupplier.search.connected')}</span>
                  : <button onClick={() => handleConnect(s)} disabled={connectingId === s.id} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-bold rounded-full hover:bg-green-700 disabled:opacity-60">
                      {connectingId === s.id ? <Loader2 className="w-3 h-3 animate-spin" /> : t('addExternalSupplier.search.connect')}
                    </button>}
              </div>
            ))}
            {searchQuery.length < 2 && !searchLoading && (
              <div className="text-center py-12"><Search className="w-10 h-10 text-gray-200 mx-auto mb-3" /><p className="text-sm text-gray-400">{t('addExternalSupplier.search.typeToSearch')}</p></div>
            )}
          </div>
        )}

        {/* IMPORT */}
        {entryMode === 'import' && (
          <div className="p-4 space-y-5">
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
              <div className="flex items-center gap-2"><span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span><p className="text-sm font-semibold text-gray-800">{t('addExternalSupplier.import.step1Title')}</p></div>
              <ul className="text-xs text-gray-500 space-y-1 pl-7"><li>• {t('addExternalSupplier.import.step1Hint1')}</li><li>• {t('addExternalSupplier.import.step1Hint2')}</li></ul>
              <button onClick={async () => { setDownloadLoading(true); try { await downloadSupplierTemplate(); } catch {} finally { setDownloadLoading(false); } }} disabled={downloadLoading}
                className="ml-7 flex items-center gap-2 px-4 py-2 bg-white border border-violet-200 text-violet-600 rounded-xl text-xs font-semibold hover:bg-violet-50 disabled:opacity-60 shadow-sm">
                {downloadLoading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t('addExternalSupplier.import.preparing')}</> : <><Download className="w-3.5 h-3.5" /> {t('addExternalSupplier.import.downloadTemplate')}</>}
              </button>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-2">
              <div className="flex items-center gap-2"><span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span><p className="text-sm font-semibold text-gray-800">{t('addExternalSupplier.import.step2Title')}</p></div>
              <ul className="text-xs text-gray-500 space-y-1 pl-7"><li>• {t('addExternalSupplier.import.step2Hint1')}</li><li>• {t('addExternalSupplier.import.step2Hint2')}</li></ul>
            </div>

            {!importResult && (
              <div className="space-y-3">
                <div className="flex items-center gap-2"><span className="w-5 h-5 rounded-full bg-violet-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span><p className="text-sm font-semibold text-gray-800">{t('addExternalSupplier.import.step3Title')}</p></div>
                <div onDragOver={e => { e.preventDefault(); setIsDragging(true); }} onDragLeave={() => setIsDragging(false)}
                  onDrop={e => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleImportFileSelect(f); }}
                  onClick={() => xlsxInputRef.current?.click()}
                  className={`ml-7 rounded-2xl border-2 border-dashed cursor-pointer p-6 flex flex-col items-center gap-2 transition-all ${isDragging ? 'border-violet-400 bg-violet-50' : importFile ? 'border-green-300 bg-green-50' : 'border-gray-200 bg-gray-50 hover:border-violet-300'}`}>
                  <input ref={xlsxInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleImportFileSelect(f); }} />
                  {importFile
                    ? <><CheckCircle2 className="w-8 h-8 text-green-500" /><p className="text-sm font-semibold text-green-700">{importFile.name}</p></>
                    : <><Upload className="w-8 h-8 text-gray-400" /><p className="text-sm font-semibold text-gray-600">{t('addExternalSupplier.import.dropFile')}</p><p className="text-[11px] text-gray-400">{t('addExternalSupplier.import.orBrowse')}</p></>}
                </div>
              </div>
            )}

            {importResult && (
              <div className="space-y-4">
                <div className={`rounded-2xl p-4 ${importResult.imported > 0 ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
                  <div className="flex items-center gap-2 mb-3">
                    {importResult.imported > 0 ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <AlertTriangle className="w-5 h-5 text-red-500" />}
                    <p className="text-sm font-bold text-gray-900">{importResult.imported > 0 ? t('addExternalSupplier.import.resultSuccess') : t('addExternalSupplier.import.resultFailed')}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { v: importResult.imported, labelKey: 'addExternalSupplier.import.imported', c: 'green' },
                      { v: importResult.skipped,  labelKey: 'addExternalSupplier.import.skipped',  c: 'amber' },
                      { v: importResult.failed,   labelKey: 'addExternalSupplier.import.failed',   c: 'red'   },
                    ].map(({ v, labelKey, c }) => (
                      <div key={labelKey} className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl ${c === 'green' ? 'bg-green-100 text-green-700' : v > 0 ? c === 'amber' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-400'}`}>
                        <span className="text-lg font-bold">{v}</span><span className="text-[10px] font-semibold uppercase tracking-wide">{t(labelKey)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {importResult.errors.length > 0 && (
                  <div className="rounded-2xl border border-gray-100 overflow-hidden">
                    <button onClick={() => setErrorsExpanded(v => !v)} className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100">
                      <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" /><span className="text-xs font-semibold text-gray-700">{t('addExternalSupplier.import.rowsWithIssues', { count: importResult.errors.length })}</span></div>
                      {errorsExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>
                    {errorsExpanded && (
                      <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                        {importResult.errors.map((err, i) => (
                          <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                            <span className="text-[10px] font-bold text-gray-400 shrink-0 w-10">{err.row > 0 ? t('addExternalSupplier.import.row', { n: err.row }) : '—'}</span>
                            <div><p className="text-xs font-semibold text-gray-800">{err.name}</p><p className="text-[11px] text-gray-500">{err.reason}</p></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-3">
                  <button onClick={() => { setImportFile(null); setImportResult(null); }} className="flex-1 px-4 py-2.5 text-sm font-semibold text-violet-600 border border-violet-200 rounded-xl hover:bg-violet-50">
                    {t('addExternalSupplier.import.importMore')}
                  </button>
                  <button onClick={() => handleDoneNavigation('/restaurant/chat_screens/suppliers-chat')} className="flex-1 px-4 py-2.5 bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm font-bold rounded-xl">
                    {t('addExternalSupplier.import.done')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MANUAL — unchanged */}
        {entryMode === 'manual' && (
          <div className="p-4">
            <div className="flex gap-2 mb-6">{[1,2,3].map(s => (<div key={s} className={`h-1 flex-1 rounded ${s <= formData.step ? 'bg-[#22C55E]' : 'bg-gray-200'}`} />))}</div>
            {error && <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">{error}</div>}
            {formData.step === 1 && (
              <div className="space-y-6">
                <div className="relative border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-green-500" onClick={() => fileInputRef.current?.click()}>
                  <input type="file" ref={fileInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
                  {imagePreview ? <img src={imagePreview} alt="Logo" className="mx-auto h-24 w-24 rounded-full object-cover" /> : <><UploadCloud className="mx-auto h-12 w-12 text-gray-400" /><p className="mt-2 text-sm text-gray-600">{t('addExternalSupplier.image.uploadPrompt')}</p><p className="text-xs text-gray-500">{t('addExternalSupplier.image.fileTypes')}</p></>}
                </div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step1.companyLabel')}</label><input type="text" value={formData.companyName} onChange={e => setFormData({ ...formData, companyName: e.target.value })} className="w-full h-14 px-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent" placeholder={t('addExternalSupplier.step1.companyPlaceholder')} /></div>
                <div><h2 className="text-lg font-medium mb-4">{t('addExternalSupplier.step1.categoryTitle')}</h2><div className="flex flex-wrap gap-2">{categories.map(k => (<button key={k} onClick={() => setFormData({ ...formData, category: k })} className={`px-4 py-2 rounded-full ${formData.category === k ? 'bg-[#22C55E] text-white' : 'bg-[#EBEDEC] text-[#111827]'}`}>{t(`supplierCategories.${k}`)}</button>))}</div></div>
                <div><h2 className="text-lg font-medium mb-4">{t('addExternalSupplier.step1.existingCustomerTitle')}</h2><div className="flex gap-4">{([true,false] as const).map(v => (<button key={String(v)} onClick={() => setFormData({ ...formData, existingCustomer: v })} className={`px-6 py-3 rounded-full ${formData.existingCustomer === v ? 'bg-[#22C55E] text-white' : 'bg-[#EBEDEC] text-[#111827]'}`}>{v ? t('addExternalSupplier.step1.yes') : t('addExternalSupplier.step1.no')}</button>))}</div></div>
                {formData.existingCustomer && <div><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step1.customerNumberLabel')}</label><input type="text" value={formData.customerNumber} onChange={e => setFormData({ ...formData, customerNumber: e.target.value })} className="w-full h-14 px-4 rounded-lg border border-[#586159]" placeholder={t('addExternalSupplier.step1.customerNumberPlaceholder')} /></div>}
                <div><h2 className="text-lg font-medium mb-4">{t('addExternalSupplier.step1.orderRecipientTitle')}</h2><div className="flex flex-wrap gap-4">{(['sales_rep','order_desk','both'] as const).map(opt => (<button key={opt} onClick={() => setFormData({ ...formData, orderRecipient: opt })} className={`px-6 py-3 rounded-full ${formData.orderRecipient === opt ? 'bg-[#22C55E] text-white' : 'bg-[#EBEDEC] text-[#111827]'}`}>{t(`addExternalSupplier.step1.${opt === 'sales_rep' ? 'salesRep' : opt === 'order_desk' ? 'orderDesk' : 'both'}`)}</button>))}</div></div>
                <div className="h-20" />
              </div>
            )}
            {formData.step === 2 && (
              <div className="space-y-6">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step2.salesRepNameLabel')}</label><input type="text" value={formData.salesRepName} onChange={e => setFormData({ ...formData, salesRepName: e.target.value })} className="w-full h-14 px-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500" placeholder={t('addExternalSupplier.step2.salesRepNamePlaceholder')} /></div>
                <div className="flex gap-4">
                  <div className="w-28"><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step2.countryLabel')}</label><select value={formData.phoneCountry} onChange={e => setFormData({ ...formData, phoneCountry: e.target.value })} className="w-full h-14 px-2 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500">{countryCodes.map(c => <option key={c.code} value={c.code}>{t(c.nameKey)} ({c.code})</option>)}</select></div>
                  <div className="flex-1"><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step2.phoneNumberLabel')}</label><input type="tel" value={formData.phoneNumber} onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })} className="w-full h-14 px-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500" placeholder={t('addExternalSupplier.step2.phoneNumberPlaceholder')} /></div>
                </div>
                <div><h2 className="text-lg font-medium mb-4">{t('addExternalSupplier.step2.sendViaTitle')}</h2><div className="flex flex-wrap gap-4">{(['email','phone','sms','whatsapp'] as const).map(m => (<button key={m} onClick={() => setFormData({ ...formData, orderMethod: m })} className={`px-6 py-3 rounded-full ${formData.orderMethod === m ? 'bg-[#22C55E] text-white' : 'bg-[#EBEDEC] text-[#111827]'}`}>{t(`addExternalSupplier.step2.${m === 'phone' ? 'phoneCall' : m}`)}</button>))}</div></div>
                {formData.orderMethod === 'email' && <div><label className="block text-sm font-medium text-gray-700 mb-1">{t('addExternalSupplier.step2.salesRepEmailLabel')}</label><input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full h-14 px-4 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500" placeholder={t('addExternalSupplier.step2.salesRepEmailPlaceholder')} /></div>}
                <div className="h-20" />
              </div>
            )}
            {formData.step === 3 && (
              <div className="space-y-6">
                <h2 className="text-2xl font-medium mb-2">{t('addExternalSupplier.step3.title')}</h2>
                <p className="text-gray-600 mb-8">{t('addExternalSupplier.step3.description')}</p>
                <div className="space-y-4">
                  {(['digital','photo'] as const).map(m => (<button key={m} onClick={() => setFormData({ ...formData, orderGuideMethod: m })} className="w-full p-6 rounded-xl border border-[#D7DBD7] hover:bg-gray-50 text-left"><div className="flex items-center gap-4"><div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center text-2xl">{m === 'digital' ? '📄' : '📸'}</div><div><h3 className="font-medium text-lg">{t(`addExternalSupplier.step3.${m === 'digital' ? 'digitalFile' : 'uploadPhoto'}`)}</h3><p className="text-gray-600">{t(`addExternalSupplier.step3.${m === 'digital' ? 'digitalFileDescription' : 'uploadPhotoDescription'}`)}</p></div></div></button>))}
                  <button onClick={() => setFormData({ ...formData, orderGuideMethod: 'manual' })} className="w-full text-center text-[#22C55E] hover:text-green-700">{t('addExternalSupplier.step3.manualEntry')}</button>
                </div>
                <div className="h-20" />
              </div>
            )}
          </div>
        )}
      </div>

      {entryMode === 'manual' && (
        <div className="sticky bottom-0 p-4 bg-white border-t border-[#E5E7EB]">
          <button onClick={handleNext} disabled={loading || (formData.step === 1 && (!formData.companyName || !formData.category))} className="w-full h-[52px] bg-[#22C55E] text-white rounded-[14px] font-medium disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center">
            {loading ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" /> : formData.step === 3 ? t('addExternalSupplier.buttons.addSupplier') : t('addExternalSupplier.buttons.next')}
          </button>
        </div>
      )}
      {entryMode === 'import' && !importResult && importFile && (
        <div className="sticky bottom-0 p-4 bg-white border-t border-[#E5E7EB]">
          <button onClick={handleImport} disabled={importLoading} className="w-full h-[52px] bg-gradient-to-br from-violet-500 to-purple-600 text-white rounded-[14px] font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
            {importLoading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('addExternalSupplier.import.importing')}</>
              : <><Upload className="w-4 h-4" /> {t('addExternalSupplier.import.importSuppliers')}</>}
          </button>
        </div>
      )}
    </div>
  );
}