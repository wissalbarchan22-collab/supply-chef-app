import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit } from 'lucide-react';
import { useSelectedCurrency } from '../../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../../utils/currency';
import { OrderService, OrderWithDetails, OrderItem as ServiceOrderItem } from '../../../../lib/services/orders';
import {
  OrderStatus, ORDER_STATUS_STYLES, ORDER_STATUS_LABELS, ORDER_TIMELINE_STEPS,
  ORDER_TIMELINE_LABELS, TIMELINE_SPECIAL_BANNERS, SUPPLIER_ACTIONS, SUPPLIER_WAITING_STATUSES,
  getTimelineIndex, OrderAction, DISPUTE_RESOLUTION_OPTIONS
} from '../../../../constants/orderConstants';
import { useTranslation } from 'react-i18next';

interface OrderItem {
  id: string; name: string; quantity: number; original_quantity?: number;
  unit: string; price: number; product_tva?: number;
}

interface TvaBreakdownEntry { rate: number; base: number; amount: number; }

interface OrderWithTva extends OrderWithDetails { tva_breakdown?: TvaBreakdownEntry[]; }

interface Props { embedded?: boolean; orderId?: string; onClose?: () => void; }

const calcFromItems = (items: OrderItem[]) => {
  const sub = items.reduce((s, i) => s + i.quantity * i.price, 0);
  const hasTva = items.some(i => i.product_tva != null && i.product_tva > 0);
  if (!hasTva) return { sub, vat: 0, total: sub };
  const vat = items.reduce((s, i) => {
    const rate = (i.product_tva ?? 0) / 100;
    return s + i.quantity * i.price * rate;
  }, 0);
  return { sub, vat, total: sub + vat };
};

const buildBreakdownFromItems = (items: OrderItem[]): TvaBreakdownEntry[] => {
  const map: Record<string, { base: number; amount: number }> = {};
  items.forEach(item => {
    const rate = item.product_tva ?? 0, base = item.quantity * item.price, amount = base * (rate / 100);
    const key = rate.toString();
    if (map[key]) { map[key].base += base; map[key].amount += amount; }
    else map[key] = { base, amount };
  });
  return Object.entries(map)
    .map(([rateStr, { base, amount }]) => ({ rate: parseFloat(rateStr), base: Math.round(base * 100) / 100, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => a.rate - b.rate);
};

const resolveTvaBreakdown = (order: OrderWithTva, items: OrderItem[]): TvaBreakdownEntry[] => {
  if (order.tva_breakdown && order.tva_breakdown.length > 0) return order.tva_breakdown;
  return buildBreakdownFromItems(items);
};

function TvaBreakdownFooter({ sub, breakdown, orderVat, currency, large = false }: {
  sub: number; breakdown: TvaBreakdownEntry[]; orderVat: number; currency: string; large?: boolean;
}) {
  const { t } = useTranslation();
  const fmt = (n: number) => formatPrice(n, currency);
  const totalVat     = breakdown.length > 0 ? breakdown.reduce((s, e) => s + e.amount, 0) : orderVat;
  const displayTotal = sub + totalVat;

  return (
    <div style={{ paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
        <span>{t('supplierOrderDetails.tva.subtotalHT')}</span><span>{fmt(sub)}</span>
      </div>
      {breakdown.length > 0 ? breakdown.map(entry => (
        <div key={entry.rate} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
          <span style={{ paddingLeft: 10, borderLeft: '2px solid #E2E8F0' }}>
            {t('supplierOrderDetails.tva.rateOnBase', { rate: entry.rate, base: fmt(entry.base) })}
          </span>
          <span>{fmt(entry.amount)}</span>
        </div>
      )) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B' }}>
          <span>{t('supplierOrderDetails.tva.label')}</span><span>{fmt(orderVat)}</span>
        </div>
      )}
      {breakdown.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748B', fontWeight: 600 }}>
          <span>{t('supplierOrderDetails.tva.totalTva')}</span><span>{fmt(totalVat)}</span>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: large ? 17 : 18, fontWeight: 900, color: '#1E293B', paddingTop: 8, borderTop: '2px solid #E2E8F0', marginTop: 4, fontFamily: "'Playfair Display', serif" }}>
        <span>{t('supplierOrderDetails.tva.totalTTC')}</span><span>{fmt(displayTotal)}</span>
      </div>
    </div>
  );
}

function Pill({ id }: { id: OrderStatus }) {
  const s = ORDER_STATUS_STYLES[id];
  if (!s) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 999, fontSize: 11, fontWeight: 700, letterSpacing: '0.02em', background: s.bg, color: s.color, border: `1.5px solid ${s.border}`, whiteSpace: 'nowrap' }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
      {s.name}
    </span>
  );
}

function Timeline({ statusId, compact = false }: { statusId: OrderStatus; compact?: boolean }) {
  const special = TIMELINE_SPECIAL_BANNERS[statusId];
  if (special) {
    return (
      <div style={{ background: special.bg, border: `1.5px solid ${special.color}40`, borderRadius: 12, padding: '10px 16px', fontSize: 12, fontWeight: 700, color: special.color, textAlign: 'center' }}>{special.message}</div>
    );
  }
  const idx = getTimelineIndex(statusId);
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {ORDER_TIMELINE_STEPS.map((step, i) => {
        const done = i <= idx, active = i === idx, last = i === ORDER_TIMELINE_STEPS.length - 1;
        return (
          <div key={step} style={{ display: 'flex', alignItems: 'center', flex: last ? 0 : 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{ width: active ? (compact ? 20 : 28) : (compact ? 14 : 18), height: active ? (compact ? 20 : 28) : (compact ? 14 : 18), borderRadius: '50%', background: done ? (active ? '#10B981' : '#34D399') : '#E5E7EB', color: done ? 'white' : '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: active ? (compact ? 9 : 12) : (compact ? 7 : 9), fontWeight: 800, boxShadow: active ? '0 0 0 4px #D1FAE5,0 2px 8px rgba(16,185,129,0.3)' : 'none', transition: 'all 0.4s cubic-bezier(.34,1.56,.64,1)', flexShrink: 0 }}>
                {done ? '✓' : i + 1}
              </div>
              {!compact && (
                <span style={{ fontSize: 9, whiteSpace: 'nowrap', color: done ? '#10B981' : '#9CA3AF', fontWeight: active ? 800 : 500, letterSpacing: '0.03em' }}>{ORDER_TIMELINE_LABELS[step]}</span>
              )}
            </div>
            {!last && (
              <div style={{ flex: 1, height: 2, margin: compact ? '0 2px' : '0 4px', marginBottom: compact ? 0 : 16, background: i < idx ? 'linear-gradient(90deg,#34D399,#10B981)' : '#E5E7EB', borderRadius: 2, transition: 'background 0.5s ease' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function EditModal({ order, onSave, onClose, currency }: {
  order: OrderWithTva;
  onSave: (payload: { items: ServiceOrderItem[]; delivery_date: string; delivery_time: string; note?: string; }) => void;
  onClose: () => void;
  currency: string;
}) {
  const { t } = useTranslation();
  const fmt = (n: number) => formatPrice(n, currency);

  const [draftItems, setDraftItems] = useState<OrderItem[]>(
    order.items.map(i => ({ ...i, product_tva: (i as any).product_tva ?? undefined }))
  );
  const [deliveryDate, setDeliveryDate] = useState(
    order.delivery_date ? new Date(order.delivery_date).toISOString().split('T')[0] : ''
  );
  const [deliveryTime, setDeliveryTime] = useState(order.delivery_time || '');
  const [note, setNote] = useState(order.note || '');

  const { sub } = calcFromItems(draftItems);
  const breakdown = buildBreakdownFromItems(draftItems);

  const updateQty  = (id: string, val: string) =>
    setDraftItems(p => p.map(i => i.id === id ? { ...i, quantity: Math.max(0, parseInt(val) || 0) } : i));
  const removeItem = (id: string) => setDraftItems(p => p.filter(i => i.id !== id));

  const hasChanges =
    draftItems.length !== order.items.length ||
    draftItems.some((d, idx) => d.quantity !== order.items[idx]?.quantity) ||
    (order.delivery_date ? new Date(order.delivery_date).toISOString().split('T')[0] : '') !== deliveryDate ||
    (order.delivery_time || '') !== deliveryTime ||
    (order.note || '') !== note;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', zIndex: 500, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ background: 'white', borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 520, maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -30px 80px rgba(0,0,0,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display',serif" }}>{t('supplierOrderDetails.editModal.title')}</h3>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94A3B8' }}>{t('supplierOrderDetails.editModal.subtitle')}</p>
          </div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: '50%', border: '1.5px solid #E2E8F0', background: '#F8FAFC', cursor: 'pointer', fontSize: 16, color: '#64748B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 4 }}>
                  {t('supplierOrderDetails.editModal.deliveryDate')}
                </label>
                <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} style={{ width: '100%', border: '1.5px solid #E2E8F0', borderRadius: 8, padding: '7px 10px', fontSize: 13, color: '#1E293B', background: 'white', outline: 'none' }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 4 }}>
                  {t('supplierOrderDetails.editModal.deliveryTime')}
                </label>
                <input type="time" value={deliveryTime} onChange={e => setDeliveryTime(e.target.value)} style={{ width: '100%', border: '1.5px solid #E2E8F0', borderRadius: 8, padding: '7px 10px', fontSize: 13, color: '#1E293B', background: 'white', outline: 'none' }} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748B', display: 'block', marginBottom: 4 }}>
                {t('supplierOrderDetails.editModal.noteLabel')}
              </label>
              <textarea value={note} onChange={e => setNote(e.target.value)}
                placeholder={t('supplierOrderDetails.editModal.notePlaceholder')}
                style={{ width: '100%', minHeight: 60, border: '1.5px solid #E2E8F0', borderRadius: 8, padding: '7px 10px', fontSize: 13, color: '#1E293B', background: 'white', outline: 'none', resize: 'vertical' }} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 68px 52px 60px 28px', gap: '0 8px', padding: '6px 0', borderBottom: '2px solid #F1F5F9', marginBottom: 8 }}>
            {[
              t('supplierOrderDetails.table.item'), t('supplierOrderDetails.table.qty'),
              t('supplierOrderDetails.table.tva'), t('supplierOrderDetails.table.subtotal'), ''
            ].map((h, i) => (
              <span key={i} style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', textAlign: i > 0 ? 'center' : 'left' }}>{h}</span>
            ))}
          </div>
          {draftItems.map(item => {
            const orig    = order.items.find(i => i.id === item.id);
            const changed = !orig || item.quantity !== orig.quantity;
            const tvaRate = item.product_tva ?? null;
            return (
              <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 68px 52px 60px 28px', gap: '0 8px', padding: '12px 0', borderBottom: '1px solid #F8FAFC', alignItems: 'center', background: changed ? '#FFFBEB' : 'transparent', borderRadius: 8, paddingLeft: changed ? 8 : 0, paddingRight: changed ? 8 : 0, marginBottom: 2 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{item.name}</p>
                  <p style={{ margin: 0, fontSize: 10, color: changed ? '#F59E0B' : '#94A3B8' }}>
                    {changed && orig ? t('supplierOrderDetails.table.was', { qty: orig.quantity, unit: item.unit }) : item.unit}
                  </p>
                </div>
                <input type="number" min="0" value={item.quantity} onChange={e => updateQty(item.id, e.target.value)}
                  style={{ width: '100%', textAlign: 'center', border: `2px solid ${changed ? '#FDE68A' : '#E2E8F0'}`, borderRadius: 8, padding: '7px 4px', fontSize: 13, fontWeight: 700, color: changed ? '#D97706' : '#1E293B', background: changed ? '#FFFBEB' : 'white', outline: 'none' }} />
                <div style={{ textAlign: 'center' }}>
                  {tvaRate != null
                    ? <span style={{ display: 'inline-block', fontSize: 9, fontWeight: 700, background: '#F0FDF4', color: '#059669', border: '1px solid #A7F3D0', borderRadius: 6, padding: '2px 5px' }}>{tvaRate}%</span>
                    : <span style={{ fontSize: 10, color: '#CBD5E1' }}>—</span>}
                </div>
                <span style={{ fontSize: 12, color: '#64748B', textAlign: 'center' }}>{fmt(item.quantity * item.price)}</span>
                <button onClick={() => removeItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#FDA4AF', fontSize: 16, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
              </div>
            );
          })}
          <TvaBreakdownFooter sub={sub} breakdown={breakdown} orderVat={order.vat || 0} currency={currency} large />
          {hasChanges && (
            <div style={{ background: '#F0F9FF', border: '1.5px solid #BAE6FD', borderRadius: 12, padding: '10px 14px', marginTop: 12 }}>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#0284C7' }}>ℹ {t('supplierOrderDetails.editModal.approvalNote')}</p>
            </div>
          )}
        </div>
        <div style={{ padding: '16px 24px', borderTop: '1px solid #F1F5F9', display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: 14, border: '1.5px solid #E2E8F0', background: 'white', color: '#64748B', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
            {t('supplierOrderDetails.editModal.cancel')}
          </button>
          <button onClick={() => onSave({ items: draftItems as ServiceOrderItem[], delivery_date: deliveryDate, delivery_time: deliveryTime, note })} disabled={!hasChanges}
            style={{ flex: 2, padding: '14px', borderRadius: 14, border: 'none', background: hasChanges ? 'linear-gradient(135deg,#10B981,#059669)' : '#E2E8F0', color: hasChanges ? 'white' : '#94A3B8', fontSize: 13, fontWeight: 700, cursor: hasChanges ? 'pointer' : 'not-allowed', boxShadow: hasChanges ? '0 4px 16px rgba(16,185,129,0.35)' : 'none' }}>
            {t('supplierOrderDetails.editModal.saveApproval')}
          </button>
        </div>
      </div>
    </div>
  );
}

function ResolveDialog({ onResolve, onClose }: {
  onResolve: (choice: 'reship' | 'credit' | 'accept') => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<'reship' | 'credit' | 'accept' | null>(null);
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: 'white', borderRadius: 22, padding: 26, width: '100%', maxWidth: 320, boxShadow: '0 30px 80px rgba(0,0,0,0.25)' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display',serif" }}>
          {t('supplierOrderDetails.resolveDialog.title')}
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: 12, color: '#64748B' }}>{t('supplierOrderDetails.resolveDialog.subtitle')}</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {DISPUTE_RESOLUTION_OPTIONS.map(o => (
            <button key={o.id} onClick={() => setChoice(o.id as 'reship' | 'credit' | 'accept')}
              style={{ padding: '13px 16px', borderRadius: 14, border: `2px solid ${choice === o.id ? '#10B981' : '#E2E8F0'}`, background: choice === o.id ? '#F0FDF4' : 'white', cursor: 'pointer', textAlign: 'left', transition: 'all 0.2s' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 20 }}>{o.icon}</span>
                <div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: choice === o.id ? '#10B981' : '#1E293B' }}>{o.label}</p>
                  <p style={{ margin: 0, fontSize: 11, color: '#94A3B8' }}>{o.description}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '11px', borderRadius: 12, border: '1.5px solid #E2E8F0', background: 'white', color: '#64748B', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            {t('supplierOrderDetails.resolveDialog.cancel')}
          </button>
          <button onClick={() => choice && onResolve(choice)} disabled={!choice}
            style={{ flex: 2, padding: '11px', borderRadius: 12, border: 'none', background: choice ? 'linear-gradient(135deg,#10B981,#059669)' : '#E2E8F0', color: choice ? 'white' : '#94A3B8', fontSize: 13, fontWeight: 700, cursor: choice ? 'pointer' : 'not-allowed' }}>
            {t('supplierOrderDetails.resolveDialog.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

const SupplierOrderDetails: React.FC<Props> = ({ embedded = false, orderId: propOrderId, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: paramId } = useParams<{ id: string }>();
  const id = propOrderId ?? paramId;

  const { currency: defaultCurrency } = useSelectedCurrency();

  const [order,       setOrder]       = useState<OrderWithTva | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [isUpdating,  setIsUpdating]  = useState(false);
  const [toast,       setToast]       = useState('');
  const [showEdit,    setShowEdit]    = useState(false);
  const [showResolve, setShowResolve] = useState(false);
  const [sumOpen,     setSumOpen]     = useState(true);
  const [logOpen,     setLogOpen]     = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const currency = order?.currency || defaultCurrency || 'DH';
  const fmt = (n: number) => formatPrice(n, currency);

  const fetchOrder = useCallback(async (showLoading = true) => {
    if (!id) { setError(t('supplierOrderDetails.error.noId')); if (showLoading) setLoading(false); return; }
    if (showLoading) setLoading(true);
    try {
      const fetchedOrder = await OrderService.getOrderById(id);
      if (fetchedOrder) setOrder(fetchedOrder as OrderWithTva);
      else setError(t('supplierOrderDetails.error.notFound'));
    } catch (err: any) {
      setError(err.message || t('error.unexpected'));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    fetchOrder();
    const subscription = OrderService.subscribeToOrderItems(id!, () => fetchOrder(false));
    return () => { if (subscription?.unsubscribe) subscription.unsubscribe(); };
  }, [id, fetchOrder]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  }, []);

  const handleAction = useCallback(async (actionId: string, payload?: any) => {
    if (!order) return;
    if (actionId === 'resolve') { setShowResolve(true); return; }
    if (actionId === 'edit')    { setShowEdit(true);    return; }
    setIsUpdating(true);
    try {
      switch (actionId) {
        case 'confirm':
          await OrderService.updateOrderStatus(order.id, 'confirmed');
          notify(`🔔 ${order.business?.name} was notified — order confirmed`); break;
        case 'start_process':
          await OrderService.updateOrderStatus(order.id, 'processing');
          notify('🔔 Restaurant notified — order is being prepared'); break;
        case 'ship':
          await OrderService.updateOrderStatus(order.id, 'shipped');
          notify(`🔔 ${order.business?.name} notified — order is on the way`); break;
        case 'mark_delivered':
          await OrderService.updateOrderStatus(order.id, 'delivered');
          notify(`🔔 ${order.business?.name} notified — awaiting receipt confirmation`); break;
        case 'mark_partial':
          await OrderService.updateOrderStatus(order.id, 'partial_pending');
          notify('🔔 Restaurant notified — adjusting quantities'); break;
        case 'submit_qty':
          await OrderService.updateOrder(order.id, { status: 'partial_review' } as any, order.items);
          notify(`🔔 ${order.business?.name} notified — reviewing your submitted quantities`); break;
        case 'create_invoice':
          await OrderService.updateOrderStatus(order.id, 'invoiced');
          notify(`🔔 ${order.business?.name} notified — invoice sent`); break;
        case 'mark_paid':
          await OrderService.updateOrderStatus(order.id, 'paid');
          notify('🔔 Payment confirmed and restaurant notified'); break;
        case 'mark_disputed':
          await OrderService.updateOrderStatus(order.id, 'disputed');
          notify(`🔔 ${order.business?.name} notified — dispute flagged`); break;
        case 'resolve_dispute':
          if (payload) {
            if (payload === 'reship') await OrderService.updateOrderStatus(order.id, 'processing');
            else if (payload === 'credit' || payload === 'accept') await OrderService.updateOrderStatus(order.id, 'invoiced');
            const desc = payload === 'reship' ? 're-shipping items' : payload === 'credit' ? 'partial credit applied' : 'accepted as-is';
            notify(`🔔 Dispute resolved (${desc}), restaurant notified.`);
            setShowResolve(false);
          }
          break;
        case 'cancel_order':
          await OrderService.updateOrderStatus(order.id, 'canceled');
          notify(`🔔 ${order.business?.name} notified — order cancelled`); break;
        case 'send_reminder':
          await OrderService.sendPaymentReminder(order.id);
          notify('🔔 Payment reminder sent to restaurant.'); break;
        default:
          console.warn(`Unknown action: ${actionId}`);
      }
      await fetchOrder(false);
    } catch (err: any) {
      console.error('Action failed:', err);
      notify(`❌ Action failed: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  }, [order, notify, fetchOrder]);

  const handleSaveEdit = async (payload: { items: ServiceOrderItem[]; delivery_date: string; delivery_time: string; note?: string; }) => {
    if (!order) return;
    setIsUpdating(true);
    try {
      const { items, ...orderUpdatesPayload } = payload;
      const { created_at, business, supplier, items: oldItems, ...restOfOrderData } = order;
      const orderUpdates = {
        ...restOfOrderData, ...orderUpdatesPayload,
        status: 'edit_pending' as OrderStatus,
        order_snapshot: { delivery_date: order.delivery_date, delivery_time: order.delivery_time, note: order.note, subtotal: order.subtotal, vat: order.vat, total: order.total },
        item_snapshots: order.items,
      };
      await OrderService.updateOrder(order.id, orderUpdates as any, items);
      await fetchOrder(false);
      setShowEdit(false);
      notify('🔔 Order edit sent for approval — waiting for restaurant to respond');
    } catch (err: any) {
      console.error('Failed to save edit:', err);
      notify(`❌ Failed to save changes: ${err.message}`);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleItemEdit = useCallback((itemId: string, qty: number) => {
    if (order?.status !== 'partial_pending') return;
    setOrder(prev => {
      if (!prev?.items) return prev;
      return { ...prev, items: prev.items.map(i => i.id === itemId ? { ...i, quantity: qty } : i) };
    });
  }, [order?.status]);

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  const FontAndStyles = () => (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800;900&family=DM+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes spin    { to { transform: rotate(360deg); } }
        @keyframes toastIn { from{opacity:0;transform:translateY(-10px) scale(0.97)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        * { box-sizing: border-box; }
      `}</style>
    </>
  );

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: embedded ? '100%' : '100vh', background: embedded ? 'transparent' : '#F8FAFC' }}>
        <FontAndStyles />
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 40, height: 40, border: '3px solid #E2E8F0', borderTopColor: '#059669', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
          <p style={{ color: '#64748B', fontSize: 14, fontWeight: 500 }}>{t('supplierOrderDetails.loading')}</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: embedded ? '100%' : '100vh', background: embedded ? 'transparent' : '#F8FAFC', padding: 20 }}>
        <FontAndStyles />
        <div style={{ background: 'white', padding: 32, borderRadius: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.05)', textAlign: 'center', maxWidth: 400 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <h3 style={{ fontSize: 20, fontWeight: 700, color: '#1E293B', marginBottom: 8, fontFamily: "'Playfair Display', serif" }}>{t('supplierOrderDetails.error.title')}</h3>
          <p style={{ color: '#64748B', fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>{error || t('supplierOrderDetails.error.notFound')}</p>
          <button onClick={handleBack} style={{ background: '#059669', color: 'white', border: 'none', padding: '12px 24px', borderRadius: 12, fontWeight: 600, cursor: 'pointer' }}>{t('supplierOrderDetails.error.goBack')}</button>
        </div>
      </div>
    );
  }

  const orderItems = (order.items || []) as OrderItem[];
  const { sub }    = calcFromItems(orderItems);
  const breakdown  = resolveTvaBreakdown(order, orderItems);
  const status     = order.status.toLowerCase() as OrderStatus;
  const st         = ORDER_STATUS_STYLES[status] || ORDER_STATUS_STYLES.pending;
  const label      = ORDER_STATUS_LABELS[status]?.supplier || status;
  const actions          = SUPPLIER_ACTIONS[status] || [];
  const primaryActions   = actions.filter((a: OrderAction) => a.style === 'primary');
  const secondaryActions = actions.filter((a: OrderAction) => a.style === 'secondary');
  const dangerActions    = actions.filter((a: OrderAction) => a.style === 'danger');
  const editableBy = status === 'partial_pending' ? 'supplier' : null;
  const canEdit    = status === 'pending' || status === 'confirmed';

  // Delivery detail rows — shared between embedded and standalone
  const deliveryRows = [
    { icon: '📍', labelKey: 'supplierOrderDetails.delivery.address', value: order.business?.address || 'N/A' },
    { icon: '📅', labelKey: 'supplierOrderDetails.delivery.date',    value: order.delivery_date ? new Date(order.delivery_date).toLocaleDateString() : 'N/A' },
    { icon: '⏰', labelKey: 'supplierOrderDetails.delivery.arrival', value: order.delivery_time || 'N/A' },
  ];

  if (embedded) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: "'DM Sans', system-ui, sans-serif", overflow: 'hidden' }}>
        <FontAndStyles />
        {showEdit    && <EditModal order={order} onSave={handleSaveEdit} onClose={() => setShowEdit(false)} currency={currency} />}
        {showResolve && <ResolveDialog onResolve={c => handleAction('resolve_dispute', c)} onClose={() => setShowResolve(false)} />}

        <div style={{ borderBottom: '1px solid #E2E8F0', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, background: 'white' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button onClick={handleBack} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', color: '#374151' }}>
              <ArrowLeft size={18} />
            </button>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: '#94A3B8', fontWeight: 600 }}>#{order.id.substring(0, 8)}</p>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1E293B' }}>{order.business?.name || t('supplierOrderDetails.header.orderDetails')}</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pill id={status} />
            {canEdit && (
              <button onClick={() => handleAction('edit')} style={{ background: '#F1F5F9', border: '1.5px solid #E2E8F0', color: '#475569', padding: '5px 8px', borderRadius: 99, fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                <Edit size={12} />
              </button>
            )}
          </div>
        </div>

        {toast && (
          <div style={{ background: 'linear-gradient(135deg,#1E293B,#0F172A)', color: '#F1F5F9', padding: '9px 16px', fontSize: 11, fontWeight: 600, animation: 'toastIn 0.3s ease', flexShrink: 0 }}>
            {toast}
          </div>
        )}

        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px' }}>
          <div style={{ background: st.bg, border: `1.5px solid ${st.border}`, borderRadius: 10, padding: '8px 12px', marginBottom: 12 }}>
            <p style={{ margin: '0 0 8px', fontSize: 11, fontWeight: 700, color: st.color }}>{label}</p>
            <Timeline statusId={status} compact />
          </div>

          <div style={{ background: 'white', borderRadius: 14, border: '1px solid #E2E8F0', marginBottom: 12, overflow: 'hidden' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: '#1E293B', fontFamily: "'Playfair Display', serif" }}>
                {t('supplierOrderDetails.sections.orderSummary')}
              </p>
              <span style={{ fontSize: 11, color: '#94A3B8' }}>
                {t('supplierOrderDetails.sections.itemCount', { count: orderItems.length })}
              </span>
            </div>
            <div style={{ padding: '10px 14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 40px 50px 56px', gap: '0 6px', paddingBottom: 6, borderBottom: '1.5px solid #F1F5F9', marginBottom: 4 }}>
                {[
                  t('supplierOrderDetails.table.item'), t('supplierOrderDetails.table.qty'),
                  t('supplierOrderDetails.table.tva'), t('supplierOrderDetails.table.total')
                ].map((h, i) => (
                  <span key={h} style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', textAlign: i > 0 ? 'right' : 'left' }}>{h}</span>
                ))}
              </div>
              {orderItems.map(item => {
                const changed = item.quantity !== item.original_quantity;
                const canEditItem = editableBy === 'supplier';
                const tvaRate = item.product_tva ?? null;
                return (
                  <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 40px 50px 56px', gap: '0 6px', padding: '9px 0', borderBottom: '1px solid #F8FAFC', alignItems: 'center' }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#1E293B' }}>{item.name}</p>
                      <p style={{ margin: 0, fontSize: 10, color: changed ? '#F59E0B' : '#94A3B8' }}>
                        {changed ? t('supplierOrderDetails.table.was', { qty: item.original_quantity, unit: item.unit }) : item.unit}
                      </p>
                    </div>
                    {canEditItem ? (
                      <input type="number" min="0" value={item.quantity}
                        onChange={e => handleItemEdit(item.id, Math.min(item.original_quantity || 99999, Math.max(0, parseInt(e.target.value) || 0)))}
                        style={{ width: '100%', textAlign: 'right', border: '1.5px solid #FDE68A', borderRadius: 5, padding: '3px 4px', fontSize: 12, fontWeight: 700, color: '#D97706', background: '#FFFBEB', outline: 'none' }} />
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 700, color: changed ? '#D97706' : '#334155', textAlign: 'right' }}>{item.quantity}</span>
                    )}
                    <div style={{ textAlign: 'right' }}>
                      {tvaRate != null
                        ? <span style={{ fontSize: 9, fontWeight: 700, background: '#F0FDF4', color: '#059669', border: '1px solid #A7F3D0', borderRadius: 5, padding: '1px 4px' }}>{tvaRate}%</span>
                        : <span style={{ fontSize: 10, color: '#CBD5E1' }}>—</span>}
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#1E293B', textAlign: 'right' }}>{fmt((item as any).total_price || 0)}</span>
                  </div>
                );
              })}
              <TvaBreakdownFooter sub={sub} breakdown={breakdown} orderVat={order.vat || 0} currency={currency} />
            </div>
          </div>

          <div style={{ background: 'white', borderRadius: 14, border: '1px solid #E2E8F0', marginBottom: 12, overflow: 'hidden' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #F1F5F9' }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: '#1E293B', fontFamily: "'Playfair Display', serif" }}>
                {t('supplierOrderDetails.sections.deliveryDetails')}
              </p>
            </div>
            <div style={{ padding: '8px 14px' }}>
              {deliveryRows.map(({ icon, labelKey, value }, i, arr) => (
                <div key={labelKey} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: i < arr.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
                  <span style={{ fontSize: 15, flexShrink: 0 }}>{icon}</span>
                  <p style={{ margin: 0, fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', flexShrink: 0, width: 46 }}>{t(labelKey)}</p>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#334155', flex: 1 }}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {order.note && (
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '10px 14px', marginBottom: 12 }}>
              <p style={{ margin: '0 0 4px', fontSize: 10, fontWeight: 700, color: '#D97706', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {t('supplierOrderDetails.note.label')}
              </p>
              <p style={{ margin: 0, fontSize: 12, color: '#92400E', lineHeight: 1.5 }}>{order.note}</p>
            </div>
          )}

          {order.activity_log && (
            <div style={{ background: '#1E293B', borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>
              <button onClick={() => setLogOpen(s => !s)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 14px', background: 'none', border: 'none', cursor: 'pointer' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>📋</span>
                  <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 13, color: '#E2E8F0' }}>
                    {t('supplierOrderDetails.activityLog.title')}
                  </span>
                  <span style={{ background: '#334155', color: '#94A3B8', fontSize: 10, padding: '1px 6px', borderRadius: 999, fontWeight: 700 }}>
                    {(order.activity_log as any[]).length}
                  </span>
                </span>
                <span style={{ fontSize: 11, color: '#64748B' }}>{logOpen ? '▲' : '▼'}</span>
              </button>
              {logOpen && (
                <div style={{ padding: '0 14px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {[...(order.activity_log as any[])].reverse().map((e, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <span style={{ fontSize: 9, color: '#475569', whiteSpace: 'nowrap', paddingTop: 1, minWidth: 52, fontFamily: 'monospace' }}>{new Date(e.created_at).toLocaleTimeString()}</span>
                      <span style={{ fontSize: 9, fontWeight: 800, color: e.actor_type === 'supplier' ? '#A78BFA' : '#34D399', minWidth: 56, textTransform: 'uppercase' }}>[{e.actor_type}]</span>
                      <span style={{ fontSize: 10, color: '#CBD5E1', lineHeight: 1.4 }}>{e.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div style={{ height: actions.length > 0 ? 100 : 16 }} />
        </div>

        {actions.length > 0 && (
          <div style={{ borderTop: '1px solid #E2E8F0', padding: '12px 14px', background: 'white', flexShrink: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {(secondaryActions.length > 0 || primaryActions.length > 0) && (
                <div style={{ display: 'flex', gap: 7 }}>
                  {secondaryActions.map((a: OrderAction) => (
                    <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                      style={{ flex: 1, padding: '11px', borderRadius: 12, border: '1.5px solid #E2E8F0', background: '#F8FAFC', color: '#374151', fontSize: 12, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1 }}>
                      {a.label}
                    </button>
                  ))}
                  {primaryActions.map((a: OrderAction) => (
                    <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                      style={{ flex: 2, padding: '11px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#10B981,#059669)', color: 'white', fontSize: 12, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.6 : 1 }}>
                      {isUpdating ? t('supplierOrderDetails.actions.updating') : a.label}
                    </button>
                  ))}
                </div>
              )}
              {dangerActions.map((a: OrderAction) => (
                <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                  style={{ width: '100%', padding: '10px', borderRadius: 12, border: '1.5px solid #FECDD3', background: '#FFF1F2', color: '#EF4444', fontSize: 12, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1 }}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {actions.length === 0 && SUPPLIER_WAITING_STATUSES.includes(status) && (
          <div style={{ borderTop: '1px solid #BAE6FD', background: '#F0F9FF', padding: '12px 14px', textAlign: 'center', flexShrink: 0 }}>
            <span style={{ fontSize: 12, color: '#0284C7', fontWeight: 700 }}>
              {t('supplierOrderDetails.waiting', { name: order.business?.name || t('supplierOrderDetails.theRestaurant') })}
            </span>
          </div>
        )}
      </div>
    );
  }

  // STANDALONE
  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <FontAndStyles />
      {showEdit    && <EditModal order={order} onSave={handleSaveEdit} onClose={() => setShowEdit(false)} currency={currency} />}
      {showResolve && <ResolveDialog onResolve={c => handleAction('resolve_dispute', c)} onClose={() => setShowResolve(false)} />}

      <div style={{ background: 'white', borderBottom: '1px solid #E2E8F0', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 60, position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 1px 0 #F1F5F9' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={handleBack} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center' }}>
            <ArrowLeft size={22} />
          </button>
          <span style={{ fontSize: 18, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display', serif", letterSpacing: '-0.02em' }}>{order.supplier?.name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pill id={status} />
          {canEdit && (
            <button onClick={() => handleAction('edit')} title={t('supplierOrderDetails.header.editOrder')} style={{ background: '#F1F5F9', border: '1.5px solid #E2E8F0', color: '#475569', padding: '6px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Edit size={14} />
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div style={{ background: 'linear-gradient(135deg,#1E293B,#0F172A)', color: '#F1F5F9', padding: '11px 24px', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, animation: 'toastIn 0.35s ease', position: 'sticky', top: 60, zIndex: 99 }}>
          {toast}
        </div>
      )}

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '28px 20px 120px' }}>
        <div style={{ background: 'white', borderRadius: 20, border: '1px solid #E2E8F0', padding: '22px 24px', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', animation: 'fadeUp 0.4s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: 11, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {t('supplierOrderDetails.header.orderFrom')}
              </p>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display', serif", letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                {order.business?.name || t('supplierOrderDetails.header.unknownRestaurant')}
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94A3B8', fontFamily: 'monospace' }}>#{order.id.substring(0, 8)} · {new Date(order.created_at).toLocaleDateString()}</p>
            </div>
            <Pill id={status} />
          </div>
          <div style={{ background: st.bg, border: `1.5px solid ${st.border}`, borderRadius: 10, padding: '9px 14px', marginBottom: 18 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: st.color }}>{label}</p>
          </div>
          <Timeline statusId={status} />
        </div>

        <div style={{ background: 'white', borderRadius: 20, border: '1px solid #E2E8F0', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
          <button onClick={() => setSumOpen(s => !s)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: '18px 24px', textAlign: 'left' }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display', serif" }}>
              {t('supplierOrderDetails.sections.orderSummary')}
            </h2>
            <span style={{ color: '#94A3B8', fontSize: 13, transform: sumOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s' }}>▾</span>
          </button>
          {sumOpen && (
            <div style={{ padding: '0 24px 20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px 60px 68px', gap: '0 8px', padding: '8px 0', borderBottom: '2px solid #F1F5F9', marginBottom: 4 }}>
                {[
                  t('supplierOrderDetails.table.item'), t('supplierOrderDetails.table.qty'),
                  t('supplierOrderDetails.table.tva'), t('supplierOrderDetails.table.unitPrice'),
                  t('supplierOrderDetails.table.total')
                ].map((h, i) => (
                  <span key={h} style={{ fontSize: 9, color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', textAlign: i > 0 ? 'right' : 'left' }}>{h}</span>
                ))}
              </div>
              {orderItems.map(item => {
                const changed = item.quantity !== item.original_quantity;
                const canEditItem = editableBy === 'supplier';
                const tvaRate = item.product_tva ?? null;
                return (
                  <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px 60px 68px', gap: '0 8px', padding: '11px 0', borderBottom: '1px solid #F8FAFC', alignItems: 'center', background: changed ? '#FFFBEB' : 'transparent', borderRadius: 6, paddingLeft: changed ? 8 : 0, paddingRight: changed ? 8 : 0, marginBottom: 2 }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#1E293B' }}>{item.name}</p>
                      <p style={{ margin: 0, fontSize: 10, color: changed ? '#F59E0B' : '#94A3B8' }}>
                        {changed ? t('supplierOrderDetails.table.was', { qty: item.original_quantity, unit: item.unit }) : item.unit}
                      </p>
                    </div>
                    {canEditItem ? (
                      <input type="number" min="0" max={item.original_quantity} value={item.quantity}
                        onChange={e => handleItemEdit(item.id, Math.min(item.original_quantity || 99999, Math.max(0, parseInt(e.target.value) || 0)))}
                        style={{ width: '100%', textAlign: 'right', border: '1.5px solid #FDE68A', borderRadius: 6, padding: '4px 6px', fontSize: 13, fontWeight: 700, color: '#D97706', background: '#FFFBEB', outline: 'none' }} />
                    ) : (
                      <span style={{ fontSize: 13, fontWeight: 700, color: changed ? '#D97706' : '#334155', textAlign: 'right' }}>{item.quantity}</span>
                    )}
                    <div style={{ textAlign: 'right' }}>
                      {tvaRate != null
                        ? <span style={{ display: 'inline-block', fontSize: 9, fontWeight: 700, background: '#F0FDF4', color: '#059669', border: '1px solid #A7F3D0', borderRadius: 6, padding: '2px 6px' }}>{tvaRate}%</span>
                        : <span style={{ fontSize: 10, color: '#CBD5E1' }}>—</span>}
                    </div>
                    <span style={{ fontSize: 11, color: '#64748B', textAlign: 'right' }}>{fmt((item as any).unit_price || 0)}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1E293B', textAlign: 'right' }}>{fmt((item as any).total_price || 0)}</span>
                  </div>
                );
              })}
              <TvaBreakdownFooter sub={sub} breakdown={breakdown} orderVat={order.vat || 0} currency={currency} />
            </div>
          )}
        </div>

        <div style={{ background: 'white', borderRadius: 20, border: '1px solid #E2E8F0', padding: '18px 24px', marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 900, color: '#1E293B', fontFamily: "'Playfair Display', serif" }}>
            {t('supplierOrderDetails.sections.deliveryDetails')}
          </h2>
          <div style={{ background: '#F8FAFC', borderRadius: 12, border: '1px solid #F1F5F9', overflow: 'hidden' }}>
            {deliveryRows.map(({ icon, labelKey, value }, i, arr) => (
              <div key={labelKey} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: i < arr.length - 1 ? '1px solid #E2E8F0' : 'none' }}>
                <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0 }}>{icon}</span>
                <p style={{ margin: 0, fontSize: 10, color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', flexShrink: 0, width: 52 }}>{t(labelKey)}</p>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#334155', flex: 1 }}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        {order.activity_log && (
          <div style={{ background: '#1E293B', borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.12)' }}>
            <button onClick={() => setLogOpen(s => !s)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', background: 'none', border: 'none', cursor: 'pointer' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <span>📋</span>
                <span style={{ fontFamily: "'Playfair Display', serif", fontSize: 14, color: '#E2E8F0' }}>
                  {t('supplierOrderDetails.activityLog.title')}
                </span>
                <span style={{ background: '#334155', color: '#94A3B8', fontSize: 10, padding: '1px 7px', borderRadius: 999, fontWeight: 700 }}>
                  {(order.activity_log as any[]).length}
                </span>
              </span>
              <span style={{ fontSize: 11, color: '#64748B' }}>{logOpen ? '▲' : '▼'}</span>
            </button>
            {logOpen && (
              <div style={{ padding: '0 20px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[...(order.activity_log as any[])].reverse().map((e, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 10, color: '#475569', whiteSpace: 'nowrap', paddingTop: 1, minWidth: 60, fontFamily: 'monospace' }}>{new Date(e.created_at).toLocaleTimeString()}</span>
                    <span style={{ fontSize: 10, fontWeight: 800, color: e.actor_type === 'supplier' ? '#A78BFA' : '#34D399', minWidth: 64, textTransform: 'uppercase', letterSpacing: '0.04em' }}>[{e.actor_type}]</span>
                    <span style={{ fontSize: 11, color: '#CBD5E1', lineHeight: 1.4 }}>{e.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {actions.length > 0 && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'white', borderTop: '1px solid #E2E8F0', padding: '14px 20px', zIndex: 200, boxShadow: '0 -8px 30px rgba(0,0,0,0.08)' }}>
          <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(secondaryActions.length > 0 || primaryActions.length > 0) && (
              <div style={{ display: 'flex', gap: 8 }}>
                {secondaryActions.map((a: OrderAction) => (
                  <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                    style={{ flex: 1, padding: '13px', borderRadius: 14, border: '1.5px solid #E2E8F0', background: '#F8FAFC', color: '#374151', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1, transition: 'opacity 0.2s' }}>
                    {a.label}
                  </button>
                ))}
                {primaryActions.map((a: OrderAction) => (
                  <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                    style={{ flex: 2, padding: '13px', borderRadius: 14, border: 'none', background: 'linear-gradient(135deg,#10B981,#059669)', color: 'white', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.6 : 1, transition: 'opacity 0.2s' }}>
                    {isUpdating ? t('supplierOrderDetails.actions.updating') : a.label}
                  </button>
                ))}
              </div>
            )}
            {dangerActions.map((a: OrderAction) => (
              <button key={a.id} onClick={() => handleAction(a.id)} disabled={isUpdating}
                style={{ width: '100%', padding: '12px', borderRadius: 14, border: '1.5px solid #FECDD3', background: '#FFF1F2', color: '#EF4444', fontSize: 13, fontWeight: 700, cursor: isUpdating ? 'not-allowed' : 'pointer', opacity: isUpdating ? 0.5 : 1, transition: 'opacity 0.2s' }}>
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {actions.length === 0 && SUPPLIER_WAITING_STATUSES.includes(status) && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#F0F9FF', borderTop: '1px solid #BAE6FD', padding: '16px 20px', textAlign: 'center', zIndex: 200 }}>
          <span style={{ fontSize: 13, color: '#0284C7', fontWeight: 700 }}>
            {t('supplierOrderDetails.waitingStandalone', { name: order.business?.name || t('supplierOrderDetails.theRestaurant') })}
          </span>
        </div>
      )}
    </div>
  );
};

export default SupplierOrderDetails;