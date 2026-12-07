import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, Search, Edit, Upload, Trash2, Plus, AlertCircle, Loader2,
} from 'lucide-react';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase';
import { useToast } from '../../../lib/hooks/useToast';
import { PRODUCT_CATEGORIES_T } from '../../../lib/utils/constants';
import { useTranslation } from 'react-i18next';
import EditableProductCard from '../../../components/marketplace/EditableProductCard';
import { Button } from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: string;
  image: string | null;
  barcode: string | null;
  status: 'available' | 'unavailable';
}

interface InternalCategoryProductsProps {
  isEmbedded?: boolean;
  embeddedCategoryId?: string;
  onBack?: () => void;
  onAddProduct?: (categoryId: string) => void;
  onEditProduct?: (productId: string, categoryId?: string) => void;
}

export default function InternalCategoryProducts({
  isEmbedded = false,
  embeddedCategoryId,
  onBack,
  onAddProduct,
  onEditProduct,
}: InternalCategoryProductsProps) {
  const { categoryId: paramCategoryId } = useParams<{ categoryId: string }>();
  const categoryId = embeddedCategoryId || paramCategoryId;

  const navigate  = useNavigate();
  const location  = useLocation();
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const { t }     = useTranslation();
  const toast     = useToast();

  const [products, setProducts]               = useState<Product[]>([]);
  const [isLoading, setIsLoading]             = useState(false);
  const [error, setError]                     = useState<string | null>(null);
  const [searchQuery, setSearchQuery]         = useState('');
  const [isSelectMode, setIsSelectMode]       = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());

  const categoryDetails = useMemo(
    () => PRODUCT_CATEGORIES_T.find((c) => c.id === categoryId),
    [categoryId]
  );

  const categoryName = categoryDetails
    ? t(categoryDetails.tKey)
    : categoryId
    ? categoryId.charAt(0).toUpperCase() + categoryId.slice(1)
    : t('internalCategoryProducts.unknownCategory');

  const fetchProducts = useCallback(async () => {
    if (!activeBusiness || !categoryId) return;
    setIsLoading(true);
    setError(null);
    try {
      const { data: supplier, error: supplierError } = await supabase
        .from('suppliers').select('id')
        .eq('business_id', activeBusiness.id).eq('is_internal', true).single();

      if (supplierError) {
        if (supplierError.code === 'PGRST116') { setProducts([]); return; }
        throw supplierError;
      }

      const { data, error: itemsError } = await supabase
        .from('items')
        .select('id, name, description, price, unit, image, barcode, status')
        .eq('supplier_id', supplier.id)
        .ilike('category', categoryId ?? '')
        .order('name');

      if (itemsError) throw itemsError;
      setProducts((data as Product[]) || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setError(err instanceof Error ? err.message : t('internalCategoryProducts.error.fetchFailed'));
    } finally {
      setIsLoading(false);
    }
  }, [activeBusiness, categoryId, t]);

  useEffect(() => {
    if (!businessLoading) fetchProducts();
  }, [businessLoading, fetchProducts, location.key]);

  const handleToggleAvailability = async (
    productId: string,
    currentStatus: 'available' | 'unavailable'
  ) => {
    const newStatus = currentStatus === 'available' ? 'unavailable' : 'available';
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, status: newStatus } : p)));
    const { error } = await supabase
      .from('items')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', productId);
    if (error) {
      toast.error(t('internalCategoryProducts.error.updateStatusFailed'));
      setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, status: currentStatus } : p)));
    }
  };

  const handleEdit = (productId: string) => {
    if (isEmbedded && onEditProduct) onEditProduct(productId, categoryId);
    else navigate(`/supplier/catalog/edit-product/${productId}`);
  };

  const handleSelectionChange = (productId: string, isSelected: boolean) => {
    setSelectedProducts((prev) => {
      const next = new Set(prev);
      if (isSelected) next.add(productId);
      else next.delete(productId);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedProducts.size === 0) return;
    const ids = Array.from(selectedProducts);
    const prev = [...products];
    setProducts((p) => p.filter((item) => !ids.includes(item.id)));
    const { error } = await supabase.from('items').delete().in('id', ids);
    if (error) {
      toast.error(t('internalCategoryProducts.error.deleteFailed'));
      setProducts(prev);
    } else {
      toast.success(t('internalCategoryProducts.success.deleted', { count: ids.length }));
      setSelectedProducts(new Set());
      setIsSelectMode(false);
    }
  };

  const handleAddProductClick = () => {
    if (isEmbedded && onAddProduct && categoryId) onAddProduct(categoryId);
    else navigate(`/supplier/catalog/add-product?category=${categoryId}`);
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (businessLoading || (isLoading && products.length === 0)) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-9 h-9 animate-spin text-green-500 mb-3" />
        <p className="text-sm text-gray-400 font-medium">
          {t('internalCategoryProducts.loadingCategory', { name: categoryName })}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center py-16">
        <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
        <h2 className="text-base font-bold text-gray-900 mb-2">
          {t('internalCategoryProducts.error.somethingWentWrong')}
        </h2>
        <p className="text-sm text-gray-500 mb-6 max-w-xs">{error}</p>
        <div className="flex gap-3">
          <Button onClick={fetchProducts} className="bg-green-600 hover:bg-green-700 text-sm">
            {t('internalCategoryProducts.tryAgain')}
          </Button>
          <Button variant="outline" onClick={isEmbedded ? onBack : () => navigate(-1)} className="text-sm">
            {t('internalCategoryProducts.goBack')}
          </Button>
        </div>
      </div>
    );
  }

  const header = (
    <header className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 py-3.5 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={isEmbedded ? onBack : () => navigate(-1)}
          className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className={`${isEmbedded ? 'w-4 h-4' : 'w-5 h-5'} text-gray-700`} />
        </button>
        <div>
          <h1 className={`font-bold text-gray-900 ${isEmbedded ? 'text-base' : 'text-xl'}`}>
            {categoryName}
          </h1>
          <p className="text-[11px] text-gray-400 font-medium mt-0.5">
            {t('internalCategoryProducts.productCount', { count: products.length })}
          </p>
        </div>
      </div>
      <button
        onClick={() => { setIsSelectMode(!isSelectMode); setSelectedProducts(new Set()); }}
        className={`text-sm font-bold transition-colors ${
          isSelectMode ? 'text-red-500 hover:text-red-600' : 'text-[#056d33] hover:opacity-75'
        }`}
      >
        {isSelectMode ? t('internalCategoryProducts.cancel') : t('internalCategoryProducts.select')}
      </button>
    </header>
  );

  const body = (
    <>
      {/* Search bar */}
      <div className="px-4 py-3 shrink-0">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t('internalCategoryProducts.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-100 border-none rounded-2xl text-sm focus:ring-2 focus:ring-green-400 transition-all"
          />
        </div>
      </div>

      {/* Quick add buttons */}
      {!isSelectMode && (
        <div className="px-4 pb-4 grid grid-cols-2 gap-3 shrink-0">
          <button
            onClick={handleAddProductClick}
            className="flex flex-col items-center justify-center gap-2 bg-[#5c88da] text-white p-5 rounded-2xl shadow-sm hover:opacity-90 transition-all"
          >
            <Edit className="w-5 h-5" strokeWidth={2.5} />
            <span className="font-bold text-[11px] text-center">
              {t('internalCategoryProducts.addManually')}
            </span>
          </button>
          <div
            onClick={() => toast.info(t('internalCategoryProducts.featureComingSoon'))}
            className="flex flex-col items-center justify-center gap-2 bg-[#5c88da] text-white p-5 rounded-2xl shadow-sm hover:opacity-90 transition-all cursor-pointer"
          >
            <Upload className="w-5 h-5" strokeWidth={2.5} />
            <span className="font-bold text-[11px] text-center">
              {t('internalCategoryProducts.uploadProduct')}
            </span>
          </div>
        </div>
      )}

      {/* Product list */}
      <main className="px-4 pb-8 flex-1 overflow-y-auto">
        {isLoading && products.length > 0 && (
          <div className="flex justify-center py-3">
            <Loader2 className="w-5 h-5 animate-spin text-green-500" />
          </div>
        )}

        {filteredProducts.length > 0 ? (
          <div className="space-y-3">
            {filteredProducts.map((product) => (
              <EditableProductCard
                key={product.id}
                product={product}
                onEdit={() => handleEdit(product.id)}
                onToggleAvailability={() =>
                  handleToggleAvailability(product.id, product.status as 'available' | 'unavailable')
                }
                isSelectMode={isSelectMode}
                isSelected={selectedProducts.has(product.id)}
                onSelectionChange={(isSelected) => handleSelectionChange(product.id, isSelected)}
                currency="$"
              />
            ))}
          </div>
        ) : (
          !isLoading && (
            <div className="py-14">
              <EmptyState
                icon={<Search className="w-12 h-12 text-gray-300" />}
                title={searchQuery ? t('internalCategoryProducts.empty.noResults') : t('internalCategoryProducts.empty.noProducts')}
                description={
                  searchQuery
                    ? t('internalCategoryProducts.empty.noResultsDesc', { query: searchQuery })
                    : t('internalCategoryProducts.empty.noProductsDesc', { category: categoryName })
                }
              />
            </div>
          )
        )}
      </main>

      {/* Bulk action bar */}
      {isSelectMode && selectedProducts.size > 0 && (
        <div className="shrink-0 p-4 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-2xl border-gray-200 text-gray-700 font-bold text-sm"
              onClick={() => toast.info(t('internalCategoryProducts.addToOrderGuideComingSoon'))}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t('internalCategoryProducts.addToGuide')}
            </Button>
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-bold text-sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              {t('internalCategoryProducts.deleteSelected', { count: selectedProducts.size })}
            </Button>
          </div>
        </div>
      )}
    </>
  );

  if (isEmbedded) {
    return (
      <div className="flex flex-col h-full">
        {header}
        {body}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto bg-white min-h-screen shadow-sm relative flex flex-col">
        {header}
        {body}
      </div>
    </div>
  );
}