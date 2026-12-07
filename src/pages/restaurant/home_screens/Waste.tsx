import { useState, useEffect } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { InventoryService } from '../../../lib/services/inventory';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { WASTE_REASONS } from '../../../lib/utils/constants';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

interface WasteItem {
  id: string;
  name: string;
  quantity: string;
  value: number;
}

interface CategoryItems {
  name: string;
  date: string;
  items: WasteItem[];
  totalValue: number;
}

interface WasteProps {
  /** When true the component is rendered inside StockOverview's desktop split panel */
  embedded?: boolean;
}

export default function Waste({ embedded = false }: WasteProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();
  const [timeRange] = useState('Weekly');
  const [categories, setCategories] = useState<CategoryItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState({
    labels: [] as string[],
    datasets: [
      {
        data: [] as number[],
        borderColor: '#10B981',
        backgroundColor: '#10B981',
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#10B981',
        pointBorderWidth: 2,
      },
    ],
  });

  useEffect(() => {
    const fetchWasteData = async () => {
      if (!activeBusiness) return;
      setLoading(true);
      try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const wasteLogs = await InventoryService.getWasteLogs(
          activeBusiness.id,
          thirtyDaysAgo,
          new Date()
        );

        const groupedByType = wasteLogs.reduce((acc, log) => {
          const wasteReason = WASTE_REASONS.find((reason: any) => reason.id === log.type);
          const displayName = wasteReason ? t(`wasteReasons.${wasteReason.id}`) : log.type;

          if (!acc[log.type]) {
            acc[log.type] = {
              name: displayName,
              date: new Date().toLocaleDateString(t('dateLocale')),
              items: [],
              totalValue: 0,
            };
          }
          acc[log.type].items.push({
            id: log.id,
            name: log.inventory_items.name,
            quantity: `${log.quantity} ${log.inventory_items.unit}`,
            value: log.value,
          });
          acc[log.type].totalValue += log.value;
          return acc;
        }, {} as Record<string, CategoryItems>);

        setCategories(Object.values(groupedByType));

        const today = new Date();
        const labels: string[] = [];
        const data: number[] = [];
        for (let i = 6; i >= 0; i--) {
          const date = new Date(today);
          date.setDate(today.getDate() - i);
          labels.push(
            date
              .toLocaleDateString(t('dateLocale'), { weekday: 'short' })
              .toUpperCase()
          );

          const dailyWaste = wasteLogs.filter(log => {
            const logDate = new Date(log.created_at);
            return (
              logDate.getDate() === date.getDate() &&
              logDate.getMonth() === date.getMonth() &&
              logDate.getFullYear() === date.getFullYear()
            );
          });

          data.push(dailyWaste.reduce((sum, log) => sum + log.value, 0));
        }

        setChartData(prev => ({
          ...prev,
          labels,
          datasets: [{ ...prev.datasets[0], data }],
        }));
      } catch (error) {
        console.error('Failed to fetch waste logs', error);
      } finally {
        setLoading(false);
      }
    };

    fetchWasteData();
  }, [activeBusiness, t]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#FFFFFF',
        titleColor: '#111827',
        bodyColor: '#111827',
        borderColor: '#E5E7EB',
        borderWidth: 1,
        padding: 12,
        displayColors: false,
        callbacks: {
          label: function (context: any) {
            return formatPrice(context.parsed.y, currency);
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#6B7280', font: { size: 12 } },
      },
      y: {
        grid: { color: '#E5E7EB', drawBorder: false },
        ticks: {
          color: '#6B7280',
          font: { size: 12 },
          callback: function (value: any) {
            return formatPrice(value, currency);
          },
        },
      },
    },
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const totalItems = categories.reduce((acc, cat) => acc + cat.items.length, 0);
  const totalVal = categories.reduce((acc, cat) => acc + cat.totalValue, 0);

  return (
    <div className={`bg-white flex flex-col ${embedded ? 'h-full' : 'min-h-screen'}`}>
      {/* Header — hidden in embedded mode */}
      {!embedded && (
        <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate(-1)} className="text-[#111827]">
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
              {t('waste.title')}
            </h1>
          </div>
          <button
            onClick={() => navigate('/restaurant/home_screens/AddWaste')}
            className="text-[#111827] flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span className="text-[14px] leading-[20px] font-medium">{t('waste.logWaste')}</span>
          </button>
        </header>
      )}

      {/* Embedded header (desktop panel) */}
      {embedded && (
        <div className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
          <h1 className="text-[18px] leading-[26px] font-semibold text-[#111827]">
            {t('waste.title')}
          </h1>
          <button
            onClick={() => navigate('/restaurant/home_screens/AddWaste')}
            className="text-[#111827] flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span className="text-[14px] leading-[20px] font-medium">{t('waste.logWaste')}</span>
          </button>
        </div>
      )}

      {/* Scrollable content */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-6 ${embedded ? 'pb-24' : 'pb-32'}`}>
        {/* Chart */}
        <div className="bg-white rounded-lg p-6 border border-[#E5E7EB]">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-[16px] leading-[24px] font-semibold text-[#111827]">
              {t('waste.wasteSpend')}
            </h2>
            <button className="h-8 px-4 border border-[#E5E7EB] rounded-full text-[14px] leading-[20px] text-[#111827]">
              {t(`waste.timeRanges.${timeRange.toLowerCase()}`)} ▼
            </button>
          </div>
          <div className="h-64 relative">
            <Line data={chartData} options={chartOptions} />
            {chartData.datasets[0].data.length > 0 && (
              <div className="absolute top-0 right-12 bg-[#FEE2E2] text-[#EF4444] px-2 py-1 rounded text-[12px] leading-[16px]">
                {formatPrice(Math.max(...chartData.datasets[0].data), currency)}
              </div>
            )}
          </div>
        </div>

        {/* Category rows */}
        {categories.map(category => (
          <div key={category.name} className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">
                {category.name}
              </h2>
              <p className="text-[14px] leading-[20px] text-[#6B7280]">{category.date}</p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-4 text-[14px] leading-[17.5px] font-semibold text-[#3B403C]">
                  {t('waste.item')}
                </div>
                <div className="col-span-4 text-[14px] leading-[17.5px] font-semibold text-[#3B403C]">
                  {t('waste.quantity')}
                </div>
                <div className="col-span-4 text-[14px] leading-[17.5px] font-semibold text-[#3B403C]">
                  {t('waste.value')}
                </div>
              </div>

              {category.items.map(item => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-4 py-2 border-b border-[#E5E7EB] last:border-b-0"
                >
                  <div className="col-span-4 text-[14px] leading-[17.5px] font-normal text-[#586159]">
                    {item.name}
                  </div>
                  <div className="col-span-4 text-[14px] leading-[17.5px] font-normal text-[#586159]">
                    {item.quantity}
                  </div>
                  <div className="col-span-4 text-[14px] leading-[17.5px] font-normal text-[#586159]">
                    {formatPrice(item.value, currency)}
                  </div>
                </div>
              ))}

              <div className="flex justify-between items-center pt-2">
                <span className="text-[14px] leading-[17.5px] font-semibold text-[#111827]">
                  {t('waste.totalValue')}
                </span>
                <span className="text-[14px] leading-[17.5px] font-semibold text-[#111827]">
                  {formatPrice(category.totalValue, currency)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer summary */}
      <div
        className={`
          bg-white border-t border-[#E5E7EB]
          ${embedded ? 'sticky bottom-0' : 'fixed bottom-0 left-0 right-0'}
        `}
      >
        <div className="flex justify-between p-4">
          <div>
            <p className="text-[14px] leading-[20px] text-[#6B7280]">{t('waste.totalQuantity')}</p>
            <p className="text-[20px] leading-[28px] font-semibold text-[#111827]">
              {t('waste.itemCount', { count: totalItems })}
            </p>
          </div>
          <div>
            <p className="text-[14px] leading-[20px] text-[#6B7280]">{t('waste.totalValue')}</p>
            <p className="text-[20px] leading-[28px] font-semibold text-[#111827]">
              {formatPrice(totalVal, currency)}
            </p>
          </div>
        </div>
      </div>

      {/* BottomNavigation — hidden in embedded mode */}
      {!embedded && <BottomNavigation unreceivedOrders={4} unreadMessages={2} />}
    </div>
  );
}