import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Search, Filter, ChevronDown, ClipboardList } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { OrderService, OrderWithDetails } from '../../../lib/services/orders';
import { useSupplier } from '../../../lib/context/SupplierContext';
import { useBusiness } from '../../../lib/context/BusinessContext';
import OrderDetailsOverlay from '../../../components/orders/OrderDetailsOverlay';
import Spinner from '../../../components/ui/Spinner';
import Pagination from '../../../components/ui/Pagination';
import EmptyState from '../../../components/ui/EmptyState';
import Alert from '../../../components/ui/Alert';
import { supabase } from '../../../lib/supabase';
import Modal from '../../../components/ui/Modal';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';

type TimeFilter = 'today' | 'this_week' | 'this_month' | 'custom' | 'all';

interface SupplierOrderHistoryProps {
  embedded?: boolean;
  embeddedSupplierId?: string;
  onNavigate?: (path: string) => void;
}

export default function SupplierOrderHistory({
  embedded = false,
  embeddedSupplierId,
  onNavigate,
}: SupplierOrderHistoryProps = {}) {
  const { t } = useTranslation();
  const routerNavigate = useNavigate();
  const params = useParams<{ supplierId: string }>();
  const { currentSupplierId, supplierName } = useSupplier();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();

  const navigate            = onNavigate ?? routerNavigate;
  const urlSupplierId       = embeddedSupplierId ?? params.supplierId;
  const effectiveSupplierId = urlSupplierId || currentSupplierId;

  const [orders, setOrders]                         = useState<OrderWithDetails[]>([]);
  const [loading, setLoading]                       = useState(true);
  const [error, setError]                           = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder]           = useState<OrderWithDetails | null>(null);
  const [showOrderDetails, setShowOrderDetails]     = useState(false);
  const [activeStatus, setActiveStatus]             = useState<'All' | 'Confirmed' | 'Pending' | 'Delivered' | 'Canceled'>('All');
  const [searchQuery, setSearchQuery]               = useState('');
  const [timeFilter, setTimeFilter]                 = useState<TimeFilter>('all');
  const [customStartDate, setCustomStartDate]       = useState<Date | null>(null);
  const [customEndDate, setCustomEndDate]           = useState<Date | null>(null);
  const [showDatePickerModal, setShowDatePickerModal] = useState(false);
  const [datePickerDateRange, setDatePickerDateRange] = useState<[Date | null, Date | null]>([null, null]);
  const [currentPage, setCurrentPage]               = useState(1);
  const [totalPages, setTotalPages]                 = useState(1);
  const [totalOrders, setTotalOrders]               = useState(0);
  const [pageSize]                                  = useState(10);
  const [newOrderNotification, setNewOrderNotification] = useState<string | null>(null);

  // ── Fetch orders ──────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchOrders = async () => {
      if (!effectiveSupplierId || !activeBusiness?.id) {
        setError(t('supplierOrderHistory.error.noSupplierSelected'));
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError(null);

        let query = supabase
          .from('orders')
          .select(
            `id, created_at, delivery_date, delivery_time, status, note, total, subtotal, vat,
             business:businesses(id, name, logo_url, address),
             supplier:suppliers(id, name, logo, preferred_contact),
             order_items(id, quantity, unit_price, product_id:items(name, unit))`,
            { count: 'exact' }
          )
          .eq('business_id', activeBusiness.id)
          .eq('supplier_id', effectiveSupplierId);

        if (activeStatus !== 'All') query = query.eq('status', activeStatus.toLowerCase());

        const from = (currentPage - 1) * pageSize;
        const to   = from + pageSize - 1;

        const { data, count, error: fetchError } = await query
          .order('created_at', { ascending: false })
          .range(from, to);

        if (fetchError) throw fetchError;

        const mappedData: OrderWithDetails[] = (data ?? []).map((item: any) => ({
          ...item,
          business: item.business,
          supplier: item.supplier,
          items: (item.order_items || []).map((oi: any) => ({
            id: oi.id,
            name: oi.product_id?.name,
            quantity: oi.quantity,
            price: oi.unit_price,
            unit: oi.product_id?.unit,
          })),
        }));

        setOrders(mappedData);
        setTotalOrders(count || 0);
        setTotalPages(Math.ceil((count || 0) / pageSize));
      } catch (err: any) {
        console.error(t('supplierOrderHistory.error.fetchFailed'), err);
        setError(t('supplierOrderHistory.error.loadFailed'));
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [effectiveSupplierId, activeBusiness?.id, activeStatus, currentPage, pageSize, t]);

  // ── Realtime ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!effectiveSupplierId || !activeBusiness?.id) return;
    const subscriptionPromise = OrderService.subscribeToSupplierOrders(
      effectiveSupplierId,
      (payload) => {
        if (payload.eventType === 'INSERT') {
          setNewOrderNotification(t('supplierOrderHistory.newOrderNotification'));
          setTimeout(() => { setCurrentPage(1); setNewOrderNotification(null); }, 2000);
        } else if (payload.eventType === 'UPDATE') {
          setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o));
        } else if (payload.eventType === 'DELETE') {
          setOrders(prev => prev.filter(o => o.id !== payload.old.id));
        }
      }
    ).catch(err => { console.error(t('supplierOrderHistory.error.subscriptionFailed'), err); return null; });

    return () => {
      subscriptionPromise.then(sub => { if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe(); });
    };
  }, [effectiveSupplierId, t, activeBusiness?.id]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'confirmed': return 'bg-[#DCFCE7] text-[#166534]';
      case 'pending':   return 'bg-[#FEF9C3] text-[#854D0E]';
      case 'delivered': return 'bg-[#DCFCE7] text-[#166534]';
      case 'canceled':  return 'bg-[#FEE2E2] text-[#991B1B]';
      default:          return 'bg-gray-100 text-gray-800';
    }
  };

  const handleViewDetails = (order: OrderWithDetails) => {
    setSelectedOrder(order);
    setShowOrderDetails(true);
  };

  const handleTimeFilterChange = (filter: TimeFilter) => {
    setTimeFilter(filter);
    if (filter === 'custom') {
      setShowDatePickerModal(true);
      setDatePickerDateRange([customStartDate, customEndDate]);
    } else {
      setShowDatePickerModal(false);
      setCustomStartDate(null);
      setCustomEndDate(null);
    }
  };

  const handleApplyCustomDate = () => {
    setCustomStartDate(datePickerDateRange[0]);
    setCustomEndDate(datePickerDateRange[1]);
    setShowDatePickerModal(false);
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const filteredOrders = useMemo(() => {
    let result = orders;
    if (searchQuery) {
      result = result.filter(order =>
        order.business?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.items.some(item => item.name?.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }
    return result.filter(order => {
      const orderDate = new Date(order.created_at);
      if (isNaN(orderDate.getTime())) return false;
      const now           = new Date();
      const startOfToday  = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfWeek   = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());
      const startOfMonth  = new Date(now.getFullYear(), now.getMonth(), 1);
      switch (timeFilter) {
        case 'today':      return orderDate >= startOfToday;
        case 'this_week':  return orderDate >= startOfWeek;
        case 'this_month': return orderDate >= startOfMonth;
        case 'custom': {
          const s = customStartDate ? new Date(new Date(customStartDate).setHours(0, 0, 0, 0)) : null;
          const e = customEndDate   ? new Date(new Date(customEndDate).setHours(23, 59, 59, 999)) : null;
          return (!s || orderDate >= s) && (!e || orderDate <= e);
        }
        default: return true;
      }
    });
  }, [orders, searchQuery, timeFilter, customStartDate, customEndDate]);

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading && orders.length === 0 && !error) {
    return (
      <div className={`bg-white flex items-center justify-center ${embedded ? 'py-16' : 'min-h-screen'}`}>
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  const statuses = ['All', 'Confirmed', 'Pending', 'Delivered', 'Canceled'] as const;

  return (
    <div className={`bg-white ${embedded ? '' : 'min-h-screen'}`}>

      {/* ── Sticky header ── */}
      <header className="sticky top-0 z-10 bg-white border-b border-[#E5E7EB]">
        <div className="px-4 py-3 flex items-center gap-3">
          {!embedded && (
            <button
              onClick={() => navigate(-1 as any)}
              className="p-1.5 rounded-full hover:bg-[#F3F4F6] transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-5 h-5 text-[#111827]" />
            </button>
          )}
          <h1 className="text-[18px] font-semibold text-[#111827] truncate">
            {supplierName
              ? t('supplierOrderHistory.titleWithSupplier', { supplierName })
              : t('supplierOrderHistory.title')}
          </h1>
        </div>

        {/* Search — full width, rounded-full like SuppliersCategory */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3B403C] w-5 h-5" />
            <input
              type="text"
              placeholder={t('supplierOrderHistory.searchPlaceholder')}
              className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500 transition-all text-[15px]"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            <button className="absolute right-4 top-1/2 -translate-y-1/2">
              <Filter className="w-5 h-5 text-[#3B403C]" />
            </button>
          </div>
        </div>

        {/* Status pills — horizontally scrollable */}
        <div className="flex gap-2 overflow-x-auto pb-3 px-4 scrollbar-hide">
          {statuses.map(status => (
            <button
              key={status}
              onClick={() => setActiveStatus(status)}
              className={`h-9 px-4 rounded-full whitespace-nowrap text-[13px] font-medium transition-colors flex-shrink-0 ${
                activeStatus === status
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-[#F6F7F6] text-[#111827]'
              }`}
            >
              {t(`supplierOrderHistory.statuses.${status.toLowerCase()}`)}
            </button>
          ))}
        </div>
      </header>

      {/* ── Notification ── */}
      {newOrderNotification && (
        <Alert variant="success" onClose={() => setNewOrderNotification(null)} className="mx-4 mt-3">
          {newOrderNotification}
        </Alert>
      )}

      {/* ── Content ── */}
      <div className="px-4 pt-4 pb-8">

        {/* Count + time filter row */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-[14px] font-medium text-[#111827]">
            {t('supplierOrderHistory.orderCount', { count: totalOrders })}
          </p>
          <div className="relative">
            <select
              className="appearance-none bg-white border border-[#E5E7EB] text-[13px] text-[#374151] font-medium px-3 py-2 pr-7 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              value={timeFilter}
              onChange={e => handleTimeFilterChange(e.target.value as TimeFilter)}
            >
              <option value="all">{t('supplierOrderHistory.timeFilters.all')}</option>
              <option value="today">{t('supplierOrderHistory.timeFilters.today')}</option>
              <option value="this_week">{t('supplierOrderHistory.timeFilters.this_week')}</option>
              <option value="this_month">{t('supplierOrderHistory.timeFilters.this_month')}</option>
              <option value="custom">
                {customStartDate && customEndDate
                  ? t('supplierOrderHistory.timeFilters.customRangeSet', {
                      startDate: format(customStartDate, 'MMM d'),
                      endDate:   format(customEndDate,   'MMM d'),
                    })
                  : t('supplierOrderHistory.timeFilters.custom')}
              </option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6B7280]" />
          </div>
        </div>

        {/* Error / Empty / List */}
        {error ? (
          <Alert variant="error" className="mb-4">{error}</Alert>
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title={t('supplierOrderHistory.emptyState.title')}
            description={t('supplierOrderHistory.emptyState.description')}
            icon={
              <div className="w-20 h-20 bg-[#F3F4F6] rounded-full flex items-center justify-center">
                <ClipboardList className="w-10 h-10 text-[#D1D5DB]" />
              </div>
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredOrders.map(order => (
              <div
                key={order.id}
                onClick={() => handleViewDetails(order)}
                className="rounded-2xl border border-[#E5E7EB] p-4 space-y-3 cursor-pointer active:bg-[#F9FAFB] hover:border-green-300 hover:shadow-sm transition-all"
              >
                {/* Order header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-[15px] font-semibold text-[#111827]">
                        {t('supplierOrderHistory.orderNumber', { number: order.id.substring(0, 6) })}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusColor(order.status)}`}>
                        {t(`supplierOrderHistory.statuses.${order.status.toLowerCase()}`)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#9CA3AF]">
                      {new Date(order.created_at).toLocaleDateString(t('dateLocale'), {
                        year: 'numeric', month: 'long', day: 'numeric',
                      })}
                    </p>
                  </div>
                  <p className="text-[15px] font-bold text-[#111827] flex-shrink-0">
                    {formatPrice(order.total, currency)}
                  </p>
                </div>

                {/* Delivery date */}
                {order.delivery_date && (
                  <p className="text-[12px] font-medium text-[#6B7280]">
                    {t('supplierOrderHistory.deliverBy', {
                      date: new Date(order.delivery_date).toLocaleDateString(t('dateLocale'), {
                        year: 'numeric', month: 'long', day: 'numeric',
                      }),
                      time: order.delivery_time,
                    })}
                  </p>
                )}

                {/* Items preview */}
                <div className="space-y-1">
                  {order.items.slice(0, 3).map((item, i) => (
                    <p key={i} className="text-[13px] text-[#6B7280]">
                      {item.quantity} {item.unit} {item.name}
                    </p>
                  ))}
                  {order.items.length > 3 && (
                    <p className="text-[13px] text-[#9CA3AF] font-medium">
                      {t('supplierOrderHistory.moreItems', { count: order.items.length - 3 })}
                    </p>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-1 border-t border-[#F3F4F6]">
                  <span className="text-[12px] text-[#9CA3AF]">
                    {t('supplierOrderHistory.itemCount', { count: order.items.length })}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); handleViewDetails(order); }}
                    className="text-[13px] font-semibold text-[#166534] bg-[#F0FDF4] px-3 py-1.5 rounded-full border border-[#DCFCE7] hover:bg-[#DCFCE7] transition-colors active:scale-95"
                  >
                    {t('supplierOrderHistory.viewDetails')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && timeFilter === 'all' && searchQuery === '' && (
          <div className="mt-6">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* ── Order details overlay ── */}
      {selectedOrder && (
        <OrderDetailsOverlay
          isOpen={showOrderDetails}
          onClose={() => setShowOrderDetails(false)}
          order={{
            id: selectedOrder.id,
            number: `#${selectedOrder.id.substring(0, 6)}`,
            status: t(`supplierOrderHistory.statuses.${selectedOrder.status.toLowerCase()}`),
            supplier: { name: supplierName || 'Supplier', logo: selectedOrder.supplier?.logo || '' },
            placedBy: {
              name: selectedOrder.business.name,
              role: t('supplierOrderHistory.customerRole'),
              timeAgo: new Date(selectedOrder.created_at).toLocaleDateString(t('dateLocale')),
            },
            items: selectedOrder.items.map(item => ({
              quantity: item.quantity.toString(),
              unit: item.unit || '',
              name: item.name,
              price: item.price || 0,
            })),
            summary: {
              subtotal: selectedOrder.subtotal || 0,
              vat: selectedOrder.vat || 0,
              total: selectedOrder.total || 0,
            },
            delivery: {
              address: selectedOrder.business.address || 'N/A',
              date: selectedOrder.delivery_date
                ? new Date(selectedOrder.delivery_date).toLocaleDateString(t('dateLocale'))
                : 'N/A',
              estimatedArrival: selectedOrder.delivery_time || 'N/A',
            },
            note: selectedOrder.note || t('supplierOrderHistory.noNotes'),
          }}
          onStatusChange={(orderId, newStatus) =>
            setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus.toLowerCase() } : o))
          }
        />
      )}

      {/* ── Date picker modal ── */}
      <Modal
        isOpen={showDatePickerModal}
        onClose={() => setShowDatePickerModal(false)}
        title={t('supplierOrderHistory.datePicker.title')}
      >
        <div className="p-4">
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-[#374151] mb-1">
                {t('supplierOrderHistory.datePicker.startDate')}
              </label>
              <input
                id="startDate"
                type="date"
                className="w-full border border-[#E5E7EB] rounded-xl shadow-sm p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-green-500"
                value={datePickerDateRange[0] ? format(datePickerDateRange[0], 'yyyy-MM-dd') : ''}
                onChange={e => setDatePickerDateRange([e.target.value ? new Date(e.target.value) : null, datePickerDateRange[1]])}
                max={datePickerDateRange[1] ? format(datePickerDateRange[1], 'yyyy-MM-dd') : undefined}
              />
            </div>
            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-[#374151] mb-1">
                {t('supplierOrderHistory.datePicker.endDate')}
              </label>
              <input
                id="endDate"
                type="date"
                className="w-full border border-[#E5E7EB] rounded-xl shadow-sm p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-green-500"
                value={datePickerDateRange[1] ? format(datePickerDateRange[1], 'yyyy-MM-dd') : ''}
                onChange={e => setDatePickerDateRange([datePickerDateRange[0], e.target.value ? new Date(e.target.value) : null])}
                min={datePickerDateRange[0] ? format(datePickerDateRange[0], 'yyyy-MM-dd') : undefined}
              />
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => setShowDatePickerModal(false)}
              className="flex-1 py-3 text-[14px] font-semibold text-[#374151] bg-[#F3F4F6] rounded-xl hover:bg-[#E5E7EB] transition-colors"
            >
              {t('supplierOrderHistory.datePicker.cancel')}
            </button>
            <button
              onClick={handleApplyCustomDate}
              disabled={!datePickerDateRange[0] || !datePickerDateRange[1] || datePickerDateRange[0] > datePickerDateRange[1]}
              className="flex-1 py-3 text-[14px] font-semibold text-white bg-green-600 rounded-xl hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {t('supplierOrderHistory.datePicker.apply')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}