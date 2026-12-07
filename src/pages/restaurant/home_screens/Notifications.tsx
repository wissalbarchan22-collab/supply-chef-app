/**
 * src/pages/restaurant/notifications/Notifications.tsx
 *
 * Restaurant notification feed — 6 categories, real-time, fully i18n.
 * Desktop: 70/30 split — list on left, OrderDetailsPage embedded on right.
 * Mobile:  full-screen with sticky header + fixed BottomNavigation.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft, BellOff, ShoppingBag, Package, Trash2,
  Megaphone, AlertTriangle, Info, CheckCheck,
  X, ChevronRight, Thermometer, ClipboardList, Flame,
  Wifi, Users, TrendingUp, RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNow } from 'date-fns';
import { enUS, fr } from 'date-fns/locale';
import BottomNavigation from '../../../components/BottomNavigation';
import OrderDetailsPage from '../orders_screens/OrderDetails';

import {
  NotificationService,
  type Notification,
  type NotificationCategory,
  type NotificationType,
  type NotificationPayload,
} from '../../../lib/services/notifications';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useAuth } from '../../../lib/context/AuthContext';

// ─── Desktop breakpoint hook ──────────────────────────────────────────────────
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false,
  );
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 768);
    handler();
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isDesktop;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type FilterType = 'All' | 'Orders' | 'Stock' | 'Waste' | 'Marketing' | 'System' | 'Alerts';

const FILTER_TO_CATEGORY: Partial<Record<FilterType, NotificationCategory>> = {
  Orders: 'order', Stock: 'stock', Waste: 'waste',
  Marketing: 'marketing', System: 'system', Alerts: 'alert',
};

const FILTERS: FilterType[] = ['All', 'Orders', 'Stock', 'Marketing'];

const ORDER_TYPES = new Set<NotificationType>([
  'order_placed', 'order_confirmed', 'order_ready', 'order_delayed',
  'order_canceled', 'table_ready',
]);

const isOrderNotification = (n: Notification): boolean =>
  ORDER_TYPES.has(n.type) && !!n.payload?.orderId;

// ─── Visual tokens ────────────────────────────────────────────────────────────

interface CategoryStyle {
  bg: string; bgRead: string; iconBg: string; dot: string; ring: string;
}

const STYLES: Record<string, CategoryStyle> = {
  order:     { bg: 'bg-sky-50',    bgRead: 'bg-sky-50/30',    iconBg: 'bg-sky-100',    dot: 'bg-sky-500',    ring: 'ring-sky-300'    },
  stock:     { bg: 'bg-amber-50',  bgRead: 'bg-amber-50/30',  iconBg: 'bg-amber-100',  dot: 'bg-amber-500',  ring: 'ring-amber-300'  },
  waste:     { bg: 'bg-rose-50',   bgRead: 'bg-rose-50/30',   iconBg: 'bg-rose-100',   dot: 'bg-rose-500',   ring: 'ring-rose-300'   },
  marketing: { bg: 'bg-violet-50', bgRead: 'bg-violet-50/30', iconBg: 'bg-violet-100', dot: 'bg-violet-500', ring: 'ring-violet-300' },
  system:    { bg: 'bg-slate-50',  bgRead: 'bg-slate-50/30',  iconBg: 'bg-slate-100',  dot: 'bg-slate-400',  ring: 'ring-slate-300'  },
  alert:     { bg: 'bg-orange-50', bgRead: 'bg-orange-50/30', iconBg: 'bg-orange-100', dot: 'bg-orange-500', ring: 'ring-orange-300' },
  critical:  { bg: 'bg-red-100',   bgRead: 'bg-red-50/40',    iconBg: 'bg-red-200',    dot: 'bg-red-600',    ring: 'ring-red-400'    },
  other:     { bg: 'bg-gray-50',   bgRead: 'bg-gray-50/30',   iconBg: 'bg-gray-100',   dot: 'bg-gray-400',   ring: 'ring-gray-300'   },
};

const getStyle = (n: Notification): CategoryStyle =>
  n.priority === 'critical' ? STYLES.critical : (STYLES[n.category] ?? STYLES.other);

// ─── Icon map ─────────────────────────────────────────────────────────────────

const ICONS: Partial<Record<NotificationType, JSX.Element>> = {
  order_placed:             <ShoppingBag className="w-5 h-5 text-sky-600" />,
  order_confirmed:          <ShoppingBag className="w-5 h-5 text-sky-500" />,
  order_ready:              <ShoppingBag className="w-5 h-5 text-green-600" />,
  order_delayed:            <ShoppingBag className="w-5 h-5 text-amber-600" />,
  order_canceled:           <ShoppingBag className="w-5 h-5 text-red-500" />,
  table_ready:              <ShoppingBag className="w-5 h-5 text-sky-500" />,
  low_stock:                <Package className="w-5 h-5 text-amber-500" />,
  critical_stock:           <Package className="w-5 h-5 text-red-600" />,
  out_of_stock:             <Package className="w-5 h-5 text-red-700" />,
  overstock:                <Package className="w-5 h-5 text-green-600" />,
  expiring_soon:            <Package className="w-5 h-5 text-amber-600" />,
  waste_logged:             <Trash2 className="w-5 h-5 text-rose-400" />,
  waste_threshold_exceeded: <Trash2 className="w-5 h-5 text-rose-600" />,
  spoilage_alert:           <Trash2 className="w-5 h-5 text-rose-500" />,
  promo_active:             <Megaphone className="w-5 h-5 text-violet-600" />,
  promo_expired:            <Megaphone className="w-5 h-5 text-violet-400" />,
  loyalty_reward:           <TrendingUp className="w-5 h-5 text-violet-600" />,
  campaign_result:          <TrendingUp className="w-5 h-5 text-violet-500" />,
  staff_clock_in:           <Users className="w-5 h-5 text-slate-500" />,
  staff_clock_out:          <Users className="w-5 h-5 text-slate-400" />,
  pos_sync_fail:            <Wifi className="w-5 h-5 text-red-500" />,
  system_update:            <RefreshCw className="w-5 h-5 text-slate-500" />,
  health_alert:             <Flame className="w-5 h-5 text-red-600" />,
  equipment_alert:          <AlertTriangle className="w-5 h-5 text-orange-600" />,
  temp_alert:               <Thermometer className="w-5 h-5 text-red-600" />,
  compliance_due:           <ClipboardList className="w-5 h-5 text-orange-500" />,
  alert:                    <AlertTriangle className="w-5 h-5 text-orange-500" />,
};

const getIcon = (type: NotificationType) =>
  ICONS[type] ?? <Info className="w-5 h-5 text-gray-400" />;

// ─── Notification row ─────────────────────────────────────────────────────────

interface RowProps {
  n: Notification; title: string; message: string; timeAgo: string;
  isSelected: boolean; onRead: (id: string) => void;
  onDelete: (id: string) => void; onTap: (n: Notification) => void;
}

function NotificationRow({ n, title, message, timeAgo, isSelected, onRead, onDelete, onTap }: RowProps) {
  const s          = getStyle(n);
  const isCritical = n.priority === 'critical';
  const isHigh     = n.priority === 'high';
  const tappable   = isOrderNotification(n);

  return (
    <div
      onClick={() => tappable && onTap(n)}
      className={[
        'group relative flex items-start gap-3 p-4 rounded-2xl transition-all duration-150',
        n.read ? s.bgRead : s.bg,
        isCritical && !n.read ? `ring-2 ${s.ring}` : '',
        isSelected ? 'ring-2 ring-sky-400 shadow-md' : '',
        tappable ? 'cursor-pointer hover:shadow-sm active:scale-[0.99]' : 'cursor-default select-none',
      ].join(' ')}
    >
      {/* Unread bar */}
      {!n.read && <div className={`absolute left-0 inset-y-3 w-[3px] rounded-r-full ${s.dot}`} />}

      {/* Icon */}
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${s.iconBg}`}>
        {getIcon(n.type)}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pr-10">
        <div className="flex items-center gap-2 flex-wrap">
          <p className={`text-sm text-gray-900 truncate ${n.read ? 'font-medium' : 'font-semibold'}`}>{title}</p>
          {isCritical && (
            <span className="flex-shrink-0 text-[10px] font-bold bg-red-600 text-white px-1.5 py-0.5 rounded-full uppercase tracking-wide">Critical</span>
          )}
          {isHigh && !isCritical && (
            <span className="flex-shrink-0 text-[10px] font-bold bg-orange-500 text-white px-1.5 py-0.5 rounded-full uppercase tracking-wide">High</span>
          )}
          {!tappable && (
            <span className="flex-shrink-0 text-[10px] font-medium text-gray-400 italic">info only</span>
          )}
        </div>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed line-clamp-2">{message}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <span className="text-[11px] text-gray-400">{timeAgo}</span>
          {!n.read && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${s.dot}`} />}
        </div>
      </div>

      {/* Hover actions */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {!n.read && (
          <button onClick={e => { e.stopPropagation(); onRead(n.id); }} title="Mark as read"
            className="p-1.5 rounded-lg text-gray-400 hover:text-sky-500 hover:bg-sky-50 transition-colors">
            <CheckCheck className="w-3.5 h-3.5" />
          </button>
        )}
        {tappable && <ChevronRight className="w-4 h-4 text-gray-300" />}
        <button onClick={e => { e.stopPropagation(); onDelete(n.id); }} title="Delete"
          className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-50 transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="flex gap-3 p-4 bg-gray-50 rounded-2xl animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-gray-200 flex-shrink-0" />
      <div className="flex-1 space-y-2 py-0.5">
        <div className="h-3.5 bg-gray-200 rounded-full w-2/3" />
        <div className="h-3   bg-gray-100 rounded-full w-full" />
        <div className="h-3   bg-gray-100 rounded-full w-1/2" />
        <div className="h-2.5 bg-gray-100 rounded-full w-1/4 mt-1" />
      </div>
    </div>
  );
}

function RightPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8">
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
        <ShoppingBag className="w-7 h-7 text-gray-300" />
      </div>
      <p className="text-sm font-semibold text-gray-500">Select an order notification</p>
      <p className="text-xs text-gray-400 mt-1">Order details will appear here</p>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Notifications() {
  const navigate           = useNavigate();
  const { t, i18n }        = useTranslation();
  const { activeBusiness } = useBusiness();
  const { user }           = useAuth();
  const isDesktop          = useIsDesktop();

  const [filter,        setFilter]        = useState<FilterType>('All');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [removing,      setRemoving]      = useState<Set<string>>(new Set());
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedNotifId, setSelectedNotifId] = useState<string | null>(null);

  const subRef = useRef<{ unsubscribe: () => void } | null>(null);

  // ── Fetch ─────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    if (!activeBusiness) return;
    setLoading(true); setError(null);
    try {
      const data = await NotificationService.getBusinessNotifications(activeBusiness.id, 100, true);
      setNotifications(data);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [activeBusiness]);

  useEffect(() => { load(); }, [load]);

  // ── Real-time ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!activeBusiness || !user?.id) return;
    subRef.current?.unsubscribe();
    subRef.current = NotificationService.subscribeToNotifications(
      user.id, activeBusiness.id,
      n  => setNotifications(prev => [n, ...prev]),
      n  => setNotifications(prev => prev.map(p => p.id === n.id ? { ...p, ...n } : p)),
      id => setNotifications(prev => prev.filter(p => p.id !== id)),
    );
    return () => { subRef.current?.unsubscribe(); };
  }, [activeBusiness, user?.id]);

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleMarkAsRead = useCallback(async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    try { await NotificationService.markAsRead(id); } catch { load(); }
  }, [load]);

  const handleMarkAllAsRead = useCallback(async () => {
    if (!user?.id) return;
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    try { await NotificationService.markAllAsRead(user.id); } catch { load(); }
  }, [user?.id, load]);

  const handleDelete = useCallback(async (id: string) => {
    setRemoving(prev => new Set(prev).add(id));
    if (selectedNotifId === id) { setSelectedOrderId(null); setSelectedNotifId(null); }
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
      setRemoving(prev => { const s = new Set(prev); s.delete(id); return s; });
    }, 150);
    try { await NotificationService.deleteNotification(id); } catch { load(); }
  }, [load, selectedNotifId]);

  const handleTap = useCallback((n: Notification) => {
    if (!isOrderNotification(n)) return;
    if (!n.read) handleMarkAsRead(n.id);
    const orderId = n.payload?.orderId as string | undefined;
    if (!orderId) return;
    if (isDesktop) {
      setSelectedOrderId(orderId);
      setSelectedNotifId(n.id);
    } else {
      navigate(`/restaurant/orders/${orderId}`);
    }
  }, [handleMarkAsRead, navigate, isDesktop]);

  // ── i18n ──────────────────────────────────────────────────────────────────

  const translate = useCallback((n: Notification): { title: string; message: string } => {
    const p: NotificationPayload = n.payload ?? {};
    const vars = {
      itemName: p.itemName ?? '', currentStock: p.currentStock ?? '',
      minLevel: p.minLevel ?? '', parLevel: p.parLevel ?? '',
      unit: p.unit ?? '', daysUntilExpiry: p.daysUntilExpiry ?? '',
      orderNumber: p.orderNumber ?? '', tableNumber: p.tableNumber ?? '',
      supplierName: p.supplierName ?? '', staffName: p.staffName ?? '',
      promoName: p.promoName ?? '', wasteAmount: p.wasteAmount ?? '',
      temperature: p.temperature ?? '', equipmentName: p.equipmentName ?? '',
    };
    return {
      title:   t(`notifications.titles.${n.type}`,   { ...vars, defaultValue: n.title   ?? n.type }),
      message: t(`notifications.messages.${n.type}`, { ...vars, defaultValue: n.message ?? '', interpolation: { escapeValue: false } }),
    };
  }, [t]);

  const timeAgo = useCallback((ts: string | null) => {
    if (!ts) return '';
    try { return formatDistanceToNow(new Date(ts), { addSuffix: true, locale: i18n.language.startsWith('fr') ? fr : enUS }); }
    catch { return ''; }
  }, [i18n.language]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const visible = notifications.filter(n => {
    if (removing.has(n.id)) return false;
    if (filter === 'All')   return true;
    return n.category === FILTER_TO_CATEGORY[filter];
  });

  const unreadTotal = notifications.filter(n => !n.read).length;
  const badgeFor = (f: FilterType): number =>
    f === 'All'
      ? unreadTotal
      : notifications.filter(n => !n.read && n.category === FILTER_TO_CATEGORY[f]).length;

  // ── Shared pieces ─────────────────────────────────────────────────────────

  const StickyHeader = () => (
    <header className="sticky top-0 z-20 bg-white border-b border-gray-100 shrink-0 shadow-sm">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5">
          <button onClick={() => navigate(-1)}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          <div className="flex items-center gap-2">
            <h1 className="text-[22px] font-semibold text-[#111827] tracking-tight">
              {t('notifications.title', 'Notifications')}
            </h1>
            {unreadTotal > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 bg-red-500 text-white text-[11px] font-bold rounded-full flex items-center justify-center leading-none">
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            )}
          </div>
        </div>
        {unreadTotal > 0 && (
          <button onClick={handleMarkAllAsRead}
            className="flex items-center gap-1.5 text-xs font-semibold text-green-600 hover:text-green-700 px-3 py-1.5 rounded-xl hover:bg-green-50 transition-colors">
            <CheckCheck className="w-3.5 h-3.5" />
            {t('notifications.markAllRead', 'Mark all read')}
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1.5 overflow-x-auto py-2.5 px-4" style={{ scrollbarWidth: 'none' }}>
        {FILTERS.map(f => {
          const count  = badgeFor(f);
          const active = filter === f;
          return (
            <button key={f} onClick={() => setFilter(f)}
              className={[
                'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl whitespace-nowrap flex-shrink-0',
                'text-xs font-semibold transition-all duration-150',
                active ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
              ].join(' ')}
            >
              {t(`notifications.filters.${f.toLowerCase()}`, f)}
              {count > 0 && (
                <span className={[
                  'text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center leading-none',
                  active ? 'bg-white/25 text-white' : 'bg-red-500 text-white',
                ].join(' ')}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );

  const ListBody = () => (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
      {loading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} />)}

      {!loading && error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 rounded-2xl text-red-600 text-sm border border-red-100">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span className="flex-1">{t('notifications.error', 'Failed to load notifications.')}</span>
          <button onClick={load} className="text-xs font-semibold underline underline-offset-2">
            {t('notifications.retry', 'Retry')}
          </button>
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <div className="flex flex-col items-center py-20 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
            <BellOff className="w-7 h-7 text-gray-300" />
          </div>
          <p className="text-sm font-semibold text-gray-700">
            {t('notifications.emptyState.title', "You're all caught up!")}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {t('notifications.emptyState.description', 'No notifications here.')}
          </p>
        </div>
      )}

      {!loading && !error && visible.map(n => {
        const { title, message } = translate(n);
        return (
          <NotificationRow key={n.id} n={n} title={title} message={message}
            timeAgo={timeAgo(n.created_at)} isSelected={n.id === selectedNotifId}
            onRead={handleMarkAsRead} onDelete={handleDelete} onTap={handleTap} />
        );
      })}
    </div>
  );

  // ── MOBILE ────────────────────────────────────────────────────────────────
  if (!isDesktop) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col pb-20" style={{ maxWidth: '100vw', overflowX: 'hidden' }}>
        <StickyHeader />
        <ListBody />
        <BottomNavigation />
      </div>
    );
  }

  // ── DESKTOP: 70/30 split ──────────────────────────────────────────────────
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Left panel — 70% when no panel selected, 60% when panel open */}
      <div
        className="flex flex-col overflow-hidden border-r border-gray-200 transition-all duration-300"
        style={{ width: selectedOrderId ? '60%' : '70%' }}
      >
        <StickyHeader />
        <ListBody />
      </div>

      {/* Right panel */}
      <div
        className="flex flex-col overflow-hidden bg-white transition-all duration-300"
        style={{ width: selectedOrderId ? '40%' : '30%' }}
      >
        {selectedOrderId ? (
          <OrderDetailsPage
            embedded={true}
            embeddedOrderId={selectedOrderId}
            onClose={() => { setSelectedOrderId(null); setSelectedNotifId(null); }}
          />
        ) : (
          <RightPlaceholder />
        )}
      </div>
    </div>
  );
}