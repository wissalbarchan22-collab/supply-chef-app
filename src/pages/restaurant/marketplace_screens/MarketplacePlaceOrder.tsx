import { useState, useEffect } from 'react';
import { ArrowLeft, Calendar, PlusSquare } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import CalendarOverlay from '../../../components/Calendar';
import { useBusiness } from '../../../lib/context/BusinessContext';
import { CartService, CartItem } from '../../../lib/services/cart';
import { OrderService } from '../../../lib/services/orders';

interface DeliveryTimeSlot {
  date: string;
  time: string;
}

export default function MarketplacePlaceOrder() {
  const navigate = useNavigate();
  const { supplierId } = useParams();
  const { activeBusiness } = useBusiness();
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<DeliveryTimeSlot>({
    date: format(new Date(), 'EEEE, MMMM d'),
    time: '10:00 AM - 10:30 AM'
  });
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [orderItems, setOrderItems] = useState<CartItem[]>([]);

  useEffect(() => {
    const fetchCartItems = async () => {
      if (!activeBusiness || !supplierId) return;
      setLoading(true);
      try {
        const cart = await CartService.getCart(activeBusiness.id);
        const supplierCart = cart.find(c => c.supplier_id === supplierId);
        setOrderItems(supplierCart?.items || []);
      } catch (error) {
        console.error("Failed to fetch cart items:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCartItems();
  }, [activeBusiness, supplierId]);

  const subtotal = orderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const vatRate = 0.05;
  const vatAmount = Math.round(subtotal * vatRate * 100) / 100;
  const total = subtotal + vatAmount;

  const handleSelectTimeSlot = (slot: DeliveryTimeSlot) => {
    setSelectedSlot(slot);
    setShowCalendar(false);
  };

  const handlePlaceOrder = async () => {
    if (!activeBusiness || !supplierId) return;
    try {
      setLoading(true);
      await OrderService.createOrder(activeBusiness.id, supplierId, {
        deliveryDate: selectedSlot.date,
        deliveryTime: selectedSlot.time,
        items: orderItems.map(item => ({
          productId: item.product_id,
          quantity: item.quantity,
          unitPrice: item.price,
        })),
        subtotal,
        vat: vatAmount,
        total,
        note,
      });
      await CartService.clearCart(activeBusiness.id);
      navigate('/orders');
    } catch (error) {
      console.error('Error placing order:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">Send order</h1>
      </header>

      <div className="p-4 space-y-6">
        <div className="space-y-2">
          <div className="text-[14px] leading-5 font-medium text-[#111827]">Delivery date</div>
          <button
            onClick={() => setShowCalendar(true)}
            className="w-full relative rounded-lg border border-[#D1D5DB] overflow-hidden"
          >
            <div className="flex items-center px-4 py-3">
              <Calendar className="w-6 h-6 text-[#111827] mr-3" />
              <div className="text-left">
                <div className="text-[17px] leading-5 text-[#111827]">{selectedSlot.date}</div>
                <div className="text-[14px] leading-5 text-[#6B7280] mt-1">{selectedSlot.time}</div>
              </div>
            </div>
          </button>
        </div>

        <div className="bg-[#F6F7F6] rounded-lg p-4">
          <div className="space-y-4">
            {orderItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-[14px] leading-[17.5px] text-[#586159]">
                <div className="flex items-center gap-2">
                  <span>{item.quantity} {item.product?.unit}</span>
                  <span>{item.product?.name}</span>
                </div>
                <span>${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="h-px bg-[#E5E7EB] my-4" />

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-[14px] leading-[17.5px] text-[#586159]">Subtotal</span>
              <span className="text-[14px] leading-[17.5px] text-[#3B403C] font-medium">
                ${subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[14px] leading-[17.5px] text-[#586159]">VAT (5.0%)</span>
              <span className="text-[14px] leading-[17.5px] text-[#3B403C]">
                ${vatAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[14px] leading-[17.5px] font-medium text-[#3B403C]">Total</span>
              <span className="text-[14px] leading-[17.5px] font-medium text-[#3B403C]">
                ${total.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[14px] leading-5 font-medium text-[#111827]">Note</div>
          <div className="relative rounded-lg border border-[#D1D5DB] overflow-hidden">
            <div className="flex items-start px-4 py-3">
              <PlusSquare className="w-6 h-6 text-[#111827] mr-3 mt-0.5" />
              <textarea
                placeholder="Add your note.."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="flex-1 bg-transparent text-[17px] leading-5 text-[#111827] placeholder-[#9CA3AF] resize-none outline-none min-h-[24px]"
                rows={1}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-[#E5E7EB]">
        <button
          onClick={handlePlaceOrder}
          disabled={loading}
          className="w-full h-[52px] bg-[#22C55E] rounded-[14px] text-white font-medium text-[17px] leading-5 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            'Place Order'
          )}
        </button>
      </div>

      <CalendarOverlay
        isOpen={showCalendar}
        onClose={() => setShowCalendar(false)}
        onSelect={handleSelectTimeSlot}
      />
    </div>
  );
}
