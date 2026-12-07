import React, { useState, useEffect } from 'react';
import { X, Camera, Bell, Package, Droplets } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { InventoryService, InventoryItem } from '../../../lib/services/inventory';
import { ProductService, Product } from '../../../lib/services/products';
import { supabase } from '../../../lib/supabase';
import { checkAndProcessInventoryAlertsForItem } from '../../../lib/services/inventoryAlerts';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { ImageService } from '../../../lib/services/images';
import { PRODUCT_CATEGORIES_T, UNITS_T, KEG_UNIT_ID } from '../../../lib/utils/constants';
import { isKeg, kegTotalCl, servesPerKeg as calcServesPerKeg } from '../../../lib/utils/kegutils';

export const CONTAINER_UNIT_IDS: string[] = [
  'Case', 'Carton', 'Bag', 'Packet', 'Dozen',
];

export const SUB_UNIT_OPTIONS: { id: string; label: string }[] = [
  { id: 'Piece',               label: 'Piece (pièce)' },
  { id: 'Bottle',              label: 'Bottle (bouteille)' },
  { id: 'Can',                 label: 'Can (canette)' },
  { id: 'Gram (g)',            label: 'Gram (g)' },
  { id: 'Kilogram (Kg)',       label: 'Kilogram (kg)' },
  { id: 'Milliliter (ml)',     label: 'Milliliter (ml)' },
  { id: 'Liter (L)',           label: 'Liter (L)' },
  { id: 'Fluid Ounce (fl oz)', label: 'Fluid Ounce (fl oz)' },
];

// Units that are liquid bottles and benefit from volume/serve fields
const BOTTLE_UNIT_IDS = ['Bottle', 'Can', 'Bottle (bouteille)'];

function normaliseCategoryId(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (PRODUCT_CATEGORIES_T.find(c => c.id === trimmed)) return trimmed;
  const slug = trimmed.toLowerCase().replace(/[-_\s]/g, '');
  const bySlug = PRODUCT_CATEGORIES_T.find(c => c.id.toLowerCase() === slug);
  if (bySlug) return bySlug.id;
  const byTKey = PRODUCT_CATEGORIES_T.find(c => c.tKey === trimmed);
  if (byTKey) return byTKey.id;
  return trimmed;
}

// ── FIX: shared float rounding helper ────────────────────────────────────────
function roundFloat(v: number): number {
  return parseFloat(v.toPrecision(6));
}

interface StockFormData {
  productName:          string;
  storageArea:          string;
  category:             string;
  quantity:             number;
  unit:                 string;
  pricePerUnit:         number;
  totalValue:           number;
  barcode:              string;
  parLevel:             number;
  minimumLevel:         number;
  expiryDate:           string;
  notificationsEnabled: boolean;
  productId?:           string;
  supplierId?:          string;
  isExternal?:          boolean | null;
  catalogItemId?:       string;
  imageUrl?:            string;
  sub_unit?:            string;
  pieces_per_packet?:   number;
  sub_unit_price?:      string;
  bottle_volume_cl?:    number | null;
  serve_size_cl?:       number | null;
  // ── KEG fields ────────────────────────────────────────────────────────────
  keg_volume_l?:        number | null;
  serve_size_cl_1?:     number | null;
  serve_size_cl_2?:     number | null;
}

interface AddStockCountProps {
  embedded?:           boolean;
  embeddedStorageId?:  string;
  initialItem?:        InventoryItem;
  onSuccess?:          () => void;
  onCancel?:           () => void;
}

function computeServingInfo(form: StockFormData): {
  servesPerBottle: number;
  totalBottles: number;
  totalServes: number;
} | null {
  const vol   = form.bottle_volume_cl;
  const serve = form.serve_size_cl;
  if (!vol || !serve || serve <= 0 || vol <= 0) return null;

  const servesPerBottle = roundFloat(vol / serve);
  const isContainer     = CONTAINER_UNIT_IDS.includes(form.unit);
  const pieces          = form.pieces_per_packet ?? 1;

  const totalBottles = roundFloat(
    isContainer && pieces > 1 ? form.quantity * pieces : form.quantity
  );

  const totalServes = roundFloat(totalBottles * servesPerBottle);

  return { servesPerBottle, totalBottles, totalServes };
}

function buildFormData(embeddedStorageId: string | undefined, initialItem?: InventoryItem): StockFormData {
  if (initialItem) {
    const dbUnit         = initialItem.unit || 'Kilogram (Kg)';
    const dbSubUnit      = initialItem.sub_unit ?? '';
    const dbPieces       = Number(initialItem.pieces_per_packet) || 0;
    const dbQuantity     = Number(initialItem.quantity) || 0;
    const dbValuePerUnit = Number(initialItem.value) || 0;
    const isContainerItem = !!(dbSubUnit && CONTAINER_UNIT_IDS.includes(dbUnit) && dbPieces > 1);

    return {
      productName:          initialItem.name,
      storageArea:          embeddedStorageId || initialItem.storage_area_id || '',
      category:             normaliseCategoryId(initialItem.category),
      quantity:             dbQuantity,
      unit:                 dbUnit,
      pricePerUnit:         dbValuePerUnit,
      totalValue:           dbQuantity * dbValuePerUnit,
      barcode:              initialItem.barcode || '',
      parLevel:             initialItem.par_level || 0,
      minimumLevel:         initialItem.threshold || 0,
      expiryDate:           initialItem.end_date || format(new Date(), 'yyyy-MM-dd'),
      notificationsEnabled: true,
      productId:            initialItem.id,
      supplierId:           initialItem.supplier_id || undefined,
      isExternal:           initialItem.is_external ?? null,
      catalogItemId:        initialItem.item_id || undefined,
      imageUrl:             initialItem.image_url || undefined,
      sub_unit:             dbSubUnit,
      pieces_per_packet:    dbPieces,
      sub_unit_price:       isContainerItem && dbPieces > 0
        ? (dbValuePerUnit / dbPieces).toString()
        : '',
      bottle_volume_cl:     initialItem.bottle_volume_cl ?? null,
      serve_size_cl:        initialItem.serve_size_cl ?? null,
      // keg
      keg_volume_l:         initialItem.keg_volume_l    ?? null,
      serve_size_cl_1:      initialItem.serve_size_cl_1 ?? null,
      serve_size_cl_2:      initialItem.serve_size_cl_2 ?? null,
    };
  }

  return {
    productName: '', storageArea: embeddedStorageId || '', category: '',
    quantity: 0, unit: 'Kilogram (Kg)', pricePerUnit: 0, totalValue: 0,
    barcode: '', parLevel: 0, minimumLevel: 0,
    expiryDate: format(new Date(), 'yyyy-MM-dd'),
    notificationsEnabled: true,
    productId: undefined, supplierId: undefined, isExternal: null,
    catalogItemId: undefined, imageUrl: undefined,
    sub_unit: '', pieces_per_packet: 0, sub_unit_price: '',
    bottle_volume_cl: null, serve_size_cl: null,
    keg_volume_l: null, serve_size_cl_1: null, serve_size_cl_2: null,
  };
}

export default function AddStockCount({ embedded = false, embeddedStorageId, initialItem: initialItemProp, onSuccess, onCancel }: AddStockCountProps) {
  const navigate           = useNavigate();
  const location           = useLocation();
  const { t }              = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency }       = useSelectedCurrency();

  const stateItem   = (location.state as any)?.editItem as InventoryItem | undefined;
  const initialItem = initialItemProp ?? stateItem;

  const [formData, setFormData] = useState<StockFormData>(() => buildFormData(embeddedStorageId, initialItem));

  useEffect(() => {
    if (initialItemProp) setFormData(buildFormData(embeddedStorageId, initialItemProp));
  }, [initialItemProp?.id, embeddedStorageId]);

  const isEditMode      = !!formData.productId;
  const unitIsKeg       = isKeg(formData.unit);
  const unitIsContainer = CONTAINER_UNIT_IDS.includes(formData.unit);
  const subUnitComplete = !!(formData.sub_unit && (formData.pieces_per_packet ?? 0) > 0);
  const showSubUnitFields = !unitIsKeg && (unitIsContainer || (isEditMode && !!(formData.sub_unit)));

  const unitIsBottle    = BOTTLE_UNIT_IDS.includes(formData.unit);
  const subUnitIsBottle = !!(formData.sub_unit && BOTTLE_UNIT_IDS.includes(formData.sub_unit));
  const showLiquidFields = !unitIsKeg && (unitIsBottle || subUnitIsBottle);

  const computedSubUnitPrice = subUnitComplete && formData.pricePerUnit > 0
    ? formData.pricePerUnit / (formData.pieces_per_packet ?? 1)
    : 0;

  const servingInfo = computeServingInfo(formData);

  // ── Keg serving estimate ──────────────────────────────────────────────────
  const kegHint = unitIsKeg && formData.keg_volume_l && formData.keg_volume_l > 0
    ? {
        clPerKeg:    formData.keg_volume_l * 100,
        totalCl:     formData.quantity > 0 ? kegTotalCl(formData.quantity, formData.keg_volume_l) : formData.keg_volume_l * 100,
        spk1:        formData.serve_size_cl_1 && formData.serve_size_cl_1 > 0 ? calcServesPerKeg(formData.keg_volume_l, formData.serve_size_cl_1) : null,
        spk2:        formData.serve_size_cl_2 && formData.serve_size_cl_2 > 0 ? calcServesPerKeg(formData.keg_volume_l, formData.serve_size_cl_2) : null,
        totalServes1: formData.quantity > 0 && formData.serve_size_cl_1 && formData.serve_size_cl_1 > 0
          ? Math.floor(kegTotalCl(formData.quantity, formData.keg_volume_l) / formData.serve_size_cl_1) : null,
        totalServes2: formData.quantity > 0 && formData.serve_size_cl_2 && formData.serve_size_cl_2 > 0
          ? Math.floor(kegTotalCl(formData.quantity, formData.keg_volume_l) / formData.serve_size_cl_2) : null,
      }
    : null;

  const [storageAreas,      setStorageAreas]      = useState<{ id: string; name: string }[]>([]);
  const [loading,           setLoading]           = useState(false);
  const [error,             setError]             = useState<string | null>(null);
  const [success,           setSuccess]           = useState<string | null>(null);
  const [searchTerm,        setSearchTerm]        = useState('');
  const [showProductSearch, setShowProductSearch] = useState(false);
  const [searchResults,     setSearchResults]     = useState<Product[]>([]);
  const [searchLoading,     setSearchLoading]     = useState(false);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!activeBusiness) return;
      try {
        const areas = await InventoryService.getStorageAreas(activeBusiness.id);
        if (areas.length > 0) {
          setStorageAreas(areas.map(a => ({ id: a.id, name: a.name })));
          setFormData(prev => ({ ...prev, storageArea: embeddedStorageId || prev.storageArea || areas[0].id }));
        } else {
          const defaultArea = await InventoryService.getOrCreateDefaultStorageArea(activeBusiness.id);
          setStorageAreas([{ id: defaultArea.id, name: defaultArea.name }]);
          setFormData(prev => ({ ...prev, storageArea: embeddedStorageId || defaultArea.id }));
        }
      } catch (err) {
        setError(t('addStockCount.fetchInitialDataError'));
      }
    };
    fetchInitialData();
  }, [activeBusiness, t, embeddedStorageId]);

  useEffect(() => {
    if (isEditMode) return;
    const searchProducts = async () => {
      if (!searchTerm || searchTerm.length < 2 || !activeBusiness) { setSearchResults([]); return; }
      setSearchLoading(true);
      try {
        const { data: existingItems } = await supabase
          .from('inventory_items').select('item_id').eq('business_id', activeBusiness.id).not('item_id', 'is', null);
        const alreadyInInventory = new Set((existingItems || []).map(row => row.item_id as string));
        const results = await ProductService.searchInventoryAndCatalogItems(activeBusiness.id, searchTerm);
        setSearchResults((results || []).filter(p => p.source === 'catalog' && !alreadyInInventory.has(p.id)));
      } catch (err) {
        setError(t('addStockCount.searchProductsError'));
      } finally {
        setSearchLoading(false);
      }
    };
    const timer = setTimeout(searchProducts, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, activeBusiness, t, isEditMode]);

  const handleQuantityChange = (value: number) =>
    setFormData(prev => ({ ...prev, quantity: value, totalValue: value * prev.pricePerUnit }));

  const handlePriceChange = (value: number) =>
    setFormData(prev => ({ ...prev, pricePerUnit: value, totalValue: prev.quantity * value }));

  const handleProductSelect = (product: Product) => {
    const productUnit    = product.unit || 'Kilogram (Kg)';
    const productSubUnit = (product as any).sub_unit as string | undefined ?? '';
    const productPieces  = Number((product as any).pieces_per_packet) || 0;
    const productPrice   = product.price || 0;
    setFormData(prev => ({
      ...prev,
      productId:         product.source === 'inventory' ? product.id : undefined,
      catalogItemId:     product.source === 'catalog'   ? product.id : undefined,
      supplierId:        product.supplier_id,
      isExternal:        product.is_external,
      productName:       product.name,
      category:          normaliseCategoryId(product.category),
      unit:              productUnit,
      pricePerUnit:      productPrice,
      quantity:          product.default_quantity || prev.quantity,
      totalValue:        productPrice * (product.default_quantity || prev.quantity),
      barcode:           product.barcode || '',
      parLevel:          product.par_level || 0,
      minimumLevel:      product.threshold || 0,
      imageUrl:          product.image_url || undefined,
      sub_unit:          productSubUnit,
      pieces_per_packet: productPieces,
      sub_unit_price:    productPieces > 0 && productPrice > 0 ? (productPrice / productPieces).toString() : '',
      // keg fields from catalog if present
      keg_volume_l:      (product as any).keg_volume_l    ?? null,
      serve_size_cl_1:   (product as any).serve_size_cl_1 ?? null,
      serve_size_cl_2:   (product as any).serve_size_cl_2 ?? null,
    }));
    setShowProductSearch(false);
    setSearchTerm('');
  };

  const handleSave = async () => {
    if (!formData.productName) { setError(t('addStockCount.productNameRequiredError')); return; }
    if (!formData.storageArea)  { setError(t('addStockCount.storageAreaRequiredError'));  return; }
    if (!activeBusiness)        { setError('Business context not available.');             return; }
    if (unitIsContainer && !unitIsKeg) {
      if (!formData.sub_unit) { setError("Please select the sub-unit (what's inside the container)."); return; }
      if (!formData.pieces_per_packet || formData.pieces_per_packet < 1) { setError('Please enter how many pieces are in each ' + formData.unit + '.'); return; }
    }

    setLoading(true); setError(null); setSuccess(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('addStockCount.userNotAuthenticatedError'));

      const formattedExpiryDate = formData.expiryDate ? format(new Date(formData.expiryDate), 'yyyy-MM-dd') : undefined;

      const itemData: any = {
        business_id:       activeBusiness.id,
        name:              formData.productName,
        quantity:          formData.quantity,
        unit:              formData.unit,
        threshold:         formData.minimumLevel,
        value:             formData.pricePerUnit,
        category:          normaliseCategoryId(formData.category) || 'uncategorized',
        barcode:           formData.barcode,
        par_level:         formData.parLevel,
        storage_area_id:   formData.storageArea,
        end_date:          formattedExpiryDate,
        status:            'available',
        is_external:       formData.isExternal,
        item_id:           formData.catalogItemId,
        supplier_id:       formData.supplierId,
        image_url:         formData.imageUrl,
        // container sub-unit (not for keg)
        sub_unit:          !unitIsKeg && unitIsContainer && subUnitComplete ? formData.sub_unit! : (formData.sub_unit || null),
        pieces_per_packet: !unitIsKeg && unitIsContainer && subUnitComplete ? (formData.pieces_per_packet ?? null) : (formData.pieces_per_packet || null),
        // bottle serving (not for keg)
        bottle_volume_cl:  !unitIsKeg ? (formData.bottle_volume_cl || null) : null,
        serve_size_cl:     !unitIsKeg ? (formData.serve_size_cl    || null) : null,
        // keg fields (only when unit is Keg)
        keg_volume_l:      unitIsKeg ? (formData.keg_volume_l    || null) : null,
        serve_size_cl_1:   unitIsKeg ? (formData.serve_size_cl_1 || null) : null,
        serve_size_cl_2:   unitIsKeg ? (formData.serve_size_cl_2 || null) : null,
      };

      let inventoryItemId = formData.productId;
      if (!inventoryItemId) {
        const newItem = await InventoryService.createItem(itemData);
        inventoryItemId = newItem.id;
      } else {
        await InventoryService.updateItem(inventoryItemId, itemData);
        if (formData.quantity > 0) {
          await InventoryService.recordStockCount(activeBusiness.id, inventoryItemId, formData.quantity, formData.storageArea);
        }
      }

      setSuccess(t('addStockCount.stockCountSavedSuccess'));
      if (inventoryItemId) await checkAndProcessInventoryAlertsForItem(inventoryItemId, activeBusiness.id, user.id);
      if (embedded && onSuccess) setTimeout(() => onSuccess(), 1200);
      else setTimeout(() => navigate(-1), 1500);
    } catch (err: any) {
      setError(err.message || t('addStockCount.saveStockCountError'));
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && activeBusiness?.id) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setError(t('addStockCount.userNotAuthenticatedError')); return; }
      try {
        setLoading(true);
        const publicUrl = await ImageService.uploadInventoryItemImage(file, activeBusiness.id, user.id);
        setFormData(prev => ({ ...prev, imageUrl: publicUrl }));
        if (formData.productId) await InventoryService.updateItem(formData.productId, { image_url: publicUrl });
        setSuccess(t('addStockCount.imageUploadSuccess'));
      } catch (uploadError: any) {
        setError(uploadError.message || t('addStockCount.imageUploadError'));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleCancel = () => { if (embedded && onCancel) onCancel(); else navigate(-1); };

  // ── FIX: display quantity rounded to avoid IEEE 754 noise in the input ──────
  const displayQuantity = roundFloat(formData.quantity);

  const formFields = (
    <div className="p-4 space-y-6" style={{ paddingBottom: embedded ? 96 : 128 }}>
      {error   && <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">{error}</div>}
      {success && <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-600 text-sm">{success}</div>}
      {isEditMode && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm font-medium">
          ✏️ {t('addStockCount.editModeLabel') || `Editing: ${formData.productName}`}
        </div>
      )}

      {/* Image */}
      <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center border border-[#586159] overflow-hidden">
        {formData.imageUrl ? (
          <img src={formData.imageUrl} alt={formData.productName || 'Product Image'} className="object-cover w-full h-full" />
        ) : (
          <div className="text-center text-gray-500">
            <div className="mb-2">{t('addStockCount.uploadImageHere')}</div>
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" id="imageUpload" />
            <label htmlFor="imageUpload" className="text-green-600 font-medium cursor-pointer">{t('addStockCount.browseButton')}</label>
          </div>
        )}
      </div>

      {/* Product name */}
      <div className="relative">
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.productNameLabel')}</label>
        <input
          type="text"
          className="w-full px-4 py-3 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 outline-none"
          value={formData.productName}
          readOnly={isEditMode}
          onChange={e => {
            if (isEditMode) return;
            setFormData(prev => ({ ...prev, productName: e.target.value, productId: undefined, supplierId: undefined, catalogItemId: undefined }));
            setSearchTerm(e.target.value);
            setShowProductSearch(true);
          }}
          onClick={() => { if (!isEditMode) setShowProductSearch(true); }}
          onBlur={() => setTimeout(() => setShowProductSearch(false), 150)}
          placeholder={t('addStockCount.searchProductPlaceholder')}
          style={isEditMode ? { background: '#F9FAFB', cursor: 'default' } : undefined}
        />
        {showProductSearch && !isEditMode && (
          <div className="absolute z-20 top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1">
            <div className="max-h-60 overflow-y-auto">
              {searchLoading ? (
                <div className="p-4 text-center text-sm">{t('addStockCount.searchLoading')}</div>
              ) : searchResults.length > 0 ? (
                searchResults.map(product => (
                  <button key={product.id} className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm" onClick={() => handleProductSelect(product)}>
                    {product.name} ({product.source})
                    {isKeg((product as any).unit) && <span className="ml-1 text-xs text-amber-600 font-semibold">🍺 Fût</span>}
                  </button>
                ))
              ) : searchTerm.length >= 2 && (
                <div className="p-4 text-center text-sm">{t('addStockCount.noProductsFound')}</div>
              )}
            </div>
            {searchTerm.length >= 2 && !searchLoading && searchResults.length === 0 && (
              <div className="p-2 border-t border-gray-200">
                <button
                  onClick={() => { setFormData(prev => ({ ...prev, productName: searchTerm, productId: undefined, supplierId: undefined, isExternal: true, catalogItemId: undefined, imageUrl: undefined })); setShowProductSearch(false); }}
                  className="w-full py-2 bg-green-500 text-white rounded-md text-sm"
                >
                  {t('addStockCount.createNewProductButton', { searchTerm })}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Storage area */}
      {!embeddedStorageId && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.storageAreaLabel')}</label>
          <select className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.storageArea} onChange={e => setFormData({ ...formData, storageArea: e.target.value })}>
            {storageAreas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </div>
      )}

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.productCategoryLabel')}</label>
        <select className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>
          <option value="">{t('addStockCount.selectCategoryPlaceholder')}</option>
          {PRODUCT_CATEGORIES_T.filter((c, i, s) => s.findIndex(x => x.tKey === c.tKey) === i).map(category => (
            <option key={category.id} value={category.id}>{t(category.tKey)}</option>
          ))}
        </select>
      </div>

      {/* Quantity + unit */}
      <div className="flex gap-4 items-end">
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {unitIsKeg
              ? `${t('addStockCount.productQuantityLabel')} (nombre de fûts)`
              : unitIsContainer
                ? `${t('addStockCount.productQuantityLabel')} (${t('addStockCount.numberOf') || 'number of'} ${formData.unit})`
                : t('addStockCount.productQuantityLabel')}
          </label>
          {/* ── FIX: displayQuantity is rounded — no more 0.04999...906 ── */}
          <input
            type="number"
            className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none"
            value={displayQuantity || ''}
            onChange={e => handleQuantityChange(Number(e.target.value))}
            placeholder={t('addStockCount.enterQuantityPlaceholder')}
          />
          {unitIsContainer && subUnitComplete && formData.quantity > 0 && (
            <p className="mt-1 text-xs text-green-600 font-medium flex items-center gap-1">
              <Package size={11} />
              = {formData.quantity * (formData.pieces_per_packet ?? 0)} {formData.sub_unit} total
            </p>
          )}
          {unitIsKeg && formData.keg_volume_l && formData.quantity > 0 && (
            <p className="mt-1 text-xs text-amber-600 font-medium flex items-center gap-1">
              🍺 = {kegTotalCl(formData.quantity, formData.keg_volume_l)} cl au total
            </p>
          )}
        </div>
        <div className="w-36">
          <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
          <select
            className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none"
            value={formData.unit}
            onChange={e => {
              const newUnit = e.target.value;
              if (!CONTAINER_UNIT_IDS.includes(newUnit)) {
                setFormData({ ...formData, unit: newUnit, sub_unit: '', pieces_per_packet: 0 });
              } else {
                setFormData({ ...formData, unit: newUnit });
              }
            }}
            disabled={isEditMode}
          >
            <optgroup label="Standard units">
              {UNITS_T.filter(u => u.id !== KEG_UNIT_ID).map(u => <option key={u.id} value={u.id}>{t(u.tKey)}</option>)}
            </optgroup>
            <optgroup label="Container units">
              {CONTAINER_UNIT_IDS.map(u => <option key={u} value={u}>{u}</option>)}
            </optgroup>
            <optgroup label="Fût / Pression">
              <option value={KEG_UNIT_ID}>🍺 {t('units.keg')}</option>
            </optgroup>
          </select>
        </div>
      </div>

      {/* Sub-unit fields (container) */}
      {showSubUnitFields && (
        <div style={{ background: '#F0FDF4', border: '1.5px solid #86EFAC', borderRadius: 12, padding: '14px 16px' }}>
          <div className="flex items-center gap-2 mb-3">
            <Package size={14} className="text-green-600" />
            <span className="text-sm font-semibold text-green-800">{`What's inside each ${formData.unit || 'container'}?`}</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Sub-unit <span className="text-red-500">*</span></label>
              <select
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.sub_unit || ''}
                onChange={e => setFormData({ ...formData, sub_unit: e.target.value })}
                disabled={isEditMode}
              >
                <option value="">Select…</option>
                {SUB_UNIT_OPTIONS.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
              </select>
              <p className="mt-0.5 text-xs text-gray-500">What's inside (e.g. Bottle)</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Qty per {formData.unit || 'container'} <span className="text-red-500">*</span></label>
              <input
                type="number" min={1}
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.pieces_per_packet || ''}
                onChange={e => setFormData({ ...formData, pieces_per_packet: Number(e.target.value) })}
                placeholder="e.g. 6"
                disabled={isEditMode}
              />
              <p className="mt-0.5 text-xs text-gray-500">E.g. 6 bottles / packet</p>
            </div>
          </div>
          {subUnitComplete && computedSubUnitPrice > 0 && (
            <div className="mt-3 p-2 bg-white rounded-lg border border-green-200 text-xs text-green-800">
              <span className="font-semibold">Price per {formData.sub_unit}:</span>{' '}
              {formatPrice(computedSubUnitPrice, currency)}
              {' '}(= {formatPrice(formData.pricePerUnit, currency)} ÷ {formData.pieces_per_packet})
            </div>
          )}
        </div>
      )}

      {/* ── Liquid serving fields (optional) ─────────────────────────────────── */}
      {showLiquidFields && (
        <div style={{ background: '#EFF6FF', border: '1.5px solid #BFDBFE', borderRadius: 12, padding: '14px 16px' }}>
          <div className="flex items-center gap-2 mb-1">
            <Droplets size={14} className="text-blue-600" />
            <span className="text-sm font-semibold text-blue-800">Liquid serving info</span>
            <span className="text-xs text-blue-400 font-normal">(optional)</span>
          </div>
          <p className="text-xs text-blue-500 mb-3">
            Fill in to see how many serves you can pour from your stock.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Bottle volume (cl)</label>
              <input
                type="number" min={0} step={0.1}
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.bottle_volume_cl ?? ''}
                onChange={e => setFormData({ ...formData, bottle_volume_cl: e.target.value ? Number(e.target.value) : null })}
                placeholder="e.g. 100"
              />
              <p className="mt-0.5 text-xs text-gray-400">1L = 100cl · 1.5L = 150cl · 90cl = 90</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Serve size (cl)</label>
              <input
                type="number" min={0} step={0.1}
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.serve_size_cl ?? ''}
                onChange={e => setFormData({ ...formData, serve_size_cl: e.target.value ? Number(e.target.value) : null })}
                placeholder="e.g. 5"
              />
              <p className="mt-0.5 text-xs text-gray-400">5cl shot · 25cl cocktail</p>
            </div>
          </div>

          {servingInfo && (
            <div className="mt-3 p-3 bg-white rounded-lg border border-blue-200 space-y-1">
              <p className="text-xs font-semibold text-blue-800">📊 Serving estimate</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-lg font-bold text-blue-700">{servingInfo.servesPerBottle.toFixed(1)}</p>
                  <p className="text-xs text-gray-500">serves / bottle</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-blue-700">{servingInfo.totalBottles}</p>
                  <p className="text-xs text-gray-500">bottles total</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-green-700">{Math.floor(servingInfo.totalServes)}</p>
                  <p className="text-xs text-gray-500">total serves</p>
                </div>
              </div>
              <p className="text-xs text-center text-gray-400 pt-1">
                {formData.bottle_volume_cl}cl ÷ {formData.serve_size_cl}cl = {servingInfo.servesPerBottle.toFixed(1)} serves per bottle
                {unitIsContainer && subUnitComplete && ` × ${servingInfo.totalBottles} bottles`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── KEG fields ─────────────────────────────────────────────────────────── */}
      {unitIsKeg && (
        <div style={{ background: '#FFFBEB', border: '1.5px solid #FCD34D', borderRadius: 12, padding: '14px 16px' }}>
          <div className="flex items-center gap-2 mb-1">
            <span style={{ fontSize: 18 }}>🍺</span>
            <span className="text-sm font-semibold text-amber-800">
              {t('addStockCount.kegSectionTitle') || 'Fût pression — vente par verre'}
            </span>
          </div>
          <p className="text-xs text-amber-600 mb-4">
            Le stock est suivi en fûts. Renseignez le volume et les tailles de verre pour calculer le nombre de verres.
          </p>

          {/* Keg volume */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Volume du fût (L) <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2 items-center">
              {[20, 30, 50].map(l => (
                <button key={l} type="button"
                  onClick={() => setFormData(prev => ({ ...prev, keg_volume_l: l }))}
                  style={{
                    padding: '4px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    border: formData.keg_volume_l === l ? '1.5px solid #D97706' : '1.5px solid #E5E7EB',
                    background: formData.keg_volume_l === l ? '#FEF3C7' : '#fff',
                    color: formData.keg_volume_l === l ? '#B45309' : '#6B7280',
                  }}
                >{l}L</button>
              ))}
              <input
                type="number" min={0} step={0.5}
                className="flex-1 px-3 py-1.5 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.keg_volume_l ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, keg_volume_l: e.target.value ? Number(e.target.value) : null }))}
                placeholder="ou saisir (L)"
                disabled={isEditMode}
              />
            </div>
          </div>

          {/* Two serve sizes */}
          <div className="grid grid-cols-2 gap-4 mb-3">
            {/* Serve size 1 */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Verre 1 (cl) <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-1 mb-1 flex-wrap">
                {[25, 33].map(cl => (
                  <button key={cl} type="button"
                    onClick={() => setFormData(prev => ({ ...prev, serve_size_cl_1: cl }))}
                    style={{
                      padding: '3px 9px', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      border: formData.serve_size_cl_1 === cl ? '1.5px solid #D97706' : '1.5px solid #E5E7EB',
                      background: formData.serve_size_cl_1 === cl ? '#FEF3C7' : '#fff',
                      color: formData.serve_size_cl_1 === cl ? '#B45309' : '#6B7280',
                    }}
                  >{cl}cl</button>
                ))}
              </div>
              <input
                type="number" min={0} step={0.5}
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.serve_size_cl_1 ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, serve_size_cl_1: e.target.value ? Number(e.target.value) : null }))}
                placeholder="Ex : 25"
              />
              <p className="mt-0.5 text-xs text-gray-400">Demi (25cl) · Tiers (33cl)</p>
            </div>

            {/* Serve size 2 */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Verre 2 (cl) — optionnel
              </label>
              <div className="flex gap-1 mb-1 flex-wrap">
                {[50, 66].map(cl => (
                  <button key={cl} type="button"
                    onClick={() => setFormData(prev => ({ ...prev, serve_size_cl_2: prev.serve_size_cl_2 === cl ? null : cl }))}
                    style={{
                      padding: '3px 9px', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      border: formData.serve_size_cl_2 === cl ? '1.5px solid #D97706' : '1.5px solid #E5E7EB',
                      background: formData.serve_size_cl_2 === cl ? '#FEF3C7' : '#fff',
                      color: formData.serve_size_cl_2 === cl ? '#B45309' : '#6B7280',
                    }}
                  >{cl}cl</button>
                ))}
              </div>
              <input
                type="number" min={0} step={0.5}
                className="w-full px-3 py-2 rounded-lg border border-[#586159] outline-none text-sm"
                value={formData.serve_size_cl_2 ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, serve_size_cl_2: e.target.value ? Number(e.target.value) : null }))}
                placeholder="Ex : 50"
              />
              <p className="mt-0.5 text-xs text-gray-400">Pinte (50cl) · 2/3 (66cl)</p>
            </div>
          </div>

          {/* Keg serving estimate */}
          {kegHint ? (
            <div style={{ background: '#fff', border: '1px solid #FCD34D', borderRadius: 10, padding: '10px 12px' }}>
              <p className="text-xs font-semibold text-amber-800 mb-2">
                🍺 Estimation par fût ({formData.keg_volume_l}L = {kegHint.clPerKeg}cl)
              </p>
              <div className={`grid grid-cols-${kegHint.spk2 !== null ? '3' : '2'} gap-2 text-center`}>
                <div>
                  <p className="text-base font-bold text-amber-700">{kegHint.totalCl}</p>
                  <p className="text-xs text-gray-500">cl {formData.quantity > 0 ? 'au total' : '/ fût'}</p>
                </div>
                {kegHint.spk1 !== null && (
                  <div>
                    <p className="text-base font-bold text-green-700">{kegHint.spk1.toFixed(0)}</p>
                    <p className="text-xs text-gray-500">verres {formData.serve_size_cl_1}cl/fût</p>
                    {kegHint.totalServes1 !== null && (
                      <p className="text-xs text-green-600 font-semibold">= {kegHint.totalServes1} au total</p>
                    )}
                  </div>
                )}
                {kegHint.spk2 !== null && (
                  <div>
                    <p className="text-base font-bold text-green-700">{kegHint.spk2.toFixed(0)}</p>
                    <p className="text-xs text-gray-500">verres {formData.serve_size_cl_2}cl/fût</p>
                    {kegHint.totalServes2 !== null && (
                      <p className="text-xs text-green-600 font-semibold">= {kegHint.totalServes2} au total</p>
                    )}
                  </div>
                )}
              </div>
              {kegHint.spk1 !== null && (
                <p className="text-xs text-center text-gray-400 mt-2">
                  {formData.keg_volume_l}L × 100 ÷ {formData.serve_size_cl_1}cl = {kegHint.spk1.toFixed(0)} verres/fût
                  {kegHint.spk2 !== null && ` · ÷ ${formData.serve_size_cl_2}cl = ${kegHint.spk2.toFixed(0)} verres/fût`}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-amber-500 italic">
              {!formData.keg_volume_l
                ? 'Renseignez le volume du fût pour voir l\'estimation.'
                : 'Renseignez au moins une taille de verre.'}
            </p>
          )}
        </div>
      )}

      {/* Price / Total */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('addStockCount.pricePerUnitLabel')} / {formData.unit}
          </label>
          <input type="number" className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.pricePerUnit} onChange={e => handlePriceChange(Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.totalValueLabel')}</label>
          <input type="text" className="w-full px-4 py-3 rounded-lg border border-[#586159] bg-gray-50 outline-none" value={formatPrice(formData.totalValue, currency)} readOnly />
        </div>
      </div>

      {/* Barcode */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.productBarcodeLabel')} ({t('addStockCount.optionalLabel')})</label>
        <input type="text" className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.barcode} onChange={e => setFormData({ ...formData, barcode: e.target.value })} placeholder={t('addStockCount.scanOrEnterBarcodePlaceholder')} />
      </div>

      {/* Notifications */}
      <div className="flex items-center justify-between bg-red-50 px-4 py-3 rounded-lg border border-[#586159]">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-gray-600" />
          <span className="text-sm text-gray-700">{t('addStockCount.notificationsDescription')}</span>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input type="checkbox" className="sr-only peer" checked={formData.notificationsEnabled} onChange={e => setFormData({ ...formData, notificationsEnabled: e.target.checked })} />
          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600" />
        </label>
      </div>

      {/* Par level / minimum */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.parLevelLabel')}</label>
          <input type="number" className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.parLevel || ''} onChange={e => setFormData({ ...formData, parLevel: Number(e.target.value) })} placeholder={t('addStockCount.enterParLevelPlaceholder')} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.minimumLevelLabel')}</label>
          <input type="number" className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.minimumLevel || ''} onChange={e => setFormData({ ...formData, minimumLevel: Number(e.target.value) })} placeholder={t('addStockCount.enterMinimumLevelPlaceholder')} />
        </div>
      </div>

      {/* Expiry date */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{t('addStockCount.expiryDateLabel')}</label>
        <input type="date" className="w-full px-4 py-3 rounded-lg border border-[#586159] outline-none" value={formData.expiryDate} onChange={e => setFormData({ ...formData, expiryDate: e.target.value })} />
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div style={{ position: 'relative', minHeight: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderBottom: '1px solid #E5E7EB', background: '#fff', position: 'sticky', top: 0, zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#F4F6F8', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={handleCancel}>
              <X size={15} color="#374151" />
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>
              {isEditMode ? (t('addStockCount.editTitle') || 'Edit Item') : (t('addStockCount.addTitle') || 'Add Stock')}
            </span>
          </div>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280' }}><Camera size={20} /></button>
        </div>
        {formFields}
        <div style={{ position: 'sticky', bottom: 0, background: '#fff', borderTop: '1px solid #E5E7EB', padding: '12px 16px', display: 'flex', gap: 12 }}>
          <button onClick={handleCancel} style={{ flex: 1, height: 48, borderRadius: 12, border: '1px solid #E5E7EB', background: '#fff', fontWeight: 600, fontSize: 14, color: '#374151', cursor: 'pointer' }}>
            {t('addStockCount.cancelButton')}
          </button>
          <button onClick={handleSave} disabled={loading || !formData.productName || !formData.storageArea}
            style={{ flex: 2, height: 48, borderRadius: 12, border: 'none', background: loading || !formData.productName || !formData.storageArea ? '#D1D5DB' : '#16a34a', color: '#fff', fontWeight: 700, fontSize: 14, cursor: loading || !formData.productName || !formData.storageArea ? 'not-allowed' : 'pointer' }}>
            {loading ? t('addStockCount.saving') : t('addStockCount.saveButton')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#586159]">
        <button onClick={handleCancel} className="text-gray-900"><X className="w-6 h-6" /></button>
        <span className="text-sm font-semibold text-gray-700">{isEditMode ? (t('addStockCount.editTitle') || 'Edit Item') : ''}</span>
        <button className="text-gray-600"><Camera className="w-6 h-6" /></button>
      </header>
      {formFields}
      <div className="fixed bottom-0 left-0 right-0 bg-white shadow-lg p-4 flex gap-4">
        <button onClick={handleCancel} className="w-full py-3 rounded-lg font-medium text-gray-700 hover:bg-gray-100 border">{t('addStockCount.cancelButton')}</button>
        <button onClick={handleSave} disabled={loading || !formData.productName || !formData.storageArea} className="w-full py-3 rounded-lg bg-green-600 font-medium text-white hover:bg-green-700 disabled:bg-gray-400">
          {loading ? t('addStockCount.saving') : t('addStockCount.saveButton')}
        </button>
      </div>
    </div>
  );
}