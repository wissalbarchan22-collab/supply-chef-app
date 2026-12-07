// src/constants/orderConstants.ts
// ─────────────────────────────────────────────────────────────────────────────
// STATUS VALUES ARE UNCHANGED — same 12 values already in the DB CHECK constraint.
// External (WhatsApp) orders use the same status strings.
// The UI branches on supplier.is_internal === false to show different
// labels, timeline, and action buttons — no DB migration required.
// ─────────────────────────────────────────────────────────────────────────────

export type OrderStatus =
  | 'pending'
  | 'edit_pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'partial_pending'
  | 'partial_review'
  | 'disputed'
  | 'invoiced'
  | 'paid'
  | 'canceled';

export interface StatusStyle {
  name: string;
  color: string;
  bg: string;
  border: string;
}

export const ORDER_STATUS_STYLES: Record<OrderStatus, StatusStyle> = {
  pending:         { name: 'Pending',             color: '#D97706', bg: '#FEF3C7', border: '#FDE68A' },
  edit_pending:    { name: 'Edit Pending',        color: '#0284C7', bg: '#E0F2FE', border: '#7DD3FC' },
  confirmed:       { name: 'Confirmed',           color: '#059669', bg: '#D1FAE5', border: '#6EE7B7' },
  processing:      { name: 'Processing',          color: '#2563EB', bg: '#DBEAFE', border: '#93C5FD' },
  shipped:         { name: 'Shipped',             color: '#7C3AED', bg: '#EDE9FE', border: '#C4B5FD' },
  delivered:       { name: 'Delivered',           color: '#0D9488', bg: '#CCFBF1', border: '#5EEAD4' },
  partial_pending: { name: 'Partial — Adjusting', color: '#EA580C', bg: '#FFEDD5', border: '#FDBA74' },
  partial_review:  { name: 'Partial — Review',    color: '#9333EA', bg: '#F3E8FF', border: '#D8B4FE' },
  disputed:        { name: 'Disputed',            color: '#DC2626', bg: '#FEE2E2', border: '#FCA5A5' },
  invoiced:        { name: 'Invoiced',            color: '#4338CA', bg: '#E0E7FF', border: '#A5B4FC' },
  paid:            { name: 'Paid',                color: '#059669', bg: '#D1FAE5', border: '#6EE7B7' },
  canceled:        { name: 'Canceled',            color: '#DC2626', bg: '#FEE2E2', border: '#FCA5A5' },
};

// ─── STATUS LABELS — internal orders (unchanged) ──────────────────────────────

export const ORDER_STATUS_LABELS: Record<OrderStatus, { supplier: string; restaurant: string }> = {
  pending:         { supplier: 'New Order — Action Required',                     restaurant: 'Awaiting Supplier Confirmation' },
  edit_pending:    { supplier: 'Order Edited — Awaiting Restaurant Approval',     restaurant: 'Supplier Edited Order — Review Changes' },
  confirmed:       { supplier: 'Order Confirmed',                                 restaurant: 'Order Confirmed ✓' },
  processing:      { supplier: 'Preparing Order',                                 restaurant: 'Being Prepared by Supplier' },
  shipped:         { supplier: 'Out for Delivery',                                restaurant: 'On The Way 🚚' },
  delivered:       { supplier: 'Delivered — Awaiting Restaurant Confirmation',    restaurant: 'Confirm Your Receipt' },
  partial_pending: { supplier: 'Partial Delivery — Adjust Quantities',            restaurant: 'Partial Delivery — Supplier Adjusting…' },
  partial_review:  { supplier: 'Partial Delivery — Awaiting Restaurant Approval', restaurant: 'Partial Delivery — Review & Approve Quantities' },
  disputed:        { supplier: 'Disputed — Action Required',                      restaurant: 'Issue Reported — Under Supplier Review' },
  invoiced:        { supplier: 'Invoice Sent — Awaiting Payment',                 restaurant: 'Invoice Received — Payment Due' },
  paid:            { supplier: 'Order Complete — Payment Received ✓',             restaurant: 'Order Complete — Payment Confirmed ✓' },
  canceled:        { supplier: 'Order Cancelled',                                 restaurant: 'Order Cancelled' },
};

// ─── STATUS LABELS — external (WhatsApp) orders ───────────────────────────────
// Same DB status values, different restaurant-facing copy.

export const EXT_ORDER_STATUS_LABELS: Partial<Record<OrderStatus, string>> = {
  pending:   '📲 Sent via WhatsApp — Awaiting Supplier Reply',
  confirmed: '📲 Supplier Confirmed ✓',
  canceled:  '📲 Cancelled by Supplier',
  delivered: '📲 Delivery Confirmed',
  invoiced:  '📲 Invoice Received — Payment Due',
  paid:      '📲 Order Complete — Payment Confirmed ✓',
};

// ─── TIMELINE — internal orders ───────────────────────────────────────────────

export const ORDER_TIMELINE_STEPS: OrderStatus[] = [
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'paid',
];

export const ORDER_TIMELINE_LABELS: Record<string, string> = {
  pending:    'Pending',
  confirmed:  'Confirmed',
  processing: 'Processing',
  shipped:    'Shipped',
  delivered:  'Delivered',
  paid:       'Paid',
};

// ─── TIMELINE — external (WhatsApp) orders ────────────────────────────────────
// Uses the same DB status values — only 5 steps, no processing/shipped.

export const EXT_ORDER_TIMELINE_STEPS: OrderStatus[] = [
  'pending', 'confirmed', 'delivered', 'invoiced', 'paid',
];

export const EXT_ORDER_TIMELINE_LABELS: Record<string, string> = {
  pending:   'Pending',
  confirmed: 'Confirmed',
  delivered: 'Delivered',
  invoiced:  'Invoiced',
  paid:      'Paid',
};

export const TIMELINE_SPECIAL_BANNERS: Partial<Record<OrderStatus, { bg: string; color: string; message: string }>> = {
  canceled:       { bg: '#FEE2E2', color: '#DC2626', message: '✕ Order Cancelled' },
  disputed:       { bg: '#FEF3C7', color: '#D97706', message: '⚠ Under Dispute' },
  partial_pending:{ bg: '#FFEDD5', color: '#EA580C', message: '📦 Partial Delivery — Supplier Adjusting Quantities' },
  partial_review: { bg: '#F3E8FF', color: '#9333EA', message: '📋 Partial Delivery — Restaurant Reviewing Quantities' },
  edit_pending:   { bg: '#E0F2FE', color: '#0284C7', message: '✏ Order Edited — Awaiting Restaurant Approval' },
};

export function getTimelineIndex(status: OrderStatus): number {
  if (status === 'invoiced') return ORDER_TIMELINE_STEPS.indexOf('delivered');
  return ORDER_TIMELINE_STEPS.indexOf(status as any);
}

export function getExtTimelineIndex(status: OrderStatus): number {
  return EXT_ORDER_TIMELINE_STEPS.indexOf(status);
}

// ─── ACTION BUTTON TYPES ──────────────────────────────────────────────────────

export type ActionStyle = 'primary' | 'secondary' | 'danger';

export interface OrderAction {
  id: string;
  label: string;
  style: ActionStyle;
}

// ─── SUPPLIER ACTIONS — internal (unchanged) ──────────────────────────────────

export const SUPPLIER_ACTIONS: Record<OrderStatus, OrderAction[]> = {
  pending:         [
    { id: 'confirm',        label: '✓ Confirm Order',     style: 'primary'   },
    { id: 'cancel_order',   label: '✕ Cancel Order',      style: 'danger'    },
  ],
  edit_pending:    [],
  confirmed:       [
    { id: 'start_process',  label: '⚙ Start Processing',  style: 'primary'   },
    { id: 'cancel_order',   label: '✕ Cancel Order',      style: 'danger'    },
  ],
  processing:      [{ id: 'ship',           label: '🚚 Ship Order',        style: 'primary'   }],
  shipped:         [
    { id: 'mark_delivered', label: '📦 Mark as Delivered', style: 'primary'   },
    { id: 'mark_partial',   label: '📦 Partial Delivery',  style: 'secondary' },
  ],
  delivered:       [
    { id: 'create_invoice', label: '🧾 Create Invoice',    style: 'primary'   },
    { id: 'mark_disputed',  label: '⚠ Mark as Disputed',  style: 'secondary' },
  ],
  partial_pending: [{ id: 'submit_qty',    label: '✓ Submit Quantities',  style: 'primary'   }],
  partial_review:  [],
  invoiced:        [
    { id: 'mark_paid',      label: '💳 Mark as Paid',      style: 'primary'   },
    { id: 'send_reminder',  label: '📩 Send Reminder',     style: 'secondary' },
  ],
  disputed:        [
    { id: 'resolve',        label: '✓ Resolve Dispute',    style: 'primary'   },
    { id: 'cancel_order',   label: '✕ Cancel Order',       style: 'danger'    },
  ],
  paid:            [],
  canceled:        [],
};

// ─── RESTAURANT ACTIONS — internal orders (unchanged) ─────────────────────────

export const RESTAURANT_ACTIONS: Record<OrderStatus, OrderAction[]> = {
  pending:         [{ id: 'cancel_r',        label: '✕ Cancel Order',       style: 'danger'    }],
  edit_pending:    [
    { id: 'accept_edit',    label: '✓ Accept Changes',     style: 'primary'   },
    { id: 'reject_edit',    label: '✕ Reject Changes',     style: 'danger'    },
  ],
  confirmed:       [],
  processing:      [],
  shipped:         [],
  delivered:       [
    { id: 'confirm_receipt',label: '✓ Confirm Receipt',    style: 'primary'   },
    { id: 'report_issue',   label: '⚠ Report Issue',       style: 'danger'    },
  ],
  partial_pending: [],
  partial_review:  [
    { id: 'approve_qty',    label: '✓ Approve Quantities', style: 'primary'   },
    { id: 'dispute_qty',    label: '⚠ Dispute Quantities', style: 'danger'    },
  ],
  disputed:        [{ id: 'add_note',        label: '+ Add Note',           style: 'secondary' }],
  invoiced:        [{ id: 'pay_now',         label: '💳 Pay Now',           style: 'primary'   }],
  paid:            [{ id: 'reorder',         label: '🔄 Reorder',           style: 'primary'   }],
  canceled:        [{ id: 'reorder',         label: '🔄 Place New Order',   style: 'primary'   }],
};

// ─── RESTAURANT ACTIONS — external (WhatsApp) orders ─────────────────────────
// Keyed by the same DB status values.
// All transitions are done by the restaurant (supplier replies on WhatsApp,
// restaurant manually advances the status in-app).

// ─── External (WhatsApp) order — restaurant action flow ──────────────────────
//
//  pending   → Restaurant can cancel before supplier acts on WhatsApp.
//              Supplier confirms/cancels directly on WhatsApp (webhook updates DB).
//
//  confirmed → Supplier confirmed on WhatsApp.
//              Restaurant sees "Confirm Delivery" button — taps when goods arrive.
//              This moves status to 'delivered'.
//
//  delivered → Restaurant sees "Mark as Invoiced" button.
//              This moves status to 'invoiced'.
//
//  invoiced  → Restaurant sees "Mark as Paid" button.
//              This moves status to 'paid'.
//
//  paid / canceled → Terminal, no further actions.
//
// ─────────────────────────────────────────────────────────────────────────────

export const EXT_RESTAURANT_ACTIONS: Record<OrderStatus, OrderAction[]> = {
  // Can cancel before supplier acts on WhatsApp
  pending:         [{ id: 'ext_cancel_r',  label: '✕ Cancel Order',        style: 'danger'  }],
  // Supplier confirmed on WhatsApp → restaurant confirms delivery
  confirmed:       [{ id: 'ext_deliver',   label: '📦 Confirm Delivery', style: 'primary' }],
  // Delivery confirmed → restaurant marks as invoiced
  delivered:       [{ id: 'ext_invoice',   label: '🧾 Mark as Invoiced', style: 'primary' }],
  // Invoiced → restaurant marks as paid
  invoiced:        [{ id: 'ext_pay',       label: '💳 Mark as Paid',     style: 'primary' }],
  canceled:        [],
  paid:            [],
  // Unreachable for external orders
  edit_pending:    [],
  processing:      [],
  shipped:         [],
  partial_pending: [],
  partial_review:  [],
  disputed:        [],
};

// ─── WAITING STATES ───────────────────────────────────────────────────────────

export const SUPPLIER_WAITING_STATUSES: OrderStatus[]   = ['edit_pending', 'partial_review'];
export const RESTAURANT_WAITING_STATUSES: OrderStatus[] = ['partial_pending'];

// ─── STATUS GROUPS ────────────────────────────────────────────────────────────

export const REVENUE_STATUSES: OrderStatus[] = ['delivered', 'partial_review', 'invoiced', 'paid'];

export const ACTIVE_STATUSES: OrderStatus[] = [
  'pending', 'edit_pending', 'confirmed', 'processing',
  'shipped', 'delivered', 'partial_pending', 'partial_review', 'disputed', 'invoiced',
];

export const TERMINAL_STATUSES: OrderStatus[] = ['paid', 'canceled'];

// ─── DISPUTE RESOLUTION OPTIONS ───────────────────────────────────────────────

export interface ResolutionOption {
  id: 'reship' | 'credit' | 'accept';
  icon: string;
  label: string;
  description: string;
}

export const DISPUTE_RESOLUTION_OPTIONS: ResolutionOption[] = [
  { id: 'reship', icon: '🚚', label: 'Re-ship Missing Items',  description: 'Send a new delivery for the disputed items' },
  { id: 'credit', icon: '💰', label: 'Apply Partial Credit',   description: 'Adjust invoice amount to reflect what was delivered' },
  { id: 'accept', icon: '✓',  label: 'Accept As-Is',           description: 'Both parties accept the delivery, proceed to invoice' },
];

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────

export const COLORS = {
  primary:    '#059669',
  danger:     '#DC2626',
  warning:    '#D97706',
  info:       '#2563EB',
  purple:     '#7C3AED',
  dark:       '#111827',
  text:       '#111827',
  textMuted:  '#9CA3AF',
  border:     '#F3F4F6',
  background: '#F9FAFB',
  white:      '#FFFFFF',
};

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };
export const RADIUS  = { sm: 6, md: 8, lg: 10, xl: 14, full: 999 };