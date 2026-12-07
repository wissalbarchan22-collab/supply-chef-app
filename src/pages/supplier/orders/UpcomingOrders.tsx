import { useState, useEffect, useRef } from 'react';
import {
  Search, Filter, MoreVertical, X, Check, AlertCircle,
  Calendar, ChevronDown, XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FilterModal from '../../../components/orders/FilterModal';
import OrderActionsModal from '../../../components/orders/OrderActionsModal';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { formatPrice } from '../../../utils/currency';
import { OrderStatus } from '../../../enums';
import { OrderService } from '../../../lib/services/orders';
import { createLogger } from '../../../lib/utils/logger';
import { supabase } from '../../../utils/supabase';

import SupplierOrderDetails from './details/OrderDetails';

const logger = createLogger('UpcomingOrders');

// ─── Types ────────────────────────────────────────────────────────────────────

interface RestaurantInfo {
  name: string;
  logo: string;
}

interface SupplierOrder {
  id: string;
  orderNumber: string;
  customer: RestaurantInfo;
  status: OrderStatus;
  deliveryDate: string;
  deliveryDateRaw: string;
  deliveryTime: string;
  itemCount: number;
  total: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const UPCOMING_STATUSES = [
  'pending', 'confirmed', 'processing', 'shipped',
  'partial_delivery', 'partial_pending', 'partial_review',
  'delivered', 'invoiced',
  'edit_pending',   // orders awaiting supplier approval of a restaurant edit request
];

const PAST_STATUSES = ['paid', 'cancelled'];

// edit_pending also needs action from the supplier — show in the urgent section
const ACTION_NEEDED_STATUSES = ['pending', 'edit_pending'];

// ─── Status label map (i18n fallback — never shows raw keys) ─────────────────

const STATUS_LABELS: Record<string, string> = {
  pending:          'En attente',
  confirmed:        'Confirmé',
  processing:       'En traitement',
  shipped:          'Expédié',
  partial_delivery: 'Livraison partielle',
  partial_pending:  'Livraison partielle',
  partial_review:   'Livraison partielle',
  delivered:        'Livré',
  invoiced:         'Facturé',
  paid:             'Payé',
  cancelled:        'Annulé',
  canceled:         'Annulé',
  edit_pending:     'Modification en attente',
};

// ─── Filter group map ─────────────────────────────────────────────────────────
// Maps each pill key → every raw DB status string it should match.

const UPCOMING_FILTER_GROUPS: Record<string, string[]> = {
  all:              UPCOMING_STATUSES,
  pending:          ['pending'],
  edit_pending:     ['edit_pending'],
  confirmed:        ['confirmed'],
  processing:       ['processing'],
  shipped:          ['shipped'],
  partial_delivery: ['partial_delivery', 'partial_pending', 'partial_review'],
  delivered:        ['delivered', 'invoiced'],
  invoiced:         ['invoiced'],
};

const PAST_FILTER_GROUPS: Record<string, string[]> = {
  all:       PAST_STATUSES,
  paid:      ['paid'],
  cancelled: ['cancelled', 'canceled'],
};

// ─── Pills ────────────────────────────────────────────────────────────────────

const UPCOMING_PILLS = [
  { s: 'all',              l: 'Tous' },
  { s: 'pending',          l: 'En attente' },
  { s: 'edit_pending',     l: 'Modif. en attente' },
  { s: 'confirmed',        l: 'Confirmé' },
  { s: 'processing',       l: 'En traitement' },
  { s: 'shipped',          l: 'Expédié' },
  { s: 'partial_delivery', l: 'Partiel' },
  { s: 'delivered',        l: 'Livré' },
  { s: 'invoiced',         l: 'Facturé' },
] as const;

const PAST_PILLS = [
  { s: 'all',       l: 'Tous' },
  { s: 'paid',      l: 'Payé' },
  { s: 'cancelled', l: 'Annulé' },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Always returns a human-readable label.
 * Priority: i18n translation → STATUS_LABELS fallback → raw key.
 * Never displays a raw i18n key string.
 */
function getStatusLabel(status: string, t: Function): string {
  const key      = (status ?? '').toLowerCase();
  const fallback = STATUS_LABELS[key] ?? key;
  const i18n     = t(`upcomingOrders.status.${key}`, fallback);
  // If react-i18next returned the key itself (missing translation), use the map
  return i18n === `upcomingOrders.status.${key}` ? fallback : i18n;
}

function statusMatchesPill(orderStatus: string, activeStatus: string, upcoming: boolean): boolean {
  const s       = (orderStatus ?? '').toLowerCase();
  const groups  = upcoming ? UPCOMING_FILTER_GROUPS : PAST_FILTER_GROUPS;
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
    case 'cancelled':        return 'bg-[#FEE2E2] text-[#991B1B]';
    case 'edit_pending':     return 'bg-yellow-100 text-yellow-800';
    default:                 return 'bg-gray-100 text-gray-800';
  }
}

function getStatusBadgeDesktop(status: OrderStatus): string {
  switch ((status ?? '').toLowerCase()) {
    case 'pending':          return 'bg-[#FEF9C3] text-[#854D0E] border border-[#FDE68A]';
    case 'confirmed':        return 'bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]';
    case 'processing':       return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'shipped':          return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
    case 'partial_delivery':
    case 'partial_pending':
    case 'partial_review':   return 'bg-orange-50 text-orange-700 border border-orange-200';
    case 'delivered':        return 'bg-green-50 text-green-700 border border-green-200';
    case 'invoiced':         return 'bg-purple-50 text-purple-700 border border-purple-200';
    case 'paid':             return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'cancelled':        return 'bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]';
    case 'edit_pending':     return 'bg-yellow-50 text-yellow-700 border border-yellow-200';
    default:                 return 'bg-gray-50 text-gray-600 border border-gray-200';
  }
}

function isActionNeeded(status: OrderStatus): boolean {
  return ACTION_NEEDED_STATUSES.includes((status ?? '').toLowerCase());
}

function groupByDeliveryDate(orders: SupplierOrder[]): Map<string, SupplierOrder[]> {
  const map    = new Map<string, SupplierOrder[]>();
  const sorted = [...orders].sort(
    (a, b) => new Date(a.deliveryDateRaw).getTime() - new Date(b.deliveryDateRaw).getTime()
  );
  for (const o of sorted) {
    const key = o.deliveryDate;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(o);
  }
  return map;
}

// ─── Mobile: OrderCard ────────────────────────────────────────────────────────

interface OrderCardProps {
  order: SupplierOrder;
  isSelectMode: boolean;
  isSelected: boolean;
  showConfirmButton: boolean;
  onCardClick: () => void;
  onConfirmClick: (e: React.MouseEvent) => void;
  onMoreClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  currency: string;
}

function OrderCard({
  order, isSelectMode, isSelected, showConfirmButton,
  onCardClick, onConfirmClick, onMoreClick, currency,
}: OrderCardProps) {
  const { t }  = useTranslation();
  const urgent = isActionNeeded(order.status);

  return (
    <div
      onClick={onCardClick}
      className={[
        'rounded-2xl p-3.5 cursor-pointer transition-all duration-200 space-y-2.5',
        urgent && showConfirmButton ? 'bg-amber-50 border-l-4 border-amber-400' : 'bg-[#F6F7F6]',
        isSelectMode && isSelected  ? 'ring-2 ring-green-500 bg-green-50' : '',
      ].filter(Boolean).join(' ')}
    >
      <div className="flex items-start gap-3">
        {isSelectMode ? (
          <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 flex-shrink-0 ${isSelected ? 'bg-green-600 border-green-600' : 'bg-white border-gray-300'}`}>
            {isSelected && <Check className="w-5 h-5 text-white" />}
          </div>
        ) : (
          <img
            src={order.customer.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(order.customer.name)}&background=random`}
            alt={order.customer.name}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-[#6B7280]">{order.orderNumber}</p>
          <h3 className="text-[15px] font-medium text-[#111827] leading-snug">{order.customer.name}</h3>
          <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-500">
            <Calendar className="w-3 h-3" />
            <span>{order.deliveryDate}</span>
            <span>·</span>
            <span>{order.deliveryTime}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          {/* ✅ getStatusLabel — never shows a raw i18n key */}
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
            {getStatusLabel(order.status as string, t)}
          </span>
          {!isSelectMode && (
            <button onClick={onMoreClick} className="p-1 text-gray-400 hover:bg-white rounded-md transition-colors">
              <MoreVertical className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
        <span className="text-xs text-[#6B7280]">
          {t('upcomingOrders.itemCount', { count: order.itemCount })}
        </span>
        {showConfirmButton && urgent ? (
          <button
            onClick={onConfirmClick}
            className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 active:scale-95 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition-all"
          >
            <Check className="w-3.5 h-3.5" />
            {t('upcomingOrders.actions.confirm', 'Confirmer')}
          </button>
        ) : (
          <span className="text-[15px] font-medium text-[#111827]">
            {formatPrice(order.total, currency)}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Desktop: Table Row ───────────────────────────────────────────────────────

interface TableRowProps {
  order: SupplierOrder;
  isSelected?: boolean;
  onRowClick: () => void;
  onMoreClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onConfirmClick: (e: React.MouseEvent) => void;
  currency: string;
  isUrgent?: boolean;
}

function DesktopTableRow({
  order, isSelected, onRowClick, onMoreClick, onConfirmClick, currency, isUrgent,
}: TableRowProps) {
  const { t } = useTranslation();

  return (
    <tr
      onClick={onRowClick}
      className={`group cursor-pointer transition-colors duration-150 ${
        isSelected  ? 'bg-green-50 border-l-[3px] border-green-500'
        : isUrgent  ? 'bg-amber-50/60 hover:bg-amber-50'
                    : 'hover:bg-gray-50/80'
      }`}
    >
      <td className="px-5 py-3.5 whitespace-nowrap">
        <span className="font-mono text-[13px] font-semibold text-[#111827] tracking-tight">{order.orderNumber}</span>
      </td>
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <img
            src={order.customer.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(order.customer.name)}&background=random&size=64`}
            alt={order.customer.name}
            className="w-7 h-7 rounded-full object-cover flex-shrink-0 ring-1 ring-black/5"
          />
          <span className="text-[13.5px] font-medium text-[#111827] whitespace-nowrap">{order.customer.name}</span>
        </div>
      </td>
      <td className="px-5 py-3.5 whitespace-nowrap">
        <div className="flex items-center gap-1.5 text-[13px] text-[#6B7280]">
          <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
          <span>{order.deliveryDate}</span>
        </div>
      </td>
      <td className="px-5 py-3.5 whitespace-nowrap">
        <span className="text-[13px] text-[#6B7280]">{order.deliveryTime}</span>
      </td>
      <td className="px-5 py-3.5 whitespace-nowrap text-center">
        <span className="text-[13px] font-medium text-[#374151]">{order.itemCount}</span>
      </td>
      <td className="px-5 py-3.5 whitespace-nowrap text-right">
        <span className="text-[14px] font-bold text-[#111827]">{formatPrice(order.total, currency)}</span>
      </td>
      <td className="px-5 py-3.5 whitespace-nowrap">
        {/* ✅ getStatusLabel — never shows a raw i18n key */}
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${getStatusBadgeDesktop(order.status)}`}>
          {getStatusLabel(order.status as string, t)}
        </span>
      </td>
      <td className="px-4 py-3.5 whitespace-nowrap text-right">
        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          {isUrgent && (
            <button
              onClick={onConfirmClick}
              className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white text-[11px] font-semibold px-3 py-1.5 rounded-full transition-all active:scale-95"
            >
              <Check className="w-3 h-3" />
              {(order.status as string).toLowerCase() === 'edit_pending' ? 'Approuver' : 'Confirmer'}
            </button>
          )}
          <button
            onClick={onMoreClick}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}

// ─── Desktop: Date group with collapsible table ───────────────────────────────

interface DesktopDateGroupProps {
  date: string;
  orders: SupplierOrder[];
  selectedOrderId?: string | null;
  onRowClick: (order: SupplierOrder) => void;
  onMoreClick: (e: React.MouseEvent<HTMLButtonElement>, order: SupplierOrder) => void;
  onConfirmClick: (e: React.MouseEvent, orderId: string) => void;
  currency: string;
  showUrgentStyle?: boolean;
}

function DesktopDateGroup({
  date, orders, selectedOrderId, onRowClick, onMoreClick, onConfirmClick, currency, showUrgentStyle,
}: DesktopDateGroupProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="mb-5">
      <button
        onClick={() => setCollapsed(c => !c)}
        className="flex items-center gap-2.5 mb-2.5 group/dg"
      >
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#9CA3AF] group-hover/dg:text-[#6B7280] transition-colors">
          {date}
        </span>
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 bg-[#F3F4F6] text-[#6B7280] rounded-full text-[11px] font-semibold">
          {orders.length}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${collapsed ? '-rotate-90' : ''}`} />
      </button>

      <div className={`overflow-hidden transition-all duration-300 ${collapsed ? 'max-h-0 opacity-0' : 'max-h-[2000px] opacity-100'}`}>
        <div className="rounded-xl border border-[#E5E7EB] overflow-hidden shadow-sm">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
                {['N° Commande', 'Client', 'Date Livraison', 'Heure', 'Articles', 'Total', 'Statut', ''].map((h, i) => (
                  <th
                    key={h + i}
                    className={`px-5 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-[#9CA3AF] ${i === 4 ? 'text-center' : i === 5 ? 'text-right' : 'text-left'}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6] bg-white">
              {orders.map(order => (
                <DesktopTableRow
                  key={order.id}
                  order={order}
                  isSelected={selectedOrderId === order.id}
                  onRowClick={() => onRowClick(order)}
                  onMoreClick={e => onMoreClick(e, order)}
                  onConfirmClick={e => onConfirmClick(e, order.id)}
                  currency={currency}
                  isUrgent={showUrgentStyle && isActionNeeded(order.status)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ label, count, urgent = false }: { label: string; count: number; urgent?: boolean }) {
  return (
    <div className="flex items-center justify-between mb-2.5">
      <div className="flex items-center gap-1.5">
        {urgent && <AlertCircle className="w-3.5 h-3.5 text-amber-500" />}
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">{label}</span>
      </div>
      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${urgent ? 'bg-[#FEF9C3] text-[#854D0E]' : 'bg-[#F6F7F6] text-[#6B7280]'}`}>
        {count}
      </span>
    </div>
  );
}

// ─── Skeletons & empty state ──────────────────────────────────────────────────

function MobileSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map(i => (
        <div key={i} className="bg-[#F6F7F6] rounded-2xl p-3.5 space-y-3 animate-pulse">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-200 flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3 bg-gray-200 rounded w-1/4" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
              <div className="h-3 bg-gray-200 rounded w-1/3" />
            </div>
            <div className="h-5 w-20 bg-gray-200 rounded-full" />
          </div>
          <div className="flex justify-between pt-2 border-t border-gray-100">
            <div className="h-3 bg-gray-200 rounded w-16" />
            <div className="h-4 bg-gray-200 rounded w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DesktopSkeleton() {
  return (
    <div className="rounded-xl border border-[#E5E7EB] overflow-hidden">
      <div className="bg-[#F9FAFB] h-10 border-b border-[#E5E7EB]" />
      {[1, 2, 3].map(i => (
        <div key={i} className="flex gap-6 px-5 py-4 border-b border-[#F3F4F6] animate-pulse">
          <div className="h-4 w-20 bg-gray-200 rounded" />
          <div className="h-4 w-28 bg-gray-200 rounded" />
          <div className="h-4 w-24 bg-gray-200 rounded" />
          <div className="h-4 w-16 bg-gray-200 rounded" />
          <div className="h-4 w-8 bg-gray-200 rounded ml-auto" />
          <div className="h-4 w-16 bg-gray-200 rounded" />
          <div className="h-5 w-20 bg-gray-200 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-14">
      <div className="w-16 h-16 bg-[#F6F7F6] rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">📦</div>
      <p className="text-[17px] font-medium text-gray-500">Aucune commande trouvée</p>
      <p className="text-sm text-gray-400 mt-1">Modifiez vos filtres ou revenez plus tard.</p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function UpcomingOrders() {
  const navigate = useNavigate();
  const { t }    = useTranslation();
  const { currency }       = useSelectedCurrency();
  const { activeBusiness } = useBusiness();

  const [activeTab,        setActiveTab]        = useState<'Upcoming' | 'Past'>('Upcoming');
  const [activeStatus,     setActiveStatus]     = useState<string>('all');
  const [searchQuery,      setSearchQuery]      = useState('');
  const [showFilter,       setShowFilter]       = useState(false);
  const [orders,           setOrders]           = useState<SupplierOrder[]>([]);
  const [loading,          setLoading]          = useState(true);
  const [supplierId,       setSupplierId]       = useState<string | null>(null);
  const [isSelectMode,     setSelectMode]       = useState(false);
  const [selectedOrders,   setSelectedOrders]   = useState<string[]>([]);
  const [isConfirming,     setIsConfirming]     = useState(false);
  const [showActionsModal, setShowActionsModal] = useState(false);
  const [selectedOrder,    setSelectedOrder]    = useState<SupplierOrder | null>(null);
  const [anchorEl,         setAnchorEl]         = useState<HTMLElement | null>(null);
  const [toast,            setToast]            = useState<{ msg: string; type: 'green' | 'red' | '' } | null>(null);
  const [detailOrderId,    setDetailOrderId]    = useState<string | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  function showToast(msg: string, type: 'green' | 'red' | '' = '') {
    setToast({ msg, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  }

  // ── Resolve supplier ID ───────────────────────────────────────────────────
  useEffect(() => {
    setSupplierId(null);
    if (!activeBusiness?.id) { setLoading(false); setOrders([]); return; }
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('suppliers').select('id').eq('business_id', activeBusiness.id).single();
      if (error || !data) {
        logger.error('Could not resolve supplier ID', error);
        setOrders([]);
        setLoading(false);
      } else {
        setSupplierId(data.id);
      }
    })();
  }, [activeBusiness]);

  // ── Fetch ALL orders once — tab filtering is done client-side ─────────────
  useEffect(() => {
    if (!supplierId) return;
    setLoading(true);
    OrderService.getSupplierOrders(supplierId)
      .then(({ data }) => {
        const today    = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        const todayStr    = today.toDateString();
        const tomorrowStr = tomorrow.toDateString();

        const formatted: SupplierOrder[] = data.map(o => {
          const raw  = new Date(o.delivery_date);
          const rStr = raw.toDateString();
          let displayDate: string;
          if (rStr === todayStr)         displayDate = "Aujourd'hui";
          else if (rStr === tomorrowStr) displayDate = 'Demain';
          else                           displayDate = raw.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

          return {
            id:              o.id,
            orderNumber:     `#${o.id.substring(0, 6).toUpperCase()}`,
            customer:        { name: o.business.name, logo: o.business.logo_url || '' },
            status:          o.status as OrderStatus,
            deliveryDate:    displayDate,
            deliveryDateRaw: o.delivery_date,
            deliveryTime:    o.delivery_time,
            itemCount:       o.items.length,
            total:           o.total,
          };
        });

        setOrders(formatted);
      })
      .catch(err => { logger.error('Error fetching orders', err); setOrders([]); })
      .finally(() => setLoading(false));
  }, [supplierId]);

  // ── Derived state ─────────────────────────────────────────────────────────
  const isUpcoming = activeTab === 'Upcoming';

  // 1. Tab pool
  const tabFiltered = orders.filter(o => {
    const s = (o.status ?? '').toLowerCase();
    return isUpcoming ? UPCOMING_STATUSES.includes(s) : PAST_STATUSES.includes(s);
  });

  // 2. Search
  const searchFiltered = tabFiltered.filter(o => {
    const q = searchQuery.toLowerCase();
    return (
      o.customer.name.toLowerCase().includes(q) ||
      o.orderNumber.toLowerCase().includes(q)
    );
  });

  // 3. Status pill — uses FILTER_GROUPS so edit_pending, partials, etc. all work
  const statusFiltered = searchFiltered.filter(o =>
    statusMatchesPill(o.status as string, activeStatus, isUpcoming)
  );

  const urgentOrders = statusFiltered.filter(o => isActionNeeded(o.status));
  const restOrders   = statusFiltered.filter(o => !isActionNeeded(o.status));

  const upcomingCount = orders.filter(o => UPCOMING_STATUSES.includes((o.status ?? '').toLowerCase())).length;
  const pastCount     = orders.filter(o => PAST_STATUSES.includes((o.status ?? '').toLowerCase())).length;

  // Show urgent section when filtering by "all", "pending", or "edit_pending"
  const showUrgentSection =
    isUpcoming &&
    urgentOrders.length > 0 &&
    ['all', 'pending', 'edit_pending'].includes(activeStatus);

  const showSectionHeader = showUrgentSection;

  const toGroup = showUrgentSection ? restOrders : statusFiltered;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const updateOrderStatus = (orderId: string, status: OrderStatus) =>
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status } : o));

  const handleConfirmInline = (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    updateOrderStatus(orderId, OrderStatus.Confirmed);
    showToast('✓ Commande confirmée', 'green');
  };

  const handleSelectAll = () =>
    setSelectedOrders(
      selectedOrders.length === statusFiltered.length ? [] : statusFiltered.map(o => o.id)
    );

  const handleSelectOrder = (id: string) =>
    setSelectedOrders(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );

  const handleConfirmOrders = () => {
    setIsConfirming(true);
    setTimeout(() => {
      setOrders(prev =>
        prev.map(o => selectedOrders.includes(o.id) ? { ...o, status: OrderStatus.Confirmed } : o)
      );
      setIsConfirming(false);
      setSelectMode(false);
      setSelectedOrders([]);
      showToast(`✓ ${selectedOrders.length} commande(s) confirmée(s)`, 'green');
    }, 1500);
  };

  const handleMoreClick = (e: React.MouseEvent<HTMLButtonElement>, order: SupplierOrder) => {
    e.stopPropagation();
    setSelectedOrder(order);
    setAnchorEl(e.currentTarget);
    setShowActionsModal(true);
  };

  const confirmOrder = () => {
    if (selectedOrder) { updateOrderStatus(selectedOrder.id, OrderStatus.Confirmed); showToast('✓ Commande confirmée', 'green'); }
  };
  const editOrder = () => {
    if (selectedOrder) navigate(`/supplier/orders/${selectedOrder.id}/edit`);
  };
  const rejectOrder = () => {
    if (selectedOrder) { updateOrderStatus(selectedOrder.id, OrderStatus.Canceled); showToast('✕ Commande rejetée', 'red'); }
  };

  const switchTab = (tab: 'Upcoming' | 'Past') => {
    setActiveTab(tab);
    setActiveStatus('all');
    setDetailOrderId(null);
  };

  const handleDesktopRowClick = (order: SupplierOrder) =>
    setDetailOrderId(prev => prev === order.id ? null : order.id);

  const pills = isUpcoming ? UPCOMING_PILLS : PAST_PILLS;

  // ─── Shared mobile header ─────────────────────────────────────────────────

  const HeaderContent = () => (
    <>
      {isSelectMode ? (
        <div className="flex justify-between items-center mb-5">
          <button onClick={() => { setSelectMode(false); setSelectedOrders([]); }}>
            <X className="w-6 h-6" />
          </button>
          <span className="font-bold text-lg">{selectedOrders.length} sélectionné(s)</span>
          <div className="flex items-center gap-2">
            <label htmlFor="select-all" className="text-sm font-medium">Tout</label>
            <input
              id="select-all" type="checkbox"
              checked={statusFiltered.length > 0 && selectedOrders.length === statusFiltered.length}
              onChange={handleSelectAll}
              className="h-5 w-5 rounded text-green-600 focus:ring-green-500 border-gray-300"
            />
          </div>
        </div>
      ) : (
        <h1 className="text-[28px] leading-9 font-medium text-[#111827] mb-5">
          {t('upcomingOrders.title')}
        </h1>
      )}

      {!isSelectMode && (
        <>
          <div className="relative mb-4">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
            <input
              type="text"
              placeholder={t('upcomingOrders.search.placeholder', 'Rechercher par client ou n° commande…')}
              className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none text-[15px]"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            <button className="absolute right-4 top-1/2 -translate-y-1/2" onClick={() => setShowFilter(true)}>
              <Filter className="w-5 h-5 text-[#3B403C]" />
            </button>
          </div>

          <div className="flex gap-3 mb-4">
            {(['Upcoming', 'Past'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => switchTab(tab)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-full text-[15px] font-medium transition-all ${
                  activeTab === tab ? 'bg-white text-[#111827] shadow-sm' : 'bg-[#F6F7F6] text-[#6B7280]'
                }`}
              >
                {t(`upcomingOrders.tabs.${tab.toLowerCase()}`, tab === 'Upcoming' ? 'À venir' : 'Passées')}
                <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${activeTab === tab ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#E5E7EB] text-[#6B7280]'}`}>
                  {tab === 'Upcoming' ? upcomingCount : pastCount}
                </span>
              </button>
            ))}
          </div>

          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 -mx-1 px-1">
            {pills.map(p => (
              <button
                key={p.s}
                onClick={() => setActiveStatus(p.s)}
                className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-medium border-[1.5px] transition-all ${
                  activeStatus === p.s
                    ? 'border-green-600 text-green-700 bg-[#DCFCE7]'
                    : 'border-[#E5E7EB] text-[#6B7280] bg-white hover:border-gray-300 hover:text-[#111827]'
                }`}
              >
                {p.l}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );

  // ─── Desktop controls ─────────────────────────────────────────────────────

  const DesktopControls = () => (
    <div className="flex items-center gap-3 mb-5">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
        <input
          type="text"
          placeholder="Rechercher par client ou n° commande…"
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-[13.5px] text-[#111827] placeholder-gray-400 focus:outline-none focus:border-gray-400 transition-colors"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="flex items-center gap-2">
        {(['Upcoming', 'Past'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => switchTab(tab)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13.5px] font-medium border transition-all ${
              activeTab === tab
                ? 'bg-[#111827] border-[#111827] text-white'
                : 'bg-white border-[#E5E7EB] text-[#6B7280] hover:border-gray-400 hover:text-[#111827]'
            }`}
          >
            {t(`upcomingOrders.tabs.${tab.toLowerCase()}`, tab === 'Upcoming' ? 'À venir' : 'Passées')}
            <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full ${
              activeTab === tab ? 'bg-white/20 text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
            }`}>
              {tab === 'Upcoming' ? upcomingCount : pastCount}
            </span>
          </button>
        ))}
      </div>

      <button
        onClick={() => setShowFilter(true)}
        className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-xl text-[13.5px] font-medium text-[#6B7280] hover:border-gray-400 hover:text-[#111827] transition-all"
      >
        <Filter className="w-4 h-4" />
        Filtres
      </button>
    </div>
  );

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      {/* ══ MOBILE ══════════════════════════════════════════════════════════ */}
      <div className="flex flex-col h-screen bg-white md:hidden">
        <div className={`flex-grow overflow-y-auto ${isSelectMode ? 'pb-36' : 'pb-20'}`}>

          <div className="bg-white px-4 pt-6 pb-4 sticky top-0 z-30 shadow-sm">
            <HeaderContent />
          </div>

          <div className="px-4 pt-4 space-y-5">
            {loading ? (
              <MobileSkeleton />
            ) : statusFiltered.length === 0 ? (
              <EmptyState />
            ) : (
              <>
                {/* Urgent / action-needed section (pending + edit_pending) */}
                {showUrgentSection && (
                  <div>
                    <SectionHeader
                      label={t('upcomingOrders.sections.actionNeeded', 'À traiter')}
                      count={urgentOrders.length}
                      urgent
                    />
                    <div className="space-y-2.5">
                      {urgentOrders.map(order => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          isSelectMode={isSelectMode}
                          isSelected={selectedOrders.includes(order.id)}
                          showConfirmButton
                          onCardClick={() =>
                            isSelectMode
                              ? handleSelectOrder(order.id)
                              : navigate(`/supplier/orders/${order.id}`)
                          }
                          onConfirmClick={e => handleConfirmInline(e, order.id)}
                          onMoreClick={e => handleMoreClick(e, order)}
                          currency={currency}
                        />
                      ))}
                    </div>
                    {restOrders.length > 0 && <div className="my-4 border-t border-[#E5E7EB]" />}
                  </div>
                )}

                {/* All other orders grouped by date */}
                {(() => {
                  if (toGroup.length === 0) return null;
                  const grouped = groupByDeliveryDate(toGroup);
                  return (
                    <div>
                      {showSectionHeader && (
                        <SectionHeader
                          label={t('upcomingOrders.sections.allOrders', 'Toutes les commandes')}
                          count={toGroup.length}
                        />
                      )}
                      <div className="space-y-4">
                        {Array.from(grouped.entries()).map(([date, dateOrders]) => (
                          <div key={date}>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] px-1 mb-2">
                              {date}
                            </p>
                            <div className="space-y-2.5">
                              {dateOrders.map(order => (
                                <OrderCard
                                  key={order.id}
                                  order={order}
                                  isSelectMode={isSelectMode}
                                  isSelected={selectedOrders.includes(order.id)}
                                  showConfirmButton={false}
                                  onCardClick={() =>
                                    isSelectMode
                                      ? handleSelectOrder(order.id)
                                      : navigate(`/supplier/orders/${order.id}`)
                                  }
                                  onConfirmClick={() => {}}
                                  onMoreClick={e => handleMoreClick(e, order)}
                                  currency={currency}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>

        {isSelectMode && selectedOrders.length > 0 && (
          <div className="fixed bottom-20 left-0 right-0 px-4 py-3 backdrop-blur-sm z-20">
            <button
              onClick={handleConfirmOrders}
              disabled={isConfirming}
              className="w-full bg-green-600 text-white py-4 rounded-full font-bold text-lg flex items-center justify-center gap-2 disabled:bg-green-400 transition-all"
            >
              {isConfirming ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  Confirmer {selectedOrders.length} commande{selectedOrders.length > 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* ══ DESKTOP ═════════════════════════════════════════════════════════ */}
      <div className="hidden md:flex h-screen overflow-hidden bg-white">

        {/* LEFT — order list, shrinks when detail panel is open */}
        <div className={`flex flex-col overflow-hidden transition-all duration-300 ${detailOrderId ? 'w-[65%]' : 'w-full'}`}>

          <div className="bg-white border-b border-[#F3F4F6] px-8 pt-8 pb-5 flex-shrink-0">
            <h1 className="text-[26px] font-semibold text-[#111827] mb-5 tracking-tight">
              {t('upcomingOrders.title')}
            </h1>
            <DesktopControls />
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {pills.map(p => (
                <button
                  key={p.s}
                  onClick={() => setActiveStatus(p.s)}
                  className={`flex-shrink-0 px-4 py-1.5 rounded-full text-[13px] font-medium border-[1.5px] transition-all ${
                    activeStatus === p.s
                      ? 'border-green-600 text-green-700 bg-[#DCFCE7]'
                      : 'border-[#E5E7EB] text-[#6B7280] bg-white hover:border-gray-300 hover:text-[#111827]'
                  }`}
                >
                  {p.l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-8 py-6">
            {loading ? (
              <DesktopSkeleton />
            ) : statusFiltered.length === 0 ? (
              <EmptyState />
            ) : (
              <>
                {/* Urgent section — pending + edit_pending */}
                {showUrgentSection && (
                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-3">
                      <AlertCircle className="w-4 h-4 text-amber-500" />
                      <span className="text-[11px] font-bold uppercase tracking-widest text-amber-600">
                        {t('upcomingOrders.sections.actionNeeded', 'À traiter')}
                      </span>
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 bg-[#FEF9C3] text-[#854D0E] rounded-full text-[11px] font-bold">
                        {urgentOrders.length}
                      </span>
                    </div>
                    <div className="rounded-xl border border-amber-200 overflow-hidden shadow-sm">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-amber-50 border-b border-amber-200">
                            {['N° Commande', 'Client', 'Date Livraison', 'Heure', 'Articles', 'Total', 'Statut', ''].map((h, i) => (
                              <th
                                key={h + i}
                                className={`px-5 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-amber-600/70 ${i === 4 ? 'text-center' : i === 5 ? 'text-right' : 'text-left'}`}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-100 bg-white">
                          {urgentOrders.map(order => (
                            <DesktopTableRow
                              key={order.id}
                              order={order}
                              isSelected={detailOrderId === order.id}
                              onRowClick={() => handleDesktopRowClick(order)}
                              onMoreClick={e => handleMoreClick(e, order)}
                              onConfirmClick={e => handleConfirmInline(e, order.id)}
                              currency={currency}
                              isUrgent
                            />
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {toGroup.length > 0 && <div className="mt-6 border-t border-[#F3F4F6]" />}
                  </div>
                )}

                {/* Grouped date sections */}
                {toGroup.length > 0 && (
                  <div>
                    {showSectionHeader && (
                      <div className="flex items-center gap-2 mb-4 mt-4">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                          {t('upcomingOrders.sections.allOrders', 'Toutes les commandes')}
                        </span>
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 bg-[#F3F4F6] text-[#6B7280] rounded-full text-[11px] font-semibold">
                          {toGroup.length}
                        </span>
                      </div>
                    )}
                    {Array.from(groupByDeliveryDate(toGroup).entries()).map(([date, dateOrders]) => (
                      <DesktopDateGroup
                        key={date}
                        date={date}
                        orders={dateOrders}
                        selectedOrderId={detailOrderId}
                        onRowClick={handleDesktopRowClick}
                        onMoreClick={(e, order) => handleMoreClick(e, order)}
                        onConfirmClick={handleConfirmInline}
                        currency={currency}
                        showUrgentStyle={false}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* RIGHT — 35% detail panel */}
        {detailOrderId && (
          <div
            className="w-[35%] min-w-[300px] h-full border-l border-[#E5E7EB] flex flex-col overflow-hidden bg-white"
            style={{ animation: 'slideInRight 0.22s cubic-bezier(0.4,0,0.2,1)' }}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#F9FAFB] border-b border-[#E5E7EB] flex-shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#9CA3AF]">
                Détails de la commande
              </span>
              <button
                onClick={() => setDetailOrderId(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <SupplierOrderDetails
                embedded
                orderId={detailOrderId}
                onClose={() => setDetailOrderId(null)}
              />
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>

      {toast && (
        <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full text-white text-sm font-medium shadow-xl flex items-center gap-2 pointer-events-none whitespace-nowrap ${
          toast.type === 'green' ? 'bg-green-600' : toast.type === 'red' ? 'bg-red-600' : 'bg-[#111827]'
        }`}>
          {toast.msg}
        </div>
      )}

      <OrderActionsModal
        isOpen={showActionsModal}
        onClose={() => setShowActionsModal(false)}
        onConfirm={confirmOrder}
        onEdit={editOrder}
        onReject={rejectOrder}
        anchorEl={anchorEl}
      />
      <FilterModal isOpen={showFilter} onClose={() => setShowFilter(false)} onApplyFilters={() => {}} />
    </>
  );
}