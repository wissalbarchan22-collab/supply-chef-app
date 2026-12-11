import { useEffect, useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { OrderGuideItem } from '../../lib/types/orderGuide.types'; // adjust path

interface Props {
  product: OrderGuideItem | null;
  onClose: () => void;
  // itemId, customPrice (null = use catalog), customMinOrder (null = use catalog)
  onSave: (itemId: string, customPrice: number | null, customMinOrder: string | null) => void;
  onReset?: (itemId: string) => void; // optional: reset to catalog defaults
}

export default function EditOrderGuideOverlay({ product, onClose, onSave, onReset }: Props) {
  const [price,    setPrice]    = useState('');
  const [minOrder, setMinOrder] = useState('');

  // Sync fields when a different product is opened
  useEffect(() => {
    if (!product) return;
    // Pre-fill with current custom value OR catalog value
    setPrice(product.custom_price != null ? String(product.custom_price) : String(product.display_price));
    setMinOrder(product.custom_min_order ?? product.display_min_order ?? '');
  }, [product?.item_id]);

  if (!product) return null;

  const catalogPrice    = product.display_price - (product.custom_price != null ? product.custom_price - product.display_price : 0);
  const priceChanged    = parseFloat(price) !== product.display_price;
  const minOrderChanged = minOrder !== (product.display_min_order ?? '');
  const hasChanges      = priceChanged || minOrderChanged;

  const handleSave = () => {
    const parsedPrice = price.trim() !== '' ? parseFloat(price) : null;
    const parsedMin   = minOrder.trim() !== '' ? minOrder.trim() : null;
    onSave(product.item_id, parsedPrice, parsedMin);
  };

  const handleReset = () => {
    if (onReset) onReset(product.item_id);
    else onSave(product.item_id, null, null); // null = revert to catalog
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40"
        onClick={onClose}
      />

      {/* Sheet — same visual style as original EditProductOverlay */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl shadow-xl p-5 space-y-5 max-w-lg mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">{product.name}</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Catalog price: <span className="font-medium text-gray-600">{product.display_price}/{product.unit}</span>
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Custom price */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Price for this customer
          </label>
          <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2.5 border border-gray-100 focus-within:border-green-400 focus-within:ring-1 focus-within:ring-green-400">
            <span className="text-sm text-gray-400">DH</span>
            <input
              type="number"
              min={0}
              step={0.01}
              value={price}
              onChange={e => setPrice(e.target.value)}
              className="flex-1 bg-transparent text-sm text-gray-900 focus:outline-none"
              placeholder="0.00"
            />
            <span className="text-xs text-gray-400">/{product.unit}</span>
          </div>
          {product.is_customized && product.custom_price != null && (
            <p className="text-[11px] text-green-600 mt-1">
              ✓ Custom price active (catalog: {product.display_price})
            </p>
          )}
        </div>

        {/* Custom min order */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Minimum order for this customer
          </label>
          <input
            type="text"
            value={minOrder}
            onChange={e => setMinOrder(e.target.value)}
            placeholder={product.display_min_order ?? 'e.g. 2 litres'}
            className="w-full bg-gray-50 rounded-xl px-3 py-2.5 border border-gray-100 text-sm text-gray-900 focus:outline-none focus:border-green-400 focus:ring-1 focus:ring-green-400"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          {product.is_customized && (
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to catalog
            </button>
          )}
          <button
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-green-500 hover:bg-green-600 active:scale-95 transition-all"
          >
            Save changes
          </button>
        </div>
      </div>
    </>
  );
}