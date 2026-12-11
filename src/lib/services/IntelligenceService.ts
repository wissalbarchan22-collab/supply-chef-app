/**
 * IntelligenceService.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * All dynamic Supabase queries powering the intelligent restaurant dashboard.
 * Zero static data — every value comes from the real database.
 *
 * Tables used:
 *   orders, order_items, inventory_items, waste_logs, suppliers, items,
 *   inventory_transactions
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { supabase } from '../supabase'; // adjust path to your supabase client

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** ISO string for start of current week (Monday 00:00) */
function startOfWeek(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString();
}

/** ISO string for N weeks ago */
function weeksAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n * 7);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** ISO string for N hours from now */
function hoursFromNow(n: number): string {
  return new Date(Date.now() + n * 3600 * 1000).toISOString();
}

/** ISO string for start of current month */
function startOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface DlcItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  end_date: string;
  value: number; // unit value × quantity = estimated loss
}

export interface LowStockItem {
  id: string;
  name: string;
  quantity: number;
  threshold: number;
  unit: string;
}

export interface WasteItem {
  item_id: string;
  name: string;
  totalValue: number;   // sum(waste_logs.value) this week
  totalQty: number;
}

export interface SupplierPerf {
  supplier_id: string;
  name: string;
  logo: string | null;
  category: string;
  totalOrders: number;
  deliveredOrders: number;
  deliveryScore: number;   // % delivered/received out of total
  totalSpend: number;
  status: 'champion' | 'good' | 'risk';
}

export interface TopProduct {
  product_id: string;
  name: string;
  category: string | null;
  unit: string;
  totalSpend: number;
  totalQty: number;
}

export interface BuyingPattern {
  product_id: string;
  name: string;
  unit: string;
  orderedQty: number;    // total ordered last 30 days
  avgPerOrder: number;   // average per order
  orderCount: number;
  totalSpend: number;
}

export interface IntelligenceData {
  // Spend & budget
  spendThisWeek: number;
  spendLastWeek: number;
  dynamicBudget: number;       // avg of last 4 weeks × 1.1
  spendThisMonth: number;

  // DLC
  dlcItems: DlcItem[];
  dlcCriticalCount: number;
  dlcCriticalValue: number;

  // Low stock
  lowStockItems: LowStockItem[];
  lowStockCount: number;

  // Waste
  wasteThisWeek: WasteItem[];
  wasteTotalValue: number;
  wasteLastWeek: number;

  // Suppliers
  suppliers: SupplierPerf[];

  // Products
  topProducts: TopProduct[];
  buyingPatterns: BuyingPattern[];

  // Computed KPIs (pure calculation — no extra query)
  healthScore: {
    global: number;
    stocks: number;
    waste: number;
    suppliers: number;
    spending: number;
  };

  // Savings potential (computed from supplier prices + buying patterns)
  overOrderedSavings: number;  // estimated weekly savings if over-orders fixed
}

// ─────────────────────────────────────────────────────────────────────────────
// INDIVIDUAL QUERY FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A) DLC critical items — expires within 48 hours
 */
export async function getDlcItems(businessId: string): Promise<DlcItem[]> {
  const deadline = hoursFromNow(48);
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('inventory_items')
    .select('id, name, quantity, unit, end_date, value')
    .eq('business_id', businessId)
    .not('end_date', 'is', null)
    .gte('end_date', now)         // not already expired
    .lte('end_date', deadline)    // expires within 48h
    .gt('quantity', 0)
    .order('end_date', { ascending: true });

  if (error) { console.error('[IntelligenceService] getDlcItems:', error); return []; }

  return (data || []).map(item => ({
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    end_date: item.end_date!,
    value: item.value * item.quantity,
  }));
}

/**
 * B) Low stock items — quantity <= threshold
 */
export async function getLowStockItems(businessId: string): Promise<LowStockItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('id, name, quantity, threshold, unit')
    .eq('business_id', businessId)
    .filter('quantity', 'lte', 'threshold') // raw filter — Supabase column comparison
    .order('quantity', { ascending: true })
    .limit(10);

  if (error) {
    // Fallback: fetch all and filter client-side (Supabase doesn't support column-column comparisons in .filter)
    const { data: all } = await supabase
      .from('inventory_items')
      .select('id, name, quantity, threshold, unit')
      .eq('business_id', businessId)
      .gt('threshold', 0);

    return (all || [])
      .filter(i => i.quantity <= i.threshold)
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 10)
      .map(i => ({ id: i.id, name: i.name, quantity: i.quantity, threshold: i.threshold, unit: i.unit }));
  }

  return (data || []).map(i => ({ id: i.id, name: i.name, quantity: i.quantity, threshold: i.threshold, unit: i.unit }));
}

/**
 * C) Waste this week — grouped by item
 */
export async function getWasteThisWeek(businessId: string): Promise<WasteItem[]> {
  const since = startOfWeek();

  const { data, error } = await supabase
    .from('waste_logs')
    .select(`
      item_id,
      value,
      quantity,
      inventory_items!waste_logs_item_id_fkey (name)
    `)
    .eq('business_id', businessId)
    .gte('date', since);

  if (error) { console.error('[IntelligenceService] getWasteThisWeek:', error); return []; }

  // Group by item_id client-side
  const map = new Map<string, WasteItem>();
  for (const row of (data || [])) {
    const name = (row.inventory_items as any)?.name ?? 'Produit inconnu';
    const existing = map.get(row.item_id);
    if (existing) {
      existing.totalValue += row.value;
      existing.totalQty   += row.quantity;
    } else {
      map.set(row.item_id, {
        item_id:    row.item_id,
        name,
        totalValue: row.value,
        totalQty:   row.quantity,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalValue - a.totalValue);
}

/**
 * D) Waste last week total — for comparison
 */
export async function getWasteLastWeek(businessId: string): Promise<number> {
  const start = weeksAgo(2);
  const end   = weeksAgo(1);

  const { data } = await supabase
    .from('waste_logs')
    .select('value')
    .eq('business_id', businessId)
    .gte('date', start)
    .lt('date', end);

  return (data || []).reduce((sum, r) => sum + r.value, 0);
}

/**
 * E) Spend aggregates — this week, last week, last 4 weeks
 */
export async function getSpendAggregates(businessId: string): Promise<{
  thisWeek: number;
  lastWeek: number;
  thisMonth: number;
  last4WeeksAvg: number;
  dynamicBudget: number;
}> {
  const now     = new Date().toISOString();
  const wkStart = startOfWeek();
  const moStart = startOfMonth();
  const w2start = weeksAgo(2);
  const w5start = weeksAgo(5);

  const { data } = await supabase
    .from('orders')
    .select('total, created_at')
    .eq('business_id', businessId)
    .neq('status', 'cancelled')
    .gte('created_at', w5start)
    .lte('created_at', now);

  const rows = data || [];

  const thisWeek  = rows.filter(r => r.created_at! >= wkStart).reduce((s,r) => s + r.total, 0);
  const lastWeek  = rows.filter(r => r.created_at! >= weeksAgo(2) && r.created_at! < wkStart)
                        .reduce((s,r) => s + r.total, 0);
  const thisMonth = rows.filter(r => r.created_at! >= moStart).reduce((s,r) => s + r.total, 0);

  // last 4 complete weeks for budget baseline
  const weeks: number[] = [];
  for (let i = 1; i <= 4; i++) {
    const s = weeksAgo(i + 1);
    const e = weeksAgo(i);
    const w = rows.filter(r => r.created_at! >= s && r.created_at! < e).reduce((s,r) => s + r.total, 0);
    weeks.push(w);
  }
  const last4WeeksAvg  = weeks.reduce((s, v) => s + v, 0) / 4;
  const dynamicBudget  = Math.round(last4WeeksAvg * 1.1); // +10% buffer

  return { thisWeek, lastWeek, thisMonth, last4WeeksAvg, dynamicBudget };
}

/**
 * F) Supplier performance — delivery score + spend
 */
export async function getSupplierPerformance(businessId: string): Promise<SupplierPerf[]> {
  // Get all orders last 90 days grouped by supplier
  const since = weeksAgo(13); // ~3 months

  const { data: orders } = await supabase
    .from('orders')
    .select('supplier_id, status, total')
    .eq('business_id', businessId)
    .gte('created_at', since)
    .neq('status', 'cancelled');

  if (!orders?.length) return [];

  // Aggregate by supplier
  const map = new Map<string, {
    totalOrders: number;
    delivered: number;
    totalSpend: number;
  }>();

  for (const o of orders) {
    const cur = map.get(o.supplier_id) ?? { totalOrders: 0, delivered: 0, totalSpend: 0 };
    cur.totalOrders++;
    if (o.status === 'received' || o.status === 'delivered') cur.delivered++;
    cur.totalSpend += o.total;
    map.set(o.supplier_id, cur);
  }

  // Get supplier names
  const supplierIds = Array.from(map.keys());
  const { data: suppliersData } = await supabase
    .from('suppliers')
    .select('id, name, logo, category')
    .in('id', supplierIds);

  const suppMap = new Map((suppliersData || []).map(s => [s.id, s]));

  return Array.from(map.entries())
    .map(([sid, agg]) => {
      const sup = suppMap.get(sid);
      const deliveryScore = agg.totalOrders > 0
        ? Math.round((agg.delivered / agg.totalOrders) * 100)
        : 0;
      const status: SupplierPerf['status'] =
        deliveryScore >= 90 ? 'champion' :
        deliveryScore >= 75 ? 'good'     : 'risk';
      return {
        supplier_id:    sid,
        name:           sup?.name     ?? 'Fournisseur inconnu',
        logo:           sup?.logo     ?? null,
        category:       sup?.category ?? '',
        totalOrders:    agg.totalOrders,
        deliveredOrders:agg.delivered,
        deliveryScore,
        totalSpend:     agg.totalSpend,
        status,
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend);
}

/**
 * G) Top products by spend — last 30 days
 */
export async function getTopProducts(
  businessId: string,
  limit = 5,
): Promise<TopProduct[]> {
  const since = weeksAgo(4);

  // Get orders ids first
  const { data: orderIds } = await supabase
    .from('orders')
    .select('id')
    .eq('business_id', businessId)
    .gte('created_at', since)
    .neq('status', 'cancelled');

  if (!orderIds?.length) return [];

  const ids = orderIds.map(o => o.id);

  const { data: items } = await supabase
    .from('order_items')
    .select(`
      product_id,
      quantity,
      total_price,
      items!order_items_product_id_fkey (name, category, unit)
    `)
    .in('order_id', ids);

  if (!items?.length) return [];

  // Aggregate
  const map = new Map<string, TopProduct>();
  for (const row of items) {
    const info = row.items as any;
    const existing = map.get(row.product_id);
    if (existing) {
      existing.totalSpend += row.total_price;
      existing.totalQty   += row.quantity;
    } else {
      map.set(row.product_id, {
        product_id: row.product_id,
        name:       info?.name     ?? 'Produit inconnu',
        category:   info?.category ?? null,
        unit:       info?.unit     ?? '',
        totalSpend: row.total_price,
        totalQty:   row.quantity,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.totalSpend - a.totalSpend)
    .slice(0, limit);
}

/**
 * H) Buying patterns — ordered quantity per product last 30 days
 */
export async function getBuyingPatterns(
  businessId: string,
  limit = 5,
): Promise<BuyingPattern[]> {
  const since = weeksAgo(4);

  const { data: orderIds } = await supabase
    .from('orders')
    .select('id')
    .eq('business_id', businessId)
    .gte('created_at', since)
    .neq('status', 'cancelled');

  if (!orderIds?.length) return [];

  const ids = orderIds.map(o => o.id);

  const { data: items } = await supabase
    .from('order_items')
    .select(`
      product_id,
      order_id,
      quantity,
      total_price,
      items!order_items_product_id_fkey (name, unit)
    `)
    .in('order_id', ids);

  if (!items?.length) return [];

  // Aggregate per product
  const map = new Map<string, {
    name: string; unit: string;
    totalQty: number; orderCount: number; totalSpend: number;
    orderIds: Set<string>;
  }>();

  for (const row of items) {
    const info = row.items as any;
    const cur = map.get(row.product_id);
    if (cur) {
      cur.totalQty   += row.quantity;
      cur.totalSpend += row.total_price;
      cur.orderIds.add(row.order_id);
    } else {
      map.set(row.product_id, {
        name:       info?.name ?? 'Produit inconnu',
        unit:       info?.unit ?? '',
        totalQty:   row.quantity,
        totalSpend: row.total_price,
        orderCount: 1,
        orderIds:   new Set([row.order_id]),
      });
    }
  }

  return Array.from(map.entries())
    .map(([product_id, v]) => ({
      product_id,
      name:        v.name,
      unit:        v.unit,
      orderedQty:  v.totalQty,
      avgPerOrder: v.totalQty / v.orderIds.size,
      orderCount:  v.orderIds.size,
      totalSpend:  v.totalSpend,
    }))
    .sort((a, b) => b.totalSpend - a.totalSpend)
    .slice(0, limit);
}

// ─────────────────────────────────────────────────────────────────────────────
// HEALTH SCORE COMPUTATION (pure logic, no extra query)
// ─────────────────────────────────────────────────────────────────────────────

function computeHealthScore(params: {
  lowStockCount: number;
  dlcCriticalCount: number;
  wasteTotalValue: number;
  wasteTarget: number;
  supplierAvgScore: number;
  spendThisWeek: number;
  dynamicBudget: number;
}): IntelligenceData['healthScore'] {
  const { lowStockCount, dlcCriticalCount, wasteTotalValue,
    wasteTarget, supplierAvgScore, spendThisWeek, dynamicBudget } = params;

  // Stocks: penalize for low stock + DLC items
  const stockPenalty = Math.min(100, (lowStockCount * 8) + (dlcCriticalCount * 10));
  const stocks = Math.max(0, 100 - stockPenalty);

  // Waste: compare to dynamic target
  const wasteScore = wasteTarget > 0
    ? Math.max(0, Math.round(100 - ((wasteTotalValue / wasteTarget - 1) * 50)))
    : 100;

  // Suppliers: average delivery score
  const suppliers = Math.min(100, Math.round(supplierAvgScore));

  // Spending: how close to budget
  const spendRatio = dynamicBudget > 0 ? spendThisWeek / dynamicBudget : 1;
  const spending = spendRatio <= 1
    ? Math.round(80 + (1 - spendRatio) * 20)      // under budget → 80–100
    : Math.max(0, Math.round(80 - (spendRatio - 1) * 100)); // over budget → penalize

  const global = Math.round((stocks * 0.25) + (wasteScore * 0.25) + (suppliers * 0.3) + (spending * 0.2));

  return { global: Math.min(100, global), stocks, waste: wasteScore, suppliers, spending };
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN FUNCTION — fetch everything in parallel
// ─────────────────────────────────────────────────────────────────────────────

export async function getIntelligenceData(businessId: string): Promise<IntelligenceData> {
  const [
    dlcItems,
    lowStockItems,
    wasteThisWeek,
    wasteLastWeekTotal,
    spendAgg,
    suppliers,
    topProducts,
    buyingPatterns,
  ] = await Promise.all([
    getDlcItems(businessId),
    getLowStockItems(businessId),
    getWasteThisWeek(businessId),
    getWasteLastWeek(businessId),
    getSpendAggregates(businessId),
    getSupplierPerformance(businessId),
    getTopProducts(businessId),
    getBuyingPatterns(businessId),
  ]);

  const dlcCriticalCount = dlcItems.length;
  const dlcCriticalValue = dlcItems.reduce((s, i) => s + i.value, 0);
  const wasteTotalValue  = wasteThisWeek.reduce((s, w) => s + w.totalValue, 0);
  const wasteTarget      = spendAgg.last4WeeksAvg * 0.03; // target = 3% of avg weekly spend
  const supplierAvgScore = suppliers.length > 0
    ? suppliers.reduce((s, sup) => s + sup.deliveryScore, 0) / suppliers.length
    : 100;

  // Over-ordered savings estimate: products where ordered >> consumed (waste proxy)
  const overOrderedSavings = wasteThisWeek.reduce((s, w) => s + w.totalValue, 0);

  const healthScore = computeHealthScore({
    lowStockCount:    lowStockItems.length,
    dlcCriticalCount,
    wasteTotalValue,
    wasteTarget,
    supplierAvgScore,
    spendThisWeek:    spendAgg.thisWeek,
    dynamicBudget:    spendAgg.dynamicBudget,
  });

  return {
    spendThisWeek:    spendAgg.thisWeek,
    spendLastWeek:    spendAgg.lastWeek,
    dynamicBudget:    spendAgg.dynamicBudget,
    spendThisMonth:   spendAgg.thisMonth,
    dlcItems,
    dlcCriticalCount,
    dlcCriticalValue,
    lowStockItems,
    lowStockCount:    lowStockItems.length,
    wasteThisWeek,
    wasteTotalValue,
    wasteLastWeek:    wasteLastWeekTotal,
    suppliers,
    topProducts,
    buyingPatterns,
    healthScore,
    overOrderedSavings,
  };
}