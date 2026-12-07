import React, { useState, useEffect } from 'react';
import { ArrowLeft, Heart, Minus, Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { CartService, CartItem } from '../../../lib/services/cart';
import { ProductService, Product } from '../../../lib/services/products';

export default function MarketplaceViewOrder() {
  const navigate = useNavigate();
  const { supplierId } = useParams();
  const { activeBusiness } = useBusiness();
  const [orderItems, setOrderItems] = useState<CartItem[]>([]);
  const [frequentItems, setFrequentItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!activeBusiness || !supplierId) return;
      setLoading(true);
      try {
        const [cartData, frequentData] = await Promise.all([
          CartService.getCart(activeBusiness.id),
          ProductService.getFrequentlyOrderedProducts(supplierId, 4)
        ]);
        const supplierCart = cartData.find(c => c.supplier_id === supplierId);
        setOrderItems(supplierCart?.items || []);
        setFrequentItems(frequentData);
      } catch (error) {
        console.error("Failed to fetch order data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [activeBusiness, supplierId]);

  const handleQuantityChange = (itemId: string, change: number) => {
    setOrderItems(items =>
      items.map(item =>
        item.id === itemId
          ? { ...item, quantity: Math.max(0, item.quantity + change) }
          : item
      )
    );
  };

  const handleFrequentQuantityChange = (itemId: string, change: number) => {
    // This should ideally add the item to the cart
    console.log('Frequent item quantity change:', itemId, change);
  };

  const toggleFavorite = (itemId: string, isFrequent: boolean = false) => {
    console.log('Toggle favorite:', itemId);
  };

  const subtotal = orderItems.reduce(
    (sum, item) => sum + (item.price * item.quantity),
    0
  );

  const handleSendOrder = () => {
    navigate(`/marketplace/supplier/${supplierId}/place-order`);
  };
  
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-32">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <img
              src={orderItems[0]?.supplier?.logo || 'https://via.placeholder.com/40'}
              alt={orderItems[0]?.supplier?.name || 'Supplier'}
              className="w-10 h-10 rounded-full object-cover"
            />
            <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
              {orderItems[0]?.supplier?.name || 'Supplier'}
            </h1>
          </div>
        </div>
      </header>

      <div className="p-4">
        <h2 className="text-[28px] leading-9 font-medium text-[#111827] mb-6">My Order</h2>

        <div className="space-y-4 mb-8">
          {orderItems.map((item) => (
            <div key={item.id} className="bg-[#F6F7F6] p-4 rounded-lg">
              <div className="flex gap-4">
                <div className="w-[120px] h-[100px] bg-gray-200 rounded overflow-hidden">
                  {item.product?.image && (
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-[17px] leading-5 text-[#111827]">{item.product?.name}</h3>
                      <p className="text-[14px] leading-5 text-[#6B7280]">{item.supplier?.name}</p>
                      <div className="mt-2 px-2 py-1 bg-[#F3F4F6] inline-block rounded">
                        <span className="text-[14px] leading-5 text-[#111827]">
                          ${item.price.toFixed(2)}/{item.product?.unit}
                        </span>
                      </div>
                    </div>
                    <button onClick={() => toggleFavorite(item.id)}>
                      <Heart className='w-6 h-6 text-gray-400' />
                    </button>
                  </div>
                  <div className="flex items-center justify-end gap-4 mt-4">
                    <button
                      onClick={() => handleQuantityChange(item.id, -1)}
                      className="w-8 h-8 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <span className="text-[17px] leading-5 w-8 text-center">{item.quantity}</span>
                    <button
                      onClick={() => handleQuantityChange(item.id, 1)}
                      className="w-8 h-8 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <h2 className="text-[28px] leading-9 font-medium text-[#111827] mb-6">Frequently Ordered</h2>

        <div className="grid grid-cols-2 gap-4 mb-8">
          {frequentItems.map((item) => (
            <div key={item.id} className="bg-[#F6F7F6] p-4 rounded-lg">
              <div className="relative mb-2">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-[100px] object-cover rounded"
                />
                <button
                  onClick={() => toggleFavorite(item.id, true)}
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white flex items-center justify-center"
                >
                  <Heart
                    className={`w-5 h-5 ${item.is_favorite ? 'fill-red-500 text-red-500' : 'text-gray-400'}`}
                  />
                </button>
              </div>
              <h3 className="text-[14px] leading-5 font-medium text-[#111827] mb-1">{item.name}</h3>
              <p className="text-[12px] leading-4 text-[#6B7280] mb-2">{item.supplier?.name}</p>
              <div className="flex items-center justify-between">
                <span className="text-[14px] leading-5 font-medium text-[#111827]">
                  ${item.price.toFixed(2)}/{item.unit}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleFrequentQuantityChange(item.id, -1)}
                    className="w-6 h-6 rounded-full flex items-center justify-center border border-[#22C55E] text-[#22C55E]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-[14px] leading-5 w-6 text-center">{1}</span>
                  <button
                    onClick={() => handleFrequentQuantityChange(item.id, 1)}
                    className="w-6 h-6 rounded-full bg-[#22C55E] flex items-center justify-center text-white"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#E5E7EB] p-4">
        <div className="flex justify-between items-center mb-4">
          <span className="text-[14px] leading-5 text-[#6B7280]">Subtotal</span>
          <span className="text-[17px] leading-5 font-medium text-[#111827]">
            ${subtotal.toFixed(2)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => navigate('/marketplace/supplier/catalog')}
            className="h-11 rounded-full border border-[#22C55E] text-[#22C55E] font-medium"
          >
            Add New Item
          </button>
          <button
            onClick={handleSendOrder}
            className="h-11 rounded-full bg-[#22C55E] text-white font-medium"
          >
            Send Order
          </button>
        </div>
      </div>
    </div>
  );
}
