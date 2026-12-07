
import { useState } from 'react';
import { X, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { OrderService } from '../../lib/services/orders';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';

interface OrderDetailsProps {
  isOpen: boolean;
  onClose: () => void;
  order: {
    id: string;
    number: string;
    status: string;
    supplier: {
      name: string;
      logo: string;
    };
    placedBy: {
      name: string;
      role: string;
      timeAgo: string;
    };
    items: {
      quantity: number;
      unit: string;
      name: string;
      price: number;
    }[];
    summary: {
      subtotal: number;
      vat: number;
      total: number;
    };
    delivery: {
      address: string;
      date: string;
      estimatedArrival: string;
    };
    note: string;
  };
  onStatusChange?: (orderId: string, newStatus: string) => void;
}

const generatePlaceholderUrl = (name: string) => {
  const initial = name ? name.charAt(0).toUpperCase() : 'S';
  return `https://ui-avatars.com/api/?name=${initial}&background=EBF4F1&color=111827&size=48`;
};

export default function OrderDetailsOverlay({ isOpen, onClose, order, onStatusChange }: OrderDetailsProps) {
  const { t } = useTranslation();
  const [expandedSections, setExpandedSections] = useState({
    summary: true,
    delivery: false,
    note: false
  });
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { currency } = useSelectedCurrency();

  if (!isOpen) return null;

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!order.id) return;
    
    try {
      setUpdatingStatus(true);
      setError(null);
      
      await OrderService.updateOrderStatus(order.id, newStatus.toLowerCase());
      
      if (onStatusChange) {
        onStatusChange(order.id, newStatus);
      }
      
      setTimeout(() => {
        onClose();
      }, 500);
    } catch (err) {
      console.error('Error updating order status:', err);
      setError(t('orderDetailsOverlay.errors.updateFailed'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <>
      <div 
        className="fixed inset-0 bg-black/25 z-40 transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-[32px] max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="w-12 h-1 bg-gray-300 rounded-full mx-auto my-3" />
        
        <div className="px-4 pb-4">
          <div className="relative flex items-center justify-center mb-4">
            <button 
              onClick={onClose}
              className="absolute left-0 top-1/2 -translate-y-1/2"
            >
              <X className="w-6 h-6 text-[#111827]" />
            </button>
            <h1 className="text-[28px] leading-9 font-medium text-[#111827] text-center">{t('orderDetailsOverlay.title')}</h1>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={order.supplier.logo || generatePlaceholderUrl(order.supplier.name)}
                  alt={order.supplier.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <p className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.orderedFrom')}</p>
                  <h2 className="text-[17px] leading-5 text-[#111827]">{order.supplier.name}</h2>
                </div>
              </div>
              <div className="text-right">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  order.status === 'Confirmed' ? 'bg-[#DCFCE7] text-[#166534]' :
                  order.status === 'Pending' ? 'bg-[#FEF9C3] text-[#854D0E]' :
                  order.status === 'Delivered' ? 'bg-[#DCFCE7] text-[#166534]' :
                  'bg-[#FEE2E2] text-[#991B1B]'
                }`}>
                  {order.status}
                </span>
                <p className="text-[14px] leading-5 text-[#6B7280] mt-1">{order.number}</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                  <span className="text-gray-600 text-lg font-medium">{order.placedBy.name[0]}</span>
                </div>
                <div>
                  <p className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.placedBy')}</p>
                  <div className="flex items-center gap-2">
                    <span className="text-[17px] leading-5 text-[#111827]">{order.placedBy.name}</span>
                    <span className="px-2 py-1 bg-[#F3F4F6] text-[#6B7280] text-[12px] leading-4 rounded">
                      {order.placedBy.role}
                    </span>
                  </div>
                </div>
              </div>
              <span className="text-[14px] leading-5 text-[#6B7280]">{order.placedBy.timeAgo}</span>
            </div>

            {order.status === 'Pending' && (
              <div className="flex gap-3">
                <button
                  onClick={() => handleStatusChange('Confirmed')}
                  disabled={updatingStatus}
                  className="flex-1 bg-green-500 text-white py-3 rounded-xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  {updatingStatus ? t('orderDetailsOverlay.updating') : t('orderDetailsOverlay.confirmOrder')}
                </button>
                <button
                  onClick={() => handleStatusChange('Canceled')}
                  disabled={updatingStatus}
                  className="flex-1 bg-red-500 text-white py-3 rounded-xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  {updatingStatus ? t('orderDetailsOverlay.updating') : t('orderDetailsOverlay.rejectOrder')}
                </button>
              </div>
            )}

            {order.status === 'Confirmed' && (
              <button
                onClick={() => handleStatusChange('Delivered')}
                disabled={updatingStatus}
                className="w-full bg-green-500 text-white py-3 rounded-xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {updatingStatus ? t('orderDetailsOverlay.updating') : t('orderDetailsOverlay.markAsDelivered')}
              </button>
            )}

            <div className="space-y-2">
              <button
                onClick={() => toggleSection('summary')}
                className="w-full bg-[#F6F7F6] p-4 rounded-xl flex items-center justify-between"
              >
                <span className="text-[17px] leading-5 font-medium text-[#111827]">{t('orderDetailsOverlay.summary.title')}</span>
                <ChevronDown className={`w-5 h-5 text-[#111827] transition-transform ${
                  expandedSections.summary ? 'rotate-180' : ''
                }`} />
              </button>

              {expandedSections.summary && (
                <div className="bg-[#F6F7F6] rounded-xl p-4 space-y-4">
                  {order.items.map(({ quantity, unit, name, price }, index) => (                                        
                    <div key={index} className="grid grid-cols-12 gap-4 items-center">                                          
                    <div className="col-span-12 text-[14px] leading-[20px] text-[#111827]">                                   
                    {quantity} {unit} – {name} – {formatPrice(price, currency)}                                      
                    </div>                                    
                    
                      </div>
                  ))}
                    <div className="flex items-center gap-2">
                        
                    </div>

                  <div className="h-px bg-[#E5E7EB]" />

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.summary.subtotal')}</span>
                      <span className="text-[14px] leading-5 text-[#111827]">{formatPrice(order.summary.subtotal, currency)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.summary.vat')}</span>
                      <span className="text-[14px] leading-5 text-[#111827]">{formatPrice(order.summary.vat, currency)}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-[14px] leading-5 text-[#111827]">{t('orderDetailsOverlay.summary.total')}</span>
                      <span className="text-[14px] leading-5 text-[#111827]">{formatPrice(order.summary.total, currency)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                onClick={() => toggleSection('delivery')}
                className="w-full bg-[#F6F7F6] p-4 rounded-xl flex items-center justify-between"
              >
                <span className="text-[17px] leading-5 font-medium text-[#111827]">{t('orderDetailsOverlay.delivery.title')}</span>
                <ChevronDown className={`w-5 h-5 text-[#111827] transition-transform ${
                  expandedSections.delivery ? 'rotate-180' : ''
                }`} />
              </button>

              {expandedSections.delivery && (
                <div className="bg-[#F6F7F6] rounded-xl p-4 space-y-4">
                  <div className="flex justify-between">
                    <span className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.delivery.address')}</span>
                    <span className="text-[14px] leading-5 text-[#111827]">{order.delivery.address}</span>
                  </div>
                  <div className="h-px bg-[#E5E7EB]" />
                  <div className="flex justify-between">
                    <span className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.delivery.date')}</span>
                    <span className="text-[14px] leading-5 text-[#111827]">{order.delivery.date}</span>
                  </div>
                  <div className="h-px bg-[#E5E7EB]" />
                  <div className="flex justify-between">
                    <span className="text-[14px] leading-5 text-[#6B7280]">{t('orderDetailsOverlay.delivery.estimatedArrival')}</span>
                    <span className="text-[14px] leading-5 text-[#111827]">{order.delivery.estimatedArrival}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                onClick={() => toggleSection('note')}
                className="w-full bg-[#F6F7F6] p-4 rounded-xl flex items-center justify-between"
              >
                <span className="text-[17px] leading-5 font-medium text-[#111827]">{t('orderDetailsOverlay.note.title')}</span>
                <ChevronDown className={`w-5 h-5 text-[#111827] transition-transform ${
                  expandedSections.note ? 'rotate-180' : ''
                }`} />
              </button>

              {expandedSections.note && (
                <div className="bg-[#F6F7F6] rounded-xl p-4">
                  <p className="text-[14px] leading-5 text-[#111827]">{order.note}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
