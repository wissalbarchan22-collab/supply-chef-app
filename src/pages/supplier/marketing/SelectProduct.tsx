import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Product } from '../../../lib/services/products';
import { useBusiness } from '../../../lib/context/BusinessContext';
import Spinner from '../../../components/ui/Spinner';
import { supabase } from '../../../lib/supabase';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';
import { ArrowLeft, X } from 'lucide-react';
import { Campaign } from '../../../lib/types';
import { useTranslation } from 'react-i18next';

// ─── Constants ───────────────────────────────────────────────────────────────

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', SAR: 'SR', AED: 'Dhs', QAR: 'QR', MAD: 'DH',
};

/**
 * Locale-independent sentinel value for "show all categories".
 * Never shown to the user directly — the pill renders t('selectProduct.categoryAll') instead.
 */
const ALL_CATEGORIES = '__ALL__';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const calcPromoPrice = (
  price: number,
  discountType: 'percentage' | 'saving',
  discountValue: number,
): number => {
  if (discountType === 'percentage') return Math.max(0, price - (price * discountValue) / 100);
  return Math.max(0, price - discountValue);
};

const fmt = (symbol: string, n: number) =>
  `${symbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const mapItemToProduct = (item: any): Product => ({
  id: item.id,
  name: item.name ?? item.item_name ?? 'Unnamed Item',
  category: item.category ?? item.item_category ?? undefined,
  price: item.price ?? item.unit_price ?? undefined,
  unit: item.unit ?? item.uom ?? undefined,
  image_url: item.image ?? item.image_url ?? item.photo_url ?? undefined,
});

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  embedded?: boolean;
  campaignData?: Omit<Campaign, 'id' | 'created_at' | 'updated_at'>;
  campaignId?: string;
  onClose?: () => void;
  onNext?: (campaignData: any, selectedProductIds: string[], campaignId?: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

const SelectProduct = ({
  embedded = false,
  campaignData: propCampaignData,
  campaignId: propCampaignId,
  onClose,
  onNext,
}: Props = {}) => {
  const { t } = useTranslation();

  const [allProducts, setAllProducts]               = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts]     = useState<Product[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  // categories stores locale-independent values:
  //   - ALL_CATEGORIES sentinel for the "all" pill
  //   - raw category strings (or t('selectProduct.uncategorized')) for real categories
  const [categories, setCategories]                 = useState<string[]>([ALL_CATEGORIES]);
  // activeCategory is always compared against locale-independent values
  const [activeCategory, setActiveCategory]         = useState<string>(ALL_CATEGORIES);
  const [searchQuery, setSearchQuery]               = useState('');
  const [isLoading, setIsLoading]                   = useState(true);
  const [error, setError]                           = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { activeBusiness } = useBusiness();

  const campaignData = propCampaignData ?? location.state?.campaignData;
  const campaignId   = propCampaignId   ?? location.state?.campaignId as string | undefined;

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol   = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;
  const discountType: 'percentage' | 'saving' = campaignData?.discount_type ?? 'percentage';
  const discountValue: number = parseFloat(campaignData?.discount_value ?? '0') || 0;

  const discountLabel =
    discountType === 'percentage'
      ? t('selectProduct.discountLabelPercent', { value: discountValue })
      : t('selectProduct.discountLabelAmount', { symbol: currencySymbol, value: discountValue });

  // ── Fetch products ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (!campaignData) {
      if (!embedded) {
        alert(t('selectProduct.error.noCampaignData'));
        navigate('/supplier/new-campaign');
      }
      return;
    }

    const fetchProducts = async () => {
      if (!activeBusiness?.id) return;
      try {
        setIsLoading(true);

        const { data: supplier, error: supplierError } = await supabase
          .from('suppliers')
          .select('id')
          .eq('business_id', activeBusiness.id)
          .single();

        if (supplierError) {
          if (supplierError.code === 'PGRST116') {
            setAllProducts([]);
            setFilteredProducts([]);
            return;
          }
          throw supplierError;
        }

        if (supplier?.id) {
          const { data: items, error: itemsError } = await supabase
            .from('items')
            .select('id, name, category, price, unit, image')
            .eq('supplier_id', supplier.id)
            .order('name');

          if (itemsError) throw itemsError;

          const products = (items ?? []).map(mapItemToProduct);
          setAllProducts(products);
          setFilteredProducts(products); // show all immediately

          // Build unique category list (raw strings, NOT translated)
          const rawCategories = [
            ...new Set(
              products.map(p => p.category?.trim() || t('selectProduct.uncategorized')),
            ),
          ];
          setCategories([ALL_CATEGORIES, ...rawCategories]);
        }
      } catch (err) {
        setError(t('selectProduct.error.failedToLoad'));
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, [activeBusiness?.id, campaignData, navigate, embedded, t]);

  // ── Filter products ────────────────────────────────────────────────────────

  useEffect(() => {
    let results = allProducts;

    // Only filter by category when a specific category is selected
    if (activeCategory !== ALL_CATEGORIES) {
      results = results.filter(
        p => (p.category?.trim() || t('selectProduct.uncategorized')) === activeCategory,
      );
    }

    if (searchQuery.trim()) {
      results = results.filter(p =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()),
      );
    }

    setFilteredProducts(results);
  }, [searchQuery, activeCategory, allProducts, t]);

  // ── Restore previously-saved selections when editing ──────────────────────

  useEffect(() => {
    if (!campaignId) return;
    supabase
      .from('campaign_products')
      .select('product_id')
      .eq('campaign_id', campaignId)
      .then(({ data }) => {
        if (data?.length) setSelectedProductIds(data.map(d => d.product_id));
      });
  }, [campaignId]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleSelectAll = () => {
    setSelectedProductIds(
      filteredProducts.length > 0 && selectedProductIds.length === filteredProducts.length
        ? []
        : filteredProducts.map(p => p.id),
    );
  };

  const toggleProduct = (id: string) =>
    setSelectedProductIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );

  const handleNextStep = () => {
    if (embedded && onNext) onNext(campaignData, selectedProductIds, campaignId);
    else navigate('/supplier/select-customer', { state: { campaignData, selectedProductIds, campaignId } });
  };

  const handleBack = () => {
    if (embedded && onClose) onClose();
    else if (campaignId) navigate(`/supplier/edit-campaign/${campaignId}`, { replace: true });
    else navigate('/supplier/new-campaign', { replace: true });
  };

  // ── Render helpers ─────────────────────────────────────────────────────────

  /** Returns the label shown in the pill button for a given category value. */
  const getCategoryLabel = (cat: string) =>
    cat === ALL_CATEGORIES ? t('selectProduct.categoryAll') : cat;

  // ── Early returns ──────────────────────────────────────────────────────────

  if (isLoading)
    return (
      <div className={`flex items-center justify-center ${embedded ? 'h-full' : 'min-h-screen'}`}>
        <Spinner />
      </div>
    );

  if (error)
    return <div className="text-center py-10 text-red-500">{error}</div>;

  // ── JSX ────────────────────────────────────────────────────────────────────

  return (
    <div className={`bg-white font-sans ${embedded ? 'flex flex-col h-full' : 'min-h-screen'}`}>

      {/* ── Header ── */}
      <div className={`p-4 border-b ${embedded ? 'flex-shrink-0' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={handleBack}
              className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label={t('selectProduct.back')}
            >
              <ArrowLeft className="w-5 h-5 text-gray-900" />
            </button>
            <div>
              <h1 className={`font-bold ${embedded ? 'text-base' : 'text-xl'}`}>
                {t('selectProduct.title')}
              </h1>
              <p className="text-sm text-gray-500">{t('selectProduct.subtitle')}</p>
            </div>
          </div>
          {embedded && onClose && (
            <button
              onClick={onClose}
              className="p-1 hover:bg-gray-100 rounded-lg"
              aria-label={t('selectProduct.close')}
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          )}
        </div>
      </div>

      {/* ── Scrollable body ── */}
      <div className={`p-4 ${embedded ? 'flex-1 overflow-y-auto' : ''} pb-24`}>

        {/* Progress bar */}
        <div className="w-full bg-gray-200 rounded-full h-1.5 mb-4">
          <div className="bg-green-600 h-1.5 rounded-full" style={{ width: '66%' }} />
        </div>

        {/* Discount badge */}
        <div className="flex items-center gap-2 mb-4 p-3 bg-green-50 border border-green-200 rounded-xl">
          <span className="text-lg">🏷️</span>
          <div>
            <p className="text-xs font-semibold text-green-800 uppercase tracking-wide">
              {t('selectProduct.campaignDiscount')}
            </p>
            <p className="text-sm text-green-700 font-medium">
              {discountType === 'percentage'
                ? t('selectProduct.discountAppliedPercent', { value: discountValue })
                : t('selectProduct.discountAppliedAmount', { symbol: currencySymbol, value: discountValue })}
            </p>
          </div>
          <span className="ml-auto inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-green-600 text-white whitespace-nowrap">
            {discountLabel}
          </span>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <input
            type="text"
            placeholder={t('selectProduct.searchPlaceholder')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full p-3 pl-10 border rounded-full bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-400"
          />
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 112 8z"
              clipRule="evenodd"
            />
          </svg>
        </div>

        {/* Category pills */}
        <div className="flex space-x-2 mb-4 overflow-x-auto pb-1">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
                activeCategory === cat
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>

        {/* Select all row */}
        <div className="flex justify-between items-center mb-4">
          <p className="text-sm text-gray-600">
            {t('selectProduct.selectedCount', { count: selectedProductIds.length })}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="selectAll" className="text-sm font-medium text-gray-700 cursor-pointer">
              {t('selectProduct.selectAll')}
            </label>
            <input
              type="checkbox"
              id="selectAll"
              className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer"
              checked={
                filteredProducts.length > 0 &&
                selectedProductIds.length === filteredProducts.length
              }
              onChange={handleSelectAll}
            />
          </div>
        </div>

        {/* Product list */}
        <div className="space-y-3 pb-4">
          {filteredProducts.length === 0 ? (
            <p className="text-center text-gray-400 py-10">
              {t('selectProduct.noProducts')}
            </p>
          ) : (
            filteredProducts.map(product => {
              const originalPrice = product.price ?? 0;
              const promoPrice    = calcPromoPrice(originalPrice, discountType, discountValue);
              const isSelected    = selectedProductIds.includes(product.id);

              return (
                <div
                  key={product.id}
                  onClick={() => toggleProduct(product.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 bg-white hover:bg-gray-50'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-3 overflow-hidden flex-shrink-0">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#D1D5DB"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800 text-sm truncate">{product.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{product.unit}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm font-bold text-green-600">
                        {fmt(currencySymbol, promoPrice)}
                      </span>
                      {discountValue > 0 && (
                        <span className="text-xs text-gray-400 line-through">
                          {fmt(currencySymbol, originalPrice)}
                        </span>
                      )}
                      {discountValue > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600">
                          -{discountLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Checkbox */}
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 ml-3 cursor-pointer"
                    checked={isSelected}
                    onChange={() => toggleProduct(product.id)}
                    onClick={e => e.stopPropagation()}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── Footer ── */}
      <div
        className={`${
          embedded
            ? 'p-4 border-t bg-white flex-shrink-0'
            : 'fixed bottom-0 left-0 right-0 p-4 bg-white border-t z-40'
        } flex justify-between items-center gap-4`}
      >
        <p className="text-sm text-gray-500">
          {selectedProductIds.length > 0
            ? t('selectProduct.footerSelected', { count: selectedProductIds.length })
            : t('selectProduct.footerNone')}
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleBack}
            className="px-5 py-2.5 rounded-full font-semibold border border-gray-300 text-gray-700 text-sm hover:bg-gray-50 transition-colors"
          >
            {t('selectProduct.cancel')}
          </button>
          <button
            onClick={handleNextStep}
            disabled={selectedProductIds.length === 0}
            className="px-6 py-2.5 bg-green-600 text-white rounded-full font-semibold text-sm disabled:bg-green-300 disabled:cursor-not-allowed hover:bg-green-700 transition-colors"
          >
            {t('selectProduct.next')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SelectProduct;