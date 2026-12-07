/**
 * HomeScreen.tsx
 * — Orders Summary (totals + status tiles)
 * — Most Ordered Items (donut + product/qty rows)
 * — Procurements cost (line chart, x-axis always visible)
 * — Mobile: charts stacked | Desktop (≥768px): charts 50/50 side-by-side
 */

import { useState, useEffect, useMemo } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Filler,
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import { Bell, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomNavigation from '../../../components/BottomNavigation';
import { useAppDispatch } from '../../../hooks/useAppDispatch';
import { useAppSelector } from '../../../hooks/useAppSelector';
import { fetchLowStockItems } from '../../../store/slices/inventorySlice';
import { fetchOrders } from '../../../store/slices/ordersSlice';
import { AnalyticsService, TimeRange } from '../../../lib/services/analytics';
import {
  getIntelligenceData,
  type IntelligenceData,
} from '../../../lib/services/IntelligenceService';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';

ChartJS.register(ArcElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler);

// ─── TOKENS ──────────────────────────────────────────────────────────────────
const G = { 200: '#c0f2c2', 400: '#41cc4b', 500: '#30b73a', 600: '#22972b' };
const R = { 600: '#dc2626' };
const B = { 600: '#2563eb' };
const N = {
  50: '#f9fafb', 100: '#f3f4f6', 200: '#e5e7eb', 300: '#d1d5db',
  400: '#9ca3af', 500: '#6b7280', 700: '#374151', 900: '#111827', 950: '#030712',
};

const DONUT_COLORS = ['#22c55e', '#6366f1', '#f87171', '#facc15', '#38bdf8', '#fb923c', '#a78bfa', '#34d399'];

// ─── COMPACT NUMBER HELPERS ───────────────────────────────────────────────────
function compactNumber(val: number): string {
  if (val >= 1_000_000) return (val / 1_000_000).toFixed(val >= 10_000_000 ? 0 : 1) + 'M';
  if (val >= 10_000)    return (val / 1_000).toFixed(0) + 'k';
  if (val >= 1_000)     return (val / 1_000).toFixed(1) + 'k';
  return String(val);
}

function compactPrice(raw: number, currency: any, formatFn: (n: number, c: any) => string): string {
  if (raw >= 10_000) {
    const sample = formatFn(0, currency);
    const sym = sample.replace(/[\d.,\s]/g, '').trim();
    const isPrefix = sample.startsWith(sym);
    const compact = compactNumber(raw);
    return isPrefix ? `${sym}${compact}` : `${compact} ${sym}`;
  }
  return formatFn(raw, currency);
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800;900&family=Barlow:wght@400;500;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; overflow-x: hidden; -webkit-font-smoothing: antialiased; }

  .sc-btn {
    background: none; border: none; cursor: pointer;
    font-family: 'Barlow', sans-serif; transition: transform .15s;
    -webkit-tap-highlight-color: transparent;
  }
  .sc-btn:active { transform: scale(.97); }

  /* Summary grids */
  .ord-g2 { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; }
  .ord-g3 { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
  @media (max-width: 380px) { .ord-g2 { gap: 8px; } .ord-g3 { gap: 6px; } }

  /* ── CHARTS ROW ──
     Mobile (default): single column, stacked
     Desktop ≥768px:   two equal columns side by side                          */
  .charts-row {
    display: grid;
    grid-template-columns: 1fr;          /* mobile: stack */
    gap: 16px;
    margin-bottom: 24px;
  }
  @media (min-width: 768px) {
    .charts-row {
      grid-template-columns: 1fr 1fr;    /* desktop: 50 / 50 */
      align-items: start;
    }
    /* On desktop the line chart should fill the full card height */
    .line-wrap { height: 100% !important; min-height: 320px; }
  }

  /* Period dropdown */
  .period-sel {
    appearance: none; -webkit-appearance: none;
    background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%236b7280' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 10px center;
    border: 1px solid #e5e7eb; border-radius: 20px;
    padding: 5px 28px 5px 12px;
    font-size: 12px; font-family: 'Barlow', sans-serif;
    color: #374151; cursor: pointer; font-weight: 600; min-width: 80px;
  }
  .period-sel:focus { outline: none; }

  /* Donut: square, centered, grows on desktop */
  .donut-wrap {
    position: relative;
    width: 100%; max-width: 260px;
    margin: 0 auto 16px;
    aspect-ratio: 1 / 1;
  }
  @media (max-width: 380px) { .donut-wrap { max-width: 220px; } }
  @media (min-width: 768px) { .donut-wrap { max-width: 300px; } }

  /* Line chart wrapper:
     Mobile  → fixed height so the whole chart fits in the viewport nicely
     Desktop → overridden to fill card height by .charts-row rule above       */
  .line-wrap {
    position: relative;
    width: 100%;
    height: 260px;
  }
  @media (max-width: 400px) { .line-wrap { height: 220px; } }

  /* Scroll */
  .main-scroll {
    flex: 1; overflow-y: auto; overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 16px 16px 0; width: 100%;
  }

  /* Product row */
  .prod-row {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid #f3f4f6;
  }
  .prod-row:last-child { border-bottom: none; }

  @keyframes pulse { 0%,100%{ opacity:1 } 50%{ opacity:.4 } }
`;

const Skeleton = ({ h = 80 }: { h?: number }) => (
  <div style={{ height: h, borderRadius: 14, background: N[100], animation: 'pulse 1.5s ease-in-out infinite', width: '100%' }} />
);

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const navigate           = useNavigate();
  const dispatch           = useAppDispatch();
  const { activeBusiness } = useBusiness();
  const { t }              = useTranslation();
  const { currency }       = useSelectedCurrency();

  const [period, setPeriod] = useState<TimeRange>('week');
  const [unreceivedOrders, setUnreceivedOrders] = useState(0);
  const [unreadMessages]  = useState(0);
  const [orderSummary, setOrderSummary] = useState({
    totalOrders: 0, totalValue: 0,
    confirmedOrders: 0, pendingOrders: 0, canceledOrders: 0,
  });
  const [procurementCosts, setProcurementCosts] = useState<{ date: string; totalCost: number }[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [intel, setIntel]              = useState<IntelligenceData | null>(null);
  const [intelLoading, setIntelLoading] = useState(true);

  const orders = useAppSelector(state => state.orders.orders);

  const PERIOD_LABELS: Record<TimeRange, string> = {
    today: t('homeScreen.period.today', 'Today'),
    week:  t('homeScreen.period.week',  'This Week'),
    month: t('homeScreen.period.month', 'This Month'),
  };

  // ── fetch analytics ──
  useEffect(() => {
    if (!activeBusiness) { setAnalyticsLoading(false); return; }
    setAnalyticsLoading(true);
    (async () => {
      try {
        await Promise.all([
          dispatch(fetchOrders(activeBusiness.id)),
          dispatch(fetchLowStockItems(activeBusiness.id)),
        ]);
        const [summary, costs] = await Promise.all([
          AnalyticsService.getOrderSummary(activeBusiness.id, period),
          AnalyticsService.getProcurementCosts(activeBusiness.id, period),
        ]);
        setOrderSummary(summary ?? { totalOrders: 0, totalValue: 0, confirmedOrders: 0, pendingOrders: 0, canceledOrders: 0 });
        setProcurementCosts(costs ?? []);
        setUnreceivedOrders(orders.filter(o => (o.status as string) !== 'received').length);
      } catch (e) {
        console.error('[HomeScreen] analytics:', e);
      } finally {
        setAnalyticsLoading(false);
      }
    })();
  }, [dispatch, period, orders, activeBusiness]);

  // ── fetch intelligence ──
  useEffect(() => {
    if (!activeBusiness?.id) return;
    setIntelLoading(true);
    getIntelligenceData(activeBusiness.id)
      .then(setIntel)
      .catch(e => console.error('[HomeScreen] intel:', e))
      .finally(() => setIntelLoading(false));
  }, [activeBusiness?.id, period]);

  // ── donut data ──
  const donutItems = useMemo(() => {
    if (!intel?.topProducts?.length) return [];
    const top  = intel.topProducts.slice(0, 4);
    const rest = intel.topProducts.slice(4).reduce((s, p) => s + p.totalSpend, 0);
    const list = rest > 0
      ? [...top, { name: t('homeScreen.topProducts.legend.others', 'Other'), totalSpend: rest, totalQty: 0, orderedQty: 0, unit: '', orderCount: 0 }]
      : top;
    const total = list.reduce((s, p) => s + p.totalSpend, 0);
    return list.map((p, i) => ({
      name:   p.name,
      spend:  Math.round(p.totalSpend),
      qty:    Math.round((p as any).totalQty ?? (p as any).orderedQty ?? 0),
      unit:   (p as any).unit ?? '',
      orders: (p as any).orderCount ?? 0,
      pct:    total > 0 ? Math.round((p.totalSpend / total) * 100) : 0,
      color:  DONUT_COLORS[i] ?? N[300],
    }));
  }, [intel, t]);

  const donutTotal = donutItems.reduce((s, d) => s + d.spend, 0);

  // ── line chart data ──
  const lineData = useMemo(() => {
    if (!procurementCosts.length) return { labels: [], actuals: [], budgets: [] };
    const daily =
      period === 'week'  ? (intel?.dynamicBudget ?? 0) / 7 :
      period === 'month' ? ((intel?.dynamicBudget ?? 0) * 4.33) / 30 :
      (intel?.dynamicBudget ?? 0);
    return {
      labels: procurementCosts.map(c =>
        new Date(c.date).toLocaleDateString('en-US', {
          weekday: period === 'week' ? 'short' : undefined,
          day:     period !== 'week' ? '2-digit' : undefined,
          month:   period !== 'week' ? 'short'   : undefined,
        })
      ),
      actuals: procurementCosts.map(c => Math.round(c.totalCost)),
      budgets: procurementCosts.map(() => Math.round(daily)),
    };
  }, [procurementCosts, intel?.dynamicBudget, period]);

  const peakIdx = lineData.actuals.length > 0
    ? lineData.actuals.indexOf(Math.max(...lineData.actuals)) : -1;
  const peakVal = peakIdx >= 0 ? lineData.actuals[peakIdx] : 0;

  // ── status tiles ──
  const statusTiles = [
    {
      label: t('homeScreen.orderStatus.confirmed', 'Confirmed'),
      value: orderSummary.confirmedOrders,
      bg: '#f0fdf4', iconBg: '#dcfce7',
      icon: <svg viewBox="0 0 20 20" fill="none" width="15" height="15"><circle cx="10" cy="10" r="8" stroke={G[600]} strokeWidth="1.5"/><path d="M6.5 10l2.5 2.5 4.5-4.5" stroke={G[600]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
    },
    {
      label: t('homeScreen.orderStatus.pending', 'Pending'),
      value: orderSummary.pendingOrders,
      bg: '#fefce8', iconBg: '#fef9c3',
      icon: <svg viewBox="0 0 20 20" fill="none" width="15" height="15"><circle cx="10" cy="10" r="8" stroke="#ca8a04" strokeWidth="1.5"/><path d="M10 6.5v4l2 2" stroke="#ca8a04" strokeWidth="1.8" strokeLinecap="round"/></svg>,
    },
    {
      label: t('homeScreen.orderStatus.canceled', 'Canceled'),
      value: orderSummary.canceledOrders,
      bg: '#fff1f2', iconBg: '#ffe4e6',
      icon: <svg viewBox="0 0 20 20" fill="none" width="15" height="15"><circle cx="10" cy="10" r="8" stroke={R[600]} strokeWidth="1.5"/><path d="M7 7l6 6M13 7l-6 6" stroke={R[600]} strokeWidth="1.8" strokeLinecap="round"/></svg>,
    },
  ];

  // ── Line chart options (shared, memoised) ──
  const lineOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { bottom: 8, top: 4 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#fff',
        titleColor: N[700],
        bodyColor: N[500],
        borderColor: N[200],
        borderWidth: 1,
        padding: 10,
        callbacks: {
          label: (ctx: any) => {
            const lbl = ctx.datasetIndex === 0 ? 'Actual' : 'Budget';
            return ` ${lbl}: ${formatPrice(ctx.parsed.y, currency)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: N[400],
          font: { size: 11 },
          // Show ALL labels, never skip, never rotate
          autoSkip: false,
          maxRotation: 0,
          minRotation: 0,
        },
        // Reserve enough height for the tick labels
        afterFit(scale: any) { scale.height = 38; },
      },
      y: {
        grid: { color: N[100] },
        border: { display: false, dash: [4, 4] },
        ticks: {
          color: N[400],
          font: { size: 10 },
          maxTicksLimit: 5,
          callback: (v: any) => v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`,
        },
      },
    },
  }), [currency]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: '#fff', fontFamily: "'Barlow', sans-serif", maxWidth: '100vw' }}>
      <style>{CSS}</style>

      {/* ── HEADER ── */}
      <header style={{ background: '#fff', borderBottom: `1px solid ${N[200]}`, height: 54, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', zIndex: 50 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          <img
            src={activeBusiness?.logo_url || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=40&h=40&fit=crop&auto=format&q=80'}
            alt="logo"
            style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: `1.5px solid ${G[200]}`, flexShrink: 0 }}
          />
          <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 17, fontWeight: 800, color: N[950], overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeBusiness?.name || t('homeScreen.header.defaultName', 'Food & Drink')}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
          <button className="sc-btn" style={{ position: 'relative', padding: 6 }} onClick={() => navigate('/restaurant/home_screens/SupportChat')}>
            <MessageSquare size={20} color={N[400]} strokeWidth={1.5} />
            {unreadMessages > 0 && <div style={{ width: 7, height: 7, background: B[600], borderRadius: '50%', position: 'absolute', top: 2, right: 2 }} />}
          </button>
          <button className="sc-btn" style={{ position: 'relative', padding: 6 }} onClick={() => navigate('/restaurant/home_screens/Notifications')}>
            <Bell size={20} color={N[400]} strokeWidth={1.5} />
            <div style={{ width: 7, height: 7, background: R[600], borderRadius: '50%', position: 'absolute', top: 2, right: 2 }} />
          </button>
        </div>
      </header>

      {/* ── SCROLLABLE MAIN ── */}
      <main className="main-scroll">

        {/* Orders / Stock toggle */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          <button className="sc-btn" style={{ flex: 1, height: 48, borderRadius: 12, fontSize: 14, fontWeight: 600, background: '#fff', color: N[900], border: `1px solid ${N[200]}`, boxShadow: '0 2px 8px rgba(0,0,0,.07)', whiteSpace: 'nowrap', padding: '0 8px' }}>
            {t('restaurantStockOverview.ordersOverviewButton', 'Orders Overview')}
          </button>
          <button className="sc-btn" onClick={() => navigate('/restaurant/home_screens/StockOverview')} style={{ flex: 1, height: 48, borderRadius: 12, fontSize: 14, fontWeight: 600, background: N[50], color: N[400], border: `1px solid ${N[100]}`, whiteSpace: 'nowrap', padding: '0 8px' }}>
            {t('restaurantStockOverview.stockOverviewButton', 'Stock Overview')}
          </button>
        </div>

        {/* Period tabs */}
        <div style={{ display: 'flex', borderBottom: `1px solid ${N[200]}`, marginBottom: 24 }}>
          {(['today', 'week', 'month'] as TimeRange[]).map(p => (
            <button key={p} className="sc-btn" onClick={() => setPeriod(p)} style={{ flex: '1 1 0', padding: '12px 4px', fontSize: 14, textAlign: 'center', fontWeight: period === p ? 600 : 400, color: period === p ? N[900] : N[400], borderBottom: period === p ? `2.5px solid ${G[500]}` : '2.5px solid transparent', background: 'transparent', whiteSpace: 'nowrap' }}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        {/* Orders Summary heading */}
        <div style={{ fontSize: 20, fontWeight: 700, color: N[900], marginBottom: 16 }}>
          {t('homeScreen.ordersSummary.title', 'Orders Summary')}
        </div>

        {/* Total Orders + Total Value */}
        <div className="ord-g2" style={{ marginBottom: 12 }}>
          {[
            { label: t('homeScreen.ordersSummary.totalOrdersLabel', 'Total Orders'), display: analyticsLoading ? '—' : compactNumber(orderSummary.totalOrders) },
            { label: t('homeScreen.ordersSummary.totalValueLabel',  'Total Value'),  display: analyticsLoading ? '—' : compactPrice(orderSummary.totalValue ?? 0, currency, formatPrice) },
          ].map((s, i) => (
            <div key={i} style={{ background: N[50], borderRadius: 16, padding: '18px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden' }}>
              <div style={{ fontSize: 12, color: N[400], textAlign: 'center', whiteSpace: 'nowrap' }}>{s.label}</div>
              <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 'clamp(20px, 5.5vw, 34px)', fontWeight: 900, color: N[900], textAlign: 'center', lineHeight: 1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.display}
              </div>
            </div>
          ))}
        </div>

        {/* Confirmed / Pending / Canceled */}
        <div className="ord-g3" style={{ marginBottom: 28 }}>
          {statusTiles.map((s, i) => (
            <div key={i} style={{ background: s.bg, borderRadius: 16, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 4, position: 'relative', minHeight: 80, minWidth: 0 }}>
              <div style={{ position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: '50%', background: s.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {s.icon}
              </div>
              <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 'clamp(28px, 7vw, 40px)', fontWeight: 900, color: N[900], lineHeight: 1 }}>
                {analyticsLoading ? '—' : s.value}
              </div>
              <div style={{ fontSize: 'clamp(10px, 2.5vw, 13px)', color: N[500] }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════
            CHARTS ROW
            Mobile  → stacked (1 col)
            Desktop → side-by-side (2 × 50%)
        ══════════════════════════════════════════════════ */}
        <div className="charts-row">

          {/* ── LEFT: Most Ordered Items (donut) ── */}
          <div style={{ background: '#fff', border: `1px solid ${N[200]}`, borderRadius: 16, padding: 20 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: N[900], textAlign: 'center', marginBottom: 16 }}>
              {t('homeScreen.topProducts.title', 'Most Ordered Items')}
            </div>

            {intelLoading
              ? <Skeleton h={280} />
              : donutItems.length === 0
              ? <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: N[400], fontSize: 13 }}>{t('homeScreen.noData', 'No data')}</div>
              : (
                <>
                  {/* Donut */}
                  <div className="donut-wrap">
                    <Doughnut
                      data={{
                        labels: donutItems.map(d => d.name),
                        datasets: [{
                          data: donutItems.map(d => d.spend),
                          backgroundColor: donutItems.map(d => d.color),
                          borderColor: '#fff',
                          borderWidth: 3,
                          hoverOffset: 6,
                        }],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '68%',
                        plugins: {
                          legend: { display: false },
                          tooltip: {
                            callbacks: {
                              label: (ctx: any) => {
                                const pct = donutTotal > 0 ? Math.round((ctx.parsed / donutTotal) * 100) : 0;
                                return ` ${formatPrice(ctx.parsed, currency)} · ${pct}%`;
                              },
                            },
                          },
                        },
                      }}
                    />
                    {/* Center label */}
                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', pointerEvents: 'none' }}>
                      <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 'clamp(16px, 5vw, 22px)', fontWeight: 900, color: N[900], lineHeight: 1 }}>
                        100%
                      </div>
                      <div style={{ fontSize: 11, color: N[500], marginTop: 3 }}>
                        {orderSummary.totalOrders} {t('homeScreen.topProducts.ordersLabel', 'orders')}
                      </div>
                    </div>
                  </div>

                  {/* Product rows: name · qty · % */}
                  <div style={{ marginTop: 4 }}>
                    {donutItems.map((d, i) => (
                      <div key={i} className="prod-row">
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: d.color, flexShrink: 0, display: 'inline-block' }} />
                        <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: N[900], overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                          {d.name}
                        </span>
                        {d.qty > 0 && (
                          <span style={{ fontSize: 12, color: N[500], whiteSpace: 'nowrap', flexShrink: 0 }}>
                            {d.qty}{d.unit ? ` ${d.unit}` : ''} {t('homeScreen.topProducts.ordered', 'ordered')}
                          </span>
                        )}
                        <span style={{ fontSize: 11, fontWeight: 700, color: d.color === '#facc15' ? '#92400e' : '#fff', background: d.color, borderRadius: 99, padding: '2px 7px', flexShrink: 0, minWidth: 36, textAlign: 'center' }}>
                          {d.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )
            }
          </div>

          {/* ── RIGHT: Procurements Cost (line chart) ── */}
          <div style={{ background: '#fff', border: `1px solid ${N[200]}`, borderRadius: 16, padding: 20, display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 8 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: N[900], whiteSpace: 'nowrap' }}>
                {t('homeScreen.spendChart.title', 'Procurements cost')}
              </div>
              <select className="period-sel" value={period} onChange={e => setPeriod(e.target.value as TimeRange)}>
                {(['today', 'week', 'month'] as TimeRange[]).map(p => (
                  <option key={p} value={p}>{PERIOD_LABELS[p]}</option>
                ))}
              </select>
            </div>

            {analyticsLoading
              ? <Skeleton h={260} />
              : lineData.labels.length === 0
              ? <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: N[400], fontSize: 13 }}>{t('homeScreen.noData', 'No data')}</div>
              : (
                /* flex: 1 lets the chart fill remaining card height on desktop */
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                  {/* Peak badge */}
                  {peakIdx >= 0 && (
                    <div style={{ textAlign: 'center', marginBottom: 8 }}>
                      <span style={{ display: 'inline-block', background: R[600], color: '#fff', fontSize: 12, fontWeight: 700, borderRadius: 8, padding: '3px 12px' }}>
                        {formatPrice(peakVal, currency)}
                      </span>
                    </div>
                  )}

                  {/* Chart canvas wrapper */}
                  <div className="line-wrap" style={{ flex: 1 }}>
                    <Line
                      data={{
                        labels: lineData.labels,
                        datasets: [
                          {
                            label: t('homeScreen.spendChart.actual', 'Actual'),
                            data: lineData.actuals,
                            borderColor: '#3b82f6',
                            backgroundColor: 'rgba(59,130,246,0.07)',
                            borderWidth: 2.5,
                            fill: true,
                            tension: 0.45,
                            pointRadius: lineData.actuals.map((_, i) => i === peakIdx ? 5 : 3),
                            pointBackgroundColor: lineData.actuals.map((_, i) => i === peakIdx ? '#ef4444' : '#3b82f6'),
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                          },
                          {
                            label: t('homeScreen.spendChart.budget', 'Budget'),
                            data: lineData.budgets,
                            borderColor: N[300],
                            borderWidth: 1.5,
                            borderDash: [5, 4],
                            fill: false,
                            tension: 0,
                            pointRadius: 0,
                            pointHoverRadius: 0,
                          },
                        ],
                      }}
                      options={lineOptions as any}
                    />
                  </div>
                </div>
              )
            }
          </div>

        </div>{/* end .charts-row */}

      </main>

      <BottomNavigation unreceivedOrders={unreceivedOrders} unreadMessages={unreadMessages} />
    </div>
  );
}