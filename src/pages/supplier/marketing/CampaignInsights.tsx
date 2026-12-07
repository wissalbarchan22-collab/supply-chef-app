import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Download, Store, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import { MarketingService } from '../../../lib/services/marketing';
import { Campaign } from '../../../lib/types';
import Spinner from '../../../components/ui/Spinner';
import { RootState } from '../../../store';
import { useTranslation } from 'react-i18next';

interface CustomerInsight {
  customer_id: string;
  customer_name: string;
  total_orders: number;
  total_spend: number;
}

interface ProductInsight {
  product_id: string;
  product_name: string;
  total_orders: number;
  total_revenue: number;
}

type FilterType = 'all' | 'placed-order' | 'clicked' | 'viewed';

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

interface Props {
  embedded?: boolean;
  campaignId?: string;
  onClose?: () => void;
}

const CampaignInsights: React.FC<Props> = ({ embedded = false, campaignId: propCampaignId, onClose }) => {
  const { t } = useTranslation();
  const { id: paramId } = useParams<{ id: string }>();
  const id = propCampaignId ?? paramId;

  const [campaign, setCampaign]   = useState<Campaign | null>(null);
  const [activeTab, setActiveTab] = useState<'customers' | 'products'>('customers');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [customers, setCustomers] = useState<CustomerInsight[]>([]);
  const [products, setProducts]   = useState<ProductInsight[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError]         = useState<string | null>(null);

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: selectedCurrency }).format(amount);

  useEffect(() => {
    const fetchInsights = async () => {
      if (!id) { setError(t('campaignInsights.error.noId')); setIsLoading(false); return; }
      setIsLoading(true);
      try {
        const [campaignDetails, insightsData, productInsights] = await Promise.all([
          MarketingService.getCampaignById(id),
          MarketingService.getCampaignInsights(id),
          MarketingService.getCampaignProductInsights(id),
        ]);
        setCampaign(campaignDetails);
        setCustomers(insightsData?.customers || []);
        setProducts(productInsights || []);
      } catch (err) {
        setError(t('campaignInsights.error.failedToLoad'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchInsights();
  }, [id, t]);

  const filteredCustomers = activeFilter === 'placed-order'
    ? customers.filter(c => c.total_orders > 0)
    : customers;

  const totalOrders = customers.reduce((sum, c) => sum + c.total_orders, 0);

  if (isLoading) return <div className={`flex items-center justify-center ${embedded ? 'h-full' : 'h-screen'}`}><Spinner /></div>;
  if (error) return <div className="text-center py-10 text-red-500">{error}</div>;

  return (
    <div className={`bg-white ${embedded ? 'flex flex-col h-full' : 'min-h-screen'}`}>

      {/* HEADER */}
      <div className={`bg-white border-b border-gray-200 ${embedded ? 'flex-shrink-0' : 'sticky top-0 z-10'}`}>
        <div className="px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              {embedded ? (
                <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                  <ArrowLeft className="w-5 h-5 text-gray-900" />
                </button>
              ) : (
                <Link to="/supplier/my-campaigns" className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-gray-900" />
                </Link>
              )}
              <h1 className={`font-semibold text-gray-900 ${embedded ? 'text-base' : 'text-xl'}`}>
                {campaign?.title || t('campaignInsights.defaultTitle')}
              </h1>
            </div>
            <div className="flex items-center space-x-1">
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Search className="w-5 h-5 text-gray-700" />
              </button>
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Download className="w-5 h-5 text-gray-700" />
              </button>
              {embedded && onClose && (
                <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex space-x-4">
            <button
              onClick={() => setActiveTab('customers')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-colors ${activeTab === 'customers' ? 'bg-white text-gray-900 shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {t('campaignInsights.tabs.customers')}
            </button>
            <button
              onClick={() => setActiveTab('products')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-colors ${activeTab === 'products' ? 'bg-white text-gray-900 shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {t('campaignInsights.tabs.products')}
            </button>
          </div>
        </div>
      </div>

      {/* CONTENT */}
      <div className={`px-4 py-4 ${embedded ? 'flex-1 overflow-y-auto' : ''}`}>

        {activeTab === 'customers' && (
          <div>
            <div className="flex space-x-2 mb-4 overflow-x-auto pb-2">
              {([
                { key: 'all',          label: t('campaignInsights.filters.all', { count: customers.length }) },
                { key: 'placed-order', label: t('campaignInsights.filters.placedOrder') },
                { key: 'clicked',      label: t('campaignInsights.filters.clicked') },
                { key: 'viewed',       label: t('campaignInsights.filters.viewed') },
              ] as { key: FilterType; label: string }[]).map(f => (
                <button
                  key={f.key}
                  onClick={() => setActiveFilter(f.key)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${activeFilter === f.key ? 'bg-green-600 text-white shadow-sm' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
                <div className="flex items-center">
                  <span className="flex-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {t('campaignInsights.table.customer')} <span className="font-normal normal-case text-gray-400">({filteredCustomers.length})</span>
                  </span>
                  <span className="w-20 text-center text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                    {t('campaignInsights.table.orders')} <span className="font-normal normal-case text-gray-400">({totalOrders})</span>
                  </span>
                  <span className="w-28 text-center text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                    {t('campaignInsights.table.revenue')} ({currencySymbol})
                  </span>
                </div>
              </div>
              <div>
                {filteredCustomers.length > 0 ? filteredCustomers.map(customer => (
                  <div key={customer.customer_id} className="flex items-center px-4 py-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0 border border-gray-200">
                        <Store className="w-4 h-4 text-gray-500" />
                      </div>
                      <span className="text-sm font-medium text-gray-900 truncate">{customer.customer_name}</span>
                    </div>
                    <div className="w-20 text-center">
                      <span className="text-sm font-semibold text-gray-900">{customer.total_orders}</span>
                    </div>
                    <div className="w-28 text-center">
                      <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">{formatCurrency(customer.total_spend)}</span>
                    </div>
                  </div>
                )) : (
                  <div className="flex flex-col items-center justify-center py-14 gap-2">
                    <Store className="w-8 h-8 text-gray-300" />
                    <p className="text-sm text-gray-400">{t('campaignInsights.empty.noCustomers')}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'products' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-4 py-4 border-b border-gray-200 bg-gray-50">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                {t('campaignInsights.productPerformance')}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      {t('campaignInsights.table.product')}
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                      {t('campaignInsights.table.orders')}
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap">
                      {t('campaignInsights.table.revenue')} ({currencySymbol})
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {products.length > 0 ? products.map(product => (
                    <tr key={product.product_id} className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4 font-medium text-gray-900">{product.product_name}</td>
                      <td className="px-4 py-4 text-center font-semibold text-gray-900">{product.total_orders}</td>
                      <td className="px-4 py-4 text-center font-semibold text-gray-900 whitespace-nowrap">{formatCurrency(product.total_revenue)}</td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={3} className="py-14 text-center">
                        <p className="text-sm text-gray-400">{t('campaignInsights.empty.noProducts')}</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CampaignInsights;