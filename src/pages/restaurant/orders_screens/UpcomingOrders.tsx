import { useState, useEffect } from 'react';
import { Search, Filter, Calendar, RefreshCw, Truck, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FilterModal from '../../../components/orders/FilterModal';
import OrderDetailsPage from './OrderDetails';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { OrderService } from '../../../lib/services/orders';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { OrderStatus } from '../../../enums';
import { Order } from '../../../types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FormattedOrder extends Order {
  deliveryDateRaw: string;
  deliveryDateLabel: string;
  isToday: boolean;
  isExternal: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const UPCOMING_STATUSES = [
  'pending', 'confirmed', 'processing', 'shipped',
  'partial_delivery', 'partial_pending', 'partial_review',
  'edit_pending',
];

const PAST_STATUSES = ['delivered', 'paid', 'cancelled', 'canceled', 'invoiced'];

const ALERT_STATUSES = ['partial_delivery', 'partial_pending', 'partial_review'];

// ─── Filter group map ─────────────────────────────────────────────────────────
// Maps each pill's "s" value to ALL the raw status strings it should match.
// This is the single source of truth for filter logic.

const UPCOMING_FILTER_GROUPS: Record<string, string[]> = {
  all:              UPCOMING_STATUSES,
  pending:          ['pending'],
  confirmed:        ['confirmed'],
  processing:       ['processing'],
  shipped:          ['shipped'],
  // "Partiel" pill must match all three partial variants
  partial_delivery: ['partial_delivery', 'partial_pending', 'partial_review'],
  // Edit requested by restaurant, waiting supplier approval
  edit_pending:     ['edit_pending'],
};

const PAST_FILTER_GROUPS: Record<string, string[]> = {
  all:       PAST_STATUSES,
  // "Livré" also shows invoiced orders (invoice is issued after delivery)
  delivered: ['delivered', 'invoiced'],
  invoiced:  ['invoiced'],
  paid:      ['paid'],
  // "Annulé" pill must match both spellings
  cancelled: ['cancelled', 'canceled'],
};

const UPCOMING_PILLS = [
  { s: 'all',              l: 'Tous' },
  { s: 'pending',          l: 'En attente' },
  { s: 'confirmed',        l: 'Confirmé' },
  { s: 'processing',       l: 'En traitement' },
  { s: 'shipped',          l: 'En livraison' },
  { s: 'partial_delivery', l: 'Partiel' },
  { s: 'edit_pending',     l: 'Modif. en attente' },
] as const;

const PAST_PILLS = [
  { s: 'all',       l: 'Tous' },
  { s: 'delivered', l: 'Livré' },
  { s: 'invoiced',  l: 'Facturé' },
  { s: 'paid',      l: 'Payé' },
  { s: 'cancelled', l: 'Annulé' },
] as const;

// ─── Status label map (fallback when i18n keys are missing) ───────────────────

const STATUS_LABELS: Record<string, string> = {
  pending:          'En attente',
  confirmed:        'Confirmé',
  processing:       'En traitement',
  shipped:          'En livraison',
  partial_delivery: 'Partiel',
  partial_pending:  'Partiel',
  partial_review:   'Partiel',
  delivered:        'Livré',
  invoiced:         'Facturé',
  paid:             'Payé',
  cancelled:        'Annulé',
  canceled:         'Annulé',
  edit_pending:     'Modif. en attente',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns the translated status label, falling back to the French hardcoded
 * map so the UI never displays raw i18n keys.
 */
function getStatusLabel(status: string, t: Function): string {
  const key = (status ?? '').toLowerCase();
  const fallback = STATUS_LABELS[key] ?? key;
  const translated = t(`upcomingOrders.status.${key}`, fallback);
  if (translated === `upcomingOrders.status.${key}`) return fallback;
  return translated;
}

/**
 * Core filter predicate — checks if an order's status belongs to the
 * currently selected pill group.
 */
function statusMatchesPill(orderStatus: string, activeStatus: string, upcoming: boolean): boolean {
  const s = (orderStatus ?? '').toLowerCase();
  const groups = upcoming ? UPCOMING_FILTER_GROUPS : PAST_FILTER_GROUPS;
  const allowed = groups[activeStatus] ?? [];
  return allowed.includes(s);
}

function getStatusColor(status: OrderStatus): string {
  switch ((status ?? '').toLowerCase()) {
    case 'pending':          return 'bg-[#FEF9C3] text-[#854D0E]';
    case 'confirmed':        return 'bg-[#DCFCE7] text-[#166534]';
    case 'processing':       return 'bg-blue-100 text-blue-800';
    case 'shipped':          return 'bg-indigo-100 text-indigo-800';
    case 'partial_delivery':
    case 'partial_pending':
    case 'partial_review':   return 'bg-orange-100 text-orange-800';
    case 'delivered':        return 'bg-green-200 text-green-800';
    case 'invoiced':         return 'bg-purple-100 text-purple-800';
    case 'paid':             return 'bg-emerald-200 text-emerald-800';
    case 'canceled':
    case 'cancelled':        return 'bg-[#FEE2E2] text-[#991B1B]';
    case 'edit_pending':     return 'bg-yellow-100 text-yellow-800';
    default:                 return 'bg-gray-100 text-gray-800';
  }
}

function getStatusStyle(status: string): React.CSSProperties {
  switch ((status ?? '').toLowerCase()) {
    case 'pending':          return { background: '#FEF9C3', color: '#854D0E',  border: '1px solid #FDE68A' };
    case 'confirmed':        return { background: '#DCFCE7', color: '#166534',  border: '1px solid #86EFAC' };
    case 'processing':       return { background: '#DBEAFE', color: '#1E40AF',  border: '1px solid #93C5FD' };
    case 'shipped':          return { background: '#E0E7FF', color: '#3730A3',  border: '1px solid #A5B4FC' };
    case 'partial_delivery':
    case 'partial_pending':
    case 'partial_review':   return { background: '#FFEDD5', color: '#9A3412',  border: '1px solid #FDBA74' };
    case 'delivered':        return { background: '#BBF7D0', color: '#14532D',  border: '1px solid #6EE7B7' };
    case 'invoiced':         return { background: '#EDE9FE', color: '#7C3AED',  border: '1px solid #C4B5FD' };
    case 'paid':             return { background: '#A7F3D0', color: '#065F46',  border: '1px solid #6EE7B7' };
    case 'canceled':
    case 'cancelled':        return { background: '#FEE2E2', color: '#991B1B',  border: '1px solid #FCA5A5' };
    case 'edit_pending':     return { background: '#FEF9C3', color: '#854D0E',  border: '1px solid #FDE047' };
    default:                 return { background: '#F3F4F6', color: '#374151',  border: '1px solid #E5E7EB' };
  }
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getAvatarBg(name: string): string {
  const colors = ['#166534','#1E40AF','#9A3412','#065F46','#3730A3','#854D0E','#6B21A8'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function groupByDate(orders: FormattedOrder[]): Map<string, FormattedOrder[]> {
  const map = new Map<string, FormattedOrder[]>();
  const sorted = [...orders].sort(
    (a, b) => new Date(b.deliveryDateRaw).getTime() - new Date(a.deliveryDateRaw).getTime(),
  );
  for (const o of sorted) {
    const key = o.deliveryDateLabel;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(o);
  }
  return map;
}

function formatDeliveryDate(raw: string): { label: string; isToday: boolean } {
  const date = new Date(raw), today = new Date(), tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (isSameDay(date, today))    return { label: "Aujourd'hui", isToday: true };
  if (isSameDay(date, tomorrow)) return { label: 'Demain',      isToday: false };
  return {
    label: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    isToday: false,
  };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function OrderCard({ order, isPast, isSelected, onCardClick, onReorder }: {
  order: FormattedOrder; isPast: boolean; isSelected?: boolean;
  onCardClick: () => void; onReorder: (e: React.MouseEvent) => void;
}) {
  const { t } = useTranslation();
  const { currency } = useSelectedCurrency();
  const isAlert = ALERT_STATUSES.includes((order.status ?? '').toLowerCase());

  return (
    <div
      onClick={onCardClick}
      className={[
        'rounded-2xl p-3.5 cursor-pointer transition-all duration-200 space-y-2.5',
        isAlert
          ? 'bg-orange-50 border-l-4 border-orange-400'
          : order.isExternal
            ? isSelected ? 'bg-green-50 border-l-4 border-green-500' : 'bg-[#F0FDF4] border-l-4 border-[#25D366]'
            : isSelected ? 'bg-[#DCFCE7] border-l-4 border-green-500' : 'bg-[#F6F7F6]',
        'hover:shadow-md hover:-translate-y-px max-w-full overflow-hidden',
      ].join(' ')}
    >
      <div className="flex items-start gap-3 min-w-0">
        <img
          src={order.supplier.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(order.supplier.name)}&background=random`}
          alt={order.supplier.name}
          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
        />
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-[#6B7280] truncate">{order.orderNumber}</p>
            {order.isExternal && (
              <span className="text-[10px] font-bold text-[#25D366] bg-[#F0FDF4] border border-[#86EFAC] rounded-full px-1.5 py-0.5 flex-shrink-0">WA</span>
            )}
          </div>
          <h3 className="text-[15px] font-medium text-[#111827] leading-snug truncate">{order.supplier.name}</h3>
          <div className="flex items-center gap-1 mt-0.5 text-xs text-[#6B7280] overflow-hidden">
            <Calendar className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{order.deliveryDateLabel}</span>
            <span className="flex-shrink-0">·</span>
            <span className="flex-shrink-0">{order.time}</span>
          </div>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${getStatusColor(order.status)}`}>
          {getStatusLabel(order.status as string, t)}
        </span>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
        {isAlert ? (
          <>
            <span className="text-xs font-semibold text-orange-800 animate-pulse truncate mr-2">
              {t('upcomingOrders.actions.review', 'Révision requise')}
            </span>
            <span className="text-[15px] font-medium text-orange-800 flex-shrink-0">
              {formatPrice(order.total, currency)}
            </span>
          </>
        ) : (
          <>
            <span className="text-xs text-[#6B7280] truncate mr-2">
              {t('upcomingOrders.itemCount', { count: order.itemCount })}
            </span>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[15px] font-medium text-[#111827]">{formatPrice(order.total, currency)}</span>
              {isPast && (
                <button
                  onClick={onReorder}
                  className="flex items-center gap-1 bg-[#DCFCE7] text-[#166534] hover:bg-green-200 active:scale-95 text-xs font-semibold px-3 py-1.5 rounded-full transition-all"
                >
                  <RefreshCw className="w-3 h-3" />
                  {t('upcomingOrders.actions.reorder', 'Recom.')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function OrderTableGroup({
  dateLabel, dateOrders, isPast, selectedOrderId, onRowClick, onReorder,
}: {
  dateLabel: string; dateOrders: FormattedOrder[]; isPast: boolean;
  selectedOrderId?: string | null; onRowClick: (id: string) => void;
  onReorder: (e: React.MouseEvent, id: string) => void;
}) {
  const { t } = useTranslation();
  const { currency } = useSelectedCurrency();
  const [expanded, setExpanded] = useState(true);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);
  const isToday = dateOrders[0]?.isToday ?? false;

  return (
    <div style={{ marginBottom: 24 }}>
      <button
        onClick={() => setExpanded(v => !v)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px 10px', width: '100%', textAlign: 'left' }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: isToday ? '#16a34a' : '#6B7280' }}>
          {dateLabel}
        </span>
        <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: isToday ? '#DCFCE7' : '#F1F5F9', color: isToday ? '#166534' : '#94A3B8' }}>
          {dateOrders.length}
        </span>
        <ChevronDown size={14} color="#94A3B8" style={{ marginLeft: 'auto', transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s' }} />
      </button>

      {expanded && (
        <div style={{ borderRadius: 14, overflow: 'hidden', border: '1.5px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', background: '#fff' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#F8FAFB', borderBottom: '1.5px solid #E2E8F0' }}>
                {['N° Commande', 'Fournisseur', 'Date livraison', 'Heure', 'Articles', 'Total', 'Statut', ''].map((h, i) => (
                  <th key={h + i} style={{ padding: '11px 16px', textAlign: i >= 4 && i < 7 ? 'center' : 'left', fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#94A3B8', whiteSpace: 'nowrap' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dateOrders.map((order, idx) => {
                const isAlert    = ALERT_STATUSES.includes((order.status ?? '').toLowerCase());
                const isHovered  = hoveredRow === order.id;
                const isSelected = selectedOrderId === order.id;
                const statusStyle = getStatusStyle(order.status as string);

                return (
                  <tr
                    key={order.id}
                    onClick={() => onRowClick(order.id)}
                    onMouseEnter={() => setHoveredRow(order.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                    style={{
                      borderBottom: idx < dateOrders.length - 1 ? '1px solid #F1F5F9' : 'none',
                      background: isSelected ? '#F0FDF4' : isAlert ? (isHovered ? '#FFF7ED' : '#FFFBF5') : isHovered ? '#F8FAFB' : '#fff',
                      transition: 'background 0.12s', cursor: 'pointer',
                      borderLeft: isSelected ? '3px solid #16a34a' : order.isExternal ? '3px solid #25D366' : isAlert ? '3px solid #FB923C' : '3px solid transparent',
                    }}
                  >
                    <td style={{ padding: '13px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{order.orderNumber}</span>
                        {order.isExternal && (
                          <span style={{ fontSize: 9, fontWeight: 700, color: '#25D366', background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 999, padding: '1px 6px' }}>WA</span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '13px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: getAvatarBg(order.supplier.name), display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                          {order.supplier.logo
                            ? <img src={order.supplier.logo} alt="" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
                            : getInitials(order.supplier.name)
                          }
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 600, color: '#0F172A' }}>{order.supplier.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '13px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748B', fontSize: 13 }}>
                        <Calendar size={13} style={{ flexShrink: 0 }} />
                        <span style={{ fontWeight: isToday ? 600 : 400, color: isToday ? '#16a34a' : '#64748B' }}>{order.deliveryDateLabel}</span>
                      </div>
                    </td>
                    <td style={{ padding: '13px 16px', fontSize: 13, color: '#64748B' }}>{order.time}</td>
                    <td style={{ padding: '13px 16px', textAlign: 'center', fontSize: 13, fontWeight: 500, color: '#475569' }}>{order.itemCount}</td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: isAlert ? '#9A3412' : '#0F172A' }}>{formatPrice(order.total, currency)}</span>
                    </td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                      <span style={{ padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', display: 'inline-block', ...statusStyle }}>
                        {getStatusLabel(order.status as string, t)}
                      </span>
                    </td>
                    <td style={{ padding: '13px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                        {isPast && (
                          <button
                            onClick={e => onReorder(e, order.id)}
                            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 999, border: 'none', background: '#DCFCE7', color: '#166634', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                          >
                            <RefreshCw size={11} />
                            {t('upcomingOrders.actions.reorder', 'Recom.')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TodayBanner({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2.5 bg-[#DCFCE7] rounded-2xl px-4 py-3">
      <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0">
        <Truck className="w-4 h-4 text-white" />
      </div>
      <div>
        <p className="text-sm font-semibold text-[#166534]">{t('upcomingOrders.todayBanner.title', "Livraison aujourd'hui")}</p>
        <p className="text-xs text-[#166534]/70">{count} commande{count > 1 ? 's' : ''} {t('upcomingOrders.todayBanner.sub', "attendue(s) aujourd'hui")}</p>
      </div>
    </div>
  );
}

function DateGroupLabel({ label, isToday }: { label: string; isToday: boolean }) {
  return (
    <p className={`text-[11px] font-semibold uppercase tracking-wide px-1 mb-2 ${isToday ? 'text-green-700' : 'text-[#6B7280]'}`}>
      {label}
    </p>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function UpcomingOrders() {
  const navigate           = useNavigate();
  const { t }              = useTranslation();
  const { activeBusiness } = useBusiness();

  const [activeTab,       setActiveTab]       = useState<'Upcoming' | 'Past'>('Upcoming');
  const [activeStatus,    setActiveStatus]    = useState<string>('all');
  const [searchQuery,     setSearchQuery]     = useState('');
  const [showFilter,      setShowFilter]      = useState(false);
  const [allOrders,       setAllOrders]       = useState<FormattedOrder[]>([]);
  const [loading,         setLoading]         = useState(true);
  const [error,           setError]           = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [mobileDetailId,  setMobileDetailId]  = useState<string | null>(null);

  const fetchOrders = async () => {
    if (!activeBusiness) { setLoading(false); setAllOrders([]); return; }
    try {
      setLoading(true);
      const { data } = await OrderService.getBusinessOrders(activeBusiness.id);
      const formatted: FormattedOrder[] = data.map((order: any) => {
        const { label, isToday } = formatDeliveryDate(order.delivery_date);
        return {
          id:               order.id,
          orderNumber:      `#${order.id.substring(0, 6)}`,
          supplier: {
            name: order.supplier.name,
            logo: order.supplier.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(order.supplier.name)}&background=random`,
          },
          status:            order.status as OrderStatus,
          date:              label,
          deliveryDateRaw:   order.delivery_date,
          deliveryDateLabel: label,
          isToday,
          time:       order.delivery_time,
          itemCount:  order.items.length,
          total:      order.total,
          isExternal: order.supplier?.is_internal === false,
        };
      });
      setAllOrders(formatted);
    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(t('upcomingOrders.error.loadFailed', 'Impossible de charger les commandes.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    if (!activeBusiness) return;
    let sub: { unsubscribe: () => void } | null = null;
    OrderService.subscribeToBusinessOrders(activeBusiness.id, () => fetchOrders())
      .then(s => { sub = s; })
      .catch(console.error);
    return () => { sub?.unsubscribe(); };
  }, [activeBusiness]);

  const isUpcoming = activeTab === 'Upcoming';

  // ── Core filter ───────────────────────────────────────────────────────────────
  // Uses FILTER_GROUPS so "Annulé" matches both canceled/cancelled,
  // "Partiel" matches all three partial variants, etc.
  const statusFiltered = allOrders.filter(o => {
    const s = (o.status ?? '').toLowerCase();
    // 1. Must belong to the active tab's pool
    const inTab = isUpcoming ? UPCOMING_STATUSES.includes(s) : PAST_STATUSES.includes(s);
    if (!inTab) return false;
    // 2. Must match the selected pill group
    if (!statusMatchesPill(s, activeStatus, isUpcoming)) return false;
    // 3. Search query
    const q = searchQuery.toLowerCase();
    return o.supplier.name.toLowerCase().includes(q) || o.orderNumber.toLowerCase().includes(q);
  });

  // Count per pill (shown as badge on each pill button)
  const countForPill = (pillKey: string, upcoming: boolean): number => {
    const groups = upcoming ? UPCOMING_FILTER_GROUPS : PAST_FILTER_GROUPS;
    const allowed = groups[pillKey] ?? [];
    return allOrders.filter(o => allowed.includes((o.status ?? '').toLowerCase())).length;
  };

  const upcomingCount = allOrders.filter(o => UPCOMING_STATUSES.includes((o.status ?? '').toLowerCase())).length;
  const pastCount     = allOrders.filter(o => PAST_STATUSES.includes((o.status ?? '').toLowerCase())).length;
  const todayOrders   = statusFiltered.filter(o => o.isToday);

  const switchTab = (tab: 'Upcoming' | 'Past') => {
    setActiveTab(tab);
    setActiveStatus('all');
    setSelectedOrderId(null);
  };

  const handleReorder = (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    navigate(`/orders/new?reorder=${orderId}`);
  };

  const handleDesktopRowClick = (id: string) => setSelectedOrderId(prev => prev === id ? null : id);
  const handleMobileCardClick = (id: string) => setMobileDetailId(id);

  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-white p-4">
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 mb-4">{error}</div>
      <button onClick={() => window.location.reload()} className="w-full bg-gray-100 text-gray-800 py-3 rounded-lg font-medium">
        {t('upcomingOrders.buttons.retry', 'Réessayer')}
      </button>
    </div>
  );

  const pills   = isUpcoming ? UPCOMING_PILLS : PAST_PILLS;
  const grouped = groupByDate(statusFiltered);
  const showTodayBanner =
    isUpcoming &&
    todayOrders.length > 0 &&
    (activeStatus === 'all' || activeStatus === 'shipped' || activeStatus === 'confirmed');

  // ─── Sticky header ──────────────────────────────────────────────────────────

  const StickyHeader = () => (
    <div className="bg-white px-4 pt-6 pb-4 sticky top-0 z-10 shadow-sm md:px-6">
      <h1 className="text-[26px] leading-8 font-semibold text-[#111827] mb-4 tracking-tight">
        {t('upcomingOrders.title', 'Commandes')}
      </h1>

      <div className="md:flex md:items-center md:gap-3 md:mb-4">
        <div className="relative mb-3 md:mb-0 md:flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input
            type="text"
            placeholder={t('upcomingOrders.searchPlaceholder', 'Rechercher…')}
            className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none text-[15px] md:rounded-xl md:bg-white md:border md:border-[#E2E8F0] md:shadow-sm"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <button className="absolute right-4 top-1/2 -translate-y-1/2 md:hidden" onClick={() => setShowFilter(true)}>
            <Filter className="w-5 h-5 text-[#3B403C]" />
          </button>
        </div>

        <div className="flex gap-2 mb-3 md:mb-0 md:flex-shrink-0">
          {(['Upcoming', 'Past'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => switchTab(tab)}
              className={[
                'flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-full text-[14px] font-medium transition-all md:flex-none md:rounded-xl',
                activeTab === tab
                  ? 'bg-white text-[#111827] shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)] md:bg-[#111827] md:text-white'
                  : 'bg-[#F6F7F6] text-[#6B7280] md:bg-white md:border md:border-[#E2E8F0]',
              ].join(' ')}
            >
              {t(`upcomingOrders.tabs.${tab.toLowerCase()}`, tab === 'Upcoming' ? 'À venir' : 'Passées')}
              <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${activeTab === tab ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#E5E7EB] text-[#6B7280]'}`}>
                {tab === 'Upcoming' ? upcomingCount : pastCount}
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowFilter(true)}
          className="hidden md:flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E2E8F0] rounded-xl text-[13px] font-semibold text-[#475569] shadow-sm flex-shrink-0"
        >
          <Filter className="w-4 h-4" />
          {t('upcomingOrders.buttons.filters', 'Filtres')}
        </button>
      </div>

      {/* Pills with per-group counts */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: 'none' }}>
        {pills.map(p => {
          const count = p.s === 'all'
            ? (isUpcoming ? upcomingCount : pastCount)
            : countForPill(p.s, isUpcoming);
          return (
            <button
              key={p.s}
              onClick={() => setActiveStatus(p.s)}
              className={[
                'flex-shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium border-[1.5px] transition-all',
                activeStatus === p.s
                  ? 'border-green-600 text-green-700 bg-[#DCFCE7]'
                  : 'border-[#E5E7EB] text-[#6B7280] bg-white hover:border-gray-300 hover:text-[#111827]',
              ].join(' ')}
            >
              {p.l}
              {count > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${activeStatus === p.s ? 'bg-green-200 text-green-800' : 'bg-[#F1F5F9] text-[#94A3B8]'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  // ─── Order list ─────────────────────────────────────────────────────────────

  const OrderListContent = () => (
    <div className="px-4 pt-4 space-y-4 md:px-5 md:pt-5">
      {statusFiltered.length === 0 ? (
        <div className="text-center py-14">
          <div className="w-16 h-16 bg-[#F6F7F6] rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">📦</div>
          <p className="text-[17px] font-medium text-gray-500">{t('upcomingOrders.empty.title', 'Aucune commande trouvée')}</p>
          <p className="text-sm text-gray-400 mt-1">{t('upcomingOrders.empty.sub', 'Modifiez vos filtres ou revenez plus tard.')}</p>
        </div>
      ) : (
        <>
          {showTodayBanner && <TodayBanner count={todayOrders.length} />}

          {/* Mobile cards */}
          <div className="md:hidden space-y-4">
            {Array.from(grouped.entries()).map(([dateLabel, dateOrders]) => (
              <div key={dateLabel}>
                <DateGroupLabel label={dateLabel} isToday={dateOrders[0]?.isToday ?? false} />
                <div className="space-y-2.5">
                  {dateOrders.map(order => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      isPast={activeTab === 'Past'}
                      isSelected={false}
                      onCardClick={() => handleMobileCardClick(order.id)}
                      onReorder={e => handleReorder(e, order.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block">
            {Array.from(grouped.entries()).map(([dateLabel, dateOrders]) => (
              <OrderTableGroup
                key={dateLabel}
                dateLabel={dateLabel}
                dateOrders={dateOrders}
                isPast={activeTab === 'Past'}
                selectedOrderId={selectedOrderId}
                onRowClick={handleDesktopRowClick}
                onReorder={handleReorder}
              />
            ))}
          </div>
        </>
      )}
      <div className="h-4" />
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Mobile */}
      <div className="md:hidden min-h-screen bg-white pb-20" style={{ width: '100%', overflowX: 'hidden', maxWidth: '100vw' }}>
        <StickyHeader />
        <OrderListContent />
        {mobileDetailId && (
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'flex-end' }}
            onClick={() => setMobileDetailId(null)}
          >
            <div
              style={{ width: '100%', maxHeight: '92dvh', background: '#fff', borderRadius: '20px 20px 0 0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
              onClick={e => e.stopPropagation()}
            >
              <OrderDetailsPage embedded={true} embeddedOrderId={mobileDetailId} />
            </div>
          </div>
        )}
      </div>

      {/* Desktop */}
      <div className="hidden md:flex" style={{ height: '100vh', overflow: 'hidden', background: '#F8FAFB' }}>
        <div style={{ width: selectedOrderId ? '60%' : '100%', transition: 'width 0.28s cubic-bezier(0.4,0,0.2,1)', display: 'flex', flexDirection: 'column', borderRight: selectedOrderId ? '1.5px solid #E2E8F0' : 'none', background: '#fff', overflow: 'hidden' }}>
          <StickyHeader />
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}><OrderListContent /></div>
        </div>
        {selectedOrderId && (
          <div style={{ width: '40%', display: 'flex', flexDirection: 'column', background: '#fff', overflow: 'hidden', animation: 'slideInRight 0.25s ease-out' }}>
            <OrderDetailsPage embedded={true} embeddedOrderId={selectedOrderId} />
          </div>
        )}
      </div>

      <style>{`@keyframes slideInRight{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}`}</style>

      <FilterModal isOpen={showFilter} onClose={() => setShowFilter(false)} onApplyFilters={(f: any) => console.log('filters:', f)} />
    </>
  );
}