import { useState, useEffect, useCallback } from 'react';
import { X, Camera, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { supabase } from '../../../lib/supabase';
import { UnitService } from '../../../lib/services/units';
import UnitSelector from '../../../components/UnitSelector';
import { useTranslation } from 'react-i18next';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../../hooks/useSelectedCurrency';
import { formatPrice } from '../../../utils/currency';
import { KEG_UNIT_ID } from '../../../lib/utils/constants';
import {
  isKeg, getKegUnitOptions, kegWorkingToStored, kegPricePerWorkingUnit,
  roundFloat as kegRoundFloat, KegUnitOption,
} from '../../../lib/utils/kegUtils';

// ── Use the canonical list defined in WasteLogging so there's ONE source ──────
export const WASTE_REASONS = [
  { id: 'expired',        label: 'Périmé',        icon: '🗓️' },
  { id: 'spoilage',       label: 'Détérioration',  icon: '🦠' },
  { id: 'overproduction', label: 'Surproduction',  icon: '🍽️' },
  { id: 'breakage',       label: 'Casse',          icon: '💥' },
  { id: 'other',          label: 'Autre',          icon: '📝' },
] as const;

export type WasteReasonId = typeof WASTE_REASONS[number]['id'];

// ── Unit conversion helpers (mirrors InventoryItemCard logic) ─────────────────

const TO_BASE: Record<string, number> = {
  'Milligram (mg)': 0.001, 'Gram (g)': 1, 'Kilogram (Kg)': 1000,
  'Milliliter (ml)': 1, 'Centiliter (cl)': 10, 'Liter (L)': 1000,
  'Fluid Ounce (fl oz)': 29.5735,
  'Piece': 1, 'Bottle': 1, 'Can': 1,
  'Case': 1, 'Carton': 1, 'Bag': 1, 'Packet': 1, 'Dozen': 1,
};

const UNIT_FAMILIES: string[][] = [
  ['Milligram (mg)', 'Gram (g)', 'Kilogram (Kg)'],
  ['Milliliter (ml)', 'Centiliter (cl)', 'Liter (L)', 'Fluid Ounce (fl oz)'],
  ['Piece'], ['Bottle'], ['Can'],
  ['Case', 'Carton', 'Bag', 'Packet', 'Dozen'],
];

const CONTAINER_UNIT_IDS = ['Case', 'Carton', 'Bag', 'Packet', 'Dozen'];
const BOTTLE_UNIT_IDS    = ['Bottle', 'Can'];

function roundFloat(v: number): number {
  return parseFloat(v.toPrecision(10));
}

function convertStandardUnit(value: number, from: string, to: string): number {
  if (from === to || !Number.isFinite(value)) return value;
  const f = TO_BASE[from]; const t = TO_BASE[to];
  if (!f || !t) return value;
  return (value * f) / t;
}

function convertContainer(value: number, from: string, to: string, containerUnit: string, subUnit: string, piecesPerPacket: number): number {
  if (from === to || !Number.isFinite(value) || piecesPerPacket <= 0) return value;
  if (from === containerUnit && to === subUnit) return value * piecesPerPacket;
  if (from === subUnit && to === containerUnit) return value / piecesPerPacket;
  return value;
}

function convertWithServe(
  value: number, from: string, to: string,
  serveLabel: string, storedUnit: string, subUnit: string,
  piecesPerPacket: number, bottleVolumeCl: number, serveSizeCl: number,
): number {
  if (from === to || !Number.isFinite(value)) return value;
  if (bottleVolumeCl <= 0 || serveSizeCl <= 0) return value;
  const servesPerBottle = bottleVolumeCl / serveSizeCl;
  const isContainer = storedUnit !== subUnit && piecesPerPacket > 1;
  const servesPerStoredUnit = isContainer ? servesPerBottle * piecesPerPacket : servesPerBottle;
  if (from === serveLabel && to === storedUnit) return value / servesPerStoredUnit;
  if (from === storedUnit && to === serveLabel) return value * servesPerStoredUnit;
  if (isContainer) {
    if (from === serveLabel && to === subUnit) return value / servesPerBottle;
    if (from === subUnit    && to === serveLabel) return value * servesPerBottle;
  }
  return value;
}

/** Build the list of selectable units for a product — same logic as InventoryItemCard */
function getCompatibleUnits(
  storedUnit: string,
  subUnit: string,
  piecesPerPacket: number,
  bottleVolumeCl: number | null,
  serveSizeCl: number | null,
): { units: string[]; serveLabel: string } {
  const hasServing  = !!(bottleVolumeCl && serveSizeCl && bottleVolumeCl > 0 && serveSizeCl > 0);
  const isContainer = !!(subUnit && CONTAINER_UNIT_IDS.includes(storedUnit) && piecesPerPacket > 1);
  const isBottle    = BOTTLE_UNIT_IDS.includes(storedUnit) || BOTTLE_UNIT_IDS.includes(subUnit);
  const serveLabel  = hasServing ? `Serve (${serveSizeCl}cl)` : '';

  let baseUnits: string[];
  if (isContainer) {
    baseUnits = [storedUnit, subUnit];
  } else {
    const family = UNIT_FAMILIES.find(f => f.includes(storedUnit));
    baseUnits = family ?? [storedUnit];
  }

  const units = hasServing ? [...baseUnits, serveLabel] : baseUnits;
  return { units, serveLabel };
}

/** Convert a quantity expressed in `workingUnit` back to `storedUnit` */
function toStoredUnit(
  value: number,
  workingUnit: string,
  storedUnit: string,
  subUnit: string,
  piecesPerPacket: number,
  bottleVolumeCl: number | null,
  serveSizeCl: number | null,
  serveLabel: string,
): number {
  if (workingUnit === storedUnit) return value;
  const isContainer = !!(subUnit && CONTAINER_UNIT_IDS.includes(storedUnit) && piecesPerPacket > 1);
  const hasServing  = !!(bottleVolumeCl && serveSizeCl && bottleVolumeCl > 0 && serveSizeCl > 0);

  if (hasServing && (workingUnit === serveLabel || workingUnit === subUnit || workingUnit === storedUnit)) {
    return convertWithServe(value, workingUnit, storedUnit, serveLabel, storedUnit, subUnit, piecesPerPacket, bottleVolumeCl!, serveSizeCl!);
  }
  if (isContainer) {
    return convertContainer(value, workingUnit, storedUnit, storedUnit, subUnit, piecesPerPacket);
  }
  return convertStandardUnit(value, workingUnit, storedUnit);
}

// ─────────────────────────────────────────────────────────────────────────────

interface WasteFormData {
  productName:      string;
  wasteReason:      WasteReasonId;
  dateOfWaste:      string;
  // quantity the user enters — expressed in `workingUnit`
  quantityWorking:  number;
  // quantity that will be stored / deducted — in `storedUnit`
  quantityStored:   number;
  workingUnit:      string;
  storedUnit:       string;
  // product metadata
  pricePerUnit:     number;  // price per storedUnit
  totalValue:       number;
  category?:        string;
  inventoryItemId?: string;
  imageUrl?:        string;
  comment?:         string;
  // sub-unit / serving metadata from inventory
  subUnit:          string;
  piecesPerPacket:  number;
  bottleVolumeCl:   number | null;
  serveSizeCl:      number | null;
  // ── keg fields ────────────────────────────────────────────────────────────
  kegVolumeL:       number | null;
  serveSizeCl1:     number | null;
  serveSizeCl2:     number | null;
  kegOptions:       KegUnitOption[];
}

interface InventoryItem {
  id:                string;
  name:              string;
  quantity:          number;
  unit:              string;
  value:             number;
  category:          string;
  image?:            string;
  image_url?:        string;
  sub_unit?:         string;
  pieces_per_packet?: number;
  bottle_volume_cl?: number | null;
  serve_size_cl?:    number | null;
  // keg
  keg_volume_l?:     number | null;
  serve_size_cl_1?:  number | null;
  serve_size_cl_2?:  number | null;
}

interface AddWasteProps {
  embedded?: boolean;
  onClose?:  () => void;
  onSaved?:  () => void;
}

export default function AddWaste({ embedded = false, onClose, onSaved }: AddWasteProps) {
  const { t }              = useTranslation();
  const navigate           = useNavigate();
  const { activeBusiness } = useBusiness();
  const { currency }       = useSelectedCurrency();

  const [loading,        setLoading]        = useState(false);
  const [searchTerm,     setSearchTerm]     = useState('');
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [showItemSearch, setShowItemSearch] = useState(false);
  const [searchLoading,  setSearchLoading]  = useState(false);
  const [error,          setError]          = useState<string | null>(null);

  const [formData, setFormData] = useState<WasteFormData>({
    productName:     '',
    wasteReason:     'expired',
    dateOfWaste:     format(new Date(), 'yyyy-MM-dd'),
    quantityWorking: 0,
    quantityStored:  0,
    workingUnit:     'kg',
    storedUnit:      'kg',
    pricePerUnit:    0,
    totalValue:      0,
    comment:         '',
    category:        '',
    imageUrl:        '',
    subUnit:         '',
    piecesPerPacket: 0,
    bottleVolumeCl:  null,
    serveSizeCl:     null,
    // keg
    kegVolumeL:      null,
    serveSizeCl1:    null,
    serveSizeCl2:    null,
    kegOptions:      [],
  });

  // ── Derived: is this a keg product? ──────────────────────────────────────
  const itemIsKeg = isKeg(formData.storedUnit);

  // ── Derived: compatible unit list for selected product ────────────────────
  // For keg: use kegOptions. For everything else: use original getCompatibleUnits.
  const { units: stdCompatibleUnits, serveLabel } = getCompatibleUnits(
    formData.storedUnit,
    formData.subUnit,
    formData.piecesPerPacket,
    formData.bottleVolumeCl,
    formData.serveSizeCl,
  );

  // Keg unit options as string ids (for pill display)
  const kegUnitIds  = formData.kegOptions.map(o => o.id);
  const compatibleUnits = itemIsKeg ? kegUnitIds : stdCompatibleUnits;

  // ── Read preselect from WasteLogging search ───────────────────────────────
  useEffect(() => {
    const raw = sessionStorage.getItem('addWaste_preselect');
    if (!raw) return;
    try {
      const product = JSON.parse(raw);
      sessionStorage.removeItem('addWaste_preselect');
      applyInventoryItem({
        id:               product.id,
        name:             product.name,
        quantity:         0,
        unit:             product.unit ?? 'kg',
        value:            product.value ?? 0,
        category:         product.category ?? '',
        image_url:        product.image_url ?? '',
        sub_unit:         product.sub_unit ?? '',
        pieces_per_packet: product.pieces_per_packet ?? 0,
        bottle_volume_cl: product.bottle_volume_cl ?? null,
        serve_size_cl:    product.serve_size_cl ?? null,
        keg_volume_l:     product.keg_volume_l    ?? null,
        serve_size_cl_1:  product.serve_size_cl_1 ?? null,
        serve_size_cl_2:  product.serve_size_cl_2 ?? null,
      });
    } catch { /* ignore */ }
  }, []);

  const handleClose = () => {
    if (embedded && onClose) onClose();
    else navigate(-1);
  };

  useEffect(() => {
    UnitService.getCommonUnits().catch(() => setError(t('addWaste.errors.loadUnitsFailed')));
  }, [t]);

  // ── Product search — now also fetches keg columns ─────────────────────────
  useEffect(() => {
    if (!searchTerm || !activeBusiness) { setInventoryItems([]); return; }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const { data, error: e } = await supabase
          .from('inventory_items')
          .select('id, name, quantity, unit, value, category, image, image_url, sub_unit, pieces_per_packet, bottle_volume_cl, serve_size_cl, keg_volume_l, serve_size_cl_1, serve_size_cl_2')
          .eq('business_id', activeBusiness.id)
          .ilike('name', `%${searchTerm}%`)
          .limit(10);
        if (e) throw e;
        setInventoryItems(data || []);
      } catch {
        setInventoryItems([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, activeBusiness]);

  // ── Apply selected inventory item ─────────────────────────────────────────
  const applyInventoryItem = (item: InventoryItem) => {
    const storedUnit      = item.unit || 'kg';
    const subUnit         = item.sub_unit || '';
    const piecesPerPacket = Number(item.pieces_per_packet) || 0;
    const bottleVolumeCl  = item.bottle_volume_cl ?? null;
    const serveSizeCl     = item.serve_size_cl    ?? null;
    const kegVolumeL      = item.keg_volume_l     ?? null;
    const serveSizeCl1    = item.serve_size_cl_1  ?? null;
    const serveSizeCl2    = item.serve_size_cl_2  ?? null;

    const itemKeg    = isKeg(storedUnit);
    const kegOpts    = itemKeg ? getKegUnitOptions(item) : [];

    // Default working unit:
    // - keg: first keg option (the Fût itself)
    // - container: prefer subUnit (e.g. Bottle)
    // - otherwise: storedUnit
    const defaultWorkingUnit = itemKeg
      ? (kegOpts[0]?.id ?? storedUnit)
      : subUnit && CONTAINER_UNIT_IDS.includes(storedUnit) && piecesPerPacket > 1
        ? subUnit
        : storedUnit;

    setFormData(prev => ({
      ...prev,
      productName:     item.name,
      storedUnit,
      workingUnit:     defaultWorkingUnit,
      pricePerUnit:    item.value || 0,
      category:        item.category || '',
      inventoryItemId: item.id,
      imageUrl:        item.image_url || item.image || '',
      quantityWorking: 0,
      quantityStored:  0,
      totalValue:      0,
      subUnit,
      piecesPerPacket,
      bottleVolumeCl,
      serveSizeCl,
      kegVolumeL,
      serveSizeCl1,
      serveSizeCl2,
      kegOptions:      kegOpts,
    }));
    setShowItemSearch(false);
    setSearchTerm('');
    setError(null);
  };

  const selectInventoryItem = (item: InventoryItem) => applyInventoryItem(item);

  // ── Unit switching ────────────────────────────────────────────────────────
  const handleWorkingUnitChange = (newUnit: string) => {
    setFormData(prev => ({
      ...prev,
      workingUnit:     newUnit,
      quantityWorking: 0,
      quantityStored:  0,
      totalValue:      0,
    }));
    setError(null);
  };

  // ── Quantity change ───────────────────────────────────────────────────────
  const handleQuantityChange = (value: number) => {
    if (value < 0 || isNaN(value)) {
      setError(t('addWaste.errors.negativeQuantity'));
      setFormData(prev => ({ ...prev, quantityWorking: 0, quantityStored: 0, totalValue: 0 }));
      return;
    }

    let stored: number;
    if (itemIsKeg) {
      // Use kegUtils to convert working unit (Fût or Verre Xcl) → stored kegs
      stored = kegRoundFloat(kegWorkingToStored(
        value,
        formData.workingUnit,
        formData.kegVolumeL ?? 0,
        formData.kegOptions,
      ));
    } else {
      stored = roundFloat(toStoredUnit(
        value,
        formData.workingUnit,
        formData.storedUnit,
        formData.subUnit,
        formData.piecesPerPacket,
        formData.bottleVolumeCl,
        formData.serveSizeCl,
        serveLabel,
      ));
    }

    setFormData(prev => ({
      ...prev,
      quantityWorking: value,
      quantityStored:  stored,
      totalValue:      stored * prev.pricePerUnit,
    }));
    setError(null);
  };

  // ── Helper: price per working unit ────────────────────────────────────────
  const pricePerWorkingUnit = (() => {
    if (itemIsKeg) {
      return kegPricePerWorkingUnit(
        formData.pricePerUnit,
        formData.workingUnit,
        formData.kegVolumeL ?? 0,
        formData.kegOptions,
      );
    }
    if (formData.workingUnit === formData.storedUnit) return formData.pricePerUnit;
    const oneWorkingInStored = roundFloat(toStoredUnit(
      1,
      formData.workingUnit,
      formData.storedUnit,
      formData.subUnit,
      formData.piecesPerPacket,
      formData.bottleVolumeCl,
      formData.serveSizeCl,
      serveLabel,
    ));
    return formData.pricePerUnit * oneWorkingInStored;
  })();

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!formData.inventoryItemId) return setError(t('addWaste.errors.selectProduct'));
    if ((formData.quantityStored || 0) <= 0) return setError(t('addWaste.errors.enterQuantity'));
    if (!activeBusiness) return setError(t('addWaste.errors.businessDataNotFound'));

    setLoading(true);
    setError(null);

    try {
      // 1. Fetch current stock
      const { data: inv, error: fetchErr } = await supabase
        .from('inventory_items')
        .select('quantity')
        .eq('id', formData.inventoryItemId)
        .single();
      if (fetchErr) throw fetchErr;

      // 2. Insert waste log — always store in storedUnit
      const { error: wasteErr } = await supabase.from('waste_logs').insert({
        business_id: activeBusiness.id,
        item_id:     formData.inventoryItemId,
        quantity:    formData.quantityStored,   // stored unit quantity
        value:       formData.totalValue,
        type:        formData.wasteReason,
        date:        formData.dateOfWaste,
      });

      if (wasteErr) {
        console.error('waste_logs insert error:', wasteErr);
        throw new Error(wasteErr.message || wasteErr.code || 'insert failed');
      }

      // 3. Deduct from inventory (in stored unit)
      if (inv) {
        const newQty = Math.max(0, roundFloat((inv.quantity || 0) - formData.quantityStored));
        const { error: updErr } = await supabase
          .from('inventory_items')
          .update({ quantity: newQty })
          .eq('id', formData.inventoryItemId);
        if (updErr) console.error('inventory update error:', updErr);
      }

      if (embedded && onSaved) onSaved();
      else navigate(-1);

    } catch (err: any) {
      setError(err?.message || t('addWaste.errors.saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  const isDisabled =
    loading ||
    !formData.inventoryItemId ||
    (formData.quantityStored || 0) <= 0;

  const rootClass   = embedded ? 'flex flex-col h-full bg-white overflow-hidden' : 'min-h-screen bg-white flex flex-col';
  const footerClass = embedded
    ? 'shrink-0 bg-white border-t border-gray-100 shadow-[0px_-4px_8px_0px_#A8A8A826] p-4 flex gap-4'
    : 'fixed bottom-0 left-0 right-0 bg-white shadow-[0px_-4px_8px_0px_#A8A8A826] p-4 flex gap-4';

  // Show conversion hint below quantity input
  const conversionHint = (() => {
    if (!formData.inventoryItemId || formData.quantityWorking <= 0) return null;
    if (formData.workingUnit === formData.storedUnit) return null;
    return `= ${formData.quantityStored.toPrecision(4).replace(/\.?0+$/, '')} ${formData.storedUnit}`;
  })();

  // ── Keg: working unit label for display ───────────────────────────────────
  const workingUnitLabel = itemIsKeg
    ? (formData.kegOptions.find(o => o.id === formData.workingUnit)?.label ?? formData.workingUnit)
    : formData.workingUnit;

  return (
    <div className={rootClass}>
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center justify-between border-b border-[#586159] shrink-0">
        <button onClick={handleClose} className="text-gray-900"><X className="w-6 h-6" /></button>
        <button className="text-gray-600"><Camera className="w-6 h-6" /></button>
      </header>

      <div className={`flex-1 overflow-y-auto p-4 space-y-6 ${embedded ? '' : 'pb-32'}`}>

        {/* Image */}
        {formData.imageUrl ? (
          <div className="aspect-video rounded-lg overflow-hidden border border-[#586159]">
            <img src={formData.imageUrl} alt={formData.productName} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center border border-dashed border-[#586159]">
            <div className="text-center text-gray-500">
              <div className="mb-2">{t('addWaste.uploadImage')}</div>
              <button className="text-green-600 font-medium">{t('addWaste.browse')}</button>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 text-red-600 bg-red-50 border border-red-200 rounded-lg text-sm">{error}</div>
        )}

        {/* Product name */}
        <div className="relative">
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addWaste.productName')}</label>
          <div className="relative">
            <input
              type="text" readOnly
              className="w-full px-4 py-3 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent cursor-pointer"
              value={formData.productName}
              onClick={() => setShowItemSearch(true)}
              placeholder={t('addWaste.searchPlaceholder')}
            />
            <Search className="absolute right-3 top-3 w-5 h-5 text-gray-400" />
          </div>

          {showItemSearch && (
            <div className="absolute z-20 top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1">
              <div className="p-2">
                <input
                  autoFocus type="text"
                  className="w-full px-4 py-2 rounded-md border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder={t('addWaste.searchPlaceholder')}
                />
              </div>
              <div className="max-h-60 overflow-y-auto">
                {searchLoading ? (
                  <div className="p-4 text-center text-gray-500 text-sm">{t('addWaste.loading')}</div>
                ) : inventoryItems.length > 0 ? (
                  inventoryItems.map(item => (
                    <button key={item.id} onClick={() => selectInventoryItem(item)}
                      className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b border-gray-50 last:border-0">
                      <div className="font-medium text-sm flex items-center gap-1">
                        {isKeg(item.unit) && <span>🍺</span>}
                        {item.name}
                        {isKeg(item.unit) && <span className="text-xs text-amber-600 font-semibold">Fût</span>}
                      </div>
                      <div className="text-xs text-gray-500">
                        {t('addWaste.available', { quantity: item.quantity, unit: item.unit })}
                        {item.sub_unit && item.pieces_per_packet && (
                          <span className="ml-1 text-blue-500">
                            · {item.pieces_per_packet} {item.sub_unit}/{item.unit}
                          </span>
                        )}
                        {item.bottle_volume_cl && item.serve_size_cl && (
                          <span className="ml-1 text-orange-500">
                            · {item.bottle_volume_cl}cl / {item.serve_size_cl}cl serve
                          </span>
                        )}
                        {isKeg(item.unit) && item.keg_volume_l && (
                          <span className="ml-1 text-amber-500">
                            · {item.keg_volume_l}L
                            {item.serve_size_cl_1 && ` · ${item.serve_size_cl_1}cl`}
                            {item.serve_size_cl_2 && `/${item.serve_size_cl_2}cl`}
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                ) : searchTerm ? (
                  <div className="p-4 text-center text-gray-500 text-sm">{t('addWaste.noProductsFound')}</div>
                ) : (
                  <div className="p-4 text-center text-gray-500 text-sm">{t('addWaste.typeToSearch')}</div>
                )}
              </div>
              <div className="p-2 border-t border-gray-100">
                <button onClick={() => { setShowItemSearch(false); setSearchTerm(''); }}
                  className="w-full py-2 text-sm text-gray-500 hover:text-gray-700">
                  {t('addWaste.cancel')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Waste reason */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">{t('addWaste.wasteReason')}</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {WASTE_REASONS.map(reason => {
              const isActive = formData.wasteReason === reason.id;
              return (
                <button
                  key={reason.id} type="button"
                  onClick={() => setFormData(prev => ({ ...prev, wasteReason: reason.id }))}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 13px', borderRadius: 20, cursor: 'pointer',
                    border: isActive ? '1.5px solid #16a34a' : '1.5px solid #E5E7EB',
                    background: isActive ? '#DCFCE7' : '#fff',
                    color: isActive ? '#16a34a' : '#374151',
                    fontSize: 13, fontWeight: isActive ? 600 : 400,
                    transition: 'all 0.15s',
                  }}
                >
                  <span>{reason.icon}</span>
                  <span>{t(`wasteReasons.${reason.id}`, { defaultValue: reason.label })}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addWaste.dateOfWaste')}</label>
          <input
            type="date"
            className="w-full px-4 py-3 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            value={formData.dateOfWaste}
            onChange={e => setFormData(prev => ({ ...prev, dateOfWaste: e.target.value }))}
          />
        </div>

        {/* Quantity + Unit selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('addWaste.productQuantity')}
          </label>

          {/* Unit selector — pill buttons, same style as InventoryItemCard */}
          {formData.inventoryItemId && compatibleUnits.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {compatibleUnits.map(uid => {
                const isActive = formData.workingUnit === uid;
                // For keg: detect serve from kegOptions; for others: detect from serveLabel
                const kegOpt   = itemIsKeg ? formData.kegOptions.find(o => o.id === uid) : null;
                const isServe  = itemIsKeg ? (kegOpt?.isServe ?? false) : uid === serveLabel;
                const label    = itemIsKeg ? (kegOpt?.label ?? uid) : uid;
                return (
                  <button
                    key={uid} type="button"
                    onClick={() => handleWorkingUnitChange(uid)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      padding: '5px 12px', borderRadius: 20, cursor: 'pointer',
                      border: isActive
                        ? `1.5px solid ${isServe ? '#D97706' : '#16a34a'}`
                        : '1.5px solid #E5E7EB',
                      background: isActive
                        ? (isServe ? '#FFFBEB' : '#DCFCE7')
                        : '#fff',
                      color: isActive
                        ? (isServe ? '#D97706' : '#16a34a')
                        : '#374151',
                      fontSize: 12, fontWeight: isActive ? 700 : 400,
                      transition: 'all 0.15s',
                    }}
                  >
                    {isServe ? `🍺 ${label}` : label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex gap-4 items-start">
            <div className="flex-1">
              <input
                type="number" min="0"
                className="w-full px-4 py-3 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent"
                value={formData.quantityWorking === 0 ? '' : formData.quantityWorking}
                onChange={e => handleQuantityChange(Number(e.target.value))}
                placeholder={t('addWaste.enterQuantity')}
              />
              {/* Conversion hint */}
              {conversionHint && (
                <p className="mt-1 text-xs text-blue-600 font-medium flex items-center gap-1">
                  <span>📦</span> {conversionHint} {t('addWaste.willBeDeducted') || 'will be deducted from stock'}
                </p>
              )}
            </div>

            {/* Show unit selector only when product has NO sub-unit options (simple unit) */}
            {formData.inventoryItemId && compatibleUnits.length <= 1 && (
              <div className="w-32">
                <UnitSelector
                  value={formData.workingUnit}
                  onChange={unit => {
                    setFormData(prev => ({ ...prev, workingUnit: unit, storedUnit: unit }));
                  }}
                />
              </div>
            )}

            {/* When no product selected yet, show plain unit selector */}
            {!formData.inventoryItemId && (
              <div className="w-32">
                <UnitSelector
                  value={formData.workingUnit}
                  onChange={unit => setFormData(prev => ({ ...prev, workingUnit: unit }))}
                />
              </div>
            )}
          </div>
        </div>

        {/* Price / Total */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('addWaste.pricePerUnit')} / {workingUnitLabel}
            </label>
            <input type="text" readOnly
              className="w-full px-4 py-3 rounded-lg border border-[#586159] bg-gray-50"
              value={formatPrice(pricePerWorkingUnit, currency)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('addWaste.totalValue')}</label>
            <input type="text" readOnly
              className="w-full px-4 py-3 rounded-lg border border-[#586159] bg-gray-50"
              value={formatPrice(formData.totalValue, currency)} />
          </div>
        </div>

        {/* Category */}
        {formData.category && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('addWaste.category')}</label>
            <input type="text" readOnly
              className="w-full px-4 py-3 rounded-lg border border-[#586159] bg-gray-50"
              value={formData.category} />
          </div>
        )}

        {/* Comment */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">{t('addWaste.comment')}</label>
          <textarea rows={3}
            className="w-full px-4 py-3 rounded-lg border border-[#586159] focus:ring-2 focus:ring-green-500 focus:border-transparent"
            value={formData.comment || ''}
            onChange={e => setFormData(prev => ({ ...prev, comment: e.target.value }))}
            placeholder={t('addWaste.commentPlaceholder')}
          />
        </div>
      </div>

      {/* Footer */}
      <div className={footerClass}>
        <button onClick={handleClose}
          className="w-[164px] py-3 rounded-lg font-medium text-gray-700 border border-gray-200 hover:bg-gray-50">
          {t('addWaste.cancel')}
        </button>
        <button onClick={handleSave} disabled={isDisabled}
          className="flex-1 py-3 rounded-lg bg-green-600 font-medium text-white hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed">
          {loading ? t('addWaste.saving') : t('addWaste.save')}
        </button>
      </div>
    </div>
  );
}