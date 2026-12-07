import React, { useState, useEffect } from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { CartService, CartSupplierGroup } from '../../../lib/services/cart';

export default function MarketplaceCart() {
  const navigate = useNavigate();
  const { activeBusiness } = useBusiness();
  const [cartItems, setCartItems] = useState<CartSupplierGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCart = async () => {
      if (!activeBusiness) return;
      setLoading(true);
      try {
        const data = await CartService.getCart(activeBusiness.id);
        setCartItems(data);
      } catch (error) {
        console.error("Failed to fetch cart items:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCart();
  }, [activeBusiness]);

  const handleViewOrder = (supplierId: string) => {
    navigate(`/marketplace/supplier/${supplierId}/order`);
  };

  const handleSendOrder = (supplierId: string) => {
    navigate(`/marketplace/supplier/${supplierId}/place-order`);
  };

  const handleSendAllOrders = () => {
    navigate('/marketplace/place-all-orders');
  };
  
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[28px] leading-9 font-medium text-[#111827]">My cart</h1>
      </header>

      <div className="p-4 space-y-4">
        {cartItems.map((group) => (
          <div 
            key={group.supplier_id}
            className="h-[180px] border border-[#EBEDEC] rounded-[2px] p-4"
          >
            <div className="h-[88px] flex justify-between bg-[#F6F7F6] rounded px-2 py-4">
              <div className="flex gap-4">
                <img
                  src={group.supplier_logo || 'https://via.placeholder.com/56'}
                  alt={group.supplier_name}
                  className="w-[56px] h-[56px] rounded-full object-cover"
                />
                <div className="h-[42px] flex flex-col gap-1">
                  <h3 className="font-switzer text-[17px] leading-5 font-medium text-[#111827]">
                    {group.supplier_name}
                  </h3>
                  <div className="space-y-1">
                    {group.items.map((product, index) => (
                      <p key={index} className="text-[14px] leading-[17.5px] text-[#6B7280]">
                        {product.quantity} {product.product?.name}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="font-switzer text-[14px] leading-[17.5px] font-semibold text-[#3B403C]">
                  ${group.total.toFixed(2)}
                </span>
                <button>
                  <MoreVertical className="w-6 h-6 text-[#3B403C]" />
                </button>
              </div>
            </div>

            <div className="h-[44px] flex gap-4 mt-4">
              <button
                onClick={() => handleViewOrder(group.supplier_id)}
                className="flex-1 h-[44px] rounded-[24px] border border-[#1D5E23] text-[#1D5E23] font-medium"
              >
                View Order
              </button>
              <button
                onClick={() => handleSendOrder(group.supplier_id)}
                className="flex-1 h-[44px] rounded-[24px] bg-[#22972B] text-white font-medium"
              >
                Send Order
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB]">
        <button
          onClick={handleSendAllOrders}
          className="w-full h-[44px] rounded-[24px] bg-[#22972B] text-white font-medium"
        >
          Send All Orders
        </button>
      </div>
    </div>
  );
}
