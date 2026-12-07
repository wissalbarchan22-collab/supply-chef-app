import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Search, Plus, Filter, Loader2, Package, ChevronRight, BookOpen, X, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import SupplierFilterModal from '../../../components/suppliers/SupplierFilterModal';
import { SUPPLIER_CATEGORIES } from '../../../lib/utils/constants';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase';
import { Supplier } from '../../../lib/services/suppliers';
import SupplierCard from '../../../components/suppliers/SupplierCard';

// ─── Lazy-loaded embedded pages ────────────────────────────────────────────
// Lazy imports prevent circular dependency issues when sibling pages
// also import shared components (BottomNavigation, etc.)
const SupplierProfileInfo  = lazy(() => import('./SupplierProfileInfo'));
const CategorySuppliers    = lazy(() => import('./CategorySuppliers'));
const AddExternalSupplier  = lazy(() => import('./AddExternalSupplier'));
const SupplierOrderHistory = lazy(() => import('./SupplierOrderHistory'));
const SupplierCatalog      = lazy(() => import('../../supplier/SupplierCatalog'));
const AddProduct           = lazy(() => import('../../supplier/AddProduct'));

// ─── Debounce ──────────────────────────────────────────────────────────────
function useDebounce(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// ─── Desktop breakpoint ────────────────────────────────────────────────────
// FIX: Call handler() immediately inside useEffect so that switching to
// mobile in DevTools (which doesn't fire a resize event) is still caught.
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false,
  );
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 1024);
    handler(); // sync immediately on mount — catches DevTools format switches
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isDesktop;
}

// ─── Right panel state ─────────────────────────────────────────────────────
type PanelView =
  | { type: 'empty' }
  | { type: 'supplier';     supplierId: string }
  | { type: 'category';     categoryId: string }
  | { type: 'catalog';      supplierId: string }
  | { type: 'orderHistory'; supplierId: string }
  | { type: 'addProduct' }
  | { type: 'add' };

// ─── Types ─────────────────────────────────────────────────────────────────
interface ProductSearchResult {
  id: string;
  name: string;
  price: number;
  unit: string;
  image: string | null;
  supplier: { id: string; name: string };
}

// ─── Product Card (identical to original) ─────────────────────────────────
function ProductCard({
  product,
  navigate,
}: {
  product: ProductSearchResult;
  navigate: (path: string) => void;
}) {
  return (
    <div
      onClick={() => navigate(`/restaurant/chat_screens/supplier/${product.supplier.id}`)}
      className="bg-white rounded-2xl border border-[#E5E7EB] cursor-pointer hover:border-green-300 hover:shadow-lg transition-all duration-200 overflow-hidden"
    >
      <div className="p-4 flex items-center gap-4">
        <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-[#F3F4F6] border border-[#E5E7EB]">
          {product.image ? (
            <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="w-6 h-6 text-[#D1D5DB]" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-[#111827] truncate">{product.name}</h3>
          <p className="text-[12px] text-[#6B7280] mt-0.5">
            par <span className="font-semibold text-[#166534]">{product.supplier.name}</span>
          </p>
          <div className="flex items-center justify-between mt-2">
            <span className="text-[15px] font-bold text-[#111827]">
              {product.price}{' '}
              <span className="text-[12px] font-normal text-[#9CA3AF]">/ {product.unit}</span>
            </span>
            <button
              onClick={e => {
                e.stopPropagation();
                navigate(`/supplier/catalog?supplierId=${product.supplier.id}`);
              }}
              className="flex items-center gap-1 text-[12px] font-semibold text-[#166534] bg-[#F0FDF4] px-2.5 py-1.5 rounded-full border border-[#BBF7D0] hover:bg-[#DCFCE7] transition-colors"
            >
              <BookOpen className="w-3 h-3" />
              Catalogue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Category Card (identical to original) ────────────────────────────────
function CategoryCard({
  category,
  navigate,
}: {
  category: any;
  navigate: (path: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      onClick={() => navigate(`/restaurant/chat_screens/category/${category.id}`)}
      className="w-full bg-white rounded-2xl border border-[#E5E7EB] p-4 flex items-center gap-3.5 hover:border-green-300 hover:shadow-md transition-all duration-200 text-left group"
    >
      <div className="w-11 h-11 rounded-2xl bg-[#F0FDF4] border border-[#DCFCE7] flex items-center justify-center flex-shrink-0 text-xl group-hover:bg-[#DCFCE7] transition-colors">
        {category.icon}
      </div>
      <span className="flex-1 text-[15px] font-medium text-[#111827]">{t(category.nameKey)}</span>
      <div className="w-7 h-7 rounded-full bg-[#F0FDF4] border border-[#DCFCE7] flex items-center justify-center flex-shrink-0 group-hover:bg-[#DCFCE7] transition-colors">
        <ChevronRight className="w-3.5 h-3.5 text-[#22C55E]" />
      </div>
    </button>
  );
}

// ─── Section Header (identical to original) ───────────────────────────────
function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-[18px] font-semibold text-[#111827]">{title}</h2>
      {count !== undefined && (
        <span className="text-[12px] text-[#9CA3AF] font-semibold bg-[#F3F4F6] px-2.5 py-1 rounded-full">
          {count}
        </span>
      )}
    </div>
  );
}

// ─── Empty panel placeholder ───────────────────────────────────────────────
function EmptyPanel() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8 select-none">
      <div className="w-20 h-20 rounded-3xl bg-[#F0FDF4] border-2 border-[#DCFCE7] flex items-center justify-center mb-5">
        <Store className="w-9 h-9 text-[#22C55E]" />
      </div>
      <h3 className="text-[18px] font-semibold text-[#111827] mb-2">
        Sélectionnez un élément
      </h3>
      <p className="text-[14px] text-[#6B7280] max-w-[260px] leading-relaxed">
        Cliquez sur un fournisseur, une catégorie ou un produit à gauche pour l'afficher ici.
      </p>
      <div className="mt-8 flex flex-col gap-2.5 w-full max-w-[210px]">
        {[
          { icon: '🏪', text: 'Profil fournisseur' },
          { icon: '🗂️', text: 'Catégorie' },
          { icon: '📦', text: 'Catalogue produits' },
          { icon: '➕', text: 'Ajouter fournisseur' },
        ].map((item, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-2.5 bg-white/70 rounded-xl border border-white/80">
            <span className="text-base">{item.icon}</span>
            <span className="text-[12px] text-[#9CA3AF] flex-1 text-left">{item.text}</span>
            <ChevronRight className="w-3 h-3 text-[#D1D5DB]" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Right panel wrapper ───────────────────────────────────────────────────
function RightPanel({
  view,
  onClose,
  onNavigate,
  onSuccess,
}: {
  view: PanelView;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onSuccess: () => void;
}) {
  const TITLES: Record<string, string> = {
    supplier:     'Profil fournisseur',
    category:     'Catégorie',
    catalog:      'Catalogue',
    orderHistory: 'Historique des commandes',
    addProduct:   'Ajouter un produit',
    add:          'Ajouter un fournisseur',
  };

  return (
    <div className="flex flex-col h-full">
      {/* Green accent top bar */}
      <div className="h-[3px] flex-shrink-0 bg-gradient-to-r from-[#22C55E] to-[#16A34A]" />

      {/* Panel header with close button */}
      {view.type !== 'empty' && (
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#F3F4F6] bg-white flex-shrink-0">
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#F3F4F6] transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4 text-[#374151]" />
          </button>
          <span className="text-[14px] font-semibold text-[#111827] truncate">
            {TITLES[view.type] ?? ''}
          </span>
        </div>
      )}

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <Suspense fallback={<div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-green-500" /></div>}>
          {view.type === 'empty' && <EmptyPanel />}

          {view.type === 'supplier' && (
            <SupplierProfileInfo
              embedded
              embeddedSupplierId={view.supplierId}
              onNavigate={onNavigate}
            />
          )}

          {view.type === 'category' && (
            <CategorySuppliers
              embedded
              embeddedCategoryId={view.categoryId}
              onNavigate={onNavigate}
            />
          )}

          {view.type === 'catalog' && (
            <SupplierCatalog
              embedded
              embeddedSupplierId={view.supplierId}
              onAddProduct={() => onNavigate('__addProduct__')}
            />
          )}

          {view.type === 'add' && (
            <AddExternalSupplier
            embedded
            onDone={() => {
            onClose();
            onSuccess();
          }}
            />
          )}

          {view.type === 'addProduct' && (
            <AddProduct
              embedded
              onDone={onClose}
            />
          )}

          {view.type === 'orderHistory' && (
            <SupplierOrderHistory
              embedded
              embeddedSupplierId={view.supplierId}
              onNavigate={onNavigate}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function SuppliersCategory() {
  const { t }              = useTranslation();
  const navigate           = useNavigate();
  const { activeBusiness } = useBusiness();
  const isDesktop          = useIsDesktop();

  const [searchQuery,        setSearchQuery]        = useState('');
  const [showFilter,         setShowFilter]         = useState(false);
  const [activeTab,          setActiveTab]          = useState<'Suppliers' | 'Chat'>('Suppliers');
  const [mySuppliers,        setMySuppliers]        = useState<Supplier[]>([]);
  const [loadingMySuppliers, setLoadingMySuppliers] = useState(true);
  const [supplierResults,    setSupplierResults]    = useState<Supplier[]>([]);
  const [productResults,     setProductResults]     = useState<ProductSearchResult[]>([]);
  const [loadingSearch,      setLoadingSearch]      = useState(false);
  const [panelView,          setPanelView]          = useState<PanelView>({ type: 'empty' });

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // ── Smart navigation: desktop → panel, mobile → router ──────────────────
  const handleNavigate = useCallback((path: string) => {
    if (!isDesktop) {
      navigate(path);
      return;
    }
    const supplierMatch = path.match(/\/restaurant\/chat_screens\/supplier\/([^/?#]+)/);
    if (supplierMatch) { setPanelView({ type: 'supplier', supplierId: supplierMatch[1] }); return; }

    const categoryMatch = path.match(/\/restaurant\/chat_screens\/category\/([^/?#]+)/);
    if (categoryMatch) { setPanelView({ type: 'category', categoryId: categoryMatch[1] }); return; }

    const catalogMatch = path.match(/[?&]supplierId=([^&]+)/);
    if (catalogMatch) {
      // Distinguish catalog vs order-history by path prefix
      if (path.includes('order-history')) {
        setPanelView({ type: 'orderHistory', supplierId: catalogMatch[1] }); return;
      }
      setPanelView({ type: 'catalog', supplierId: catalogMatch[1] }); return;
    }

    // Order history: /restaurant/chat_screens/order-history/:supplierId
    const orderHistoryMatch = path.match(/\/order-history\/([^/?#]+)/);
    if (orderHistoryMatch) { setPanelView({ type: 'orderHistory', supplierId: orderHistoryMatch[1] }); return; }

    if (path.includes('add-external-supplier')) { setPanelView({ type: 'add' }); return; }

    // Sentinel emitted by SupplierCatalog's onAddProduct callback
    if (path === '__addProduct__') { setPanelView({ type: 'addProduct' }); return; }

    navigate(path);
  }, [isDesktop, navigate]);

  // ── Fetch my suppliers ────────────────────────────────────────────────────
  const fetchMySuppliers = useCallback(async () => {
    if (!activeBusiness) return;
    setLoadingMySuppliers(true);
    try {
      const { data: relationshipData, error: relError } = await supabase
        .from('supplier_customer_relationships')
        .select('supplier_business_id')
        .eq('customer_business_id', activeBusiness.id);

      if (relError) throw relError;

      const supplierIds = relationshipData?.map(r => r.supplier_business_id) ?? [];
      let internalPartners: Supplier[] = [];
      if (supplierIds.length > 0) {
        const { data, error } = await supabase
          .from('suppliers').select('*')
          .eq('is_internal', true).in('business_id', supplierIds);
        if (error) throw error;
        internalPartners = data ?? [];
      }

      const { data: externalData, error: extError } = await supabase
        .from('suppliers').select('*')
        .eq('is_internal', false).eq('business_id', activeBusiness.id);

      if (extError) throw extError;

      const all    = [...internalPartners, ...(externalData ?? [])];
      const unique = Array.from(new Map(all.map(s => [s.id, s])).values());
      setMySuppliers(unique);
    } catch (err) {
      console.error('fetchMySuppliers failed:', err);
      setMySuppliers([]);
    } finally {
      setLoadingMySuppliers(false);
    }
  }, [activeBusiness]);

  useEffect(() => {
    fetchMySuppliers();
  }, [fetchMySuppliers]);

  // ── Search ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!debouncedSearchQuery.trim() || debouncedSearchQuery.length < 2) {
      setSupplierResults([]);
      setProductResults([]);
      return;
    }

    const performSearch = async () => {
      setLoadingSearch(true);
      try {
        // Search internal suppliers (visible to all restaurants)
        const { data: internalSuppliers, error: suppErr } = await supabase
          .from('suppliers').select('*')
          .eq('is_internal', true)
          .ilike('name', `%${debouncedSearchQuery}%`)
          .limit(10);
        if (suppErr) throw suppErr;

        // Search external suppliers added by THIS restaurant only
        const { data: externalSuppliers, error: extErr } = await supabase
          .from('suppliers').select('*')
          .eq('is_internal', false)
          .eq('business_id', activeBusiness!.id)
          .ilike('name', `%${debouncedSearchQuery}%`)
          .limit(10);
        if (extErr) throw extErr;

        // Merge both, deduplicate by id
        const merged = [
          ...(internalSuppliers ?? []),
          ...(externalSuppliers ?? []),
        ];
        const unique = Array.from(new Map(merged.map(s => [s.id, s])).values());
        setSupplierResults(unique);

        const { data: items, error: itemErr } = await supabase
          .from('items')
          .select('id, name, price, unit, image, supplier:supplier_id (id, name)')
          .eq('is_external', false)
          .ilike('name', `%${debouncedSearchQuery}%`)
          .limit(20);
        if (itemErr) throw itemErr;
        setProductResults((items as any[]) ?? []);
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setLoadingSearch(false);
      }
    };

    performSearch();
  }, [debouncedSearchQuery]);

  const handleTabChange = (tab: 'Suppliers' | 'Chat') => {
    if (tab === 'Chat') navigate('/restaurant/chat_screens/suppliers-chat');
    else setActiveTab(tab);
  };

  const isSearching = !!searchQuery.trim();

  // ── Shared list content ───────────────────────────────────────────────────
  const listContent = (
    <>
      {isSearching ? (
        loadingSearch ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-green-500 mb-3" />
            <p className="text-[#6B7280] text-sm">Recherche en cours...</p>
          </div>
        ) : (
          <div className="space-y-8">
            {supplierResults.length > 0 && (
              <div>
                <SectionHeader title="Fournisseurs correspondants" count={supplierResults.length} />
                <div className="grid grid-cols-1 gap-3">
                  {supplierResults.map(s => (
                    <SupplierCard
                      key={s.id}
                      supplier={s}
                      navigate={handleNavigate}
                      onOrderHistory={() => handleNavigate(`/restaurant/chat_screens/order-history/${s.id}`)}
                    />
                  ))}
                </div>
              </div>
            )}
            {productResults.length > 0 && (
              <div>
                <SectionHeader title="Produits correspondants" count={productResults.length} />
                <div className="grid grid-cols-1 gap-3">
                  {productResults.map(p => (
                    <ProductCard key={p.id} product={p} navigate={handleNavigate} />
                  ))}
                </div>
              </div>
            )}
            {supplierResults.length === 0 && productResults.length === 0 && (
              <div className="text-center py-24">
                <div className="w-16 h-16 bg-[#F3F4F6] rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="w-7 h-7 text-[#D1D5DB]" />
                </div>
                <p className="text-[#374151] font-semibold text-[16px]">
                  Aucun résultat pour «&nbsp;{searchQuery}&nbsp;»
                </p>
                <p className="text-[#9CA3AF] text-sm mt-1">
                  Essayez un autre nom de fournisseur ou produit.
                </p>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="space-y-8">
          {(loadingMySuppliers || mySuppliers.length > 0) && (
            <div>
              <SectionHeader
                title="Mes Fournisseurs"
                count={loadingMySuppliers ? undefined : mySuppliers.length}
              />
              {loadingMySuppliers ? (
                <div className="flex justify-center items-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-green-500" />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {mySuppliers.map(s => (
                    <SupplierCard
                      key={s.id}
                      supplier={s}
                      navigate={handleNavigate}
                      onOrderHistory={() => handleNavigate(`/restaurant/chat_screens/order-history/${s.id}`)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
          <div>
            <SectionHeader title="Découvrir de nouveaux fournisseurs" />
            <div className="grid grid-cols-1 gap-3">
              {SUPPLIER_CATEGORIES.map(category => (
                <CategoryCard key={category.id} category={category} navigate={handleNavigate} />
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // MOBILE — original layout unchanged
  // ══════════════════════════════════════════════════════════════════════════
  if (!isDesktop) {
    return (
      <div className="min-h-screen bg-white pb-20">
        <div className="bg-white px-4 pt-6 pb-4 sticky top-0 z-10 shadow-sm md:px-8 md:pt-8 md:pb-6">
          <h1 className="text-[26px] font-semibold text-[#111827] mb-5 md:text-3xl md:font-bold md:tracking-tight">
            {t('suppliersCategory.title')}
          </h1>
          <div className="md:flex md:items-center md:gap-4">
            <div className="relative mb-4 md:mb-0 md:flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
              <input
                type="text"
                placeholder={t('suppliersCategory.searchPlaceholder')}
                className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500 transition-all md:rounded-xl md:bg-white md:border md:border-[#E2E8F0] md:shadow-sm"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              <button onClick={() => setShowFilter(true)} className="absolute right-4 top-1/2 -translate-y-1/2 md:hidden">
                <Filter className="w-5 h-5 text-[#3B403C]" />
              </button>
            </div>
            <div className="flex gap-3 md:flex-shrink-0">
              {(['Suppliers', 'Chat'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  className={`flex-1 py-2 px-6 rounded-full text-[15px] font-medium transition-all md:flex-none md:rounded-xl md:px-5 md:text-[13.5px] md:font-semibold
                    ${activeTab === tab
                      ? 'bg-white text-[#111827] shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)] md:bg-[#111827] md:text-white md:shadow-none'
                      : 'bg-[#F6F7F6] text-[#6B7280] md:bg-white md:border md:border-[#E2E8F0]'
                    }`}
                >
                  {t(`suppliersCategory.tabs.${tab.toLowerCase()}`)}
                </button>
              ))}
            </div>
            <div className="hidden md:flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setShowFilter(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-[13.5px] font-semibold text-[#475569] shadow-sm hover:border-gray-300 transition-colors"
              >
                <Filter className="w-4 h-4" /> Filtres
              </button>
              <button
                onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 rounded-xl text-[13.5px] font-semibold text-white shadow-sm hover:bg-green-700 transition-colors"
              >
                <Plus className="w-4 h-4" /> Ajouter
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 pt-5 md:px-8 md:pt-7">
          {listContent}
        </div>

        <button
          onClick={() => navigate('/restaurant/chat_screens/add-external-supplier')}
          className="fixed right-4 bottom-24 w-14 h-14 bg-green-600 rounded-full flex items-center justify-center shadow-lg z-10 md:hidden"
        >
          <Plus className="w-6 h-6 text-white" />
        </button>

        <SupplierFilterModal isOpen={showFilter} onClose={() => setShowFilter(false)} onApplyFilters={() => {}} />
        
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DESKTOP — 60 / 40 split (right panel only visible when active)
  // ══════════════════════════════════════════════════════════════════════════
  const panelOpen = panelView.type !== 'empty';

  return (
    <>
      <div className="flex h-screen overflow-hidden bg-white">

        {/* LEFT — 100% when no panel, 60% when panel open */}
        <div
          className="border-r border-[#E5E7EB] overflow-hidden flex flex-col bg-white transition-all duration-300"
          style={{
            width: panelOpen ? '60%' : '100%',
            flexShrink: 0,
          }}
        >
          {/* Sticky header */}
          <div className="bg-white px-5 pt-5 pb-4 border-b border-[#F3F4F6] flex-shrink-0">
            <h1 className="text-[22px] font-semibold text-[#111827] mb-4">
              {t('suppliersCategory.title')}
            </h1>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3B403C] w-4 h-4" />
                <input
                  type="text"
                  placeholder={t('suppliersCategory.searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#EBEDEC] rounded-full text-[14px] text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500 transition-all"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                {(['Suppliers', 'Chat'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => handleTabChange(tab)}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-all whitespace-nowrap
                      ${activeTab === tab
                        ? 'bg-white text-[#111827] shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)]'
                        : 'bg-[#F6F7F6] text-[#6B7280]'}`}
                  >
                    {t(`suppliersCategory.tabs.${tab.toLowerCase()}`)}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowFilter(true)}
                className="w-9 h-9 flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] hover:border-gray-300 transition-colors flex-shrink-0"
              >
                <Filter className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleNavigate('/restaurant/chat_screens/add-external-supplier')}
                className={`w-9 h-9 flex items-center justify-center rounded-xl text-white transition-colors flex-shrink-0
                  ${panelView.type === 'add' ? 'bg-green-700' : 'bg-green-600 hover:bg-green-700'}`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable list */}
          <div className="flex-1 overflow-y-auto px-5 pt-4 pb-6">
            {listContent}
          </div>
        </div>

        {/* RIGHT — 40%, only visible when panel is open */}
        {panelOpen && (
        <div
          className="overflow-hidden flex flex-col transition-all duration-300"
          style={{
            width: '40%',
            background: '#ffffff',
          }}
        >
          <RightPanel
            view={panelView}
            onClose={() => setPanelView({ type: 'empty' })}
            onNavigate={handleNavigate}
            onSuccess={() => {
              setPanelView({ type: 'empty' });
              fetchMySuppliers();
            }}
          />
        </div>
        )}

      </div>

      <SupplierFilterModal isOpen={showFilter} onClose={() => setShowFilter(false)} onApplyFilters={() => {}} />
    </>
  );
}