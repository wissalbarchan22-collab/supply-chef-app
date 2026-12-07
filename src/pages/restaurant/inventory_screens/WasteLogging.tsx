import { useState, useEffect } from 'react';
import { ArrowLeft, Search, ChevronRight, Trash2, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
// ✅ Single source of truth — import from AddWaste, not constants.ts
import AddWaste, { WASTE_REASONS, WasteReasonId } from '../home_screens/AddWaste';

interface WasteItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  price: number;
  date: string;
  loggedBy: string;
  image?: string;
  type: WasteReasonId;
}

interface WasteCategory {
  id: string;
  title: string;
  itemCount: number;
  totalValue: number;
}

export default function WasteLogging() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();

  const [selectedCategoryIndex, setSelectedCategoryIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [wasteItems, setWasteItems] = useState<WasteItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [showAddPanel, setShowAddPanel] = useState(false);

  const fetchWasteData = async () => {
    if (!activeBusiness) return;
    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('waste_logs')
        .select(`*, inventory_items (name, unit, image_url)`)
        .eq('business_id', activeBusiness.id)
        .order('date', { ascending: false });
      if (fetchError) throw fetchError;

      const wasteData = data || [];

      const initialCategories: Record<string, WasteCategory> = {};
      WASTE_REASONS.forEach((reason) => {
        initialCategories[reason.id] = {
          id: reason.id,
          title: t(`wasteReasons.${reason.id}`),
          itemCount: 0,
          totalValue: 0,
        };
      });

      const grouped = wasteData.reduce((acc, log) => {
        const typeId = log.type as WasteReasonId;
        // ✅ Unknown/legacy types fall back to 'other' gracefully
        const key = acc[typeId] ? typeId : 'other';
        if (acc[key]) {
          acc[key].itemCount += 1;
          acc[key].totalValue += log.value || 0;
        }
        return acc;
      }, initialCategories);

      setCategories(Object.values(grouped));
      setWasteItems(
        wasteData.map((item) => ({
          id: item.id,
          name: item.inventory_items?.name || t('wasteLogging.unknownItem'),
          quantity: item.quantity,
          unit: item.inventory_items?.unit || t('wasteLogging.unit'),
          price: item.value,
          date: new Date(item.date).toLocaleDateString(t('dateLocale')),
          loggedBy: t('wasteLogging.system'),
          // ✅ Unknown types mapped to 'other' — never crashes
          image: item.inventory_items?.image_url || '',
          type: (WASTE_REASONS.find(r => r.id === item.type)?.id ?? 'other') as WasteReasonId,
        }))
      );
    } catch {
      setError(t('wasteLogging.errors.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWasteData();
  }, [activeBusiness, t]);

  const handleDeleteWasteItem = async (id: string) => {
    if (!window.confirm(t('wasteLogging.confirmDelete'))) return;
    try {
      setDeletingItemId(id);
      const { error } = await supabase.from('waste_logs').delete().eq('id', id);
      if (error) throw error;
      const deletedItem = wasteItems.find((item) => item.id === id);
      if (deletedItem) {
        setWasteItems((prev) => prev.filter((item) => item.id !== id));
        setCategories((prev) =>
          prev.map((cat) =>
            cat.id === deletedItem.type
              ? { ...cat, itemCount: cat.itemCount - 1, totalValue: cat.totalValue - deletedItem.price }
              : cat
          )
        );
      }
    } catch {
      alert(t('wasteLogging.errors.deleteFailed'));
    } finally {
      setDeletingItemId(null);
    }
  };

  const filteredWasteItems = wasteItems.filter((item) => {
    const selectedCategory = categories[selectedCategoryIndex];
    const matchesCategory = !selectedCategory || item.type === selectedCategory.id;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const totalQuantity = filteredWasteItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalValue = filteredWasteItems.reduce((sum, item) => sum + item.price, 0);

  // ── Sticky Header ─────────────────────────────────────────────────────────
  const StickyHeader = () => (
    <div className="bg-white px-4 pt-5 pb-4 sticky top-0 z-10 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors">
            <ArrowLeft className="w-5 h-5 text-[#374151]" />
          </button>
          <h1 className="text-[22px] font-semibold text-[#111827] tracking-tight">
            {t('wasteLogging.inventory')}
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setShowSearch((v) => !v)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors">
            <Search className="w-5 h-5 text-[#374151]" />
          </button>
          <button className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M12 8V13M12 16V16.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#374151" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] w-4 h-4" />
          <input
            autoFocus type="text"
            placeholder={t('wasteLogging.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-green-400 text-[14px] transition-all"
          />
        </div>
      )}

      <div className="flex p-1 bg-[#F6F7F6] rounded-xl gap-1">
        <button onClick={() => navigate('/restaurant/inventory_screens/inventory-stock')} className="flex-1 py-2.5 rounded-lg text-[14px] font-semibold transition-all text-[#6B7280]">
          {t('wasteLogging.stockCount')}
        </button>
        <button className="flex-1 py-2.5 rounded-lg text-[14px] font-semibold transition-all bg-white text-[#111827] shadow-sm">
          {t('wasteLogging.title')}
        </button>
      </div>
    </div>
  );

  // ── List content ──────────────────────────────────────────────────────────
  const ListContent = () => (
    <div className="px-4 pt-5">
      {error && (
        <div className="flex items-center gap-3 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-2xl mb-4">
          <div className="w-8 h-8 bg-[#DC2626]/10 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M12 8V13M12 16V16.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#DC2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="text-[13px] font-medium text-[#991B1B] flex-1">{error}</p>
          <button onClick={() => setError(null)}><X size={16} className="text-[#DC2626]" /></button>
        </div>
      )}

      <button className="w-full flex items-center justify-between px-5 py-4 rounded-2xl mb-5 text-left transition-all hover:brightness-105 active:scale-[0.99]" style={{ background: '#5886D9' }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M13 10V16M13 16L15 14M13 16L11 14" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3H12.5858C12.851 3 13.1054 3.10536 13.2929 3.29289L18.7071 8.70711C18.8946 8.89464 19 9.149 19 9.41421V19C19 20.1046 18.1046 21 17 21Z" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-[15px] font-semibold text-white">{t('wasteLogging.export')}</span>
        </div>
        <ChevronRight className="w-5 h-5 text-white/70" />
      </button>

      {/* Category tabs — unchanged */}
      <div className="flex overflow-x-auto gap-4 pb-3 mb-2 scrollbar-hide">
        {categories.map((category, index) => (
          <button
            key={category.id}
            onClick={() => setSelectedCategoryIndex(index)}
            className={`flex-shrink-0 pb-2 text-left transition-all ${
              selectedCategoryIndex === index ? 'border-b-2 border-[#22C55E]' : 'border-b-2 border-transparent'
            }`}
          >
            <h3 className={`text-[15px] font-semibold mb-1 ${selectedCategoryIndex === index ? 'text-[#111827]' : 'text-[#6B7280]'}`}>
              {category.title}
            </h3>
            <div className="flex items-center gap-3">
              <span className="text-[12px] text-[#9CA3AF]">{t('wasteLogging.itemCount', { count: category.itemCount })}</span>
              <span className="text-[12px] font-semibold text-[#374151]">{formatPrice(category.totalValue, currency)}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Item list — unchanged layout, reason emoji replaces generic SVG */}
      {loading ? (
        <div className="space-y-3 mt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-4 h-[116px] animate-pulse" />
          ))}
        </div>
      ) : filteredWasteItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center mt-4">
          <div className="w-16 h-16 bg-[#F3F4F6] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path d="M4 16L8.586 11.414C9.36768 10.6327 10.6323 10.6327 11.414 11.414L16 16M14 14L15.586 12.414C16.3677 11.6327 17.6323 11.6327 18.414 12.414L20 14M14 8H14.01M6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20Z" stroke="#D1D5DB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="text-[#374151] font-semibold text-[15px]">{t('wasteLogging.noItems')}</p>
          <p className="text-[#9CA3AF] text-[13px] mt-1">{t('wasteLogging.logNewWaste')}</p>
        </div>
      ) : (
        <div className="space-y-3 mt-4">
          {filteredWasteItems.map((item) => {
            const reason = WASTE_REASONS.find(r => r.id === item.type);
            return (
              <div key={item.id} className="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex justify-between hover:border-green-200 hover:shadow-md transition-all duration-200">
                <div className="flex gap-3">
                  <div className="w-[72px] h-[72px] bg-[#F3F4F6] rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {item.image ? (
                      <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M4 16L8.586 11.414C9.36768 10.6327 10.6323 10.6327 11.414 11.414L16 16M14 14L15.586 12.414C16.3677 11.6327 17.6323 11.6327 18.414 12.414L20 14M14 8H14.01M6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20Z" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  <div className="flex flex-col justify-between min-w-0">
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#111827] truncate">{item.name}</h3>
                      <p className="text-[12px] text-[#9CA3AF]">{t(`wasteReasons.${item.type}`, { defaultValue: item.type })}</p>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[14px] text-[#374151]">{item.quantity}</span>
                      <div className="px-2 py-0.5 bg-white border border-[#E5E7EB] rounded-lg">
                        <span className="text-[12px] font-medium text-[#6B7280]">{item.unit}</span>
                      </div>
                      <span className="text-[14px] font-semibold text-[#111827]">{formatPrice(item.price, currency)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col justify-between items-end flex-shrink-0 ml-2">
                  <button
                    onClick={() => handleDeleteWasteItem(item.id)}
                    disabled={deletingItemId === item.id}
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#FEF2F2] transition-colors disabled:opacity-50"
                  >
                    {deletingItemId === item.id ? (
                      <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    )}
                  </button>
                  <span className="text-[12px] text-[#9CA3AF]">{item.date}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="h-4" />
    </div>
  );

  // ── Totals bar ────────────────────────────────────────────────────────────
  const TotalsBar = () => (
    <div className="bg-white border-t border-[#E5E7EB]">
      <div className="flex justify-between px-4 py-4">
        <div>
          <p className="text-[13px] text-[#9CA3AF] font-medium">{t('wasteLogging.totalQuantity')}</p>
          <p className="text-[18px] font-bold text-[#111827]">
            {t('wasteLogging.totalQuantityValue', { count: totalQuantity.toFixed(2) })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-[#9CA3AF] font-medium">{t('wasteLogging.totalValue')}</p>
          <p className="text-[18px] font-bold text-[#111827]">{formatPrice(totalValue, currency)}</p>
        </div>
      </div>
    </div>
  );

  if (loading && wasteItems.length === 0 && !error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      {/* ── MOBILE ─────────────────────────────────────────────────────────── */}
      <div className="md:hidden min-h-screen bg-white" style={{ maxWidth: '100vw', overflowX: 'hidden' }}>
        {showAddPanel ? (
          <AddWaste embedded={true} onClose={() => setShowAddPanel(false)} onSaved={() => { setShowAddPanel(false); fetchWasteData(); }} />
        ) : (
          <>
            <StickyHeader />
            <div className="pb-40"><ListContent /></div>
            <button onClick={() => setShowAddPanel(true)} className="fixed right-4 bottom-[88px] w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg hover:bg-green-600 transition-colors z-20" aria-label={t('wasteLogging.logNewWaste')}>
              <Plus className="w-6 h-6 text-white" />
            </button>
            <div className="fixed bottom-0 left-0 right-0 z-10"><TotalsBar /></div>
          </>
        )}
      </div>

      {/* ── DESKTOP ────────────────────────────────────────────────────────── */}
      <div className="hidden md:flex" style={{ height: '100vh', overflow: 'hidden', background: '#F8FAFB' }}>
        <div style={{ width: showAddPanel ? '60%' : '100%', transition: 'width 0.28s cubic-bezier(0.4,0,0.2,1)', display: 'flex', flexDirection: 'column', borderRight: showAddPanel ? '1.5px solid #E2E8F0' : 'none', background: '#fff', overflow: 'hidden' }}>
          <StickyHeader />
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}><ListContent /></div>
          <div className="relative h-0">
            <button onClick={() => setShowAddPanel(true)} className="absolute right-4 -top-[72px] w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg hover:bg-green-600 transition-colors z-20" aria-label={t('wasteLogging.logNewWaste')}>
              <Plus className="w-6 h-6 text-white" />
            </button>
          </div>
          <div className="shrink-0"><TotalsBar /></div>
        </div>

        {showAddPanel && (
          <div style={{ width: '40%', display: 'flex', flexDirection: 'column', background: '#F8FAFB', overflow: 'hidden', animation: 'slideInRight 0.25s ease-out' }}>
            <AddWaste embedded={true} onClose={() => setShowAddPanel(false)} onSaved={() => { setShowAddPanel(false); fetchWasteData(); }} />
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideInRight { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: translateX(0); } }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </>
  );
}