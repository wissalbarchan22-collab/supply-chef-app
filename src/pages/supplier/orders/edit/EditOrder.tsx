import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Calendar, MessageSquare } from 'lucide-react';
import CalendarOverlay from '../../../../components/Calendar';
import { OrderService, OrderWithDetails, OrderItem } from '../../../../lib/services/orders';
import { Product } from '../../../../lib/services/products';
import AddProductOverlay from './AddProductOverlay';
import { useTranslation } from 'react-i18next';

const USE_STATIC_DATA = false;

const staticOrders: OrderWithDetails[] = [
  {
    id: '1a17c24b-3101-4453-9040-052491b483e8', business_id: 'bus-123', supplier_id: 'sup-456',
    status: 'pending', delivery_date: '2024-08-20T14:30:00.000Z', delivery_time: '14:30',
    subtotal: 250.75, vat: 25.08, total: 275.83, note: 'Please deliver to the back entrance.',
    created_at: '2024-08-18T10:00:00.000Z',
    supplier: { name: 'Fresh Produce Inc.', logo: '' }, business: { name: 'The Gourmet Kitchen', address: '123 Main Street' },
    items: [
      { id: 'item-1', product_id: 'prod-1', name: 'Organic Tomatoes', quantity: 10, unit: 'kg', price: 5.50, product_tva: 5, unit_price: 5.50 },
      { id: 'item-2', product_id: 'prod-2', name: 'Fresh Basil', quantity: 2, unit: 'bunch', price: 3.00, product_tva: 5, unit_price: 3.00 },
      { id: 'item-3', product_id: 'prod-3', name: 'Mozzarella Cheese', quantity: 5, unit: 'kg', price: 15.75, product_tva: 5, unit_price: 15.75 },
    ],
  },
  {
    id: '1a17c24b-3101-4453-9040-052491b483e9', business_id: 'bus-456', supplier_id: 'sup-456',
    status: 'pending', delivery_date: '2024-08-21T18:00:00.000Z', delivery_time: '18:00',
    subtotal: 120.50, vat: 12.05, total: 132.55, note: 'Front door is fine.',
    created_at: '2024-08-19T11:00:00.000Z',
    supplier: { name: 'Fresh Produce Inc.', logo: '' }, business: { name: "Ocean's Catch Seafood", address: '456 Ocean Avenue' },
    items: [
      { id: 'item-4', product_id: 'prod-4', name: 'Salmon Fillet', quantity: 10, unit: 'kg', price: 22.00, product_tva: 10, unit_price: 22.00 },
      { id: 'item-5', product_id: 'prod-5', name: 'Oysters', quantity: 24, unit: 'pcs', price: 2.50, product_tva: 10, unit_price: 2.50 },
    ],
  },
  {
    id: '1a17c24b-3101-4453-9040-052491b483f0', business_id: 'bus-789', supplier_id: 'sup-456',
    status: 'pending', delivery_date: '2024-08-22T11:00:00.000Z', delivery_time: '11:00',
    subtotal: 450.00, vat: 45.00, total: 495.00, note: '',
    created_at: '2024-08-20T09:00:00.000Z',
    supplier: { name: 'Fresh Produce Inc.', logo: '' }, business: { name: 'Urban Eats', address: '789 City Plaza' },
    items: [
      { id: 'item-6', product_id: 'prod-6', name: 'Avocado', quantity: 30, unit: 'pcs', price: 1.50, product_tva: 5, unit_price: 1.50 },
      { id: 'item-7', product_id: 'prod-7', name: 'Sourdough Bread', quantity: 15, unit: 'loaf', price: 4.00, product_tva: 5, unit_price: 4.00 },
    ],
  },
];

export default function EditOrder() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderWithDetails | null>(null);
  const [message, setMessage] = useState('');
  const [isDatePickerOpen, setDatePickerOpen] = useState(false);
  const [isAddProductOpen, setAddProductOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (USE_STATIC_DATA) {
      const foundOrder = staticOrders.find(o => o.id === id);
      if (foundOrder) {
        setOrder(JSON.parse(JSON.stringify(foundOrder)));
        setMessage(foundOrder.note || '');
      } else {
        setError(t('editOrder.error.notFoundStatic'));
      }
      setLoading(false);
      return;
    }

    if (!id) {
      setError(t('editOrder.error.noId'));
      setLoading(false);
      return;
    }

    const fetchOrder = async () => {
      try {
        const fetchedOrder = await OrderService.getOrderById(id);
        if (fetchedOrder) {
          setOrder(fetchedOrder);
          setMessage(fetchedOrder.note || '');
        } else {
          setError(t('editOrder.error.notFound'));
        }
      } catch (err: any) {
        console.error('Error fetching order details:', err);
        setError(err.message || t('error.unexpected'));
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [id, t]);

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    if (newQuantity >= 0 && order) {
      const updatedItems = order.items.map(item =>
        item.id === itemId ? { ...item, quantity: newQuantity } : item
      );
      const { subtotal, vat, total } = calculateTotals(updatedItems);
      setOrder({ ...order, items: updatedItems, subtotal, vat, total });
    }
  };

  const handleRemoveItem = (itemId: string) => {
    if (order) {
      const updatedItems = order.items.filter(item => item.id !== itemId);
      const { subtotal, vat, total } = calculateTotals(updatedItems);
      setOrder({ ...order, items: updatedItems, subtotal, vat, total });
    }
  };

  const handleDateSelect = (slot: { date: string; time: string }) => {
    if (order) {
      setOrder({ ...order, delivery_date: slot.date, delivery_time: slot.time });
      setDatePickerOpen(false);
    }
  };

  const handleAddProducts = (newProducts: Product[]) => {
    if (order) {
      const newItems: OrderItem[] = newProducts.map(p => ({
        id: `new-${p.id}-${Date.now()}`, product_id: p.id, name: p.name,
        quantity: 1, unit: p.unit, price: p.price, unit_price: p.price, product_tva: p.tva,
      }));
      const updatedItems = [...order.items, ...newItems];
      const { subtotal, vat, total } = calculateTotals(updatedItems);
      setOrder(prevOrder => prevOrder ? { ...prevOrder, items: updatedItems, subtotal, vat, total } : null);
    }
  };

  const calculateTotals = (items: OrderItem[]) => {
    const subtotal = items.reduce((acc, item) => acc + (item.price || 0) * item.quantity, 0);
    const vat = items.reduce((acc, item) => {
      const itemTotal = (item.price || 0) * item.quantity;
      return acc + itemTotal * ((item.product_tva || 0) / 100);
    }, 0);
    return { subtotal, vat, total: subtotal + vat };
  };

  const handleUpdate = async () => {
    if (!order) return;
    setIsUpdating(true);
    if (USE_STATIC_DATA) {
      console.log('Simulating update with static data:', { order, message });
      setTimeout(() => { setIsUpdating(false); navigate('/supplier/orders/upcoming'); }, 1000);
      return;
    }
    try {
      const orderUpdates = {
        delivery_date: order.delivery_date, delivery_time: order.delivery_time,
        note: message, subtotal: order.subtotal, vat: order.vat, total: order.total,
      };
      if (!id) throw new Error(t('editOrder.error.noId'));
      await OrderService.updateOrder(id, orderUpdates, order.items);
      navigate('/supplier/orders/upcoming');
    } catch (err: any) {
      console.error('Failed to update order:', err);
      setError(err.message || t('error.unexpected'));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleOpenChat = () => { navigate(`/supplier/chat/chat-123`); };

  if (loading) return <div className="flex justify-center items-center h-screen">{t('general.loading')}</div>;
  if (error)   return <div className="flex justify-center items-center h-screen">{t('editOrder.error.prefix')}{error}</div>;
  if (!order)  return <div className="flex justify-center items-center h-screen">{t('editOrder.error.notFound')}</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm sticky top-0 z-10 p-4 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/supplier/orders/upcoming')}>
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-xl font-bold">{t('editOrder.title')}</h1>
        </div>
        <button onClick={() => setAddProductOpen(true)} className="flex items-center gap-1.5 text-green-600 font-medium">
          <Plus className="w-5 h-5" />
          <span>{t('editOrder.addProduct')}</span>
        </button>
      </header>

      <main className="p-4 space-y-4 pb-32">
        <div className="bg-white rounded-lg shadow-sm">
          {order.items.map((item) => (
            <div key={item.id} className="p-4 border-b last:border-b-0 flex items-center gap-4">
              <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center">
                <img src={'https://via.placeholder.com/80'} alt={item.name} className="w-full h-full object-cover rounded-lg" />
              </div>
              <div className="flex-grow">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-gray-800">{item.name}</h3>
                    <p className="text-sm text-gray-500">{item.unit}</p>
                    <p className="text-sm font-medium text-gray-800 mt-1">{(item.price || 0).toFixed(2)}/{item.unit}</p>
                  </div>
                  <button onClick={() => handleRemoveItem(item.id)}>
                    <Trash2 className="w-5 h-5 text-gray-400 hover:text-red-500" />
                  </button>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <button onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                    className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600">
                    -
                  </button>
                  <span className="font-bold text-lg">{item.quantity}</span>
                  <button onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-green-600 text-white">
                    +
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4">
          <label className="text-sm font-medium text-gray-500">{t('editOrder.deliveryDate')}</label>
          <button onClick={() => setDatePickerOpen(true)} className="w-full mt-1 flex items-center gap-2 border border-gray-300 rounded-lg p-3 text-left">
            <Calendar className="w-5 h-5 text-gray-500" />
            <span className="flex-grow">{new Date(order.delivery_date).toLocaleDateString()}</span>
            <span className="text-sm text-gray-500">{order.delivery_time}</span>
          </button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4">
          <label className="text-sm font-medium text-gray-500">{t('editOrder.messageLabel')}</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('editOrder.messagePlaceholder')}
            className="w-full mt-1 border border-gray-300 rounded-lg p-3 h-24 focus:outline-none focus:ring-1 focus:ring-green-500"
          />
        </div>

        <button onClick={handleOpenChat} className="w-full flex items-center justify-center gap-2 py-3 border border-green-600 text-green-600 rounded-full font-bold">
          <MessageSquare className="w-5 h-5" />
          <span>{t('editOrder.openChat')}</span>
        </button>
      </main>

      <CalendarOverlay isOpen={isDatePickerOpen} onClose={() => setDatePickerOpen(false)} onSelect={handleDateSelect} />

      {order.supplier_id && (
        <AddProductOverlay
          isOpen={isAddProductOpen}
          onClose={() => setAddProductOpen(false)}
          onAddProducts={handleAddProducts}
          supplierId={order.supplier_id}
        />
      )}

      <footer className="fixed bottom-0 left-0 right-0 bg-white p-4 flex gap-3 shadow-[0_-2px_10px_rgba(0,0,0,0.1)]">
        <button onClick={() => navigate('/supplier/orders/upcoming')} className="flex-1 py-3 px-6 bg-gray-100 text-gray-700 rounded-full font-bold">
          {t('editOrder.cancel')}
        </button>
        <button onClick={handleUpdate} disabled={isUpdating} className="flex-1 py-3 px-6 bg-green-600 text-white rounded-full font-bold disabled:bg-green-400">
          {isUpdating ? t('editOrder.updating') : t('editOrder.update')}
        </button>
      </footer>
    </div>
  );
}