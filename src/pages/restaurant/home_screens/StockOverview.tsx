import React, { useState, useEffect } from 'react';
import { MessageSquare, Bell, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import BottomNavigation from '../../../components/BottomNavigation';
import { supabase } from '../../../lib/supabase';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { formatDate } from '../../../lib/utils/date';
import LowStock from './LowStock';
import Waste from './Waste';

interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  value: number;
  par_level?: number;
  end_date?: string | null;
  created_at: string;
}

interface WasteLog {
  id: string;
  item_name: string;
  quantity: number;
  value: number;
  created_at: string;
}

type EmbeddedView = 'lowstock' | 'waste' | null;

export default function StockOverview() {
  const navigate = useNavigate();
  const { activeBusiness } = useBusiness();
  const { t } = useTranslation();
  const { currency } = useSelectedCurrency();
  const [totalStock, setTotalStock] = useState<number>(0);
  const [totalValue, setTotalValue] = useState<number>(0);
  const [lowStockItems, setLowStockItems] = useState<InventoryItem[]>([]);
  const [recentWasteLogs, setRecentWasteLogs] = useState<WasteLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [wasteError, setWasteError] = useState<string | null>(null);
  const [embeddedView, setEmbeddedView] = useState<EmbeddedView>(null);

  useEffect(() => {
    const fetchStockData = async () => {
      if (!activeBusiness) return;

      setLoading(true);
      setInventoryError(null);
      setWasteError(null);

      const { data: inventoryItems, error: invError } = await supabase
        .from('inventory_items')
        .select('id, name, quantity, value, end_date, par_level, created_at')
        .eq('business_id', activeBusiness.id);

      if (invError) {
        console.error('Error fetching inventory items:', invError);
        setInventoryError(t('stockOverview.fetchInventoryError'));
        setTotalStock(0);
        setTotalValue(0);
        setLowStockItems([]);
      } else if (inventoryItems) {
        const totalStockCount = inventoryItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
        const totalInventoryValue = inventoryItems.reduce(
          (sum, item) => sum + ((item.quantity || 0) * (item.value || 0)),
          0
        );
        setTotalStock(totalStockCount);
        setTotalValue(totalInventoryValue);

        const lowStock = inventoryItems
          .filter(item => (item.quantity || 0) <= (item.par_level ?? 0))
          .sort((a, b) => (a.quantity || 0) - (b.quantity || 0))
          .slice(0, 3);
        setLowStockItems(lowStock);
      } else {
        setTotalStock(0);
        setTotalValue(0);
        setLowStockItems([]);
      }

      const { data: wasteLogs, error: wError } = await supabase
        .from('waste_logs')
        .select('id, inventory_items(name), quantity, value, created_at')
        .eq('business_id', activeBusiness.id)
        .order('created_at', { ascending: false })
        .limit(3);

      if (wError) {
        console.error('Error fetching waste logs:', wError);
        setWasteError(t('stockOverview.fetchWasteError'));
        setRecentWasteLogs([]);
      } else if (wasteLogs) {
        const formattedWasteLogs = wasteLogs.map((log: any) => ({
          ...log,
          item_name: log.inventory_items.name,
        }));
        setRecentWasteLogs(formattedWasteLogs);
      } else {
        setRecentWasteLogs([]);
      }

      setLoading(false);
    };

    fetchStockData();

    const inventoryItemsChannel = supabase
      .channel('stock_overview_inventory_items_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items' },
        () => {
          fetchStockData();
        }
      )
      .subscribe();

    const wasteLogsChannel = supabase
      .channel('stock_overview_waste_logs_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'waste_logs' },
        () => {
          fetchStockData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(inventoryItemsChannel);
      supabase.removeChannel(wasteLogsChannel);
    };
  }, [activeBusiness, t]);

  const unreceivedOrders = 4;
  const unreadMessages = 2;

  // Desktop: open embedded panel; Mobile: navigate
  const handleViewAllLowStock = () => {
    if (window.innerWidth >= 1024) {
      setEmbeddedView(prev => (prev === 'lowstock' ? null : 'lowstock'));
    } else {
      navigate('/restaurant/home_screens/LowStock');
    }
  };

  const handleViewAllWaste = () => {
    if (window.innerWidth >= 1024) {
      setEmbeddedView(prev => (prev === 'waste' ? null : 'waste'));
    } else {
      navigate('/restaurant/home_screens/Waste');
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20 lg:pb-0 lg:flex lg:h-screen lg:overflow-hidden">
      {/* ── Main panel (60% on desktop, full on mobile) ── */}
      <div
        className={`
          flex flex-col min-h-screen
          ${embeddedView ? 'lg:w-3/5' : 'lg:w-full'}
          lg:overflow-y-auto
          transition-all duration-300
        `}
      >
        <header className="bg-white px-4 py-3 flex justify-between items-center border-b border-gray-200 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <img
              src={
                activeBusiness?.logo_url ||
                'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=50&h=50&fit=crop&crop=faces&auto=format&q=80'
              }
              alt="Restaurant"
              className="w-10 h-10 rounded-full object-cover"
            />
            <h1 className="text-xl font-normal text-gray-900">
              {activeBusiness?.name || 'Food & Drink'}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/restaurant/home_screens/SupportChat')}
              className="relative"
            >
              <MessageSquare className="w-6 h-6 text-gray-600" strokeWidth={1.5} />
            </button>
            <button
              onClick={() => navigate('/restaurant/home_screens/Notifications')}
              className="relative"
            >
              <Bell className="w-6 h-6 text-gray-600" strokeWidth={1.5} />
            </button>
          </div>
        </header>

        <div className="p-4 flex-1">
          {/* Tab switcher */}
          <div className="flex gap-2 mb-6">
            <Link
              to="/restaurant/home_screens/HomeScreen"
              className="flex-1 h-12 px-4 rounded-xl text-lg font-medium bg-[#F6F7F6] text-gray-500 hover:text-gray-900 flex items-center justify-center whitespace-nowrap"
            >
              {t('restaurantStockOverview.ordersOverviewButton')}
            </Link>
            <button className="flex-1 h-12 px-4 rounded-xl text-lg font-medium bg-white text-gray-900 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)] flex items-center justify-center whitespace-nowrap">
              {t('restaurantStockOverview.stockOverviewButton')}
            </button>
          </div>

          <h2 className="text-2xl font-semibold mb-6">
            {t('restaurantStockOverview.inventorySummaryTitle')}
          </h2>

          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* Total Stock */}
            <div className="bg-[#F6F7F6] p-4 sm:p-6 rounded-xl text-center min-w-0">
              <p className="text-gray-600 text-base sm:text-lg mb-2 truncate">
                {t('restaurantStockOverview.totalStockLabel')}
              </p>
              {/* No decimals: Math.floor; responsive font so it never overflows */}
              <p className="font-semibold leading-tight break-all text-2xl sm:text-3xl lg:text-4xl">
                {Math.floor(totalStock)}
              </p>
            </div>

            {/* Total Value */}
            <div className="bg-[#F6F7F6] p-4 sm:p-6 rounded-xl text-center min-w-0">
              <p className="text-gray-600 text-base sm:text-lg mb-2 truncate">
                {t('restaurantStockOverview.totalValueLabel')}
              </p>
              <p className="font-semibold leading-tight break-all text-2xl sm:text-3xl lg:text-4xl">
                {formatPrice(totalValue, currency)}
              </p>
            </div>
          </div>

          {/* Low Stock */}
          <div className="bg-red-50 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full border-2 border-red-500" />
                </div>
                <h3 className="text-lg font-semibold">
                  {t('restaurantStockOverview.lowStockSectionTitle')}
                </h3>
              </div>
              <button
                onClick={() => navigate('/restaurant/inventory_screens/AddStockCount')}
                className="p-2"
              >
                <Plus className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4 text-sm text-gray-600">
                <div className="col-span-4">{t('stockOverview.lowStockTable.itemHeader')}</div>
                <div className="col-span-4">{t('stockOverview.lowStockTable.endDateHeader')}</div>
                <div className="col-span-4">{t('stockOverview.lowStockTable.quantityHeader')}</div>
              </div>

              {loading ? (
                <div className="col-span-12 text-center text-gray-500">
                  {t('stockOverview.loadingLowStock')}
                </div>
              ) : lowStockItems.length > 0 ? (
                lowStockItems.map(item => (
                  <div key={item.id} className="grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-4 font-medium">{item.name}</div>
                    <div className="col-span-4 text-gray-600">
                      {formatDate(item.end_date, 'dd/MM/yyyy')}
                    </div>
                    <div className="col-span-4 flex items-center justify-between">
                      <span>{item.quantity}</span>
                      {item.par_level !== undefined &&
                        (item.quantity || 0) <= (item.par_level || 0) && (
                          <span className="text-red-500">
                            -{(item.par_level || 0) - (item.quantity || 0)}
                          </span>
                        )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-12 text-center text-gray-500">
                  {inventoryError ? inventoryError : t('stockOverview.noLowStockItems')}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={handleViewAllLowStock}
                  className={`text-sm font-medium transition-colors ${
                    embeddedView === 'lowstock'
                      ? 'text-gray-900 underline'
                      : 'text-[#586159] hover:text-gray-900'
                  }`}
                >
                  {t('general.viewAllButton')}
                </button>
              </div>
            </div>
          </div>

          {/* Recent Waste */}
          <div className="bg-green-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                  <Trash2 className="w-4 h-4 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold">
                  {t('stockOverview.recentWasteSectionTitle')}
                </h3>
              </div>
              <button
                onClick={() => navigate('/restaurant/home_screens/AddWaste')}
                className="p-2"
              >
                <Plus className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4 text-sm text-gray-600">
                <div className="col-span-5">{t('stockOverview.wasteTable.itemHeader')}</div>
                <div className="col-span-4">{t('stockOverview.wasteTable.quantityHeader')}</div>
                <div className="col-span-3">{t('stockOverview.wasteTable.valueHeader')}</div>
              </div>

              {loading ? (
                <div className="col-span-12 text-center text-gray-500">
                  {t('stockOverview.loadingWasteLogs')}
                </div>
              ) : recentWasteLogs.length > 0 ? (
                recentWasteLogs.map(item => (
                  <div key={item.id} className="grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-5 font-medium">{item.item_name || 'N/A'}</div>
                    <div className="col-span-4 text-gray-600">{item.quantity}</div>
                    <div className="col-span-3">{formatPrice(item.value, currency)}</div>
                  </div>
                ))
              ) : (
                <div className="col-span-12 text-center text-gray-500">
                  {wasteError ? wasteError : t('stockOverview.noRecentWasteLogs')}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={handleViewAllWaste}
                  className={`text-sm font-medium transition-colors ${
                    embeddedView === 'waste'
                      ? 'text-gray-900 underline'
                      : 'text-[#586159] hover:text-gray-900'
                  }`}
                >
                  {t('general.viewAllButton')}
                </button>
              </div>
            </div>
          </div>
        </div>

        <BottomNavigation
          unreceivedOrders={unreceivedOrders}
          unreadMessages={unreadMessages}
        />
      </div>

      {/* ── Embedded panel (40% on desktop only) ── */}
      {embeddedView && (
        <div className="hidden lg:flex lg:w-2/5 border-l border-gray-200 overflow-y-auto flex-col">
          {embeddedView === 'lowstock' ? (
            <LowStock embedded={true} />
          ) : (
            <Waste embedded={true} />
          )}
        </div>
      )}
    </div>
  );
}