import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, UploadCloud } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ProductService } from '../../lib/services/products';
import { useSupplier } from '../../lib/context/SupplierContext';
import { checkSupabaseConnection, supabase } from '../../lib/supabase';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { PRODUCT_CATEGORIES_T, UNITS_T, KEG_UNIT_ID } from '../../lib/utils/constants';
import { TvaCategory } from '../../types/Tva';
import { tvaCategoriesService } from '../../lib/services/tvaCategories';
import { useBusiness } from '../../lib/context/BusinessContext';


interface ProductFormData {
  name: string;
  unit: string;
  price: string;
  tva: string;
  category: string;
  description?: string;
  productId?: string;
  image?: string;
  sub_unit?: string;
  pieces_per_packet?: string;
  sub_unit_price?: string;
}

/** Shared type — also exported so SupplierCatalog can import it */
export interface EditProductData {
  id: string;
  name: string;
  price: number;
  unit: string;
  category?: string;
  description?: string | null;
  image_url?: string | null;
  tva?: number | null;
}

interface AddProductProps {
  /** When true: hides the sticky header back button */
  embedded?: boolean;
  /** Called when the form is done (saved or cancelled). Used when embedded=true. */
  onDone?: () => void;
  /**
   * Pass an existing product here to open the form in edit mode.
   * Can be supplied as a prop (embedded usage) or via router location.state (standalone page).
   */
  editProduct?: EditProductData | null;
}

export default function AddProduct({
  embedded = false,
  onDone,
  editProduct: editProductProp = null,
}: AddProductProps = {}) {
  const { t } = useTranslation();
  const routerNavigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { activeBusiness } = useBusiness();

  // Support both prop-based (embedded) and router-state-based (standalone page) edit
  const routerEditProduct =
    (location.state as { editProduct?: EditProductData })?.editProduct ?? null;
  const activeEditProduct = editProductProp ?? routerEditProduct;
  const isEditMode = !!activeEditProduct;

  const handleBack = () => {
    if (embedded && onDone) onDone();
    else routerNavigate(-1);
  };

  const handleDoneNavigation = (path: string) => {
    if (embedded && onDone) { onDone(); return; }
    if (path) routerNavigate(path); else routerNavigate(-1);
  };

  const { currentSupplierId, supplierName, validateSupplierId } = useSupplier();
  const { currency } = useSelectedCurrency();

  const blankForm = (): ProductFormData => ({
    name: '', unit: 'Kilogram (Kg)', price: '', tva: '', category: '',
    description: '', productId: '', image: '',
    sub_unit: '', pieces_per_packet: '', sub_unit_price: '',
  });

  const [formData, setFormData] = useState<ProductFormData>(blankForm());
  const [loading, setLoading] = useState(false);
  const [tvaCategories, setTvaCategories] = useState<TvaCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [returnCategory, setReturnCategory] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const showSubUnitFields = false;

  // ── Pre-fill form when editProduct changes ───────────────────────────────
  useEffect(() => {
    if (activeEditProduct) {
      setFormData({
        name: activeEditProduct.name ?? '',
        unit: activeEditProduct.unit ?? 'Kilogram (Kg)',
        price: activeEditProduct.price != null ? String(activeEditProduct.price) : '',
        tva: activeEditProduct.tva != null ? String(activeEditProduct.tva) : '',
        category: activeEditProduct.category ?? '',
        description: activeEditProduct.description ?? '',
        productId: '',
        image: activeEditProduct.image_url ?? '',
        sub_unit: '', pieces_per_packet: '', sub_unit_price: '',
      });
      setImagePreview(activeEditProduct.image_url ?? null);
      setImageFile(null);
      setError(null);
      setSuccess(null);
    } else {
      setFormData(blankForm());
      setImagePreview(null);
      setImageFile(null);
    }
  // Re-run only when the edited product's id changes (new product opened)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEditProduct?.id]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const category = params.get('category');
    if (category) {
      setReturnCategory(category);
      setFormData(prev => ({
        ...prev,
        category: prev.category || category.replace(/-/g, ' '),
      }));
    }
  }, [location.search]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setInitialLoading(true);
        setError(null);
        const isConnected = await checkSupabaseConnection();
        if (!isConnected) { setError(t('addProduct.errors.dbConnection')); return; }
        if (!currentSupplierId) { setError(t('addProduct.errors.noSupplier')); return; }
        if (!validateSupplierId(currentSupplierId)) { setError(t('addProduct.errors.invalidSupplierId')); return; }
        if (activeBusiness) {
          const cats = await tvaCategoriesService.getTvaCategories(activeBusiness.id);
          setTvaCategories(cats || []);
        }
      } catch {
        setError(t('addProduct.errors.unexpected'));
      } finally {
        setInitialLoading(false);
      }
    };
    fetchData();
  }, [currentSupplierId, validateSupplierId, t, activeBusiness]);

  useEffect(() => {
    const price = parseFloat(formData.price);
    const pieces = parseFloat(formData.pieces_per_packet ?? '');
    if (showSubUnitFields && price > 0 && pieces > 0)
      setFormData(prev => ({ ...prev, sub_unit_price: (price / pieces).toFixed(2) }));
    else
      setFormData(prev => ({ ...prev, sub_unit_price: '' }));
  }, [formData.price, formData.pieces_per_packet, showSubUnitFields]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const validateTva = (tva: string) => {
    if (!tva) return null;
    const parsed = parseFloat(tva.replace(',', '.'));
    if (isNaN(parsed) || parsed < 0)
      return t('addProduct.errors.invalidTva', 'TVA must be a valid, non-negative number.');
    return null;
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.unit || !formData.price) {
      setError(t('addProduct.errors.requiredFields')); return;
    }
    const tvaError = validateTva(formData.tva);
    if (tvaError) { setError(tvaError); return; }
    if (!currentSupplierId) { setError(t('addProduct.errors.noSupplier')); return; }

    setLoading(true); setError(null); setSuccess(null);

    try {
      const isConnected = await checkSupabaseConnection();
      if (!isConnected) throw new Error(t('addProduct.errors.dbConnection'));

      // Upload image if a new file was chosen
      let imageUrl = formData.image;
      if (imageFile) {
        const { data, error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(`${currentSupplierId}/${Date.now()}_${imageFile.name}`, imageFile);
        if (uploadError)
          throw new Error(t('addProduct.errors.imageUploadFailed', { message: uploadError.message }));
        const { data: publicUrlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(data.path);
        imageUrl = publicUrlData.publicUrl;
      }

      // ── UPDATE ─────────────────────────────────────────────────────────
      if (isEditMode && activeEditProduct) {
        const { error: updateError } = await supabase
          .from('items')
          .update({
            name: formData.name,
            description: formData.description,
            unit: formData.unit,
            price: parseFloat(formData.price),
            tva: formData.tva ? parseFloat(formData.tva.replace(',', '.')) : null,
            category: formData.category || 'Uncategorized',
            image: imageUrl || null,          // column is "image", not "image_url"
          })
          .eq('id', activeEditProduct.id);

        if (updateError) throw new Error(updateError.message);

        setSuccess(
          t('addProduct.successUpdate', {
            productName: formData.name,
            defaultValue: `"${formData.name}" updated successfully.`,
          })
        );
        // After edit: go back to the full catalog (same rule as insert below)
        setTimeout(() => handleDoneNavigation(`/supplier/catalog?supplierId=${currentSupplierId}`), 1200);
        return;
      }

      // ── INSERT ─────────────────────────────────────────────────────────
      const { data: supplier, error: supplierError } = await supabase
        .from('suppliers')
        .select('is_internal, business_id')
        .eq('id', currentSupplierId)
        .single();
      if (supplierError || !supplier)
        throw new Error(t('addProduct.errors.supplierNotFound', { supplierId: currentSupplierId }));

      const productData = {
        name: formData.name,
        description: formData.description,
        unit: formData.unit,
        price: parseFloat(formData.price),
        tva: formData.tva ? parseFloat(formData.tva.replace(',', '.')) : null,
        sub_unit_price: formData.sub_unit_price ? parseFloat(formData.sub_unit_price) : undefined,
        category: formData.category || 'Uncategorized',
        image_url: imageUrl,
        status: 'available',
        product_id: formData.productId || undefined,
        sub_unit: formData.sub_unit,
        pieces_per_packet: parseFloat(formData.pieces_per_packet || '0'),
        quantity: 0,
      };

      if (supplier.is_internal === false) {
        if (!supplier.business_id) throw new Error(t('addProduct.errors.dataIntegrity'));
        await ProductService.addRestaurantProduct(supplier.business_id, currentSupplierId, productData);
      } else {
        await ProductService.addSupplierProduct(currentSupplierId, productData);
      }

      setSuccess(t('addProduct.success', { productName: formData.name }));
      setFormData(blankForm());
      setImageFile(null);
      setImagePreview(null);

      // ── FIX: always land on the full catalog page, never on a sub-category
      //        or chat screen. The supplierId query param lets the catalog page
      //        know which supplier to show and keeps the new product visible on
      //        both mobile and web versions of the catalog.
      setTimeout(() => {
        handleDoneNavigation(`/supplier/catalog?supplierId=${currentSupplierId}`);
      }, 1500);

    } catch (err) {
      console.error('Error saving product:', err);
      setError(err instanceof Error ? err.message : t('addProduct.errors.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className={`bg-white flex items-center justify-center ${embedded ? 'py-20' : 'min-h-screen'}`}>
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={`bg-white ${embedded ? '' : 'min-h-screen'}`}>
      {/* Header – always shown (back/cancel in embedded too) */}
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-gray-200">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-[17px] font-bold text-gray-900">
            {isEditMode
              ? t('addProduct.titleEdit', { defaultValue: 'Edit Product' })
              : supplierName
                ? t('addProduct.titleWithSupplier', { supplierName })
                : t('addProduct.title')}
          </h1>
        </div>

        {isEditMode && (
          <span className="text-[11px] font-semibold px-2 py-[3px] rounded-full bg-blue-50 text-blue-600 border border-blue-100">
            Editing
          </span>
        )}
      </header>

      <div className="p-4 space-y-5">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-[14px]">{error}</div>
        )}
        {success && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-600 text-[14px]">{success}</div>
        )}

        <input type="hidden" name="supplierId" value={currentSupplierId || ''} />
        {returnCategory && <input type="hidden" name="returnCategory" value={returnCategory} />}

        {/* Image upload */}
        <div
          className="relative border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-green-500 transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          <input type="file" ref={fileInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
          {imagePreview ? (
            <div className="relative inline-block">
              <img src={imagePreview} alt="Product Preview" className="mx-auto h-32 rounded-lg object-cover" />
              <span className="absolute bottom-2 right-2 text-[10px] bg-black/50 text-white px-2 py-[2px] rounded-full">
                Tap to change
              </span>
            </div>
          ) : (
            <>
              <UploadCloud className="mx-auto h-10 w-10 text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">{t('addProduct.image.uploadPrompt')}</p>
              <p className="text-xs text-gray-400">{t('addProduct.image.fileTypes')}</p>
            </>
          )}
        </div>

        {/* Name */}
        <div>
          <label className="block text-[13px] font-semibold text-gray-700 mb-1">{t('addProduct.form.name.label')}</label>
          <input
            type="text"
            placeholder={t('addProduct.form.name.placeholder')}
            className="w-full px-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
            value={formData.name}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            required
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-[13px] font-semibold text-gray-700 mb-1">{t('addProduct.form.description.label')}</label>
          <textarea
            placeholder={t('addProduct.form.description.placeholder')}
            className="w-full px-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none resize-none"
            value={formData.description}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
            rows={3}
          />
        </div>

        {/* Unit + Price */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-[13px] font-semibold text-gray-700 mb-1">{t('addProduct.form.unit.label')}</label>
            <select
              className="w-full px-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
              value={formData.unit}
              onChange={e => setFormData({ ...formData, unit: e.target.value })}
              required
            >
              {/* Standard units — all except Keg, same order as before */}
              {UNITS_T.filter(u => u.id !== KEG_UNIT_ID).map(unit => (
                <option key={unit.id} value={unit.id}>{t(unit.tKey)}</option>
              ))}
              {/* Fût / Pression */}
              <optgroup label="── Fût / Pression ──">
                <option value={KEG_UNIT_ID}>🍺 {t('units.keg', 'Fût')}</option>
              </optgroup>
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-[13px] font-semibold text-gray-700 mb-1">{t('addProduct.form.price.label')}</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 text-[14px]">{currency}</span>
              <input
                type="number" step="0.01" min="0.01" placeholder="0.00"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                value={formData.price}
                onChange={e => setFormData({ ...formData, price: e.target.value })}
                required
              />
            </div>
          </div>
        </div>

        {/* TVA + Category */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-[13px] font-semibold text-gray-700 mb-1">
              {t('addProduct.form.tva.label', 'TVA (%)')}
            </label>
            <select
              className="w-full px-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
              value={formData.tva}
              onChange={e => setFormData({ ...formData, tva: e.target.value })}
            >
              <option value="">{t('addProduct.form.tva.placeholder', 'Select TVA')}</option>
              {tvaCategories.map(tva => (
                <option key={tva.id} value={tva.rate}>{tva.name} ({tva.rate}%)</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-[13px] font-semibold text-gray-700 mb-1">{t('addProduct.form.category.label')}</label>
            <select
              className="w-full px-4 py-3 rounded-xl border border-gray-300 text-[14px] focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
              value={formData.category}
              onChange={e => setFormData({ ...formData, category: e.target.value })}
            >
              <option value="">{t('addProduct.form.category.placeholder')}</option>
              {PRODUCT_CATEGORIES_T.map(category => (
                <option key={category.id} value={category.id}>{t(category.tKey)}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={!formData.name || !formData.unit || !formData.price || loading}
          className="w-full bg-green-500 text-white py-4 rounded-xl font-semibold text-[15px] hover:bg-green-600 transition-colors disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading
            ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : isEditMode
              ? t('addProduct.buttons.saveChanges', 'Save Changes')
              : t('addProduct.buttons.addProduct')}
        </button>
      </div>
    </div>
  );
}