import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Clock, Search, X, PenSquare, Upload, AlertTriangle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import InventoryItemCard from '../../../components/inventory/InventoryItemCard';
import { InventoryService, InventoryItem } from '../../../lib/services/inventory';
import { supabase } from '../../../lib/supabase';
import { createLogger } from '../../../lib/utils/logger';
import { checkAndProcessInventoryAlertsForItem } from '../../../lib/services/inventoryAlerts';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useAuth } from '../../../lib/context/AuthContext';
import { PRODUCT_CATEGORIES_T } from '../../../lib/utils/constants';
import BulkUploadModal from '../../../components/inventory/BulkUploadModal';
import { StorageAreaRef } from '../../../lib/services/bulkUploadService';

const logger = createLogger('StorageAreaCategories');

const PAGE_WIDTH         = 390;
const HORIZONTAL_PADDING = 16;
const CARD_WIDTH         = PAGE_WIDTH - HORIZONTAL_PADDING * 2;

// ─── Special index for the "All" pill ────────────────────────────────────────
const ALL_INDEX = -1;

interface CategoryGroup {
  name: string;
  items: InventoryItem[];
  totalValue: number;
}

interface ItemDelta {
  amount: number;
  unit: string;
  startTime: number;
}

// ── Delete confirmation state ─────────────────────────────────────────────────
type DeleteStep = 'confirm' | 'force';

interface PendingDelete {
  id: string;
  name: string;
  step: DeleteStep;
}

interface StorageAreaCategoriesProps {
  embedded?: boolean;
  embeddedStorageId?: string;
  onClose?: () => void;
  onAddStock?: () => void;
  onEditItem?: (item: InventoryItem) => void;
  onStockHistory?: () => void;
}

export default function StorageAreaCategories({
  embedded = false,
  embeddedStorageId,
  onClose,
  onAddStock,
  onEditItem,
  onStockHistory,
}: StorageAreaCategoriesProps) {
  const navigate  = useNavigate();
  const { t }     = useTranslation();
  const params    = useParams<{ storageId: string }>();
  const storageId = embeddedStorageId ?? params.storageId;

  const { activeBusiness } = useBusiness();
  const { user }           = useAuth();

  const [categoryGroups,        setCategoryGroups]        = useState<CategoryGroup[]>([]);
  // ALL_INDEX (-1) = show all items; 0+ = show that category
  const [selectedCategoryIndex, setSelectedCategoryIndex] = useState<number>(ALL_INDEX);
  const [loading,               setLoading]               = useState(true);
  const [error,                 setError]                 = useState<string | null>(null);
  const [storageAreaName,       setStorageAreaName]       = useState<string>('');
  const [storageAreas,          setStorageAreas]          = useState<StorageAreaRef[]>([]);
  const [totalStorageItems,     setTotalStorageItems]     = useState(0);
  const [itemDeltas,            setItemDeltas]            = useState<Record<string, ItemDelta | null>>({});
  const [searchOpen,            setSearchOpen]            = useState(false);
  const [searchQuery,           setSearchQuery]           = useState('');
  const [bulkModalOpen,         setBulkModalOpen]         = useState(false);

  // ── Delete confirmation state ─────────────────────────────────────────────
  const [pendingDeleteItem, setPendingDeleteItem] = useState<PendingDelete | null>(null);
  const [deleteLoading,     setDeleteLoading]     = useState(false);

  // ── Persist deltas ────────────────────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem(`itemDeltas_${storageId}`);
    if (saved) {
      try {
        const parsed: Record<string, ItemDelta> = JSON.parse(saved);
        const now = Date.now();
        const active: Record<string, ItemDelta | null> = {};
        for (const id in parsed) {
          const d = parsed[id];
          if (d && now - d.startTime < 24 * 60 * 60 * 1000) active[id] = d;
          else logger.info(`Clearing expired delta for item ${id}`);
        }
        localStorage.setItem(`itemDeltas_${storageId}`, JSON.stringify(active));
        setItemDeltas(active);
      } catch (e) {
        logger.error('Failed to parse item deltas:', e);
        localStorage.removeItem(`itemDeltas_${storageId}`);
      }
    }
  }, [storageId]);

  useEffect(() => {
    localStorage.setItem(`itemDeltas_${storageId}`, JSON.stringify(itemDeltas));
  }, [itemDeltas, storageId]);

  // ── Category helpers ──────────────────────────────────────────────────────
  const toCanonicalId = useCallback((raw: string): string => {
    if (!raw || raw === 'uncategorized') return 'uncategorized';
    const trimmed = raw.trim();
    if (PRODUCT_CATEGORIES_T.find(c => c.id === trimmed)) return trimmed;
    const slug = trimmed.toLowerCase().replace(/[-_\s]/g, '');
    const bySlug = PRODUCT_CATEGORIES_T.find(c => c.id.toLowerCase() === slug);
    if (bySlug) return bySlug.id;
    const byTKey = PRODUCT_CATEGORIES_T.find(c => c.tKey === trimmed);
    if (byTKey) return byTKey.id;
    const lower = trimmed.toLowerCase();
    const byLabel = PRODUCT_CATEGORIES_T.find(c => t(c.tKey).toLowerCase() === lower);
    if (byLabel) return byLabel.id;
    return trimmed;
  }, [t]);

  const resolveCategoryName = useCallback((canonicalId: string): string => {
    if (!canonicalId || canonicalId === 'uncategorized') {
      return t('storageAreaCategories.uncategorized');
    }
    const info = PRODUCT_CATEGORIES_T.find(c => c.id === canonicalId);
    return info ? t(info.tKey) : canonicalId;
  }, [t]);

  // ── Fetch + group ─────────────────────────────────────────────────────────
  const fetchAndGroupItems = useCallback(async (businessId: string, storageAreaId: string) => {
    try {
      const items = await InventoryService.getAllItems(businessId, storageAreaId);
      const groups: Record<string, { items: InventoryItem[]; totalValue: number }> = {};

      items.forEach(item => {
        const categoryKey = toCanonicalId(item.category?.trim() || 'uncategorized');
        if (!groups[categoryKey]) groups[categoryKey] = { items: [], totalValue: 0 };
        groups[categoryKey].items.push(item);
        groups[categoryKey].totalValue += (Number(item.quantity) || 0) * (Number(item.value) || 0);
      });

      const orderMap = new Map(PRODUCT_CATEGORIES_T.map((c, i) => [c.id, i]));

      const arr: (CategoryGroup & { id: string })[] = Object.keys(groups).map(categoryKey => ({
        id:         categoryKey,
        name:       resolveCategoryName(categoryKey),
        items:      groups[categoryKey].items,
        totalValue: groups[categoryKey].totalValue,
      }));

      arr.sort((a, b) => {
        const resolveId = (key: string) => {
          if (PRODUCT_CATEGORIES_T.find(c => c.id === key)) return key;
          const byTKey = PRODUCT_CATEGORIES_T.find(c => c.tKey === key);
          if (byTKey) return byTKey.id;
          return key;
        };
        const ia = orderMap.get(resolveId(a.id));
        const ib = orderMap.get(resolveId(b.id));
        if (ia === undefined && ib === undefined) return a.name.localeCompare(b.name);
        if (ia === undefined) return 1;
        if (ib === undefined) return -1;
        return ia - ib;
      });

      setCategoryGroups(arr.map(({ id, ...rest }) => rest));
      setTotalStorageItems(items.length);
    } catch (err) {
      logger.error('Error fetching inventory data:', err as Error);
      setError(t('storageAreaCategories.errors.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [resolveCategoryName, t, toCanonicalId]);

  // ── Realtime + fetch ──────────────────────────────────────────────────────
  useEffect(() => {
    let isMounted = true;
    let channel: any = null;

    const fetchData = async () => {
      if (!storageId || !activeBusiness) return;
      try {
        setLoading(true);
        setError(null);

        const areas = await InventoryService.getStorageAreas(activeBusiness.id);
        setStorageAreas(areas.map(a => ({ id: a.id, name: a.name })));

        const area = areas.find(a => a.id === storageId);
        setStorageAreaName(area ? area.name : `${storageId.substring(0, 8)}…`);

        await fetchAndGroupItems(activeBusiness.id, storageId);

        channel = supabase
          .channel('inventory_items_storage')
          .on('postgres_changes',
            { event: '*', schema: 'public', table: 'inventory_items', filter: `business_id=eq.${activeBusiness.id}` },
            () => { if (isMounted && storageId) fetchAndGroupItems(activeBusiness.id, storageId!); }
          )
          .subscribe();
      } catch (err) {
        logger.error('Error in fetchData:', err as Error);
        setError(t('storageAreaCategories.errors.loadFailed'));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();
    return () => { isMounted = false; if (channel) supabase.removeChannel(channel); };
  }, [storageId, activeBusiness, t, fetchAndGroupItems]);

  useEffect(() => {
    if (categoryGroups.length === 0) return;
    if (storageId && activeBusiness) {
      fetchAndGroupItems(activeBusiness.id, storageId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getCategoryStatus = (items: InventoryItem[]) => {
    if (items.some(i => { const q = i.quantity ?? 0; const p = i.par_level ?? 10; return p > 0 && (q / p) * 100 <= 20; })) return 'low';
    if (items.some(i => { const q = i.quantity ?? 0; const p = i.par_level ?? 10; return p > 0 && (q / p) * 100 <= 60; })) return 'medium';
    return 'high';
  };

  const statusDotColor = (status: string) =>
    status === 'low' ? '#ef4444' : status === 'medium' ? '#eab308' : '#22C55E';

  // ── Remove item from local state (shared) ─────────────────────────────────
  const removeItemFromState = (id: string) => {
    setCategoryGroups(prev => prev.map(g => ({ ...g, items: g.items.filter(i => i.id !== id) })));
    setItemDeltas(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  // ── Handlers ─────────────────────────────────────────────────────────────

  // Step 1: tap trash → open confirm popup
  const handleDeleteItem = (itemId: string) => {
    const item = categoryGroups.flatMap(g => g.items).find(i => i.id === itemId);
    if (item) setPendingDeleteItem({ id: itemId, name: item.name, step: 'confirm' });
  };

  // Step 2a: attempt normal delete
  const confirmDelete = async () => {
    if (!pendingDeleteItem) return;
    const { id } = pendingDeleteItem;
    setDeleteLoading(true);
    try {
      await InventoryService.deleteItem(id);
      removeItemFromState(id);
      setPendingDeleteItem(null);
    } catch (err: any) {
      // Item has linked stock counts or waste logs → escalate to force step
      if (err?.message?.includes('existing stock counts or waste logs')) {
        setPendingDeleteItem(prev => prev ? { ...prev, step: 'force' } : null);
      } else {
        setPendingDeleteItem(null);
        setError(t('storageAreaCategories.errors.deleteFailed'));
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  // Step 2b: force delete — erase linked records first, then delete item
  const forceDelete = async () => {
    if (!pendingDeleteItem) return;
    const { id } = pendingDeleteItem;
    setDeleteLoading(true);
    try {
      await Promise.all([
        supabase.from('stock_counts').delete().eq('item_id', id),
        supabase.from('waste_logs').delete().eq('item_id', id),
      ]);
      await InventoryService.deleteItem(id);
      removeItemFromState(id);
      setPendingDeleteItem(null);
    } catch (err) {
      logger.error('Force delete failed:', err as Error);
      setPendingDeleteItem(null);
      setError(t('storageAreaCategories.errors.deleteFailed'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleQuantityChange = useCallback(async (itemId: string, changeAmount: number) => {
    if (!activeBusiness || !storageId || !user) {
      setError(t('storageAreaCategories.errors.updateFailedNoBusiness'));
      return;
    }
    const catIdx = categoryGroups.findIndex(g => g.items.some(i => i.id === itemId));
    if (catIdx === -1) return;
    const currentItem = categoryGroups[catIdx].items.find(i => i.id === itemId);
    if (!currentItem) return;
    if (!Number.isFinite(changeAmount)) return;

    setItemDeltas(prev => {
      const cur = prev[itemId];
      const now = Date.now();
      if (changeAmount === 0) return prev;
      let next: ItemDelta;
      if (cur && now - cur.startTime < 86400000) {
        next = { ...cur, amount: cur.amount + changeAmount };
      } else {
        next = { amount: changeAmount, unit: currentItem.unit || '', startTime: now };
      }
      const state = { ...prev };
      if (next.amount === 0) delete state[itemId];
      else state[itemId] = next;
      return state;
    });

    setCategoryGroups(prev => prev.map(g => ({
      ...g,
      items: g.items.map(i =>
        i.id === itemId
          ? { ...i, quantity: Math.max(0, (Number(i.quantity) || 0) + changeAmount) }
          : i
      ),
    })));

    setError(null);
  }, [categoryGroups, storageId, user, activeBusiness, t]);

  const handleEditItem = useCallback((item: InventoryItem) => {
    if (embedded && onEditItem) {
      onEditItem(item);
    } else {
      navigate('/restaurant/home_screens/AddStockCount', { state: { editItem: item } });
    }
  }, [embedded, onEditItem, navigate]);

  const handleSubmitStockCounts = async () => {
    if (!user || !activeBusiness || !storageId) {
      setError(t('storageAreaCategories.errors.submitFailedNotAuthenticated'));
      return;
    }
    setLoading(true);
    setError(null);

    const { data: teamMember, error: tmErr } = await supabase
      .from('team_members')
      .select('id')
      .eq('user_id', user.id)
      .eq('business_id', activeBusiness.id)
      .eq('status', 'accepted')
      .limit(1)
      .single();

    if (tmErr || !teamMember) {
      setError(t('storageAreaCategories.errors.notActiveMember'));
      setLoading(false);
      return;
    }

    for (const itemId of Object.keys(itemDeltas).filter(id => itemDeltas[id] !== null)) {
      const delta = itemDeltas[itemId];
      if (!delta) continue;
      const itemInState = categoryGroups.flatMap(g => g.items).find(i => i.id === itemId);
      if (!itemInState) continue;
      try {
        await InventoryService.recordStockCount(activeBusiness.id, itemId, Number(itemInState.quantity) || 0, storageId, teamMember.id);
        await checkAndProcessInventoryAlertsForItem(itemId);
        setItemDeltas(prev => { const n = { ...prev }; delete n[itemId]; return n; });
      } catch (err) {
        logger.error(`Failed to submit for item ${itemId}:`, err as Error);
        setError(t('storageAreaCategories.errors.submitFailedForItem', { name: itemInState.name }));
      }
    }
    setLoading(false);
  };

  const handleAddManually = () => {
    if (embedded && onAddStock) onAddStock();
    else navigate('/restaurant/home_screens/AddStockCount', { state: { storageAreaId: storageId } });
  };

  const handleBulkUpload = () => setBulkModalOpen(true);

  // ── Derived ───────────────────────────────────────────────────────────────
  const allStorageItems = categoryGroups.flatMap(g => g.items);

  const activeItems: InventoryItem[] =
    selectedCategoryIndex === ALL_INDEX
      ? allStorageItems
      : (categoryGroups[selectedCategoryIndex]?.items || []);

  const inventoryItems: InventoryItem[] = searchQuery.trim()
    ? activeItems.filter(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : activeItems;

  const hasPendingDeltas = Object.values(itemDeltas).some(d => d !== null);

  // ── Styles ────────────────────────────────────────────────────────────────
  const iconBtnStyle: React.CSSProperties = {
    width: 32, height: 32, borderRadius: '50%', border: 'none',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#F4F6F8', color: '#555', flexShrink: 0,
  };

  // ── Search bar ────────────────────────────────────────────────────────────
  const searchBar = (
    <div style={{
      overflow: 'hidden', transition: 'max-height 0.3s, opacity 0.3s',
      maxHeight: searchOpen ? '56px' : '0px', opacity: searchOpen ? 1 : 0,
      background: '#fff', borderBottom: searchOpen ? '1px solid #e5e7eb' : 'none', width: '100%',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px' }}>
        <Search style={{ width: 14, height: 14, color: '#aaa', flexShrink: 0 }} />
        <input
          type="text" autoFocus={searchOpen}
          value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
          placeholder={t('storageAreaCategories.searchPlaceholder') || 'Search products…'}
          style={{ flex: 1, fontSize: 13, color: '#1a1a2e', background: 'transparent', border: 'none', outline: 'none' }}
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex', alignItems: 'center' }}>
            <X style={{ width: 14, height: 14 }} />
          </button>
        )}
      </div>
    </div>
  );

  const errorBanner = error && (
    <div style={{
      margin: '12px 16px 0', padding: '10px 12px',
      color: '#ef4444', background: '#fef2f2', border: '1px solid #fecaca',
      borderRadius: 10, fontSize: 13, display: 'flex', alignItems: 'flex-start', gap: 8,
    }}>
      <span style={{ flex: 1 }}>{error}</span>
      <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
        <X style={{ width: 13, height: 13 }} />
      </button>
    </div>
  );

  const bulkModal = bulkModalOpen && activeBusiness && storageId && (
    <BulkUploadModal
      storageAreaId={storageId}
      storageAreaName={storageAreaName}
      storageAreas={storageAreas}
      existingItems={allStorageItems}
      onClose={() => setBulkModalOpen(false)}
      onComplete={(_summary) => { setBulkModalOpen(false); }}
    />
  );

  // ── Delete confirmation modal (2-step) ────────────────────────────────────
  const deleteConfirmModal = pendingDeleteItem && (
    <div
      onClick={() => { if (!deleteLoading) setPendingDeleteItem(null); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.35)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: '16px 16px 0 0',
          padding: '20px 20px 36px', width: '100%',
          maxWidth: PAGE_WIDTH, boxSizing: 'border-box',
        }}
      >
        {/* Drag handle */}
        <div style={{ width: 36, height: 4, borderRadius: 2, background: '#E5E7EB', margin: '0 auto 18px' }} />

        {pendingDeleteItem.step === 'confirm' ? (
          // ── Step 1: normal confirm ──────────────────────────────────────
          <>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: '0 0 6px', textAlign: 'center' }}>
              Delete item?
            </p>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 22px', textAlign: 'center', lineHeight: 1.5 }}>
              <span style={{ fontWeight: 600, color: '#1a1a2e' }}>{pendingDeleteItem.name}</span>
              {' '}will be permanently removed.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setPendingDeleteItem(null)}
                disabled={deleteLoading}
                style={{ flex: 1, height: 44, borderRadius: 12, border: '1.5px solid #E5E7EB', background: '#fff', fontSize: 14, fontWeight: 600, color: '#374151', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteLoading}
                style={{ flex: 1, height: 44, borderRadius: 12, border: 'none', background: '#ef4444', fontSize: 14, fontWeight: 600, color: '#fff', cursor: deleteLoading ? 'not-allowed' : 'pointer', opacity: deleteLoading ? 0.6 : 1 }}
              >
                {deleteLoading ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </>
        ) : (
          // ── Step 2: force confirm — item has linked history ─────────────
          <>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AlertTriangle style={{ width: 22, height: 22, color: '#D97706' }} />
              </div>
            </div>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px', textAlign: 'center' }}>
              This item has history
            </p>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 6px', textAlign: 'center', lineHeight: 1.5 }}>
              <span style={{ fontWeight: 600, color: '#1a1a2e' }}>{pendingDeleteItem.name}</span>
              {' '}has linked stock counts or waste logs.
            </p>
            <p style={{ fontSize: 12, color: '#EF4444', margin: '0 0 22px', textAlign: 'center', lineHeight: 1.5 }}>
              Force deleting will permanently erase all its history.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setPendingDeleteItem(null)}
                disabled={deleteLoading}
                style={{ flex: 1, height: 44, borderRadius: 12, border: '1.5px solid #E5E7EB', background: '#fff', fontSize: 14, fontWeight: 600, color: '#374151', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={forceDelete}
                disabled={deleteLoading}
                style={{ flex: 1, height: 44, borderRadius: 12, border: 'none', background: '#ef4444', fontSize: 14, fontWeight: 600, color: '#fff', cursor: deleteLoading ? 'not-allowed' : 'pointer', opacity: deleteLoading ? 0.6 : 1 }}
              >
                {deleteLoading ? 'Deleting…' : 'Force Delete'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  // ── Category pill renderer ────────────────────────────────────────────────
  const categoryPill = (group: CategoryGroup | null, index: number, isMobile: boolean) => {
    const isAll    = index === ALL_INDEX;
    const isActive = selectedCategoryIndex === index;
    const items    = isAll ? allStorageItems : (group?.items || []);
    const label    = isAll ? (t('storageAreaCategories.allFilter') || 'All') : group!.name;
    const count    = items.length;
    const status   = isAll ? getCategoryStatus(allStorageItems) : getCategoryStatus(items);

    return (
      <button
        key={isAll ? '__all__' : label}
        onClick={() => setSelectedCategoryIndex(index)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: isMobile ? '6px 12px' : '7px 14px',
          borderRadius: 10,
          border: isActive ? '1.5px solid #22C55E' : '1.5px solid #e5e7eb',
          fontSize: isMobile ? 12 : 13, fontWeight: 500, whiteSpace: 'nowrap',
          background: isActive ? '#22C55E' : '#fff',
          color: isActive ? '#fff' : '#1a1a2e',
          cursor: 'pointer', flexShrink: 0,
        }}
      >
        <span>{label}</span>
        <span style={{
          fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, lineHeight: 1.6,
          background: isActive ? 'rgba(255,255,255,0.25)' : '#F3F4F6',
          color: isActive ? '#fff' : '#6B7280', flexShrink: 0,
        }}>
          {count}
        </span>
        <span style={{
          width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
          background: isActive ? 'rgba(255,255,255,0.6)' : statusDotColor(status),
        }} />
      </button>
    );
  };

  // ── Item list (shared between desktop and mobile) ─────────────────────────
  const itemList = (
    inventoryItems.length === 0 ? (
      <div style={{ textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
        {searchQuery
          ? t('storageAreaCategories.noSearchResults') || `No products found for "${searchQuery}"`
          : t('storageAreaCategories.noItemsInCategory')}
      </div>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
        {inventoryItems.map((item: InventoryItem) => (
          <InventoryItemCard
            key={item.id}
            item={{ ...item, quantity: Number(item.quantity) || 0, value: Number(item.value) || 0 }}
            onDelete={() => handleDeleteItem(item.id)}
            onQuantityChange={(cardItemId, changeAmount) => handleQuantityChange(cardItemId, changeAmount)}
            onEdit={handleEditItem}
            delta={itemDeltas[item.id]}
            mobile={!embedded}
          />
        ))}
      </div>
    )
  );

  // ── Pills row (shared) ────────────────────────────────────────────────────
  const pillsRow = (isMobile: boolean) => (
    <div style={{
      display: 'flex', gap: 6, overflowX: 'auto',
      margin: `0 -${HORIZONTAL_PADDING}px`,
      padding: `0 ${HORIZONTAL_PADDING}px 8px`,
      scrollbarWidth: 'none', marginBottom: 10,
    }}>
      {/* "All" pill always first */}
      {categoryPill(null, ALL_INDEX, isMobile)}
      {/* Category pills */}
      {categoryGroups.map((group, index) => categoryPill(group, index, isMobile))}
    </div>
  );

  // ── Submit button (shared) ────────────────────────────────────────────────
  const submitBtn = hasPendingDeltas && (
    <div style={{ marginTop: 16, width: `${CARD_WIDTH}px`, maxWidth: '100%' }}>
      <button
        onClick={handleSubmitStockCounts}
        disabled={loading}
        style={{ width: '100%', height: 44, background: '#22C55E', color: '#fff', fontSize: 14, fontWeight: 600, border: 'none', borderRadius: 12, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
      >
        {loading ? t('storageAreaCategories.submitting') : t('storageAreaCategories.submitCounts')}
      </button>
    </div>
  );

  // ── Action buttons ────────────────────────────────────────────────────────
  const actionButtons = (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14, width: `${CARD_WIDTH}px`, maxWidth: '100%' }}>
      <button
        onClick={handleAddManually}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 14, padding: '14px 8px', fontSize: 12, fontWeight: 600, color: '#fff', background: '#4f6ef7', border: 'none', cursor: 'pointer' }}
      >
        <PenSquare size={16} strokeWidth={2} />
        Add Manually
      </button>
      <button
        onClick={handleBulkUpload}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 14, padding: '14px 8px', fontSize: 12, fontWeight: 600, color: '#fff', background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)', border: 'none', cursor: 'pointer' }}
      >
        <Upload size={16} strokeWidth={2} />
        Bulk Upload
      </button>
    </div>
  );

  // ── Inner content ─────────────────────────────────────────────────────────
  const innerContent = (
    <>
      {searchBar}
      {errorBanner}

      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', width: '100%' }}>
        <div style={{ padding: `14px ${HORIZONTAL_PADDING}px`, paddingBottom: 100, width: '100%', boxSizing: 'border-box' }}>

          {actionButtons}

          {loading ? (
            <div style={{ textAlign: 'center', color: '#6b7280', padding: '48px 0' }}>
              {t('storageAreaCategories.loading')}
            </div>
          ) : categoryGroups.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#6b7280', padding: '48px 0' }}>
              {t('storageAreaCategories.noItemsInStorage')}
            </div>
          ) : (
            <>
              {pillsRow(!embedded)}
              {itemList}
              {submitBtn}
            </>
          )}
        </div>
      </div>

      {bulkModal}
      {deleteConfirmModal}
    </>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // EMBEDDED MODE
  // ═══════════════════════════════════════════════════════════════════════════
  if (embedded) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: '#fff', position: 'relative', width: '100%', boxSizing: 'border-box' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 20px', borderBottom: '1.5px solid #F1F5F9',
          background: '#fff', flexShrink: 0, position: 'sticky', top: 0, zIndex: 10,
        }}>
          <h1 style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {storageAreaName || t('storageAreaCategories.storageArea')}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              onClick={() => { setSearchOpen(o => !o); setSearchQuery(''); }}
              style={{ ...iconBtnStyle, background: searchOpen ? '#22C55E' : '#F4F6F8', color: searchOpen ? '#fff' : '#555' }}
            >
              {searchOpen ? <X size={14} /> : <Search size={14} />}
            </button>
            <button
              onClick={() => { if (embedded && onStockHistory) onStockHistory(); else navigate('/restaurant/inventory_screens/stock-history'); }}
              style={iconBtnStyle}
            >
              <Clock size={14} />
            </button>
            {onClose && (
              <button onClick={onClose} style={{ ...iconBtnStyle, borderRadius: 8, background: '#F1F5F9' }}>
                <X size={13} color="#64748B" />
              </button>
            )}
          </div>
        </div>

        {innerContent}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FULL-PAGE MODE
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: `${PAGE_WIDTH}px`, margin: '0 auto', boxSizing: 'border-box' }}>
      <nav style={{
        position: 'sticky', top: 0, zIndex: 10, background: '#fff',
        boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: `0 ${HORIZONTAL_PADDING}px`, height: 52, flexShrink: 0,
        width: '100%', boxSizing: 'border-box',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button onClick={() => navigate(-1)} aria-label="Back" style={{ ...iconBtnStyle, borderRadius: '50%' }}>
            <ArrowLeft style={{ width: 16, height: 16 }} />
          </button>
          <h1 style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {storageAreaName || t('storageAreaCategories.storageArea')}
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button onClick={() => navigate('/restaurant/inventory_screens/stock-history')} aria-label="History" style={iconBtnStyle}>
            <Clock style={{ width: 16, height: 16 }} />
          </button>
          <button
            onClick={() => { setSearchOpen(o => !o); setSearchQuery(''); }}
            aria-label="Search"
            style={{ ...iconBtnStyle, background: searchOpen ? '#22C55E' : '#F4F6F8', color: searchOpen ? '#fff' : '#555' }}
          >
            {searchOpen ? <X style={{ width: 16, height: 16 }} /> : <Search style={{ width: 16, height: 16 }} />}
          </button>
        </div>
      </nav>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%' }}>
        {innerContent}
      </main>
    </div>
  );
}