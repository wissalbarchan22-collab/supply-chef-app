import React, { useState, useEffect } from 'react';
import { ArrowLeft, MapPin, Mail, Phone, Copy, ChevronRight, X, Loader2, CheckCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import CustomerProfileMenu from '../../../components/customers/CustomerProfileMenu';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { getBusinessById, Business } from '../../../lib/services/businesses';
import { supabase } from '../../../lib/supabase';
import { Alert } from '../../../components/ui/Alert';
import { RootState } from '../../../store';
import { useTranslation } from 'react-i18next';

interface OrderRow {
  id: string; total: number; created_at: string;
  status: 'delivered' | 'invoiced' | 'paid';
}

interface ChartPoint { label: string; value: number; }

interface Props {
  embedded?: boolean;
  customerId?: string;
  onClose?: () => void;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

const formatRevenue = (value: number, currencyId: string): string => {
  const symbol = CURRENCY_SYMBOLS[currencyId] ?? currencyId;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatRevenueShort = (value: number, currencyId: string): string => {
  const symbol = CURRENCY_SYMBOLS[currencyId] ?? currencyId;
  if (value === 0) return `${symbol}0`;
  if (value >= 1000) return `${symbol}${(value / 1000).toFixed(0)}k`;
  return `${symbol}${value}`;
};

const formatLastOrdered = (dateString: string | null): string => {
  if (!dateString) return 'N/A';
  const orderDate = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (orderDate.toDateString() === today.toDateString()) return 'Today';
  if (orderDate.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return orderDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

const buildWeeklyData  = (orders: OrderRow[]): ChartPoint[] => {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const map: Record<string, number> = {};
  days.forEach(d => (map[d] = 0));
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  orders.filter(o => new Date(o.created_at) >= weekAgo).forEach(o => {
    const day = days[new Date(o.created_at).getDay()]; map[day] += o.total || 0;
  });
  return days.map(day => ({ label: day, value: map[day] }));
};

const buildMonthlyData = (orders: OrderRow[]): ChartPoint[] => {
  const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
  const map: Record<string, number> = {};
  weeks.forEach(w => (map[w] = 0));
  const now = new Date();
  orders.filter(o => {
    const d = new Date(o.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).forEach(o => {
    const day = new Date(o.created_at).getDate();
    const week = day <= 7 ? 'Week 1' : day <= 14 ? 'Week 2' : day <= 21 ? 'Week 3' : 'Week 4';
    map[week] += o.total || 0;
  });
  return weeks.map(week => ({ label: week, value: map[week] }));
};

const buildAnnualData  = (orders: OrderRow[]): ChartPoint[] => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const map: Record<string, number> = {};
  months.forEach(m => (map[m] = 0));
  const now = new Date();
  orders.filter(o => new Date(o.created_at).getFullYear() === now.getFullYear()).forEach(o => {
    const month = months[new Date(o.created_at).getMonth()]; map[month] += o.total || 0;
  });
  return months.map(month => ({ label: month, value: map[month] }));
};

const CustomActiveDot = (props: any) => {
  const { cx, cy } = props;
  return <circle cx={cx} cy={cy} r={6} fill="white" stroke="#3b82f6" strokeWidth={2.5} />;
};

const SalesInsightsChart = ({ orders, compact = false }: { orders: OrderRow[]; compact?: boolean }) => {
  const { t } = useTranslation();
  const selectedCurrencyId = useSelector((state: RootState) => state.currency.selectedCurrency);
  const [period, setPeriod] = useState<'Weekly' | 'Monthly' | 'Annually'>('Weekly');
  const [activeLabel, setActiveLabel] = useState<string | null>(null);

  const chartData =
    period === 'Weekly'   ? buildWeeklyData(orders) :
    period === 'Monthly'  ? buildMonthlyData(orders) :
    buildAnnualData(orders);

  const maxVal = Math.max(...chartData.map(d => d.value), 1);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-red-400 text-white text-sm font-bold px-3 py-1.5 rounded-lg shadow-lg">
          {formatRevenue(payload[0].value, selectedCurrencyId)}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className={`font-bold text-gray-900 ${compact ? 'text-base' : 'text-xl'}`}>
          {t('customerProfile.chart.title')}
        </h2>
        <select value={period} onChange={e => setPeriod(e.target.value as any)}
          className="border border-gray-300 rounded-full px-3 py-1 text-xs focus:ring-green-500 focus:border-green-500 bg-white text-gray-700 font-medium">
          <option value="Weekly">{t('customerProfile.chart.weekly')}</option>
          <option value="Monthly">{t('customerProfile.chart.monthly')}</option>
          <option value="Annually">{t('customerProfile.chart.annually')}</option>
        </select>
      </div>
      <div className={`w-full ${compact ? 'h-44' : 'h-56'}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 20, right: 10, left: 0, bottom: 0 }}
            onMouseLeave={() => setActiveLabel(null)}
            onMouseMove={(e: any) => { if (e?.activePayload?.[0]) setActiveLabel(e.activePayload[0].payload.label); }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: compact ? 10 : 12, fill: '#9ca3af' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: compact ? 9 : 11, fill: '#9ca3af' }}
              tickFormatter={v => formatRevenueShort(v, selectedCurrencyId)} width={compact ? 38 : 45} domain={[0, maxVal * 1.3]} />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#ef4444', strokeWidth: 1, strokeDasharray: '4 4' }} />
            {activeLabel && <ReferenceLine x={activeLabel} stroke="#ef4444" strokeWidth={1} strokeDasharray="4 4" />}
            <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2.5} dot={false} activeDot={<CustomActiveDot />} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const InfoRow = ({ icon: Icon, text, onCopy, copied }: { icon: React.ElementType; text: string; onCopy: () => void; copied: boolean }) => (
  <div className="flex items-center justify-between px-4 py-3.5 bg-gray-100 rounded-xl">
    <div className="flex items-center gap-3 min-w-0">
      <Icon className="w-5 h-5 text-gray-500 flex-shrink-0" />
      <span className="text-gray-800 font-medium text-sm truncate">{text}</span>
    </div>
    <button onClick={onCopy} className="ml-3 p-1.5 rounded-lg hover:bg-gray-200 transition-colors flex-shrink-0">
      {copied ? <CheckCircle className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-gray-500" />}
    </button>
  </div>
);

const StatBox = ({ title, value, align, hint }: { title: string; value: string; align: 'left' | 'center'; hint?: string }) => (
  <div className={`flex flex-col px-3 ${align === 'center' ? 'items-center' : 'items-start'}`}>
    <p className="text-gray-500 text-xs mb-0.5">{title}</p>
    <p className="font-bold text-base text-gray-900 leading-tight">{value}</p>
    {hint && <p className="text-gray-400 text-[10px] mt-0.5 text-center">{hint}</p>}
  </div>
);

export default function CustomerProfile({ embedded = false, customerId: propCustomerId, onClose }: Props = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { customerId: paramCustomerId } = useParams<{ customerId: string }>();
  const customerId = propCustomerId ?? paramCustomerId;

  const { activeBusiness }   = useBusiness();
  const selectedCurrencyId   = useSelector((state: RootState) => state.currency.selectedCurrency);

  const [customer,      setCustomer]      = useState<Business | null>(null);
  const [ownerContact,  setOwnerContact]  = useState<{ email: string | null; phone: string | null }>({ email: null, phone: null });
  const [stats,         setStats]         = useState({ ordersPlaced: 0, totalRevenue: 0, lastOrdered: 'N/A' });
  const [revenueOrders, setRevenueOrders] = useState<OrderRow[]>([]);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [copiedText,    setCopiedText]    = useState<string | null>(null);

  useEffect(() => {
    const fetchCustomerData = async () => {
      if (!customerId || !activeBusiness?.id) {
        setLoading(false);
        setError(t('customerProfile.error.missingInfo'));
        return;
      }
      setLoading(true); setError(null);
      try {
        const { data: supplierRow, error: supplierLookupError } = await supabase
          .from('suppliers').select('id').eq('business_id', activeBusiness.id).single();
        if (supplierLookupError || !supplierRow) throw new Error('Could not resolve supplier for this business.');
        const supplierId = supplierRow.id;

        const [businessDetails, ordersResponse, relationshipResponse, ownerResponse] = await Promise.all([
          getBusinessById(customerId),
          supabase.from('orders').select('id, total, created_at, status')
            .eq('business_id', customerId).eq('supplier_id', supplierId)
            .in('status', ['delivered', 'invoiced', 'paid']),
          supabase.from('supplier_customer_relationships').select('relationship_origin')
            .eq('supplier_business_id', activeBusiness.id).eq('customer_business_id', customerId).single(),
          supabase.from('team_members').select('email, phone')
            .eq('business_id', customerId).eq('role', 'owner').single(),
        ]);

        if (!businessDetails) throw new Error(t('customerProfile.error.notFound'));
        setCustomer(businessDetails);

        const { data: ownerData } = ownerResponse;
        if (ownerData) setOwnerContact({ email: ownerData.email, phone: ownerData.phone });

        const { data: ordersData, error: ordersError } = ordersResponse;
        if (ordersError) throw ordersError;

        const orders = (ordersData ?? []) as OrderRow[];
        setRevenueOrders(orders);

        const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
        const ordersPlaced = orders.length;
        let lastOrdered = 'N/A';
        if (orders.length > 0) {
          const latest = orders.reduce((a, b) => new Date(a.created_at) > new Date(b.created_at) ? a : b);
          lastOrdered = formatLastOrdered(latest.created_at);
        }
        setStats({ ordersPlaced, totalRevenue, lastOrdered });

        const { data: relationship } = relationshipResponse;
        setIsNewCustomer(relationship?.relationship_origin === 'supplier_invited');
      } catch (err: any) {
        setError(err.message || t('error.unexpected'));
      } finally { setLoading(false); }
    };
    fetchCustomerData();
  }, [customerId, activeBusiness, t]);

  const handleCopy = (text: string | null | undefined) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  const handleNavigateToOrders = () => {
    if (customerId) navigate(`/supplier/customers/${customerId}/orders`);
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center bg-white ${embedded ? 'h-full' : 'w-full h-screen'}`}>
        <Loader2 className="w-10 h-10 animate-spin text-green-600" />
      </div>
    );
  }
  if (error)     return <div className="p-4"><Alert variant="error">{error}</Alert></div>;
  if (!customer) return <div className="p-4"><Alert variant="error">{t('customerProfile.error.couldNotLoad')}</Alert></div>;

  const bannerImage = (customer as any).banner_url || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop';
  const logo        = customer.logo_url || 'https://static.vecteezy.com/system/resources/previews/005/337/799/original/icon-image-not-found-free-vector.jpg';
  const email       = ownerContact.email  || (customer as any).email;
  const phone       = ownerContact.phone  || (customer as any).phone;

  if (embedded) {
    return (
      <div className="flex flex-col h-full bg-white overflow-hidden">
        <div className="relative w-full h-32 flex-shrink-0">
          <img src={bannerImage} alt="Banner" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-transparent" />
          <button onClick={handleBack} className="absolute top-3 left-3 w-8 h-8 bg-white/90 rounded-full shadow flex items-center justify-center hover:bg-white transition-colors">
            <ArrowLeft className="w-4 h-4 text-gray-800" />
          </button>
          <div className="absolute -bottom-8 left-4 w-16 h-16 rounded-full bg-white p-0.5 shadow-lg">
            <img src={logo} alt={customer.name} className="w-full h-full rounded-full object-cover" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-10 pb-6">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h1 className="text-lg font-bold text-gray-900">{customer.name}</h1>
            {isNewCustomer && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-white text-gray-700 border border-gray-300">
                <X className="w-3 h-3" /> {t('customerProfile.newCustomer')}
              </span>
            )}
          </div>

          <p className="text-gray-500 text-sm leading-relaxed mb-2">
            {(customer as any).description || t('customerProfile.noDescription')}
          </p>

          <div className="flex items-center gap-1.5 text-gray-400 text-xs mb-4">
            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{customer.address || t('customerProfile.noAddress')}</span>
          </div>

          <div className="space-y-2 mb-4">
            <InfoRow icon={Mail}   text={email || t('customerProfile.noEmail')}   onCopy={() => handleCopy(email)}            copied={copiedText === email} />
            <InfoRow icon={Phone}  text={phone || t('customerProfile.noPhone')}   onCopy={() => handleCopy(phone)}            copied={copiedText === phone} />
            <InfoRow icon={MapPin} text={customer.address || t('customerProfile.noAddress')} onCopy={() => handleCopy(customer.address)} copied={copiedText === customer.address} />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4">
            <div className="grid grid-cols-3 divide-x divide-gray-200">
              <StatBox title={t('customerProfile.stats.orders')}    value={`${stats.ordersPlaced}`}                           align="left" />
              <StatBox title={t('customerProfile.stats.revenue')}   value={formatRevenue(stats.totalRevenue, selectedCurrencyId)} align="center" hint={t('customerProfile.stats.revenueHint')} />
              <StatBox title={t('customerProfile.stats.lastOrder')} value={stats.lastOrdered}                                 align="center" />
            </div>
          </div>

          <SalesInsightsChart orders={revenueOrders} compact />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="relative w-full h-48">
        <img src={bannerImage} alt="Restaurant Banner" className="w-full h-full object-cover" />
        <button onClick={handleBack} className="absolute top-4 left-4 w-10 h-10 bg-white rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 active:bg-gray-100">
          <ArrowLeft className="w-5 h-5 text-gray-800" />
        </button>
        <CustomerProfileMenu customerId={customerId} />
        <div className="absolute -bottom-12 left-6 w-24 h-24 rounded-full bg-white p-1 shadow-lg">
          <img src={logo} alt={customer.name + ' Logo'} className="w-full h-full rounded-full object-cover" />
        </div>
      </div>

      <div className="px-5 pt-16 pb-8">
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          <h1 className="text-2xl font-bold text-gray-900">{customer.name}</h1>
          {isNewCustomer && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-white text-gray-700 border border-gray-300">
              <X className="w-3.5 h-3.5" /> {t('customerProfile.newCustomer')}
            </span>
          )}
        </div>

        <p className="text-gray-500 text-base leading-relaxed mb-3">
          {(customer as any).description || t('customerProfile.noDescription')}
        </p>

        <div className="flex items-center gap-2 text-gray-400 text-sm mb-7">
          <MapPin className="w-4 h-4 flex-shrink-0" />
          <span>{customer.address || t('customerProfile.noAddress')}</span>
        </div>

        <div className="space-y-3 mb-7">
          <InfoRow icon={Mail}   text={email || t('customerProfile.noEmail')}   onCopy={() => handleCopy(email)}            copied={copiedText === email} />
          <InfoRow icon={Phone}  text={phone || t('customerProfile.noPhone')}   onCopy={() => handleCopy(phone)}            copied={copiedText === phone} />
          <InfoRow icon={MapPin} text={customer.address || t('customerProfile.noAddress')} onCopy={() => handleCopy(customer.address)} copied={copiedText === customer.address} />
        </div>

        <div onClick={handleNavigateToOrders}
          className="bg-white rounded-2xl border border-gray-200 p-4 mb-7 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors">
          <div className="grid grid-cols-3 divide-x divide-gray-200 flex-grow">
            <StatBox title={t('customerProfile.stats.ordersPlaced')} value={t('customerProfile.stats.ordersValue', { count: stats.ordersPlaced })} align="left" />
            <StatBox title={t('customerProfile.stats.totalRevenue')} value={formatRevenue(stats.totalRevenue, selectedCurrencyId)} align="center" hint={t('customerProfile.stats.revenueHintFull')} />
            <StatBox title={t('customerProfile.stats.lastOrdered')}  value={stats.lastOrdered} align="center" />
          </div>
          <ChevronRight className="w-5 h-5 text-gray-400 ml-3 flex-shrink-0" />
        </div>

        <SalesInsightsChart orders={revenueOrders} />
      </div>
    </div>
  );
}