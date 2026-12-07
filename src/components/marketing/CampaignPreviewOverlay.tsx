import React, { useState } from 'react';
import { Campaign, Product } from '../../lib/types';
import { format } from 'date-fns';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';

// ─── CURRENCY SYMBOL MAP ──────────────────────────────────
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  SAR: 'SR',
  AED: 'Dhs',
  QAR: 'QR',
  MAD: 'DH',
};

// ─── PRICE HELPERS ────────────────────────────────────────
const calcPromoPrice = (
  price: number,
  discountType: 'percentage' | 'saving',
  discountValue: number,
): number => {
  if (discountType === 'percentage') {
    return Math.max(0, price - (price * discountValue) / 100);
  }
  return Math.max(0, price - discountValue);
};

const fmt = (symbol: string, n: number) =>
  `${symbol}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ─── PROPS ────────────────────────────────────────────────
interface CampaignPreviewOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Omit<Campaign, 'id' | 'created_at' | 'updated_at'>;
  selectedProducts: Product[];
  isSending?: boolean;
  isLoading?: boolean;
  error?: string | null;
}

const CampaignPreviewOverlay: React.FC<CampaignPreviewOverlayProps> = ({
  isOpen,
  onClose,
  campaign,
  selectedProducts,
  error,
}) => {
  const [showProducts, setShowProducts] = useState(false);

  const selectedCurrency = useSelector((state: RootState) => state.currency.selectedCurrency);
  const currencySymbol = CURRENCY_SYMBOLS[selectedCurrency] ?? selectedCurrency;

  const discountType  = campaign.discount_type;
  const discountValue = Number(campaign.discount_value) || 0;

  const sentTime = format(new Date(campaign.start_date), 'h:mma');

  const dateRange = `${format(new Date(campaign.start_date), 'MMM d, yyyy')} — ${format(
    new Date(campaign.end_date),
    'MMM d, yyyy',
  )}`;

  const discountLabel =
    discountType === 'percentage'
      ? `${discountValue}% Off`
      : `${currencySymbol}${discountValue.toFixed(2)} Saving`;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
    >
      {/* ── Phone shell ── */}
      <div
        className="relative w-full max-w-sm mx-4 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
        style={{ maxHeight: '90vh', backgroundColor: '#ECE5DD' }}
      >
        {/* ── Top bar (WhatsApp-style) ── */}
        <div
          className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
          style={{ backgroundColor: '#075E54' }}
        >
          <button
            onClick={onClose}
            className="text-white opacity-80 hover:opacity-100 transition-opacity"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: '#128C7E' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
            </svg>
          </div>
          <div>
            <p className="text-white font-semibold text-sm leading-tight">Campaign preview</p>
            <p className="text-green-200 text-xs">online</p>
          </div>
        </div>

        {/* ── Chat area ── */}
        <div
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='400' height='400' xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='400' height='400' fill='%23ECE5DD'/%3E%3C/svg%3E")`,
          }}
        >
          {/* Date divider */}
          <div className="flex items-center justify-center my-2">
            <span
              className="text-xs px-3 py-1 rounded-full shadow-sm"
              style={{ backgroundColor: '#D1F0E8', color: '#555' }}
            >
              Yesterday
            </span>
          </div>

          {/* ── Message bubble ── */}
          <div className="flex justify-start">
            <div
              className="rounded-2xl rounded-tl-none overflow-hidden shadow-md"
              style={{ maxWidth: '88%', backgroundColor: '#ffffff' }}
            >
              {/* Campaign image */}
              {campaign.image_url ? (
                <div className="w-full" style={{ aspectRatio: '16/9' }}>
                  <img
                    src={campaign.image_url}
                    alt="Campaign"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className="w-full flex items-center justify-center"
                  style={{ aspectRatio: '16/9', backgroundColor: '#d1d5db' }}
                >
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
              )}

              {/* Green content block */}
              <div
                className="px-4 pt-3 pb-2 space-y-2"
                style={{ backgroundColor: '#25D366' }}
              >
                {/* Title — exactly as the user typed (emoji already prepended in NewCampaign) */}
                <h3 className="text-white font-bold text-lg leading-snug">
                  {campaign.title}
                </h3>

                {/* Message — exactly as the user typed (emoji already prepended in NewCampaign) */}
                {campaign.message && (
                  <p className="text-white text-sm leading-relaxed" style={{ opacity: 0.95 }}>
                    {campaign.message}
                  </p>
                )}

                {/* Date range — constructed from campaign dates */}
                <p className="text-white text-sm font-semibold leading-snug">
                  📅 {dateRange} is validity period for this offer, hurry and place your order now.
                </p>

                {/* Sent time + ticks */}
                <div className="flex justify-end items-center gap-1 pt-1">
                  <span className="text-xs" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    {sentTime}
                  </span>
                  <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                    <path d="M1 5.5L4.5 9L9 1M6 5.5L9.5 9L14 1" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>

              {/* ── View Product button ── */}
              <button
                onClick={() => setShowProducts(true)}
                className="w-full py-3 font-bold text-sm transition-colors"
                style={{ backgroundColor: '#25D366', color: 'white', borderTop: '1px solid rgba(255,255,255,0.3)' }}
              >
                View Product
              </button>
            </div>
          </div>
        </div>

        {/* ── Error ── */}
        {error && (
          <div className="mx-3 mb-2 bg-red-100 text-red-700 p-3 rounded-lg text-sm flex-shrink-0">
            <span className="font-semibold">Error:</span> {error}
          </div>
        )}
      </div>

      {/* ── Products Slide-up Panel ── */}
      {showProducts && (
        <div
          className="fixed inset-0 z-60 flex items-end justify-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={() => setShowProducts(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-3xl overflow-hidden shadow-2xl flex flex-col"
            style={{ maxHeight: '75vh', backgroundColor: '#fff' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Panel header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h4 className="font-bold text-gray-900 text-base">Products in this campaign</h4>
                <p className="text-xs text-gray-400 mt-0.5">{selectedProducts.length} item{selectedProducts.length !== 1 ? 's' : ''}</p>
              </div>
              <button
                onClick={() => setShowProducts(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                style={{ backgroundColor: '#f3f4f6' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Discount badge */}
            <div className="px-5 py-3 flex-shrink-0">
              <span
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold text-white shadow-sm"
                style={{ backgroundColor: '#25D366' }}
              >
                🏷️ {discountLabel}
              </span>
            </div>

            {/* Product list */}
            <div className="overflow-y-auto px-4 pb-6 space-y-2.5">
              {selectedProducts.length > 0 ? (
                selectedProducts.map(product => {
                  const originalPrice = Number(product.price) || 0;
                  const promoPrice = calcPromoPrice(originalPrice, discountType, discountValue);

                  return (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 p-3 rounded-2xl border"
                      style={{ borderColor: '#f0f0f0', backgroundColor: '#fafafa' }}
                    >
                      {/* Image */}
                      <div
                        className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: '#e5e7eb' }}
                      >
                        {product.image_url ? (
                          <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                          </svg>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-800 text-sm truncate">{product.name}</p>
                        {product.unit && (
                          <p className="text-xs text-gray-400 mt-0.5">{product.unit}</p>
                        )}
                      </div>

                      {/* Prices */}
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-bold" style={{ color: '#25D366' }}>
                          {fmt(currencySymbol, promoPrice)}
                        </p>
                        {discountValue > 0 && (
                          <p className="text-xs text-gray-400 line-through">
                            {fmt(currencySymbol, originalPrice)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-12 text-gray-400">
                  <svg className="mx-auto mb-3" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 01-8 0" />
                  </svg>
                  <p className="text-sm">No products selected yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CampaignPreviewOverlay;