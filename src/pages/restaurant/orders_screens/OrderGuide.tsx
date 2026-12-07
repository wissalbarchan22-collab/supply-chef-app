import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Search, Heart, Minus, Plus, RefreshCw } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BottomNavigation from '../../../components/BottomNavigation';
import { useCart } from '@/lib/context/CartContext';
import { ProductService, Product } from '../../../lib/services/products';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { supabase } from '../../../lib/supabase'; // Import supabase client

export default function OrderGuide() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const location = useLocation();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();
  const {
    items: cartItems,
    addItem,
    updateQuantity: updateCartQuantity,
    totalItems,
    totalPrice,
    clearCart,
    currentSupplierInCart, // Get the current supplier ID from the cart
  } = useCart();

  const queryParams = new URLSearchParams(location.search);
  const initialSupplierId = queryParams.get('supplierId');

  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [supplierName, setSupplierName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // State to force refresh
  const [isDataFetched, setIsDataFetched] = useState(false); // New state to track if data has been fetched

  // State to hold the cleaned supplierId
  const [cleanedSupplierId, setCleanedSupplierId] = useState<string | null>(null);

  // Effect to clean supplierId from URL once when initialSupplierId changes
  useEffect(() => {
    if (initialSupplierId) {
      const qIndex = initialSupplierId.indexOf('?');
      const cleaned = qIndex !== -1 ? initialSupplierId.substring(0, qIndex) : initialSupplierId;
      setCleanedSupplierId(cleaned);
      console.log('Initial and cleaned supplierId:', initialSupplierId, cleaned);
    } else {
      setCleanedSupplierId(null);
    }
  }, [initialSupplierId]);

  // Effect to clear cart if the supplier ID from URL changes and doesn't match the cart's supplier
  useEffect(() => {
    if (cleanedSupplierId && currentSupplierInCart && cleanedSupplierId !== currentSupplierInCart) {
      console.log(`Clearing cart in OrderGuide: Navigated to new supplier. URL_ID: ${cleanedSupplierId}, CART_ID: ${currentSupplierInCart}`);
      clearCart();
    }
  }, [cleanedSupplierId, currentSupplierInCart, clearCart]);

  // Effect for fetching favorite products and supplier info
  const fetchFavorites = useCallback(async () => {
    setLoading(true);
    setError(null);
    setIsDataFetched(false); // Reset data fetched status on new fetch

    if (!cleanedSupplierId) {
      setError(t('orderGuide.error.noSupplierSelected'));
      setLoading(false);
      setIsDataFetched(true); // Data fetch attempt finished (with error)
      return;
    }

    if (!activeBusiness) {
      setError(t('orderGuide.error.noBusinessSelected'));
      setLoading(false);
      setIsDataFetched(true); // Data fetch attempt finished (with error)
      return;
    }

    try {
      console.log('Attempting to fetch supplier with ID (cleaned):', cleanedSupplierId);
      // Fetch supplier name first
      const { data: supplierData, error: supplierError } = await supabase
        .from('suppliers')
        .select('name')
        .eq('id', cleanedSupplierId)
        .single();

      if (supplierError) {
        console.error('Supabase supplier fetch error details:', supplierError);
        throw new Error('Failed to fetch supplier details.');
      }
      if (!supplierData) {
        throw new Error('No supplier data found.');
      }
      setSupplierName(supplierData.name);

      // Then, fetch favorite products for that supplier
      const allFavoriteProducts = await ProductService.getFavoriteProducts(activeBusiness.id);
      const supplierFavoriteProducts = allFavoriteProducts
        .filter(p => p.supplier_id === cleanedSupplierId)
        .map(p => ({
          ...p,
          supplier: p.supplier_id, // Ensure the 'supplier' field is the ID
        }));

      if (supplierFavoriteProducts.length === 0) {
        // If no favorites, redirect to the full catalog for this supplier
        navigate(`/supplier/catalog?supplierId=${cleanedSupplierId}`);
        return; // Exit after navigation
      }

      setProducts(supplierFavoriteProducts);

    } catch (err: any) {
      console.error('Error fetching data:', err);
      setError(err.message || t('orderGuide.error.fetchFailed'));
    } finally {
      setLoading(false);
      setIsDataFetched(true); // Mark data fetch as complete
    }
  }, [activeBusiness, cleanedSupplierId, navigate, t, refreshTrigger]);

  useEffect(() => {
    if (cleanedSupplierId) { // Only fetch if cleanedSupplierId is available
      fetchFavorites();
    }
  }, [fetchFavorites, cleanedSupplierId]);

  const handleQuantityChange = (productId: string, change: number) => {
    const cartItem = cartItems.find(item => item.product.id === productId);
    const currentQuantity = cartItem ? cartItem.quantity : 0;
    const newQuantity = Math.max(0, currentQuantity + change);

    if (newQuantity >= 0) {
      const product = products.find(p => p.id === productId);
      if (!product) return;

      if (!cartItem && newQuantity > 0) {
        addItem(product, newQuantity);
      } else {
        updateCartQuantity(productId, newQuantity);
      }
    }
  };

  const handleInputChange = (productId: string, value: string) => {
    if (value.trim() === '') {
      updateCartQuantity(productId, 0);
      return;
    }

    const intValue = parseInt(value, 10);
    if (!isNaN(intValue) && intValue >= 0) {
      const product = products.find(p => p.id === productId);
      if (!product) return;

      const cartItem = cartItems.find(item => item.product.id === productId);
      if (intValue > 0) {
        if (!cartItem) {
          addItem(product, intValue);
        } else {
          updateCartQuantity(productId, intValue);
        }
      } else {
        updateCartQuantity(productId, 0);
      }
    }
  };

  const toggleFavorite = async (product: Product) => {
    if (activeBusiness) {
      try {
        await ProductService.setProductFavorite(activeBusiness.id, product.id, false);
        setProducts(currentProducts => currentProducts.filter(p => p.id !== product.id));
      } catch (err) {
        console.error('Failed to update favorite status:', err);
        // Optionally, show a toast or error message to the user
      }
    }
  };

  const handleSendOrder = () => navigate('/orders/send');
  const handleBrowseCatalog = () => navigate(`/supplier/catalog?supplierId=${cleanedSupplierId}`);
  const handleRefresh = () => setRefreshTrigger(prev => prev + 1);

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading && !isDataFetched) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-32">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-[#111827]">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
            {t('orderGuide.title', { supplierName })}
          </h1>
        </div>
        <button
          onClick={handleRefresh}
          className="text-[#111827] flex items-center gap-1"
          aria-label={t('common.refresh')}
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </header>
      <div className="px-4">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder={t('orderGuide.searchPlaceholder')}
            className="w-full pl-12 pr-4 py-3 bg-[#F6F7F6] rounded-full text-[#111827] placeholder-[#6B7280] focus:outline-none"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="space-y-4 pb-32">
          {(isDataFetched && filteredProducts.length === 0) ? (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">{t('orderGuide.noFavorites')}</p>
              <button onClick={handleBrowseCatalog} className="text-green-500 font-semibold">
                {t('orderGuide.goToCatalog')}
              </button>
            </div>
          ) : (
            filteredProducts.map(product => {
              const cartItem = cartItems.find(item => item.product.id === product.id);
              const quantity = cartItem ? cartItem.quantity : 0;
              return (
                <div key={product.id} className="h-[140px] bg-white rounded-lg border border-[#EBEDEC] p-3">
                  <div className="flex gap-2">
                    <div className="flex-shrink-0">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-[120px] h-[100px] object-cover rounded-[4px]"
                          onError={(e) => { e.currentTarget.src = 'https://via.placeholder.com/120x100?text=No+Image'; }}
                        />
                      ) : (
                        <div className="w-[120px] h-[100px] bg-[#F6F7F6] rounded-[4px] flex items-center justify-center text-gray-400">
                          {t('orderGuide.noImage')}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="text-[17px] leading-5 font-normal text-[#111827] mb-1">{product.name}</h3>
                          <p className="text-[14px] leading-5 text-[#6B7280] mb-1">{supplierName}</p>
                          <div className="inline-block bg-[#F6F7F6] px-2 py-1 rounded">
                            <p className="text-[14px] leading-5 text-[#111827]">{formatPrice(product.price, currency)} / {product.unit}</p>
                          </div>
                        </div>
                        <button onClick={() => toggleFavorite(product)} className="text-red-500">
                          <Heart className="w-6 h-6" fill="currentColor" />
                        </button>
                      </div>
                      <div className="flex items-center justify-end gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => handleQuantityChange(product.id, -1)}
                          className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
                          disabled={quantity === 0}
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <input
                          type="number"
                          className="w-12 text-center border-t border-b outline-none appearance-none [-moz-appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          value={quantity === 0 ? '' : quantity.toString()}
                          placeholder="0"
                          onChange={(e) => handleInputChange(product.id, e.target.value)}
                          min="0"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuantityChange(product.id, 1)}
                          className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#EBEDEC] p-4">
        {totalItems > 0 ? (
          <>
            <div className="flex justify-between items-center mb-4">
              <span className="text-[14px] leading-5 text-[#111827]">{t('orderGuide.itemCount', { count: totalItems })}</span>
              <span className="text-[17px] leading-5 text-[#111827]">{formatPrice(totalPrice, currency)}</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <button onClick={handleBrowseCatalog} className="h-[44px] rounded-lg border-2 border-[#22C55E] text-[#22C55E] font-medium">
                {t('orderGuide.browseCatalog')}
              </button>
              <button onClick={handleSendOrder} className="h-[44px] rounded-lg bg-[#22C55E] text-white font-medium">
                {t('orderGuide.sendOrder')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-between items-center mb-4">
              <span className="text-[14px] leading-5 text-[#111827]">{t('orderGuide.itemCount', { count: 0 })}</span>
              <span className="text-[17px] leading-5 text-[#111827]">{formatPrice(0, currency)}</span>
            </div>
            <button onClick={handleBrowseCatalog} className="w-full h-[44px] rounded-lg bg-[#22C55E] text-white font-medium">
              {t('orderGuide.browseCatalog')}
            </button>
          </>
        )}
      </div>
      <BottomNavigation unreceivedOrders={4} unreadMessages={2} />
    </div>
  );
}