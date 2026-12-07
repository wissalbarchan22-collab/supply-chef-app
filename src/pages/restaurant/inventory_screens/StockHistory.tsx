import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, Calendar, X, ChevronDown, TrendingUp, TrendingDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InventoryService, StockCount, InventoryItem } from '../../../lib/services/inventory';
import { createLogger } from '../../../lib/utils/logger';
import { format, isToday, isYesterday, parseISO, startOfDay, endOfDay, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { PRODUCT_CATEGORIES_T, UNITS_T } from '../../../lib/utils/constants';

const logger = createLogger('StockHistory');

// ─── Types ────────────────────────────────────────────────────────────────────

interface StockCountWithDetails extends StockCount {
  inventory_items: {
    name: string | null;
    unit: string | null;
    sub_unit?: string | null;
    pieces_per_packet?: number | null;
    bottle_volume_cl?: number | null;
    serve_size_cl?: number | null;
  } | null;
  team_members: { name: string | null } | null;
}

interface StockEntryItem {
  id: string;
  itemId: string;
  name: string;
  unit: string;
  subUnit?: string;
  piecesPerPacket?: number;
  bottleVolumeCl?: number;
  serveSizeCl?: number;
  countedBy: string;
  value: number;
  totalDeltaValue: number;
  deltaQuantity: number;
  deltaServes?: number;
  serveLabel?: string;
}

interface StockEntry {
  id: string;
  date: string;
  timestamp: number;
  items: StockEntryItem[];
  totalDeltaValue: number;
  totalAdded: number;
  totalRemoved: number;
}

interface InventoryItemDetails {
  id: string;
  name: string;
  unit: string;
  value: number;
  category?: string;
  sub_unit?: string;
  pieces_per_packet?: number;
  bottle_volume_cl?: number;
  serve_size_cl?: number;
}

type DateRange = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom';

interface StockHistoryProps {
  embedded?: boolean;
  onClose?: () => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function roundFloat(v: number): number {
  return parseFloat(v.toPrecision(10));
}

function fmtQty(v: number): string {
  const r = roundFloat(Math.abs(v));
  if (r >= 1000)  return r.toFixed(0);
  if (r >= 1)     return parseFloat(r.toPrecision(5)).toString();
  if (r >= 0.001) return parseFloat(r.toPrecision(4)).toString();
  return parseFloat(r.toPrecision(3)).toString();
}

function computeServeDelta(
  deltaStoredUnits: number,
  unit: string,
  subUnit: string | undefined,
  piecesPerPacket: number | undefined,
  bottleVolumeCl: number | undefined,
  serveSizeCl: number | undefined,
): { deltaServes: number; serveLabel: string } | null {
  if (!bottleVolumeCl || !serveSizeCl || serveSizeCl <= 0 || bottleVolumeCl <= 0) return null;
  const servesPerBottle     = bottleVolumeCl / serveSizeCl;
  const isContainer         = !!(subUnit && (piecesPerPacket ?? 0) > 1);
  const servesPerStoredUnit = isContainer ? servesPerBottle * (piecesPerPacket ?? 1) : servesPerBottle;
  return { deltaServes: roundFloat(deltaStoredUnits * servesPerStoredUnit), serveLabel: `${serveSizeCl}cl` };
}

function getDateRangeBounds(range: DateRange, customFrom?: string, customTo?: string): { from: Date; to: Date } | null {
  const now = new Date();
  switch (range) {
    case 'today':     return { from: startOfDay(now),                        to: endOfDay(now) };
    case 'yesterday': return { from: startOfDay(subDays(now, 1)),            to: endOfDay(subDays(now, 1)) };
    case 'week':      return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    case 'month':     return { from: startOfMonth(now),                      to: endOfMonth(now) };
    case 'custom':
      if (customFrom && customTo)
        return { from: startOfDay(new Date(customFrom)), to: endOfDay(new Date(customTo)) };
      return null;
    default: return null;
  }
}

// ─── PortalDropdown ───────────────────────────────────────────────────────────
// Uses position:fixed so it is NEVER clipped by any ancestor's overflow:hidden.
// This is the root cause of dropdowns not showing in embedded mode.
function PortalDropdown({
  anchorRef,
  open,
  children,
}: {
  anchorRef: React.RefObject<HTMLButtonElement>;
  open: boolean;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open || !anchorRef.current) { setPos(null); return; }
    const r    = anchorRef.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - 244));
    setPos({ top: r.bottom + 6, left });
  }, [open, anchorRef]);

  if (!open || !pos) return null;

  return (
    <div
      onMouseDown={e => e.stopPropagation()} // prevent outside-click handler from firing
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        zIndex: 99999,
        background: '#fff',
        border: '1px solid #E5E7EB',
        borderRadius: 12,
        boxShadow: '0 8px 32px rgba(0,0,0,0.16)',
        minWidth: 220,
        maxWidth: Math.min(320, window.innerWidth - 16),
        maxHeight: '60vh',
        overflowY: 'auto',
        padding: 6,
      }}
    >
      {children}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function StockHistory({ embedded = false, onClose }: StockHistoryProps) {
  const navigate           = useNavigate();
  const { t }              = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency }       = useSelectedCurrency();

  const [activeCategory,     setActiveCategory]     = useState('All');
  const [stockHistory,       setStockHistory]       = useState<StockEntry[]>([]);
  const [loading,            setLoading]            = useState(true);
  const [error,              setError]              = useState<string | null>(null);
  const [inventoryItems,     setInventoryItems]     = useState<Record<string, InventoryItemDetails>>({});
  const [dateRange,          setDateRange]          = useState<DateRange>('all');
  const [customFrom,         setCustomFrom]         = useState('');
  const [customTo,           setCustomTo]           = useState('');
  const [showDatePicker,     setShowDatePicker]     = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [deltaFilter,        setDeltaFilter]        = useState<'all' | 'added' | 'removed'>('all');
  const [expandedEntries,    setExpandedEntries]    = useState<Record<string, boolean>>({});

  const dateButtonRef     = useRef<HTMLButtonElement>(null);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);

  // Close dropdowns on outside mousedown
  useEffect(() => {
    if (!showDatePicker && !showCategoryPicker) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!dateButtonRef.current?.contains(t) && !categoryButtonRef.current?.contains(t)) {
        setShowDatePicker(false);
        setShowCategoryPicker(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showDatePicker, showCategoryPicker]);

  // ── Fetch item metadata ───────────────────────────────────────────────────
  useEffect(() => {
    const fetchMeta = async () => {
      if (!activeBusiness) return;
      try {
        const items: InventoryItem[] = await InventoryService.getAllItems(activeBusiness.id);
        const map: Record<string, InventoryItemDetails> = {};
        items.forEach(item => {
          map[item.id] = {
            id: item.id, name: item.name, unit: item.unit,
            value: Number(item.value) || 0, category: item.category,
            sub_unit: item.sub_unit, pieces_per_packet: item.pieces_per_packet,
            bottle_volume_cl: item.bottle_volume_cl ?? undefined,
            serve_size_cl: item.serve_size_cl ?? undefined,
          };
        });
        setInventoryItems(map);
      } catch (err) {
        logger.error('Error fetching item metadata:', err as Error);
        setError(t('stockHistory.errors.loadFailed'));
      }
    };
    fetchMeta();
  }, [activeBusiness, t]);

  // ── Build history ─────────────────────────────────────────────────────────
  const buildHistory = useCallback((
    stockCounts: StockCountWithDetails[],
    itemDetails: Record<string, InventoryItemDetails>,
  ): StockEntry[] => {
    const sorted = [...stockCounts].sort(
      (a, b) => new Date(a.counted_at).getTime() - new Date(b.counted_at).getTime(),
    );
    const lastQty: Record<string, number> = {};
    const groups: Record<string, any>     = {};

    sorted.forEach(count => {
      const prev   = lastQty[count.item_id] ?? 0;
      const newQty = count.quantity || 0;
      const delta  = roundFloat(newQty - prev);
      lastQty[count.item_id] = newQty;
      if (delta === 0) return;

      const countDate   = parseISO(count.counted_at);
      const dayKey      = format(countDate, 'yyyy-MM-dd');
      let   displayDate = format(countDate, 'd MMMM yyyy');
      if (isToday(countDate))          displayDate = t('stockHistory.today');
      else if (isYesterday(countDate)) displayDate = t('stockHistory.yesterday');

      if (!groups[dayKey]) {
        groups[dayKey] = { id: dayKey, date: displayDate, timestamp: countDate.getTime(), items: [], totalDeltaValue: 0, totalAdded: 0, totalRemoved: 0 };
      }

      const meta       = itemDetails[count.item_id];
      const itemName   = count.inventory_items?.name         || meta?.name         || t('stockHistory.unknownItem');
      const itemUnit   = count.inventory_items?.unit         || meta?.unit         || 'unit';
      const subUnit    = count.inventory_items?.sub_unit     || meta?.sub_unit     || undefined;
      const ppp        = count.inventory_items?.pieces_per_packet ?? meta?.pieces_per_packet ?? undefined;
      const volCl      = count.inventory_items?.bottle_volume_cl  ?? meta?.bottle_volume_cl  ?? undefined;
      const serveCl    = count.inventory_items?.serve_size_cl     ?? meta?.serve_size_cl     ?? undefined;
      const itemValue  = meta?.value || 0;
      const deltaValue = roundFloat(delta * itemValue);
      const countedBy  = count.team_members?.name || t('stockHistory.unknownUser');
      const serveInfo  = computeServeDelta(delta, itemUnit, subUnit, ppp, volCl, serveCl);

      groups[dayKey].items.push({
        id: count.id, itemId: count.item_id, name: itemName, unit: itemUnit,
        subUnit, piecesPerPacket: ppp, bottleVolumeCl: volCl, serveSizeCl: serveCl,
        countedBy, value: itemValue, totalDeltaValue: deltaValue, deltaQuantity: delta,
        deltaServes: serveInfo?.deltaServes, serveLabel: serveInfo?.serveLabel,
      });

      groups[dayKey].totalDeltaValue = roundFloat(groups[dayKey].totalDeltaValue + deltaValue);
      if (delta > 0) groups[dayKey].totalAdded   = roundFloat(groups[dayKey].totalAdded   + deltaValue);
      else           groups[dayKey].totalRemoved = roundFloat(groups[dayKey].totalRemoved + deltaValue);
    });

    return Object.values(groups)
      .filter((g: any) => g.items.length > 0)
      .sort((a: any, b: any) => b.timestamp - a.timestamp) as StockEntry[];
  }, [t]);

  // ── Fetch stock counts ────────────────────────────────────────────────────
  useEffect(() => {
    const fetchHistory = async () => {
      if (!activeBusiness || Object.keys(inventoryItems).length === 0) return;
      setLoading(true); setError(null);
      try {
        const bounds = getDateRangeBounds(dateRange, customFrom, customTo);
        const counts = await InventoryService.getStockCountHistory(
          activeBusiness.id, undefined, bounds?.from, bounds?.to,
        ) as StockCountWithDetails[];
        setStockHistory(buildHistory(counts, inventoryItems));
      } catch (err) {
        logger.error('Error fetching stock history:', err as Error);
        setError(t('stockHistory.errors.loadHistoryFailed'));
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [inventoryItems, activeBusiness, t, buildHistory, dateRange, customFrom, customTo]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const dynamicCategories = [
    'All',
    ...new Set(Object.values(inventoryItems).map(i => i.category).filter(Boolean) as string[]),
  ];

  const filteredHistory: StockEntry[] = stockHistory.map(entry => {
    let items = entry.items;
    if (activeCategory !== 'All')  items = items.filter(item => inventoryItems[item.itemId]?.category === activeCategory);
    if (deltaFilter === 'added')   items = items.filter(i => i.deltaQuantity > 0);
    if (deltaFilter === 'removed') items = items.filter(i => i.deltaQuantity < 0);
    if (!items.length) return null;
    return {
      ...entry, items,
      totalDeltaValue: roundFloat(items.reduce((s, i) => s + i.totalDeltaValue, 0)),
      totalAdded:      roundFloat(items.filter(i => i.totalDeltaValue > 0).reduce((s, i) => s + i.totalDeltaValue, 0)),
      totalRemoved:    roundFloat(items.filter(i => i.totalDeltaValue < 0).reduce((s, i) => s + i.totalDeltaValue, 0)),
    };
  }).filter(Boolean) as StockEntry[];

  const getTranslatedUnit     = (u: string) => { const f = UNITS_T.find(x => x.id === u); return f ? t(f.tKey) : u; };
  const getTranslatedCategory = (key: string) => {
    if (key === 'All') return t('stockHistory.allCategories') || 'Tout';
    const c = PRODUCT_CATEGORIES_T.find(c => c.id === key);
    return c ? t(c.tKey) : key;
  };

  const DATE_RANGE_LABELS: Record<DateRange, string> = {
    all:       t('stockHistory.dateRange.all')       || 'Toute période',
    today:     t('stockHistory.dateRange.today')     || "Aujourd'hui",
    yesterday: t('stockHistory.dateRange.yesterday') || 'Hier',
    week:      t('stockHistory.dateRange.week')      || 'Cette semaine',
    month:     t('stockHistory.dateRange.month')     || 'Ce mois',
    custom:    t('stockHistory.dateRange.custom')    || 'Personnalisé',
  };

  const toggleEntry       = (id: string) => setExpandedEntries(prev => ({ ...prev, [id]: !prev[id] }));
  const totalAdded        = roundFloat(filteredHistory.reduce((s, e) => s + e.totalAdded, 0));
  const totalRemoved      = roundFloat(filteredHistory.reduce((s, e) => s + e.totalRemoved, 0));
  const totalNet          = roundFloat(totalAdded + totalRemoved);
  const hasActiveFilter   = dateRange !== 'all' || activeCategory !== 'All' || deltaFilter !== 'all';

  // shared pill style helper
  const pill = (active: boolean, activeColor: string, activeBg: string) => ({
    display: 'flex' as const, alignItems: 'center' as const, gap: 5,
    padding: '6px 12px', borderRadius: 20, cursor: 'pointer', flexShrink: 0,
    border: active ? `1.5px solid ${activeColor}` : '1.5px solid #E5E7EB',
    background: active ? activeBg : '#fff',
    color: active ? activeColor : '#374151',
    fontSize: 13, fontWeight: 500,
  });

  // ── Filter bar ────────────────────────────────────────────────────────────
  const filterBar = (
    <div style={{ padding: '10px 16px 0' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', rowGap: 6 }}>

        {/* Date range */}
        <button
          ref={dateButtonRef}
          onClick={e => { e.stopPropagation(); setShowDatePicker(v => !v); setShowCategoryPicker(false); }}
          style={pill(dateRange !== 'all', '#16a34a', '#F0FDF4')}
        >
          <Calendar size={13} />
          {DATE_RANGE_LABELS[dateRange]}
          <ChevronDown size={12} style={{ transform: showDatePicker ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
        </button>

        {/* Category */}
        <button
          ref={categoryButtonRef}
          onClick={e => { e.stopPropagation(); setShowCategoryPicker(v => !v); setShowDatePicker(false); }}
          style={pill(activeCategory !== 'All', '#1D4ED8', '#EFF6FF')}
        >
          {getTranslatedCategory(activeCategory)}
          <ChevronDown size={12} style={{ transform: showCategoryPicker ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
        </button>

        {/* Ajouté */}
        <button onClick={() => setDeltaFilter(p => p === 'added' ? 'all' : 'added')} style={pill(deltaFilter === 'added', '#16a34a', '#DCFCE7')}>
          <TrendingUp size={13} />
          {t('stockHistory.filter.added') || 'Ajouté'}
        </button>

        {/* Retiré */}
        <button onClick={() => setDeltaFilter(p => p === 'removed' ? 'all' : 'removed')} style={pill(deltaFilter === 'removed', '#EF4444', '#FEF2F2')}>
          <TrendingDown size={13} />
          {t('stockHistory.filter.removed') || 'Retiré'}
        </button>

        {/* Clear */}
        {hasActiveFilter && (
          <button
            onClick={() => { setDateRange('all'); setActiveCategory('All'); setCustomFrom(''); setCustomTo(''); setDeltaFilter('all'); }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 20, border: '1.5px solid #FECACA', background: '#FEF2F2', color: '#EF4444', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}
          >
            <X size={11} /> {t('stockHistory.clearFilters') || 'Effacer'}
          </button>
        )}
      </div>

      {/* ── Portal dropdowns — position:fixed bypasses ALL overflow:hidden ancestors ── */}
      <PortalDropdown anchorRef={dateButtonRef} open={showDatePicker}>
        {(['all', 'today', 'yesterday', 'week', 'month', 'custom'] as DateRange[]).map(r => (
          <button
            key={r}
            onClick={e => { e.stopPropagation(); setDateRange(r); if (r !== 'custom') setShowDatePicker(false); }}
            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: 8, border: 'none', cursor: 'pointer', background: dateRange === r ? '#F0FDF4' : 'none', color: dateRange === r ? '#16a34a' : '#374151', fontSize: 13, fontWeight: dateRange === r ? 600 : 400 }}
          >
            {DATE_RANGE_LABELS[r]}
          </button>
        ))}
        {dateRange === 'custom' && (
          <div style={{ padding: '8px 12px', borderTop: '1px solid #F3F4F6', marginTop: 4 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 500 }}>De</label>
                <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} onClick={e => e.stopPropagation()}
                  style={{ width: '100%', fontSize: 12, border: '1px solid #E5E7EB', borderRadius: 6, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 500 }}>À</label>
                <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} onClick={e => e.stopPropagation()}
                  style={{ width: '100%', fontSize: 12, border: '1px solid #E5E7EB', borderRadius: 6, padding: '4px 6px', marginTop: 2, boxSizing: 'border-box' }} />
              </div>
            </div>
            {customFrom && customTo && (
              <button onClick={e => { e.stopPropagation(); setShowDatePicker(false); }}
                style={{ marginTop: 8, width: '100%', padding: '6px', background: '#22C55E', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                Appliquer
              </button>
            )}
          </div>
        )}
      </PortalDropdown>

      <PortalDropdown anchorRef={categoryButtonRef} open={showCategoryPicker}>
        {dynamicCategories.map(cat => (
          <button
            key={cat}
            onClick={e => { e.stopPropagation(); setActiveCategory(cat); setShowCategoryPicker(false); }}
            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: 8, border: 'none', cursor: 'pointer', background: activeCategory === cat ? '#EFF6FF' : 'none', color: activeCategory === cat ? '#1D4ED8' : '#374151', fontSize: 13, fontWeight: activeCategory === cat ? 600 : 400 }}
          >
            {getTranslatedCategory(cat)}
          </button>
        ))}
      </PortalDropdown>
    </div>
  );

  // ── Summary cards ─────────────────────────────────────────────────────────
  const summaryCards = filteredHistory.length > 0 && (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, padding: '12px 16px 0' }}>
      {[
        { label: t('stockHistory.summary.added')   || 'Ajouté',  value: totalAdded,   color: '#16a34a', bg: '#F0FDF4', icon: <TrendingUp size={13} color="#16a34a" /> },
        { label: t('stockHistory.summary.removed') || 'Retiré',  value: totalRemoved, color: '#EF4444', bg: '#FEF2F2', icon: <TrendingDown size={13} color="#EF4444" /> },
        { label: t('stockHistory.summary.net')     || 'Net',     value: totalNet,     color: totalNet >= 0 ? '#16a34a' : '#EF4444', bg: '#F8FAFC', icon: null },
      ].map(card => (
        <div key={card.label} style={{ background: card.bg, borderRadius: 10, padding: '8px 10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
            {card.icon}
            <span style={{ fontSize: 10, color: '#9CA3AF', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{card.label}</span>
          </div>
          <p style={{ fontSize: 12, fontWeight: 700, color: card.color, margin: 0, wordBreak: 'break-all' }}>
            {card.value > 0 ? '+' : ''}{formatPrice(card.value, currency)}
          </p>
        </div>
      ))}
    </div>
  );

  // ── Entry list ────────────────────────────────────────────────────────────
  const entryList = (
    <div style={{ padding: '12px 16px 80px' }}>
      {loading ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: '#9CA3AF', fontSize: 14 }}>{t('stockHistory.loading')}</div>
      ) : filteredHistory.length === 0 ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: '#9CA3AF', fontSize: 14 }}>{t('stockHistory.noHistory')}</div>
      ) : (
        filteredHistory.map(entry => {
          const isExpanded = expandedEntries[entry.id] !== false;
          return (
            <div key={entry.id} style={{ marginBottom: 12, borderRadius: 14, border: '1px solid #E5E7EB', overflow: 'hidden', background: '#fff' }}>
              <button
                onClick={() => toggleEntry(entry.id)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: '#F8FAFC', border: 'none', cursor: 'pointer', borderBottom: isExpanded ? '1px solid #E5E7EB' : 'none' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>{entry.date}</span>
                  <span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 500 }}>
                    {entry.items.length} {entry.items.length === 1 ? 'article' : 'articles'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {entry.totalAdded > 0 && (
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#16a34a' }}>+{formatPrice(entry.totalAdded, currency)}</span>
                  )}
                  {entry.totalRemoved < 0 && (
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#EF4444' }}>{formatPrice(entry.totalRemoved, currency)}</span>
                  )}
                  <ChevronDown size={14} color="#9CA3AF" style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </div>
              </button>

              {isExpanded && (
                <div>
                  {entry.items.map((item, idx) => {
                    const isPos      = item.deltaQuantity > 0;
                    const translUnit = getTranslatedUnit(item.unit);
                    const qtyStr     = `${isPos ? '+' : ''}${fmtQty(item.deltaQuantity)} ${translUnit}`;
                    const serveLine  = item.deltaServes !== undefined && item.serveLabel
                      ? `${item.deltaServes > 0 ? '+' : ''}${fmtQty(item.deltaServes)} serve (${item.serveLabel})`
                      : null;
                    const subLine    = item.subUnit && (item.piecesPerPacket ?? 0) > 1
                      ? `= ${isPos ? '+' : ''}${fmtQty(roundFloat(item.deltaQuantity * (item.piecesPerPacket ?? 1)))} ${item.subUnit}`
                      : null;

                    return (
                      <div key={item.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, padding: '10px 14px', borderBottom: idx < entry.items.length - 1 ? '1px solid #F3F4F6' : 'none' }}>
                        <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: isPos ? '#DCFCE7' : '#FEF2F2', color: isPos ? '#16a34a' : '#EF4444', flexShrink: 0 }}>
                              {qtyStr}
                            </span>
                            {subLine && <span style={{ fontSize: 10, color: '#9CA3AF', fontWeight: 500, flexShrink: 0 }}>{subLine}</span>}
                          </div>
                          <p style={{ fontSize: 14, color: '#111827', fontWeight: 500, margin: '3px 0 0', wordBreak: 'break-word' }}>{item.name}</p>
                          {serveLine && (
                            <p style={{ fontSize: 11, color: '#3B82F6', fontWeight: 600, margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: 4 }}>
                              🍶 {serveLine}
                            </p>
                          )}
                          <p style={{ fontSize: 11, color: '#9CA3AF', margin: '2px 0 0' }}>
                            {t('stockHistory.countedBy', { name: item.countedBy })}
                          </p>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0, paddingTop: 2 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: item.totalDeltaValue >= 0 ? '#111827' : '#EF4444' }}>
                            {item.totalDeltaValue > 0 ? '+' : ''}{formatPrice(item.totalDeltaValue, currency)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );

  const errorBanner = error && (
    <div style={{ margin: '8px 16px 0', padding: '10px 12px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, color: '#EF4444', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ flex: 1 }}>{error}</span>
      <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}><X size={13} /></button>
    </div>
  );

  // ── EMBEDDED ──────────────────────────────────────────────────────────────
  if (embedded) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 16px', borderBottom: '1.5px solid #F1F5F9', background: '#fff', flexShrink: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>{t('stockHistory.title')}</span>
          {onClose && (
            <button onClick={onClose} style={{ width: 32, height: 32, background: '#F1F5F9', border: 'none', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={14} color="#64748B" />
            </button>
          )}
        </div>
        {/* Scroll container — overflow:hidden on y is fine; portals use position:fixed so they escape it */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {filterBar}
          {errorBanner}
          {summaryCards}
          {entryList}
        </div>
      </div>
    );
  }

  // ── FULL PAGE ─────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: '#fff', display: 'flex', flexDirection: 'column', maxWidth: 680, margin: '0 auto', width: '100%' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
            <ArrowLeft size={22} color="#111827" />
          </button>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: '#111827', margin: 0 }}>{t('stockHistory.title')}</h1>
        </div>
      </header>
      <div style={{ flex: 1 }}>
        {filterBar}
        {errorBanner}
        {summaryCards}
        {entryList}
      </div>
    </div>
  );
}