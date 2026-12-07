import { useState, useEffect } from 'react';
import { ArrowLeft, Search, PenSquare, MoreVertical, Plus, Archive, Package, DollarSign, Edit3, Trash2, Download, ChevronRight, X, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { InventoryItem } from '../../../lib/services/inventory';
import StorageAreaCategories from './StorageAreaCategories';
import AddStorage from './AddStorage';
import AddStockCount from '../home_screens/AddStockCount';
import StockHistory from './StockHistory';

interface StorageArea {
  id: string; name: string; image?: string; comment?: string;
  itemCount: number; totalValue: number;
}

type PanelView =
  | { type: 'none' }
  | { type: 'storage'; storageId: string }
  | { type: 'addStorage' }
  | { type: 'addStock'; storageId?: string }
  | { type: 'editItem'; item: InventoryItem; storageId?: string }  // ← NEW
  | { type: 'stockHistory'; storageId?: string };

function getZoneColor(name: string): string {
  const colors = ['#1D4ED8', '#166534', '#9A3412', '#065F46', '#3730A3', '#854D0E'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function ZoneAvatar({ name, image }: { name: string; image?: string }) {
  if (image) return <img src={image} alt={name} className="w-14 h-14 rounded-2xl object-cover flex-shrink-0" />;
  const color = getZoneColor(name);
  return (
    <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
      <Archive size={22} style={{ color }} />
    </div>
  );
}

interface BottomSheetProps {
  isOpen: boolean; onClose: () => void; onEdit: (id: string) => void;
  onExport: (id: string) => void; onDelete: (id: string) => void;
  storageId: string | null; storageName?: string;
}

function BottomSheet({ isOpen, onClose, onEdit, onExport, onDelete, storageId, storageName }: BottomSheetProps) {
  const { t } = useTranslation();
  if (!isOpen || !storageId) return null;

  const actions = [
    { icon: Edit3,    label: t('inventoryStock.preferences.edit'),   color: '#374151', bg: '#F9FAFB', onClick: () => onEdit(storageId) },
    { icon: Download, label: t('inventoryStock.preferences.export'), color: '#1D4ED8', bg: '#EFF6FF', onClick: () => onExport(storageId) },
    { icon: Trash2,   label: t('inventoryStock.preferences.delete'), color: '#DC2626', bg: '#FEF2F2', onClick: () => onDelete(storageId) },
  ];

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[24px] z-50 shadow-2xl">
        <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 bg-[#E5E7EB] rounded-full" /></div>
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#F3F4F6]">
          <div className="flex items-center gap-3">
            <ZoneAvatar name={storageName || ''} />
            <div>
              <p className="text-[15px] font-semibold text-[#111827]">{storageName}</p>
              <p className="text-[12px] text-[#9CA3AF]">{t('inventoryStock.bottomSheet.zoneOptions')}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center"><X size={16} className="text-[#374151]" /></button>
        </div>
        <div className="px-4 py-4 space-y-2">
          {actions.map(({ icon: Icon, label, color, bg, onClick }) => (
            <button key={label} onClick={onClick} className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all hover:opacity-90 active:scale-[0.98]" style={{ background: bg }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}><Icon size={18} style={{ color }} /></div>
              <span className="text-[15px] font-medium" style={{ color }}>{label}</span>
              <ChevronRight size={16} className="ml-auto text-[#D1D5DB]" />
            </button>
          ))}
        </div>
        <div className="h-6" />
      </div>
    </>
  );
}

interface StorageCardProps {
  storage: StorageArea; isSelected?: boolean;
  onClick: () => void; onOptions: () => void; currency: any;
}

function StorageCard({ storage, isSelected, onClick, onOptions, currency }: StorageCardProps) {
  const { t } = useTranslation();
  return (
    <div onClick={onClick} className={['bg-white rounded-2xl border p-4 cursor-pointer transition-all duration-200 group', isSelected ? 'border-blue-400 shadow-md ring-2 ring-blue-100' : 'border-[#E5E7EB] hover:border-blue-200 hover:shadow-md'].join(' ')}>
      <div className="flex items-center gap-4">
        <ZoneAvatar name={storage.name} image={storage.image} />
        <div className="flex-1 min-w-0">
          <h3 className={`text-[15px] font-semibold mb-0.5 transition-colors truncate ${isSelected ? 'text-[#1D4ED8]' : 'text-[#111827] group-hover:text-[#1D4ED8]'}`}>{storage.name}</h3>
          {storage.comment && <p className="text-[12px] text-[#9CA3AF] truncate mb-1">{storage.comment}</p>}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#D1D5DB]" />
              <span className="text-[12px] text-[#6B7280]"><span className="font-semibold text-[#374151]">{storage.itemCount}</span> {t('inventoryStock.stats.articles')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#D1D5DB]" />
              <span className="text-[12px] font-semibold text-[#111827]">{formatPrice(storage.totalValue, currency)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <ChevronRight className={`w-4 h-4 transition-colors ${isSelected ? 'text-[#1D4ED8]' : 'text-[#D1D5DB] group-hover:text-[#1D4ED8]'}`} />
          <button onClick={e => { e.stopPropagation(); onOptions(); }} className="p-1.5 rounded-lg hover:bg-[#F3F4F6] transition-colors">
            <MoreVertical className="w-4 h-4 text-[#9CA3AF]" />
          </button>
        </div>
      </div>
    </div>
  );
}

function StatsSummary({ areas, currency }: { areas: StorageArea[]; currency: any }) {
  const { t } = useTranslation();
  const totalItems = areas.reduce((s, a) => s + a.itemCount, 0);
  const totalValue = areas.reduce((s, a) => s + a.totalValue, 0);
  const stats = [
    { labelKey: 'inventoryStock.stats.zones',    value: areas.length,                       icon: Archive,    color: '#1D4ED8', bg: '#EFF6FF' },
    { labelKey: 'inventoryStock.stats.articles', value: totalItems,                         icon: Package,    color: '#166534', bg: '#F0FDF4' },
    { labelKey: 'inventoryStock.stats.value',    value: formatPrice(totalValue, currency),  icon: DollarSign, color: '#9A3412', bg: '#FFF7ED' },
  ];
  return (
    <div className="grid grid-cols-3 gap-3 mb-5">
      {stats.map(s => (
        <div key={s.labelKey} className="bg-white rounded-2xl border border-[#E5E7EB] p-3.5 flex flex-col gap-2">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: s.bg }}><s.icon size={16} style={{ color: s.color }} /></div>
          <div>
            <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wide leading-none">{t(s.labelKey)}</p>
            <p className="text-[14px] font-bold text-[#111827] mt-0.5 leading-tight">{s.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function PanelHeader({ title, onClose, onBack }: { title: string; onClose: () => void; onBack?: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1.5px solid #F1F5F9', background: '#fff', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {onBack && (
          <button onClick={onBack} style={{ background: '#F4F6F8', border: 'none', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <ChevronLeft size={16} color="#374151" />
          </button>
        )}
        <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>{title}</span>
      </div>
      <button onClick={onClose} style={{ background: '#F1F5F9', border: 'none', borderRadius: 8, padding: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
        <X size={15} color="#64748B" />
      </button>
    </div>
  );
}

export default function InventoryStock() {
  const navigate           = useNavigate();
  const { t }              = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency }       = useSelectedCurrency();

  const [activeTab,         setActiveTab]         = useState<'stock' | 'waste'>('stock');
  const [showPreferences,   setShowPreferences]   = useState(false);
  const [selectedStorageId, setSelectedStorageId] = useState<string | null>(null);
  const [storageAreas,      setStorageAreas]      = useState<StorageArea[]>([]);
  const [loading,           setLoading]           = useState(true);
  const [error,             setError]             = useState<string | null>(null);
  const [showSearch,        setShowSearch]        = useState(false);
  const [searchQuery,       setSearchQuery]       = useState('');
  const [panelView,         setPanelView]         = useState<PanelView>({ type: 'none' });

  useEffect(() => {
    const fetchStorageData = async () => {
      if (!activeBusiness) return;
      setLoading(true); setError(null);
      const { data: areas, error: areaError } = await supabase.from('storage_areas').select('id, business_id, name, description').eq('business_id', activeBusiness.id);
      if (areaError) { setError(t('inventoryStock.errors.fetchFailed')); setStorageAreas([]); setLoading(false); return; }
      if (areas) {
        const { data: items } = await supabase.from('inventory_items').select('storage_area_id, quantity, value').eq('business_id', activeBusiness.id);
        setStorageAreas(areas.map(area => {
          const itemsInArea = items?.filter(i => i.storage_area_id === area.id) || [];
          return {
            ...area,
            itemCount: itemsInArea.length,
            totalValue: itemsInArea.reduce((s, i) => s + ((i.quantity || 0) * (i.value || 0)), 0),
          };
        }));
      } else { setStorageAreas([]); }
      setLoading(false);
    };
    fetchStorageData();
    const ch1 = supabase.channel('storage_areas_realtime').on('postgres_changes', { event: '*', schema: 'public', table: 'storage_areas' }, fetchStorageData).subscribe();
    const ch2 = supabase.channel('inventory_items_realtime_stock_summary').on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_items' }, fetchStorageData).subscribe();
    return () => { supabase.removeChannel(ch1); supabase.removeChannel(ch2); };
  }, [activeBusiness, t]);

  const handleTabChange = (tab: 'stock' | 'waste') => {
    setActiveTab(tab);
    if (tab === 'waste') navigate('/restaurant/inventory_screens/waste-logging');
  };

  const handleDeleteStorage = async (storageId: string) => {
    setShowPreferences(false);
    try {
      const { data: items } = await supabase.from('inventory_items').select('id').eq('storage_area_id', storageId).limit(1);
      if (items && items.length > 0) { setError(t('inventoryStock.errors.notEmpty')); return; }
      const { error: deleteError } = await supabase.from('storage_areas').delete().eq('id', storageId);
      if (deleteError) setError(t('inventoryStock.errors.deleteFailed'));
      if (panelView.type === 'storage' && panelView.storageId === storageId) setPanelView({ type: 'none' });
    } catch { setError(t('inventoryStock.errors.unexpected')); }
  };

  const handleDesktopStorageClick = (storageId: string) => {
    setPanelView(prev => prev.type === 'storage' && prev.storageId === storageId ? { type: 'none' } : { type: 'storage', storageId });
    setSelectedStorageId(storageId);
  };

  const closePanel = () => { setPanelView({ type: 'none' }); setSelectedStorageId(null); };

  // ── Back to the storage panel from edit/add/history ────────────────────────
  const backToStorage = (storageId?: string) => {
    if (storageId) setPanelView({ type: 'storage', storageId });
    else closePanel();
  };

  const selectedStorage = storageAreas.find(s => s.id === selectedStorageId);
  const filtered = storageAreas.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));
  const isPanelOpen = panelView.type !== 'none';

  const ListContent = ({ isDesktop = false }: { isDesktop?: boolean }) => (
    <div className={`${isDesktop ? 'px-5 pt-5' : 'px-4 pt-5'}`}>
      {error && (
        <div className="flex items-center gap-3 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-2xl mb-4">
          <div className="w-8 h-8 bg-[#DC2626]/10 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 8V13M12 16V16.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#DC2626" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <p className="text-[13px] font-medium text-[#991B1B] flex-1">{error}</p>
          <button onClick={() => setError(null)}><X size={16} className="text-[#DC2626]" /></button>
        </div>
      )}

      {!loading && storageAreas.length > 0 && <StatsSummary areas={storageAreas} currency={currency} />}

      <button
        onClick={() => { if (isDesktop) { setPanelView({ type: 'addStorage' }); setSelectedStorageId(null); } else { navigate('/restaurant/inventory_screens/add-storage'); } }}
        className="w-full flex items-center justify-between px-5 py-4 rounded-2xl mb-5 text-left transition-all hover:brightness-105 active:scale-[0.99]"
        style={{ background: '#5886D9' }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center"><PenSquare size={16} className="text-white" /></div>
          <span className="text-[15px] font-semibold text-white">{t('inventoryStock.createNewStorage')}</span>
        </div>
        <ChevronRight className="w-5 h-5 text-white/70" />
      </button>

      {!loading && filtered.length > 0 && (
        <p className="text-[11px] font-bold text-[#9CA3AF] uppercase tracking-wider mb-3">
          {t('inventoryStock.myZones', { count: filtered.length })}
        </p>
      )}

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-4 h-[82px] animate-pulse" />)}</div>
      ) : filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map(storage => (
            <StorageCard key={storage.id} storage={storage} currency={currency}
              isSelected={isDesktop && panelView.type === 'storage' && panelView.storageId === storage.id}
              onClick={() => { if (isDesktop) handleDesktopStorageClick(storage.id); else navigate(`/restaurant/inventory_screens/storage/${storage.id}`); }}
              onOptions={() => { setSelectedStorageId(storage.id); setShowPreferences(true); setError(null); }}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 bg-[#F3F4F6] rounded-full flex items-center justify-center mx-auto mb-4"><Archive className="w-7 h-7 text-[#D1D5DB]" /></div>
          <p className="text-[#374151] font-semibold text-[15px]">{t('inventoryStock.noStorageAreas')}</p>
          <p className="text-[#9CA3AF] text-[13px] mt-1">{t('inventoryStock.noStorageHint')}</p>
        </div>
      )}
      <div className="h-4" />
    </div>
  );

  const StickyHeader = ({ isDesktop = false }: { isDesktop?: boolean }) => (
    <div className="bg-white px-4 pt-5 pb-4 sticky top-0 z-10 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors"><ArrowLeft className="w-5 h-5 text-[#374151]" /></button>
          <h1 className="text-[22px] font-semibold text-[#111827] tracking-tight">{t('inventoryStock.title')}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setShowSearch(v => !v)} className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors"><Search className="w-5 h-5 text-[#374151]" /></button>
          <button className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F3F4F6] transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 8V13M12 16V16.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#374151" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      </div>

      {showSearch && (
        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] w-4 h-4" />
          <input autoFocus type="text"
            placeholder={t('inventoryStock.search.placeholder')}
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-blue-400 text-[14px] transition-all" />
        </div>
      )}

      <div className="flex p-1 bg-[#F6F7F6] rounded-xl gap-1">
        {[
          { key: 'stock', label: t('inventoryStock.tabs.stockCount') },
          { key: 'waste', label: t('inventoryStock.tabs.wasteLogging') },
        ].map(tab => (
          <button key={tab.key} onClick={() => handleTabChange(tab.key as 'stock' | 'waste')}
            className={`flex-1 py-2.5 rounded-lg text-[14px] font-semibold transition-all ${activeTab === tab.key ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280]'}`}>
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <>
      {/* MOBILE */}
      <div className="md:hidden min-h-screen bg-white pb-24" style={{ maxWidth: '100vw', overflowX: 'hidden' }}>
        <StickyHeader />
        <ListContent />
        <button onClick={() => navigate('/restaurant/home_screens/AddStockCount')} className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg hover:bg-green-600 transition-colors z-10">
          <Plus className="w-6 h-6 text-white" />
        </button>
        <BottomSheet isOpen={showPreferences} onClose={() => setShowPreferences(false)}
          onEdit={id => { setShowPreferences(false); navigate(`/restaurant/inventory_screens/edit-storage/${id}`); }}
          onExport={id => { setShowPreferences(false); console.log(`Exporting ${id}`); }}
          onDelete={handleDeleteStorage} storageId={selectedStorageId} storageName={selectedStorage?.name} />
      </div>

      {/* DESKTOP */}
      <div className="hidden md:flex" style={{ height: '100vh', overflow: 'hidden', background: '#F8FAFB' }}>
        <div style={{ width: isPanelOpen ? '60%' : '100%', transition: 'width 0.28s cubic-bezier(0.4,0,0.2,1)', display: 'flex', flexDirection: 'column', borderRight: isPanelOpen ? '1.5px solid #E2E8F0' : 'none', background: '#fff', overflow: 'hidden' }}>
          <StickyHeader isDesktop />
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}><ListContent isDesktop /></div>
          <button
            onClick={() => { setPanelView({ type: 'addStock' }); setSelectedStorageId(null); }}
            style={{ position: 'absolute', right: isPanelOpen ? 'calc(40% + 16px)' : 16, bottom: 24, transition: 'right 0.28s cubic-bezier(0.4,0,0.2,1)' }}
            className="w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg hover:bg-green-600 transition-colors z-10">
            <Plus className="w-6 h-6 text-white" />
          </button>
        </div>

        {isPanelOpen && (
          <div style={{ width: '40%', display: 'flex', flexDirection: 'column', background: '#F8FAFB', overflow: 'hidden', animation: 'slideInRight 0.25s ease-out' }}>

            {/* Storage area view */}
            {panelView.type === 'storage' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <StorageAreaCategories
                  embedded
                  embeddedStorageId={panelView.storageId}
                  onClose={closePanel}
                  onAddStock={() => setPanelView({ type: 'addStock', storageId: panelView.storageId })}
                  onStockHistory={() => setPanelView({ type: 'stockHistory', storageId: panelView.storageId })}
                  // ✅ Edit item → open AddStockCount embedded with initialItem
                  onEditItem={(item: InventoryItem) =>
                    setPanelView({ type: 'editItem', item, storageId: panelView.storageId })
                  }
                />
              </div>
            )}

            {/* Add new storage area */}
            {panelView.type === 'addStorage' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <PanelHeader title={t('inventoryStock.panel.newZone')} onClose={closePanel} />
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <AddStorage embedded onSuccess={closePanel} onCancel={closePanel} />
                </div>
              </div>
            )}

            {/* Add stock item */}
            {panelView.type === 'addStock' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <PanelHeader
                  title={t('inventoryStock.panel.addItem')}
                  onClose={closePanel}
                  onBack={panelView.storageId ? () => backToStorage(panelView.storageId) : undefined}
                />
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <AddStockCount
                    embedded
                    embeddedStorageId={panelView.storageId}
                    onSuccess={() => backToStorage(panelView.storageId)}
                    onCancel={() => backToStorage(panelView.storageId)}
                  />
                </div>
              </div>
            )}

            {/* ✅ Edit existing inventory item — embedded with initialItem */}
            {panelView.type === 'editItem' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <PanelHeader
                  title={t('addStockCount.editTitle') || 'Edit Item'}
                  onClose={closePanel}
                  onBack={() => backToStorage(panelView.storageId)}
                />
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <AddStockCount
                    embedded
                    initialItem={panelView.item}
                    embeddedStorageId={panelView.storageId}
                    onSuccess={() => backToStorage(panelView.storageId)}
                    onCancel={() => backToStorage(panelView.storageId)}
                  />
                </div>
              </div>
            )}

            {/* Stock history */}
            {panelView.type === 'stockHistory' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <StockHistory
                  embedded
                  onClose={() => backToStorage(panelView.storageId)}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <BottomSheet isOpen={showPreferences} onClose={() => setShowPreferences(false)}
        onEdit={id => { setShowPreferences(false); navigate(`/restaurant/inventory_screens/edit-storage/${id}`); }}
        onExport={id => { setShowPreferences(false); console.log(`Exporting ${id}`); }}
        onDelete={handleDeleteStorage} storageId={selectedStorageId} storageName={selectedStorage?.name} />

      <style>{`@keyframes slideInRight { from { opacity:0; transform:translateX(24px);} to { opacity:1; transform:translateX(0);} }`}</style>
    </>
  );
}