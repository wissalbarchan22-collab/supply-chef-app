import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, ClipboardList, ChevronDown, Search } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { OrderWithDetails, OrderItem } from '../../../lib/services/orders';
import { getBusinessById, Business } from '../../../lib/services/businesses';
import { SupplierService } from '../../../lib/services/suppliers';
import { supabase } from '../../../lib/supabase';
import { Spinner } from '../../../components/ui/Spinner';
import { Alert } from '../../../components/ui/Alert';
import EmptyState from '../../../components/ui/EmptyState';
import Modal from '../../../components/ui/Modal';
import SupplierOrderDetailsOverlay from '../../../components/orders/SupplierOrderDetailsOverlay';
import { useTranslation } from 'react-i18next';

type TimeFilter = 'today' | 'this_week' | 'this_month' | 'custom' | 'all';

interface DisplayOrder extends OrderWithDetails {
  order_number: string;
}

interface Props {
  embedded?: boolean;
  customerId?: string;
  supplierId?: string;
  onClose?: () => void;
}

export default function CustomerOrderHistory({ embedded, customerId: propCustomerId, supplierId: propSupplierId, onClose }: Props = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { conversationId: paramConversationId } = useParams<{ conversationId: string }>();
  const { activeBusiness } = useBusiness();

  const [orders,              setOrders]              = useState<DisplayOrder[]>([]);
  const [loading,             setLoading]             = useState(true);
  const [error,               setError]               = useState<string | null>(null);
  const [customer,            setCustomer]            = useState<Business | null>(null);
  const [activeStatus,        setActiveStatus]        = useState<'All' | 'Confirmed' | 'Pending' | 'Delivered' | 'Canceled'>('All');
  const [timeFilter,          setTimeFilter]          = useState<TimeFilter>('all');
  const [customStartDate,     setCustomStartDate]     = useState<Date | null>(null);
  const [customEndDate,       setCustomEndDate]       = useState<Date | null>(null);
  const [searchQuery,         setSearchQuery]         = useState('');
  const [showDatePickerModal, setShowDatePickerModal] = useState(false);
  const [datePickerDateRange, setDatePickerDateRange] = useState<[Date | null, Date | null]>([null, null]);
  const [selectedOrder,       setSelectedOrder]       = useState<DisplayOrder | null>(null);
  const [showOrderDetails,    setShowOrderDetails]    = useState(false);

  useEffect(() => {
    const fetchOrderData = async () => {
      if (!activeBusiness) {
        setError(t('customerOrderHistory.error.missingData'));
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        let customerBusinessId: string | null = propCustomerId ?? null;
        let resolvedSupplierId: string | null = propSupplierId ?? null;

        if (!embedded && paramConversationId) {
          const { data: conv, error: convErr } = await supabase.from('conversations').select('business_id').eq('id', paramConversationId).maybeSingle();
          if (convErr) throw convErr;
          if (!conv) throw new Error('Conversation not found');
          customerBusinessId = conv.business_id;
        }

        if (!customerBusinessId) throw new Error('Customer not resolved');

        let supplier: { id: string } | null = resolvedSupplierId ? { id: resolvedSupplierId } : null;
        if (!supplier) {
          const { data: intData } = await supabase.from('suppliers').select('id').eq('business_id', activeBusiness.id).eq('is_internal', true).limit(1);
          if (intData?.length) supplier = { id: intData[0].id };
          else {
            const { data: anyData } = await supabase.from('suppliers').select('id').eq('business_id', activeBusiness.id).limit(1);
            supplier = anyData?.[0] ? { id: anyData[0].id } : null;
          }
        }

        const customerData = await getBusinessById(customerBusinessId);
        if (customerData) setCustomer(customerData);
        else throw new Error('Customer not found');

        if (!supplier) throw new Error('Supplier not found');

        let query = supabase.from('orders')
          .select('id, created_at, delivery_date, status, total, subtotal, note, order_items(id, quantity, unit_price, product_id:items(name, unit))')
          .eq('business_id', customerBusinessId).eq('supplier_id', supplier.id);

        if (activeStatus !== 'All') query = query.eq('status', activeStatus.toLowerCase());

        const { data, error: fetchError } = await query.order('created_at', { ascending: false });
        if (fetchError) throw fetchError;

        const mappedData: DisplayOrder[] = (data ?? []).map((item: any) => ({
          ...item,
          order_number: item.id.substring(0, 6).toUpperCase(),
          total_price: item.total,
          items: (item.order_items || []).map((oi: any): OrderItem => ({
            id: oi.id, name: oi.product_id?.name || 'Unknown Item',
            quantity: oi.quantity, price: oi.unit_price, unit: oi.product_id?.unit || 'pc',
          })),
        }));
        setOrders(mappedData);
      } catch (err: any) {
        setError(err.message || t('error.unexpected'));
      } finally {
        setLoading(false);
      }
    };
    fetchOrderData();
  }, [paramConversationId, propCustomerId, activeBusiness, activeStatus, propSupplierId, embedded, t]);

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed': return 'bg-[#DCFCE7] text-[#166534]';
      case 'pending':   return 'bg-[#FEF9C3] text-[#854D0E]';
      case 'delivered': return 'bg-[#DCFCE7] text-[#166534]';
      case 'canceled':  return 'bg-[#FEE2E2] text-[#991B1B]';
      default:          return 'bg-gray-100 text-gray-800';
    }
  };

  const handleTimeFilterChange = (filter: TimeFilter) => {
    setTimeFilter(filter);
    if (filter === 'custom') { setShowDatePickerModal(true); setDatePickerDateRange([customStartDate, customEndDate]); }
    else { setCustomStartDate(null); setCustomEndDate(null); }
  };

  const filteredOrders = useMemo(() => {
    let result = orders;
    if (searchQuery) {
      result = result.filter(o =>
        o.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.items.some(i => i.name?.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }
    return result.filter(order => {
      const orderDate = new Date(order.created_at);
      if (isNaN(orderDate.getTime())) return false;
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfWeek  = new Date(startOfToday); startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      switch (timeFilter) {
        case 'today':      return orderDate >= startOfToday;
        case 'this_week':  return orderDate >= startOfWeek;
        case 'this_month': return orderDate >= startOfMonth;
        case 'custom': {
          const s = customStartDate ? new Date(new Date(customStartDate).setHours(0,0,0,0))     : null;
          const e = customEndDate   ? new Date(new Date(customEndDate).setHours(23,59,59,999)) : null;
          return (!s || orderDate >= s) && (!e || orderDate <= e);
        }
        default: return true;
      }
    });
  }, [orders, searchQuery, timeFilter, customStartDate, customEndDate]);

  const handleBack = () => { if (embedded && onClose) onClose(); else navigate(-1); };

  const statusOptions = [
    { key: 'All',       label: t('customerOrderHistory.status.all') },
    { key: 'Confirmed', label: t('customerOrderHistory.status.confirmed') },
    { key: 'Pending',   label: t('customerOrderHistory.status.pending') },
    { key: 'Delivered', label: t('customerOrderHistory.status.delivered') },
    { key: 'Canceled',  label: t('customerOrderHistory.status.canceled') },
  ];

  return (
    <div className={embedded ? 'flex flex-col h-full' : 'min-h-screen bg-white'}>

      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={handleBack} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-medium">
          {customer?.name
            ? t('customerOrderHistory.titleWithCustomer', { name: customer.name })
            : t('customerOrderHistory.title')}
        </h1>
      </header>

      <div className={`p-4 ${embedded ? 'flex-1 overflow-y-auto' : ''}`}>
        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input type="text" placeholder={t('customerOrderHistory.search.placeholder')}
            className="w-full pl-12 pr-4 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </div>

        {/* Status pills */}
        <div className="flex gap-2 overflow-x-auto pb-4 -mx-4 px-4 mb-4">
          {statusOptions.map(s => (
            <button key={s.key} onClick={() => setActiveStatus(s.key as any)}
              className={`h-10 px-4 rounded-full whitespace-nowrap text-sm font-medium flex-shrink-0 ${activeStatus === s.key ? 'bg-[#22C55E] text-white' : 'bg-[#F6F7F6] text-[#111827]'}`}>
              {s.label}
            </button>
          ))}
        </div>

        {/* Count + time filter */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-[16px] font-medium text-[#111827]">
            {t('customerOrderHistory.orders.count', { count: filteredOrders.length })}
          </h2>
          <div className="relative">
            <select
              className="appearance-none bg-white border border-gray-300 px-4 py-2 pr-8 rounded-md text-sm text-gray-700 focus:outline-none focus:ring-green-500 focus:border-green-500"
              value={timeFilter}
              onChange={e => handleTimeFilterChange(e.target.value as TimeFilter)}>
              <option value="all">{t('customerOrderHistory.timeFilter.all')}</option>
              <option value="today">{t('customerOrderHistory.timeFilter.today')}</option>
              <option value="this_week">{t('customerOrderHistory.timeFilter.thisWeek')}</option>
              <option value="this_month">{t('customerOrderHistory.timeFilter.thisMonth')}</option>
              <option value="custom">
                {customStartDate && customEndDate
                  ? `${format(customStartDate, 'MMM d')} – ${format(customEndDate, 'MMM d')}`
                  : t('customerOrderHistory.timeFilter.custom')}
              </option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Content */}
        {loading && <div className="flex justify-center mt-4"><Spinner /></div>}
        {error && <Alert variant="error">{error}</Alert>}
        {!loading && !error && filteredOrders.length === 0 && (
          <EmptyState
            title={t('customerOrderHistory.empty.title')}
            description={t('customerOrderHistory.empty.description')}
            icon={<div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center"><ClipboardList className="w-10 h-10 text-gray-400" /></div>}
          />
        )}
        {!loading && !error && filteredOrders.length > 0 && (
          <div className="space-y-4">
            {filteredOrders.map(order => (
              <div key={order.id}
                className="rounded-xl border border-[#D7DBD7] p-3 space-y-2 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => { setSelectedOrder(order); setShowOrderDetails(true); }}>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-[16px] font-medium text-[#111827]">
                        {t('customerOrderHistory.orders.number', { number: order.order_number })}
                      </h3>
                      <span className={`px-2 py-1 rounded-2xl text-xs ${getStatusColor(order.status)}`}>{order.status}</span>
                    </div>
                    <p className="text-[12px] text-[#6B7280]">
                      {new Date(order.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {order.delivery_date && (
                    <p className="text-[12px] font-medium text-[#3B403C]">
                      {t('customerOrderHistory.orders.deliverBy', {
                        date: new Date(order.delivery_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
                      })}
                    </p>
                  )}
                  <div className="space-y-1">
                    {order.items.slice(0, 3).map((item, i) => (
                      <p key={i} className="text-[14px] text-[#6B7280]">{item.quantity} {item.unit} {item.name}</p>
                    ))}
                    {order.items.length > 3 && (
                      <p className="text-[14px] text-[#6B7280] font-medium">
                        {t('customerOrderHistory.orders.moreItems', { count: order.items.length - 3 })}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] text-[#6B7280]">
                      {t('customerOrderHistory.orders.itemCount', { count: order.items.length })}
                    </span>
                    <span className="text-[#6B7280]">|</span>
                    <span className="text-[14px] font-medium text-[#111827]">${order.total?.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); setSelectedOrder(order); setShowOrderDetails(true); }}
                    className="w-[123px] h-10 rounded-full text-[#111827] hover:bg-gray-100 text-sm">
                    {t('customerOrderHistory.orders.viewDetails')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedOrder && customer && (
        <SupplierOrderDetailsOverlay
          isOpen={showOrderDetails}
          onClose={() => setShowOrderDetails(false)}
          order={{
            id: selectedOrder.id,
            number: `#${selectedOrder.order_number}`,
            status: selectedOrder.status,
            customer: { name: customer.name, logo: customer.logo_url || '' },
            confirmedBy: { name: 'Mikel Smith', role: 'Sales rep', timeAgo: '30min ago' },
            items: selectedOrder.items.map(i => ({ quantity: i.quantity, unit: i.unit || '', name: i.name || 'N/A', price: i.price || 0 })),
            summary: { subtotal: selectedOrder.subtotal, vat: 0, total: selectedOrder.total },
            delivery: {
              address: customer.address || 'N/A',
              date: selectedOrder.delivery_date ? new Date(selectedOrder.delivery_date).toLocaleDateString('en-US') : 'N/A',
              estimatedArrival: 'N/A',
            },
            note: selectedOrder.note || 'N/A',
          }}
        />
      )}

      <Modal isOpen={showDatePickerModal} onClose={() => setShowDatePickerModal(false)} title={t('customerOrderHistory.datePicker.title')}>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">{t('customerOrderHistory.datePicker.startDate')}</label>
            <input type="date" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={datePickerDateRange[0] ? format(datePickerDateRange[0], 'yyyy-MM-dd') : ''}
              onChange={e => setDatePickerDateRange([e.target.value ? new Date(e.target.value) : null, datePickerDateRange[1]])}
              max={datePickerDateRange[1] ? format(datePickerDateRange[1], 'yyyy-MM-dd') : undefined} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">{t('customerOrderHistory.datePicker.endDate')}</label>
            <input type="date" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
              value={datePickerDateRange[1] ? format(datePickerDateRange[1], 'yyyy-MM-dd') : ''}
              onChange={e => setDatePickerDateRange([datePickerDateRange[0], e.target.value ? new Date(e.target.value) : null])}
              min={datePickerDateRange[0] ? format(datePickerDateRange[0], 'yyyy-MM-dd') : undefined} />
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={() => setShowDatePickerModal(false)} className="px-4 py-2 text-sm text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300">
              {t('customerOrderHistory.datePicker.cancel')}
            </button>
            <button
              onClick={() => { setCustomStartDate(datePickerDateRange[0]); setCustomEndDate(datePickerDateRange[1]); setShowDatePickerModal(false); }}
              disabled={!datePickerDateRange[0] || !datePickerDateRange[1]}
              className="px-4 py-2 text-sm text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50">
              {t('customerOrderHistory.datePicker.apply')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}