
import React, { useState } from 'react';
import { OrderWithDetails } from '../../lib/services/orders';
import { useSelectedCurrency } from '../../hooks/useSelectedCurrency';
import { formatPrice } from '../../utils/currency';
import SupplierOrderDetailsOverlay from '../orders/SupplierOrderDetailsOverlay';

interface OrderMessageCardProps {
  order: OrderWithDetails;
  onViewDetails?: () => void;
}

const OrderMessageCard: React.FC<OrderMessageCardProps> = ({ order, onViewDetails }) => {
  const { currency } = useSelectedCurrency();
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  const handleViewDetails = () => {
    if (onViewDetails) {
      onViewDetails();
    } else {
      setShowOrderDetails(true);
    }
  };

  return (
    <>
      <div 
        className="bg-white rounded-[16px] border-2 border-[#22972B] overflow-hidden shadow-sm flex flex-col"
        style={{ 
          width: '229px', 
          height: '275px', 
          paddingTop: '12px', 
          paddingRight: '16px', 
          paddingBottom: '12px', 
          paddingLeft: '16px',
          gap: '8px'
        }}
      >
        <div className="pb-2 border-b border-[#F3F4F6]">
          <div className="flex items-baseline gap-1">
            <span className="text-[16px] font-bold text-[#111827]">Order</span>
            <span className="text-[16px] font-medium text-[#111827]">#{order.id.substring(0, 6)}</span>
          </div>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            {new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>

        <div className="flex-1 flex flex-col gap-3 mt-1">
          <div className="flex justify-between items-center">
            <span className="text-[13px] text-[#6B7280]">Order status</span>
            <span className="text-[13px] font-medium text-[#111827] capitalize">{order.status}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[13px] text-[#6B7280]">Delivery date</span>
            <span className="text-[13px] font-medium text-[#111827]">
              {new Date(order.delivery_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[13px] text-[#6B7280]">Products ordered</span>
            <span className="text-[13px] font-medium text-[#111827]">{order.items.length}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[13px] text-[#6B7280]">Total</span>
            <span className="text-[13px] font-bold text-[#111827]">{formatPrice(order.total, currency)}</span>
          </div>
        </div>

        <button 
          onClick={handleViewDetails}
          className="w-full py-3 text-[15px] font-bold text-[#111827] border-t border-[#F3F4F6] mt-auto"
        >
          View Details
        </button>
      </div>

      {showOrderDetails && (
        <SupplierOrderDetailsOverlay
          isOpen={showOrderDetails}
          onClose={() => setShowOrderDetails(false)}
          order={{
            id: order.id,
            number: `#${order.id.substring(0, 6)}`,
            status: order.status,
            customer: { name: 'N/A', logo: '' },
            confirmedBy: { name: 'N/A', role: 'N/A', timeAgo: 'N/A' },
            items: order.items.map(item => ({ quantity: item.quantity, unit: item.unit || '', name: item.name, price: item.price || 0 })),
            summary: { subtotal: order.total, vat: 0, total: order.total },
            delivery: { address: 'N/A', date: new Date(order.delivery_date).toLocaleDateString(), estimatedArrival: 'N/A' },
            note: 'N/A'
          }}
        />
      )}
    </>
  );
};

export default OrderMessageCard;
