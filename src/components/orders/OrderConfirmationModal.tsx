
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';

interface OrderConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string;
  supplierName: string;
  deliveryDate: string;
  deliveryTime: string;
  itemCount: number;
  total: number;
  notificationMethod: string;
}

export default function OrderConfirmationModal({
  isOpen,
  onClose,
  orderNumber,
  supplierName,
  deliveryDate,
  deliveryTime,
  itemCount,
  total,
  notificationMethod
}: OrderConfirmationModalProps) {
  const { t } = useTranslation();
  const { currency } = useSelectedCurrency();
  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={onClose}
      />
      
      <div className="fixed inset-x-0 top-1/2 -translate-y-1/2 z-50 max-w-md mx-auto p-6 bg-white rounded-2xl shadow-xl animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <Check className="w-8 h-8 text-green-600" />
          </div>
          
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">{t('orderConfirmationModal.title')}</h2>
          
          <p className="text-gray-600 mb-6">
            {t('orderConfirmationModal.message', { supplierName, notificationMethod })}
          </p>
          
          <div className="w-full bg-gray-50 rounded-lg p-4 mb-6">
            <div className="flex justify-between mb-2">
              <span className="text-gray-500">{t('orderConfirmationModal.orderNumber')}:</span>
              <span className="font-medium">{orderNumber}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-gray-500">{t('orderConfirmationModal.delivery')}:</span>
              <span className="font-medium">{deliveryDate}, {deliveryTime}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-gray-500">{t('orderConfirmationModal.items')}:</span>
              <span className="font-medium">{itemCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{t('orderConfirmationModal.total')}:</span>
              <span className="font-medium">{formatPrice(total, currency)}</span>
            </div>
          </div>
          
          <div className="flex gap-4 w-full">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors"
            >
              {t('orderConfirmationModal.viewInChat')}
            </button>
          </div>
        </div>
        
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </>
  );
}
