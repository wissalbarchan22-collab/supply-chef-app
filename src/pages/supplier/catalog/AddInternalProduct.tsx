import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ImagePlus, Loader2 } from 'lucide-react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useAuth } from '../../../lib/context/AuthContext';
import { tvaCategoriesService } from '../../../lib/services/tvaCategories';
import { TvaCategory } from '../../../types/Tva';
import { supabase } from '../../../lib/supabase';
import { useToast } from '../../../lib/hooks/useToast';
import { PRODUCT_CATEGORIES_T } from '../../../lib/utils/constants';
import { useTranslation } from 'react-i18next';

const productUnits = ['Liter', 'Case', 'Kg', 'Bottle', 'Box', 'Pack', 'Bunch', 'Other'];

interface AddInternalProductProps {
  isEmbedded?: boolean;
  embeddedProductId?: string;
  embeddedCategoryId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function AddInternalProduct({
  isEmbedded = false,
  embeddedProductId,
  embeddedCategoryId,
  onSuccess,
  onCancel,
}: AddInternalProductProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { productId: routeProductId } = useParams<{ productId?: string }>();
  const editProductId = embeddedProductId || routeProductId;
  const isEditMode = Boolean(editProductId);

  const { activeBusiness, loading: businessLoading } = useBusiness();
  const { user } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const queryParams = new URLSearchParams(location.search);
  const initialCategory = embeddedCategoryId || queryParams.get('category') || '';

  const [productName, setProductName]       = useState('');
  const [selectedUnit, setSelectedUnit]     = useState('Kg');
  const [price, setPrice]                   = useState('');
  const [skuId, setSkuId]                   = useState('');
  const [category, setCategory]             = useState(initialCategory);
  const [tvaId, setTvaId]                   = useState<string>('');
  const [minimumOrder, setMinimumOrder]     = useState('');
  const [description, setDescription]       = useState('');
  const [stockQuantity, setStockQuantity]   = useState('');
  const [shareInMarketplace, setShareInMarketplace] = useState<'yes' | 'no'>('yes');
  const [isAvailable, setIsAvailable]       = useState(true);
  const [imageFile, setImageFile]           = useState<File | null>(null);
  const [imagePreview, setImagePreview]     = useState<string | null>(null);

  const [initialLoading, setInitialLoading] = useState(true);
  const [isSubmitting, setIsSubmitting]     = useState(false);
  const [tvaCategories, setTvaCategories]   = useState<TvaCategory[]>([]);
  const [supplierCategories, setSupplierCategories] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (businessLoading) return;
      if (!activeBusiness) { setInitialLoading(false); return; }

      try {
        const fetchedTvaCats = await tvaCategoriesService.getTvaCategories(activeBusiness.id);
        const validTvaCats = fetchedTvaCats || [];
        setTvaCategories(validTvaCats);

        const { data: supplier, error: supplierError } = await supabase
          .from('suppliers').select('id, category')
          .eq('business_id', activeBusiness.id).eq('is_internal', true).single();

        if (supplierError || !supplier) throw new Error('Internal supplier record not found.');

        const categoryIds: string[] = (() => {
          if (!supplier.category) return [];
          try {
            const parsed = JSON.parse(supplier.category);
            if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
          } catch {
            if (typeof supplier.category === 'string' && supplier.category.length > 0) return [supplier.category];
          }
          return [];
        })();

        setSupplierCategories(
          categoryIds.map((id) => {
            const d = PRODUCT_CATEGORIES_T.find((c) => c.id === id);
            return { id, name: d ? t(d.tKey) : id };
          })
        );

        if (!isEditMode) {
          const urlCat = embeddedCategoryId || new URLSearchParams(location.search).get('category') || '';
          if (urlCat && categoryIds.includes(urlCat)) setCategory(urlCat);
          else if (categoryIds.length > 0) setCategory(categoryIds[0]);
        }

        if (isEditMode && editProductId) {
          const { data: product } = await supabase.from('items').select('*').eq('id', editProductId).single();
          if (product) {
            setProductName(product.name || '');
            setSelectedUnit(product.unit || 'Kg');
            setPrice(product.price?.toString() || '');
            setSkuId(product.barcode || '');
            setCategory(product.category || '');
            setDescription(product.description || '');
            setMinimumOrder(product.minimum_order || '');
            setShareInMarketplace(product.share_in_marketplace ? 'yes' : 'no');
            setIsAvailable(product.status === 'available');
            setImagePreview(product.image);
            const match = validTvaCats.find((cat) => cat.rate === product.tva);
            if (match) setTvaId(match.id);
          }
        }
      } catch (err) {
        console.error('Error fetching data:', err);
        toast.error(t('addInternalProduct.error.failedToLoad'));
      } finally {
        setInitialLoading(false);
      }
    };

    fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBusiness, businessLoading, editProductId, isEditMode, t, location.search, embeddedCategoryId]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!activeBusiness || !user) { toast.error(t('addInternalProduct.error.sessionNotFound')); return; }
    if (!productName || !selectedUnit || !price || !category) {
      toast.error(t('addInternalProduct.error.fillRequired'));
      return;
    }
    setIsSubmitting(true);
    try {
      let imageUrl = imagePreview;
      if (imageFile) {
        const fileExt = imageFile.name.split('.').pop();
        const fileName = `${activeBusiness.id}/${Date.now()}.${fileExt}`;
        const { data: uploadData, error: uploadError } = await supabase.storage.from('product-images').upload(fileName, imageFile);
        if (uploadError) throw uploadError;
        const { data: publicUrlData } = supabase.storage.from('product-images').getPublicUrl(uploadData.path);
        imageUrl = publicUrlData.publicUrl;
      }

      const { data: supplierRecord } = await supabase.from('suppliers').select('id')
        .eq('business_id', activeBusiness.id).eq('is_internal', true).single();

      if (!supplierRecord) throw new Error('Internal supplier not found.');

      const selectedTva = tvaCategories.find((tv) => tv.id === tvaId);

      const productData = {
        name: productName, unit: selectedUnit, price: parseFloat(price),
        barcode: skuId || null, category,
        tva: selectedTva ? selectedTva.rate : null,
        description: description || null, minimum_order: minimumOrder || null,
        status: isAvailable ? 'available' : 'unavailable',
        image: imageUrl, supplier_id: supplierRecord.id,
        restaurant_id: null, is_external: false, is_favorite: false,
        share_in_marketplace: shareInMarketplace === 'yes',
        updated_at: new Date().toISOString(),
        stock: stockQuantity ? parseFloat(stockQuantity) : null,
      };

      if (isEditMode && editProductId) {
        const { error } = await supabase.from('items').update(productData).eq('id', editProductId);
        if (error) throw error;
        toast.success(t('addInternalProduct.success.updated'));
      } else {
        const { error } = await supabase.from('items').insert([productData]).select();
        if (error) throw error;
        toast.success(t('addInternalProduct.success.added'));
      }

      if (isEmbedded) onSuccess?.();
      else navigate(`/supplier/catalog/${category}`, { replace: true });
    } catch (err) {
      console.error('Error saving:', err);
      toast.error(err instanceof Error ? err.message : t('error.unexpected'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (initialLoading || businessLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-green-500 animate-spin" />
      </div>
    );
  }

  const formContent = (
    <div className="p-4 sm:p-5 space-y-5 max-w-2xl mx-auto pb-8">
      {/* Image upload */}
      <div className="relative">
        <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" id="image-upload" ref={fileInputRef} />
        <label htmlFor="image-upload" className="block border-2 border-dashed border-blue-300 rounded-xl bg-blue-50/30 p-6 cursor-pointer hover:bg-blue-50/50 transition-colors">
          {imagePreview ? (
            <img src={imagePreview} alt="Preview" className="w-full h-40 object-cover rounded-lg" />
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[120px]">
              <ImagePlus className="w-10 h-10 text-blue-300 mb-2" strokeWidth={1.5} />
              <span className="text-sm text-blue-300 font-medium">{t('addInternalProduct.uploadImage')}</span>
            </div>
          )}
        </label>
      </div>

      {/* Product name */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          {t('addInternalProduct.form.productName')}
        </label>
        <input type="text" value={productName} onChange={(e) => setProductName(e.target.value)}
          placeholder={t('addInternalProduct.form.productNamePlaceholder')}
          className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent bg-gray-50"
        />
      </div>

      {/* Unit selector */}
      <div>
        <label className="block text-sm font-semibold text-gray-900 mb-3">
          {t('addInternalProduct.form.productUnit')}
        </label>
        <div className="grid grid-cols-4 gap-2">
          {productUnits.map((unit) => (
            <button key={unit} type="button" onClick={() => setSelectedUnit(unit)}
              className={`px-3 py-2.5 rounded-full text-xs font-semibold transition-all ${
                selectedUnit === unit ? 'bg-gray-800 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}>
              {unit}
            </button>
          ))}
        </div>
      </div>

      {/* Price + Product ID */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            {t('addInternalProduct.form.price')}
          </label>
          <input type="number" value={price} onChange={(e) => setPrice(e.target.value)}
            placeholder={t('addInternalProduct.form.pricePlaceholder')}
            className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent bg-gray-50"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            {t('addInternalProduct.form.productId')}
          </label>
          <input type="text" value={skuId} onChange={(e) => setSkuId(e.target.value)}
            placeholder={t('addInternalProduct.form.productIdPlaceholder')}
            className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent bg-gray-50"
          />
        </div>
      </div>

      {/* Category + TVA */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            {t('addInternalProduct.form.category')}
          </label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent appearance-none"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23333' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center' }}>
            <option value="">{t('addInternalProduct.form.selectCategory')}</option>
            {supplierCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          {supplierCategories.length === 0 && (
            <p className="mt-1 text-xs text-red-500">
              {t('addInternalProduct.form.noCategories')}{' '}
              <Link to="/supplier/catalog/add-new-category" className="underline">
                {t('addInternalProduct.form.addOne')}
              </Link>
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            {t('addInternalProduct.form.tva')}
          </label>
          <select value={tvaId} onChange={(e) => setTvaId(e.target.value)}
            className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl bg-gray-50 text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent appearance-none"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23333' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center' }}>
            <option value="">{t('addInternalProduct.form.selectTva')}</option>
            {tvaCategories.map((tva) => (
              <option key={tva.id} value={tva.id}>{tva.name} ({tva.rate}%)</option>
            ))}
          </select>
        </div>
      </div>

      {/* Minimum Order */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          {t('addInternalProduct.form.minimumOrder')}
        </label>
        <input type="text" value={minimumOrder} onChange={(e) => setMinimumOrder(e.target.value)}
          placeholder={t('addInternalProduct.form.minimumOrderPlaceholder')}
          className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent bg-gray-50"
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          {t('addInternalProduct.form.description')} <span className="text-gray-400 font-normal">({t('general.optional')})</span>
        </label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder={t('addInternalProduct.form.descriptionPlaceholder')}
          rows={3}
          className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent resize-none bg-gray-50"
        />
      </div>

      {/* Stock quantity */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          {t('addInternalProduct.form.stockQuantity')} <span className="text-gray-400 font-normal">({t('general.optional')})</span>
        </label>
        <input type="number" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)}
          placeholder={t('addInternalProduct.form.stockQuantityPlaceholder')}
          className="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent bg-gray-50"
        />
      </div>

      {/* Share in Marketplace */}
      <div>
        <label className="block text-sm font-semibold text-gray-900 mb-3">
          {t('addInternalProduct.form.shareInMarketplace')}
        </label>
        <div className="flex gap-3">
          {(['yes', 'no'] as const).map((val) => (
            <button key={val} type="button" onClick={() => setShareInMarketplace(val)}
              className={`px-8 py-2.5 rounded-full text-sm font-semibold transition-all ${
                shareInMarketplace === val
                  ? val === 'yes' ? 'bg-green-600 text-white shadow-sm' : 'bg-gray-800 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}>
              {val === 'yes' ? t('addInternalProduct.form.yes') : t('addInternalProduct.form.no')}
            </button>
          ))}
        </div>
      </div>

      {/* Availability toggle */}
      <div className="flex items-center justify-between py-1">
        <span className="text-sm text-gray-700 font-medium">
          {t('addInternalProduct.form.availableInCatalog')}
        </span>
        <button type="button" onClick={() => setIsAvailable(!isAvailable)}
          className={`w-14 h-7 rounded-full transition-colors relative shrink-0 ${isAvailable ? 'bg-green-500' : 'bg-gray-200'}`}>
          <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow transition-transform ${isAvailable ? 'translate-x-7' : 'translate-x-1'}`} />
        </button>
      </div>

      {/* Submit */}
      <button onClick={handleSubmit} disabled={isSubmitting}
        className="w-full bg-green-600 text-white py-3.5 rounded-2xl text-sm font-bold hover:bg-green-700 transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
        {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
        {isSubmitting
          ? t('addInternalProduct.saving')
          : isEditMode ? t('addInternalProduct.saveChanges') : t('addInternalProduct.addProduct')}
      </button>
    </div>
  );

  if (isEmbedded) return formContent;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto bg-white min-h-screen shadow-sm pb-20">
        <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 sm:px-6 py-4 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          <h1 className="text-lg font-semibold text-gray-900">
            {isEditMode ? t('addInternalProduct.title.edit') : t('addInternalProduct.title.add')}
          </h1>
        </div>
        {formContent}
      </div>
    </div>
  );
}