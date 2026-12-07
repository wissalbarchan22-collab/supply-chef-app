import { useState, useEffect } from 'react';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { InventoryService } from '../../../lib/services/inventory';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { formatDate } from '../../../lib/utils/date';

interface CategoryGroup {
  name: string;
  items: {
    name: string;
    end_date?: string | null;
    quantity: string;
    numericQuantity: number;
    difference: number;
  }[];
  totalValue: number;
}

interface LowStockProps {
  /** When true the component is rendered inside StockOverview's desktop split panel */
  embedded?: boolean;
}

export default function LowStock({ embedded = false }: LowStockProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();
  const [categories, setCategories] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLowStockData = async () => {
      if (!activeBusiness) return;

      setLoading(true);
      try {
        const lowStockItems = await InventoryService.getLowStockItems(activeBusiness.id);
        const groupedByCategory = lowStockItems.reduce((acc, item) => {
          const categoryName = item.category || 'Uncategorized';

          if (!acc[categoryName]) {
            acc[categoryName] = {
              name: categoryName,
              items: [],
              totalValue: 0,
            };
          }

          const qty =
            typeof item.quantity === 'number'
              ? item.quantity
              : parseFloat(item.quantity) || 0;

          const price = item.price || item.unit_price || item.value || 0;

          acc[categoryName].items.push({
            name: item.name,
            end_date: item.end_date ? new Date(item.end_date).toISOString() : null,
            quantity: `${qty} ${item.unit || ''}`.trim(),
            numericQuantity: qty,
            difference: qty - (item.par_level || 0),
          });

          acc[categoryName].totalValue += price * qty;

          return acc;
        }, {} as Record<string, CategoryGroup>);

        setCategories(Object.values(groupedByCategory));
      } catch (error) {
        console.error('Failed to fetch low stock items', error);
      } finally {
        setLoading(false);
      }
    };

    fetchLowStockData();
  }, [activeBusiness]);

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
              {t('lowStock.title')}
            </h1>
          </div>
          <button
            onClick={() => navigate('/restaurant/inventory_screens/AddStockCount')}
            className="text-[#111827] flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span className="text-[14px] leading-[20px] font-medium">
              {t('lowStock.addStock')}
            </span>
          </button>
        </header>
      )}

      {/* Embedded header (desktop panel) */}
      {embedded && (
        <div className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#E5E7EB]">
          <h1 className="text-[18px] leading-[26px] font-semibold text-[#111827]">
            {t('lowStock.title')}
          </h1>
          <button
            onClick={() => navigate('/restaurant/inventory_screens/AddStockCount')}
            className="text-[#111827] flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span className="text-[14px] leading-[20px] font-medium">
              {t('lowStock.addStock')}
            </span>
          </button>
        </div>
      )}

      {/* Scrollable content */}
      <div className={`flex-1 overflow-y-auto p-4 space-y-8 ${embedded ? 'pb-24' : 'pb-32'}`}>
        {categories.map(category => (
          <div key={category.name} className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-[20px] leading-[28px] font-medium text-[#111827]">
                {category.name}
              </h2>
              <p className="text-[14px] leading-[20px] text-[#6B7280]">
                {new Date().toLocaleDateString(t('dateLocale'))}
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-4 text-[14px] font-semibold text-[#3B403C]">
                  {t('lowStock.item')}
                </div>
                <div className="col-span-4 text-[14px] font-semibold text-[#3B403C]">
                  {t('lowStock.endDate')}
                </div>
                <div className="col-span-4 text-[14px] font-semibold text-[#3B403C]">
                  {t('lowStock.quantity')}
                </div>
              </div>

              {category.items.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-12 gap-4 py-2 border-b border-[#E5E7EB] last:border-b-0"
                >
                  <div className="col-span-4 text-[14px] text-[#586159]">{item.name}</div>
                  <div className="col-span-4 text-[14px] text-[#586159]">
                    {item.end_date ? formatDate(item.end_date, 'dd/MM/yyyy') : '-'}
                  </div>
                  <div className="col-span-4 flex items-center justify-between text-[14px]">
                    <span className="text-[#586159]">{item.quantity}</span>
                    <span className="text-[#EF4444]">{item.difference}</span>
                  </div>
                </div>
              ))}

              <div className="flex justify-between items-center pt-2">
                <span className="text-[14px] font-semibold text-[#111827]">
                  {t('lowStock.totalValue')}
                </span>
                <span className="text-[14px] font-semibold text-[#111827]">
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
            <p className="text-[14px] text-[#6B7280]">{t('lowStock.totalQuantity')}</p>
            <p className="text-[20px] font-semibold text-[#111827]">
              {t('lowStock.itemCount', { count: totalItems })}
            </p>
          </div>
          <div>
            <p className="text-[14px] text-[#6B7280]">{t('lowStock.totalValue')}</p>
            <p className="text-[20px] font-semibold text-[#111827]">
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