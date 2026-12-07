import { useState, useEffect } from 'react';
import { ArrowLeft, Search, Plus, Clock, Filter, BarChart3 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InventoryService } from '../../../lib/services/inventory';
import { InventoryTransactionService } from '../../../lib/services/inventoryTransactions';
import Navigation from '../../../components/Navigation';
import { Line } from 'react-chartjs-2';
import { useBusiness } from '../../../lib/context/BusinessContext';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend
} from 'chart.js';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

interface InventoryStats {
  totalItems: number; totalValue: number; lowStockItems: number; expiringItems: number;
  categories: { name: string; count: number; value: number; }[];
}

interface InventoryActivity {
  id: string; type: 'purchase' | 'adjustment' | 'waste';
  itemName: string; quantity: number; unit: string; date: string; user?: string;
}

export default function InventoryDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();
  const [searchQuery,    setSearchQuery]    = useState('');
  const [stats,          setStats]          = useState<InventoryStats>({ totalItems: 0, totalValue: 0, lowStockItems: 0, expiringItems: 0, categories: [] });
  const [recentActivity, setRecentActivity] = useState<InventoryActivity[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState<string | null>(null);
  const [transactionData,setTransactionData]= useState<any[]>([]);
  const [chartPeriod,    setChartPeriod]    = useState<'week' | 'month'>('week');

  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness) return;
      try {
        setLoading(true); setError(null);
        const [inventoryItems, lowStockItems, transactions] = await Promise.all([
          InventoryService.getAllItems(activeBusiness.id),
          InventoryService.getLowStockItems(activeBusiness.id),
          InventoryTransactionService.getTransactions(activeBusiness.id, { limit: 10 }).then(r => r.data),
        ]);

        const totalValue = inventoryItems.reduce((sum, item) => sum + item.quantity * item.value, 0);
        const now = new Date(), sevenDaysLater = new Date();
        sevenDaysLater.setDate(now.getDate() + 7);
        const expiringItems = inventoryItems.filter(item => {
          if (!item.end_date) return false;
          const d = new Date(item.end_date);
          return d >= now && d <= sevenDaysLater;
        }).length;

        const categoryMap = new Map<string, { count: number; value: number }>();
        inventoryItems.forEach(item => {
          const cat = item.category || t('inventoryDashboard.categories.uncategorized');
          const cur = categoryMap.get(cat) || { count: 0, value: 0 };
          categoryMap.set(cat, { count: cur.count + 1, value: cur.value + item.quantity * item.value });
        });
        const categories = Array.from(categoryMap.entries()).map(([name, { count, value }]) => ({ name, count, value }));

        const formattedActivity = transactions.map(tx => ({
          id: tx.id, type: tx.source_type as 'purchase' | 'adjustment' | 'waste',
          itemName: tx.inventory_item?.name || t('inventoryDashboard.transactions.unknownItem'),
          quantity: Math.abs(tx.quantity_change), unit: tx.inventory_item?.unit || 'unit',
          date: new Date(tx.transaction_date).toLocaleDateString(), user: tx.team_member?.name,
        }));

        setStats({ totalItems: inventoryItems.length, totalValue, lowStockItems: lowStockItems.length, expiringItems, categories });
        setRecentActivity(formattedActivity);

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - (chartPeriod === 'week' ? 7 : 30));
        const transactionSummary = await InventoryTransactionService.getTransactionSummary(activeBusiness.id, { startDate, endDate: new Date(), groupBy: chartPeriod });
        setTransactionData(transactionSummary);
      } catch (err) {
        console.error('Error fetching inventory data:', err);
        setError(t('inventoryDashboard.error.loadFailed'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness, chartPeriod, t]);

  const chartData = {
    labels: transactionData.map(data => {
      const date = new Date(data.date);
      return chartPeriod === 'week' ? format(date, 'EEE') : format(date, 'MMM d');
    }),
    datasets: [
      { label: t('inventoryDashboard.chart.incoming'), data: transactionData.map(d => d.delivery + d.stock_count), borderColor: '#22C55E', backgroundColor: '#22C55E', tension: 0.4, pointRadius: 4, pointBackgroundColor: '#FFFFFF', pointBorderColor: '#22C55E', pointBorderWidth: 2 },
      { label: t('inventoryDashboard.chart.outgoing'), data: transactionData.map(d => d.waste), borderColor: '#EF4444', backgroundColor: '#EF4444', tension: 0.4, pointRadius: 4, pointBackgroundColor: '#FFFFFF', pointBorderColor: '#EF4444', pointBorderWidth: 2 },
    ],
  };

  const chartOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' as const, labels: { boxWidth: 10, usePointStyle: true, pointStyle: 'circle' } },
      tooltip: { backgroundColor: '#FFFFFF', titleColor: '#111827', bodyColor: '#111827', borderColor: '#E5E7EB', borderWidth: 1, padding: 12, displayColors: true,
        callbacks: { label: (ctx: any) => `${ctx.dataset.label}: ${ctx.parsed.y}` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#6B7280', font: { size: 12 } } },
      y: { grid: { color: '#E5E7EB', drawBorder: false }, ticks: { color: '#6B7280', font: { size: 12 } } },
    },
  };

  if (loading && stats.totalItems === 0) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-white p-4">
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 mb-4">{error}</div>
      <button onClick={() => window.location.reload()} className="w-full bg-gray-100 text-gray-800 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors">
        {t('inventoryDashboard.error.retry')}
      </button>
    </div>
  );

  const activityTypeLabel = (type: InventoryActivity['type']) => {
    if (type === 'purchase')   return t('inventoryDashboard.transactions.orderReceived');
    if (type === 'waste')      return t('inventoryDashboard.transactions.wasteLogged');
    return t('inventoryDashboard.transactions.stockAdjusted');
  };

  return (
    <div className="min-h-screen bg-white pb-20">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-[#111827]"><ArrowLeft className="w-6 h-6" /></button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">{t('inventoryDashboard.title')}</h1>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/restaurant/inventory_screens/transaction-history')}><Clock className="w-6 h-6 text-[#111827]" /></button>
          <button><BarChart3 className="w-6 h-6 text-[#111827]" /></button>
        </div>
      </header>

      <div className="p-4">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[#3B403C] w-5 h-5" />
          <input type="text" placeholder={t('inventoryDashboard.search.placeholder')}
            className="w-full pl-12 pr-12 py-3 bg-[#EBEDEC] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-green-500"
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          <button className="absolute right-4 top-1/2 transform -translate-y-1/2"><Filter className="w-5 h-5 text-[#3B403C]" /></button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-[#F6F7F6] p-4 rounded-lg">
            <h3 className="text-[14px] leading-[17.5px] text-[#6B7280] mb-2">{t('inventoryDashboard.stats.totalItems')}</h3>
            <p className="text-[28px] leading-[35px] font-semibold text-[#111827]">{stats.totalItems}</p>
          </div>
          <div className="bg-[#F6F7F6] p-4 rounded-lg">
            <h3 className="text-[14px] leading-[17.5px] text-[#6B7280] mb-2">{t('inventoryDashboard.stats.totalValue')}</h3>
            <p className="text-[28px] leading-[35px] font-semibold text-[#111827]">{formatPrice(stats.totalValue, currency)}</p>
          </div>
          <div className="bg-[#FEF9C3] p-4 rounded-lg">
            <h3 className="text-[14px] leading-[17.5px] text-[#854D0E] mb-2">{t('inventoryDashboard.stats.lowStock')}</h3>
            <p className="text-[28px] leading-[35px] font-semibold text-[#854D0E]">{stats.lowStockItems}</p>
          </div>
          <div className="bg-[#FEE2E2] p-4 rounded-lg">
            <h3 className="text-[14px] leading-[17.5px] text-[#991B1B] mb-2">{t('inventoryDashboard.stats.expiringSoon')}</h3>
            <p className="text-[28px] leading-[35px] font-semibold text-[#991B1B]">{stats.expiringItems}</p>
          </div>
        </div>

        {/* Chart */}
        <div className="bg-white p-4 rounded-lg border border-[#E5E7EB] mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[18px] leading-[22.5px] font-medium text-[#111827]">{t('inventoryDashboard.chart.title')}</h2>
            <div className="flex gap-2">
              <button onClick={() => setChartPeriod('week')} className={`px-3 py-1 rounded-full text-sm ${chartPeriod === 'week' ? 'bg-[#22C55E] text-white' : 'bg-[#F6F7F6] text-[#111827]'}`}>
                {t('inventoryDashboard.chart.week')}
              </button>
              <button onClick={() => setChartPeriod('month')} className={`px-3 py-1 rounded-full text-sm ${chartPeriod === 'month' ? 'bg-[#22C55E] text-white' : 'bg-[#F6F7F6] text-[#111827]'}`}>
                {t('inventoryDashboard.chart.month')}
              </button>
            </div>
          </div>
          <div className="h-64"><Line data={chartData} options={chartOptions} /></div>
        </div>

        {/* Recent Transactions */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[18px] leading-[22.5px] font-medium text-[#111827]">{t('inventoryDashboard.transactions.title')}</h2>
            <button onClick={() => navigate('/restaurant/inventory_screens/transaction-history')} className="text-[14px] leading-[17.5px] font-medium text-[#22C55E]">
              {t('inventoryDashboard.transactions.viewAll')}
            </button>
          </div>
          <div className="space-y-4">
            {recentActivity.length === 0 ? (
              <div className="bg-[#F6F7F6] p-4 rounded-lg text-center">
                <p className="text-[14px] leading-[17.5px] text-[#6B7280]">{t('inventoryDashboard.transactions.noActivity')}</p>
              </div>
            ) : (
              recentActivity.map(activity => (
                <div key={activity.id} className="bg-[#F6F7F6] p-4 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-[17px] leading-[21.25px] font-medium text-[#111827] mb-1">{activityTypeLabel(activity.type)}</h3>
                      <p className="text-[14px] leading-[17.5px] text-[#6B7280]">{activity.itemName} • {activity.quantity} {activity.unit}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[14px] leading-[17.5px] text-[#6B7280]">{activity.date}</p>
                      {activity.user && <p className="text-[12px] leading-[15px] text-[#6B7280]">{t('inventoryDashboard.transactions.by', { user: activity.user })}</p>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Categories */}
        <div>
          <h2 className="text-[18px] leading-[22.5px] font-medium text-[#111827] mb-4">{t('inventoryDashboard.categories.title')}</h2>
          <div className="space-y-4">
            {stats.categories.map((category, index) => (
              <button key={index} onClick={() => navigate(`/restaurant/inventory_screens/category/${category.name.toLowerCase().replace(/\s+/g, '-')}`)}
                className="w-full bg-[#F6F7F6] p-4 rounded-lg flex items-center justify-between">
                <div>
                  <h3 className="text-[17px] leading-[21.25px] font-medium text-[#111827] mb-1">{category.name}</h3>
                  <p className="text-[14px] leading-[17.5px] text-[#6B7280]">
                    {t('inventoryDashboard.categories.itemCount', { count: category.count, value: formatPrice(category.value, currency) })}
                  </p>
                </div>
                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M9 18L15 12L9 6" stroke="#111827" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <button onClick={() => navigate('/restaurant/home_screens/AddStockCount')}
        className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg">
        <Plus className="w-6 h-6 text-white" />
      </button>

      <Navigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}

function format(date: Date, formatString: string): string {
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const dayOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];
  const monthName = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
  return formatString
    .replace('yyyy', year.toString()).replace('MM', month).replace('dd', day)
    .replace('HH', hours.toString().padStart(2, '0')).replace('mm', minutes)
    .replace('EEE', dayOfWeek).replace('MMM', monthName).replace('d', date.getDate().toString());
}