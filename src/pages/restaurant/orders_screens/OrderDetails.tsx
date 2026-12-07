import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import {
  OrderService, OrderWithDetails, Order, OrderItem as ServiceOrderItem,
} from '../../../lib/services/orders';
import {
  OrderStatus, ORDER_STATUS_STYLES, ORDER_STATUS_LABELS, EXT_ORDER_STATUS_LABELS,
  ORDER_TIMELINE_STEPS, ORDER_TIMELINE_LABELS, EXT_ORDER_TIMELINE_STEPS, EXT_ORDER_TIMELINE_LABELS,
  TIMELINE_SPECIAL_BANNERS, RESTAURANT_ACTIONS, EXT_RESTAURANT_ACTIONS, RESTAURANT_WAITING_STATUSES,
  getTimelineIndex, getExtTimelineIndex,
} from '../../../constants/orderConstants';

// ─── Props ────────────────────────────────────────────────────────────────────

export interface OrderDetailsPageProps {
  embedded?: boolean;
  embeddedOrderId?: string;
  onClose?: () => void;
}

// ─── Internal types ───────────────────────────────────────────────────────────

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  original_quantity?: number;
  unit: string;
  price: number;
  product_tva?: number;
}

interface TvaBreakdownEntry { rate: number; base: number; amount: number; }

interface OrderWithSnapshot extends OrderWithDetails {
  order_snapshot?: Order;
  tva_breakdown?: TvaBreakdownEntry[];
  note?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const calc = (items: OrderItem[]) => {
  const sub = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const hasTvaData = items.some(i => i.product_tva != null && i.product_tva > 0);
  if (hasTvaData) {
    const vat = items.reduce((s, i) => s + i.quantity * i.price * ((i.product_tva ?? 0) / 100), 0);
    return { sub, vat, total: sub + vat };
  }
  return { sub, vat: 0, total: sub };
};

const buildBreakdownFromItems = (items: OrderItem[]): TvaBreakdownEntry[] => {
  const map: Record<string, { base: number; amount: number }> = {};
  items.forEach(item => {
    const rate = item.product_tva ?? 0;
    const base = item.quantity * item.price;
    const amount = base * (rate / 100);
    const key = rate.toString();
    if (map[key]) { map[key].base += base; map[key].amount += amount; }
    else map[key] = { base, amount };
  });
  return Object.entries(map)
    .map(([r, { base, amount }]) => ({ rate: parseFloat(r), base: Math.round(base * 100) / 100, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => a.rate - b.rate);
};

const resolveTvaBreakdown = (order: OrderWithSnapshot, items: OrderItem[]): TvaBreakdownEntry[] => {
  if (order.tva_breakdown && order.tva_breakdown.length > 0) return order.tva_breakdown;
  return buildBreakdownFromItems(items);
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function TvaBreakdownFooter({ sub, breakdown, orderVat, currency, total }: { sub: number; breakdown: TvaBreakdownEntry[]; orderVat: number; currency: string; total: number }) {
  const { t } = useTranslation();
  const totalVat = breakdown.length > 0 ? breakdown.reduce((s, e) => s + e.amount, 0) : orderVat;
  const displayTotal = sub + totalVat;
  return (
    <div style={{ paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
        <span>{t('restaurantOrderDetails.tva.subtotalHT')}</span><span>{formatPrice(sub, currency)}</span>
      </div>
      {breakdown.length > 0 ? breakdown.map(e => (
        <div key={e.rate} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
          <span style={{ paddingLeft: 10, borderLeft: '2px solid #E2E8F0' }}>
            {t('restaurantOrderDetails.tva.rateOnBase', { rate: e.rate, base: formatPrice(e.base, currency) })}
          </span>
          <span>{formatPrice(e.amount, currency)}</span>
        </div>
      )) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
          <span>{t('restaurantOrderDetails.tva.label')}</span><span>{formatPrice(orderVat, currency)}</span>
        </div>
      )}
      {breakdown.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B', fontWeight: 600 }}>
          <span>{t('restaurantOrderDetails.tva.totalTva')}</span><span>{formatPrice(totalVat, currency)}</span>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 700, color: '#1E293B', paddingTop: 10, borderTop: '2px solid #E2E8F0', marginTop: 4, fontFamily: "'Cormorant Garamond',serif" }}>
        <span>{t('restaurantOrderDetails.tva.totalTTC')}</span><span>{formatPrice(displayTotal, currency)}</span>
      </div>
    </div>
  );
}

function Pill({ id }: { id: OrderStatus }) {
  const s = ORDER_STATUS_STYLES[id];
  if (!s) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 13px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: s.bg, color: s.color, border: `1.5px solid ${s.border}`, whiteSpace: 'nowrap' }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }} />{s.name}
    </span>
  );
}

function InternalTimeline({ statusId }: { statusId: OrderStatus }) {
  const special = TIMELINE_SPECIAL_BANNERS[statusId];
  if (special) return (
    <div style={{ background: special.bg, border: `1.5px solid ${special.color}40`, borderRadius: 12, padding: '10px 16px', fontSize: 12, fontWeight: 700, color: special.color, textAlign: 'center' }}>
      {special.message}
    </div>
  );
  const idx = getTimelineIndex(statusId);
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {ORDER_TIMELINE_STEPS.map((step, i) => {
        const done = i <= idx, active = i === idx, last = i === ORDER_TIMELINE_STEPS.length - 1;
        return (
          <div key={step} style={{ display: 'flex', alignItems: 'center', flex: last ? 0 : 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ width: active ? 28 : 18, height: active ? 28 : 18, borderRadius: '50%', background: done ? (active ? '#059669' : '#34D399') : '#E5E7EB', color: done ? 'white' : '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: active ? 12 : 9, fontWeight: 800, boxShadow: active ? '0 0 0 5px #D1FAE5,0 4px 12px rgba(5,150,105,0.3)' : 'none', flexShrink: 0 }}>{done ? '✓' : i + 1}</div>
              <span style={{ fontSize: 9, whiteSpace: 'nowrap', color: done ? '#059669' : '#9CA3AF', fontWeight: active ? 800 : 500 }}>{ORDER_TIMELINE_LABELS[step]}</span>
            </div>
            {!last && <div style={{ flex: 1, height: 2, margin: '0 4px', marginBottom: 16, background: i < idx ? 'linear-gradient(90deg,#34D399,#059669)' : '#E5E7EB', borderRadius: 2 }} />}
          </div>
        );
      })}
    </div>
  );
}

function ExternalTimeline({ statusId }: { statusId: OrderStatus }) {
  const { t } = useTranslation();
  const special = TIMELINE_SPECIAL_BANNERS[statusId];
  if (special) return (
    <div style={{ background: special.bg, border: `1.5px solid ${special.color}40`, borderRadius: 12, padding: '10px 16px', fontSize: 12, fontWeight: 700, color: special.color, textAlign: 'center' }}>
      {special.message}
    </div>
  );
  const idx = getExtTimelineIndex(statusId);
  return (
    <>
      <div style={{ marginBottom: 10 }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#25D366', background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 999, padding: '2px 10px' }}>
          {t('restaurantOrderDetails.header.whatsappOrder')}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {EXT_ORDER_TIMELINE_STEPS.map((step, i) => {
          const done = i <= idx, active = i === idx, last = i === EXT_ORDER_TIMELINE_STEPS.length - 1;
          return (
            <div key={step} style={{ display: 'flex', alignItems: 'center', flex: last ? 0 : 1 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{ width: active ? 28 : 18, height: active ? 28 : 18, borderRadius: '50%', background: done ? (active ? '#059669' : '#34D399') : '#E5E7EB', color: done ? 'white' : '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: active ? 12 : 9, fontWeight: 800, boxShadow: active ? '0 0 0 5px #D1FAE5,0 4px 12px rgba(5,150,105,0.3)' : 'none', flexShrink: 0 }}>{done ? '✓' : i + 1}</div>
                <span style={{ fontSize: 9, whiteSpace: 'nowrap', color: done ? '#059669' : '#9CA3AF', fontWeight: active ? 800 : 500 }}>{EXT_ORDER_TIMELINE_LABELS[step]}</span>
              </div>
              {!last && <div style={{ flex: 1, height: 2, margin: '0 4px', marginBottom: 16, background: i < idx ? 'linear-gradient(90deg,#34D399,#059669)' : '#E5E7EB', borderRadius: 2 }} />}
            </div>
          );
        })}
      </div>
    </>
  );
}

function NoteModal({ onSubmit, onClose }: { onSubmit: (text: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)', zIndex: 500, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ background: 'white', borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 520, padding: '24px' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 700, color: '#1E293B', fontFamily: "'Cormorant Garamond',serif" }}>
          {t('restaurantOrderDetails.note.title')}
        </h3>
        <textarea value={text} onChange={e => setText(e.target.value)} placeholder={t('restaurantOrderDetails.note.placeholder')}
          style={{ width: '100%', borderRadius: 14, border: '1.5px solid #E2E8F0', padding: '14px', fontSize: 13, resize: 'none', minHeight: 100, boxSizing: 'border-box', marginBottom: 14, outline: 'none' }} />
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '13px', borderRadius: 14, border: '1.5px solid #E2E8F0', background: 'white', color: '#64748B', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            {t('restaurantOrderDetails.note.cancel')}
          </button>
          <button onClick={() => text.trim() && onSubmit(text)} disabled={!text.trim()}
            style={{ flex: 2, padding: '13px', borderRadius: 14, border: 'none', background: text.trim() ? 'linear-gradient(135deg,#059669,#047857)' : '#E2E8F0', color: text.trim() ? 'white' : '#94A3B8', fontSize: 13, fontWeight: 700, cursor: text.trim() ? 'pointer' : 'not-allowed' }}>
            {t('restaurantOrderDetails.note.submit')}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditPendingBanner({ order, currency }: { order: OrderWithSnapshot; currency: string }) {
  const { t } = useTranslation();
  const snap = order.order_snapshot;
  const itemSnaps: ServiceOrderItem[] | undefined = (order as any).item_snapshots;
  const currentItems = (order.items || []) as OrderItem[];
  const { sub: currentSub } = calc(currentItems);
  const currentBreakdown = resolveTvaBreakdown(order, currentItems);
  const currentVat = currentBreakdown.reduce((s, e) => s + e.amount, 0) || order.vat || 0;
  const currentTotal = currentSub + currentVat;
  const originalItems = itemSnaps as OrderItem[] | undefined;
  const originalTotal = originalItems ? (() => {
    const { sub } = calc(originalItems);
    const vat = originalItems.reduce((s, i) => s + i.quantity * i.price * ((i.product_tva ?? 0) / 100), 0);
    return sub + vat;
  })() : null;
  const dateChanged = snap && order.delivery_date !== snap.delivery_date;
  const timeChanged = snap && order.delivery_time !== snap.delivery_time;
  const changedItems = itemSnaps ? itemSnaps.filter(orig => { const updated = order.items?.find(i => i.id === orig.id); return !updated || updated.quantity !== orig.quantity; }) : [];
  const addedItems = itemSnaps ? (order.items || []).filter(item => !itemSnaps.some(s => s.id === item.id)) : [];
  const snapshotsMissing = !snap && !itemSnaps;

  return (
    <div style={{ background: '#F0F9FF', border: '1.5px solid #BAE6FD', borderRadius: 18, padding: '20px 22px', marginBottom: 16 }}>
      <p style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: '#0284C7', fontFamily: "'Cormorant Garamond',serif" }}>
        {t('restaurantOrderDetails.banners.editPending.title')}
      </p>
      <p style={{ margin: '0 0 14px', fontSize: 12, color: '#0369A1', lineHeight: 1.5 }}>
        {t('restaurantOrderDetails.banners.editPending.subtitle')}
      </p>
      {snapshotsMissing && (
        <div style={{ background: '#FEF3C7', border: '1.5px solid #FDE68A', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#92400E', fontWeight: 600, marginBottom: 12 }}>
          {t('restaurantOrderDetails.banners.editPending.noDetails')}
        </div>
      )}
      {(dateChanged || timeChanged) && (
        <div style={{ background: 'white', borderRadius: 12, border: '1px solid #BAE6FD', overflow: 'hidden', marginBottom: 12 }}>
          <div style={{ padding: '8px 14px', borderBottom: '1px solid #E0F2FE' }}><span style={{ fontSize: 9, color: '#7DD3FC', fontWeight: 700, textTransform: 'uppercase' }}>{t('restaurantOrderDetails.banners.editPending.deliveryChanges')}</span></div>
          {dateChanged && <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', padding: '10px 14px' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{t('restaurantOrderDetails.delivery.date')}</span><div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}><span style={{ fontSize: 12, color: '#94A3B8', textDecoration: 'line-through' }}>{new Date(snap!.delivery_date).toLocaleDateString()}</span><span>→</span><span style={{ fontSize: 13, fontWeight: 800, color: '#10B981' }}>{new Date(order.delivery_date).toLocaleDateString()}</span></div></div>}
          {timeChanged && <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', padding: '10px 14px' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{t('restaurantOrderDetails.delivery.arrival')}</span><div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}><span style={{ fontSize: 12, color: '#94A3B8', textDecoration: 'line-through' }}>{snap!.delivery_time}</span><span>→</span><span style={{ fontSize: 13, fontWeight: 800, color: '#10B981' }}>{order.delivery_time}</span></div></div>}
        </div>
      )}
      {(changedItems.length > 0 || addedItems.length > 0) && itemSnaps && (
        <div style={{ background: 'white', borderRadius: 12, border: '1px solid #BAE6FD', overflow: 'hidden', marginBottom: 12 }}>
          <div style={{ padding: '8px 14px', borderBottom: '1px solid #E0F2FE' }}><span style={{ fontSize: 9, color: '#7DD3FC', fontWeight: 700, textTransform: 'uppercase' }}>{t('restaurantOrderDetails.banners.editPending.itemChanges')}</span></div>
          {changedItems.map((orig: ServiceOrderItem) => { const updated = order.items?.find(i => i.id === orig.id); return <div key={orig.id} style={{ display: 'grid', gridTemplateColumns: '1fr 130px', padding: '10px 14px', borderBottom: '1px solid #F0F9FF' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{orig.name}</span><div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>{!updated ? <span style={{ fontSize: 12, fontWeight: 700, color: '#EF4444' }}>{t('restaurantOrderDetails.banners.editPending.removed')}</span> : <><span style={{ fontSize: 12, color: '#94A3B8', textDecoration: 'line-through' }}>{orig.quantity} {orig.unit}</span><span>→</span><span style={{ fontSize: 13, fontWeight: 800, color: updated.quantity < orig.quantity ? '#EF4444' : '#10B981' }}>{updated.quantity} {updated.unit}</span></>}</div></div>; })}
          {addedItems.map(item => <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 130px', padding: '10px 14px' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{item.name}</span><div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}><span style={{ fontSize: 12, fontWeight: 700, color: '#10B981' }}>{t('restaurantOrderDetails.banners.editPending.added')}</span><span style={{ fontSize: 13, fontWeight: 800, color: '#10B981' }}>{item.quantity} {item.unit}</span></div></div>)}
        </div>
      )}
      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #BAE6FD' }}>
        {originalTotal !== null && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#0369A1', marginBottom: 3 }}><span>{t('restaurantOrderDetails.banners.editPending.originalTotal')}</span><span style={{ fontWeight: 600 }}>{formatPrice(originalTotal, currency)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, color: '#0284C7', fontFamily: "'Cormorant Garamond',serif" }}><span>{t('restaurantOrderDetails.banners.editPending.newTotal')}</span><span>{formatPrice(currentTotal, currency)}</span></div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

const OrderDetailsPage: React.FC<OrderDetailsPageProps> = ({ embedded = false, embeddedOrderId, onClose }) => {
  const { t }               = useTranslation();
  const routerNavigate      = useNavigate();
  const params              = useParams<{ id: string }>();
  const { currency: defaultCurrency } = useSelectedCurrency();
  const id = embeddedOrderId ?? params.id;

  const [order,      setOrder]      = useState<OrderWithSnapshot | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toast,      setToast]      = useState('');
  const [showNote,   setShowNote]   = useState(false);
  const [sumOpen,    setSumOpen]    = useState(true);
  const [logOpen,    setLogOpen]    = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const currency = (order as any)?.currency || defaultCurrency || 'DH';

  const fetchOrder = useCallback(async (showLoading = true) => {
    if (!id) { setError(t('restaurantOrderDetails.error.noId')); setLoading(false); return; }
    if (showLoading) setLoading(true);
    try {
      const fetched = await OrderService.getOrderById(id);
      if (fetched) setOrder(fetched as OrderWithSnapshot);
      else setError(t('restaurantOrderDetails.error.notFound'));
    } catch (err: any) { setError(err.message || t('error.unexpected')); }
    finally { if (showLoading) setLoading(false); }
  }, [id, t]);

  useEffect(() => {
    fetchOrder();
    const sub = OrderService.subscribeToOrderItems(id!, () => fetchOrder(false));
    return () => { (sub as any)?.then?.((s: any) => s?.unsubscribe?.()); };
  }, [id, fetchOrder]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  }, []);

  // ─── ACTION HANDLER ────────────────────────────────────────────────────────
  const handleAction = useCallback(async (actionId: string) => {
    if (!order) return;
    if (actionId === 'add_note') { setShowNote(true); return; }
    setIsUpdating(true);
    try {
      if (actionId.startsWith('ext_')) {

        const extMap: Record<string, OrderStatus> = {
          ext_cancel_r: 'canceled',
          ext_deliver:  'delivered',
          ext_invoice:  'invoiced',
          ext_pay:      'paid',
        };
        const newStatus = extMap[actionId];

        if (newStatus) {
          // ── OPTION B: Auto-confirm bridge ──────────────────────────────────
          // External WhatsApp suppliers often deliver physically without ever
          // clicking "Confirm" in the WhatsApp chat. This leaves the order
          // stuck at "pending", which blocks the restaurant from marking it
          // "delivered" and prevents inventory from being updated.
          //
          // When the restaurant taps "Mark as Delivered" on a pending external
          // order we silently run:  pending → confirmed → delivered
          // in sequence. Both transitions are recorded by the service so the
          // activity log and timeline remain accurate.
          // ──────────────────────────────────────────────────────────────────
          if (
            actionId === 'ext_deliver' &&
            order.status.toLowerCase() === 'pending'
          ) {
            // Step 1 of 2 — silently confirm on behalf of supplier
            await OrderService.updateExternalOrderStatus(order.id, 'confirmed');

            // Give the backend a moment to commit the first write before the
            // second arrives. Adjust or remove this if your service handles
            // rapid sequential updates atomically.
            await new Promise<void>(res => setTimeout(res, 350));
          }
          // ── End auto-confirm bridge ────────────────────────────────────────

          // Step 2 (or only step when already confirmed) — apply target status
          await OrderService.updateExternalOrderStatus(order.id, newStatus);

          const labels: Record<string, string> = {
            canceled:  t('restaurantOrderDetails.actions.canceled'),
            delivered: t('restaurantOrderDetails.actions.delivered'),
            invoiced:  t('restaurantOrderDetails.actions.invoiced'),
            paid:      t('restaurantOrderDetails.actions.paid'),
          };
          notify(labels[newStatus] ?? `Order updated to ${newStatus}.`);
        }

      } else {
        // Internal orders — completely unchanged
        switch (actionId) {
          case 'cancel_r':        await OrderService.updateOrderStatus(order.id, 'canceled');  notify(t('restaurantOrderDetails.actions.canceled'));        break;
          case 'accept_edit':     await OrderService.updateOrder(order.id, { status: 'confirmed', order_snapshot: null, item_snapshots: null } as any, order.items); notify(t('restaurantOrderDetails.actions.changesAccepted')); break;
          case 'reject_edit': {
            const snap = order.order_snapshot;
            const itemSnaps: ServiceOrderItem[] | undefined = (order as any).item_snapshots;
            if (snap && itemSnaps) await OrderService.updateOrder(order.id, { delivery_date: snap.delivery_date, delivery_time: snap.delivery_time, status: 'confirmed', order_snapshot: null, item_snapshots: null } as any, itemSnaps);
            else await OrderService.updateOrderStatus(order.id, 'confirmed');
            notify(t('restaurantOrderDetails.actions.changesRejected')); break;
          }
          case 'confirm_receipt': await OrderService.updateOrderStatus(order.id, 'invoiced');  notify(t('restaurantOrderDetails.actions.receiptConfirmed')); break;
          case 'report_issue':    await OrderService.updateOrderStatus(order.id, 'disputed');  notify(t('restaurantOrderDetails.actions.issueReported'));    break;
          case 'approve_qty':     await OrderService.approvePartialDelivery(order.id);         notify(t('restaurantOrderDetails.actions.qtyApproved'));      break;
          case 'dispute_qty':     await OrderService.updateOrderStatus(order.id, 'disputed');  notify(t('restaurantOrderDetails.actions.qtyDisputed'));      break;
          case 'reorder':         notify(t('restaurantOrderDetails.actions.reorderSoon')); return;
          default:                console.warn('Unknown action:', actionId);
        }
      }
      await fetchOrder(false);
    } catch { notify(t('restaurantOrderDetails.actions.actionFailed')); }
    finally { setIsUpdating(false); }
  }, [order, fetchOrder, notify, t]);

  const handleNoteSubmit = async (text: string) => {
    if (!order) return;
    try {
      await OrderService.addNoteToOrder(order.id, text, 'restaurant');
      notify(t('restaurantOrderDetails.note.sent'));
      setShowNote(false);
      await fetchOrder(false);
    } catch { notify(t('restaurantOrderDetails.note.sendFailed')); }
  };

  // Loading state
  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: embedded ? 200 : '100vh', background: '#F8FAFC' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 40, height: 40, border: '3px solid #E2E8F0', borderTopColor: '#059669', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: '#64748B', fontSize: 14 }}>{t('restaurantOrderDetails.loading')}</p>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    </div>
  );

  // Error state
  if (error || !order) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: embedded ? 200 : '100vh', background: '#F8FAFC', padding: 20 }}>
      <div style={{ background: 'white', padding: 32, borderRadius: 24, textAlign: 'center', maxWidth: 400 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
        <p style={{ color: '#64748B', fontSize: 14, marginBottom: 24 }}>{error || t('restaurantOrderDetails.error.notFound')}</p>
        {!embedded && (
          <button onClick={() => routerNavigate('/orders')} style={{ background: '#059669', color: 'white', border: 'none', padding: '12px 24px', borderRadius: 12, fontWeight: 600, cursor: 'pointer' }}>
            {t('restaurantOrderDetails.error.backToOrders')}
          </button>
        )}
      </div>
    </div>
  );

  const orderItems  = (order.items || []) as OrderItem[];
  const { sub }     = calc(orderItems);
  const breakdown   = resolveTvaBreakdown(order, orderItems);
  const totalVat    = breakdown.length > 0 ? breakdown.reduce((s, e) => s + e.amount, 0) : (order.vat || 0);
  const total       = sub + totalVat;
  const status      = order.status.toLowerCase() as OrderStatus;
  const st          = ORDER_STATUS_STYLES[status] || ORDER_STATUS_STYLES.pending;
  const isExternal  = order.supplier?.is_internal === false;

  // ── For external orders: also expose ext_deliver when still pending ────────
  // We read the raw actions from constants as before, then — only for external
  // pending orders — inject ext_deliver if it isn't already present, so the
  // restaurant always has a path to mark delivery even when the supplier never
  // confirmed on WhatsApp.
  const rawActions = isExternal
    ? (EXT_RESTAURANT_ACTIONS[status] || [])
    : (RESTAURANT_ACTIONS[status] || []);

  const actions = (() => {
    if (isExternal && status === 'pending') {
      const hasDeliver = rawActions.some((a: any) => a.id === 'ext_deliver');
      if (!hasDeliver) {
        return [
          {
            id:    'ext_deliver',
            label: t('restaurantOrderDetails.actions.markDelivered', 'Mark as Delivered'),
            style: 'primary',
          },
          ...rawActions,
        ];
      }
    }
    return rawActions;
  })();

  const statusLabel = isExternal
    ? (EXT_ORDER_STATUS_LABELS[status] ?? ORDER_STATUS_LABELS[status]?.restaurant ?? status)
    : (ORDER_STATUS_LABELS[status]?.restaurant ?? status);
  const showActionBar = actions.length > 0 || (!isExternal && RESTAURANT_WAITING_STATUSES.includes(status));

  const innerContent = (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700;800&family=DM+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}} @keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}} *{box-sizing:border-box;}`}</style>

      {showNote && <NoteModal onSubmit={handleNoteSubmit} onClose={() => setShowNote(false)} />}

      {/* ── Sticky header ── */}
      <div style={{ background: 'white', borderBottom: '1px solid #E2E8F0', padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56, position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 1px 0 #F1F5F9', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {!embedded && (
            <button onClick={() => routerNavigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex' }}>
              <ArrowLeft size={22} />
            </button>
          )}
          <div style={{ width: 32, height: 32, borderRadius: 8, background: isExternal ? 'linear-gradient(135deg,#25D366,#128C7E)' : 'linear-gradient(135deg,#059669,#047857)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
            {isExternal ? '📲' : '🍽'}
          </div>
          <span style={{ fontSize: 18, fontWeight: 700, color: '#1E293B', fontFamily: "'Cormorant Garamond',serif", whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: embedded ? 140 : 260 }}>
            {order.business?.name || t('restaurantOrderDetails.header.yourRestaurant')}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill id={status} />
          {embedded && onClose && (
            <button onClick={onClose} style={{ background: '#F1F5F9', border: 'none', borderRadius: 8, padding: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', marginLeft: 4 }}>
              <X size={15} color="#64748B" />
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{ background: 'linear-gradient(135deg,#1E293B,#0F172A)', color: '#F1F5F9', padding: '10px 20px', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, animation: 'toastIn 0.35s ease', position: 'sticky', top: 56, zIndex: 99, flexShrink: 0 }}>
          {toast}
        </div>
      )}

      {/* ── Scrollable body ── */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: embedded ? '16px 16px 0' : '28px 20px 0', maxWidth: embedded ? '100%' : 680, margin: '0 auto', width: '100%' }}>

        {/* Status card + timeline */}
        <div style={{ background: 'white', borderRadius: 22, border: '1px solid #E2E8F0', padding: '20px', marginBottom: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', animation: 'fadeUp 0.4s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ margin: '0 0 3px', fontSize: 10, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {t('restaurantOrderDetails.header.orderFrom')}
              </p>
              <h1 style={{ margin: 0, fontSize: embedded ? 22 : 30, fontWeight: 700, color: '#1E293B', fontFamily: "'Cormorant Garamond',serif", lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {order.supplier?.name || t('restaurantOrderDetails.header.supplier')}
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 11, color: '#94A3B8', fontFamily: 'monospace' }}>
                #{order.id.substring(0, 8)} · {new Date(order.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>
          <div style={{ background: st.bg, border: `1.5px solid ${st.border}`, borderRadius: 12, padding: '9px 14px', marginBottom: 18 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: st.color }}>{statusLabel}</p>
          </div>

          {/* ── Pending-but-deliverable hint (external orders only) ─────────────
              Shown when the order is still "pending" because the WhatsApp
              supplier never confirmed. Lets the restaurant know they can still
              tap "Mark as Delivered" — the system will auto-confirm first.     */}
          {isExternal && status === 'pending' && (
            <div style={{
              background: '#FFF7ED',
              border: '1.5px solid #FED7AA',
              borderRadius: 10,
              padding: '10px 14px',
              marginBottom: 14,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
            }}>
              <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>📦</span>
              <p style={{ margin: 0, fontSize: 12, color: '#C2410C', fontWeight: 600, lineHeight: 1.55 }}>
                {t(
                  'restaurantOrderDetails.banners.extSupplierNotConfirmed',
                  'The supplier has not confirmed this order on WhatsApp yet. ' +
                  'If the goods have already been delivered, tap "Mark as Delivered" — ' +
                  'the system will confirm and record the delivery in one step.',
                )}
              </p>
            </div>
          )}

          {isExternal ? <ExternalTimeline statusId={status} /> : <InternalTimeline statusId={status} />}
        </div>

        {!isExternal && status === 'edit_pending'   && <EditPendingBanner order={order} currency={currency} />}

        {!isExternal && status === 'partial_review' && (
          <div style={{ background: '#FAF5FF', border: '1.5px solid #E9D5FF', borderRadius: 18, padding: '20px 22px', marginBottom: 16 }}>
            <p style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: '#9333EA', fontFamily: "'Cormorant Garamond',serif" }}>
              {t('restaurantOrderDetails.banners.partialReview.title')}
            </p>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6B21A8', lineHeight: 1.5 }}>
              {t('restaurantOrderDetails.banners.partialReview.subtitle')}
            </p>
            <div style={{ background: 'white', borderRadius: 12, border: '1px solid #E9D5FF', overflow: 'hidden' }}>
              {order.items?.filter(i => i.quantity !== i.original_quantity).map(item => (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 14px', borderBottom: '1px solid #FAF5FF' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{item.name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 12, color: '#94A3B8', textDecoration: 'line-through' }}>{item.original_quantity} {item.unit}</span>
                    <span>→</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: '#EA580C' }}>{item.quantity} {item.unit}</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, color: '#9333EA', fontFamily: "'Cormorant Garamond',serif" }}>
              <span>{t('restaurantOrderDetails.banners.partialReview.adjustedTotal')}</span>
              <span>{formatPrice(total, currency)}</span>
            </div>
          </div>
        )}

        {status === 'invoiced' && (
          <div style={{ background: isExternal ? 'linear-gradient(135deg,#EDE9FE,#DDD6FE)' : 'linear-gradient(135deg,#EEF2FF,#E0E7FF)', border: `1.5px solid ${isExternal ? '#C4B5FD' : '#C7D2FE'}`, borderRadius: 18, padding: '22px', marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <p style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: isExternal ? '#7C3AED' : '#4F46E5', fontFamily: "'Cormorant Garamond',serif" }}>
                  {t('restaurantOrderDetails.banners.invoiced.title')}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: isExternal ? '#6D28D9' : '#4338CA' }}>
                  {t('restaurantOrderDetails.banners.invoiced.subtitle')}
                </p>
              </div>
              <div style={{ background: 'white', border: `1.5px solid ${isExternal ? '#C4B5FD' : '#C7D2FE'}`, borderRadius: 12, padding: '10px 16px', textAlign: 'right', minWidth: 110 }}>
                <p style={{ margin: '0 0 2px', fontSize: 10, color: isExternal ? '#7C3AED' : '#6366F1', fontWeight: 600, textTransform: 'uppercase' }}>{t('restaurantOrderDetails.banners.invoiced.due')}</p>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: isExternal ? '#7C3AED' : '#4F46E5', fontFamily: "'Cormorant Garamond',serif" }}>{formatPrice(total, currency)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Order items table */}
        <div style={{ background: 'white', borderRadius: 22, border: '1px solid #E2E8F0', marginBottom: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <button onClick={() => setSumOpen(s => !s)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: '18px 20px' }}>
            <h2 style={{ margin: 0, fontSize: embedded ? 17 : 20, fontWeight: 700, color: '#1E293B', fontFamily: "'Cormorant Garamond',serif" }}>
              {t('restaurantOrderDetails.sections.orderSummary')}
            </h2>
            <span style={{ color: '#94A3B8', fontSize: 13, transform: sumOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s' }}>▾</span>
          </button>
          {sumOpen && (
            <div style={{ padding: '0 20px 20px', overflowX: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 44px 60px 60px 68px', gap: '0 6px', padding: '8px 0', borderBottom: '2px solid #F1F5F9', marginBottom: 6, minWidth: 320 }}>
                {[t('restaurantOrderDetails.table.item'), t('restaurantOrderDetails.table.qty'), t('restaurantOrderDetails.table.unitPrice'), t('restaurantOrderDetails.table.tva'), t('restaurantOrderDetails.table.total')]
                  .map((h, i) => <span key={h} style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', textAlign: i > 0 ? 'right' : 'left' }}>{h}</span>)}
              </div>
              <div style={{ minWidth: 320 }}>
                {orderItems.map(item => {
                  const itemSnaps: ServiceOrderItem[] | undefined = (order as any).item_snapshots;
                  let original_quantity = item.original_quantity;
                  if (status === 'edit_pending' && itemSnaps) { const snap = itemSnaps.find((s: ServiceOrderItem) => s.id === item.id); if (snap) original_quantity = snap.quantity; }
                  const changed = original_quantity !== undefined && item.quantity !== original_quantity;
                  const tvaRate = item.product_tva ?? null;
                  return (
                    <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 44px 60px 60px 68px', gap: '0 6px', padding: '10px 6px', borderBottom: '1px solid #F8FAFC', alignItems: 'center', background: changed ? '#FFFBEB' : 'transparent', borderRadius: 8, marginBottom: 2 }}>
                      <div>
                        <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#1E293B' }}>{item.name}</p>
                        {changed
                          ? <p style={{ margin: 0, fontSize: 10, color: '#F59E0B' }}>{t('restaurantOrderDetails.table.ordered', { qty: original_quantity, unit: item.unit })}</p>
                          : <p style={{ margin: 0, fontSize: 10, color: '#94A3B8' }}>{item.unit}</p>}
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 700, color: changed ? '#D97706' : '#334155', textAlign: 'right' }}>{item.quantity}</span>
                      <span style={{ fontSize: 10, color: '#64748B', textAlign: 'right' }}>{formatPrice(item.price, currency)}</span>
                      <span style={{ textAlign: 'right' }}>
                        {tvaRate != null
                          ? <span style={{ display: 'inline-block', fontSize: 9, fontWeight: 700, background: '#F0FDF4', color: '#059669', border: '1px solid #A7F3D0', borderRadius: 6, padding: '2px 5px' }}>{tvaRate}%</span>
                          : <span style={{ fontSize: 10, color: '#CBD5E1' }}>—</span>}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#1E293B', textAlign: 'right' }}>{formatPrice(item.quantity * item.price, currency)}</span>
                    </div>
                  );
                })}
              </div>
              <TvaBreakdownFooter sub={sub} breakdown={breakdown} orderVat={order.vat || 0} total={total} currency={currency} />
            </div>
          )}
        </div>

        {/* Delivery details */}
        <div style={{ background: 'white', borderRadius: 22, border: '1px solid #E2E8F0', padding: '18px 20px', marginBottom: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: embedded ? 17 : 20, fontWeight: 700, color: '#1E293B', fontFamily: "'Cormorant Garamond',serif" }}>
            {t('restaurantOrderDetails.sections.deliveryDetails')}
          </h2>
          <div style={{ background: '#F8FAFC', borderRadius: 14, border: '1px solid #F1F5F9', overflow: 'hidden' }}>
            {[
              { icon: '📍', labelKey: 'restaurantOrderDetails.delivery.address', value: order.business?.address || 'N/A' },
              { icon: '📅', labelKey: 'restaurantOrderDetails.delivery.date',    value: order.delivery_date ? new Date(order.delivery_date).toLocaleDateString() : 'N/A' },
              { icon: '⏰', labelKey: 'restaurantOrderDetails.delivery.arrival', value: order.delivery_time || 'N/A' },
            ].map(({ icon, labelKey, value }, i, arr) => (
              <div key={labelKey} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', borderBottom: i < arr.length - 1 || (order.note && order.note.trim()) ? '1px solid #E2E8F0' : 'none' }}>
                <span style={{ fontSize: 18 }}>{icon}</span>
                <p style={{ margin: 0, fontSize: 10, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', width: 52 }}>{t(labelKey)}</p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#334155', flex: 1 }}>{value}</p>
              </div>
            ))}
            {order.note && order.note.trim().length > 0 && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '13px 16px', background: '#FFFBEB' }}>
                <span style={{ fontSize: 18 }}>📝</span>
                <p style={{ margin: 0, fontSize: 10, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', width: 52, paddingTop: 2 }}>{t('restaurantOrderDetails.delivery.note')}</p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: '#78350F', flex: 1, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{order.note}</p>
              </div>
            )}
          </div>
        </div>

        {/* Activity log */}
        {order.activity_log && (
          <div style={{ background: '#1E293B', borderRadius: 20, overflow: 'hidden', marginBottom: 16 }}>
            <button onClick={() => setLogOpen(s => !s)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', background: 'none', border: 'none', cursor: 'pointer' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14 }}>📋</span>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#E2E8F0', fontFamily: "'Cormorant Garamond',serif" }}>
                  {t('restaurantOrderDetails.activityLog.title')}
                </span>
                <span style={{ background: '#334155', color: '#64748B', fontSize: 10, padding: '1px 8px', borderRadius: 999, fontWeight: 700 }}>
                  {order.activity_log.length}
                </span>
              </span>
              <span style={{ fontSize: 12, color: '#64748B' }}>{logOpen ? '▲' : '▼'}</span>
            </button>
            {logOpen && (
              <div style={{ padding: '4px 20px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[...(order.activity_log as any[])].reverse().map((e, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10 }}>
                    <span style={{ fontSize: 10, color: '#475569', whiteSpace: 'nowrap', minWidth: 56, fontFamily: 'monospace' }}>{new Date(e.created_at).toLocaleTimeString()}</span>
                    <span style={{ fontSize: 10, fontWeight: 800, color: e.actor_type === 'supplier' ? '#A78BFA' : '#34D399', minWidth: 64 }}>[{e.actor_type}]</span>
                    <span style={{ fontSize: 11, color: '#CBD5E1', lineHeight: 1.5 }}>{e.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div style={{ height: 16 }} />
      </div>

      {/* ── Action bar ── */}
      {showActionBar && (
        <div style={{ position: 'sticky', bottom: 0, background: 'white', borderTop: '1px solid #E2E8F0', padding: '12px 16px', zIndex: 200, boxShadow: '0 -6px 24px rgba(0,0,0,0.07)', flexShrink: 0 }}>
          {actions.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(actions.some((a: any) => a.style === 'primary') || actions.some((a: any) => a.style === 'secondary')) && (
                <div style={{ display: 'flex', gap: 8 }}>
                  {actions.filter((a: any) => a.style === 'secondary').map((a: any) => (
                    <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                      style={{ flex: 1, padding: '12px', borderRadius: 14, border: '1.5px solid #E2E8F0', background: '#F8FAFC', color: '#374151', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1 }}>
                      {a.label}
                    </button>
                  ))}
                  {actions.filter((a: any) => a.style === 'primary').map((a: any) => (
                    <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                      style={{ flex: 1, padding: '12px', borderRadius: 14, border: 'none', background: 'linear-gradient(135deg,#059669,#047857)', color: 'white', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.6 : 1, boxShadow: '0 4px 16px rgba(5,150,105,0.35)' }}>
                      {isUpdating ? t('restaurantOrderDetails.actions.updating') : a.label}
                    </button>
                  ))}
                </div>
              )}
              {actions.filter((a: any) => a.style === 'danger').map((a: any) => (
                <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                  style={{ width: '100%', padding: '11px', borderRadius: 14, border: '1.5px solid #FECDD3', background: '#FFF1F2', color: '#EF4444', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1 }}>
                  {a.label}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '4px 0' }}>
              <span style={{ fontSize: 13, color: '#94A3B8', fontWeight: 600 }}>
                {t('restaurantOrderDetails.waiting', { name: order.supplier?.name || t('restaurantOrderDetails.header.supplier') })}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );

  if (embedded) return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: '#F8FAFC', fontFamily: "'DM Sans',system-ui,sans-serif" }}>
      {innerContent}
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', fontFamily: "'DM Sans',system-ui,sans-serif", display: 'flex', flexDirection: 'column' }}>
      {innerContent}
    </div>
  );
};

export default OrderDetailsPage;