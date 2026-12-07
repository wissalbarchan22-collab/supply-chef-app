import { useState, useEffect } from 'react';
import { MessageSquare, Bell, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useTranslation } from 'react-i18next'; // Import useTranslation
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import BottomNavigation from '../../components/BottomNavigation';

interface StockItem {
  id: string;
  name: string;
  quantity: string;
  end_date?: string;
  value?: number;
  threshold: number;
  current_stock: number;
}

interface WasteItem {
  id: string;
  name: string;
  quantity: string;
  value: number;
}

export default function StockOverview() {
  const [totalStock, setTotalStock] = useState(50);
  const [totalValue, setTotalValue] = useState(2500);
  const [lowStockItems, setLowStockItems] = useState<StockItem[]>([
    { id: '1', name: 'Mozzarella Cheese', quantity: '5 packs', end_date: '23/08/2024', threshold: 15, current_stock: 5 },
    { id: '2', name: 'Olive Oil', quantity: '2 bottles', end_date: '24/08/2024', threshold: 10, current_stock: 2 },
    { id: '3', name: 'Fresh Basil', quantity: '5 Litre', end_date: '29/08/2024', threshold: 11, current_stock: 5 }
  ]);

  const [wasteItems, setWasteItems] = useState<WasteItem[]>([
    { id: '1', name: 'Fresh Spinach', quantity: '4 kg', value: 24 },
    { id: '2', name: 'Bread Rolls', quantity: '2.5 kg', value: 15 },
    { id: '3', name: 'Avocados', quantity: '1.5 kg', value: 10 }
  ]);

  const { t } = useTranslation(); // Use the hook
  const { currency } = useSelectedCurrency();

  useEffect(() => {
    // Set up real-time subscription for stock updates
    const stockSubscription = supabase
      .channel('stock_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory'
        },
        (payload) => {
          // Update the relevant state based on the change type
          console.log('Stock change:', payload);
          // You would implement the actual state updates here
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(stockSubscription);
    };
  }, []);

  return (
    <div className="min-h-screen bg-white pb-20">
      <header className="bg-white px-4 py-3 flex justify-between items-center border-b border-gray-200">
        <div className="flex items-center gap-3">
          <img 
            src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=50&h=50&fit=crop&crop=faces&auto=format&q=80" 
            alt={t('restaurantStockOverview.businessNamePlaceholder')} // Translated alt text
            className="w-10 h-10 rounded-full object-cover"
          />
          <h1 className="text-xl font-normal text-gray-900">{t('restaurantStockOverview.businessNamePlaceholder')}</h1> {/* Translated business name */}
        </div>
        <div className="flex items-center gap-4">
          <button className="relative">
            <MessageSquare className="w-6 h-6 text-gray-600" strokeWidth={1.5} />
          </button>
          <button className="relative">
            <Bell className="w-6 h-6 text-gray-600" strokeWidth={1.5} />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-blue-500 rounded-full"></span>
          </button>
        </div>
      </header>

      <div className="p-4">
        <div className="flex gap-2 mb-6">
          <Link 
            to="/restaurant/home_screens/HomeScreen"
            className="h-9 px-3 rounded-[6px] text-base font-normal transition-none bg-[#F6F7F6] text-gray-500 hover:text-gray-900 flex items-center justify-center"
            style={{ width: '358px' }}
          >
            {t('restaurantStockOverview.ordersOverviewButton')}
          </Link>
          <button 
            className="h-9 px-3 rounded-[6px] text-base font-normal transition-none bg-white text-gray-900 shadow-[1px_1px_4px_0px_#84848440] flex items-center justify-center"
            style={{ width: '358px' }}
          >
            {t('restaurantStockOverview.stockOverviewButton')}
          </button>
        </div>

        <h2 className="text-xl font-semibold mb-4">{t('restaurantStockOverview.inventorySummaryTitle')}</h2>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-[#F6F7F6] p-4 rounded-lg">
            <p className="text-gray-600 mb-2">{t('restaurantStockOverview.totalStockLabel')}</p>
            <p className="text-3xl font-semibold">{totalStock}</p>
          </div>
          <div className="bg-[#F6F7F6] p-4 rounded-lg">
            <p className="text-gray-600 mb-2">{t('restaurantStockOverview.totalValueLabel')}</p>
            <p className="text-3xl font-semibold">{formatPrice(totalValue, currency)}</p>
          </div>
        </div>

        <div className="bg-red-50 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">
                <div className="w-4 h-4 rounded-full border-2 border-red-500" />
              </div>
              <h3 className="text-lg font-semibold">{t('restaurantStockOverview.lowStockSectionTitle')}</h3>
            </div>
            <button className="p-2">
              <Plus className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-12 gap-4 text-sm text-gray-600">
              <div className="col-span-4">{t('restaurantStockOverview.lowStockTable.itemHeader')}</div>
              <div className="col-span-4">{t('restaurantStockOverview.lowStockTable.endDateHeader')}</div>
              <div className="col-span-4">{t('restaurantStockOverview.lowStockTable.quantityHeader')}</div>
            </div>
            {lowStockItems.map((item) => (
              <div key={item.id} className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-4 font-medium">{item.name}</div>
                <div className="col-span-4 text-gray-600">{item.end_date}</div>
                <div className="col-span-4 flex items-center justify-between">
                  <span>{item.quantity}</span>
                  <span className="text-red-500">-{item.threshold - item.current_stock}</span>
                </div>
              </div>
            ))}
            <button className="text-gray-600 text-sm font-medium">{t('general.viewAllButton')}</button>
          </div>
        </div>

        <div className="bg-green-50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                <Trash2 className="w-4 h-4 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold">{t('restaurantStockOverview.wasteSectionTitle')}</h3>
            </div>
            <button className="p-2">
              <Plus className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-12 gap-4 text-sm text-gray-600">
              <div className="col-span-5">{t('restaurantStockOverview.wasteTable.itemHeader')}</div>
              <div className="col-span-4">{t('restaurantStockOverview.wasteTable.quantityHeader')}</div>
              <div className="col-span-3">{t('restaurantStockOverview.wasteTable.valueHeader')}</div>
            </div>
            {wasteItems.map((item) => (
              <div key={item.id} className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 font-medium">{item.name}</div>
                <div className="col-span-4 text-gray-600">{item.quantity}</div>
                <div className="col-span-3">{formatPrice(item.value, currency)}</div>
              </div>
            ))}
            <button className="text-gray-600 text-sm font-medium">{t('general.viewAllButton')}</button>
          </div>
        </div>
      </div>

      <BottomNavigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}
