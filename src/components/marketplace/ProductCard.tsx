import React, { useState } from 'react';
import { Heart, Minus, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Product, ProductService } from '../../lib/services/products';
import { useBusiness } from '../../lib/context/BusinessContext';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import { UNITS_T } from '../../lib/utils/constants';

interface ProductCardProps {
  product: any;
  isVertical?: boolean;
  onQuantityChange?: (id: string, change: number) => void;
  readonly?: boolean;
}

export default function ProductCard({
  product,
  isVertical = false,
  onQuantityChange,
  readonly = false,
}: ProductCardProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeBusiness } = useBusiness();
  const { currency } = useSelectedCurrency();
  const [quantity, setQuantity] = useState(1);
  const [isFavorite, setIsFavorite] = useState(product.is_favorite ?? false);

  const { id, name, supplier, price, unit, image } = product;

  // Translate any unit id → current language label.
  // Falls back to the raw unit string if not found in UNITS_T.
  const translateUnit = (u: string): string => {
    const found = UNITS_T.find(x => x.id === u);
    return found ? t(found.tKey, u) : u;
  };

  const handleQuantityChange = (change: number) => {
    const newQuantity = Math.max(0, quantity + change);
    setQuantity(newQuantity);
    onQuantityChange?.(id, change);
  };

  const handleClick = () => {
    if (readonly) return;
    navigate(`/marketplace/product/${id}`);
  };

  const handleFavoriteToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeBusiness) {
      const newIsFavorite = !isFavorite;
      setIsFavorite(newIsFavorite);
      await ProductService.setProductFavorite(activeBusiness.id, id, newIsFavorite);
    }
  };

  if (isVertical) {
    return (
      <div
        onClick={handleClick}
        className={`flex-shrink-0 w-[150px] bg-white rounded-lg border border-[#E5E7EB] p-3 space-y-2 ${readonly ? '' : 'cursor-pointer'}`}
      >
        <div className="relative w-full h-[100px] bg-[#F3F4F6] rounded-lg overflow-hidden">
          {image && <img src={image} alt={name} className="w-full h-full object-cover" />}
          {!readonly && (
            <button className="absolute top-2 right-2" onClick={handleFavoriteToggle}>
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-red-500 text-red-500' : 'text-[#D1D5DB]'}`} />
            </button>
          )}
        </div>
        <div>
          <h3 className="text-[14px] leading-[17.5px] font-medium text-[#111827]">{name}</h3>
          {!readonly && (
            <p className="text-[12px] leading-[15px] text-[#6B7280]">
              {(supplier as any)?.name || t('productCard.unknownSupplier')}
            </p>
          )}
          <p className="text-[14px] leading-[17.5px] font-medium text-[#111827]">
            {formatPrice(price, currency)}/{translateUnit(unit)}
          </p>
        </div>
        {!readonly && (
          <div className="flex items-center justify-between mt-2">
            <button onClick={(e) => { e.stopPropagation(); handleQuantityChange(-1); }} className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]">
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-[14px] leading-[17.5px] font-medium w-8 text-center">{quantity}</span>
            <button onClick={(e) => { e.stopPropagation(); handleQuantityChange(1); }} className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white">
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={handleClick}
      className={`bg-white rounded-lg border border-[#EBEDEC] p-3 flex gap-2 ${readonly ? '' : 'h-[124px] cursor-pointer'}`}
    >
      <div className="w-[120px] h-[100px] bg-[#F3F4F6] rounded-lg overflow-hidden flex-shrink-0">
        {image ? (
          <img src={image} alt={name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M4 16L8.586 11.414C9.36768 10.6327 10.6323 10.6327 11.414 11.414L16 16M14 14L15.586 12.414C16.3677 11.6327 17.6323 11.6327 18.414 12.414L20 14M14 8H14.01M6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20Z" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-between">
        <div className="flex justify-between">
          <div>
            <h3 className="text-[17px] leading-5 text-[#111827]">{name}</h3>
            {!readonly && (
              <p className="text-[14px] leading-5 text-[#6B7280]">
                {(supplier as any)?.name || t('productCard.unknownSupplier')}
              </p>
            )}
            <div className="inline-block bg-[#F6F7F6] px-2 py-1 rounded mt-2">
              <span className="text-[14px] leading-5 text-[#111827]">
                {formatPrice(price, currency)}/{translateUnit(unit)}
              </span>
            </div>
          </div>
          {!readonly && (
            <button onClick={handleFavoriteToggle} className={isFavorite ? 'text-red-500' : 'text-[#D1D5DB]'}>
              <Heart className="w-6 h-6" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        {!readonly && (
          <div className="flex justify-end items-center gap-4">
            <button onClick={(e) => { e.stopPropagation(); handleQuantityChange(-1); }} className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]">
              <Minus className="w-5 h-5" />
            </button>
            <span className="text-[17px] leading-5 w-8 text-center">{quantity}</span>
            <button onClick={(e) => { e.stopPropagation(); handleQuantityChange(1); }} className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white">
              <Plus className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}