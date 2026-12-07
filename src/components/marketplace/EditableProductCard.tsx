import React from 'react';
import { Edit, Package, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UNITS_T } from '../../lib/utils/constants';

// Original product shape (used in catalog/marketplace context)
interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: string;
  image: string | null;
  barcode: string | null;
  status: 'available' | 'unavailable';
}

// Order guide product shape (used in supplier chat order guide)
interface OrderGuideProduct {
  id: string | number;
  name: string;
  supplier: string;
  price: number;
  unit: string;
  image: string;
  category: string;
  isCustomized?: boolean;
  customPrice?: number | null;
  isVisible?: boolean;
}

interface EditableProductCardProps {
  product: CatalogProduct | OrderGuideProduct;
  onEdit: () => void;
  // Catalog mode props
  onToggleAvailability?: () => void;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (isSelected: boolean) => void;
  currency?: string;
  // Order guide mode props
  onToggleVisible?: () => void;
}

function isCatalogProduct(p: CatalogProduct | OrderGuideProduct): p is CatalogProduct {
  return 'status' in p;
}

const EditableProductCard: React.FC<EditableProductCardProps> = ({
  product,
  onEdit,
  onToggleAvailability,
  isSelectMode = false,
  isSelected = false,
  onSelectionChange,
  currency = '$',
  onToggleVisible,
}) => {
  const { t } = useTranslation();

  // Translate any unit id → current language label.
  // Looks up the tKey from UNITS_T; falls back to the raw unit string if not found.
  const translateUnit = (unit: string): string => {
    const found = UNITS_T.find(u => u.id === unit);
    return found ? t(found.tKey, unit) : unit;
  };

  const isOrderGuide = !isCatalogProduct(product);
  const isHidden = isOrderGuide && (product as OrderGuideProduct).isVisible === false;
  const isCustomized = isOrderGuide && (product as OrderGuideProduct).isCustomized;

  // ── ORDER GUIDE CARD ─────────────────────────────────────────────────────
  if (isOrderGuide) {
    const p = product as OrderGuideProduct;
    return (
      <div className={`flex items-center gap-3 p-4 rounded-2xl border transition-all ${
        isHidden
          ? 'bg-gray-50 border-gray-100 opacity-60'
          : 'bg-white border-gray-100 shadow-sm'
      }`}>

        {/* Image */}
        <div className="w-16 h-16 rounded-xl bg-gray-100 flex-shrink-0 overflow-hidden">
          {p.image
            ? <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
            : (
              <div className="w-full h-full flex items-center justify-center text-gray-300">
                <Package className="w-6 h-6" />
              </div>
            )
          }
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-xs font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded-lg">
              DH {p.price.toFixed(2)}/{translateUnit(p.unit)}
            </span>
            {isCustomized && (
              <span className="text-[10px] font-semibold text-green-600 bg-green-50 px-1.5 py-0.5 rounded-md">
                Custom
              </span>
            )}
            {isHidden && (
              <span className="text-[10px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-md">
                Hidden
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {onToggleVisible && (
            <button
              onClick={onToggleVisible}
              className={`w-9 h-9 flex items-center justify-center rounded-xl transition-colors ${
                isHidden
                  ? 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={onEdit}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-green-50 text-green-600 hover:bg-green-100 transition-colors"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── CATALOG CARD (original) ───────────────────────────────────────────────
  const p = product as CatalogProduct;
  return (
    <div
      className={`relative flex items-center p-4 bg-white border rounded-[20px] transition-all shadow-sm ${
        isSelectMode && isSelected ? 'border-[#056d33] bg-green-50/30' : 'border-gray-100'
      } ${isSelectMode ? 'cursor-pointer' : ''}`}
      onClick={() => isSelectMode && onSelectionChange?.(!isSelected)}
    >
      {isSelectMode && (
        <div className="absolute left-4 z-10">
          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
            isSelected ? 'bg-[#056d33] border-[#056d33]' : 'bg-white border-gray-300'
          }`}>
            {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
          </div>
        </div>
      )}

      <div className={`flex-shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gray-50 overflow-hidden flex items-center justify-center transition-all ${
        isSelectMode ? 'ml-10' : ''
      }`}>
        {p.image
          ? <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
          : <Package className="w-10 h-10 text-gray-300" />
        }
      </div>

      <div className="flex-1 ml-4 sm:ml-5">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-gray-900 text-base sm:text-lg line-clamp-1">{p.name}</h3>
              {p.barcode && <span className="text-sm text-gray-400 font-medium">{p.barcode}</span>}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 mt-1 line-clamp-1">
              {p.description || 'No description provided'}
            </p>
            <p className="text-xs text-gray-400 mt-1 font-medium uppercase">ID: {p.id.slice(0, 8)}</p>
          </div>

          {!isSelectMode && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Edit className="w-6 h-6 text-gray-800" />
            </button>
          )}
        </div>

        <div className="flex justify-between items-end mt-2">
          <div className="bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
            <p className="text-sm sm:text-base font-bold text-gray-900">
              {currency}{p.price.toFixed(2)}{' '}
              <span className="text-gray-400 font-normal text-xs italic">/ {translateUnit(p.unit)}</span>
            </p>
          </div>

          {!isSelectMode && onToggleAvailability && (
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onToggleAvailability(); }}
                  className={`w-12 h-6 sm:w-14 sm:h-7 rounded-full transition-colors relative flex items-center ${
                    p.status === 'available' ? 'bg-[#056d33]' : 'bg-gray-300'
                  }`}
                >
                  <div className={`absolute w-4.5 h-4.5 sm:w-5 sm:h-5 bg-white rounded-full transition-transform shadow-sm ${
                    p.status === 'available' ? 'translate-x-6.5 sm:translate-x-8' : 'translate-x-1'
                  }`} />
                </button>
              </div>
              <span className="text-[10px] sm:text-xs text-gray-400 font-medium">
                {p.status === 'available' ? 'Available' : 'Unavailable'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EditableProductCard;