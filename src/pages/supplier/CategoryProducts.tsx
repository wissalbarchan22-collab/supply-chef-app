import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search, Heart, Minus, Plus, ShoppingCart, PenSquare, Upload } from 'lucide-react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { isValidUuid } from '../../lib/supabase';
import { CategoryService } from '../../lib/services/categories';
import { useCart } from '@/lib/context/CartContext';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import { normalizeCategoryString } from '../../lib/services/categories';
import { kebabCase } from '../../lib/utils/helpers';
import { PRODUCT_CATEGORIES_T } from '../../lib/utils/constants';

interface Product {
  id: string; name: string; supplier: string; price: number;
  unit: string; quantity: number; image?: string;
  isFavorite: boolean; category?: string; isFrequentlyOrdered?: boolean;
}

export default function CategoryProducts() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { categoryId } = useParams();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  let supplierId = queryParams.get('supplierId');

  if (supplierId) {
    const qIndex = supplierId.indexOf('?');
    if (qIndex !== -1) supplierId = supplierId.substring(0, qIndex);
  }

  const { currency } = useSelectedCurrency();
  const { items: cartItems, addItem, updateQuantity: updateCartQuantity, totalItems, totalPrice, clearCart, currentSupplierInCart } = useCart();

  const [searchQuery,               setSearchQuery]               = useState('');
  const [activeTab,                 setActiveTab]                 = useState<'all' | 'frequent'>('all');
  const [loading,                   setLoading]                   = useState(true);
  const [error,                     setError]                     = useState<string | null>(null);
  const [products,                  setProducts]                  = useState<Product[]>([]);
  const [frequentlyOrderedProducts, setFrequentlyOrderedProducts] = useState<Product[]>([]);
  const [supplierDisplayName,       setSupplierDisplayName]       = useState('');

  useEffect(() => {
    if (supplierId && currentSupplierInCart && supplierId !== currentSupplierInCart) {
      clearCart();
    }
  }, [supplierId, currentSupplierInCart, clearCart]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true); setError(null); setSupplierDisplayName('');

        if (!supplierId) {
          setError(t('categoryProducts.error.noSupplier'));
          navigate('/supplier/catalog', { replace: true });
          return;
        }

        if (!isValidUuid(supplierId)) {
          setError(t('categoryProducts.error.invalidSupplierId'));
          setLoading(false);
          return;
        }

        const { data: supplierData, error: supplierError } = await supabase
          .from('suppliers').select('name').eq('id', supplierId).single();

        if (supplierError) {
          if (supplierError.code === 'PGRST116') {
            setError(t('categoryProducts.error.supplierNotFound'));
            setLoading(false);
            return;
          }
          throw new Error(`Error loading supplier: ${supplierError.message}`);
        }
        setSupplierDisplayName(supplierData.name);

        let productsData;
        if (categoryId) {
          const normalizedCategoryId = normalizeCategoryString(categoryId);
          productsData = await CategoryService.getProductsForCategory(supplierId, normalizedCategoryId);
        } else {
          const { data: allProducts, error: productsError } = await supabase.from('items').select('*').eq('supplier_id', supplierId);
          if (productsError) throw productsError;
          productsData = allProducts;
        }

        const formattedProducts = productsData.map(p => ({
          id: p.id, name: p.name, supplier: supplierId, price: p.price,
          unit: p.unit, quantity: 0, image: p.image, isFavorite: p.is_favorite, category: p.category,
        }));

        const frequentProducts = formattedProducts.slice(0, 2).map(p => ({ ...p, isFrequentlyOrdered: true }));
        setProducts(formattedProducts);
        setFrequentlyOrderedProducts(frequentProducts);
      } catch (err: any) {
        console.error('Error fetching data:', err);
        setError(err.message || t('error.unexpected'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [supplierId, categoryId, navigate, t]);

  const handleQuantityChange = (productId: string, change: number) => {
    const existingItem = cartItems.find(item => item.product.id === productId);
    const currentQuantity = existingItem ? existingItem.quantity : 0;
    const newQuantity = currentQuantity + change;
    if (newQuantity >= 0) {
      const product = products.find(p => p.id === productId) || frequentlyOrderedProducts.find(p => p.id === productId);
      if (!product) return;
      if (newQuantity > 0) { if (!existingItem) addItem(product, newQuantity); else updateCartQuantity(productId, newQuantity); }
      else updateCartQuantity(productId, 0);
    }
  };

  const handleInputChange = (productId: string, value: string) => {
    if (value.trim() === '') { updateCartQuantity(productId, 0); return; }
    const intValue = parseInt(value, 10);
    if (!isNaN(intValue) && intValue >= 0) {
      const product = products.find(p => p.id === productId) || frequentlyOrderedProducts.find(p => p.id === productId);
      if (!product) return;
      const existingItem = cartItems.find(item => item.product.id === productId);
      if (intValue > 0) { if (!existingItem) addItem(product, intValue); else updateCartQuantity(productId, intValue); }
      else updateCartQuantity(productId, 0);
    }
  };

  const toggleFavorite = async (productId: string) => {
    const product = products.find(p => p.id === productId) || frequentlyOrderedProducts.find(p => p.id === productId);
    if (!product) return;
    const newIsFavorite = !product.isFavorite;
    const update = (prev: Product[]) => prev.map(p => p.id === productId ? { ...p, isFavorite: newIsFavorite } : p);
    setProducts(update); setFrequentlyOrderedProducts(update);
    try {
      const { error } = await supabase.from('items').update({ is_favorite: newIsFavorite }).eq('id', productId);
      if (error) throw error;
    } catch {
      const revert = (prev: Product[]) => prev.map(p => p.id === productId ? { ...p, isFavorite: product.isFavorite } : p);
      setProducts(revert); setFrequentlyOrderedProducts(revert);
    }
  };

  const handleSendOrder = () => navigate('/orders/send');

  const displayedCategory = PRODUCT_CATEGORIES_T.find(cat => cat.id === categoryId);
  const translatedCategoryName = displayedCategory ? t(displayedCategory.tKey) : t('categories.all');

  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-white p-4">
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 mb-4">{error}</div>
      <button onClick={() => navigate(-1)} className="w-full bg-gray-100 text-gray-800 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors">
        {t('general.backButton')}
      </button>
    </div>
  );

  const displayedProducts = (activeTab === 'all' ? products : frequentlyOrderedProducts)
    .filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="min-h-screen bg-white pb-32">
      <header className="px-4 pt-[16px]">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => navigate(-1)}>
            <ArrowLeft className="w-6 h-6 text-[#181B18]" />
          </button>
          <button onClick={() => navigate('/supplier/cart')} className="relative">
            <ShoppingCart className="w-6 h-6 text-[#181B18]" />
            {totalItems > 0 && (
              <span className="absolute top-[-8px] right-[-8px] bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>
        </div>

        <h1 className="font-switzer text-[22px] leading-[25px] font-medium text-[#181B18] mb-6">
          {supplierDisplayName
            ? t('categoryProducts.title', { supplier: supplierDisplayName, category: translatedCategoryName })
            : translatedCategoryName}
        </h1>

        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#909891]" />
          <input type="text" placeholder={t('categoryProducts.search.placeholder')}
            className="w-full h-[44px] pl-12 pr-4 bg-[#EBEDEC] rounded-[24px] text-[#111827] placeholder-[#909891] focus:outline-none"
            value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8">
          <button onClick={() => navigate(`/supplier/add-product?category=${kebabCase(categoryId || '')}`)}
            className="h-[110px] rounded-xl bg-[#5886D9] pt-6 pr-3 pb-6 pl-3 flex flex-col items-center justify-between">
            <PenSquare className="w-8 h-8 text-white" />
            <span className="font-switzer text-[14px] leading-[17.5px] font-semibold text-white text-center">
              {t('categoryProducts.actions.addManually')}
            </span>
          </button>
          <button onClick={() => navigate('/supplier/upload-invoice')}
            className="h-[110px] rounded-xl bg-[#5886D9] pt-6 pr-3 pb-6 pl-3 flex flex-col items-center justify-between">
            <Upload className="w-8 h-8 text-white" />
            <span className="font-switzer text-[14px] leading-[17.5px] font-semibold text-white text-center">
              {t('categoryProducts.actions.uploadInvoice')}
            </span>
          </button>
        </div>

        <div className="flex border-b border-[#EBEDEC] mb-4">
          <button onClick={() => setActiveTab('all')}
            className={`h-[30px] px-4 relative ${activeTab === 'all' ? 'text-[#111827] font-medium' : 'text-[#6B7280]'}`}>
            {t('categoryProducts.tabs.all')}
            {activeTab === 'all' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#22C55E]" />}
          </button>
          <button onClick={() => setActiveTab('frequent')}
            className={`h-[30px] px-4 relative ${activeTab === 'frequent' ? 'text-[#111827] font-medium' : 'text-[#6B7280]'}`}>
            {t('categoryProducts.tabs.frequentlyOrdered')}
            {activeTab === 'frequent' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#22C55E]" />}
          </button>
        </div>
      </header>

      <div className="px-4">
        {displayedProducts.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-4">
              {activeTab === 'all' ? t('categoryProducts.empty.noProducts') : t('categoryProducts.empty.noFrequent')}
            </p>
            <button onClick={() => navigate(`/supplier/add-product?category=${kebabCase(categoryId || '')}`)}
              className="px-6 py-2 bg-green-500 text-white rounded-lg">
              {t('categoryProducts.empty.addNew')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedProducts.map((product) => {
              const cartItem = cartItems.find(item => item.product.id === product.id);
              const quantity = cartItem ? cartItem.quantity : 0;
              return (
                <div key={product.id} className="h-[140px] bg-white rounded-lg border border-[#EBEDEC] p-3">
                  <div className="flex gap-2">
                    <div className="flex-shrink-0">
                      {product.image ? (
                        <img src={product.image} alt={product.name} className="w-[120px] h-[100px] object-cover rounded-[4px]"
                          onError={(e) => { e.currentTarget.src = 'https://via.placeholder.com/120x100?text=No+Image'; }} />
                      ) : (
                        <div className="w-[120px] h-[100px] bg-[#F6F7F6] rounded-[4px] flex items-center justify-center text-gray-400">
                          {t('categoryProducts.noImage')}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="text-[17px] leading-5 font-normal text-[#111827] mb-1">{product.name}</h3>
                          <p className="text-[14px] leading-5 text-[#6B7280] mb-1">{supplierDisplayName}</p>
                          <div className="inline-block bg-[#F6F7F6] px-2 py-1 rounded">
                            <p className="text-[14px] leading-5 text-[#111827]">{formatPrice(product.price, currency)} / {product.unit}</p>
                          </div>
                        </div>
                        <button onClick={() => toggleFavorite(product.id)} className={`${product.isFavorite ? 'text-red-500' : 'text-[#D1D5DB]'}`}>
                          <Heart className="w-6 h-6" fill={product.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <div className="flex items-center justify-end gap-2 mt-2">
                        <button className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
                          onClick={() => handleQuantityChange(product.id, -1)} disabled={quantity === 0}>
                          <Minus className="w-5 h-5" />
                        </button>
                        <input type="number"
                          className="w-12 text-center border-t border-b outline-none appearance-none [-moz-appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          value={quantity === 0 ? '' : quantity.toString()} placeholder="0"
                          onChange={(e) => handleInputChange(product.id, e.target.value)} min="0" />
                        <button className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
                          onClick={() => handleQuantityChange(product.id, 1)}>
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {totalItems > 0 ? (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#EBEDEC] p-4">
          <div className="flex justify-between items-center mb-4">
            <span className="text-[14px] leading-5 text-[#111827]">
              {t('categoryProducts.cart.itemCount', { count: totalItems })}
            </span>
            <span className="text-[17px] leading-5 text-[#111827]">{formatPrice(totalPrice, currency)}</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <button onClick={() => navigate('/supplier/catalog')}
              className="h-[44px] rounded-lg border-2 border-[#22C55E] text-[#22C55E] font-medium">
              {t('categoryProducts.cart.browseCatalog')}
            </button>
            <button onClick={handleSendOrder} className="h-[44px] rounded-lg bg-[#22C55E] text-white font-medium">
              {t('categoryProducts.cart.sendOrder')}
            </button>
          </div>
        </div>
      ) : (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#EBEDEC] p-4">
          <div className="flex justify-between items-center mb-4">
            <span className="text-[14px] leading-5 text-[#111827]">
              {t('categoryProducts.cart.itemCount', { count: 0 })}
            </span>
            <span className="text-[17px] leading-5 text-[#111827]">{formatPrice(0, currency)}</span>
          </div>
          <button onClick={() => navigate('/supplier/catalog')}
            className="w-full h-[44px] rounded-lg bg-[#22C55E] text-white font-medium">
            {t('categoryProducts.cart.browseCatalog')}
          </button>
        </div>
      )}
    </div>
  );
}