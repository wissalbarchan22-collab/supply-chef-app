import {
  Bell, MessageSquare, ShoppingBag, TrendingUp, CheckCircle,
  Clock, XCircle, BarChart2, Users, Activity, Package,
  Truck, AlertTriangle, Lightbulb, ArrowRight,
} from 'lucide-react';
import {
  Bar, BarChart, Cell, XAxis, YAxis, Tooltip,
  ResponsiveContainer, PieChart, Pie, AreaChart, Area,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useAuth } from '../../../lib/context/AuthContext';
import { supabase } from '../../../lib/supabase';
import { useEffect, useState } from 'react';
import defaultAvatar from '../../../assets/default-avatar.png';
import { useTranslation } from 'react-i18next';
import { RootState } from '../../../store';

const C = {
  primary:'#1a8a3c', primaryFg:'#e8f5ed', dark:'#0f5c28', accent:'#b2dfca',
  yellow:'#f59e0b', yellowFg:'#fef3c7', red:'#ef4444', redFg:'#fee2e2',
  ink:'#111827', sub:'#374151', muted:'#6b7280', hairline:'#d1d5db',
  surface:'#ffffff', bg:'#ffffff',
};
const SZ = { sm: 14, md: 16, lg: 20 };

interface Order { id: string; total: number; status: string; business_id: string; supplier_id: string; created_at: string; }
interface ProductData  { name: string; value: number; pct: number; color: string; }
interface CustomerData { name: string; sales: number; }
interface DaySales     { name: string; sales: number; }

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};
const DONUT_COLORS = ['#111827', '#374151', '#6b7280', '#9ca3af', '#d1d5db'];
type Period = 'Today' | 'This Week' | 'This Month';

const getPeriodRange = (period: Period): { start: Date; end: Date } => {
  const now = new Date();
  if (period === 'Today') {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
  }
  if (period === 'This Week') {
    return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: new Date(now.getTime() + 1) };
  }
  return { start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), end: new Date(now.getTime() + 1) };
};

const filterByPeriod = (orders: Order[], period: Period): Order[] => {
  const { start, end } = getPeriodRange(period);
  return orders.filter(o => { const t = new Date(o.created_at).getTime(); return t >= start.getTime() && t < end.getTime(); });
};

const Sk = ({ w = '100%', h = 16, r = 6 }: { w?: string | number; h?: number; r?: number }) => (
  <div style={{ width: w, height: h, borderRadius: r, background: C.hairline, animation: 'sk 1.4s ease infinite', backgroundSize: '200% 100%' }} />
);

const ChartTip = ({ active, payload, label, formatter }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.ink, color: C.surface, borderRadius: 8, padding: '7px 13px', fontSize: 12, fontWeight: 600, boxShadow: '0 4px 14px rgba(0,0,0,0.18)' }}>
      <div style={{ fontSize: 10, opacity: 0.6, marginBottom: 2 }}>{label}</div>
      <div>{formatter ? formatter(payload[0].value) : payload[0].value}</div>
    </div>
  );
};

const DonutCentre = ({ cx, cy, total, label }: { cx: number; cy: number; total: number; label: string }) => (
  <>
    <text x={cx} y={cy - 7}  textAnchor="middle" fontSize={10} fill={C.muted}>{label}</text>
    <text x={cx} y={cy + 11} textAnchor="middle" fontSize={15} fontWeight={700} fill={C.ink}>{total}</text>
  </>
);

const Card = ({ children, style = {} }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: C.surface, borderRadius: 14, padding: '18px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', border: `1px solid ${C.hairline}`, marginBottom: 14, ...style }}>
    {children}
  </div>
);

const SectionLabel = ({ icon: Icon, label }: { icon: any; label: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14 }}>
    <div style={{ width: 26, height: 26, borderRadius: 6, background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.hairline}` }}>
      <Icon size={SZ.sm} color={C.sub} strokeWidth={1.8} />
    </div>
    <span style={{ fontSize: 14, fontWeight: 700, color: C.ink, letterSpacing: '-0.01em' }}>{label}</span>
  </div>
);

const SupplierHomeScreen = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t }    = useTranslation();

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const money = (n: number) => `${currencySymbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const moneyShort = (n: number) =>
    n >= 1_000_000 ? `${currencySymbol}${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000   ? `${currencySymbol}${(n / 1_000).toFixed(1)}k`
    : `${currencySymbol}${n.toFixed(0)}`;

  const [loading,      setLoading]      = useState(true);
  const [allOrders,    setAllOrders]    = useState<Order[]>([]);
  const [supplierId,   setSupplierId]   = useState<string | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [businessLogo, setBusinessLogo] = useState(defaultAvatar);
  const [period,       setPeriod]       = useState<Period>('Today');
  const [topCustomers, setTopCustomers] = useState<CustomerData[]>([]);
  const [salesInsights,setSalesInsights]= useState<DaySales[]>([]);
  const [products,     setProducts]     = useState<ProductData[]>([]);

  const COMPLETED_STATUSES = ['delivered', 'invoiced', 'paid'] as const;
  const isCompleted = (o: Order) => COMPLETED_STATUSES.includes(o.status as any);

  const periodOrders = filterByPeriod(allOrders, period);
  const totalOrders  = periodOrders.length;
  const completed    = periodOrders.filter(isCompleted);
  const confirmed    = periodOrders.filter(o => o.status === 'confirmed');
  const pending      = periodOrders.filter(o => o.status === 'pending');
  const cancelled    = periodOrders.filter(o => o.status === 'cancelled');
  const totalSales    = completed.reduce((s, o) => s + (o.total ?? 0), 0);
  const avgOrderValue = completed.length > 0 ? totalSales / completed.length : 0;
  const pendingRev    = pending.reduce((s, o) => s + (o.total ?? 0), 0);
  const deliveryRate  = totalOrders > 0 ? Math.round((completed.length / totalOrders) * 100) : 0;

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: biz } = await supabase.from('businesses').select('id, name, logo_url').eq('user_id', user.id).single();
      if (!biz) { setLoading(false); return; }
      setBusinessName(biz.name ?? ''); setBusinessLogo(biz.logo_url ?? defaultAvatar);
      const { data: sups } = await supabase.from('suppliers').select('id').eq('business_id', biz.id);
      if (!sups?.length) { setLoading(false); return; }
      const sid = sups[0].id; setSupplierId(sid);
      const { data: orders } = await supabase.from('orders').select('id, total, status, business_id, supplier_id, created_at').eq('supplier_id', sid);
      if (orders) setAllOrders(orders);
      setLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    if (!supplierId) return;
    const COMPLETED = ['delivered', 'invoiced', 'paid'];
    const ord = filterByPeriod(allOrders, period).filter(o => COMPLETED.includes(o.status));
    const map: Record<string, number> = {};
    ord.forEach(o => { if (o.business_id) map[o.business_id] = (map[o.business_id] ?? 0) + o.total; });
    const ids = Object.keys(map);
    if (ids.length > 0) {
      supabase.from('businesses').select('id, name').in('id', ids).then(({ data }) => {
        if (!data) { setTopCustomers([]); return; }
        setTopCustomers(data.map(b => ({ name: b.name, sales: map[b.id] })).sort((a, b) => b.sales - a.sales).slice(0, 7));
      });
    } else setTopCustomers([]);
    const dayMap: Record<string, number> = {};
    ord.forEach(o => { const k = new Date(o.created_at).toLocaleDateString('en-US', { weekday: 'short' }); dayMap[k] = (dayMap[k] ?? 0) + o.total; });
    setSalesInsights(Object.entries(dayMap).map(([name, sales]) => ({ name, sales })));
  }, [allOrders, period, supplierId]);

  useEffect(() => {
    if (!supplierId) { setProducts([]); return; }
    (async () => {
      const COMPLETED = ['delivered', 'invoiced', 'paid'];
      const completedOrderIds = filterByPeriod(allOrders, period).filter(o => COMPLETED.includes(o.status)).map(o => o.id);
      if (!completedOrderIds.length) { setProducts([]); return; }
      const { data: items } = await supabase.from('order_items').select('product_id, quantity').in('order_id', completedOrderIds);
      if (!items?.length) { setProducts([]); return; }
      const qtyMap: Record<string, number> = {};
      items.forEach((i: any) => { if (i.product_id) qtyMap[i.product_id] = (qtyMap[i.product_id] ?? 0) + i.quantity; });
      const ids = Object.keys(qtyMap);
      if (!ids.length) { setProducts([]); return; }
      const { data: details } = await supabase.from('items').select('id, name').in('id', ids).eq('supplier_id', supplierId);
      if (!details?.length) { setProducts([]); return; }
      const sorted = details.map(it => ({ name: it.name, value: qtyMap[it.id] ?? 0 })).sort((a, b) => b.value - a.value);
      const totalQty = sorted.reduce((s, p) => s + p.value, 0);
      const top4 = sorted.slice(0, 4).map((p, i) => ({ ...p, pct: Math.round((p.value / totalQty) * 100), color: DONUT_COLORS[i] }));
      const otherQty = sorted.slice(4).reduce((s, p) => s + p.value, 0);
      if (otherQty > 0) top4.push({ name: t('other'), value: otherQty, pct: Math.round((otherQty / totalQty) * 100), color: DONUT_COLORS[4] });
      setProducts(top4);
    })();
  }, [allOrders, period, supplierId, t]);

  const insight = (() => {
    if (loading) return t('supplierHome.insight.analysing');
    if (totalOrders === 0) return t('supplierHome.insight.noOrders');
    if (topCustomers.length > 0) {
      const top = topCustomers[0];
      const share = totalSales > 0 ? Math.round((top.sales / totalSales) * 100) : 0;
      if (share > 30) return t('supplierHome.insight.loyaltyTip', { name: top.name, share });
    }
    if (products.length > 0) return t('supplierHome.insight.topProduct', { name: products[0].name, pct: products[0].pct });
    if (deliveryRate > 0 && deliveryRate < 90) return t('supplierHome.insight.deliveryWarning', { rate: deliveryRate });
    return t('supplierHome.insight.deliveryGood', { rate: deliveryRate });
  })();

  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      <style>{`
        .sh-root * { box-sizing: border-box; }
        ::-webkit-scrollbar { display: none; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes sk     { 0%{opacity:1} 50%{opacity:0.4} 100%{opacity:1} }
        .sh-body { animation: fadeUp 0.28s ease; }
        .ptab { background: none; border: none; cursor: pointer; flex: 1; text-align: center; padding: 7px 4px; border-radius: 28px; font-size: 13px; font-weight: 500; color: ${C.muted}; transition: background 0.18s, color 0.18s, box-shadow 0.18s; }
        .ptab.on { background: ${C.surface}; color: ${C.ink}; font-weight: 700; box-shadow: 0 1px 6px rgba(0,0,0,0.1); }
        .metric-row { display: flex; align-items: center; justify-content: space-between; padding: 11px 0; border-bottom: 1px solid ${C.hairline}; }
        .metric-row:last-child { border-bottom: none; }
        .badge { font-size: 10px; font-weight: 600; padding: 3px 8px; border-radius: 20px; white-space: nowrap; }
        .dot-pulse { width:7px; height:7px; border-radius:50%; animation: sk 2s ease infinite; }
        .stat-pill { display:flex; flex-direction:column; align-items:center; padding:14px 8px; border-radius:12px; flex:1; }
        .grid-2   { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        .grid-3   { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
        .grid-leg { display:grid; grid-template-columns:1fr 1fr; gap:6px 14px; }
        .col-2    { display:grid; grid-template-columns:1fr; gap:14px; }
        @media (min-width:600px){ .sh-header-in { padding: 18px 32px 0 !important; } .sh-page { padding: 18px 32px 40px !important; } .grid-2 { grid-template-columns: repeat(4,1fr); gap:14px; } .col-2 { grid-template-columns: 1fr 1fr; } .grid-leg { grid-template-columns: repeat(4,1fr); } .ptab { font-size:14px; } }
        @media (min-width:1024px){ .sh-header-in { padding: 20px 56px 0 !important; max-width:1280px; margin:0 auto; } .sh-page { padding: 24px 56px 56px !important; max-width:1280px; margin:0 auto; } .grid-2 { grid-template-columns: repeat(4,1fr); gap:16px; } .grid-3 { gap:12px; } }
        @media (min-width:1400px){ .sh-header-in, .sh-page { max-width:1400px; } }
      `}</style>

      <div className="sh-root">
        <div style={{ background: C.surface, borderBottom: `1px solid ${C.hairline}`, position: 'sticky', top: 0, zIndex: 50 }}>
          <div className="sh-header-in" style={{ padding: '16px 16px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {loading
                  ? <div style={{ width: 38, height: 38, borderRadius: 10, background: C.hairline }} />
                  : <img src={businessLogo} alt={businessName} onError={e => (e.currentTarget.src = defaultAvatar)} style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'cover', border: `1px solid ${C.hairline}` }} />}
                <div>
                  {loading ? <Sk w={120} h={15} r={5} /> : <div style={{ fontSize: 16, fontWeight: 700, color: C.ink, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{businessName}</div>}
                  <div style={{ fontSize: 10, color: C.muted, letterSpacing: '0.06em', marginTop: 2, textTransform: 'uppercase' }}>
                    {t('supplierHome.dashboard')}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button style={{ width: 36, height: 36, borderRadius: 9, background: C.bg, border: `1px solid ${C.hairline}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <MessageSquare size={SZ.md} color={C.sub} strokeWidth={1.6} />
                </button>
                <button onClick={() => navigate('/supplier/notifications')} style={{ width: 36, height: 36, borderRadius: 9, background: C.bg, border: `1px solid ${C.hairline}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative' }}>
                  <Bell size={SZ.md} color={C.sub} strokeWidth={1.6} />
                  <span style={{ position: 'absolute', top: 7, right: 7, width: 6, height: 6, borderRadius: '50%', background: C.red, border: '1.5px solid #fff' }} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 3, background: C.bg, borderRadius: 32, padding: 3, marginBottom: 4 }}>
              {(['Today', 'This Week', 'This Month'] as const).map(p => (
                <button key={p} className={`ptab${period === p ? ' on' : ''}`} onClick={() => setPeriod(p)}>
                  {p === 'Today' ? t('today') : p === 'This Week' ? t('thisWeek') : t('thisMonth')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sh-page sh-body" style={{ padding: '16px 14px 40px' }}>

          {/* SMART INSIGHT */}
          <div style={{ background: C.ink, borderRadius: 12, padding: '14px 16px', marginBottom: 18, display: 'flex', gap: 10, alignItems: 'flex-start', boxShadow: '0 4px 14px rgba(0,0,0,0.12)' }}>
            <Lightbulb size={SZ.lg} color="rgba(255,255,255,0.7)" strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.45)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4 }}>
                {t('supplierHome.insight.label')}
              </div>
              <div style={{ fontSize: 13, color: '#fff', fontWeight: 500, lineHeight: 1.5 }}>{insight}</div>
            </div>
          </div>

          {/* ORDERS HEADING */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
            <ShoppingBag size={SZ.md} color={C.sub} strokeWidth={1.6} />
            <span style={{ fontSize: 15, fontWeight: 700, color: C.ink, letterSpacing: '-0.01em' }}>{t('ordersSummary')}</span>
          </div>

          {/* TOP METRICS */}
          <div className="grid-2" style={{ marginBottom: 12 }}>
            {[
              { labelKey: 'totalOrders', value: loading ? null : String(totalOrders), sub: t('supplierHome.metrics.allStatuses'), icon: <ShoppingBag size={SZ.sm} color={C.muted} strokeWidth={1.6} /> },
              { labelKey: 'totalSales',  value: loading ? null : money(totalSales),   sub: t('supplierHome.metrics.salesSub'),    icon: <TrendingUp  size={SZ.sm} color={C.muted} strokeWidth={1.6} /> },
              { labelKey: 'avgOrder',    value: loading ? null : money(avgOrderValue), sub: t('supplierHome.metrics.avgSub'),      icon: <Activity    size={SZ.sm} color={C.muted} strokeWidth={1.6} /> },
              { labelKey: 'pendingRev',  value: loading ? null : money(pendingRev),    sub: t('supplierHome.metrics.pendingSub'),  icon: <Clock       size={SZ.sm} color={C.muted} strokeWidth={1.6} /> },
            ].map((m, i) => (
              <div key={i} style={{ background: C.surface, borderRadius: 13, padding: '15px 14px', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                  <span style={{ fontSize: 11, color: C.muted, lineHeight: 1.3, maxWidth: '70%' }}>{t(m.labelKey)}</span>
                  <div style={{ width: 24, height: 24, borderRadius: 6, background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${C.hairline}`, flexShrink: 0 }}>{m.icon}</div>
                </div>
                {m.value === null ? <Sk w="65%" h={26} r={5} /> : <div style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: '-0.03em', lineHeight: 1 }}>{m.value}</div>}
                <div style={{ fontSize: 10, color: C.muted, marginTop: 5, letterSpacing: '0.02em' }}>{m.sub}</div>
              </div>
            ))}
          </div>

          {/* STATUS PILLS */}
          <div className="grid-3" style={{ marginBottom: 16 }}>
            {[
              { labelKey: 'confirmed', val: confirmed.length, bg: C.bg,      border: C.hairline,  valCol: C.primary, icon: <CheckCircle size={SZ.lg} color={C.primary} strokeWidth={1.6} /> },
              { labelKey: 'pending',   val: pending.length,   bg: C.yellowFg, border: '#fde68a',  valCol: '#92400e', icon: <Clock       size={SZ.lg} color={C.yellow}  strokeWidth={1.6} /> },
              { labelKey: 'canceled',  val: cancelled.length, bg: C.redFg,    border: '#fecaca',  valCol: C.red,     icon: <XCircle     size={SZ.lg} color={C.red}      strokeWidth={1.6} /> },
            ].map((s, i) => (
              <div key={i} className="stat-pill" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
                {s.icon}
                <div style={{ height: 6 }} />
                {loading ? <Sk w={36} h={22} r={5} /> : <div style={{ fontSize: 22, fontWeight: 800, color: s.valCol, letterSpacing: '-0.03em', lineHeight: 1 }}>{s.val}</div>}
                <div style={{ fontSize: 10, color: C.muted, marginTop: 5, fontWeight: 500 }}>{t(s.labelKey)}</div>
              </div>
            ))}
          </div>

          {/* KEY METRICS */}
          <Card>
            <SectionLabel icon={BarChart2} label={t('supplierHome.keyMetrics.title')} />
            {[
              { label: t('supplierHome.keyMetrics.avgOrderValue'), tooltip: t('supplierHome.keyMetrics.avgOrderValueTip'), value: money(avgOrderValue), tag: t('supplierHome.keyMetrics.perCompleted'), tagBg: C.bg, tagCol: C.muted },
              { label: t('supplierHome.keyMetrics.pendingRevenue'), tooltip: t('supplierHome.keyMetrics.pendingRevenueTip'), value: money(pendingRev), tag: pendingRev > 0 ? t('supplierHome.keyMetrics.atRisk') : t('supplierHome.keyMetrics.allClear'), tagBg: pendingRev > 0 ? C.yellowFg : C.primaryFg, tagCol: pendingRev > 0 ? '#92400e' : C.dark },
              { label: t('supplierHome.keyMetrics.deliveryRate'), tooltip: t('supplierHome.keyMetrics.deliveryRateTip'), value: `${deliveryRate}%`, tag: deliveryRate >= 90 ? t('supplierHome.keyMetrics.aboveTarget') : t('supplierHome.keyMetrics.belowTarget'), tagBg: deliveryRate >= 90 ? C.primaryFg : C.yellowFg, tagCol: deliveryRate >= 90 ? C.dark : '#92400e' },
            ].map((m, i) => (
              <div key={i} className="metric-row">
                <div>
                  <div style={{ fontSize: 13, color: C.ink, fontWeight: 500 }}>{m.label}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{m.tooltip}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <span className="badge" style={{ background: m.tagBg, color: m.tagCol }}>{m.tag}</span>
                  {loading ? <Sk w={54} h={14} r={4} /> : <span style={{ fontSize: 15, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em', minWidth: 64, textAlign: 'right' }}>{m.value}</span>}
                </div>
              </div>
            ))}
          </Card>

          {/* CHARTS PAIR */}
          <div className="col-2">

            {/* TOP CUSTOMERS */}
            <Card style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <SectionLabel icon={Users} label={t('topCustomers')} />
                <span className="badge" style={{ background: C.bg, color: C.muted, border: `1px solid ${C.hairline}` }}>{period}</span>
              </div>
              {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>{[...Array(5)].map((_, i) => <Sk key={i} h={11} r={4} />)}</div>
              ) : topCustomers.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 0', gap: 8 }}>
                  <Users size={28} color={C.hairline} strokeWidth={1.4} />
                  <span style={{ fontSize: 12, color: C.muted }}>{t('supplierHome.customers.noData')}</span>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={170}>
                    <BarChart data={topCustomers.map(c => ({ name: c.name, val: c.sales }))} barSize={18} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 9, fill: C.muted }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 8, fill: C.muted }} axisLine={false} tickLine={false} tickFormatter={moneyShort} />
                      <Tooltip content={<ChartTip formatter={moneyShort} />} cursor={{ fill: `rgba(0,0,0,0.03)` }} />
                      <Bar dataKey="val" radius={[5, 5, 0, 0]}>
                        {topCustomers.map((e, i) => { const mx = Math.max(...topCustomers.map(c => c.sales)); return <Cell key={i} fill={e.sales === mx ? C.ink : C.hairline} />; })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div style={{ marginTop: 10, background: C.bg, borderRadius: 9, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: `1px solid ${C.hairline}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <div className="dot-pulse" style={{ background: C.primary }} />
                      <span style={{ fontSize: 12, fontWeight: 600, color: C.ink }}>{topCustomers[0].name}</span>
                      <ArrowRight size={10} color={C.muted} strokeWidth={1.5} />
                      <span style={{ fontSize: 11, color: C.muted }}>{t('supplierHome.customers.topBuyer')}</span>
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em' }}>{money(topCustomers[0].sales)}</span>
                  </div>
                </>
              )}
            </Card>

            {/* SALES INSIGHTS */}
            <Card style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <SectionLabel icon={Activity} label={t('salesInsights')} />
                <span className="badge" style={{ background: C.bg, color: C.muted, border: `1px solid ${C.hairline}` }}>{period}</span>
              </div>
              {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>{[...Array(5)].map((_, i) => <Sk key={i} h={11} r={4} />)}</div>
              ) : salesInsights.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 0', gap: 8 }}>
                  <Activity size={28} color={C.hairline} strokeWidth={1.4} />
                  <span style={{ fontSize: 12, color: C.muted }}>{t('supplierHome.sales.noData')}</span>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={170}>
                    <AreaChart data={salesInsights.map(d => ({ day: d.name, val: d.sales }))} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}>
                      <defs>
                        <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%"   stopColor={C.ink} stopOpacity={0.1} />
                          <stop offset="100%" stopColor={C.ink} stopOpacity={0}   />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="day" tick={{ fontSize: 9, fill: C.muted }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 8, fill: C.muted }} axisLine={false} tickLine={false} tickFormatter={moneyShort} />
                      <Tooltip content={<ChartTip formatter={moneyShort} />} />
                      <Area type="monotone" dataKey="val" stroke={C.ink} strokeWidth={2} fill="url(#aGrad)" dot={false} activeDot={{ r: 4, fill: C.ink, stroke: C.surface, strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                  {(() => {
                    const peak = salesInsights.reduce((a, b) => a.sales > b.sales ? a : b);
                    return (
                      <div style={{ marginTop: 10, background: C.bg, borderRadius: 9, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: `1px solid ${C.hairline}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <TrendingUp size={12} color={C.primary} strokeWidth={2} />
                          <span style={{ fontSize: 11, color: C.muted }}>{t('supplierHome.sales.peakDay')}: <strong style={{ color: C.ink }}>{peak.name}</strong></span>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em' }}>{money(peak.sales)}</span>
                      </div>
                    );
                  })()}
                </>
              )}
            </Card>
          </div>

          <div style={{ marginBottom: 14 }} />

          <div className="col-2">

            {/* MOST ORDERED PRODUCTS */}
            <Card style={{ marginBottom: 0 }}>
              <SectionLabel icon={Package} label={t('mostOrderedProducts')} />
              {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>{[...Array(4)].map((_, i) => <Sk key={i} h={11} r={4} />)}</div>
              ) : products.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 0', gap: 8 }}>
                  <Package size={28} color={C.hairline} strokeWidth={1.4} />
                  <span style={{ fontSize: 12, color: C.muted }}>{t('supplierHome.products.noData')}</span>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <PieChart width={200} height={200}>
                      <Pie data={products} cx={100} cy={100} innerRadius={58} outerRadius={88} dataKey="pct" startAngle={90} endAngle={-270} paddingAngle={2}>
                        {products.map((e, i) => <Cell key={i} fill={e.color} />)}
                        {/* @ts-ignore */}
                        <DonutCentre cx={100} cy={100} total={totalOrders} label={t('supplierHome.products.donutLabel')} />
                      </Pie>
                      <Tooltip formatter={(v: any) => [`${v}%`, t('supplierHome.products.donutTooltip')]} contentStyle={{ borderRadius: 10, fontSize: 12, border: `1px solid ${C.hairline}`, boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
                    </PieChart>
                  </div>
                  <div className="grid-leg" style={{ marginTop: 8 }}>
                    {products.map((p, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: p.color, flexShrink: 0 }} />
                        <span style={{ fontSize: 11, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{p.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: C.ink, flexShrink: 0 }}>{p.pct}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>

            {/* DELIVERY PERFORMANCE */}
            <Card style={{ marginBottom: 0 }}>
              <SectionLabel icon={Truck} label={t('supplierHome.delivery.title')} />
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                {loading
                  ? <Sk w="45%" h={52} r={8} style={{ margin: '0 auto' } as any} />
                  : (
                    <>
                      <div style={{ fontSize: 54, fontWeight: 900, color: C.ink, letterSpacing: '-0.04em', lineHeight: 1 }}>
                        {deliveryRate}<span style={{ fontSize: 22, fontWeight: 600, color: C.muted }}>%</span>
                      </div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 5, letterSpacing: '0.03em', textTransform: 'uppercase' }}>
                        {t('supplierHome.delivery.formula')}
                      </div>
                    </>
                  )
                }
              </div>

              <div style={{ height: 6, background: C.hairline, borderRadius: 8, marginBottom: 14, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${deliveryRate}%`, background: deliveryRate >= 90 ? C.primary : C.yellow, borderRadius: 8, transition: 'width 0.9s ease' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid ${C.hairline}` }}>
                {[
                  { labelKey: 'supplierHome.delivery.completed', val: completed.length,  icon: <CheckCircle size={13} color={C.primary} strokeWidth={1.8} /> },
                  { labelKey: 'pending',                         val: pending.length,    icon: <Clock       size={13} color={C.yellow}  strokeWidth={1.8} /> },
                  { labelKey: 'canceled',                        val: cancelled.length,  icon: <XCircle     size={13} color={C.red}     strokeWidth={1.8} /> },
                ].map((s, i) => (
                  <div key={i} style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>{s.icon}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.ink, letterSpacing: '-0.03em' }}>{loading ? '—' : s.val}</div>
                    <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{t(s.labelKey)}</div>
                  </div>
                ))}
              </div>

              {!loading && totalOrders > 0 && (
                deliveryRate < 90 ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', background: C.yellowFg, borderRadius: 8, padding: '9px 12px', border: `1px solid #fde68a` }}>
                    <AlertTriangle size={SZ.sm} color={C.yellow} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: 12, color: '#92400e', lineHeight: 1.4 }}>{t('supplierHome.delivery.belowTarget')}</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: C.primaryFg, borderRadius: 8, padding: '9px 12px', border: `1px solid ${C.accent}` }}>
                    <CheckCircle size={SZ.sm} color={C.primary} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: C.dark, lineHeight: 1.4 }}>{t('supplierHome.delivery.aboveTarget')}</span>
                  </div>
                )
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SupplierHomeScreen;