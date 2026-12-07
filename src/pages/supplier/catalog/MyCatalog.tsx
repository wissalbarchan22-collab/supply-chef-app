import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, Search, Edit, Upload, Plus, Loader2,
  AlertTriangle, LayoutGrid, Package, ChevronRight, X, Sparkles,
} from 'lucide-react';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { supabase } from '../../../lib/supabase';
import { PRODUCT_CATEGORIES_T, getCategoryIcon } from '../../../lib/utils/constants';
import { useTranslation } from 'react-i18next';

import AddInternalProduct     from './AddInternalProduct';
import AddNewCategory         from './AddNewCategory';
import InternalCategoryProducts from './InternalCategoryProducts';
import BulkImportModal        from '../../../components/suppliers/BulkImportModal';

interface CategoryInfo {
  id: string;
  name: string;
  icon: React.ElementType;
  productCount: number;
}

type PanelView =
  | { type: 'none' }
  | { type: 'add-product'; categoryId?: string }
  | { type: 'edit-product'; productId: string; categoryId?: string }
  | { type: 'add-category' }
  | { type: 'category-products'; categoryId: string };

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 1024);
  useEffect(() => {
    const handler = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return isDesktop;
}

function PanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-white sticky top-0 z-10 shrink-0">
      <span className="text-sm font-semibold text-gray-900 tracking-tight">{title}</span>
      <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
        <X className="w-4 h-4 text-gray-500" />
      </button>
    </div>
  );
}

function RightPanel({ panel, onClose, onSuccess, onEditProduct, onAddProduct }: {
  panel: PanelView;
  onClose: () => void;
  onSuccess: () => void;
  onEditProduct: (productId: string, categoryId?: string) => void;
  onAddProduct: (categoryId: string) => void;
}) {
  const { t } = useTranslation();

  if (panel.type === 'none') {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-8 select-none bg-[#f8f9fc]">
        <div className="w-20 h-20 rounded-3xl bg-white border border-gray-100 shadow-sm flex items-center justify-center mb-1">
          <LayoutGrid className="w-9 h-9 text-gray-300" />
        </div>
        <p className="text-sm font-semibold text-gray-500">{t('myCatalog.panel.nothingSelected')}</p>
        <p className="text-xs text-gray-400 max-w-[190px] leading-relaxed">
          {t('myCatalog.panel.nothingSelectedHint')}
        </p>
      </div>
    );
  }

  if (panel.type === 'add-product') {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <PanelHeader title={t('myCatalog.panel.addProduct')} onClose={onClose} />
        <div className="flex-1 overflow-y-auto">
          <AddInternalProduct isEmbedded embeddedCategoryId={panel.categoryId} onSuccess={onSuccess} onCancel={onClose} />
        </div>
      </div>
    );
  }

  if (panel.type === 'edit-product') {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <PanelHeader title={t('myCatalog.panel.editProduct')} onClose={onClose} />
        <div className="flex-1 overflow-y-auto">
          <AddInternalProduct isEmbedded embeddedProductId={panel.productId} embeddedCategoryId={panel.categoryId} onSuccess={onSuccess} onCancel={onClose} />
        </div>
      </div>
    );
  }

  if (panel.type === 'add-category') {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <PanelHeader title={t('myCatalog.panel.manageCategories')} onClose={onClose} />
        <div className="flex-1 overflow-y-auto">
          <AddNewCategory isEmbedded onSuccess={onSuccess} onCancel={onClose} />
        </div>
      </div>
    );
  }

  if (panel.type === 'category-products') {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <InternalCategoryProducts
            isEmbedded
            embeddedCategoryId={panel.categoryId}
            onBack={onClose}
            onAddProduct={onAddProduct}
            onEditProduct={onEditProduct}
          />
        </div>
      </div>
    );
  }

  return null;
}

const MyCatalog: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const isDesktop = useIsDesktop();

  const [searchQuery, setSearchQuery]     = useState('');
  const [categories, setCategories]       = useState<CategoryInfo[]>([]);
  const [isLoading, setIsLoading]         = useState(true);
  const [error, setError]                 = useState<string | null>(null);
  const [panel, setPanel]                 = useState<PanelView>({ type: 'none' });
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);

  const fetchCatalogData = useCallback(async () => {
    if (businessLoading) return;
    if (!activeBusiness) {
      setError(t('myCatalog.error.noActiveBusiness'));
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setError(null);

      const { data: supplier, error: supplierError } = await supabase
        .from('suppliers').select('id, category')
        .eq('business_id', activeBusiness.id).eq('is_internal', true).single();

      if (supplierError) throw supplierError;
      if (!supplier) { setCategories([]); setIsLoading(false); return; }

      let ids: string[] = [];
      if (typeof supplier.category === 'string') {
        try { const p = JSON.parse(supplier.category); if (Array.isArray(p)) ids = p; } catch {}
      } else if (Array.isArray(supplier.category)) {
        ids = supplier.category;
      }

      let counts: Record<string, number> = {};
      if (ids.length > 0) {
        const { data: itemsData, error: countError } = await supabase
          .from('items').select('category').eq('supplier_id', supplier.id).in('category', ids);
        if (countError) throw countError;
        counts = (itemsData ?? []).reduce((acc, item) => {
          if (item.category) acc[item.category] = (acc[item.category] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
      }

      setCategories(
        ids.map((id) => {
          const d = PRODUCT_CATEGORIES_T.find((c) => c.id === id);
          if (!d) return null;
          return { id, name: t(d.tKey), icon: getCategoryIcon(id), productCount: counts[id] || 0 };
        }).filter((c): c is CategoryInfo => c !== null)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.unexpected'));
    } finally {
      setIsLoading(false);
    }
  }, [activeBusiness, businessLoading, t]);

  useEffect(() => { fetchCatalogData(); }, [fetchCatalogData, location.key]);

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddProduct = (categoryId?: string) => {
    if (isDesktop) {
      setPanel({ type: 'add-product', categoryId });
      if (!categoryId) setActiveCategory(null);
    } else {
      navigate(categoryId ? `/supplier/catalog/add-product?category=${categoryId}` : '/supplier/catalog/add-product');
    }
  };

  const handleEditProduct = useCallback((productId: string, categoryId?: string) => {
    if (isDesktop) { setPanel({ type: 'edit-product', productId, categoryId }); }
    else navigate(`/supplier/catalog/edit-product/${productId}`);
  }, [isDesktop, navigate]);

  const handleAddCategory = () => {
    if (isDesktop) { setPanel({ type: 'add-category' }); setActiveCategory(null); }
    else navigate('/supplier/catalog/add-new-category');
  };

  const handleCategoryClick = (categoryId: string) => {
    if (isDesktop) { setPanel({ type: 'category-products', categoryId }); setActiveCategory(categoryId); }
    else navigate(`/supplier/catalog/${categoryId}`);
  };

  const handlePanelClose = () => {
    const returnCategory =
      (panel.type === 'edit-product' || panel.type === 'add-product') && panel.categoryId
        ? panel.categoryId : null;
    if (returnCategory) { setPanel({ type: 'category-products', categoryId: returnCategory }); }
    else { setPanel({ type: 'none' }); setActiveCategory(null); }
  };

  const handlePanelSuccess = () => {
    fetchCatalogData();
    const returnCategory =
      (panel.type === 'edit-product' || panel.type === 'add-product') && panel.categoryId
        ? panel.categoryId : null;
    if (returnCategory) { setPanel({ type: 'category-products', categoryId: returnCategory }); }
    else if (panel.type !== 'category-products') { setPanel({ type: 'none' }); setActiveCategory(null); }
  };

  if (isLoading || businessLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          <p className="text-xs text-gray-400 font-medium tracking-wide">{t('myCatalog.loading')}</p>
        </div>
      </div>
    );
  }

  const leftContent = (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-gray-100 px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 transition-colors">
              <ArrowLeft className="w-5 h-5 text-gray-700" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight">{t('myCatalog.title')}</h1>
              {categories.length > 0 && (
                <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                  {t('myCatalog.categoriesCount', { count: categories.length })}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={handleAddCategory}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
              isDesktop && panel.type === 'add-category'
                ? 'bg-blue-500 text-white shadow-md shadow-blue-200'
                : 'text-blue-600 hover:bg-blue-50'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{t('myCatalog.newCategory')}</span>
          </button>
        </div>
      </div>

      {/* Error */}
      {error ? (
        <div className="p-6 flex flex-col items-center gap-4">
          <div className="bg-red-50 p-5 rounded-2xl border border-red-100 w-full max-w-md">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
              <h2 className="text-base font-semibold text-red-800">{t('myCatalog.error.actionRequired')}</h2>
            </div>
            <p className="text-sm text-red-600 mt-2">{error}</p>
          </div>
          <button onClick={() => navigate(-1)} className="flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-800 rounded-full hover:bg-gray-200 transition-colors font-semibold text-sm">
            <ArrowLeft className="w-4 h-4" /> {t('myCatalog.error.goBack')}
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('myCatalog.searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
            />
          </div>

          {/* Quick action tiles */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleAddProduct()}
              className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl py-5 transition-all overflow-hidden group text-white ${
                isDesktop && panel.type === 'add-product' && !('categoryId' in panel && panel.categoryId)
                  ? 'bg-blue-700 shadow-lg shadow-blue-300/40 scale-[0.98]'
                  : 'bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-sm hover:shadow-md hover:scale-[0.98]'
              }`}
            >
              <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                <Edit className="w-5 h-5" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold tracking-wide text-center leading-tight px-2">
                {t('myCatalog.addManually')}
              </span>
            </button>

            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="relative flex flex-col items-center justify-center gap-2 rounded-2xl py-5 bg-gradient-to-br from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white shadow-sm hover:shadow-md hover:scale-[0.98] transition-all overflow-hidden group"
            >
              <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                <Upload className="w-5 h-5" strokeWidth={2} />
              </div>
              <span className="text-[11px] font-bold tracking-wide text-center leading-tight px-2">
                {t('myCatalog.bulkUpload')}
              </span>
            </button>
          </div>

          {/* Section divider */}
          {filteredCategories.length > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                {t('myCatalog.categoriesSection')}
              </span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>
          )}

          {/* Category rows */}
          <div className="space-y-2">
            {filteredCategories.map((category) => {
              const Icon = category.icon;
              const isActive = isDesktop && activeCategory === category.id;
              const isEditingFromHere = isDesktop && panel.type === 'edit-product' && panel.categoryId === category.id;
              const highlighted = isActive || isEditingFromHere;

              return (
                <div key={category.id} onClick={() => handleCategoryClick(category.id)}
                  className={`group flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer transition-all border ${
                    highlighted ? 'bg-blue-50 border-blue-200 shadow-sm' : 'bg-gray-50 border-transparent hover:bg-white hover:border-gray-200 hover:shadow-sm'
                  }`}
                >
                  <div className={`shrink-0 w-11 h-11 flex items-center justify-center rounded-xl transition-all ${
                    highlighted ? 'bg-blue-500 shadow-md shadow-blue-200' : 'bg-white shadow-sm group-hover:shadow-md'
                  }`}>
                    <Icon className={`w-5 h-5 ${highlighted ? 'text-white' : 'text-gray-600'}`} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className={`text-sm font-semibold truncate ${highlighted ? 'text-blue-700' : 'text-gray-900'}`}>
                      {category.name}
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                      <Package className="w-3 h-3" />
                      {t('myCatalog.productCount', { count: category.productCount })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleAddProduct(category.id); }}
                      className={`w-8 h-8 flex items-center justify-center rounded-full transition-all ${
                        highlighted ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' : 'opacity-0 group-hover:opacity-100 hover:bg-gray-200 text-gray-500'
                      }`}
                      title={t('myCatalog.addProductTo', { name: category.name })}
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </button>
                    <ChevronRight className={`w-4 h-4 transition-colors ${highlighted ? 'text-blue-400' : 'text-gray-300 group-hover:text-gray-400'}`} />
                  </div>
                </div>
              );
            })}

            {filteredCategories.length === 0 && !isLoading && (
              <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                <Sparkles className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-gray-500">
                  {searchQuery ? t('myCatalog.empty.noMatch') : t('myCatalog.empty.noCategories')}
                </p>
                {!searchQuery && (
                  <button onClick={handleAddCategory} className="mt-2 text-sm text-blue-500 font-semibold hover:underline">
                    {t('myCatalog.empty.addFirst')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <BulkImportModal isOpen={isBulkModalOpen} onClose={() => setIsBulkModalOpen(false)} onSuccess={fetchCatalogData} />
    </div>
  );

  if (isDesktop) {
    return (
      <div className="min-h-screen bg-[#f4f5f9]" style={{ display: 'grid', gridTemplateColumns: '60% 40%', minHeight: '100vh' }}>
        <div className="bg-white border-r border-gray-100 flex flex-col overflow-hidden" style={{ minHeight: '100vh' }}>
          {leftContent}
        </div>
        <div className="flex flex-col p-4" style={{ minHeight: '100vh' }}>
          <div className="flex-1 bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden flex flex-col" style={{ minHeight: 0 }}>
            <RightPanel panel={panel} onClose={handlePanelClose} onSuccess={handlePanelSuccess} onEditProduct={handleEditProduct} onAddProduct={handleAddProduct} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto">{leftContent}</div>
    </div>
  );
};

export default MyCatalog;