import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, Search, X, ShoppingCart, Plus, Minus,
  SquarePen as PenSquare, Upload, Check, Pencil, Trash2,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSupplier } from '../../lib/context/SupplierContext';
import { CategoryService, Category } from '../../lib/services/categories';
import { useCart } from '@/lib/context/CartContext';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import { useBusiness } from '../../lib/context/BusinessContext';
import ExternalProductImportModal from '../../components/suppliers/ExternalProductImportModal';
import AddProduct, { EditProductData } from './AddProduct';   // ← import form + type
import { UNITS_T } from '../../lib/utils/constants';

interface SupplierProduct {
  id: string; name: string; supplier: string; price: number; unit: string;
  description?: string | null; image_url?: string | null;
  is_favourite?: boolean; category?: string; tva?: number | null;
}

interface SupplierCatalogProps {
  embedded?: boolean;
  embeddedSupplierId?: string;
  onAddProduct?: () => void;
}

/* ─── Stepper (mobile) ─── */
function Stepper({ qty, onInc, onDec, onSet, size = 'md' }: {
  qty: number; onInc: () => void; onDec: () => void;
  onSet: (n: number) => void; size?: 'sm' | 'md' | 'lg';
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const isEmpty = qty === 0;
  const btnSm = 'w-[28px] h-[28px]', btnMd = 'w-[32px] h-[32px]', btnLg = 'w-[34px] h-[34px] flex-shrink-0';
  const btnCls = size === 'sm' ? btnSm : size === 'lg' ? btnLg : btnMd;
  const valSm = 'w-[28px] text-[11px]', valMd = 'w-[34px] text-[13px]', valLg = 'flex-1 text-[13px]';
  const valCls = size === 'sm' ? valSm : size === 'lg' ? valLg : valMd;
  const commit = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!isNaN(n) && n >= 0) onSet(n); else if (raw === '') onSet(0);
    setDraft(null);
  };
  const wrapperCls = size === 'lg'
    ? 'w-full flex items-center rounded-full overflow-hidden border-2 border-[#22c55e]'
    : 'inline-flex items-center rounded-full overflow-hidden border-2 border-[#22c55e]';
  return (
    <div className={wrapperCls}>
      <button onClick={(e) => { e.stopPropagation(); if (!isEmpty) onDec(); }} disabled={isEmpty}
        className={`${btnCls} flex items-center justify-center flex-shrink-0 transition-colors ${isEmpty ? 'text-gray-300 cursor-default' : 'text-[#22c55e] hover:bg-green-50 cursor-pointer'}`}>
        <Minus size={11} strokeWidth={3} />
      </button>
      <input type="number" min={0} value={draft !== null ? draft : (isEmpty ? '' : qty)} placeholder="0"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) setDraft(v); }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === '-') e.preventDefault(); }}
        className={`${valCls} text-center bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${isEmpty ? 'text-gray-300 font-semibold placeholder:text-gray-300' : 'text-green-700 font-extrabold'}`}
      />
      <button onClick={(e) => { e.stopPropagation(); onInc(); }}
        className={`${btnCls} flex items-center justify-center bg-[#22c55e] hover:bg-[#16a34a] text-white flex-shrink-0`}>
        <Plus size={11} strokeWidth={3} />
      </button>
    </div>
  );
}

/* ─── Desktop stepper ─── */
function DesktopStepper({ qty, onInc, onDec, onSet }: {
  qty: number; onInc: () => void; onDec: () => void; onSet: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const isEmpty = qty === 0;
  const commit = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!isNaN(n) && n >= 0) onSet(n); else if (raw === '') onSet(0);
    setDraft(null);
  };
  return (
    <div className="flex items-center gap-1 flex-1">
      <button onClick={(e) => { e.stopPropagation(); if (!isEmpty) onDec(); }} disabled={isEmpty}
        className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${isEmpty ? 'text-gray-300 cursor-default' : 'text-gray-500 hover:bg-gray-100 cursor-pointer'}`}>
        <Minus size={13} strokeWidth={2.5} />
      </button>
      <input type="number" min={0} value={draft !== null ? draft : (isEmpty ? '' : qty)} placeholder="0"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) setDraft(v); }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === '-') e.preventDefault(); }}
        className={`w-[44px] text-center text-[14px] font-bold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${isEmpty ? 'text-gray-400 placeholder:text-gray-400' : 'text-[#111827]'}`}
      />
      <button onClick={(e) => { e.stopPropagation(); onInc(); }}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 transition-colors cursor-pointer">
        <Plus size={13} strokeWidth={2.5} />
      </button>
    </div>
  );
}

function ImgBox({ url, alt, cls }: { url?: string | null; alt: string; cls: string }) {
  return url ? (
    <img src={url} alt={alt} className={`${cls} object-cover`} />
  ) : (
    <div className={`${cls} bg-gray-100 flex items-center justify-center text-gray-300`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3">
        <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
      </svg>
    </div>
  );
}

/* ─── Delete confirmation dialog ─── */
function DeleteDialog({ productName, onConfirm, onCancel, loading }: {
  productName: string; onConfirm: () => void; onCancel: () => void; loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-[2px] px-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 max-w-sm w-full">
        <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
          <Trash2 size={22} className="text-red-500" />
        </div>
        <h3 className="text-[17px] font-bold text-[#111827] text-center mb-1">Delete Product</h3>
        <p className="text-[13px] text-gray-500 text-center mb-6">
          Are you sure you want to delete <span className="font-semibold text-gray-700">"{productName}"</span>? This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={loading}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-[14px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50">
            Cancel
          </button>
          <button onClick={onConfirm} disabled={loading}
            className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white text-[14px] font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {loading
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <><Trash2 size={14} /> Delete</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════════════════════ */
export default function SupplierCatalog({
  embedded = false,
  embeddedSupplierId,
  onAddProduct,
}: SupplierCatalogProps = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const { currency } = useSelectedCurrency();
  const { activeBusiness } = useBusiness();

  const { currentSupplierId, setCurrentSupplierId, supplierName, setSupplierName, validateSupplierId } = useSupplier();
  const { items: cartItems, addItem, updateQuantity: updateCartQuantity, totalItems, totalPrice, clearCart, currentSupplierInCart } = useCart();

  let urlSupplierId = embeddedSupplierId ?? queryParams.get('supplierId');
  if (urlSupplierId?.includes('?')) urlSupplierId = urlSupplierId.split('?')[0];
  const effectiveSupplierId = urlSupplierId || currentSupplierId;

  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState<string | null>(null);
  const [isInternal,       setIsInternal]       = useState(false);
  const [categories,       setCategories]       = useState<Category[]>([]);
  const [products,         setProducts]         = useState<SupplierProduct[]>([]);
  const [activeCatId,      setActiveCatId]      = useState<string>('all');
  const [searchOpen,       setSearchOpen]       = useState(false);
  const [searchQuery,      setSearchQuery]      = useState('');
  const [importModalOpen,  setImportModalOpen]  = useState(false);

  // ── Edit panel state ─────────────────────────────────────────────────────
  const [editingProduct,   setEditingProduct]   = useState<EditProductData | null>(null);

  // ── Delete state ─────────────────────────────────────────────────────────
  const [deleteTarget,     setDeleteTarget]     = useState<SupplierProduct | null>(null);
  const [deleteLoading,    setDeleteLoading]    = useState(false);

  // ── Translate any unit id → current language label ───────────────────────
  const translateUnit = (unit: string): string => {
    const normalised = unit === 'KEG_UNIT_ID' ? 'Keg' : unit;
    const found = UNITS_T.find(u => u.id === normalised);
    return found ? t(found.tKey, normalised) : normalised;
  };

  useEffect(() => {
    if (effectiveSupplierId && currentSupplierInCart && effectiveSupplierId !== currentSupplierInCart)
      clearCart();
  }, [effectiveSupplierId, currentSupplierInCart, clearCart]);

  const loadCatalog = async () => {
    try {
      setLoading(true); setError(null);
      if (urlSupplierId && validateSupplierId(urlSupplierId)) setCurrentSupplierId(urlSupplierId);
      if (!effectiveSupplierId || !validateSupplierId(effectiveSupplierId)) {
        setError(t('supplierCatalog.error.noSupplier')); return;
      }

      const { data: supplierData, error: sErr } = await supabase
        .from('suppliers').select('name, is_internal, business_id')
        .eq('id', effectiveSupplierId).single();
      if (sErr || !supplierData) { setError(t('supplierCatalog.error.supplierNotFound')); return; }
      setSupplierName(supplierData.name);
      setIsInternal(supplierData.is_internal ?? false);

      const cats = await CategoryService.getProductCategoriesForSupplier(effectiveSupplierId);
      setCategories(cats);

      if (supplierData.business_id && activeBusiness?.id) {
        const { data: guideItems, error: guideError } = await supabase.rpc('get_order_guide', {
          p_supplier_business_id: supplierData.business_id,
          p_customer_business_id: activeBusiness.id,
          p_supplier_id: effectiveSupplierId,
        });
        if (!guideError && guideItems?.length) {
          setProducts((guideItems as any[]).map(p => ({
            id: p.item_id, name: p.name, supplier: effectiveSupplierId!,
            price: p.display_price, unit: p.unit, description: null,
            image_url: p.image ?? null, is_favourite: p.is_favorite ?? false,
            category: p.category, tva: p.tva ?? null,
          })));
          return;
        }
      }

      const { data: prods } = await supabase.from('items').select('*').eq('supplier_id', effectiveSupplierId);
      setProducts((prods ?? []).map(p => ({
        id: p.id, name: p.name, supplier: effectiveSupplierId!, price: p.price, unit: p.unit,
        description: p.description ?? null, image_url: p.image ?? p.image_url ?? null,
        is_favourite: p.is_favorite ?? p.is_favourite ?? false, category: p.category,
        tva: p.tva ?? null,
      })));
    } catch {
      setError(t('supplierCatalog.error.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCatalog(); }, [effectiveSupplierId]);

  const handleEdit = (product: SupplierProduct) => {
    setEditingProduct({
      id: product.id,
      name: product.name,
      price: product.price,
      unit: product.unit,
      category: product.category,
      description: product.description,
      image_url: product.image_url,
      tva: product.tva,
    });
  };

  const handleEditDone = () => {
    setEditingProduct(null);
    loadCatalog();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const { error: deleteError } = await supabase
        .from('items').delete().eq('id', deleteTarget.id);
      if (deleteError) throw new Error(deleteError.message);
      setProducts(prev => prev.filter(p => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredProducts = products
    .filter(p => activeCatId === 'all' || p.category === activeCatId)
    .filter(p => !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const fmt = (n: number) => formatPrice(n, currency);
  const getQty = (id: string) => cartItems.find(i => i.product.id === id)?.quantity ?? 0;
  const getCategoryLabel = (catId?: string) => {
    if (!catId) return '';
    const cat = categories.find(c => c.id === catId);
    return cat ? t(cat.nameKey) : '';
  };

  const handleInc = (product: SupplierProduct) => {
    const cur = getQty(product.id);
    if (!cartItems.find(i => i.product.id === product.id)) addItem(product, 1);
    else updateCartQuantity(product.id, cur + 1);
  };
  const handleDec = (id: string) => { const cur = getQty(id); if (cur > 0) updateCartQuantity(id, cur - 1); };
  const handleSet = (product: SupplierProduct, qty: number) => {
    const exists = cartItems.find(i => i.product.id === product.id);
    if (qty > 0) { if (!exists) addItem(product, qty); else updateCartQuantity(product.id, qty); }
    else updateCartQuantity(product.id, 0);
  };

  if (loading) return (
    <div className="flex items-center justify-center bg-white" style={{ minHeight: embedded ? 200 : '100vh' }}>
      <div className="w-8 h-8 border-4 border-[#22c55e] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error) return (
    <div className="p-6 text-center bg-white flex flex-col items-center justify-center" style={{ minHeight: embedded ? 200 : '100vh' }}>
      <p className="text-red-500 mb-4">{error}</p>
      {!embedded && (
        <button onClick={() => navigate(-1)} className="px-6 py-2 bg-[#22c55e] text-white rounded-xl font-semibold">
          {t('general.backButton')}
        </button>
      )}
    </div>
  );

  if (editingProduct) {
    return (
      <div className={`bg-white ${embedded ? '' : 'min-h-screen'}`}>
        <AddProduct
          embedded={true}
          editProduct={editingProduct}
          onDone={handleEditDone}
        />
      </div>
    );
  }

  return (
    <div className={`bg-white ${embedded ? '' : 'min-h-screen'}`} style={{ paddingBottom: embedded ? 16 : 140 }}>

      {deleteTarget && (
        <DeleteDialog
          productName={deleteTarget.name}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
          loading={deleteLoading}
        />
      )}

      {/* TOPBAR */}
      <nav className="sticky top-0 z-[100] bg-white border-b border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center justify-between px-4 sm:px-6 h-[56px]">
        <div className="flex items-center gap-3">
          {!embedded && (
            <button onClick={() => navigate(-1)}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
              <ArrowLeft size={17} strokeWidth={2.5} />
            </button>
          )}
          <div>
            <h1 className="font-bold text-[16px] text-[#111827] leading-tight">{supplierName ?? t('supplierCatalog.nav.defaultTitle')}</h1>
            <p className="text-[11px] text-gray-400 leading-tight">
              {t('supplierCatalog.nav.productCount', { count: filteredProducts.length })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!embedded && (
            <button onClick={() => navigate('/supplier/cart')}
              className="relative w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">
              <ShoppingCart size={17} strokeWidth={2} />
              {totalItems > 0 && (
                <span className="absolute -top-[3px] -right-[3px] min-w-[17px] h-[17px] px-[3px] bg-[#22c55e] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {totalItems > 9 ? '9+' : totalItems}
                </span>
              )}
            </button>
          )}
          <button onClick={() => { setSearchOpen(o => !o); if (searchOpen) setSearchQuery(''); }}
            className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors ${searchOpen ? 'bg-[#22c55e] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
            {searchOpen ? <X size={17} strokeWidth={2} /> : <Search size={17} strokeWidth={2} />}
          </button>
        </div>
      </nav>

      {/* SEARCH BAR */}
      <div className={`overflow-hidden transition-all duration-300 bg-white border-b border-gray-100 ${searchOpen ? 'max-h-[60px] opacity-100' : 'max-h-0 opacity-0'}`}>
        <div className="flex items-center gap-3 px-4 sm:px-6 py-[10px]">
          <Search size={15} className="text-gray-300 flex-shrink-0" />
          <input autoFocus={searchOpen} type="text"
            placeholder={t('supplierCatalog.search.placeholder')}
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="flex-1 text-[14px] text-gray-900 placeholder-gray-300 focus:outline-none bg-transparent"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-gray-300 hover:text-gray-500">
              <X size={14} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>

      <main className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-4">

        {/* Action buttons (external suppliers only) */}
        {!isInternal && (
          <div className="grid grid-cols-2 gap-3 mb-4">
            <button onClick={() => onAddProduct ? onAddProduct() : navigate('/supplier/add-product')}
              className="flex flex-col items-center justify-center gap-[6px] rounded-2xl py-5 px-3 text-white font-semibold text-[13px] bg-[#4f6ef7] hover:bg-[#3d5af1] shadow-[0_4px_12px_rgba(79,110,247,0.3)] hover:-translate-y-[1px] active:translate-y-0 transition-all">
              <PenSquare size={20} strokeWidth={2} />
              {t('supplierCatalog.actions.addManually')}
            </button>
            <button onClick={() => setImportModalOpen(true)}
              className="flex flex-col items-center justify-center gap-[6px] rounded-2xl py-5 px-3 text-white font-semibold text-[13px] bg-[#4f6ef7] hover:bg-[#3d5af1] shadow-[0_4px_12px_rgba(79,110,247,0.3)] hover:-translate-y-[1px] active:translate-y-0 transition-all">
              <Upload size={20} strokeWidth={2} />
              {t('supplierCatalog.actions.uploadInvoice')}
            </button>
          </div>
        )}

        {/* CATEGORY TABS */}
        <div className="overflow-x-auto scrollbar-none -mx-4 sm:-mx-6 px-4 sm:px-6 mb-4">
          <div className="flex gap-2 min-w-max pb-1">
            <button onClick={() => setActiveCatId('all')}
              className={`flex items-center gap-[6px] px-3 py-2 rounded-xl border text-[13px] font-medium whitespace-nowrap transition-all ${activeCatId === 'all' ? 'bg-[#22c55e] border-[#22c55e] text-white shadow-[0_3px_10px_rgba(34,197,94,0.25)]' : 'bg-white border-gray-200 text-gray-600 hover:border-[#22c55e] hover:text-[#22c55e]'}`}>
              {t('supplierCatalog.categories.all')}
              <span className={`text-[10px] font-bold px-[5px] py-[1px] rounded-full ${activeCatId === 'all' ? 'bg-white/25 text-white' : 'bg-[#dcfce7] text-[#16a34a]'}`}>
                {products.length}
              </span>
            </button>
            {categories.filter(c => c.productCount > 0).map(c => {
              const active = activeCatId === c.id;
              return (
                <button key={c.id} onClick={() => setActiveCatId(c.id)}
                  className={`flex items-center gap-[6px] px-3 py-2 rounded-xl border text-[13px] font-medium whitespace-nowrap transition-all ${active ? 'bg-[#22c55e] border-[#22c55e] text-white shadow-[0_3px_10px_rgba(34,197,94,0.25)]' : 'bg-white border-gray-200 text-gray-600 hover:border-[#22c55e] hover:text-[#22c55e]'}`}>
                  {t(c.nameKey)}
                  <span className={`text-[10px] font-bold px-[5px] py-[1px] rounded-full ${active ? 'bg-white/25 text-white' : 'bg-[#dcfce7] text-[#16a34a]'}`}>
                    {products.filter(p => p.category === c.id).length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* PRODUCTS */}
        {filteredProducts.length === 0 ? (
          <div className="text-center text-gray-400 py-16 bg-white rounded-2xl border border-gray-100">
            <svg className="mx-auto mb-3 text-gray-200" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
            </svg>
            <p className="text-[15px] font-semibold text-gray-500">
              {searchQuery ? t('supplierCatalog.empty.noResults', { query: searchQuery }) : t('supplierCatalog.empty.noProducts')}
            </p>
            <p className="text-[13px] text-gray-400 mt-1">{t('supplierCatalog.empty.hint')}</p>
          </div>
        ) : (
          <>
            {/* ── MOBILE CARDS ── */}
            <div className="sm:hidden flex flex-col gap-[10px]">
              {filteredProducts.map(p => {
                const qty = getQty(p.id);
                const sel = qty > 0;
                const catLabel = getCategoryLabel(p.category);
                return (
                  <div key={p.id}
                    className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition-all duration-200 ${sel ? 'border-[#22c55e] shadow-[0_2px_12px_rgba(34,197,94,0.15)]' : 'border-gray-200 shadow-[0_1px_4px_rgba(0,0,0,0.04)]'}`}>
                    <ImgBox url={p.image_url} alt={p.name} cls="w-[64px] h-[64px] rounded-xl flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-[3px]">
                        <p className="text-[11px] text-gray-400 font-medium truncate">
                          {supplierName}{catLabel ? ` • ${catLabel}` : ''}
                        </p>
                        <Stepper qty={qty} onInc={() => handleInc(p)} onDec={() => handleDec(p.id)} onSet={n => handleSet(p, n)} size="sm" />
                      </div>
                      <p className="text-[14px] font-bold text-[#111827] truncate">{p.name}</p>
                      <div className="flex items-center justify-between mt-[3px]">
                        <p className="text-[13px] font-bold text-[#111827]">
                          {fmt(p.price)}
                          {/* ── FIXED: translated unit ── */}
                          <span className="text-[11px] text-gray-400 font-normal ml-1">/ {translateUnit(p.unit)}</span>
                        </p>
                        {!isInternal && (
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button onClick={(e) => { e.stopPropagation(); handleEdit(p); }}
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-50 text-blue-500 hover:bg-blue-100 transition-colors"
                              title="Edit product">
                              <Pencil size={13} strokeWidth={2} />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(p); }}
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-red-50 text-red-400 hover:bg-red-100 transition-colors"
                              title="Delete product">
                              <Trash2 size={13} strokeWidth={2} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── DESKTOP GRID ── */}
            <div className="hidden sm:grid gap-4 grid-cols-2">
              {filteredProducts.map(p => {
                const qty = getQty(p.id);
                const sel = qty > 0;
                return (
                  <div key={p.id}
                    className={`flex flex-col rounded-2xl overflow-hidden border transition-all duration-200 bg-white ${sel ? 'border-[#22c55e] shadow-[0_4px_20px_rgba(34,197,94,0.18)]' : 'border-gray-200 shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:border-gray-300 hover:shadow-[0_4px_14px_rgba(0,0,0,0.09)]'}`}>
                    <div className="relative w-full aspect-[4/3] bg-gray-100 overflow-hidden">
                      {p.image_url
                        ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-gray-300">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3">
                              <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                            </svg>
                          </div>}

                      <div className="absolute top-3 left-3">
                        <span className="text-[11px] font-bold px-2 py-[4px] rounded-md bg-[#111827] text-white tracking-wide">IN STOCK</span>
                      </div>

                      {!isInternal && (
                        <div className="absolute top-2 right-2 flex gap-[6px]">
                          <button onClick={(e) => { e.stopPropagation(); handleEdit(p); }}
                            className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center hover:bg-blue-50 transition-colors"
                            title="Edit product">
                            <Pencil size={13} strokeWidth={2} className="text-blue-500" />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(p); }}
                            className="w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center hover:bg-red-50 transition-colors"
                            title="Delete product">
                            <Trash2 size={13} strokeWidth={2} className="text-red-400" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col flex-1 p-4">
                      <p className="text-[10px] font-bold text-[#22c55e] uppercase tracking-wider leading-none">SUPPLIER: {supplierName}</p>
                      <p className="text-[16px] font-bold text-[#111827] mt-[6px] leading-snug line-clamp-2">{p.name}</p>
                      <p className="text-[14px] font-bold text-[#111827] mt-1">
                        {fmt(p.price)}
                        {/* ── FIXED: translated unit ── */}
                        <span className="text-[12px] text-gray-400 font-normal ml-1">/ {translateUnit(p.unit)}</span>
                      </p>
                      <div className="flex items-center gap-2 mt-auto pt-4 border-t border-gray-100">
                        <DesktopStepper qty={qty} onInc={() => handleInc(p)} onDec={() => handleDec(p.id)} onSet={n => handleSet(p, n)} />
                        <button onClick={(e) => { e.stopPropagation(); if (qty === 0) handleInc(p); }}
                          className={`w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-xl transition-all duration-200 ${sel ? 'bg-[#22c55e] shadow-[0_3px_10px_rgba(34,197,94,0.35)]' : 'bg-gray-100 hover:bg-gray-200'}`}>
                          {sel
                            ? <Check size={16} strokeWidth={2.5} className="text-white" />
                            : <ShoppingCart size={16} strokeWidth={2} className="text-gray-500" />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* BOTTOM BAR */}
      {!embedded && totalItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-100 shadow-[0_-2px_12px_rgba(0,0,0,0.07)] px-4 sm:px-6 py-3">
          <div className="flex justify-between items-center mb-3">
            <span className="text-[13px] text-gray-500 font-medium">{t('supplierCatalog.cart.itemCount', { count: totalItems })}</span>
            <span className="text-[16px] font-extrabold text-[#111827]">{fmt(totalPrice)}</span>
          </div>
          <button onClick={() => navigate('/orders/send')}
            className="w-full h-[44px] rounded-xl bg-[#22c55e] hover:bg-[#16a34a] text-white font-semibold text-[14px] transition-colors shadow-[0_3px_10px_rgba(34,197,94,0.3)]">
            {t('supplierCatalog.cart.sendOrder')}
          </button>
        </div>
      )}

      {embedded && totalItems > 0 && (
        <div className="hidden sm:block sticky bottom-0 bg-white border-t border-gray-100 shadow-[0_-2px_12px_rgba(0,0,0,0.07)] px-4 sm:px-6 py-3 mt-auto">
          <div className="flex justify-between items-center mb-3">
            <span className="text-[13px] text-gray-500 font-medium">{t('supplierCatalog.cart.itemCount', { count: totalItems })}</span>
            <span className="text-[16px] font-extrabold text-[#111827]">{fmt(totalPrice)}</span>
          </div>
          <button onClick={() => navigate('/orders/send')}
            className="w-full h-[44px] rounded-xl bg-[#22c55e] hover:bg-[#16a34a] text-white font-semibold text-[14px] transition-colors shadow-[0_3px_10px_rgba(34,197,94,0.3)]">
            {t('supplierCatalog.cart.sendOrder')}
          </button>
        </div>
      )}

      {effectiveSupplierId && (
        <ExternalProductImportModal
          isOpen={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onSuccess={() => { setImportModalOpen(false); loadCatalog(); }}
          supplierId={effectiveSupplierId}
          supplierName={supplierName ?? ''}
        />
      )}

      <style>{`
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { scrollbar-width: none; }
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      `}</style>
    </div>
  );
}