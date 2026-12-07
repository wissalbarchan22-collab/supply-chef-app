import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Download, FileText, FileSpreadsheet, Loader2, Info } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../../../lib/supabase';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { Alert } from '../../../components/ui/Alert';
import { RootState } from '../../../store';
import { useTranslation } from 'react-i18next';

interface OrderRow {
  id: string; total: number; subtotal: number;
  created_at: string; status: 'delivered' | 'invoiced' | 'paid'; item_count: number;
}

type FilterType = 'all' | 'invoiced' | 'paid';

interface Props {
  embedded?: boolean;
  customerId?: string;
  onClose?: () => void;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

const formatCurrency = (value: number, currencyId: string): string => {
  const symbol = CURRENCY_SYMBOLS[currencyId] ?? currencyId;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (dateString: string): string =>
  new Date(dateString).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

const shortId = (id: string): string => id.slice(0, 8).toUpperCase();

export default function CustomerOrders({ embedded = false, customerId: propCustomerId, onClose }: Props = {}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { customerId: paramCustomerId } = useParams<{ customerId: string }>();
  const customerId = propCustomerId ?? paramCustomerId;

  const { activeBusiness }   = useBusiness();
  const selectedCurrencyId   = useSelector((state: RootState) => state.currency.selectedCurrency);

  const [orders,         setOrders]         = useState<OrderRow[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState<string | null>(null);
  const [activeFilter,   setActiveFilter]   = useState<FilterType>('all');
  const [isDownloadOpen, setDownloadOpen]   = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);

  const STATUS_CONFIG = {
    invoiced:  { labelKey: 'customerOrders.status.invoiced', bg: 'bg-blue-100',  text: 'text-blue-700',  dot: 'bg-blue-500'  },
    paid:      { labelKey: 'customerOrders.status.paid',     bg: 'bg-green-100', text: 'text-green-700', dot: 'bg-green-500' },
    delivered: { labelKey: 'customerOrders.status.invoiced', bg: 'bg-blue-100',  text: 'text-blue-700',  dot: 'bg-blue-500'  },
  };

  useEffect(() => { loadOrders(); }, [customerId, activeBusiness]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (downloadRef.current && !downloadRef.current.contains(e.target as Node))
        setDownloadOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadOrders = async () => {
    if (!customerId || !activeBusiness?.id) {
      setError(t('customerOrders.error.missingInfo'));
      setLoading(false);
      return;
    }
    setLoading(true); setError(null);
    try {
      const { data: supplierRow, error: supplierError } = await supabase
        .from('suppliers').select('id').eq('business_id', activeBusiness.id).single();
      if (supplierError || !supplierRow) throw new Error('Could not resolve supplier.');

      const { data, error: ordersError } = await supabase
        .from('orders')
        .select('id, total, subtotal, created_at, status, order_items(count)')
        .eq('business_id', customerId).eq('supplier_id', supplierRow.id)
        .in('status', ['delivered', 'invoiced', 'paid'])
        .order('created_at', { ascending: false });
      if (ordersError) throw ordersError;

      setOrders((data ?? []).map((o: any) => ({
        id: o.id, total: o.total ?? 0, subtotal: o.subtotal ?? 0,
        created_at: o.created_at, status: o.status,
        item_count: o.order_items?.[0]?.count ?? 0,
      })));
    } catch (err: any) {
      setError(err.message || t('error.unexpected'));
    } finally { setLoading(false); }
  };

  const filteredOrders = activeFilter === 'all'
    ? orders
    : orders.filter((o) => {
        if (activeFilter === 'invoiced') return o.status === 'invoiced' || o.status === 'delivered';
        return o.status === activeFilter;
      });

  const totalOrders  = filteredOrders.length;
  const totalItems   = filteredOrders.reduce((s, o) => s + o.item_count, 0);
  const totalRevenue = filteredOrders.reduce((s, o) => s + o.total, 0);
  const countAll      = orders.length;
  const countInvoiced = orders.filter((o) => o.status === 'invoiced' || o.status === 'delivered').length;
  const countPaid     = orders.filter((o) => o.status === 'paid').length;

  const handleDownload = (format: 'pdf' | 'excel') => {
    const symbol = CURRENCY_SYMBOLS[selectedCurrencyId] ?? selectedCurrencyId;
    const rows = filteredOrders.map((o) => [
      shortId(o.id), o.item_count, formatDate(o.created_at),
      t(STATUS_CONFIG[o.status]?.labelKey ?? 'customerOrders.status.invoiced'),
      formatCurrency(o.total, selectedCurrencyId),
    ]);
    if (format === 'pdf') {
      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.text(t('customerOrders.title'), 14, 15);
      autoTable(doc, {
        head: [[t('customerOrders.table.orderId'), t('customerOrders.table.items'), t('customerOrders.table.date'), t('customerOrders.table.status'), `${t('customerOrders.table.revenue')} (${symbol})`]],
        body: rows, startY: 22,
      });
      doc.save('customer-orders.pdf');
    } else {
      const headers = [t('customerOrders.table.orderId'), t('customerOrders.table.items'), t('customerOrders.table.date'), t('customerOrders.table.status'), `${t('customerOrders.table.revenue')} (${symbol})`];
      const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'customer-orders.csv';
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
    }
    setDownloadOpen(false);
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  if (loading) {
    return (
      <div className={`flex justify-center items-center bg-white ${embedded ? 'h-full' : 'w-full h-screen'}`}>
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  if (error) return <div className="p-4"><Alert variant="error">{error}</Alert></div>;

  const filterTabs = [
    { key: 'all'      as FilterType, labelKey: 'customerOrders.filters.all',      count: countAll },
    { key: 'invoiced' as FilterType, labelKey: 'customerOrders.filters.invoiced',  count: countInvoiced },
    { key: 'paid'     as FilterType, labelKey: 'customerOrders.filters.paid',      count: countPaid },
  ];

  const tableContent = (
    <div className={`${embedded ? '' : 'mx-4'} mt-4 mb-8 bg-white rounded-2xl border border-gray-200 overflow-hidden`}>
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <FileText className="w-10 h-10 mb-3 opacity-30" />
          <p className="text-sm">{t('customerOrders.empty')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="py-3 px-4 text-left text-xs font-semibold text-gray-500 bg-gray-50">
                  {t('customerOrders.table.orderId')} <span className="ml-1 text-gray-400 font-normal">({totalOrders})</span>
                </th>
                <th className="py-3 px-4 text-center text-xs font-semibold text-gray-500 bg-gray-50">
                  {t('customerOrders.table.items')} <span className="ml-1 text-gray-400 font-normal">({totalItems})</span>
                </th>
                <th className="py-3 px-4 text-center text-xs font-semibold text-gray-500 bg-gray-50">
                  {t('customerOrders.table.date')}
                </th>
                <th className="hidden sm:table-cell py-3 px-4 text-center text-xs font-semibold text-gray-500 bg-gray-50">
                  {t('customerOrders.table.status')}
                </th>
                <th className="py-3 px-4 text-right text-xs font-semibold text-gray-500 bg-gray-50">
                  {t('customerOrders.table.revenue')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((order) => {
                const cfg = STATUS_CONFIG[order.status] ?? { labelKey: 'customerOrders.status.invoiced', bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400' };
                return (
                  <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-4 text-left">
                      <span className="text-sm font-mono font-semibold text-gray-800">#{shortId(order.id)}</span>
                    </td>
                    <td className="py-4 px-4 text-center text-sm text-gray-600">{order.item_count}</td>
                    <td className="py-4 px-4 text-center text-sm text-gray-500">{formatDate(order.created_at)}</td>
                    <td className="hidden sm:table-cell py-4 px-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        {t(cfg.labelKey)}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right text-sm font-semibold text-gray-900">
                      {formatCurrency(order.total, selectedCurrencyId)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {filteredOrders.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50">
                  <td colSpan={3} className="sm:hidden py-3 px-4 text-sm font-semibold text-gray-600">{t('customerOrders.table.total')}</td>
                  <td colSpan={4} className="hidden sm:table-cell py-3 px-4 text-sm font-semibold text-gray-600">{t('customerOrders.table.total')}</td>
                  <td className="py-3 px-4 text-right text-sm font-bold text-gray-900">
                    {formatCurrency(totalRevenue, selectedCurrencyId)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return (
      <div className="flex flex-col h-full bg-white overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="p-1.5 rounded-lg hover:bg-gray-100">
              <ArrowLeft className="w-5 h-5 text-gray-800" />
            </button>
            <h1 className="text-base font-bold text-gray-900">{t('customerOrders.titleEmbedded')}</h1>
          </div>
          <div ref={downloadRef} className="relative">
            <button onClick={() => setDownloadOpen(!isDownloadOpen)} className="p-1.5 rounded-lg hover:bg-gray-100">
              <Download className="w-4 h-4 text-gray-700" />
            </button>
            {isDownloadOpen && (
              <div className="absolute top-full right-0 mt-2 w-44 bg-white rounded-xl shadow-lg z-50 border border-gray-100 overflow-hidden">
                <button onClick={() => handleDownload('pdf')} className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">
                  <FileText className="w-4 h-4 mr-3 text-red-500" /> {t('customerOrders.export.pdf')}
                </button>
                <button onClick={() => handleDownload('excel')} className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">
                  <FileSpreadsheet className="w-4 h-4 mr-3 text-green-600" /> {t('customerOrders.export.excel')}
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 pb-6">
          <div className="mt-3 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2.5 flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-700 leading-relaxed">
              <strong>{t('customerOrders.status.invoiced')}</strong> {t('customerOrders.infoBanner.and')} <strong>{t('customerOrders.status.paid')}</strong> {t('customerOrders.infoBanner.text')}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3">
            {[
              { labelKey: 'customerOrders.summary.orders',  value: totalOrders },
              { labelKey: 'customerOrders.summary.items',   value: totalItems },
              { labelKey: 'customerOrders.summary.revenue', value: formatCurrency(totalRevenue, selectedCurrencyId) },
            ].map(stat => (
              <div key={stat.labelKey} className="bg-white rounded-xl p-2.5 border border-gray-200 text-center">
                <p className="text-[10px] text-gray-400 mb-0.5">{t(stat.labelKey)}</p>
                <p className="text-lg font-bold text-gray-900 leading-tight">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-2 mt-3">
            {filterTabs.map((tab) => (
              <button key={tab.key} onClick={() => setActiveFilter(tab.key)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  activeFilter === tab.key ? 'bg-gray-900 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300'
                }`}>
                {t(tab.labelKey)}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  activeFilter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                }`}>{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="mt-3">{tableContent}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="bg-white flex items-center justify-between px-4 py-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <button onClick={handleBack} className="p-1.5 rounded-lg hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5 text-gray-800" />
          </button>
          <h1 className="text-lg font-bold text-gray-900">{t('customerOrders.title')}</h1>
        </div>
        <div ref={downloadRef} className="relative">
          <button onClick={() => setDownloadOpen(!isDownloadOpen)} className="p-1.5 rounded-lg hover:bg-gray-100">
            <Download className="w-5 h-5 text-gray-700" />
          </button>
          {isDownloadOpen && (
            <>
              <div className="hidden sm:block absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-lg z-50 border border-gray-100 overflow-hidden">
                <button onClick={() => handleDownload('pdf')} className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">
                  <FileText className="w-4 h-4 mr-3 text-red-500" /> {t('customerOrders.export.asPdf')}
                </button>
                <button onClick={() => handleDownload('excel')} className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gray-50">
                  <FileSpreadsheet className="w-4 h-4 mr-3 text-green-600" /> {t('customerOrders.export.asExcel')}
                </button>
              </div>
              <div className="sm:hidden">
                <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setDownloadOpen(false)} />
                <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl z-50 pb-6">
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-10 h-1 bg-gray-300 rounded-full" />
                  </div>
                  <p className="text-center font-bold text-gray-900 py-3">{t('customerOrders.export.downloadOptions')}</p>
                  <div className="grid grid-cols-2 gap-3 px-4">
                    <button onClick={() => handleDownload('pdf')} className="flex flex-col items-center p-4 bg-gray-50 rounded-xl hover:bg-gray-100">
                      <FileText className="w-8 h-8 text-red-500 mb-2" />
                      <span className="text-sm font-medium text-gray-800">{t('customerOrders.export.asPdf')}</span>
                    </button>
                    <button onClick={() => handleDownload('excel')} className="flex flex-col items-center p-4 bg-gray-50 rounded-xl hover:bg-gray-100">
                      <FileSpreadsheet className="w-8 h-8 text-green-600 mb-2" />
                      <span className="text-sm font-medium text-gray-800">{t('customerOrders.export.asExcel')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="mx-4 mt-4 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 leading-relaxed">
          {t('customerOrders.infoBanner.fullText')}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 mt-4">
        {[
          { labelKey: 'customerOrders.summary.orders',  value: totalOrders },
          { labelKey: 'customerOrders.summary.items',   value: totalItems },
          { labelKey: 'customerOrders.summary.revenue', value: formatCurrency(totalRevenue, selectedCurrencyId) },
        ].map(stat => (
          <div key={stat.labelKey} className="bg-white rounded-xl p-3 border border-gray-200 text-center">
            <p className="text-[11px] text-gray-400 mb-0.5">{t(stat.labelKey)}</p>
            <p className="text-xl font-bold text-gray-900 leading-tight">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 px-4 mt-4">
        {filterTabs.map((tab) => (
          <button key={tab.key} onClick={() => setActiveFilter(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeFilter === tab.key ? 'bg-gray-900 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300'
            }`}>
            {t(tab.labelKey)}
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
              activeFilter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
            }`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {tableContent}
    </div>
  );
}